import { useRouter } from 'expo-router';
import { RefreshControl, View } from 'react-native';
import { Card, Empty, H, Row, Screen, Stat, T } from '@/components/ui';
import { useTerms } from '@/lib/auth';
import { bs, hhmm, money, shortDate } from '@/lib/format';
import { useCash } from '@/lib/hooks';
import { C } from '@/lib/theme';

export default function Caja() {
  const cash = useCash();
  const terms = useTerms();
  const router = useRouter();
  const d = cash.data;
  if (!d) return <Screen><Empty text={cash.error ? (cash.error as Error).message : 'Cargando la caja…'} /></Screen>;
  const methods = Object.entries(d.byMethod).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...methods.map((m) => m[1]));
  const hours = Array.from({ length: 13 }, (_, i) => i + 8);
  const hmax = Math.max(1, ...hours.map((h) => d.byHour[h] || 0));
  const rp = d.reportedPayments;

  return (
    <Screen refresh={<RefreshControl refreshing={false} onRefresh={() => { void cash.refetch(); }} />}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Stat value={money(d.revenueUsd + d.tipsUsd)} label="cobrado hoy" />
        <Stat value={d.totalBs ? bs(1, d.totalBs).replace('Bs ', 'Bs ') : '–'} label="en bolívares" />
      </Row>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Stat value={String(d.services)} label={d.services === 1 ? 'servicio' : 'servicios'} />
        <Stat value={money(d.tipsUsd)} label="propinas" />
        <Stat value={`${d.avgWaitMin} min`} label="espera prom." />
      </Row>
      <T size={13} color={C.mut}>{d.bcvRate ? `Tasa BCV: ${bs(1, d.bcvRate)} por $1` : 'Carga la tasa BCV en Ajustes para ver los montos en bolívares.'}{d.noShows ? ` · ${d.noShows} no vinieron` : ''}</T>
      {rp.count ? (
        <Card style={{ backgroundColor: rp.pending ? C.warnSoft : C.okSoft, borderColor: 'transparent' }}>
          <T weight="bold" color={rp.pending ? C.warn : C.ok} onPress={() => router.replace('/mensajes')}>
            {`El equipo reportó ${rp.count} ${rp.count === 1 ? 'pago' : 'pagos'} hoy (${money(rp.amountUsd)}). ${rp.pending ? `${rp.pending} por confirmar en Mensajes.` : 'Todos confirmados.'}`}
          </T>
        </Card>
      ) : null}

      <Card>
        <H size={18}>Cobrado por método</H>
        {methods.length ? methods.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T size={14} style={{ width: 104 }} numberOfLines={1}>{k}</T>
            <View style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: C.soft, overflow: 'hidden' }}><View style={{ width: `${(v / max) * 100}%`, height: 12, borderRadius: 6, backgroundColor: C.teal }} /></View>
            <T size={14} weight="bold" style={{ width: 58, textAlign: 'right' }}>{money(v)}</T>
          </View>
        )) : <T color={C.mut}>Aún no hay cobros hoy.</T>}
        {d.pagoMovil.count ? <T size={13} color={C.mut}>Incluye propinas. Pago Móvil: {d.pagoMovil.count} {d.pagoMovil.count === 1 ? 'cobro' : 'cobros'}, {d.pagoMovil.withRef} con referencia.</T> : null}
      </Card>

      <Card>
        <H size={18}>Por {terms.pro}</H>
        {d.byBarber.map((b) => (
          <View key={b.barberId} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: C.line }}>
            <T weight="semibold">{b.name}</T>
            <T size={14} color={C.mut}>{b.services} · <T size={14} weight="bold">{money(b.revenueUsd)}</T>{b.avgDurMin !== null ? ` · ${b.avgDurMin} min prom.` : ''}</T>
          </View>
        ))}
      </Card>

      <Card>
        <H size={18}>Llegadas por hora</H>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 110 }}>
          {hours.map((h) => <View key={h} style={{ flex: 1, height: `${Math.max(3, ((d.byHour[h] || 0) / hmax) * 100)}%`, backgroundColor: C.orange, borderTopLeftRadius: 6, borderTopRightRadius: 6, opacity: d.byHour[h] ? 1 : 0.25 }} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {hours.map((h) => <T key={h} size={11} color={C.mut} style={{ flex: 1, textAlign: 'center' }}>{h % 2 ? '' : h < 12 ? `${h}a` : `${h > 12 ? h - 12 : 12}p`}</T>)}
        </View>
      </Card>

      <Card>
        <H size={18}>Últimos servicios · {shortDate(d.day + 'T12:00:00')}</H>
        {d.last.length ? d.last.map((v) => (
          <View key={v.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.line }}>
            <T size={14} color={C.mut} style={{ width: 66 }}>{hhmm(v.at)}</T>
            <T size={14} style={{ flex: 1 }}>{v.clientName} · {v.serviceName}{v.ref ? ` · ref. ${v.ref}` : ''}</T>
            <T size={14} weight="bold">{money(v.priceUsd)}</T>
          </View>
        )) : <T color={C.mut}>Sin servicios todavía.</T>}
      </Card>
    </Screen>
  );
}
