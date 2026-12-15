import { ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardTypeOptions,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C, F } from '@/lib/theme';

/* ---------- text ---------- */
export function T({ children, style, size = 16, weight = 'regular', color = C.ink, numberOfLines, onPress }: {
  children: ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: keyof typeof F; color?: string; numberOfLines?: number; onPress?: () => void;
}) {
  return <Text onPress={onPress} numberOfLines={numberOfLines} style={[{ fontFamily: F[weight], fontSize: size, color, lineHeight: Math.round(size * 1.35) }, style]}>{children}</Text>;
}
export const H = ({ children, size = 20, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) => (
  <T size={size} weight="black" style={[{ letterSpacing: -0.3 }, style]}>{children}</T>
);

/* ---------- icons (stroke, 24px grid) ---------- */
const P: Record<string, string> = {
  cola: 'M4 6h16M4 12h16M4 18h10',
  clientes: 'M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6',
  caja: 'M3 10h18M7 15h3',
  mensajes: 'M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z',
  ajustes: 'M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  plus: 'M12 5v14M5 12h14',
  wa: 'M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z',
  send: 'M4 12l16-8-6 16-2.5-6.5z',
  back: 'M15 5l-7 7 7 7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M20 20l-4.2-4.2',
  close: 'M6 6l12 12M18 6L6 18',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3',
  check: 'M5 12l5 5L20 7',
};
export function Icon({ name, size = 22, color = C.ink, width = 2 }: { name: keyof typeof P | string; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {name === 'clientes' && <Circle cx="9" cy="8" r="3.5" />}
      {name === 'caja' && <Rect x="3" y="6" width="18" height="13" rx="3" />}
      {name === 'ajustes' && <Circle cx="12" cy="12" r="3" />}
      {name === 'search' && <Circle cx="11" cy="11" r="6.5" />}
      <Path d={P[name] || ''} />
    </Svg>
  );
}

/* ---------- buttons ---------- */
type BtnKind = 'primary' | 'orange' | 'soft' | 'ghost' | 'white' | 'tealSoft' | 'wa';
const BTN: Record<BtnKind, { bg: string; fg: string }> = {
  primary: { bg: C.teal, fg: '#fff' },
  orange: { bg: C.orange, fg: '#fff' },
  soft: { bg: C.soft, fg: C.ink },
  ghost: { bg: 'transparent', fg: C.teal },
  white: { bg: '#fff', fg: C.teal },
  tealSoft: { bg: C.tealSoft, fg: C.tealDark },
  wa: { bg: C.okSoft, fg: C.ok },
};
export function Btn({ title, onPress, kind = 'primary', disabled, loading, icon, style, small, flex }: {
  title?: string; onPress?: () => void; kind?: BtnKind; disabled?: boolean; loading?: boolean; icon?: string; style?: StyleProp<ViewStyle>; small?: boolean; flex?: boolean;
}) {
  const k = BTN[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title || icon}
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [
        { minHeight: small ? 40 : 48, paddingHorizontal: title ? (small ? 12 : 16) : 12, borderRadius: 14, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        flex && { flex: 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={k.fg} /> : (
        <>
          {icon ? <Icon name={icon} color={k.fg} size={small ? 18 : 20} width={icon === 'plus' ? 2.6 : 2} /> : null}
          {title ? <T weight="bold" size={small ? 14 : 16} color={k.fg} numberOfLines={1}>{title}</T> : null}
        </>
      )}
    </Pressable>
  );
}

/* ---------- containers ---------- */
export function Screen({ children, scroll = true, pad = true, refresh }: { children: ReactNode; scroll?: boolean; pad?: boolean; refresh?: ReactNode }) {
  const inner = <View style={[pad && { paddingHorizontal: 20 }, { paddingBottom: 120, gap: 18 }]}>{children}</View>;
  return scroll ? <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: 6 }} keyboardShouldPersistTaps="handled" refreshControl={refresh as any}>{inner}</ScrollView> : <View style={{ flex: 1, backgroundColor: C.bg }}>{inner}</View>;
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.line, borderRadius: 20, padding: 16, gap: 10 }, style]}>{children}</View>
);
export const Row = ({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: 'wrap' }, style]}>{children}</View>
);
export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.soft, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 12, minWidth: 96 }}>
      <T size={20} weight="black" numberOfLines={1}>{value}</T>
      <T size={12.5} color={C.mut} numberOfLines={2}>{label}</T>
    </View>
  );
}
export function Pill({ text, tone = 'soft' }: { text: string; tone?: 'soft' | 'ok' | 'due' | 'trial' | 'orange' }) {
  const m = { soft: [C.soft, C.mut], ok: [C.okSoft, C.ok], due: [C.warnSoft, C.warn], trial: [C.tealSoft, C.teal], orange: [C.orangeSoft, C.orangeText] }[tone];
  return <View style={{ backgroundColor: m[0], paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start' }}><T size={12} weight="bold" color={m[1]}>{text}</T></View>;
}
export function Avatar({ label, bg, fg, size = 44, ring }: { label: string; bg: string; fg: string; size?: number; ring?: string }) {
  const inner = (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <T weight="black" size={size * 0.36} color={fg}>{label}</T>
    </View>
  );
  if (!ring) return inner;
  return <View style={{ padding: 2.5, borderRadius: size, borderWidth: 2.5, borderColor: ring, alignSelf: 'flex-start' }}>{inner}</View>;
}
export function Empty({ text }: { text: string }) {
  return <View style={{ backgroundColor: C.soft, borderRadius: 18, padding: 22 }}><T color={C.mut} style={{ textAlign: 'center' }}>{text}</T></View>;
}
export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><H size={19}>{title}</H>{right}</View>
      {children}
    </View>
  );
}

/* ---------- inputs ---------- */
export function Field({ label, value, onChangeText, placeholder, keyboardType, secure, multiline, autoCapitalize = 'sentences', maxLength }: {
  label: string; value: string; onChangeText: (v: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions; secure?: boolean; multiline?: boolean; autoCapitalize?: 'none' | 'sentences' | 'words'; maxLength?: number;
}) {
  return (
    <View style={{ gap: 6 }}>
      <T size={13} weight="semibold" color={C.mut}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA0AD"
        keyboardType={keyboardType}
        secureTextEntry={secure}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        style={[s.input, multiline && { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 }]}
      />
    </View>
  );
}
/** Horizontal list of choices (used instead of native pickers). */
export function Choice<V extends string>({ label, value, options, onChange }: { label?: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <T size={13} weight="semibold" color={C.mut}>{label}</T> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ minHeight: 42, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? C.teal : C.soft }}>
              <T size={14} weight="bold" color={on ? '#fff' : C.ink}>{o.label}</T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
export function ErrorText({ error }: { error?: unknown }) {
  if (!error) return null;
  return <T size={14} color={C.danger} weight="semibold">{(error as Error).message || 'Algo salió mal'}</T>;
}

export const s = StyleSheet.create({
  input: { minHeight: 50, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, fontFamily: F.regular, color: C.ink, backgroundColor: '#fff' },
});
