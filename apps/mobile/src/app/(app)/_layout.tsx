import { Redirect, Slot, usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '@/components/toast';
import { H, Icon, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { staffName, useChat } from '@/lib/chat';
import { initials, todayLabel } from '@/lib/format';
import { useTenantInfo } from '@/lib/hooks';
import { C } from '@/lib/theme';

type Tab = { href: string; label: string; icon: string };

export default function AppLayout() {
  const { session, member } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const info = useTenantInfo();
  const { totalUnread, msgs, me, staff } = useChat();
  const toast = useToast();
  const lastSeenId = useRef<string | null>(null);

  // In-app notification for new messages addressed to me or the team.
  useEffect(() => {
    const list = msgs.data;
    if (!list?.length) return;
    const newest = list[0];
    if (lastSeenId.current && newest.id !== lastSeenId.current && newest.fromMemberId !== me && !path.startsWith('/mensajes')) {
      const who = staffName(staff.data, newest.fromMemberId).replace(' (dueño)', '');
      const what = newest.kind === 'pago' ? `reportó un pago de $${newest.amountUsd}` : newest.text.slice(0, 60);
      toast(`${newest.kind === 'aviso' ? 'Aviso de ' : ''}${who}: ${what}`);
    }
    lastSeenId.current = newest.id;
  }, [msgs.data, me, path, staff.data, toast]);

  if (!session) return <Redirect href="/login" />;
  const isAdmin = session.user.isPlatformAdmin;
  if (!member && !isAdmin) return <Redirect href="/login" />;

  const role = member?.role;
  const tabs: Tab[] = !member
    ? [{ href: '/plataforma', label: 'Plataforma', icon: 'grid' }]
    : role === 'owner'
      ? [{ href: '/cola', label: 'Cola', icon: 'cola' }, { href: '/clientes', label: 'Clientes', icon: 'clientes' }, { href: '/caja', label: 'Caja', icon: 'caja' }, { href: '/mensajes', label: 'Mensajes', icon: 'mensajes' }, { href: '/ajustes', label: 'Ajustes', icon: 'ajustes' }]
      : role === 'recep'
        ? [{ href: '/cola', label: 'Cola', icon: 'cola' }, { href: '/clientes', label: 'Clientes', icon: 'clientes' }, { href: '/caja', label: 'Caja', icon: 'caja' }, { href: '/mensajes', label: 'Mensajes', icon: 'mensajes' }]
        : [{ href: '/cola', label: 'Mi puesto', icon: 'cola' }, { href: '/mensajes', label: 'Mensajes', icon: 'mensajes' }];
  const plusAt = member ? Math.ceil(tabs.length / 2) : -1;
  const sub = info.data?.subscription;
  const name = info.data?.tenant.name || member?.tenantName || 'Nextchair';

  const tabBtn = (t: Tab) => {
    const on = path === t.href || (t.href !== '/' && path.startsWith(t.href));
    return (
      <Pressable key={t.href} onPress={() => router.replace(t.href as any)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 54, gap: 3 }}>
        <View>
          <Icon name={t.icon} color={on ? C.teal : C.mut} />
          {t.href === '/mensajes' && totalUnread > 0 ? (
            <View style={{ position: 'absolute', top: -6, right: -12, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
              <T size={11} weight="black" color="#fff">{totalUnread > 9 ? '9+' : String(totalUnread)}</T>
            </View>
          ) : null}
        </View>
        <T size={11.5} weight={on ? 'black' : 'semibold'} color={on ? C.teal : C.mut}>{t.label}</T>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={13} color={C.mut} weight="medium">{todayLabel()}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View style={{ width: 10, height: 26, borderRadius: 5, overflow: 'hidden', borderWidth: 1.5, borderColor: C.ink }}>
              {[C.teal, '#fff', C.orange, '#fff', C.teal, '#fff', C.orange].map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}
            </View>
            <H size={22} style={{ flexShrink: 1 }}>{member ? name : 'Nextchair'}</H>
          </View>
        </View>
        <Pressable onPress={() => router.replace('/ajustes')} accessibilityRole="button" accessibilityLabel="Cuenta y ajustes"
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}>
          <T weight="black">{initials(session.user.name)}</T>
        </Pressable>
      </View>
      {member && sub?.state === 'due' ? (
        <View style={{ marginHorizontal: 20, marginBottom: 6, backgroundColor: C.warnSoft, borderRadius: 14, padding: 12 }}>
          <T size={14} weight="semibold" color={C.warn}>Tu suscripción está vencida. El negocio sigue funcionando por ahora; paga por Pago Móvil o Zelle para mantener el servicio.</T>
        </View>
      ) : null}
      <View style={{ flex: 1 }}><Slot /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: C.line, backgroundColor: '#fff', paddingBottom: insets.bottom, paddingHorizontal: 4, height: 68 + insets.bottom }}>
        {(() => {
          const els = tabs.map(tabBtn);
          if (plusAt >= 0) els.splice(plusAt, 0, (
            <Pressable key="plus" onPress={() => router.push('/nuevo-turno')} accessibilityRole="button" accessibilityLabel="Nuevo turno"
              style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center', marginTop: -26, borderWidth: 5, borderColor: '#fff', marginHorizontal: 4 }}>
              <Icon name="plus" color="#fff" size={26} width={2.6} />
            </Pressable>
          ));
          return els;
        })()}
      </View>
    </View>
  );
}

