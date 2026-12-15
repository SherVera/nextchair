import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/figtree';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/toast';
import { AuthProvider, useAuth } from '@/lib/auth';

SplashScreen.preventAutoHideAsync().catch(() => {});

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 2000 } } });

// Refetch when the app comes back to the foreground.
AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));

function Root() {
  const { ready } = useAuth();
  const [fonts] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold });
  useEffect(() => {
    if (ready && fonts) SplashScreen.hideAsync().catch(() => {});
  }, [ready, fonts]);
  if (!ready || !fonts) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#fff' } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="(app)" />
      <Stack.Screen name="nuevo-turno" options={{ presentation: 'modal' }} />
      <Stack.Screen name="cobrar/[id]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="turno/[id]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="cliente/[id]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="reportar-pago" options={{ presentation: 'modal' }} />
      <Stack.Screen name="equipo" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="dark" />
            <Root />
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
