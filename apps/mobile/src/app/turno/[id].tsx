import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Sheet } from '@/components/modal';
import { useToast } from '@/components/toast';
import { Btn, ErrorText, Field, T } from '@/components/ui';
import { useTerms } from '@/lib/auth';
import { first, num2, short, waLink } from '@/lib/format';
import { useAct, useQueue, useServices, useTenantInfo } from '@/lib/hooks';
import { C } from '@/lib/theme';

export default function TurnoActions() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const terms = useTerms();
  const q = useQueue();
  const svcs = useServices();
  const info = useTenantInfo();
  const act = useAct(['queue', 'clients']);
  const [msg, setMsg] = useState('');
  const t = q.data?.tickets.find((x) => x.id === id);
  if (!t || t.status !== 'wait') return <Sheet title="Turno"><T color={C.mut}>Este turno ya no está en espera.</T></Sheet>;
  const shop = info.data?.tenant.name || 'la barbería';
  const ahead = t.position ?? 0;
  const free = (q.data?.barbers || []).filter((b) => !b.paused && !b.ticket);
  const auto = waLink(t.phone, `¡Hola ${first(t.name)}! Ya casi te toca en ${shop}: ${ahead ? `tienes ${ahead} ${ahead === 1 ? 'persona' : 'personas'} por delante` : 'eres el siguiente'}${t.etaMin ? ` (aprox. ${t.etaMin} min)` : ''}. ¡Te esperamos!`);
  const custom = waLink(t.phone, msg.trim() || `¡Hola ${first(t.name)}!`);
  const svc = svcs.data?.find((s) => s.id === t.serviceId);

  const run = (path: string, body: unknown, ok: string) => act.mutate({ path, body }, { onSuccess: () => { toast(ok); router.back(); } });

  return (
    <Sheet title={`Turno #${num2(t.number)} · ${short(t.name)}`}>
      <T color={C.mut}>{svc?.name || 'Servicio'} · {t.preferredBarberId ? `pidió a ${q.data?.barbers.find((b) => b.id === t.preferredBarberId)?.name}` : `cualquier ${terms.pro}`}{t.etaMin !== null ? ` · ~${t.etaMin} min` : ''}</T>
      {t.client?.notes ? <T>Nota: {t.client.notes}</T> : null}
      <View style={{ gap: 8 }}>
        {auto ? <Btn kind="wa" icon="wa" title="Avisar que ya casi le toca" onPress={() => Linking.openURL(auto)} style={{ justifyContent: 'flex-start' }} /> : null}
        {free.map((b) => <Btn key={b.id} kind="soft" title={`Pasar con ${b.name} ahora`} onPress={() => run(`/queue/${t.id}/seat`, { barberId: b.id }, `#${num2(t.number)} pasa con ${b.name}`)} style={{ justifyContent: 'flex-start' }} />)}
        <Btn kind="soft" title="No vino" onPress={() => run(`/queue/${t.id}/noshow`, {}, `#${num2(t.number)} marcado como que no vino`)} style={{ justifyContent: 'flex-start' }} />
      </View>
      {t.phone ? (
        <View style={{ gap: 8 }}>
          <Field label={`Mensaje libre por WhatsApp a ${first(t.name)}`} value={msg} onChangeText={setMsg} multiline placeholder="Escribe lo que quieras decirle" maxLength={500} />
          {custom ? <Btn kind="wa" icon="wa" title="Abrir en WhatsApp" onPress={() => Linking.openURL(custom)} /> : null}
        </View>
      ) : null}
      <ErrorText error={act.error} />
    </Sheet>
  );
}
