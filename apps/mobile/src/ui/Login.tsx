import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SERVER_URL } from '../config';
import { serverAddress } from '../core/address';
import { message, register, signIn, type Session } from '../live/api';
import { phone } from '../native/phone';
import { Button, digits, Icon, styles, T, useTheme, type IconName, type Lang } from './kit';

export type Role = 'student' | 'driver' | 'admin';
/** Sample accounts work inside this app only. The server never knows them. */
export const DEMO = { password: 'demo1234', users: { 'student@demo': 'student', 'driver@demo': 'driver', 'admin@demo': 'admin' } as Record<string, Role> };

function Field({ icon, label, value, set, secret, email, lang }: { icon: IconName; label: string; value: string; set: (v: string) => void; secret?: boolean; email?: boolean; lang: Lang }) {
  const t = useTheme(); const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 5 }}><T s={14.5} b>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, borderWidth: 1.5, borderColor: t.line, borderRadius: 14, paddingLeft: 13, backgroundColor: t.card }}>
        <Icon n={icon} c={t.muted} />
        <TextInput accessibilityLabel={label} value={value} onChangeText={set} secureTextEntry={!!secret && !show} autoCapitalize="none" autoCorrect={false} keyboardType={email ? 'email-address' : 'default'} style={[styles.font, { flex: 1, minWidth: 0, minHeight: 50, fontSize: 17, color: t.text }]} />
        {secret && <Pressable accessibilityRole="button" accessibilityLabel={show ? (lang === 'bn' ? 'পাসওয়ার্ড লুকান' : 'Hide password') : (lang === 'bn' ? 'পাসওয়ার্ড দেখান' : 'Show password')} onPress={() => setShow(v => !v)} style={{ width: 50, height: 50, alignItems: 'center', justifyContent: 'center' }}><Icon n={show ? 'visibility_off' : 'visibility'} c={t.muted} /></Pressable>}
      </View>
    </View>);
}

export function Login({ lang, setLang, onDemo, onLive }: { lang: Lang; setLang: (l: Lang) => void; onDemo: (r: Role) => void; onLive: (s: Session) => void }) {
  const t = useTheme(), bn = lang === 'bn', x = (a: string, b: string) => (bn ? a : b);
  const [f, setF] = useState<Record<string, string>>({ server: SERVER_URL });
  const [mode, setMode] = useState<'in' | 'up'>('in'), [server, setServer] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const v = (k: string) => f[k] ?? '', set = (k: string) => (s: string) => { setF(p => ({ ...p, [k]: s })); setNote(null); };
  const bad = (text: string) => setNote({ bad: true, text });
  const submit = async () => {
    const mail = v('email').trim().toLowerCase();
    if (mode === 'in' && mail.endsWith('@demo')) { const r = DEMO.users[mail]; return r && v('password') === DEMO.password ? onDemo(r) : bad(x('ইমেইল বা পাসওয়ার্ড ভুল।', 'Wrong email or password.')); }
    if (!mail || !v('password')) return bad(x('ইমেইল ও পাসওয়ার্ড দিন।', 'Enter your email and password.'));
    const base = serverAddress(v('server'));
    if (!base) { setServer(true); return bad(v('server') ? x('সার্ভারের ঠিকানা ঠিক নয়। ইন্টারনেটে https লাগবে।', 'The server address is not valid. Use https on the internet.') : x('আসল অ্যাকাউন্টের জন্য সার্ভারের ঠিকানা দিন।', 'A real account needs the server address.')); }
    setBusy(true);
    if (!(await phone.askLocalNetwork(base))) { setBusy(false); return bad(x('একই Wi-Fi-র সার্ভারে যেতে "Nearby devices" অনুমতি দিন।', 'Allow Nearby devices to reach a server on the same Wi-Fi.')); }
    try {
      if (mode === 'in') onLive(await signIn(base, mail, v('password')));
      else { await register(base, { institution_code: v('code').trim(), member_id: v('member').trim(), name: v('name').trim(), email: mail, password: v('password') }); setMode('in'); setNote({ bad: false, text: x('আবেদন জমা হয়েছে। অ্যাডমিন অনুমোদন দিলে লগইন করতে পারবেন।', 'Request sent. You can sign in after an admin approves it.') }); }
    } catch (e) { bad(message(e, lang)); }
    setBusy(false);
  };
  const who: [string, IconName, string, string][] = [['student@demo', 'person', x('শিক্ষার্থী', 'Student'), '#194FC0'], ['driver@demo', 'directions_bus', x('চালক', 'Driver'), '#006858'], ['admin@demo', 'grid_view', x('অ্যাডমিন', 'Admin'), '#3849B2']];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: '#102B4B', paddingHorizontal: 22, paddingTop: 20, paddingBottom: 44, flexDirection: 'row', alignItems: 'center', gap: 13 }}>
        <View style={{ width: 54, height: 54, borderRadius: 17, backgroundColor: '#FFB53D', alignItems: 'center', justifyContent: 'center' }}><Icon n="directions_bus" s={32} c="#102B4B" /></View>
        <View style={{ flex: 1 }}><T a11y="header" s={24} b c="#FFF">AI-BTLAS</T><T s={14} c="#D5E2F3">{x('বাস মিস নয়। স্টপ মিস নয়।', 'Never miss your bus or stop.')}</T></View>
        <Pressable accessibilityRole="button" accessibilityLabel={bn ? 'Switch to English' : 'বাংলায় দেখুন'} onPress={() => setLang(bn ? 'en' : 'bn')} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }}><T b c="#FFF">{bn ? 'English' : 'বাংলা'}</T></Pressable>
      </View>
      <View style={{ marginTop: -24, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: t.bg, padding: 22, gap: 15 }}>
        <T a11y="header" s={23} b>{mode === 'in' ? x('লগইন করুন', 'Sign in') : x('শিক্ষার্থী নিবন্ধন', 'Student registration')}</T>
        {mode === 'up' && <><Field icon="badge" label={x('প্রতিষ্ঠানের কোড', 'Institution code')} value={v('code')} set={set('code')} lang={lang} /><Field icon="person" label={x('পূর্ণ নাম', 'Full name')} value={v('name')} set={set('name')} lang={lang} /><Field icon="badge" label={x('শিক্ষার্থী আইডি', 'Student ID')} value={v('member')} set={set('member')} lang={lang} /></>}
        <Field icon="mail" email label={x('ইমেইল', 'Email')} value={v('email')} set={set('email')} lang={lang} />
        <Field icon="lock" secret label={mode === 'in' ? x('পাসওয়ার্ড', 'Password') : x('পাসওয়ার্ড (কমপক্ষে ১০ অক্ষর)', 'Password (10 or more letters)')} value={v('password')} set={set('password')} lang={lang} />
        {server && <Field icon="dns" label={x('সার্ভারের ঠিকানা', 'Server address')} value={v('server')} set={set('server')} lang={lang} />}
        {note && <View accessibilityLiveRegion="assertive" style={{ backgroundColor: note.bad ? '#FFD9D2' : '#C9F2DF', borderRadius: 12, padding: 12 }}><T s={15} b c={note.bad ? '#7A1B0C' : '#07432F'}>{note.text}</T></View>}
        <Button icon="login" label={busy ? x('একটু অপেক্ষা করুন…', 'Please wait…') : mode === 'in' ? x('লগইন', 'Sign in') : x('আবেদন পাঠান', 'Send request')} onPress={() => { if (!busy) void submit(); }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" onPress={() => { setMode(m => (m === 'in' ? 'up' : 'in')); setNote(null); }} style={{ minHeight: 44, justifyContent: 'center' }}><T s={15} b c={t.link}>{mode === 'in' ? x('নতুন শিক্ষার্থী', 'New student') : x('লগইনে ফিরুন', 'Back to sign in')}</T></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setServer(z => !z)} style={{ minHeight: 44, justifyContent: 'center' }}><T s={15} b c={t.link}>{x('সার্ভার', 'Server')}</T></Pressable>
        </View>
        {mode === 'in' && <View style={{ borderTopWidth: 1, borderTopColor: t.line, paddingTop: 15, gap: 10 }}>
          <T s={15} b>{x('ডেমো অ্যাকাউন্ট', 'Demo accounts')}</T>
          <T s={14} c={t.muted}>{x(`সার্ভার ছাড়াই দেখুন। একটি বেছে "লগইন" চাপুন। সব তথ্য নমুনা। পাসওয়ার্ড: ${DEMO.password}`, `Try it without a server. Choose one, then tap Sign in. All data is simulated. Password: ${DEMO.password}`)}</T>
          <View style={{ flexDirection: 'row', gap: 9 }}>{who.map(([m, icon, name, c]) => { const on = v('email') === m; return <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${name} ${x('ডেমো', 'demo')}`} accessibilityState={{ selected: on }} onPress={() => { setF(p => ({ ...p, email: m, password: DEMO.password })); setNote(null); }} style={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 13, borderRadius: 15, borderWidth: 2, borderColor: on ? c : t.line, backgroundColor: t.card }}><View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}><Icon n={icon} c="#FFF" /></View><T s={14} b lines={1}>{digits(name, lang)}</T></Pressable>; })}</View>
        </View>}
      </View>
    </ScrollView>);
}
