import { useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, View } from 'react-native';
import { useToast } from '@/components/toast';
import { Avatar, Btn, Empty, Icon, Row, Screen, Section, Stat, T } from '@/components/ui';
import { useAuth, useTerms } from '@/lib/auth';
import { first, initials, minsSince, money, num2, short, waLink } from '@/lib/format';
import { useAct, useCash, useQueue, useServices, useTenantInfo } from '@/lib/hooks';
import { C, TINTS } from '@/lib/theme';
import { Ticket } from '@/lib/types';

export default function Cola() {
  const { member } = useAuth();
  const terms = useTerms();
  const router = useRouter();
  const toast = useToast();
  const q = useQueue();
  const svcs = useServices();
  const info = useTenantInfo();
  const isBarber = member?.role === 'barber';
  const cash = useCash();
  const act = useAct(['queue', 'cash', 'clients']);
  const data = q.data;
  const svc = (id: string | null) => svcs.data?.find((s) => s.id === id);
  const bName = (id: string | null) => data?.barbers.find((b) => b.id === id)?.name || '';
  const shop = info.data?.tenant.name || 'la barbería';

  const run = (path: string, body: unknown, ok: string) =>
    act.mutate({ path, body }, { onSuccess: () => toast(ok), onError: (e) => toast((e as Error).message) });

  if (!data) {
    return <Screen refresh={<RefreshControl refreshing={q.isFetching} onRefresh={() => { void q.refetch(); }} />}><Empty text={q.error ? (q.error as Error).message : 'Cargando la cola…'} /></Screen>;
  }

  const waiting = data.tickets.filter((t) => t.status === 'wait').sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const mine = isBarber ? waiting.filter((t) => !t.preferredBarberId || t.preferredBarberId === member?.barberId) : waiting;
  const next = mine[0];
  const freeBarbers = data.barbers.filter((b) => !b.paused && !b.ticket);
  const freeFor = (t: Ticket) => (isBarber
    ? data.barbers.find((b) => b.id === member?.barberId && !b.paused && !b.ticket)
    : freeBarbers.find((b) => !t.preferredBarberId || b.id === t.preferredBarberId));
  const shownBarbers = isBarber ? data.barbers.filter((b) => b.id === member?.barberId) : data.barbers;
  const tint = (id: string) => TINTS[Math.max(0, data.barbers.findIndex((b) => b.id === id)) % TINTS.length];
  const eta = (t: Ticket) => (t.etaMin === null ? `Sin ${terms.pro}` : t.etaMin <= 0 ? 'Ya' : `~${t.etaMin} min`);

  return (
    <Screen refresh={<RefreshControl refreshing={false} onRefresh={() => { void q.refetch(); }} />}>
      <Row gap={8} style={{ flexWrap: 'nowrap' }}>
        <Stat value={String(waiting.length)} label="esperando" />
        <Stat value={data.newEtaMin === null ? '–' : data.newEtaMin <= 0 ? '0 min' : `~${data.newEtaMin} min`} label="si llega alguien" />
        {!isBarber ? <Stat value={money((cash.data?.revenueUsd || 0) + (cash.data?.tipsUsd || 0))} label="cobrado hoy" /> : null}
      </Row>

      {next ? (() => {
        const fb = freeFor(next);
        const s = svc(next.serviceId);
        const link = waLink(next.phone, `¡Hola ${first(next.name)}! Ya casi te toca en ${shop}: eres el siguiente. ¡Te esperamos!`);
        return (
          <View style={{ backgroundColor: C.teal, borderRadius: 26, padding: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 3 }}>
                <T size={14} weight="semibold" color="#E3F2F2">{isBarber ? 'Tu siguiente cliente' : 'Siguiente en la cola'}</T>
                <T size={25} weight="black" color="#fff" style={{ lineHeight: 29 }}>{next.name}{next.client?.vip ? '  ·  VIP' : ''}</T>
                <T size={14} color="#E3F2F2">{s?.name || 'Servicio'}{next.preferredBarberId ? ` · pidió a ${bName(next.preferredBarberId)}` : ''} · llegó hace {minsSince(next.joinedAt, data.serverTime)} min</T>
                {next.client?.notes ? <T size={13.5} color="#CFE8E8">Nota: {next.client.notes}</T> : null}
              </View>
              <T size={60} weight="black" color="#fff" style={{ lineHeight: 62, letterSpacing: -2 }}>{num2(next.number)}</T>
            </View>
            <Row gap={8} style={{ flexWrap: 'nowrap' }}>
              {fb ? (
                <Btn kind="white" flex title={isBarber ? 'Atender ahora' : `Pasar con ${fb.name}`} loading={act.isPending}
                  onPress={() => run(`/queue/${next.id}/seat`, { barberId: fb.id }, `#${num2(next.number)} ${first(next.name)} pasa con ${fb.name}`)} />
              ) : (
                <Btn kind="white" flex disabled title={next.etaMin ? `Libre en ${next.etaMin} min` : `Nadie libre`} />
              )}
              {link ? <Btn icon="wa" kind="white" style={{ backgroundColor: 'rgba(255,255,255,0.18)' }} onPress={() => Linking.openURL(link)} /> : null}
              {!isBarber ? <Pressable accessibilityRole="button" accessibilityLabel="Más opciones" onPress={() => router.push({ pathname: '/turno/[id]', params: { id: next.id } })}
                style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}><Icon name="more" color="#fff" width={3} /></Pressable> : null}
            </Row>
          </View>
        );
      })() : (
        <View style={{ backgroundColor: C.soft, borderRadius: 26, padding: 20, gap: 12 }}>
          <T size={14} weight="semibold" color={C.mut}>Siguiente en la cola</T>
          <T size={24} weight="black">Nadie esperando</T>
          <T color={C.mut}>Cuando llegue alguien, dale su turno con el botón +.</T>
        </View>
      )}

      <Section title={isBarber ? 'Mi puesto' : terms.Pros} right={!isBarber ? <T size={13} color={C.mut}>{freeBarbers.length === 1 ? '1 libre' : `${freeBarbers.length} libres`}</T> : undefined}>
        {shownBarbers.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {shownBarbers.map((b) => {
              const [bg, fg] = tint(b.id);
              const t = b.ticket;
              const ring = t ? C.orange : b.paused ? '#C9CED6' : C.ok;
              const n2 = waiting.find((w) => !w.preferredBarberId || w.preferredBarberId === b.id);
              const el = t ? minsSince(t.calledAt, data.serverTime) : 0;
              const total = t ? svc(t.serviceId)?.minutes || 30 : 30;
              return (
                <View key={b.id} style={{ flexBasis: '47%', flexGrow: 1, borderWidth: 1.5, borderColor: C.line, borderRadius: 20, padding: 14, gap: 10 }}>
                  <Avatar label={initials(b.name)} bg={bg} fg={fg} ring={ring} />
                  <View>
                    <T weight="bold">{b.name}</T>
                    <T size={12.5} color={t ? C.mut : b.paused ? C.mut : C.ok} weight={t || b.paused ? 'regular' : 'bold'}>
                      {t ? `${short(t.name)} · ${el} de ${total} min` : b.paused ? 'En pausa' : 'Libre'}
                    </T>
                  </View>
                  {t ? (
                    <>
                      <View style={{ height: 5, borderRadius: 3, backgroundColor: C.soft, overflow: 'hidden' }}>
                        <View style={{ height: 5, width: `${Math.min(100, (el / total) * 100)}%`, backgroundColor: C.orange }} />
                      </View>
                      <Row gap={4} style={{ flexWrap: 'nowrap' }}>
                        <Btn small flex title="Cobrar" onPress={() => router.push({ pathname: '/cobrar/[id]', params: { id: t.id } })} />
                        <Btn small kind="ghost" title="Devolver" onPress={() => run(`/queue/${t.id}/back`, {}, 'Devuelto a la cola')} />
                      </Row>
                    </>
                  ) : b.paused ? (
                    <Btn small kind="soft" title="Reanudar" onPress={() => act.mutate({ path: `/barbers/${b.id}`, method: 'PATCH', body: { paused: false } })} />
                  ) : (
                    <Row gap={4} style={{ flexWrap: 'nowrap' }}>
                      <Btn small flex kind="tealSoft" title={n2 ? `Llamar #${num2(n2.number)}` : 'Sin turnos'} disabled={!n2}
                        onPress={() => n2 && run(`/queue/${n2.id}/seat`, { barberId: b.id }, `#${num2(n2.number)} pasa con ${b.name}`)} />
                      <Btn small kind="ghost" title="Pausa" onPress={() => act.mutate({ path: `/barbers/${b.id}`, method: 'PATCH', body: { paused: true } })} />
                    </Row>
                  )}
                </View>
              );
            })}
          </View>
        ) : <Empty text={`Agrega tus ${terms.pros} en Ajustes para empezar.`} />}
      </Section>

      <Section title="En espera">
        {mine.slice(1).length ? mine.slice(1).map((t) => (
          <Pressable key={t.id} onPress={() => !isBarber && router.push({ pathname: '/turno/[id]', params: { id: t.id } })} accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: pressed ? C.soft : 'transparent' })}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><T weight="black" size={17}>{num2(t.number)}</T></View>
            <View style={{ flex: 1 }}>
              <T weight="bold">{t.name}{t.client?.vip ? '  VIP' : ''}</T>
              <T size={13} color={C.mut} numberOfLines={1}>{svc(t.serviceId)?.name || 'Servicio'} · {t.preferredBarberId ? `con ${bName(t.preferredBarberId)}` : 'cualquiera'} · hace {minsSince(t.joinedAt, data.serverTime)} min</T>
            </View>
            <T weight="black" size={15}>{eta(t)}</T>
          </Pressable>
        )) : <Empty text={next ? 'Nadie más en espera.' : 'La lista está vacía.'} />}
      </Section>
    </Screen>
  );
}
