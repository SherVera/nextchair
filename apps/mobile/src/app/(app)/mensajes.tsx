import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, Switch, TextInput, View } from 'react-native';
import { useToast } from '@/components/toast';
import { Btn, Empty, Icon, Pill, s, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { ALL, staffName, threadOf, useChat } from '@/lib/chat';
import { bs, hhmm, money, shortDate } from '@/lib/format';
import { useAct } from '@/lib/hooks';
import { C } from '@/lib/theme';

export default function Mensajes() {
  const { member } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { me, msgs, staff, unread, mark } = useChat();
  const [thread, setThread] = useState<string>(ALL);
  const [text, setText] = useState('');
  const [aviso, setAviso] = useState(false);
  const act = useAct(['messages', 'cash']);
  const scroller = useRef<ScrollViewInstance>(null);

  const people = useMemo(() => [ALL, ...(staff.data || []).filter((x) => x.memberId !== me).map((x) => x.memberId)], [staff.data, me]);
  const list = useMemo(() => (msgs.data || []).filter((m) => threadOf(m, me) === thread).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [msgs.data, me, thread]);
  useEffect(() => { mark(thread); }, [thread, list.length, mark]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    act.mutate({ path: '/messages', body: { to: thread, kind: aviso ? 'aviso' : 'text', text: t } }, {
      onSuccess: () => { setText(''); setAviso(false); },
      onError: (e) => toast((e as Error).message),
    });
  };
  const label = (id: string) => staffName(staff.data, id).replace(' (dueño)', '').replace(' (recepción)', '');
  let lastDay = '';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 20, paddingVertical: 6 }} style={{ flexGrow: 0 }}>
        {people.map((p) => {
          const on = p === thread;
          return (
            <Pressable key={p} onPress={() => setThread(p)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? C.teal : C.soft, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T size={14} weight="bold" color={on ? '#fff' : C.ink}>{label(p)}</T>
              {!on && unread[p] ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView ref={scroller} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ padding: 20, gap: 12 }}>
        {list.length ? list.map((m) => {
          const mine = m.fromMemberId === me;
          const day = m.createdAt.slice(0, 10);
          const sep = day !== lastDay ? <View key={m.id + 'd'} style={{ alignSelf: 'center', backgroundColor: C.soft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 }}><T size={12} weight="bold" color={C.mut}>{shortDate(m.createdAt)}</T></View> : null;
          lastDay = day;
          const bubble = m.kind === 'pago' ? (
            <View style={{ borderWidth: 1.5, borderColor: C.line, borderTopWidth: 5, borderTopColor: C.orange, borderRadius: 18, padding: 14, gap: 6, minWidth: 240, backgroundColor: '#fff' }}>
              <Pill text="Reporte de pago" tone="orange" />
              <T size={26} weight="black">{money(m.amountUsd)}</T>
              <T size={14} color={C.mut}>{[m.method, m.ref ? `ref. ${m.ref}` : '', m.clientName, m.bcvRate ? bs(m.amountUsd || 0, m.bcvRate) : ''].filter(Boolean).join(' · ')}</T>
              {m.text ? <T size={15}>{m.text}</T> : null}
              {m.status === 'confirmado' ? <Pill text="Confirmado" tone="ok" /> : (
                <View style={{ gap: 8 }}>
                  <Pill text="Por confirmar" tone="due" />
                  {member?.role === 'owner' ? <Btn small title="Confirmar recibido" onPress={() => act.mutate({ path: `/messages/${m.id}/confirm` }, { onSuccess: () => toast('Pago confirmado') })} /> : null}
                </View>
              )}
            </View>
          ) : (
            <View style={{ backgroundColor: m.kind === 'aviso' ? (mine ? C.orange : C.orangeSoft) : mine ? C.teal : C.soft, borderRadius: 18, borderBottomRightRadius: mine ? 6 : 18, borderBottomLeftRadius: mine ? 18 : 6, paddingHorizontal: 14, paddingVertical: 10 }}>
              <T size={15} color={mine ? '#fff' : C.ink}>{m.kind === 'aviso' ? <T size={15} weight="bold" color={mine ? '#fff' : C.ink}>Aviso · </T> : null}{m.text}</T>
            </View>
          );
          return (
            <View key={m.id} style={{ gap: 12 }}>
              {sep}
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '84%', gap: 3, alignItems: mine ? 'flex-end' : 'flex-start' }}>
                {!mine ? <T size={12} weight="semibold" color={C.mut}>{staffName(staff.data, m.fromMemberId)}</T> : null}
                {bubble}
                <T size={12} color={C.mut}>{hhmm(m.createdAt)}</T>
              </View>
            </View>
          );
        }) : <Empty text={thread === ALL ? 'Escríbele algo a todo el equipo: un aviso, un recordatorio o lo que necesites.' : `Todavía no hay mensajes con ${label(thread)}.`} />}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderColor: C.line, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10, gap: 8, backgroundColor: '#fff' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Btn small kind="soft" icon="caja" title="Reportar pago" onPress={() => router.push({ pathname: '/reportar-pago', params: { to: thread } })} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.orangeSoft, borderRadius: 12, paddingHorizontal: 10, minHeight: 40 }}>
            <Switch value={aviso} onValueChange={setAviso} trackColor={{ true: C.orange, false: '#E8D2C2' }} thumbColor="#fff" accessibilityLabel="Enviar como aviso" />
            <T size={14} weight="semibold" color={C.orangeText}>Como aviso</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={text} onChangeText={setText} placeholder={thread === ALL ? 'Mensaje para todo el equipo' : `Mensaje para ${label(thread)}`} placeholderTextColor="#9AA0AD" style={[s.input, { flex: 1 }]} maxLength={1000} onSubmitEditing={send} returnKeyType="send" accessibilityLabel="Mensaje" />
          <Pressable onPress={send} accessibilityRole="button" accessibilityLabel="Enviar" style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center', opacity: text.trim() ? 1 : 0.5 }}>
            <Icon name="send" color="#fff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
