import { useMemo } from 'react';
import { useAuth } from './auth';
import { useMessages, useStaff } from './hooks';
import { useSeen } from './seen';
import { Message, StaffMember } from './types';

export const ALL = 'all';

/** Thread key of a message from my point of view: 'all' or the other member's id. */
export function threadOf(m: Message, me: string) {
  if (!m.toMemberId) return ALL;
  return m.fromMemberId === me ? m.toMemberId : m.fromMemberId;
}

export function staffName(staff: StaffMember[] | undefined, id: string) {
  if (id === ALL) return 'Equipo';
  const s = staff?.find((x) => x.memberId === id);
  if (!s) return 'Alguien';
  return s.role === 'owner' ? `${s.name} (dueño)` : s.role === 'recep' ? `${s.name} (recepción)` : s.name;
}

export function useChat() {
  const { member, tenantId } = useAuth();
  const me = member?.memberId || '';
  const msgs = useMessages();
  const staff = useStaff();
  const { seen, mark, loaded } = useSeen(tenantId);
  const unread = useMemo(() => {
    const out: Record<string, number> = {};
    if (!loaded) return out;
    for (const m of msgs.data || []) {
      if (m.fromMemberId === me) continue;
      const th = threadOf(m, me);
      if (new Date(m.createdAt).getTime() > (seen[th] || 0)) out[th] = (out[th] || 0) + 1;
    }
    return out;
  }, [msgs.data, me, seen, loaded]);
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);
  return { me, msgs, staff, unread, totalUnread, mark };
}
