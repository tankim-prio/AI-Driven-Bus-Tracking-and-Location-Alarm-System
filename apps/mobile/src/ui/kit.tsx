import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import qrcode from 'qrcode-generator';
import icons from './icons.json';
import { STOPS, type BusView } from '../demo/engine';
import { realMap, RealMap } from './RealMap';

export type IconName = keyof typeof icons;
export type Lang = 'bn' | 'en';
export type Accent = 'student' | 'driver' | 'admin';

const base = { light: { bg: '#F2F6FB', card: '#FFFFFF', text: '#132B45', muted: '#526780', line: '#DBE4EF', field: '#F2F6FB', pill: '#DCE8FF' }, dark: { bg: '#0B1B2E', card: '#1B3451', text: '#FFFFFF', muted: '#BDD0E7', line: '#38516A', field: '#12263D', pill: '#2C4A6E' } };
const accents = {
  student: { accent: '#194FC0', deep: '#102B4B', onDark: '#8DB4FF' },
  driver: { accent: '#006858', deep: '#083F42', onDark: '#6FE0C8' },
  admin: { accent: '#3849B2', deep: '#1D2856', onDark: '#AEB9FF' },
};
export const RED = '#A5311D';
export const RUST = '#762E14';
export interface Theme { bg: string; card: string; text: string; muted: string; line: string; field: string; pill: string; accent: string; deep: string; link: string; dark: boolean; k: number }
export const makeTheme = (dark: boolean, a: Accent, large: boolean): Theme => ({ ...base[dark ? 'dark' : 'light'], accent: accents[a].accent, deep: accents[a].deep, link: dark ? accents[a].onDark : accents[a].accent, dark, k: large ? 1.2 : 1 });
export const ThemeCtx = createContext<Theme>(makeTheme(false, 'student', false));
export const useTheme = () => useContext(ThemeCtx);

export const digits = (s: string | number, l: Lang) => (l === 'bn' ? String(s).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[+d]!) : String(s).replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d))));

export function T({ s = 16, b, c, style, children, lines, a11y }: { s?: number; b?: boolean; c?: string; style?: StyleProp<TextStyle>; children: React.ReactNode; lines?: number; a11y?: 'header' }) {
  const t = useTheme();
  return <Text accessibilityRole={a11y} numberOfLines={lines} style={[{ fontSize: s * t.k, lineHeight: s * t.k * 1.45, color: c ?? t.text, fontWeight: b ? '700' : '400' }, styles.font, style]}>{children}</Text>;
}
export function Icon({ n, s = 22, c }: { n: IconName; s?: number; c?: string }) {
  const t = useTheme();
  return <Text accessible={false} importantForAccessibility="no" aria-hidden style={{ fontFamily: 'BtlasIcons', fontSize: s, lineHeight: s, width: s, color: c ?? t.text, fontWeight: '400' }}>{String.fromCodePoint(icons[n])}</Text>;
}

export interface Row {
  label: string; value?: string; onPress?: () => void; danger?: boolean; icon?: IconName;
  toggle?: { on: boolean; set: (v: boolean) => void };
  input?: { value: string; set: (v: string) => void; secret?: boolean; numeric?: boolean; hint?: string };
  pick?: { options: { v: string; label: string }[]; value: string; set: (v: string) => void };
}
export type Pattern = 'hero' | 'list' | 'form' | 'status' | 'warn' | 'map' | 'stats' | 'toggle' | 'alarm' | 'scan' | 'full' | 'chat';
export interface Spec {
  title: string; pattern: Pattern; kicker?: string; head: string; desc?: string; rows?: Row[];
  action?: { label: string; onPress: () => void; danger?: boolean };
  second?: { label: string; onPress: () => void; danger?: boolean; icon?: IconName };
  pending?: boolean; badge?: { label: string; tone: 'good' | 'warn' | 'bad' }; map?: { buses: BusView[]; me?: number; focus?: string }; qr?: string; bars?: { v: number; label: string }[]; footnote?: string;
}

const PTS: [number, number, number][] = [[-7, 0.02, 0.96], [0, 0.22, 0.74], [6, 0.42, 0.5], [12, 0.63, 0.58], [20, 0.86, 0.2]];
const at = (km: number): [number, number] => {
  const k = Math.max(-7, Math.min(20, km));
  for (let i = 1; i < PTS.length; i++) { const [a, x, y] = PTS[i - 1]!, [b, u, w] = PTS[i]!; if (k <= b) { const f = (k - a) / (b - a); return [x + f * (u - x), y + f * (w - y)]; } }
  return [0.86, 0.2];
};
const phaseColor = (b: BusView) => (b.quality !== 'LIVE' || b.phase === 'scheduled' || b.phase === 'ended' ? '#5E6E80' : b.phase === 'broken' ? '#B3261E' : b.phase === 'paused' || b.late > 2 ? '#A84300' : b.phase === 'at_stop' ? '#194FC0' : '#0A6B4F');

export function RouteMap({ lang, h, buses, me, focus, note }: { lang: Lang; h: number; buses: BusView[]; me?: number; focus?: string; note: string }) {
  const t = useTheme();
  const [w, setW] = useState(376);
  const land = t.dark ? '#223A35' : '#E9EEE6', park = t.dark ? '#2B4B3C' : '#C7E3C6', road = t.dark ? '#33506B' : '#FFFFFF', water = t.dark ? '#1D4864' : '#A9D8EE';
  const line = (x1: number, y1: number, x2: number, y2: number, th: number, color: string, key: string) => {
    const dx = (x2 - x1) * w, dy = (y2 - y1) * h, len = Math.hypot(dx, dy);
    return <View key={key} style={{ position: 'absolute', left: ((x1 + x2) / 2) * w - len / 2, top: ((y1 + y2) / 2) * h - th / 2, width: len, height: th, borderRadius: th, backgroundColor: color, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }} />;
  };
  const shown = focus ? [...buses].sort((a, b) => Number(a.t.id === focus) - Number(b.t.id === focus)) : buses;
  return (
    <View accessible accessibilityLabel={note} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: h, backgroundColor: land, overflow: 'hidden' }}>
      {[[0.02, 0.05, 0.2, 0.28], [0.55, 0.7, 0.24, 0.3], [0.3, 0.08, 0.12, 0.2], [0.88, 0.45, 0.14, 0.3]].map(([x, y, a, b], i) => <View key={i} style={{ position: 'absolute', left: x! * w, top: y! * h, width: a! * w, height: b! * h, backgroundColor: park, borderRadius: 8, transform: [{ rotate: '-14deg' }] }} />)}
      {line(-0.1, 0.42, 1.1, 0.36, h * 0.13, water, 'river')}
      {[0.1, 0.3, 0.5, 0.7, 0.9].map(x => line(x - 0.08, -0.1, x + 0.08, 1.1, 4, road, `v${x}`))}
      {[0.15, 0.62, 0.86].map(y => line(-0.05, y + 0.06, 1.05, y - 0.06, 4, road, `h${y}`))}
      {PTS.slice(1).map((p, i) => line(PTS[i]![1], PTS[i]![2], p[1], p[2], 6, '#194FC0', `r${i}`))}
      {STOPS.map((st, i) => { const [x, y] = at(st.km); return (
        <React.Fragment key={st.en}>
          <View style={{ position: 'absolute', left: x * w - 8, top: y * h - 8, width: 16, height: 16, borderRadius: 8, borderWidth: 4, borderColor: me === i ? '#0A6B4F' : '#194FC0', backgroundColor: '#FFF' }} />
          <View style={{ position: 'absolute', left: Math.min(Math.max(2, x * w - 65), w - 132), top: y * h + 11, width: 130, alignItems: 'center' }}><Text numberOfLines={1} style={[styles.font, { fontSize: 12.5, fontWeight: '700', color: t.text, backgroundColor: t.dark ? '#0B1B2ECC' : '#FFFFFFD9', paddingHorizontal: 5, borderRadius: 5 }]}>{st[lang]}</Text></View>
        </React.Fragment>); })}
      {shown.map(b => { const [x, y] = at(b.km); return (
        <View key={b.t.id} style={{ position: 'absolute', left: Math.min(Math.max(2, x * w - 25), w - 52), top: Math.max(2, y * h - 41), alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: phaseColor(b), borderRadius: 9, paddingHorizontal: 7, height: 28, borderWidth: 2, borderColor: '#FFF' }}>
            <Icon n="directions_bus" s={14} c="#FFF" /><Text style={[styles.font, { color: '#FFF', fontWeight: '700', fontSize: 14 }]}>{digits(b.t.bus, lang)}</Text>
          </View>
        </View>); })}
      <Text style={[styles.font, { position: 'absolute', left: 8, bottom: 6, fontSize: 11.5, color: t.text, backgroundColor: t.dark ? '#0B1B2ECC' : '#FFFFFFE6', paddingHorizontal: 6, borderRadius: 5 }]}>{note}</Text>
    </View>
  );
}

function Qr({ text }: { text: string }) {
  const m = useMemo(() => { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_x, c) => q.isDark(r, c))); }, [text]);
  return <View accessibilityLabel="QR" accessible style={{ backgroundColor: '#FFF', padding: 14, borderRadius: 14, alignSelf: 'center', marginBottom: 14 }}>{m.map((r, i) => <View key={i} style={{ flexDirection: 'row' }}>{r.map((d, j) => <View key={j} style={{ width: 6, height: 6, backgroundColor: d ? '#000' : '#FFF' }} />)}</View>)}</View>;
}

function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  const t = useTheme();
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={label} hitSlop={10} onPress={() => set(!on)} style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: on ? t.accent : t.dark ? '#5A7088' : '#8395A8', alignItems: on ? 'flex-end' : 'flex-start' }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFF' }} /></Pressable>;
}

function RowView({ r, first }: { r: Row; first: boolean }) {
  const t = useTheme();
  const box: ViewStyle = { minHeight: 52, paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderTopColor: t.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 };
  const label = <T s={16} b c={r.danger ? (t.dark ? '#FFB4A5' : RED) : undefined} style={{ flexShrink: 1, flexGrow: r.value || r.input ? 0 : 1 }}>{r.label}</T>;
  if (r.pick) return (
    <View style={[box, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>{label}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{r.pick.options.map(o => { const on = o.v === r.pick!.value; return <Pressable key={o.v} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => r.pick!.set(o.v)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accent : t.field }}><T s={15} b={on} c={on ? '#FFF' : undefined}>{o.label}</T></Pressable>; })}</View>
    </View>);
  if (r.input) return (
    <View style={box}>{label}
      <TextInput accessibilityLabel={r.label} value={r.input.value} onChangeText={r.input.set} secureTextEntry={r.input.secret} keyboardType={r.input.numeric ? 'numeric' : 'default'} placeholder={r.input.hint} placeholderTextColor={t.muted} style={[styles.font, { flex: 1, maxWidth: 210, minHeight: 46, borderWidth: 1, borderColor: t.line, borderRadius: 11, paddingHorizontal: 12, color: t.text, backgroundColor: t.field, fontSize: 16 * t.k }]} />
    </View>);
  if (r.toggle) return <View style={box}>{label}<Toggle on={r.toggle.on} set={r.toggle.set} label={r.label} /></View>;
  const body = <>{r.icon && <Icon n={r.icon} s={20} c={r.danger ? RED : t.link} />}{label}{r.value !== undefined && <T s={15} c={t.muted} style={{ flexShrink: 1, flexGrow: 1, textAlign: 'right' }}>{r.value}</T>}{r.onPress && <Icon n="chevron_right" c={t.muted} />}</>;
  return r.onPress ? <Pressable accessibilityRole="button" onPress={r.onPress} style={({ pressed }) => [box, pressed && { opacity: 0.6 }]}>{body}</Pressable> : <View style={box}>{body}</View>;
}

export function Button({ label, onPress, danger, ghost, icon = 'arrow_forward' }: { label: string; onPress: () => void; danger?: boolean; ghost?: boolean; icon?: IconName }) {
  const t = useTheme(); const c = danger ? RED : t.accent;
  const fg = ghost ? (danger ? (t.dark ? '#FFB4A5' : RED) : t.link) : '#FFF';
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ minHeight: 54, borderRadius: 14, backgroundColor: ghost ? t.card : c, borderWidth: ghost ? 1.5 : 0, borderColor: fg, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }, pressed && { opacity: 0.8 }]}><T s={17} b c={fg}>{label}</T><Icon n={icon} s={20} c={fg} /></Pressable>;
}

const kick: Record<Pattern, [string, string]> = { hero: ['স্বাগতম', 'WELCOME'], list: ['সারাংশ', 'OVERVIEW'], form: ['বিবরণ', 'DETAILS'], status: ['অবস্থা', 'STATUS'], warn: ['খেয়াল করুন', 'ATTENTION'], map: ['রুট ০৩', 'ROUTE 03'], full: ['রুট ০৩', 'ROUTE 03'], stats: ['সারাংশ', 'OVERVIEW'], toggle: ['পছন্দ', 'PREFERENCES'], alarm: ['সতর্কতা', 'ALERT'], scan: ['QR • ডেমো', 'QR • DEMO'], chat: ['সহকারী', 'ASSISTANT'] };

export function SpecView({ spec, lang, mapNote, children }: { spec: Spec; lang: Lang; mapNote: string; children?: React.ReactNode }) {
  const t = useTheme(); const p = spec.pattern;
  const center = p === 'hero' || p === 'status' || p === 'warn' || p === 'alarm' || p === 'scan';
  const bg = p === 'warn' ? RUST : p === 'alarm' || p === 'hero' ? t.accent : t.deep;
  const ic: IconName = p === 'warn' ? 'warning' : p === 'alarm' ? 'alarm' : p === 'hero' ? 'directions_bus' : p === 'scan' ? 'qr_code_scanner' : spec.pending ? 'schedule' : 'check_circle';
  const max = spec.bars ? Math.max(1, ...spec.bars.map(b => b.v)) : 1;
  const tone = spec.badge && { good: ['#C9F2DF', '#07432F'], warn: ['#FFF1CE', '#6B3500'], bad: ['#FFD9D2', '#7A1B0C'] }[spec.badge.tone];
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 18, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ borderRadius: 21, overflow: 'hidden', backgroundColor: bg }}>
          {spec.map && (realMap ? <RealMap lang={lang} h={p === 'full' ? 400 : 240} buses={spec.map.buses} me={spec.map.me} trafficLabel={lang === 'bn' ? 'ট্রাফিক' : 'Traffic'} text={(x, on) => <T s={14} b c={on ? '#FFF' : '#132B45'}>{x}</T>} /> : <RouteMap lang={lang} h={p === 'full' ? 340 : 210} note={mapNote} {...spec.map} />)}
          <View accessibilityLiveRegion={p === 'alarm' || p === 'warn' ? 'assertive' : 'none'} style={[{ padding: 18 }, center && { alignItems: 'center', paddingVertical: 26 }]}>
            {center && !spec.qr && <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: '#FFFFFF22', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Icon n={ic} s={44} c="#FFF" /></View>}
            {spec.qr && <Qr text={spec.qr} />}
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <T s={12.5} b c="#A6EFE0">{spec.kicker ?? kick[p][lang === 'bn' ? 0 : 1]}</T>
              {spec.badge && <Text style={[styles.font, { fontSize: 13, fontWeight: '700', color: tone![1], backgroundColor: tone![0], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 7, overflow: 'hidden' }]}>{spec.badge.label}</Text>}
            </View>
            <T a11y="header" s={p === 'alarm' ? 35 : 27} b c="#FFF" style={center && { textAlign: 'center' }}>{spec.head}</T>
            {!!spec.desc && <T s={16} c="#E6EFFC" style={center && { textAlign: 'center' }}>{spec.desc}</T>}
            {spec.bars && <View accessible accessibilityLabel={spec.bars.map(b => `${b.label} ${b.v}`).join(', ')} style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>{spec.bars.map(b => <View key={b.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 118 }}><T s={14} b c="#FFF">{digits(b.v, lang)}</T><View style={{ width: '70%', height: Math.max(3, (b.v / max) * 66), backgroundColor: '#7FDCC8', borderRadius: 5 }} /><T s={12} c="#E6EFFC" lines={1}>{b.label}</T></View>)}</View>}
          </View>
        </View>
        {children}
        {!!spec.rows?.length && <View style={{ backgroundColor: t.card, borderRadius: 17, borderWidth: 1, borderColor: t.line, paddingHorizontal: 15 }}>{spec.rows.map((r, i) => <RowView key={`${i}${r.label}`} r={r} first={i === 0} />)}</View>}
        {!!spec.footnote && <T s={14} c={t.muted}>{spec.footnote}</T>}
      </ScrollView>
      {(spec.action || spec.second) && <View style={{ paddingHorizontal: 18, paddingVertical: 10, gap: 10, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.bg }}>
        {spec.second && <Button ghost {...spec.second} />}
        {spec.action && <Button {...spec.action} danger={spec.action.danger ?? false} />}
      </View>}
    </View>
  );
}

export function useTick(ms: number, f: () => void, on: boolean) {
  useEffect(() => { if (!on) return; const i = setInterval(f, ms); return () => clearInterval(i); }, [ms, f, on]);
}
export const styles = StyleSheet.create({ font: { fontFamily: undefined, includeFontPadding: false } });
