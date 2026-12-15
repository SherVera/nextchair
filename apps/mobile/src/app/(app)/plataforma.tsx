import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshControl, View } from 'react-native';
import { useToast } from '@/components/toast';
import { Btn, Card, Empty, Pill, Row, Screen, Stat, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { money, shortDate } from '@/lib/format';
import { C } from '@/lib/theme';

interface AdminData {
  summary: { tenants: number; trial: number; paying: number; due: number; mrrUsd: number; ticketsToday: number };
  tenants: { id: string; name: string; kind: string; city: string; ownerName: string; planName: string; priceUsd: number; paidUntil: string | null; subscription: { state: string; daysLeft: number }; clients: number; ticketsToday: number }[];
}

export default function Plataforma() {
  const { session } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin'], queryFn: () => api<AdminData>('/admin/tenants'), enabled: !!session?.user.isPlatformAdmin, refetchInterval: 30000 });
  const pay = useMutation({ mutationFn: (id: string) => api(`/admin/tenants/${id}/payments`, { body: { months: 1 } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin'] }); toast('Pago registrado: queda al día por 30 días'); } });
  if (!session?.user.isPlatformAdmin) return <Screen><Empty text="Esta sección es solo para el equipo de Nextchair." /></Screen>;
  const d = q.data;
  return (
    <Screen refresh={<RefreshControl refreshing={false} onRefresh={() => { void q.refetch(); }} />}>
      <T color={C.mut}>Consola del operador: todos los negocios, sus planes y sus pagos.</T>
      {d ? (
        <>
          <Row style={{ flexWrap: 'nowrap' }}><Stat value={String(d.summary.tenants)} label="negocios" /><Stat value={String(d.summary.paying)} label="pagando" /><Stat value={money(d.summary.mrrUsd)} label="MRR" /></Row>
          <Row style={{ flexWrap: 'nowrap' }}><Stat value={String(d.summary.trial)} label="en prueba" /><Stat value={String(d.summary.due)} label="vencidos" /><Stat value={String(d.summary.ticketsToday)} label="turnos hoy" /></Row>
          {d.tenants.map((t) => (
            <Card key={t.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T weight="bold">{t.name}</T>
                  <T size={13} color={C.mut}>{t.kind === 'peluqueria' ? 'Peluquería' : 'Barbería'} · {t.city} · {t.ownerName}</T>
                </View>
                <Pill text={t.subscription.state === 'trial' ? `Prueba · ${t.subscription.daysLeft} d` : t.subscription.state === 'active' ? `Al día${t.paidUntil ? ' hasta ' + shortDate(t.paidUntil) : ''}` : 'Vencido'} tone={t.subscription.state === 'due' ? 'due' : t.subscription.state === 'trial' ? 'trial' : 'ok'} />
              </Row>
              <T size={14} color={C.mut}>Plan {t.planName} · {money(t.priceUsd)} · {t.clients} clientes · {t.ticketsToday} turnos hoy</T>
              <Btn small title="Registrar pago de 1 mes" onPress={() => pay.mutate(t.id)} loading={pay.isPending && pay.variables === t.id} />
            </Card>
          ))}
        </>
      ) : <Empty text={q.error ? (q.error as Error).message : 'Cargando…'} />}
    </Screen>
  );
}
