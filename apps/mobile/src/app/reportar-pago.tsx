import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Sheet } from '@/components/modal';
import { useToast } from '@/components/toast';
import { Btn, Choice, ErrorText, Field, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { ALL, staffName } from '@/lib/chat';
import { bs, money } from '@/lib/format';
import { useAct, useStaff, useTenantInfo } from '@/lib/hooks';
import { C, METHODS } from '@/lib/theme';

export default function ReportarPago() {
  const { to: toParam } = useLocalSearchParams<{ to?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { member } = useAuth();
  const staff = useStaff();
  const info = useTenantInfo();
  const owner = staff.data?.find((x) => x.role === 'owner');
  const [to, setTo] = useState<string>(toParam && toParam !== member?.memberId ? toParam : owner?.memberId || ALL);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<string>('Pago Móvil');
  const [ref, setRef] = useState('');
  const [client, setClient] = useState('');
  const [note, setNote] = useState('');
  const act = useAct(['messages', 'cash']);
  const n = Math.max(0, Number(amount.replace(',', '.')) || 0);
  const rate = info.data?.tenant.bcvRate;
  const options = [ALL, ...(staff.data || []).filter((x) => x.memberId !== member?.memberId).map((x) => x.memberId)];

  const save = () => act.mutate(
    { path: '/messages', body: { to, kind: 'pago', amountUsd: n, method, ref, clientName: client, text: note } },
    { onSuccess: () => { toast(`Pago reportado a ${staffName(staff.data, to)}`); router.back(); } },
  );

  return (
    <Sheet title="Reportar pago" footer={<><Btn kind="soft" title="Cancelar" onPress={() => router.back()} /><Btn flex kind="orange" title="Reportar" onPress={save} loading={act.isPending} disabled={!n} /></>}>
      <T color={C.mut}>Para avisar de un cobro que recibiste tú (Pago Móvil a tu cuenta, efectivo o Zelle) y que el dueño lo confirme.</T>
      <Field label="Monto $" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      {n && rate ? <T size={13} color={C.mut}>{money(n)} · {bs(n, rate)} a tasa BCV</T> : null}
      <Choice label="Método" value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: m }))} />
      <Field label="Referencia" value={ref} onChangeText={setRef} keyboardType="number-pad" maxLength={12} placeholder="Últimos dígitos" />
      <Field label="Cliente (opcional)" value={client} onChangeText={setClient} autoCapitalize="words" />
      <Field label="Comentario (opcional)" value={note} onChangeText={setNote} maxLength={200} />
      <Choice label="Enviar a" value={to} onChange={setTo} options={options.map((o) => ({ value: o, label: staffName(staff.data, o) }))} />
      <ErrorText error={act.error} />
    </Sheet>
  );
}
