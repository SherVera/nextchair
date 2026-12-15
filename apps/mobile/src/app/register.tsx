import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Choice, ErrorText, Field, H, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';
import { Brand } from '@/components/brand';

export default function Register() {
  const { register } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({ businessName: '', kind: 'barberia' as 'barberia' | 'peluqueria', city: '', ownerName: '', email: '', password: '', staff: 'Luis, Andrés', bcvRate: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const up = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const go = async () => {
    setBusy(true); setErr(null);
    try {
      await register({
        businessName: f.businessName.trim(), kind: f.kind, city: f.city.trim(), ownerName: f.ownerName.trim(), email: f.email.trim(), password: f.password,
        staff: f.staff.split(',').map((s) => s.trim()).filter(Boolean),
        ...(f.bcvRate ? { bcvRate: Number(f.bcvRate.replace(',', '.')) } : {}),
      });
      router.replace('/cola');
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#fff' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: insets.top + 24, paddingBottom: 40, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Brand />
        <View style={{ gap: 4 }}>
          <H size={28}>Crea tu negocio</H>
          <T color={C.mut}>14 días gratis con todo lo del plan Pro. Sin tarjeta.</T>
        </View>
        <Field label="Nombre del negocio" value={f.businessName} onChangeText={up('businessName')} placeholder="Ej. Barbería La Esquina" />
        <Choice label="Tipo" value={f.kind} onChange={(v) => setF((x) => ({ ...x, kind: v, staff: v === 'peluqueria' ? 'Mariela, Yuli' : 'Luis, Andrés' }))}
          options={[{ value: 'barberia', label: 'Barbería' }, { value: 'peluqueria', label: 'Peluquería' }]} />
        <Field label="Ciudad" value={f.city} onChangeText={up('city')} placeholder="Caracas" />
        <Field label="Tu nombre" value={f.ownerName} onChangeText={up('ownerName')} autoCapitalize="words" />
        <Field label="Correo" value={f.email} onChangeText={up('email')} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Contraseña (mínimo 6)" value={f.password} onChangeText={up('password')} secure autoCapitalize="none" />
        <Field label="¿Quiénes atienden? Separa con comas" value={f.staff} onChangeText={up('staff')} autoCapitalize="words" />
        <Field label="Tasa BCV de hoy (opcional)" value={f.bcvRate} onChangeText={up('bcvRate')} keyboardType="decimal-pad" placeholder="Ej. 935,48" />
        <ErrorText error={err} />
        <Btn title="Crear negocio" kind="orange" onPress={go} loading={busy} disabled={!f.businessName || !f.ownerName || !f.email || f.password.length < 6} />
        <Btn title="Ya tengo cuenta" kind="ghost" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
