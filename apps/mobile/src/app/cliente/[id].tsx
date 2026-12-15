import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Switch, View } from 'react-native';
import { Sheet } from '@/components/modal';
import { useToast } from '@/components/toast';
import { Btn, ErrorText, Field, Row, Stat, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { first, money, shortDate, waLink } from '@/lib/format';
import { useAct, useBarbers, useClient } from '@/lib/hooks';
import { C } from '@/lib/theme';

export default function ClienteDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'nuevo';
  const router = useRouter();
  const toast = useToast();
  const { member } = useAuth();
  const c = useClient(isNew ? undefined : id);
  const barbers = useBarbers();
  const act = useAct(['clients', 'clientCounts', 'client', 'queue']);
  const [f, setF] = useState({ name: '', phone: '', notes: '', birthday: '', vip: false });
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (c.data) setF({ name: c.data.name, phone: c.data.phone, notes: c.data.notes, birthday: c.data.birthday, vip: c.data.vip });
  }, [c.data]);
  const up = (k: 'name' | 'phone' | 'notes' | 'birthday') => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const bName = (bid: string | null) => barbers.data?.find((b) => b.id === bid)?.name || '';

  const save = () => act.mutate(
    { path: isNew ? '/clients' : `/clients/${id}`, method: isNew ? 'POST' : 'PATCH', body: { ...f, birthday: /^\d{4}-\d{2}-\d{2}$/.test(f.birthday) ? f.birthday : '' } },
    { onSuccess: () => { toast('Cliente guardado'); router.back(); } },
  );
  const remove = () => {
    if (!sure) { setSure(true); return; }
    act.mutate({ path: `/clients/${id}`, method: 'DELETE' }, { onSuccess: () => { toast('Cliente borrado'); router.back(); } });
  };
  const link = waLink(f.phone, msg.trim() || `¡Hola ${first(f.name)}!`);

  return (
    <Sheet title={isNew ? 'Nuevo cliente' : f.name || 'Cliente'} footer={<><Btn kind="soft" title="Cerrar" onPress={() => router.back()} /><Btn flex title="Guardar" onPress={save} loading={act.isPending} disabled={!f.name.trim()} /></>}>
      {c.data ? (
        <Row style={{ flexWrap: 'nowrap' }}>
          <Stat value={String(c.data.visits)} label="visitas" />
          <Stat value={money(c.data.spentUsd)} label="gastado" />
          <Stat value={String(c.data.noShows)} label="no vino" />
        </Row>
      ) : null}
      <Field label="Nombre" value={f.name} onChangeText={up('name')} autoCapitalize="words" />
      <Field label="Teléfono" value={f.phone} onChangeText={up('phone')} keyboardType="phone-pad" />
      <Field label="Cumpleaños (AAAA-MM-DD)" value={f.birthday} onChangeText={up('birthday')} placeholder="1990-12-24" keyboardType="numbers-and-punctuation" maxLength={10} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
        <T weight="semibold">Cliente VIP</T>
        <Switch value={f.vip} onValueChange={(v) => setF((x) => ({ ...x, vip: v }))} trackColor={{ true: C.orange, false: C.line }} thumbColor="#fff" accessibilityLabel="Cliente VIP" />
      </View>
      <Field label="Preferencias y notas" value={f.notes} onChangeText={up('notes')} multiline maxLength={300} />
      {!isNew && f.phone ? (
        <View style={{ gap: 8 }}>
          <Field label={`Mensaje libre por WhatsApp a ${first(f.name)}`} value={msg} onChangeText={setMsg} multiline placeholder="Escribe lo que quieras decirle" maxLength={500} />
          {link ? <Btn kind="wa" icon="wa" title="Abrir en WhatsApp" onPress={() => Linking.openURL(link)} /> : null}
        </View>
      ) : null}
      {c.data ? (
        <View style={{ gap: 6 }}>
          <T size={13} weight="semibold" color={C.mut}>Historial</T>
          {c.data.history.length ? c.data.history.map((v) => (
            <View key={v.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line, gap: 8 }}>
              <T size={14} style={{ flex: 1 }}>{shortDate(v.at)} · {v.serviceName}{bName(v.barberId) ? ` · ${bName(v.barberId)}` : ''}{v.ref ? ` · ref. ${v.ref}` : ''}</T>
              <T size={14} weight="bold">{money(v.priceUsd)}</T>
            </View>
          )) : <T size={14} color={C.mut}>Sin visitas todavía</T>}
        </View>
      ) : null}
      {!isNew ? (
        <Row>
          <Btn kind="tealSoft" title="Darle turno" onPress={() => router.replace({ pathname: '/nuevo-turno', params: { clientId: id } })} />
          {member?.role === 'owner' ? <Btn kind="ghost" title={sure ? 'Toca otra vez para borrar' : 'Borrar cliente'} onPress={remove} /> : null}
        </Row>
      ) : null}
      <ErrorText error={act.error} />
    </Sheet>
  );
}
