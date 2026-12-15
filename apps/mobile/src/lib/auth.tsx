import * as SecureStore from 'expo-secure-store';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, loadStoredConfig, setToken, setUnauthorizedHandler } from './api';
import { Membership, Session } from './types';

interface AuthCtx {
  ready: boolean;
  session: Session | null;
  member: Membership | null;
  tenantId: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (body: Record<string, unknown>) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  selectTenant: (tenantId: string) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);

  const apply = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setTenantId(null); return; }
    const saved = await SecureStore.getItemAsync('tenantId');
    const pick = s.memberships.find((m) => m.tenantId === saved) || s.memberships[0];
    setTenantId(pick ? pick.tenantId : null);
  }, []);

  const signOut = useCallback(async () => {
    await setToken(null);
    setSession(null);
    setTenantId(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { void signOut(); });
    (async () => {
      const { token } = await loadStoredConfig();
      if (token) {
        try {
          const me = await api<Omit<Session, 'token'>>('/auth/me');
          await apply({ token, ...me });
        } catch {
          await setToken(null);
        }
      }
      setReady(true);
    })();
  }, [apply, signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const s = await api<Session>('/auth/login', { body: { email, password } });
    await setToken(s.token);
    await apply(s);
  }, [apply]);

  const register = useCallback(async (body: Record<string, unknown>) => {
    const s = await api<Session>('/auth/register', { body });
    await setToken(s.token);
    await apply(s);
  }, [apply]);

  const refresh = useCallback(async () => {
    if (!session) return;
    const me = await api<Omit<Session, 'token'>>('/auth/me');
    setSession({ token: session.token, ...me });
  }, [session]);

  const selectTenant = useCallback(async (id: string) => {
    await SecureStore.setItemAsync('tenantId', id);
    setTenantId(id);
  }, []);

  const member = useMemo(() => session?.memberships.find((m) => m.tenantId === tenantId) || null, [session, tenantId]);

  const value = useMemo(
    () => ({ ready, session, member, tenantId, signIn, register, signOut, refresh, selectTenant }),
    [ready, session, member, tenantId, signIn, register, signOut, refresh, selectTenant],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}

/** Words that change between barbería and peluquería. */
export function useTerms() {
  const { member } = useAuth();
  const pelu = member?.kind === 'peluqueria';
  return pelu
    ? { pro: 'estilista', Pro: 'Estilista', pros: 'estilistas', Pros: 'Estilistas' }
    : { pro: 'barbero', Pro: 'Barbero', pros: 'barberos', Pros: 'Barberos' };
}
