import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/modal';
import { useToast } from '@/components/toast';
import { Btn, Choice, ErrorText, Field, H, Row, T } from '@/components/ui';
import { useAuth, useTerms } from '@/lib/auth';
import { useAct, useBarbers, useStaff } from '@/lib/hooks';
import { C } from '@/lib/theme';

export default function Equipo() {
  const router = useRouter();
  const toast = useToast();
  const terms = useTerms();
  const { member } = useAuth();
  const staff = useStaff();
  const barbers = useBarbers();
  const act = useAct(['staff', 'barbers', 'queue']);
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'barber' as 'barber' | 'recep', barberId: '' });
  const linked = new Set((staff.data || []).map((x) => x.barberId).filter(Boolean));
  const freeBarbers = (barbers.data || []).filter((b) => !linked.has(b.id));
  const roleName = (r: string) => (r === 'owner' ? 'Dueño' : r === 'recep' ? 'Recepción' : terms.Pro);

  const add = () => act.mutate(
    { path: '/staff', body: { name: f.name.trim(), email: f.email.trim(), password: f.password || undefined, role: f.role, barberId: f.role === 'barber' && f.barberId ? f.barberId : undefined } },
    { onSuccess: () => { toast(`${f.name} ya puede entrar con ${f.email}`); setF({ name: '', email: '', password: '', role: 'barber', barberId: '' }); } },
  );

  return (
    <Sheet title="Equipo">
      {(staff.data || []).map((x) => (
        <Row key={x.memberId} style={{ flexWrap: 'nowrap', paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
          <View style={{ flex: 1 }}>
            <T weight="bold">{x.name}</T>
            <T size={13} color={C.mut}>{roleName(x.role)}{x.email ? ` · ${x.email}` : ''}</T>
          </View>
          {x.memberId !== member?.memberId ? <Btn small kind="ghost" title="Quitar" onPress={() => act.mutate({ path: `/staff/${x.memberId}`, method: 'DELETE' }, { onSuccess: () => toast('Acceso quitado') })} /> : null}
        </Row>
      ))}
      <H size={18} style={{ marginTop: 8 }}>Dar acceso a alguien</H>
      <Choice label="Rol" value={f.role} onChange={(v) => setF((x) => ({ ...x, role: v }))} options={[{ value: 'barber', label: terms.Pro }, { value: 'recep', label: 'Recepción' }]} />
      {f.role === 'barber' ? (
        <Choice label={`¿Cuál ${terms.pro} es?`} value={f.barberId} onChange={(v) => setF((x) => ({ ...x, barberId: v, name: x.name || (barbers.data?.find((b) => b.id === v)?.name ?? '') }))}
          options={[{ value: '', label: 'Uno nuevo' }, ...freeBarbers.map((b) => ({ value: b.id, label: b.name }))]} />
      ) : null}
      <Field label="Nombre" value={f.name} onChangeText={(v) => setF((x) => ({ ...x, name: v }))} autoCapitalize="words" />
      <Field label="Correo" value={f.email} onChangeText={(v) => setF((x) => ({ ...x, email: v }))} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Contraseña inicial (mínimo 6)" value={f.password} onChangeText={(v) => setF((x) => ({ ...x, password: v }))} secure autoCapitalize="none" />
      <T size={13} color={C.mut}>Si la persona ya tiene cuenta en Nextchair, deja la contraseña vacía: solo se le agrega este negocio.</T>
      <ErrorText error={act.error} />
      <Btn kind="orange" title="Dar acceso" onPress={add} loading={act.isPending} disabled={!f.name.trim() || !f.email.trim()} />
      <Btn kind="ghost" title="Listo" onPress={() => router.back()} />
    </Sheet>
  );
}
