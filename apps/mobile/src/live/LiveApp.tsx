import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, View } from 'react-native';
import { alarmLeads, money } from '../core';
import { slice, type LinePoint, type MapData, type P } from '../core/geo';
import { alarm } from '../native/alarm';
import { phone, type Tracking } from '../native/phone';
import { digits, Icon, SpecView, T, useTheme, type IconName, type Lang, type Row, type Spec } from '../ui/kit';
import { Api, ApiError, eventId, message, type Complaint, type Fare, type Incident, type Journey, type Option, type Person, type Requests, type RouteInfo, type Session, type Setup, type Trip, type TripEta } from './api';

interface L { api: Api; lang: Lang; t: (bn: string, en: string) => string; n: (x: string | number) => string; say: (m: string) => void; run: (f: () => Promise<unknown>, done?: string) => void; tab: string; go: (tab: string) => void; me: Session; signOut: () => void; leave: () => void; dark: boolean; setUi: (p: { lang?: Lang; dark?: boolean }) => void }

/** Repeats a request. The last good answer is kept, together with its age, so the screen can say that it is old. */
function usePoll<V>(f: () => Promise<V>, ms: number, key = '') {
  const [r, setR] = useState<{ data: V | null; failed: boolean }>({ data: null, failed: false });
  const last = useRef(f); last.current = f;
  const load = useCallback(async () => { try { const data = await last.current(); setR({ data, failed: false }); } catch { setR(p => ({ data: p.data, failed: true })); } }, []);
  useEffect(() => {
    let on = true, t: ReturnType<typeof setTimeout>;
    const loop = async () => { await load(); if (on) t = setTimeout(() => void loop(), ms); };
    void loop(); return () => { on = false; clearTimeout(t); };
  }, [ms, load, key]);
  return { ...r, load };
}
const clock = (iso: string | number) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const stop = (l: L, r: RouteInfo | undefined, i: number) => { const s = r?.stops[i]; return s ? (l.lang === 'bn' ? s.name_bn : s.name_en) : '—'; };
const running = (t: Trip) => t.status === 'active' || t.status === 'paused';
const state = (l: L, t: Trip) => ({ scheduled: l.t('শুরু হয়নি', 'Not started'), active: l.t('চলছে', 'Running'), paused: l.t('বিরতি', 'Paused'), ended: l.t('শেষ', 'Ended'), cancelled: l.t('বাতিল', 'Cancelled') })[t.status];
const signal = (l: L, t: Trip | undefined, failed: boolean): Spec['badge'] => {
  if (failed) return { label: l.t('সংযোগ নেই', 'Offline'), tone: 'bad' };
  if (!t || !running(t)) return undefined;
  const age = t.location.age_s ?? 0, ago = age < 90 ? l.t(`${l.n(Math.round(age))} সেকেন্ড আগে`, `${Math.round(age)} s ago`) : l.t(`${l.n(Math.round(age / 60))} মিনিট আগে`, `${Math.round(age / 60)} min ago`);
  if (t.location.quality === 'LIVE') return { label: `LIVE • ${ago}`, tone: 'good' };
  return t.location.lat === null ? { label: l.t('GPS নেই', 'No GPS'), tone: 'warn' } : { label: l.t(`পুরোনো • ${ago}`, `Old • ${ago}`), tone: 'warn' };
};
function liveMap(l: L, r: RouteInfo | undefined, trips: Trip[], failed: boolean, o: { focus?: string; me?: number; own?: P; follow?: boolean } = {}): MapData | undefined {
  if (!r || r.stops.length < 2) return undefined;
  const line: LinePoint[] = r.line.length > 1 ? r.line.map(([lat, lon, km]) => [lon, lat, km]) : r.stops.map(s => [s.lon, s.lat, s.km]);
  const buses = trips.filter(t => running(t) && t.location.lat !== null);
  const live = !failed && buses.some(t => t.location.quality === 'LIVE');
  return {
    follow: o.follow, demo: !live, tag: failed ? l.t('সংযোগ নেই', 'OFFLINE') : live ? 'LIVE' : buses.length ? l.t('শেষ জানা অবস্থান', 'Last known position') : l.t('এখন কোনো বাস চলছে না', 'No bus is running'),
    stops: r.stops.map((s, i) => ({ id: String(i), name: stop(l, r, i), at: [s.lon, s.lat], me: o.me === i, up: i % 2 === 1 && i < r.stops.length - 1 })),
    roads: r.stops.slice(1).map((s, i) => ({ level: r.traffic[i]?.level ?? 'unknown', at: slice(line, r.stops[i]!.km, s.km) })),
    buses: buses.map(t => ({ id: t.id, label: l.n(t.bus), at: [t.location.lon!, t.location.lat!], color: failed || t.location.quality === 'STALE' || t.location.quality === 'UNKNOWN' ? '#5E6E80' : t.location.quality === 'LIVE' ? '#0A6B4F' : '#A84300', focus: o.focus === t.id })),
    ...(o.own ? { me: o.own } : {}),
  };
}
const wait = (l: L): Spec => ({ title: 'AI-BTLAS', pattern: 'status', pending: true, head: l.t('তথ্য আনছি…', 'Loading…') });
const code = (l: L, value: string, set: (v: string) => void): Row => ({ label: l.t('৬ অঙ্কের কোড', 'Six-digit code'), input: { value, set, numeric: true, hint: '000000' } });

// ---- student -----------------------------------------------------------------
function Student({ l }: { l: L }) {
  const { api, t, n } = l;
  const routes = usePoll(() => api.get<RouteInfo[]>('/routes'), 20000), trips = usePoll(() => api.get<Trip[]>('/schedules'), 4000), mine = usePoll(() => api.get<Journey[]>('/journeys'), 5000);
  const [from, setFrom] = useState('0'), [to, setTo] = useState(''), [hours, setHours] = useState('2'), [walk, setWalk] = useState('7'), [pin, setPin] = useState(''), [open, setOpen] = useState('');
  const r = routes.data?.[0], end = to || String((r?.stops.length ?? 1) - 1);
  const j = mine.data?.find(x => ['waiting', 'pending', 'confirmed', 'temp_exit'].includes(x.state));
  const trip = trips.data?.find(x => x.id === j?.trip_id), riding = j?.state === 'confirmed';
  const target = j ? (riding ? j.to_pos : j.from_pos) : 0;
  const eta = usePoll(async () => (j ? api.get<TripEta>(`/trips/${j.trip_id}/eta?stop=${target}`) : null), 6000, `${j?.id}${target}`);
  const options = usePoll(async () => (!(j && trip) && r && +from < +end ? api.get<{ options: Option[] }>(`/journeys/options?route_id=${r.id}&from_pos=${from}&to_pos=${end}&walk=${walk}&deadline=${encodeURIComponent(new Date(Date.now() + +hours * 3600000).toISOString())}`) : null), 15000, `${j && trip ? j.id : ''}${r?.id}${from}${end}${hours}${walk}`);
  const e = eta.data, failed = trips.failed || mine.failed;

  // A journey can end without the student touching anything, so say why the screen changed.
  const was = useRef(''), mineToClose = useRef(false);
  useEffect(() => {
    const old = mine.data?.find(x => x.id === was.current);
    if (old && !j && !mineToClose.current && (old.state === 'missed' || old.state === 'cancelled')) l.say(old.state === 'missed' ? t('ট্রিপ শেষ হয়েছে, আপনি ওঠেননি। অন্য বাস দেখুন।', 'The trip ended before you boarded. See other buses.') : t('অফিস এই ট্রিপ বাতিল করেছে। অন্য বাস দেখুন।', 'The office cancelled this trip. See other buses.'));
    was.current = j?.id ?? ''; if (j) mineToClose.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine.data]);
  const ready = usePoll(() => alarm.status(), 5000);

  // Phone alarms follow the earliest likely arrival. They stay set if the app is closed, using the last known estimate.
  const plan = useRef<Record<string, number>>({});
  const jid = j?.id ?? '', riderState = j?.state ?? '';
  useEffect(() => { plan.current = {}; phone.clearAlarms(); }, [jid, riderState]);
  useEffect(() => {
    if (!j || !e || e.stop !== target || e.passed || !(j.state === 'waiting' || riding)) return;
    const kind = riding ? 'dest' : 'pickup', name = `${t('বাস', 'Bus')} ${n(trip?.bus ?? '')}`;
    const at = e.eta ? Date.now() + e.eta.lo * 60000 : +new Date(e.scheduled);
    const [a, b, c] = riding ? [10, 5, 2] : alarmLeads({ prep: 5, walk: +walk, safety: 3 }) as [number, number, number];
    const text = riding ? [t('নামার প্রস্তুতি নিন', 'Get ready to get off'), t('স্টপ কাছে', 'Your stop is near'), t('এখনই নামবেন', 'Getting off soon'), t('স্টপে পৌঁছানোর কথা', 'You should be at your stop'), t('স্টপে পৌঁছেছেন', 'You have arrived')] : [t('প্রস্তুতি নিন', 'Get ready'), t('এখন বের হোন', 'Leave now'), t('বাস কাছেই', 'The bus is near'), t('বাস এখন আসার কথা', 'The bus is due now'), t('বাস এসে গেছে', 'The bus is here')];
    // The fourth is only an estimate and says so. The fifth rings when GPS has confirmed the arrival.
    [a, b, c, 0, -1].forEach((lead, i) => {
      const key = `${kind}${i + 1}`, when = i === 4 ? (e.arrived ? Date.now() + 500 : 0) : e.arrived ? 0 : at - lead * 60000, old = plan.current[key];
      if (when < Date.now() || (old !== undefined && (old < Date.now() || Math.abs(old - when) < 45000))) return;
      plan.current[key] = when; void phone.schedule(key, when, Math.min(4, i + 1), text[i]!, `${name} • ${stop(l, r, target)}`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);

  const act = (kind: string, extra: object = {}, done = '') => l.run(async () => { mineToClose.current = kind === 'cancel'; await api.post(`/journeys/${j!.id}/events`, { event_id: eventId(), kind, ...extra }); setPin(''); await mine.load(); if (kind === 'complete') { setOpen(j!.id); l.go('trips'); } }, done);
  if (l.tab === 'me') return <Profile l={l} />;
  if (l.tab === 'help') return <Help l={l} trip={j?.trip_id} />;
  if (l.tab === 'trips') return open ? <Receipt l={l} id={open} back={() => setOpen('')} /> : <SpecView lang={l.lang} spec={{ title: '', pattern: 'list', head: t('আমার যাত্রা', 'My journeys'), desc: mine.data?.length ? undefined : t('এখনো কোনো যাত্রা নেই।', 'No journeys yet.'), rows: (mine.data ?? []).map(x => ({ label: `${stop(l, r, x.from_pos)} → ${stop(l, r, x.to_pos)}`, value: ({ completed: t('সম্পন্ন', 'Completed'), missed: t('মিস', 'Missed'), cancelled: t('বাতিল', 'Cancelled') } as Record<string, string>)[x.state] ?? t('চলছে', 'Active'), ...(x.boarded_at ? { onPress: () => setOpen(x.id) } : {}) })) }} />;
  if (!r || !trips.data) return <SpecView spec={routes.failed || trips.failed ? { title: '', pattern: 'warn', head: t('সার্ভার পাওয়া যাচ্ছে না', 'Cannot reach the server'), desc: t('নেট ও সার্ভার দেখুন।', 'Check the network and the server.') } : wait(l)} lang={l.lang} />;
  if (j && trip) {
    const when = e?.passed ? t('বাস এই স্টপ পার হয়েছে', 'The bus has passed this stop') : e?.arrived ? t('বাস স্টপে', 'The bus is at the stop') : e?.eta && !failed ? t(`${n(Math.floor(e.eta.lo))}–${n(Math.ceil(e.eta.hi))} মিনিট`, `${Math.floor(e.eta.lo)}–${Math.ceil(e.eta.hi)} min`) : t('লাইভ সময় নেই', 'No live time');
    return <SpecView lang={l.lang} spec={{
      title: '', pattern: 'full', badge: signal(l, trip, failed), map: liveMap(l, r, trips.data, failed, { focus: trip.id, me: target }), kicker: `${t('বাস', 'BUS')} ${n(trip.bus)} • ${state(l, trip)}`, head: when,
      desc: `${riding ? t('নামবেন', 'Get off at') : t('উঠবেন', 'Board at')}: ${stop(l, r, target)}${e?.source === 'schedule' || !e?.eta ? ` • ${t('সূচি', 'timetable')} ${n(clock(e?.scheduled ?? trip.departs_at))}` : ''}`,
      rows: [...(ready.data && !(ready.data.notifications && ready.data.exact && ready.data.volume) ? [{ label: t('অ্যালার্ম নাও বাজতে পারে', 'The alarm may not ring'), danger: true, icon: 'warning' as IconName, value: !ready.data.notifications ? t('নোটিফিকেশন চালু করুন', 'Turn on notifications') : !ready.data.exact ? t('ঠিক সময়ের অনুমতি দিন', 'Allow exact timing') : t('অ্যালার্মের শব্দ বাড়ান', 'Raise the alarm volume'), ...(ready.data.notifications && ready.data.exact ? {} : { onPress: () => alarm.openSettings(ready.data!.notifications ? 'exact' : 'notifications') }) }] : []), ...(j.state === 'pending' ? [{ label: t('চালকের অনুমোদনের অপেক্ষা', 'Waiting for the driver to approve') }] : riding ? [] : [code(l, pin, setPin), { label: t('কোড কাজ করছে না', 'The code does not work'), value: t('চালককে জানান', 'Ask the driver'), onPress: () => act('manual_request') }]), { label: t('খালি সিট (যাচাই করা যাত্রী ধরে)', 'Free seats (verified riders only)'), value: `${n(trip.occupancy.free)} / ${n(trip.occupancy.capacity)}` }, { label: t('জরুরি সহায়তা', 'Emergency'), danger: true, icon: 'sos', onPress: () => l.go('help') }, ...(j.state === 'waiting' ? [{ label: e?.passed ? t('অন্য বাস দেখুন', 'See other buses') : t('এই বাসে যাব না', 'I will not take this bus'), onPress: () => act('cancel') }] : [])],
      action: riding ? { label: t('আমি নেমেছি', 'I got off'), onPress: () => act('complete') } : { label: t('বাসে উঠেছি', 'I am on the bus'), onPress: () => (pin.replace(/[০-৯]/g, d => digits(d, 'en')).length === 6 ? act('code', { code: digits(pin, 'en') }, t('ওঠা নিশ্চিত হয়েছে।', 'Boarding confirmed.')) : l.say(t('চালকের ফোনের ৬ অঙ্কের কোড লিখুন।', 'Enter the six digits shown on the driver’s phone.'))) },
    }} />;
  }
  const pick = (value: string, set: (v: string) => void, k: number, m: number) => ({ value, set, options: r.stops.map((_, i) => ({ v: String(i), label: stop(l, r, i) })).slice(k, m) });
  const risk = { low: t('সময়মতো', 'On time'), medium: t('ঝুঁকি আছে', 'Some risk'), high: t('দেরি হতে পারে', 'May be late') };
  return <SpecView lang={l.lang} spec={{
    title: '', pattern: 'full', map: liveMap(l, r, trips.data, failed, { me: +from }), kicker: r.name, head: t('কোন বাসে যাবেন?', 'Which bus?'), desc: options.data && !options.data.options.length ? t('এই সময়ে কোনো বাস নেই।', 'No bus at this time.') : t('নিচ থেকে একটি বাস বাছুন।', 'Choose a bus below.'),
    rows: [...(options.data?.options ?? []).map(o => ({ icon: 'directions_bus' as IconName, label: `${t('বাস', 'Bus')} ${n(o.trip.bus)}${o.suggested ? ` • ${t('পরামর্শ', 'suggested')}` : ''}`, value: `${n(clock(o.boards_at))}${o.source === 'gps' ? ' GPS' : ` ${t('সূচি', 'timetable')}`} • ${o.trip.occupancy.free ? risk[o.risk.level] : t('সিট নেই', 'full')}`, onPress: () => l.run(async () => { await alarm.askNotifications(); await api.post('/interests', { trip_id: o.trip.id, from_pos: +from, to_pos: +end }); await mine.load(); }) })),
      { label: t('কোথা থেকে', 'From'), pick: pick(from, v => { setFrom(v); if (+v >= +end) setTo(''); }, 0, -1) }, { label: t('কোথায়', 'To'), pick: pick(end, setTo, +from + 1, 99) }, { label: t('কত সময়ের মধ্যে পৌঁছাতে হবে', 'Arrive within'), pick: { value: hours, set: setHours, options: ['1', '2', '4', '12'].map(v => ({ v, label: t(`${n(v)} ঘণ্টা`, `${v} h`) })) } }, { label: t('স্টপে হেঁটে যেতে', 'Walk to the stop'), pick: { value: walk, set: setWalk, options: ['3', '7', '12', '20'].map(v => ({ v, label: t(`${n(v)} মিনিট`, `${v} min`) })) } }],
  }} />;
}
function Receipt({ l, id, back }: { l: L; id: string; back: () => void }) {
  const { t, n } = l, f = usePoll(() => l.api.get<Fare>(`/journeys/${id}/fare`), 5000, id), d = f.data;
  if (!d) return <SpecView spec={wait(l)} lang={l.lang} />;
  const st = { unpaid: t('বাকি', 'Unpaid'), claimed: t('চালকের যাচাই বাকি', 'Driver has not checked yet'), verified: t('পরিশোধিত', 'Paid'), disputed: t('আপত্তি জানানো হয়েছে', 'Disputed') }[d.status];
  const pay = (a: string) => l.run(async () => { await l.api.post(`/payments/${id}/${a}`); await f.load(); });
  return <SpecView lang={l.lang} spec={{ title: '', pattern: 'status', pending: d.status !== 'verified', kicker: d.status === 'verified' ? t('রসিদ', 'RECEIPT') : t('ভাড়া', 'FARE'), head: `৳${n(money(+d.total))}`, desc: st, rows: [{ label: t('দূরত্ব', 'Distance'), value: t(`${n(+d.km)} কিমি`, `${+d.km} km`) }, { label: t('মূল ভাড়া', 'Base fare'), value: `৳${n(money(+d.base))}` }, { label: t('ছাড়', 'Discount'), value: `৳${n(money(+d.discount))}` }, ...(d.status === 'claimed' || d.status === 'verified' ? [{ label: t('আপত্তি আছে', 'Dispute this'), onPress: () => pay('dispute') }] : [])], action: d.status === 'unpaid' ? { label: t('নগদ দিয়েছি', 'I paid in cash'), onPress: () => pay('claim') } : { label: t('ফিরুন', 'Back'), onPress: back } }} />;
}
function Help({ l, trip }: { l: L; trip?: string }) {
  const { t } = l, list = usePoll(() => l.api.get<Incident[]>('/incidents'), 5000), open = list.data?.find(i => !i.resolved_at && i.kind === 'sos');
  const send = (kind: Incident['kind']) => l.run(async () => { await l.api.post('/incidents', { id: eventId(), kind, ...(trip ? { trip_id: trip } : {}) }); await list.load(); });
  return <SpecView lang={l.lang} spec={{ title: '', pattern: 'warn', head: open ? (open.acknowledged_at ? t('অফিস দেখেছে', 'The office has seen it') : t('পাঠানো হয়েছে, এখনো কেউ দেখেনি', 'Sent, nobody has seen it yet')) : t('SOS পাঠাবেন?', 'Send SOS?'), desc: t('এটি শুধু অফিসের অ্যাপে যায়। জীবনের ঝুঁকি থাকলে ৯৯৯ নম্বরে ফোন করুন।', 'This reaches the office app only. If life is at risk, call 999.'), rows: l.me.role === 'driver' && trip ? [{ label: t('বাস বিকল', 'Bus broken down'), onPress: () => send('breakdown') }, { label: t('রাস্তা বন্ধ', 'Road blocked'), onPress: () => send('route') }] : [], ...(open ? {} : { action: { label: t('SOS পাঠান', 'Send SOS'), danger: true, onPress: () => send('sos') } }) }} />;
}

// ---- driver --------------------------------------------------------------------
function Driver({ l }: { l: L }) {
  const { api, t, n } = l;
  const routes = usePoll(() => api.get<RouteInfo[]>('/routes'), 20000), trips = usePoll(() => api.get<Trip[]>('/schedules'), 5000);
  const now = trips.data?.find(running), gps = usePoll<Tracking | null>(() => phone.tracking(), 2000), g = gps.data;
  const asks = usePoll(async () => (now ? api.get<Requests>(`/trips/${now.id}/requests`) : null), 5000, now?.id), qr = usePoll(async () => (now ? api.get<{ payload: string; code: string; code_expires_in: number }>(`/trips/${now.id}/qr`) : null), 5000, now?.id);
  const [sure, setSure] = useState<'' | 'ask' | 'left'>('');
  const track = async (id: string) => {
    if (!phone.canTrack) return l.say(t('GPS পাঠাতে Android অ্যাপ লাগবে।', 'Sending GPS needs the Android app.'));
    if (!(await phone.askLocation())) return l.say(t('লোকেশনের অনুমতি ছাড়া ছাত্ররা বাস দেখতে পাবে না।', 'Without location permission students cannot see the bus.'));
    await alarm.askNotifications();
    const k = await api.post<{ token: string }>(`/trips/${id}/upload-token`);
    const x = await phone.track(`${api.root}/trips/${id}/positions/batch`, k.token, t('ট্রিপ চলছে', 'Trip is running'), t('বাসের অবস্থান পাঠানো হচ্ছে', 'Sending the bus location'));
    if (x !== 'ok') l.say(x === 'location_off' ? t('ফোনের Location চালু করুন, তারপর "GPS চালু করুন" চাপুন।', 'Turn on Location on the phone, then tap Turn on GPS.') : t('GPS চালু হয়নি। আবার চেষ্টা করুন।', 'GPS did not start. Try again.'));
  };
  const drive = (id: string, a: string) => l.run(async () => {
    try { await api.post(`/trips/${id}/${a}${a === 'end' && sure === 'left' ? '?everyone_off=true' : ''}`); } catch (e) { if (e instanceof ApiError && e.code === 'passengers_unresolved') return setSure('left'); throw e; }
    if (a === 'end') { phone.stopTracking(); setSure(''); } if (a === 'start') await track(id); await trips.load(); });
  if (l.tab === 'me') return <Profile l={l} />;
  if (l.tab === 'help') return <Help l={l} trip={now?.id} />;
  const r = routes.data?.find(x => x.id === (now ?? trips.data?.[0])?.route_id) ?? routes.data?.[0];
  if (!trips.data || !r) return <SpecView spec={trips.failed ? { title: '', pattern: 'warn', head: t('সার্ভার পাওয়া যাচ্ছে না', 'Cannot reach the server'), desc: t('GPS চালু থাকলে পয়েন্ট ফোনে জমছে, নেট এলে যাবে।', 'If GPS is on, points are saved on the phone and sent later.') } : wait(l)} lang={l.lang} />;
  if (l.tab === 'riders') return <SpecView lang={l.lang} spec={now ? { title: '', pattern: 'scan', kicker: t('বোর্ডিং কোড', 'BOARDING CODE'), ...(qr.data ? { qr: qr.data.payload } : {}), head: qr.data ? n(qr.data.code) : '…', desc: t('যাত্রীরা এই ৬ অঙ্ক লিখবেন। প্রতি মিনিটে বদলায়।', 'Riders type these six digits. They change every minute.'), rows: [{ label: t('যাচাই করা যাত্রী', 'Verified riders'), value: `${n(now.occupancy.onboard)} / ${n(now.occupancy.capacity)}` }, ...r.stops.map((_, i) => ({ label: stop(l, r, i), value: t(`${n(now.occupancy.waiting[i] ?? 0)} জন অপেক্ষায়`, `${now.occupancy.waiting[i] ?? 0} waiting`) })), ...(asks.data?.boarding ?? []).map(b => ({ label: t(`${b.student} উঠেছেন? নিশ্চিত করুন`, `${b.student} on board? Confirm`), onPress: () => l.run(async () => { await api.post(`/journeys/${b.journey_id}/events`, { event_id: eventId(), kind: 'manual_approve' }); await asks.load(); }) })), ...(asks.data?.cash ?? []).map(b => ({ label: t(`${b.student} • ৳${n(money(+b.total))} নগদ পেয়েছি`, `${b.student} • ৳${money(+b.total)} cash received`), onPress: () => l.run(async () => { await api.post(`/payments/${b.journey_id}/verify`); await asks.load(); }, t('ভাড়া নিশ্চিত হয়েছে।', 'Fare confirmed.')) }))] } : { title: '', pattern: 'status', pending: true, head: t('ট্রিপ চলছে না', 'No trip is running'), desc: t('ট্রিপ শুরু করলে কোড দেখা যাবে।', 'The code appears once a trip starts.') }} />;
  const fresh = g?.running && g.at > Date.now() - 30000;
  if (now) {
    const next = r.stops.findIndex(s => s.km > (now.location.km ?? 0) + 0.1), ni = next < 0 ? r.stops.length - 1 : next;
    // The driver sees the phone's own position at once; students see it after the server accepts it.
    const own: Trip = fresh && g ? { ...now, location: { ...now.location, lat: g.lat, lon: g.lon, quality: 'LIVE' } } : now;
    return <SpecView lang={l.lang} spec={{
      title: '', pattern: 'full', map: liveMap(l, r, [own], false, { focus: now.id, me: ni, follow: true }), badge: fresh ? { label: g!.error ? t('GPS চালু • নেট নেই', 'GPS on • no network') : t('GPS চালু', 'GPS on'), tone: g!.error ? 'warn' : 'good' } : { label: g?.running ? t('GPS খুঁজছে', 'Finding GPS') : t('GPS বন্ধ', 'GPS off'), tone: 'bad' },
      kicker: `${t('বাস', 'BUS')} ${n(now.bus)} • ${state(l, now)}`, head: `${t('পরের স্টপ', 'Next')}: ${stop(l, r, ni)}`, desc: sure === 'left' ? t(`${n(now.occupancy.onboard)} জন "নেমেছি" চাপেননি। বাস দেখে নিশ্চিত করুন।`, `${now.occupancy.onboard} did not confirm getting off. Check the bus first.`) : t(`${n(now.occupancy.waiting[ni] ?? 0)} জন অপেক্ষায় • ${n(now.location.speed == null ? '—' : Math.round(now.location.speed))} কিমি/ঘণ্টা`, `${now.occupancy.waiting[ni] ?? 0} waiting • ${now.location.speed == null ? '—' : Math.round(now.location.speed)} km/h`),
      rows: [{ label: t('সার্ভারে পাঠানো', 'Sent to the server'), value: g?.sentAt ? n(clock(g.sentAt)) : t('এখনো না', 'Not yet') }, { label: t('ফোনে জমা পয়েন্ট', 'Points waiting on the phone'), value: n(g?.queued ?? 0) }, ...(g?.running ? [] : [{ label: t('GPS চালু করুন', 'Turn on GPS'), icon: 'gps_fixed' as IconName, onPress: () => l.run(() => track(now.id)) }]), { label: t('অনুরোধ ও নগদ', 'Requests and cash'), value: n((asks.data?.boarding.length ?? 0) + (asks.data?.cash.length ?? 0)), onPress: () => l.go('riders') }],
      second: sure ? { label: t('থাক', 'Keep going'), icon: 'close', onPress: () => setSure('') } : { label: t('ট্রিপ শেষ', 'End trip'), danger: true, icon: 'check_circle', onPress: () => setSure('ask') },
      action: sure ? { label: sure === 'left' ? t('সবাই নেমেছে', 'Everyone is off') : t('নিশ্চিত, শেষ', 'Yes, end it'), danger: true, onPress: () => drive(now.id, 'end') } : now.status === 'paused' ? { label: t('আবার চালু', 'Resume'), onPress: () => drive(now.id, 'resume') } : { label: t('বিরতি', 'Pause'), onPress: () => drive(now.id, 'pause') },
    }} />;
  }
  const list = trips.data.filter(x => x.status === 'scheduled'), first = list[0];
  return <SpecView lang={l.lang} spec={{ title: '', pattern: 'map', map: liveMap(l, r, [], trips.failed), head: first ? `${t('বাস', 'Bus')} ${n(first.bus)} • ${n(clock(first.departs_at))}` : t('আজ আর ট্রিপ নেই', 'No more trips'), desc: first ? t('শুরু করলে ট্রিপ শেষ না হওয়া পর্যন্ত শুধু বাসের অবস্থান পাঠানো হবে, ফোন লক থাকলেও।', 'Once started, only the bus location is sent until the trip ends, even with the screen locked.') : undefined, rows: list.slice(1).map(x => ({ label: `${t('বাস', 'Bus')} ${n(x.bus)} • ${n(clock(x.departs_at))}`, value: t('শুরু করুন', 'Start'), onPress: () => drive(x.id, 'start') })), ...(first ? { action: { label: t('ট্রিপ শুরু', 'Start trip'), onPress: () => drive(first.id, 'start') } } : {}) }} />;
}

// ---- admin -----------------------------------------------------------------------
function Admin({ l }: { l: L }) {
  const { api, t, n } = l;
  const routes = usePoll(() => api.get<RouteInfo[]>('/routes'), 20000), trips = usePoll(() => api.get<Trip[]>('/schedules'), 5000), alerts = usePoll(() => api.get<Incident[]>('/incidents'), 5000), setup = usePoll(() => api.get<Setup>('/admin/setup'), 30000);
  const [f, setF] = useState<Record<string, string>>({}), v = (k: string, d = '') => f[k] ?? d, set = (k: string) => (x: string) => setF(p => ({ ...p, [k]: x }));
  const r = routes.data?.[0], s = setup.data;
  if (l.tab === 'me') return <Profile l={l} />;
  if (!trips.data || !r) return <SpecView spec={trips.failed ? { title: '', pattern: 'warn', head: t('সার্ভার পাওয়া যাচ্ছে না', 'Cannot reach the server') } : wait(l)} lang={l.lang} />;
  const bus = (id: string | null) => { const x = trips.data!.find(k => k.id === id); return x ? `${t('বাস', 'Bus')} ${n(x.bus)}` : ''; };
  if (l.tab === 'alerts') { const list = alerts.data ?? [], kind = { sos: 'SOS', breakdown: t('বাস বিকল', 'Breakdown'), route: t('রাস্তা বন্ধ', 'Road blocked') }; const open = list.filter(i => !i.resolved_at); return <SpecView lang={l.lang} spec={{ title: '', pattern: open.length ? 'warn' : 'status', head: open.length ? t(`${n(open.length)}টি জরুরি বার্তা`, `${open.length} open ${open.length === 1 ? 'alert' : 'alerts'}`) : t('সব শান্ত', 'All quiet'), rows: list.slice(0, 20).map(i => ({ label: `${kind[i.kind]} ${bus(i.trip_id)} • ${n(clock(i.created_at))}`, danger: !i.acknowledged_at, value: i.resolved_at ? t('সমাধান', 'Resolved') : i.acknowledged_at ? t('সমাধান করুন', 'Resolve') : t('দেখেছি', 'Acknowledge'), ...(i.resolved_at ? {} : { onPress: () => l.run(async () => { await api.post(`/admin/incidents/${i.id}/${i.acknowledged_at ? 'resolve' : 'acknowledge'}`); await alerts.load(); }) }) })) }} />; }
  if (l.tab === 'people') return <People l={l} setup={setup} />;
  if (l.tab === 'plan') {
    const vid = v('bus', s?.vehicles[0]?.id), did = v('driver', s?.drivers[0]?.id), time = digits(v('time'), 'en');
    const add = () => { const m = /^(\d{1,2}):(\d{2})$/.exec(time); if (!m || +m[1]! > 23 || +m[2]! > 59) return l.say(t('সময় লিখুন, যেমন ০৮:৩০', 'Enter a time such as 08:30')); const d = new Date(); d.setHours(+m[1]!, +m[2]!, 0, 0); if (+d < Date.now()) d.setDate(d.getDate() + 1); l.run(async () => { await api.post('/admin/trips', { route_id: r.id, vehicle_id: vid, driver_id: did, departs_at: d.toISOString() }); await trips.load(); }, t('ট্রিপ যোগ হয়েছে।', 'Trip added.')); };
    return <SpecView lang={l.lang} spec={{ title: '', pattern: 'form', head: t('নতুন ট্রিপ', 'New trip'), desc: t('২৪ ঘণ্টার ঘড়িতে সময় দিন। পার হয়ে গেলে আগামীকাল ধরা হবে।', 'Use the 24-hour clock. A past time means tomorrow.'), rows: [{ label: t('ছাড়ার সময়', 'Departure'), input: { value: v('time'), set: set('time'), hint: '08:30' } }, { label: t('বাস', 'Bus'), pick: { value: vid, set: set('bus'), options: (s?.vehicles ?? []).map(x => ({ v: x.id, label: n(x.number) })) } }, { label: t('চালক', 'Driver'), pick: { value: did, set: set('driver'), options: (s?.drivers ?? []).map(x => ({ v: x.id, label: x.name })) } }, ...trips.data.flatMap((x): Row[] => { const open = ['scheduled', 'active', 'paused'].includes(x.status), name = `${t('বাস', 'Bus')} ${n(x.bus)} • ${n(clock(x.departs_at))}`; return [{ label: name, value: state(l, x), ...(open ? { onPress: () => set('trip')(v('trip') === x.id ? '' : x.id) } : {}) }, ...(open && v('trip') === x.id ? [{ label: x.status === 'scheduled' ? t('এই ট্রিপ বাতিল করুন', 'Cancel this trip') : t('অফিস থেকে ট্রিপ বন্ধ করুন', 'Close this trip from the office'), danger: true, icon: 'close' as IconName, onPress: () => l.run(async () => { await api.post(`/admin/trips/${x.id}/cancel`); set('trip')(''); await trips.load(); }, t('ট্রিপ বন্ধ হয়েছে।', 'Trip closed.')) }] : [])]; })], action: { label: t('ট্রিপ যোগ করুন', 'Add trip'), onPress: add } }} />;
  }
  const on = trips.data.filter(running), open = (alerts.data ?? []).filter(i => !i.resolved_at).length;
  return <SpecView lang={l.lang} spec={{ title: '', pattern: 'full', map: liveMap(l, r, trips.data, trips.failed), ...(trips.failed ? { badge: { label: t('সংযোগ নেই', 'Offline'), tone: 'bad' as const } } : {}), kicker: r.name, head: t(`${n(on.length)}টি বাস চলছে`, `${on.length} ${on.length === 1 ? 'bus' : 'buses'} running`), desc: t(`যাচাই করা যাত্রী ${n(on.reduce((a, x) => a + x.occupancy.onboard, 0))} • অপেক্ষায় ${n(on.reduce((a, x) => a + x.occupancy.waiting.reduce((p, q) => p + q, 0), 0))}`, `${on.reduce((a, x) => a + x.occupancy.onboard, 0)} verified riders • ${on.reduce((a, x) => a + x.occupancy.waiting.reduce((p, q) => p + q, 0), 0)} waiting`), rows: [{ label: t('জরুরি বার্তা', 'Alerts'), value: n(open), danger: open > 0, onPress: () => l.go('alerts') }, ...on.map(x => ({ icon: 'directions_bus' as IconName, label: `${t('বাস', 'Bus')} ${n(x.bus)}`, value: signal(l, x, trips.failed)?.label ?? '' }))] }} />;
}

type Person_ = Person & { status: 'pending' | 'active' | 'suspended' | 'deletion_requested' };
function People({ l, setup }: { l: L; setup: { data: Setup | null; load: () => Promise<void> } }) {
  const { api, t, n } = l, [page, setPage] = useState<'list' | 'driver' | 'vehicle' | 'fare'>('list'), [who, setWho] = useState<Person_ | null>(null), [q, setQ] = useState('');
  const [f, setF] = useState<Record<string, string>>({}), v = (k: string) => f[k] ?? '', set = (k: string) => (x: string) => setF(p => ({ ...p, [k]: x })), num = (k: string) => Number(digits(v(k), 'en'));
  const list = usePoll(() => api.get<Person_[]>(`/admin/users?status=all&q=${encodeURIComponent(q)}`), 15000, q), fares = usePoll(() => api.get<{ version: number; rate: string; minimum: string; discount: string }[]>('/admin/fare-policies'), 60000);
  const open = (p: typeof page) => { setF({}); setWho(null); setPage(p); }, back = { label: t('ফিরুন', 'Back'), icon: 'arrow_back' as IconName, onPress: () => open('list') };
  const role = { student: t('শিক্ষার্থী', 'Student'), driver: t('চালক', 'Driver'), admin: t('অ্যাডমিন', 'Admin') }, word = { pending: t('অনুমোদন বাকি', 'Needs approval'), active: t('সক্রিয়', 'Active'), suspended: t('স্থগিত', 'Suspended'), deletion_requested: t('মুছতে চান', 'Wants removal') };
  const send = (path: string, body: object, done: string) => l.run(async () => { await api.post(path, body); await Promise.all([list.load(), setup.load(), fares.load()]); open('list'); }, done);
  if (page === 'driver') return <SpecView lang={l.lang} spec={{ title: '', pattern: 'form', head: t('নতুন চালক', 'New driver'), desc: t('পাসওয়ার্ডটি চালককে জানান। তিনি পরে বদলাতে পারবেন।', 'Tell the driver this password. They can change it later.'), rows: [{ label: t('নাম', 'Name'), input: { value: v('name'), set: set('name') } }, { label: t('চালক আইডি', 'Driver ID'), input: { value: v('id'), set: set('id') } }, { label: t('ইমেইল', 'Email'), input: { value: v('email'), set: set('email') } }, { label: t('পাসওয়ার্ড (১০+)', 'Password (10+)'), input: { value: v('pw'), set: set('pw'), secret: true } }], second: back, action: { label: t('যোগ করুন', 'Add'), onPress: () => send('/admin/drivers', { name: v('name'), member_id: v('id'), email: v('email').trim(), password: v('pw') }, t('চালক যোগ হয়েছে।', 'Driver added.')) } }} />;
  if (page === 'vehicle') return <SpecView lang={l.lang} spec={{ title: '', pattern: 'form', head: t('নতুন বাস', 'New bus'), desc: (setup.data?.vehicles ?? []).map(x => n(x.number)).join(', '), rows: [{ label: t('বাস নম্বর', 'Bus number'), input: { value: v('no'), set: set('no'), hint: '05' } }, { label: t('নিবন্ধন', 'Registration'), input: { value: v('reg'), set: set('reg') } }, { label: t('আসন', 'Seats'), input: { value: v('cap'), set: set('cap'), numeric: true, hint: '50' } }], second: back, action: { label: t('যোগ করুন', 'Add'), onPress: () => send('/admin/vehicles', { number: digits(v('no'), 'en').trim(), registration: v('reg').trim(), capacity: num('cap') }, t('বাস যোগ হয়েছে।', 'Bus added.')) } }} />;
  if (page === 'fare') { const p = fares.data?.[0]; return <SpecView lang={l.lang} spec={{ title: '', pattern: 'form', head: p ? t(`এখন নীতি V${n(p.version)}`, `Policy V${p.version} in force`) : t('ভাড়ার নীতি', 'Fare policy'), desc: p ? t(`প্রতি কিমি ৳${n(money(+p.rate))} • সর্বনিম্ন ৳${n(money(+p.minimum))} • ছাড় ${n(+p.discount * 100)}%`, `৳${money(+p.rate)} per km • minimum ৳${money(+p.minimum)} • ${+p.discount * 100}% discount`) : undefined, rows: [{ label: t('প্রতি কিমি (৳)', 'Per km (৳)'), input: { value: v('rate'), set: set('rate'), numeric: true } }, { label: t('সর্বনিম্ন (৳)', 'Minimum (৳)'), input: { value: v('min'), set: set('min'), numeric: true } }, { label: t('ছাত্রছাড় (%)', 'Student discount (%)'), input: { value: v('dis'), set: set('dis'), numeric: true } }, { label: t('কার অনুমোদন', 'Approved by'), input: { value: v('src'), set: set('src') } }], footnote: t('পুরোনো যাত্রার ভাড়া বদলাবে না।', 'Fares of past journeys do not change.'), second: back, action: { label: t('চালু করুন', 'Put in force'), onPress: () => (v('rate') && v('min') && v('dis') ? send('/admin/fare-policies', { rate: num('rate'), minimum: num('min'), discount: Math.round(num('dis')) / 100, source: v('src').trim() }, t('নতুন ভাড়া চালু হয়েছে।', 'New fare in force.')) : l.say(t('সব ঘর পূরণ করুন।', 'Fill in every field.'))) } }} />; }
  if (who) {
    const status = (x: 'active' | 'suspended', reason: string, done: string) => send(`/admin/users/${who.id}/status`, { status: x, reason }, done);
    return <SpecView lang={l.lang} spec={{ title: '', pattern: who.status === 'deletion_requested' ? 'warn' : 'list', kicker: role[who.role], head: who.name, desc: `${who.member_id} • ${word[who.status]}`,
      rows: [...(who.status === 'active' ? [{ label: t('অ্যাকাউন্ট স্থগিত', 'Suspend'), danger: true, onPress: () => status('suspended', 'Suspended in the app', t('স্থগিত হয়েছে।', 'Suspended.')) }] : []), ...(who.role !== 'admin' && who.status !== 'deletion_requested' ? [{ label: t('নতুন পাসওয়ার্ড (১০+)', 'New password (10+)'), input: { value: v('pw'), set: set('pw') } }, { label: t('পাসওয়ার্ড দিন', 'Set password'), icon: 'lock' as IconName, onPress: () => (v('pw').length < 10 ? l.say(t('কমপক্ষে ১০ অক্ষর দিন।', 'Use at least 10 characters.')) : send(`/admin/users/${who.id}/password`, { password: v('pw') }, t('নতুন পাসওয়ার্ড তাঁকে জানান।', 'Tell them the new password.'))) }] : [])],
      second: back, ...(who.status === 'pending' || who.status === 'suspended' ? { action: { label: who.status === 'pending' ? t('অনুমোদন', 'Approve') : t('আবার চালু', 'Reactivate'), onPress: () => status('active', 'Approved in the app', t('অ্যাকাউন্ট চালু হয়েছে।', 'Account is active.')) } } : who.status === 'deletion_requested' ? { action: { label: t('তথ্য মুছুন', 'Remove data'), danger: true, onPress: () => send(`/admin/users/${who.id}/delete`, {}, t('ব্যক্তিগত তথ্য মোছা হয়েছে।', 'Personal details removed.')) } } : {}) }} />;
  }
  const all = list.data ?? [], due = all.filter(p => p.status === 'pending' || p.status === 'deletion_requested').length;
  return <SpecView lang={l.lang} spec={{ title: '', pattern: 'list', head: due ? t(`${n(due)} জন সিদ্ধান্তের অপেক্ষায়`, `${due} waiting for a decision`) : t('সবাই ঠিক আছে', 'Nothing waiting'), rows: [{ label: t('খুঁজুন', 'Search'), input: { value: q, set: setQ, hint: t('নাম বা আইডি', 'Name or ID') } }, ...all.slice(0, 50).map(p => ({ label: p.name, value: `${p.member_id} • ${p.status === 'active' ? role[p.role] : word[p.status]}`, danger: p.status === 'pending' || p.status === 'deletion_requested', onPress: () => { setF({}); setWho(p); } })), { label: t('চালক যোগ করুন', 'Add a driver'), icon: 'add', onPress: () => open('driver') }, { label: t('বাস যোগ করুন', 'Add a bus'), icon: 'directions_bus', onPress: () => open('vehicle') }, { label: t('ভাড়ার নীতি', 'Fare policy'), icon: 'receipt_long', onPress: () => open('fare') }] }} />;
}

// ---- account ---------------------------------------------------------------------
function Profile({ l }: { l: L }) {
  const { api, t, me } = l, [page, setPage] = useState<'main' | 'password' | 'write' | 'delete'>('main'), [f, setF] = useState<Record<string, string>>({}), [answer, setAnswer] = useState('');
  const list = usePoll(() => api.get<Complaint[]>('/complaints'), 15000);
  const v = (k: string) => f[k] ?? '', set = (k: string) => (x: string) => setF(p => ({ ...p, [k]: x })), open = (p: typeof page) => { setF({}); setPage(p); };
  const back = { label: t('ফিরুন', 'Back'), icon: 'arrow_back' as IconName, onPress: () => open('main') };
  if (page === 'password') return <SpecView lang={l.lang} spec={{ title: '', pattern: 'form', head: t('পাসওয়ার্ড বদলান', 'Change password'), desc: t('অন্য সব ফোন থেকে লগ আউট হবে।', 'Every other device will be signed out.'), rows: [{ label: t('এখনকার', 'Current'), input: { value: v('a'), set: set('a'), secret: true } }, { label: t('নতুন (১০+)', 'New (10+)'), input: { value: v('b'), set: set('b'), secret: true } }, { label: t('আবার লিখুন', 'Repeat'), input: { value: v('c'), set: set('c'), secret: true } }], second: back, action: { label: t('সংরক্ষণ', 'Save'), onPress: () => { if (v('b').length < 10) return l.say(t('কমপক্ষে ১০ অক্ষর দিন।', 'Use at least 10 characters.')); if (v('b') !== v('c')) return l.say(t('দুইবার একই পাসওয়ার্ড লিখুন।', 'The two passwords differ.')); l.run(async () => { await api.post('/auth/password', { current: v('a'), new: v('b') }); open('main'); }, t('পাসওয়ার্ড বদলেছে।', 'Password changed.')); } } }} />;
  if (page === 'write') return <SpecView lang={l.lang} spec={{ title: '', pattern: 'form', head: t('সমস্যা জানান', 'Report a problem'), desc: t('পাসওয়ার্ড বা কোড লিখবেন না।', 'Do not write passwords or codes.'), rows: [{ label: t('বিষয়', 'Topic'), pick: { value: v('k') || 'bus', set: set('k'), options: [{ v: 'bus', label: t('বাস', 'Bus') }, { v: 'fare', label: t('ভাড়া', 'Fare') }, { v: 'alarm', label: t('অ্যালার্ম', 'Alarm') }, { v: 'account', label: t('অ্যাকাউন্ট', 'Account') }] } }, { label: t('বর্ণনা', 'Details'), input: { value: v('d'), set: set('d') } }], second: back, action: { label: t('জমা দিন', 'Submit'), onPress: () => (v('d').trim().length < 3 ? l.say(t('একটু লিখুন, কী হয়েছে।', 'Please write what happened.')) : l.run(async () => { await api.post('/complaints', { category: v('k') || 'bus', text: v('d').trim() }); await list.load(); open('main'); }, t('জমা হয়েছে।', 'Submitted.'))) } }} />;
  if (page === 'delete') return <SpecView lang={l.lang} spec={{ title: '', pattern: 'warn', head: t('অ্যাকাউন্ট মুছবেন?', 'Delete the account?'), desc: t('সব ফোনে লগইন বন্ধ হবে। অফিস অনুরোধটি দেখে তথ্য মুছবে।', 'You will be signed out everywhere. The office then removes your data.'), second: back, action: { label: t('অনুরোধ পাঠান', 'Send request'), danger: true, onPress: () => l.run(async () => { await api.call('DELETE', '/users/me'); phone.clearAlarms(); l.signOut(); }) } }} />;
  const admin = me.role === 'admin', role = { student: t('শিক্ষার্থী', 'Student'), driver: t('চালক', 'Driver'), admin: t('অ্যাডমিন', 'Admin') }[me.role], waiting = (list.data ?? []).filter(x => !x.reply);
  return <SpecView lang={l.lang} spec={{
    title: '', pattern: 'list', kicker: role, head: me.name, desc: me.memberId,
    rows: [{ label: t('ভাষা', 'Language'), pick: { value: l.lang, set: x => l.setUi({ lang: x as Lang }), options: [{ v: 'bn', label: 'বাংলা' }, { v: 'en', label: 'English' }] } }, { label: t('ডার্ক মোড', 'Dark mode'), toggle: { on: l.dark, set: x => l.setUi({ dark: x }) } }, { label: t('অ্যালার্মের অনুমতি', 'Alarm permission'), onPress: () => alarm.openSettings('notifications') }, { label: t('পাসওয়ার্ড বদলান', 'Change password'), onPress: () => open('password') },
      ...(admin ? [...waiting.slice(0, 10).map(x => ({ label: x.from, value: x.text, onPress: () => { setF({ id: x.id }); setAnswer(''); } })), ...(v('id') ? [{ label: t('উত্তর', 'Reply'), input: { value: answer, set: setAnswer } }, { label: t('উত্তর পাঠান', 'Send reply'), icon: 'send' as IconName, onPress: () => l.run(async () => { await api.post(`/admin/complaints/${v('id')}/reply`, { text: answer.trim() }); setF({}); await list.load(); }, t('উত্তর গেছে।', 'Reply sent.')) }] : [])]
        : [{ label: t('সমস্যা জানান', 'Report a problem'), onPress: () => open('write') }, ...(list.data ?? []).slice(0, 5).map(x => ({ label: x.text, value: x.reply ?? t('উত্তরের অপেক্ষা', 'Awaiting a reply') })), ...(me.role === 'student' ? [{ label: t('অ্যাকাউন্ট মুছুন', 'Delete account'), danger: true, onPress: () => open('delete') }] : [])]),
      { label: t('সার্ভার', 'Server'), value: me.base.replace(/^https?:\/\//, '') }],
    action: { label: t('লগ আউট', 'Log out'), danger: true, onPress: l.leave },
  }} />;
}

// ---- shell --------------------------------------------------------------------------
type Nav = [string, IconName, string, string];
const NAV: Record<Session['role'], Nav[]> = {
  student: [['home', 'map', 'ম্যাপ', 'Map'], ['trips', 'receipt_long', 'যাত্রা', 'Trips'], ['help', 'sos', 'জরুরি', 'SOS'], ['me', 'person', 'প্রোফাইল', 'Profile']],
  driver: [['home', 'map', 'ট্রিপ', 'Trip'], ['riders', 'groups', 'যাত্রী', 'Riders'], ['help', 'sos', 'জরুরি', 'SOS'], ['me', 'person', 'প্রোফাইল', 'Profile']],
  admin: [['home', 'map', 'ফ্লিট', 'Fleet'], ['plan', 'schedule', 'সূচি', 'Plan'], ['people', 'groups', 'মানুষ', 'People'], ['alerts', 'warning', 'জরুরি', 'Alerts'], ['me', 'person', 'প্রোফাইল', 'Profile']],
};
export function LiveApp({ session, lang, dark, setUi, keep, signOut }: { session: Session; lang: Lang; dark: boolean; setUi: (p: { lang?: Lang; dark?: boolean }) => void; keep: (s: Session) => void; signOut: () => void }) {
  const th = useTheme(), [tab, go] = useState('home'), [toast, setToast] = useState(''), busy = useRef(false), [working, setWorking] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [api] = useState(() => new Api(session, keep, signOut));
  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en);
  useEffect(() => { if (Platform.OS === 'web') return; const h = BackHandler.addEventListener('hardwareBackPress', () => { if (tab === 'home') return false; go('home'); return true; }); return () => h.remove(); }, [tab]);
  const say = (m: string) => { setToast(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 5000); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const run = (f: () => Promise<unknown>, done = '') => { if (busy.current) return; busy.current = true; const slow = setTimeout(() => setWorking(true), 400); f().then(() => done && say(done), e => say(message(e, lang))).finally(() => { busy.current = false; clearTimeout(slow); setWorking(false); }); };
  useEffect(() => { void phone.askLocalNetwork(session.base); }, [session.base]);
  const leave = () => run(async () => {
    if (session.role === 'driver' && (await phone.tracking())?.running) return say(t('আগে ট্রিপ শেষ করুন।', 'End the trip first.'));
    await api.call('POST', '/auth/logout').catch(e => { if (!(e instanceof ApiError)) throw e; });
    phone.clearAlarms(); signOut();
  });
  const role = { student: t('শিক্ষার্থী', 'Student'), driver: t('চালক', 'Driver'), admin: t('অ্যাডমিন', 'Admin') }[session.role];
  const l: L = { api, lang, t, n: x => digits(x, lang), say, run, tab, go, me: session, signOut, leave, dark, setUi };
  const View_ = { student: Student, driver: Driver, admin: Admin }[session.role];
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, minHeight: 54, gap: 8 }}>
        <View style={{ flex: 1 }}><T s={20} b lines={1}>{t(...(NAV[session.role].find(x => x[0] === tab)!.slice(2) as [string, string]))}</T></View>
        <View style={{ backgroundColor: th.pill, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 4 }}><T s={13.5} b c={th.link}>{role}</T></View>
      </View>
      <View style={{ flex: 1 }}><View_ l={l} /></View>
      {working && <View accessibilityLiveRegion="polite" style={{ position: 'absolute', alignSelf: 'center', top: 62, backgroundColor: '#0F2037', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 }}><T s={14} c="#FFF">{t('একটু অপেক্ষা করুন…', 'Please wait…')}</T></View>}
      {!!toast && <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 18, right: 18, bottom: 90, backgroundColor: '#0F2037', borderRadius: 14, padding: 14 }}><T c="#FFF">{toast}</T></View>}
      <View style={{ flexDirection: 'row', backgroundColor: th.card, borderTopWidth: 1, borderTopColor: th.line, paddingVertical: 5 }}>{NAV[session.role].map(([id, icon, bn, en]) => { const on = id === tab; return <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => go(id)} style={{ flex: 1, alignItems: 'center', minHeight: 52, justifyContent: 'center' }}><View style={{ paddingHorizontal: 16, paddingVertical: 3, borderRadius: 14, backgroundColor: on ? th.pill : 'transparent' }}><Icon n={icon} s={23} c={on ? th.link : th.muted} /></View><T s={12.5} b={on} c={on ? th.link : th.muted} lines={1}>{t(bn, en)}</T></Pressable>; })}</View>
    </View>);
}
