import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useToast } from '@/components/toast';
import { Avatar, Btn, Card, Choice, ErrorText, Field, H, Pill, Row, s, Screen, T } from '@/components/ui';
import { getBaseUrl } from '@/lib/api';
import { useAuth, useTerms } from '@/lib/auth';
import { bs, hhmm, initials, money, shortDate } from '@/lib/format';
import { useAct, useBarbers, useServices, useTenantInfo } from '@/lib/hooks';
import { C, TINTS } from '@/lib/theme';
import { Service } from '@/lib/types';

const ROLE = { owner: 'Dueño', recep: 'Recepción', barber: 'Barbero' } as const;

function ServiceRow({ svc, onSave, onDelete }: { svc: Service; onSave: (b: Partial<Service>) => void; onDelete: () => void }) {
  const [name, setName] = useState(svc.name);
  const [mins, setMins] = useState(String(svc.minutes));
  const [price, setPrice] = useState(String(svc.priceUsd));
  const dirty = name !== svc.name || mins !== String(svc.minutes) || price !== String(svc.priceUsd);
  return (
    <View style={{ gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <TextInput value={name} onChangeText={setName} style={[s.input, { flex: 1 }]} accessibilityLabel="Nombre del servicio" />
        <TextInput value={mins} onChangeText={setMins} keyboardType="number-pad" style={[s.input, { width: 64 }]} accessibilityLabel="Minutos" />
        <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" style={[s.input, { width: 70 }]} accessibilityLabel="Precio en dólares" />
      </View>
      <Row>
        {dirty ? <Btn small title="Guardar" onPress={() => onSave({ name: name.trim(), minutes: Number(mins) || 30, priceUsd: Number(price.replace(',', '.')) || 0 })} /> : null}
        <Btn small kind="ghost" title="Quitar" onPress={onDelete} />
      </Row>
    </View>
  );
}

export default function Ajustes() {
  const { session, member, signOut, selectTenant } = useAuth();
  const terms = useTerms();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const info = useTenantInfo();
  const barbers = useBarbers();
  const svcs = useServices();
  const act = useAct(['tenant', 'barbers', 'services', 'queue']);
  const isOwner = member?.role === 'owner';
  const t = info.data?.tenant;
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [bcv, setBcv] = useState('');
  const [newBarber, setNewBarber] = useState('');
  const [newSvc, setNewSvc] = useState('');
  useEffect(() => { if (t) { setName(t.name); setCity(t.city); setBcv(t.bcvRate ? String(t.bcvRate) : ''); } }, [t]);
  const run = (path: string, body: unknown, ok: string, method = 'POST') => act.mutate({ path, body, method }, { onSuccess: () => toast(ok), onError: (e) => toast((e as Error).message) });

  return (
    <Screen>
      <Card>
        <Row style={{ flexWrap: 'nowrap' }}>
          <Avatar label={initials(session?.user.name || '')} bg={C.tealSoft} fg={C.tealDark} />
          <View style={{ flex: 1 }}>
            <T weight="bold">{session?.user.name}</T>
            <T size={13} color={C.mut}>{session?.user.email}{member ? ` · ${ROLE[member.role]}` : ''}</T>
          </View>
        </Row>
        {(session?.memberships.length || 0) > 1 ? (
          <Choice label="Negocio" value={member?.tenantId || ''} onChange={(v) => { void selectTenant(v); qc.clear(); router.replace('/cola'); }}
            options={(session?.memberships || []).map((m) => ({ value: m.tenantId, label: m.tenantName }))} />
        ) : null}
        <Row>
          {session?.user.isPlatformAdmin ? <Btn small kind="tealSoft" icon="grid" title="Plataforma" onPress={() => router.replace('/plataforma')} /> : null}
          <Btn small kind="soft" icon="logout" title="Salir" onPress={() => { qc.clear(); void signOut(); router.replace('/login'); }} />
        </Row>
        <T size={12} color={C.mut}>Servidor: {getBaseUrl()}</T>
      </Card>

      {isOwner && t ? (
        <>
          <Card>
            <H size={18}>Negocio</H>
            <Field label="Nombre" value={name} onChangeText={setName} />
            <Field label="Ciudad" value={city} onChangeText={setCity} />
            {name !== t.name || city !== t.city ? <Btn title="Guardar" onPress={() => run('', { name: name.trim(), city: city.trim() }, 'Negocio actualizado', 'PATCH')} /> : null}
          </Card>

          <Card>
            <H size={18}>Tasa BCV del día</H>
            <Field label="Bolívares por 1 dólar" value={bcv} onChangeText={setBcv} keyboardType="decimal-pad" placeholder="Ej. 935,48" />
            <T size={13} color={C.mut}>{t.bcvAt ? `Actualizada el ${shortDate(t.bcvAt)} a las ${hhmm(t.bcvAt)}. ` : ''}Se usa para mostrar precios y cobros en Bs. Actualízala cada mañana.</T>
            {bcv && Number(bcv.replace(',', '.')) !== t.bcvRate ? <Btn title="Guardar tasa" onPress={() => run('', { bcvRate: Number(bcv.replace(',', '.')) || 0 }, 'Tasa BCV actualizada', 'PATCH')} /> : null}
          </Card>

          <Card>
            <H size={18}>{terms.Pros}</H>
            {(barbers.data || []).map((b, i) => (
              <Row key={b.id} style={{ flexWrap: 'nowrap', paddingVertical: 4 }}>
                <Avatar label={initials(b.name)} bg={TINTS[i % TINTS.length][0]} fg={TINTS[i % TINTS.length][1]} size={40} />
                <T weight="semibold" style={{ flex: 1 }}>{b.name}{b.paused ? '  · en pausa' : ''}</T>
                <Btn small kind="soft" title={b.paused ? 'Reanudar' : 'Pausa'} onPress={() => run(`/barbers/${b.id}`, { paused: !b.paused }, b.paused ? 'Reanudado' : 'En pausa', 'PATCH')} />
                <Btn small kind="ghost" title="Quitar" onPress={() => run(`/barbers/${b.id}`, {}, 'Quitado', 'DELETE')} />
              </Row>
            ))}
            <Row style={{ flexWrap: 'nowrap' }}>
              <TextInput value={newBarber} onChangeText={setNewBarber} placeholder={`Nombre del ${terms.pro}`} placeholderTextColor="#9AA0AD" style={[s.input, { flex: 1 }]} />
              <Btn title="Agregar" disabled={!newBarber.trim()} onPress={() => { run('/barbers', { name: newBarber.trim() }, 'Agregado'); setNewBarber(''); }} />
            </Row>
            <T size={13} color={C.mut}>{barbers.data?.length || 0} de {info.data && info.data.plan.maxBarbers > 50 ? 'ilimitados' : info.data?.plan.maxBarbers} en el plan {info.data?.plan.name}.</T>
          </Card>

          <Card>
            <H size={18}>Servicios</H>
            <T size={12.5} color={C.mut}>Nombre · minutos · precio $</T>
            {(svcs.data || []).map((sv) => (
              <ServiceRow key={sv.id + sv.name + sv.minutes + sv.priceUsd} svc={sv} onSave={(b) => run(`/services/${sv.id}`, b, 'Servicio guardado', 'PATCH')} onDelete={() => run(`/services/${sv.id}`, {}, 'Servicio quitado', 'DELETE')} />
            ))}
            <Row style={{ flexWrap: 'nowrap' }}>
              <TextInput value={newSvc} onChangeText={setNewSvc} placeholder="Nuevo servicio" placeholderTextColor="#9AA0AD" style={[s.input, { flex: 1 }]} />
              <Btn title="Agregar" disabled={!newSvc.trim()} onPress={() => { run('/services', { name: newSvc.trim(), minutes: 30, priceUsd: 5 }, 'Agregado: ajusta minutos y precio'); setNewSvc(''); }} />
            </Row>
          </Card>

          <Card>
            <H size={18}>Equipo y accesos</H>
            <T size={14} color={C.mut}>Cada persona entra con su correo: recepción maneja la cola, los clientes y la caja; cada {terms.pro} ve solo su puesto y los mensajes.</T>
            <Btn kind="tealSoft" title="Administrar equipo" onPress={() => router.push('/equipo')} />
          </Card>

          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <H size={18}>Plan {info.data?.plan.name} · {money(info.data?.plan.priceUsd)} al mes</H>
              {info.data ? <Pill text={info.data.subscription.state === 'trial' ? `Prueba · quedan ${info.data.subscription.daysLeft} días` : info.data.subscription.state === 'active' ? `Al día · ${info.data.subscription.daysLeft} días` : 'Vencido'} tone={info.data.subscription.state === 'due' ? 'due' : info.data.subscription.state === 'trial' ? 'trial' : 'ok'} /> : null}
            </Row>
            <Row>
              {(['basico', 'pro'] as const).map((k) => (
                <Btn key={k} small kind={t.plan === k ? 'soft' : 'primary'} disabled={t.plan === k} title={t.plan === k ? `Plan actual: ${k === 'pro' ? 'Pro' : 'Básico'}` : `Cambiar a ${k === 'pro' ? 'Pro ($29)' : 'Básico ($15)'}`}
                  onPress={() => run('/plan', { plan: k }, 'Plan cambiado')} />
              ))}
            </Row>
            <T size={13} color={C.mut}>Para pagar, envía el monto por Pago Móvil o Zelle{t.bcvRate && info.data ? ` (${bs(info.data.plan.priceUsd, t.bcvRate)} a tasa BCV)` : ''} con el nombre del negocio en el concepto. El equipo de Nextchair lo confirma.</T>
          </Card>
        </>
      ) : null}
      <ErrorText error={act.error} />
    </Screen>
  );
}
