import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { useAuth } from './auth';
import { Barber, Cash, Client, Message, QueueData, Service, StaffMember, TenantInfo, Visit } from './types';

/** Tenant-scoped path helper. */
export function useT() {
  const { tenantId } = useAuth();
  return { tid: tenantId, p: (s = '') => `/t/${tenantId}${s}` };
}

export const useTenantInfo = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['tenant', tid], queryFn: () => api<TenantInfo>(p()), enabled: !!tid, refetchInterval: 60000 });
};
export const useQueue = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['queue', tid], queryFn: () => api<QueueData>(p('/queue')), enabled: !!tid, refetchInterval: 5000 });
};
export const useBarbers = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['barbers', tid], queryFn: () => api<Barber[]>(p('/barbers')), enabled: !!tid });
};
export const useServices = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['services', tid], queryFn: () => api<Service[]>(p('/services')), enabled: !!tid });
};
export const useClients = (q: string, segment: string) => {
  const { tid, p } = useT();
  return useQuery({
    queryKey: ['clients', tid, q, segment],
    queryFn: () => api<Client[]>(p(`/clients?q=${encodeURIComponent(q)}&segment=${segment}`)),
    enabled: !!tid,
  });
};
export const useClientCounts = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['clientCounts', tid], queryFn: () => api<Record<string, number>>(p('/clients/counts')), enabled: !!tid });
};
export const useClient = (id?: string) => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['client', tid, id], queryFn: () => api<Client & { history: Visit[] }>(p(`/clients/${id}`)), enabled: !!tid && !!id });
};
export const useCash = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['cash', tid], queryFn: () => api<Cash>(p('/cash')), enabled: !!tid, refetchInterval: 20000 });
};
export const useStaff = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['staff', tid], queryFn: () => api<StaffMember[]>(p('/staff')), enabled: !!tid });
};
export const useMessages = () => {
  const { tid, p } = useT();
  return useQuery({ queryKey: ['messages', tid], queryFn: () => api<Message[]>(p('/messages')), enabled: !!tid, refetchInterval: 8000 });
};

/** POST/PATCH/DELETE to a tenant path, then refresh the given query keys. */
export function useAct(invalidate: string[] = ['queue']) {
  const { p } = useT();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path, method, body }: { path: string; method?: string; body?: unknown }) => api(p(path), { method: method || 'POST', body: body ?? {} }),
    onSuccess: () => invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  });
}
