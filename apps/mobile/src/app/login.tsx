import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand } from '@/components/brand';
import { Btn, ErrorText, Field, H, T } from '@/components/ui';
import { getBaseUrl, setBaseUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

export default function Login() {
  const { session, signIn } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [server, setServer] = useState(getBaseUrl());
  const [showServer, setShowServer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (session) return <Redirect href="/" />;

  const go = async () => {
    setBusy(true); setErr(null);
    try {
      if (server !== getBaseUrl()) await setBaseUrl(server);
      await signIn(email.trim(), password);
      router.replace('/');
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#fff' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: insets.top + 40, gap: 18 }} keyboardShouldPersistTaps="handled">
        <Brand />
        <View style={{ gap: 6, marginTop: 10 }}>
          <H size={34} style={{ lineHeight: 38 }}>La cola de tu barbería, <T size={34} weight="black" color={C.teal}>siempre en orden.</T></H>
          <T color={C.mut}>Entra con tu correo. Si tienes una barbería o peluquería nueva, créala gratis.</T>
        </View>
        <Field label="Correo" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="tu@correo.com" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secure autoCapitalize="none" />
        <ErrorText error={err} />
        <Btn title="Entrar" onPress={go} loading={busy} disabled={!email || !password} />
        <Btn title="Crear mi negocio gratis" kind="soft" onPress={() => router.push('/register')} />
        <Pressable onPress={() => setShowServer((v) => !v)} accessibilityRole="button" style={{ paddingVertical: 8 }}>
          <T size={13} color={C.mut}>Servidor: {server} {showServer ? '▲' : '▼'}</T>
        </Pressable>
        {showServer ? <Field label="Dirección del servidor (para pruebas)" value={server} onChangeText={setServer} autoCapitalize="none" keyboardType="url" /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
