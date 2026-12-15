import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/modal';
import { useToast } from '@/components/toast';
import { Btn, Choice, ErrorText, Field, T } from '@/components/ui';
import { useTerms } from '@/lib/auth';
import { ago, bs, first, money, num2, plural, waPhone } from '@/lib/format';
import { useAct, useBarbers, useClient, useClients, useServices, useTenantInfo } from '@/lib/hooks';
import { C } from '@/lib/theme';
import { Client } from '@/lib/types';

export default function NuevoTurno() {
  const { clientId } = useLocalSearchParams<{ clientId?: string }>();
  const router = useRouter();
  const toast = useToast();
  const terms = useTerms();
  const svcs = useServices();
  const barbers = useBarbers();
  const info = useTenantInfo();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [svc, setSvc] = useState('');
  const [pref, setPref] = useState('');
  const [picked, setPicked] = useState<Client | null>(null);
  const search = name.trim().length >= 2 ? name.trim() : waPhone(phone) ? phone : '';
  const found = useClients(search, 'todos');
  const act = useAct(['queue', 'clients', 'clientCounts']);
  const rate = info.data?.tenant.bcvRate;

  useEffect(() => { if (!svc && svcs.data?.length) setSvc(svcs.data[0].id); }, [svcs.data, svc]);

  // Exact phone match picks the client automatically.
  useEffect(() => {
    const p = waPhone(phone);
    if (!p || picked) return;
    const c = found.data?.find((x) => waPhone(x.phone) === p);
    if (c) pick(c);
  }, [found.data, phone]);

  const pre = useClient(clientId);
  useEffect(() => { if (pre.data && !picked) pick(pre.data); }, [pre.data]);

  const suggestions = useMemo(() => (picked ? [] : (found.data || []).slice(0, 4)), [found.data, picked]);

  function pick(c: Client) {
    setPicked(c); setName(c.name); if (c.phone) setPhone(c.phone);
    if (c.favBarberId && barbers.data?.some((b) => b.id === c.favBarberId && !b.paused)) setPref(c.favBarberId);
  }

  const save = () => act.mutate(
    { path: '/queue', body: { name: name.trim(), phone: phone.trim() || undefined, clientId: picked?.id, serviceId: svc, preferredBarberId: pref || undefined } },
    { onSuccess: (t: any) => { toast(`Turno #${num2(t.number)} para ${first(name)}`); router.back(); } },
  );

  return (
    <Sheet title="Nuevo turno" footer={<><Btn kind="soft" title="Cancelar" onPress={() => router.back()} /><Btn flex kind="orange" title="Dar turno" onPress={save} loading={act.isPending} disabled={!name.trim() || !svc} /></>}>
      <Field label="Teléfono (para reconocerlo y avisarle)" value={phone} onChangeText={(v) => { setPhone(v); if (picked && waPhone(v) !== waPhone(picked.phone)) setPicked(null); }} keyboardType="phone-pad" placeholder="0414-1234567" />
      <Field label="Nombre" value={name} onChangeText={(v) => { setName(v); if (picked && v !== picked.name) setPicked(null); }} autoCapitalize="words" />
      {picked ? (
        <View style={{ backgroundColor: C.tealSoft, borderRadius: 14, padding: 12, gap: 2 }}>
          <T weight="bold">{picked.name}{picked.vip ? '  ·  VIP' : ''}</T>
          <T size={14} color={C.mut}>{plural(picked.visits, 'visita')} · última {ago(picked.lastVisitAt)}</T>
          {picked.notes ? <T size={14}>Nota: {picked.notes}</T> : null}
        </View>
      ) : suggestions.length ? (
        <View style={{ gap: 6 }}>
          <T size={13} weight="semibold" color={C.mut}>¿Es alguno de estos clientes?</T>
          {suggestions.map((c) => <Btn key={c.id} small kind="soft" title={`${c.name}${c.phone ? ' · ' + c.phone : ''}`} onPress={() => pick(c)} style={{ justifyContent: 'flex-start' }} />)}
        </View>
      ) : null}
      <Choice label="Servicio" value={svc} onChange={setSvc} options={(svcs.data || []).map((s) => ({ value: s.id, label: `${s.name} · ${money(s.priceUsd)}` }))} />
      {svc && rate ? <T size={13} color={C.mut}>{bs(svcs.data?.find((s) => s.id === svc)?.priceUsd || 0, rate)} a tasa BCV</T> : null}
      <Choice label={terms.Pro} value={pref} onChange={setPref} options={[{ value: '', label: 'Cualquiera' }, ...(barbers.data || []).filter((b) => !b.paused).map((b) => ({ value: b.id, label: b.name }))]} />
      <ErrorText error={act.error} />
    </Sheet>
  );
}
