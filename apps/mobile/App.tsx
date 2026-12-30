import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, StatusBar, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import design from './src/design/screens.json';
import enText from './src/design/en.json';
import { act, hhmm, useDemo, type Role } from './src/demo/engine';
import { alarm, type AlarmStatus } from './src/native/alarm';
import { admin } from './src/screens/admin';
import type { Ctx, Ui } from './src/screens/ctx';
import { driver } from './src/screens/driver';
import { answer, live } from './src/screens/student';
import { digits, Icon, makeTheme, SpecView, styles, T, ThemeCtx, useTick, type IconName, type Pattern, type Row, type Spec } from './src/ui/kit';

type D = { title: string; pattern: string; head: string; desc: string; rows: { label: string; value?: string; to?: string }[]; action: { label: string; to?: string } };
const DESIGN = design as Record<string, D>;
const EN = enText as Record<string, string>;
export const LIVE: Record<string, (c: Ctx) => Spec> = { ...live, ...driver, ...admin };
const HOME: Record<Role, string> = { student: 'S01', driver: 'D01', admin: 'A01' };
const NAV: Record<Role, [string, IconName, string, string][]> = {
  student: [['S01', 'home', 'হোম', 'Home'], ['S08', 'map', 'ম্যাপ', 'Map'], ['S42', 'receipt_long', 'যাত্রা', 'Trips'], ['S49', 'chat', 'সহকারী', 'Ask'], ['C15', 'person', 'প্রোফাইল', 'Profile']],
  driver: [['D01', 'home', 'হোম', 'Home'], ['D06', 'map', 'পথ', 'Route'], ['D13', 'groups', 'যাত্রী', 'Riders'], ['D20', 'chat', 'সহকারী', 'Ask'], ['C15', 'person', 'প্রোফাইল', 'Profile']],
  admin: [['A01', 'home', 'হোম', 'Home'], ['A02', 'map', 'ফ্লিট', 'Fleet'], ['A04', 'grid_view', 'মডিউল', 'Modules'], ['A38', 'chat', 'সহকারী', 'Ask'], ['C15', 'settings', 'সেটিংস', 'Settings']],
};
const CHAT = ['S49', 'D20', 'A38'];

const common: Record<string, (c: Ctx) => Spec> = {
  C01: c => ({ title: c.t('স্বাগতম', 'Welcome'), pattern: 'hero', head: 'AI-BTLAS', desc: c.t('বাস মিস নয়। স্টপ মিস নয়।', 'Never miss your bus. Never miss your stop.'), rows: [{ label: c.t('ভাষা', 'Language'), pick: { value: c.lang, set: v => c.setUi({ lang: v as Ui['lang'] }), options: [{ v: 'bn', label: 'বাংলা' }, { v: 'en', label: 'English' }] } }], action: { label: c.t('শুরু করুন', 'Get started'), onPress: () => c.go('C12') } }),
  C02: c => ({ title: c.t('ভাষা', 'Language'), pattern: 'list', head: c.t('ভাষা বাছুন', 'Choose a language'), rows: [{ label: c.t('ভাষা', 'Language'), pick: { value: c.lang, set: v => c.setUi({ lang: v as Ui['lang'] }), options: [{ v: 'bn', label: 'বাংলা' }, { v: 'en', label: 'English' }] } }], action: { label: c.t('ঠিক আছে', 'Done'), onPress: c.back } }),
  C12: c => ({ title: c.t('ডেমো', 'Demo'), pattern: 'list', head: c.t('কে হিসেবে দেখবেন?', 'Who are you?'), desc: c.t('সব তথ্য নমুনা। আসল অ্যাপে সার্ভার ভূমিকা ঠিক করবে।', 'All data is simulated. In the real app the server sets your role.'), rows: [{ label: c.t('শিক্ষার্থী', 'Student'), value: c.t('বাস ধরুন', 'Catch a bus'), icon: 'person', onPress: () => c.setRole('student') }, { label: c.t('চালক', 'Driver'), value: c.t('ট্রিপ চালান', 'Run a trip'), icon: 'directions_bus', onPress: () => c.setRole('driver') }, { label: c.t('অ্যাডমিন', 'Admin'), value: c.t('সব দেখুন', 'Oversee it all'), icon: 'grid_view', onPress: () => c.setRole('admin') }], action: { label: c.t('শিক্ষার্থী হিসেবে শুরু', 'Start as a student'), onPress: () => c.setRole('student') } }),
  C17: c => ({ title: c.t('পড়ার সুবিধা', 'Reading'), pattern: 'toggle', head: c.t('নিজের মতো করুন', 'Make it comfortable'), rows: [{ label: c.t('ডার্ক মোড', 'Dark mode'), toggle: { on: c.ui.dark, set: v => c.setUi({ dark: v }) } }, { label: c.t('বড় লেখা', 'Large text'), toggle: { on: c.ui.large, set: v => c.setUi({ large: v }) } }], action: { label: c.t('ঠিক আছে', 'Done'), onPress: c.back } }),
};
common.C03 = common.C12!;
export const isLive = (id: string) => !!(LIVE[id] ?? common[id]) || CHAT.includes(id);

/** Screens that exist only as design so far. Links work; actions that need a server are declined honestly. */
function fromDesign(id: string, c: Ctx): Spec {
  const d = DESIGN[id]!;
  const tr = (s: string) => (c.lang === 'en' ? EN[s] ?? digits(s, 'en') : digits(s, 'bn'));
  const later = () => c.say(c.t('এই কাজটি সার্ভার যুক্ত হলে চালু হবে।', 'This works once the server is connected.'));
  const rows: Row[] = d.rows.map((r, i) => ({
    label: tr(r.label), value: r.value !== undefined ? tr(r.value) : undefined,
    ...(r.to ? { onPress: () => c.go(r.to!) } : d.pattern === 'toggle' ? { value: c.t('পরে', 'Later') } : {}), key: i,
  }));
  const pattern = (d.pattern === 'form' ? 'list' : d.pattern === 'full' ? 'map' : d.pattern) as Pattern;
  return {
    title: tr(d.title), pattern, head: tr(d.head), desc: tr(d.desc), rows, pending: true, ...(pattern === 'map' ? { map: { buses: [] } } : {}),
    action: { label: d.action.to ? tr(d.action.label) : tr(d.action.label), onPress: () => (d.action.to && d.pattern !== 'form' ? c.go(d.action.to) : later()) },
    footnote: c.t('ডিজাইনের নমুনা। এই পর্দার তথ্য বাস্তব নয়, কাজও এখনো চালু হয়নি।', 'Design sample. This screen’s data is not real and its functions are not built yet.'),
  };
}

function Chat({ c, accent }: { c: Ctx; accent: string }) {
  const [q, setQ] = useState(''); const [log, setLog] = useState<{ q: string; a: string }[]>([]);
  const ask = (x: string) => { const v = x.trim(); if (!v) return; setLog(l => [...l, { q: v, a: answer(c, v) }].slice(-6)); setQ(''); };
  const tips = c.role === 'driver' ? [c.t('সামনে কতজন অপেক্ষা করছে?', 'How many are waiting next?'), c.t('আদায় কত?', 'Any fares to collect?')] : c.role === 'admin' ? [c.t('এখন কতজন যাত্রী?', 'How many passengers now?'), c.t('কোন বাস দেরিতে?', 'Which bus is late?'), c.t('prediction accuracy কত?', 'What is the accuracy?')] : [c.t('কোন বাস ধরব?', 'Which bus should I take?'), c.t('বাস কোথায়?', 'Where is my bus?'), c.t('ভাড়া কত?', 'What is the fare?'), c.t('সিট খালি আছে?', 'Any free seats?')];
  const spec: Spec = { title: c.t('সহকারী', 'Assistant'), pattern: 'chat', head: c.t('কী জানতে চান?', 'What would you like to know?'), desc: c.t('শুধু ডেমোর বর্তমান তথ্য থেকে উত্তর দেয়।', 'Answers only from the current demo data.'), rows: tips.map(label => ({ label, onPress: () => ask(label) })) };
  return (
    <SpecView spec={spec} lang={c.lang} mapNote="">
      {log.map((m, i) => <View key={i} style={{ gap: 8 }}><View style={{ alignSelf: 'flex-end', backgroundColor: accent, borderRadius: 14, padding: 12, maxWidth: '85%' }}><T c="#FFF">{m.q}</T></View><View accessibilityLiveRegion="polite" style={{ alignSelf: 'flex-start', backgroundColor: c.ui.dark ? '#1B3451' : '#FFF', borderRadius: 14, padding: 12, maxWidth: '90%' }}><T>{m.a}</T></View></View>)}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput accessibilityLabel={c.t('প্রশ্ন', 'Question')} value={q} onChangeText={setQ} onSubmitEditing={() => ask(q)} placeholder={c.t('প্রশ্ন লিখুন', 'Type a question')} placeholderTextColor={c.ui.dark ? '#BDD0E7' : '#526780'} style={[styles.font, { flex: 1, minWidth: 0, minHeight: 50, borderRadius: 13, paddingHorizontal: 14, fontSize: 16, backgroundColor: c.ui.dark ? '#1B3451' : '#FFF', color: c.ui.dark ? '#FFF' : '#132B45', borderWidth: 1, borderColor: c.ui.dark ? '#38516A' : '#DBE4EF' }]} />
        <Pressable accessibilityRole="button" accessibilityLabel={c.t('পাঠান', 'Send')} onPress={() => ask(q)} style={{ width: 52, borderRadius: 13, backgroundColor: accent, alignItems: 'center', justifyContent: 'center' }}><Icon n="send" c="#FFF" /></Pressable>
      </View>
    </SpecView>
  );
}

export default function App({ start = 'C01' }: { start?: string }) {
  const s = useDemo();
  const [stack, setStack] = useState<string[]>([start]);
  const [role, setR] = useState<Role | null>(null);
  const [ui, setU] = useState<Ui>({ lang: 'bn', dark: false, large: false });
  const [form, setForm] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<AlarmStatus | null>(null);
  const [toast, setToast] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = stack[stack.length - 1]!;
  const go = useCallback((x: string) => setStack(k => (k[k.length - 1] === x ? k : [...k, x].slice(-30))), []);
  const back = useCallback(() => setStack(k => (k.length > 1 ? k.slice(0, -1) : k)), []);
  const reset = useCallback((x: string) => setStack(role ? (x === HOME[role] ? [x] : [HOME[role], x]) : [x]), [role]);
  const setRole = useCallback((r: Role) => { setR(r); setStack([HOME[r]]); }, []);
  const refresh = useCallback(() => { void alarm.status().then(setStatus); }, []);
  const say = useCallback((m: string) => { setToast(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 4000); }, []);
  const lang = ui.lang;
  const t = useCallback((bn: string, en: string) => (lang === 'bn' ? bn : en), [lang]);

  useEffect(() => { if (Platform.OS === 'web') return; const h = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length > 1) { back(); return true; } return false; }); return () => h.remove(); }, [stack.length, back]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useTick(250, useCallback(() => act.tick(0.25), []), s.speed > 0 && !s.hold);
  const a = s.alarm;
  useEffect(() => {
    if (!a) return alarm.stop();
    alarm.ring(a.stage);
    if (role === 'student') reset(`S${(a.kind === 'pickup' ? 15 : 28) + a.stage}`);
    // Only a new alarm should move the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a]);
  const missed = s.journey?.state === 'missed' ? s.journey.id : '';
  useEffect(() => { if (missed && role === 'student') reset('S36'); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [missed]);

  const c: Ctx = {
    s, lang, t, n: x => digits(x, lang), go, back, reset, f: (k, d = '') => form[k] ?? d, setF: (k, v) => setForm(p => ({ ...p, [k]: v })),
    ui, setUi: p => setU(x => ({ ...x, ...p })), role, setRole, status, refresh, say,
  };
  const theme = useMemo(() => makeTheme(ui.dark, role ?? 'student', ui.large), [ui, role]);
  const make = LIVE[id] ?? common[id];
  const spec = CHAT.includes(id) ? null : make ? make(c) : fromDesign(id, c);
  const nav = role ? NAV[role] : null;
  const barBtn = (icon: IconName, label: string, on: () => void, text?: string) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={on} style={({ pressed }) => [{ minHeight: 40, minWidth: 40, borderRadius: 10, backgroundColor: '#FFFFFF1F', flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 }, pressed && { opacity: 0.6 }]}><Icon n={icon} s={20} c="#FFF" />{!!text && <T s={13.5} b c="#FFF">{text}</T>}</Pressable>;
  const roleBtn = (r: Role, label: string) => <Pressable key={r} accessibilityRole="tab" accessibilityState={{ selected: role === r }} aria-selected={role === r} onPress={() => setRole(r)} style={{ flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: role === r ? '#FFF' : 'transparent' }}><T s={14} b c={role === r ? '#0F2037' : '#D5E2F3'}>{label}</T></Pressable>;

  return (
    <SafeAreaProvider><ThemeCtx.Provider value={theme}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0F2037' }}>
        <StatusBar barStyle="light-content" />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {role && <View style={{ backgroundColor: '#0F2037', paddingHorizontal: 12, paddingBottom: 8, paddingTop: 6, gap: 7 }}>
            <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: '#FFFFFF14', borderRadius: 11, padding: 2 }}>{roleBtn('student', t('শিক্ষার্থী', 'Student'))}{roleBtn('driver', t('চালক', 'Driver'))}{roleBtn('admin', t('অ্যাডমিন', 'Admin'))}</View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <View style={{ flex: 1 }}><T s={13.5} b c="#FFD98A">DEMO {digits(hhmm(s.now), lang)}</T></View>
              {barBtn(s.speed > 0 && !s.hold ? 'pause' : 'play_arrow', s.speed > 0 && !s.hold ? t('সময় থামান', 'Pause time') : t('সময় চালান', 'Run time'), () => act.setSpeed(s.speed > 0 && !s.hold ? 0 : 60))}
              {barBtn('skip_next', t('পরের ঘটনায় যান', 'Skip to the next event'), () => { if (s.journey && ['waiting', 'pending', 'confirmed'].includes(s.journey.state)) act.nextEvent(); else { act.advance(5); } }, s.journey && ['waiting', 'pending', 'confirmed'].includes(s.journey.state) ? t('পরের ঘটনা', 'Next event') : t('+৫ মিনিট', '+5 min'))}
              {barBtn(s.gpsLostAt === null ? 'gps_fixed' : 'gps_off', s.gpsLostAt === null ? t('GPS বন্ধ করে দেখুন', 'Turn GPS off') : t('GPS চালু করুন', 'Turn GPS on'), () => act.gps(s.gpsLostAt !== null))}
              {barBtn('restart_alt', t('শুরু থেকে', 'Restart demo'), () => { act.reset(); setForm({}); reset(HOME[role]); })}
            </View>
          </View>}
          <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, minHeight: 56, gap: 4 }}>
              {stack.length > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={t('পেছনে', 'Back')} onPress={back} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon n="arrow_back" /></Pressable> : <View style={{ width: 10 }} />}
              <View style={{ flex: 1 }}><T s={20} b lines={1}>{spec?.title ?? t('সহকারী', 'Assistant')}</T></View>
              <Pressable accessibilityRole="button" accessibilityLabel={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'} onPress={() => c.setUi({ lang: lang === 'bn' ? 'en' : 'bn' })} style={{ minWidth: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><T s={15} b c={theme.link}>{lang === 'bn' ? 'EN' : 'বাং'}</T></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={ui.dark ? t('লাইট মোড', 'Light mode') : t('ডার্ক মোড', 'Dark mode')} onPress={() => c.setUi({ dark: !ui.dark })} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon n={ui.dark ? 'light_mode' : 'dark_mode'} /></Pressable>
            </View>
            {a && role && role !== 'student' && <View style={{ backgroundColor: '#FFF1CE', padding: 10 }}><T s={14} b c="#5C2E00">{t('ছাত্রের ফোনে অ্যালার্ম বাজছে। "শিক্ষার্থী" হয়ে দেখুন।', 'An alarm is ringing for the student. Switch to Student to see it.')}</T></View>}
            {spec ? <SpecView key={id} spec={spec} lang={lang} mapNote={t('প্রতীকী ম্যাপ • স্কেল নয়', 'Schematic map • not to scale')} /> : <Chat key={id} c={c} accent={theme.accent} />}
            {!!toast && <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 18, right: 18, bottom: 90, backgroundColor: '#0F2037', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#FFFFFF33' }}><T c="#FFF">{toast}</T></View>}
          </View>
          {nav && <View style={{ flexDirection: 'row', backgroundColor: theme.card, borderTopWidth: 1, borderTopColor: theme.line, paddingVertical: 5 }}>{nav.map(([to, icon, bn, en]) => { const on = id === to; return <Pressable key={to} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => reset(to)} style={{ flex: 1, alignItems: 'center', minHeight: 52, justifyContent: 'center' }}><View style={{ paddingHorizontal: 16, paddingVertical: 3, borderRadius: 14, backgroundColor: on ? theme.pill : 'transparent' }}><Icon n={icon} s={23} c={on ? theme.link : theme.muted} /></View><T s={12.5} b={on} c={on ? theme.link : theme.muted} lines={1}>{t(bn, en)}</T></Pressable>; })}</View>}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemeCtx.Provider></SafeAreaProvider>
  );
}
