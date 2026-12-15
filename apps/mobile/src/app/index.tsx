import { Redirect } from 'expo-router';
import { useAuth } from '@/lib/auth';

export default function Index() {
  const { session, member } = useAuth();
  if (!session) return <Redirect href="/login" />;
  if (!member && session.user.isPlatformAdmin) return <Redirect href="/plataforma" />;
  return <Redirect href="/cola" />;
}
