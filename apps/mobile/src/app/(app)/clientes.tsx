import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Avatar, Btn, Empty, Icon, Pill, Screen, s, T } from '@/components/ui';
import { ago, first, initials, money, plural, waLink } from '@/lib/format';
import { useBarbers, useClientCounts, useClients, useTenantInfo } from '@/lib/hooks';
import { C, TINTS } from '@/lib/theme';

const SEGS = [['todos', 'Todos'], ['frec', 'Frecuentes'], ['vip', 'VIP'], ['react', 'Para reactivar'], ['cumple', 'Cumplen este mes'], ['nuevos', 'Nuevos']] as const;

export default function Clientes() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [seg, setSeg] = useState<string>('todos');
  useEffect(() => { const h = setTimeout(() => setDebounced(q), 300); return () => clearTimeout(h); }, [q]);
  const list = useClients(debounced, seg);
  const counts = useClientCounts();
  const barbers = useBarbers();
  const info = useTenantInfo();
  const shop = info.data?.tenant.name || 'la barbería';
  const month = new Date().getMonth() + 1;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar por nombre, teléfono o nota" placeholderTextColor="#9AA0AD" style={[s.input, { paddingLeft: 42 }]} accessibilityLabel="Buscar clientes" />
          <View style={{ position: 'absolute', left: 14 }} pointerEvents="none"><Icon name="search" color={C.mut} size={20} /></View>
        </View>
        <Btn title="Nuevo" onPress={() => router.push({ pathname: '/cliente/[id]', params: { id: 'nuevo' } })} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {SEGS.map(([k, l]) => {
          const on = k === seg;
          return (
            <Pressable key={k} onPress={() => setSeg(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? C.teal : C.soft }}>
              <T size={14} weight="bold" color={on ? '#fff' : C.ink}>{l}{counts.data ? `  ${counts.data[k] ?? 0}` : ''}</T>
            </Pressable>
          );
        })}
      </ScrollView>
      {list.data?.length ? list.data.map((c, i) => {
        const [bg, fg] = TINTS[i % TINTS.length];
        const days = c.lastVisitAt ? Math.floor((Date.now() - new Date(c.lastVisitAt).getTime()) / 86400000) : 0;
        const cold = c.visits > 0 && days > 30;
        const bday = c.birthday && Number(c.birthday.slice(5, 7)) === month;
        const link = cold
          ? waLink(c.phone, `¡Hola ${first(c.name)}! Hace ${days} días que no te vemos por ${shop}. ¿Te apartamos un turno esta semana?`)
          : bday ? waLink(c.phone, `¡Hola ${first(c.name)}! En ${shop} sabemos que este mes es tu cumpleaños: tu próxima visita tiene regalo.`) : '';
        const fav = barbers.data?.find((b) => b.id === c.favBarberId)?.name;
        return (
          <Pressable key={c.id} onPress={() => router.push({ pathname: '/cliente/[id]', params: { id: c.id } })} accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: pressed ? C.soft : 'transparent' })}>
            <Avatar label={initials(c.name)} bg={bg} fg={fg} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <T weight="bold">{c.name}</T>
                {c.vip ? <Pill text="VIP" tone="orange" /> : null}
                {cold ? <Pill text="Inactivo" tone="due" /> : null}
              </View>
              <T size={13} color={C.mut} numberOfLines={1}>{plural(c.visits, 'visita')} · {money(c.spentUsd)} · {c.lastVisitAt ? `última ${ago(c.lastVisitAt)}` : 'sin visitas'}{fav ? ` · con ${fav}` : ''}</T>
            </View>
            {link ? <Btn small kind="wa" icon="wa" title="Escribir" onPress={() => Linking.openURL(link)} /> : null}
          </Pressable>
        );
      }) : <Empty text={list.isLoading ? 'Cargando…' : 'No hay clientes en este grupo.'} />}
    </Screen>
  );
}
