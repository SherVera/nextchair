import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Sheet } from '@/components/modal';
import { useToast } from '@/components/toast';
import { Btn, Choice, ErrorText, Field, T } from '@/components/ui';
import { bs, money, short } from '@/lib/format';
import { useAct, useClient, useQueue, useServices, useTenantInfo } from '@/lib/hooks';
import { C, METHODS } from '@/lib/theme';

export default function Cobrar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const q = useQueue();
  const svcs = useServices();
  const info = useTenantInfo();
  const t = q.data?.tickets.find((x) => x.id === id);
  const client = useClient(t?.clientId || undefined);
  const [svc, setSvc] = useState('');
  const [price, setPrice] = useState('');
  const [tip, setTip] = useState('0');
  const [method, setMethod] = useState<string>('Pago Móvil');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const act = useAct(['queue', 'cash', 'clients', 'client']);
  const rate = info.data?.tenant.bcvRate || 0;

  useEffect(() => {
    if (t && !svc) {
      const s = svcs.data?.find((x) => x.id === t.serviceId);
      setSvc(t.serviceId || ''); setPrice(s ? String(s.priceUsd) : '');
    }
  }, [t, svcs.data, svc]);
  useEffect(() => { if (client.data && note === null) setNote(client.data.notes || ''); }, [client.data, note]);

  if (!t) return <Sheet title="Cobrar"><T color={C.mut}>Este turno ya no está siendo atendido.</T></Sheet>;
  const num = (v: string) => Math.max(0, Number(String(v).replace(',', '.')) || 0);
  const total = num(price) + num(tip);

  const save = () => act.mutate(
    { path: `/queue/${t.id}/finish`, body: { serviceId: svc || undefined, priceUsd: num(price), tipUsd: num(tip), method, ref: method === 'Pago Móvil' ? ref : undefined, note: note ?? undefined } },
    { onSuccess: () => { toast(`Cobrado ${money(total)}${rate ? ` (${bs(total, rate)})` : ''} por ${method}`); router.back(); } },
  );

  return (
    <Sheet title={`Cobrar a ${short(t.name)}`} footer={<><Btn kind="soft" title="Cancelar" onPress={() => router.back()} /><Btn flex title={`Cobrar ${money(total)}`} onPress={save} loading={act.isPending} /></>}>
      <Choice label="Servicio" value={svc} onChange={(v) => { setSvc(v); const s = svcs.data?.find((x) => x.id === v); if (s) setPrice(String(s.priceUsd)); }}
        options={(svcs.data || []).map((s) => ({ value: s.id, label: s.name }))} />
      <Field label="Monto $" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Choice label="Método de pago" value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: m }))} />
      {method === 'Pago Móvil' ? <Field label="Referencia del Pago Móvil (últimos dígitos)" value={ref} onChangeText={setRef} keyboardType="number-pad" maxLength={12} placeholder="Ej. 4821" /> : null}
      <Field label="Propina $" value={tip} onChangeText={setTip} keyboardType="decimal-pad" />
      <T weight="bold" color={C.teal}>{rate ? `Total: ${money(total)} · ${bs(total, rate)} a tasa BCV` : 'Carga la tasa BCV en Ajustes para ver el monto en Bs.'}</T>
      <Field label="Preferencias para la próxima vez" value={note ?? ''} onChangeText={setNote} multiline placeholder="Ej. degradado bajo, raya al lado izquierdo" maxLength={300} />
      <ErrorText error={act.error} />
    </Sheet>
  );
}
