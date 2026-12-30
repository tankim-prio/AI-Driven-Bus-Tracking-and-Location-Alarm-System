import { money } from '../core';
import { Linking } from 'react-native';
import { act, busView, etaTo, getState, hhmm, kmBetween, leads, options, stopTime, STOPS, target, trip, type Journey, type Trip } from '../demo/engine';
import { alarm, realAlarms } from '../native/alarm';
import type { Ctx, Screen } from './ctx';
import type { Row, Spec } from '../ui/kit';

export const stopName = (c: Ctx, i: number) => STOPS[i]![c.lang];
export const busName = (c: Ctx, id: string) => c.t(`বাস ${c.n(trip(id).bus)}`, `Bus ${trip(id).bus}`);
const route = (c: Ctx, a: number, b: number) => `${stopName(c, a)} → ${stopName(c, b)}`;
export const mins = (c: Ctx, m: number) => c.t(`${c.n(Math.max(0, Math.round(m)))} মিনিট`, `${Math.max(0, Math.round(m))} min`);
const active = (j: Journey | null) => !!j && ['waiting', 'pending', 'confirmed', 'temp_exit'].includes(j.state);
const riding = (j: Journey | null) => !!j && ['confirmed', 'temp_exit'].includes(j.state);

export function badge(c: Ctx, t: Trip): Spec['badge'] {
  const b = busView(t);
  if (b.phase === 'scheduled') return { label: c.t('সময়সূচি', 'Schedule'), tone: 'warn' };
  return { LIVE: { label: c.t('DEMO • সংকেত ভালো', 'DEMO • good signal'), tone: 'good' as const }, DEGRADED: { label: c.t('GPS দুর্বল', 'Weak GPS'), tone: 'warn' as const }, STALE: { label: c.t('পুরোনো GPS', 'Old GPS'), tone: 'bad' as const }, UNKNOWN: { label: c.t('অজানা', 'Unknown'), tone: 'bad' as const } }[b.quality];
}
/** Headline time. Says so when only a schedule, or nothing, is available. */
export function etaText(c: Ctx, t: Trip, i: number): string {
  const b = busView(t), e = etaTo(t, i);
  if (b.phase === 'at_stop' && b.stop === i) return c.t('বাস স্টপে', 'At the stop');
  if (b.phase === 'broken') return c.t('বাস বিকল', 'Broken down');
  if (b.phase === 'ended') return c.t('ট্রিপ শেষ', 'Trip ended');
  if (b.phase === 'scheduled') return c.t(`সূচি ${c.n(hhmm(stopTime(t, i)))}`, `Scheduled ${hhmm(stopTime(t, i))}`);
  if (!e) return c.t('লাইভ সময় নেই', 'No live time');
  const lo = Math.max(0, Math.floor(e.lo)), hi = Math.ceil(e.hi);
  return c.t(`${c.n(lo)}–${c.n(hi)} মিনিট`, `${lo}–${hi} min`);
}
const gpsAge = (c: Ctx, t: Trip) => { const a = busView(t).ageSec; return a < 60 ? c.t(`GPS ${c.n(Math.round(a))} সেকেন্ড আগে`, `GPS ${Math.round(a)} s ago`) : c.t(`GPS ${c.n(Math.round(a / 60))} মিনিট আগে`, `GPS ${Math.round(a / 60)} min ago`); };
const riskWord = (c: Ctx, l: string) => ({ low: c.t('ঝুঁকি কম', 'low risk'), medium: c.t('মাঝারি ঝুঁকি', 'medium risk'), high: c.t('ঝুঁকি বেশি', 'high risk') })[l]!;
const none = (c: Ctx): Spec => ({ title: c.t('যাত্রা নেই', 'No journey'), pattern: 'list', head: c.t('এখনো বাস বাছেননি', 'No bus chosen yet'), desc: c.t('আগে কোথায় ও কখন যাবেন ঠিক করুন।', 'First set where and when you are going.'), action: { label: c.t('আমার বাস খুঁজুন', 'Find my bus'), onPress: () => c.go('S02') } });
const sosRow = (c: Ctx): Row => ({ label: c.t('জরুরি সহায়তা', 'Emergency help'), icon: 'sos', danger: true, onPress: () => c.go('S40') });
const stopPick = (c: Ctx, label: string, key: 'from' | 'to', no: number): Row => ({ label, pick: { value: String(c.s.plan[key]), set: v => act.plan({ [key]: +v }), options: STOPS.map((s, i) => ({ v: String(i), label: s[c.lang] })).filter((_, i) => (key === 'from' ? i < no : i > no)) } });
const numPick = (c: Ctx, label: string, key: 'early' | 'prep' | 'walk' | 'safety', xs: number[]): Row => ({ label, pick: { value: String(c.s.plan[key]), set: v => act.plan({ [key]: +v }), options: xs.map(x => ({ v: String(x), label: mins(c, x) })) } });
const purposes = (c: Ctx) => [{ v: 'exam', label: c.t('পরীক্ষা', 'Exam') }, { v: 'class', label: c.t('ক্লাস', 'Class') }, { v: 'interview', label: c.t('ইন্টারভিউ', 'Interview') }, { v: 'office', label: c.t('অফিস', 'Office') }, { v: 'home', label: c.t('বাড়ি ফেরা', 'Going home') }, { v: 'other', label: c.t('অন্য', 'Other') }];
const choose = (c: Ctx, id: string) => { if (act.choose(id)) c.go('S11'); else c.say(c.t('এখন অন্য যাত্রায় আছেন। আগে সেটা শেষ করুন।', 'You are on another journey. Finish it first.')); };

const home: Screen = c => {
  const j = c.s.journey, p = c.s.plan;
  if (j && active(j)) {
    const t = trip(j.trip), on = riding(j), b = busView(t);
    return {
      title: c.t('শুভ সকাল, তানভীর', 'Good morning, Tanvir'), pattern: 'map', badge: badge(c, t), map: c.map({ buses: [b], me: on ? j.to : j.from, focus: t.id }),
      head: `${busName(c, t.id)} • ${etaText(c, t, on ? j.to : j.from)}`, desc: on ? c.t(`আপনি বাসে আছেন, গন্তব্য ${stopName(c, j.to)}`, `You are on board for ${stopName(c, j.to)}`) : route(c, j.from, j.to),
      rows: [
        ...(!on ? [{ label: c.t('অ্যালার্ম', 'Alarms'), value: c.t(`${c.n(c.s.stagesOn.filter(Boolean).length)}টি চালু`, `${c.s.stagesOn.filter(Boolean).length} on`), onPress: () => c.go('S11') }] : [{ label: c.t('গন্তব্যের অ্যালার্ম', 'Destination alarms'), onPress: () => c.go('S27') }]),
        { label: c.t('বার্তা', 'Messages'), value: c.n(c.s.notices.length), onPress: () => c.go('S39') }, sosRow(c),
      ],
      action: { label: on ? c.t('চলমান যাত্রা দেখুন', 'View my journey') : b.stop === j.from ? c.t('ওঠা যাচাই করুন', 'Verify boarding') : c.t('বাস দেখুন', 'Track my bus'), onPress: () => c.go(on ? 'S26' : b.stop === j.from ? 'S20' : 'S08') },
    };
  }
  return {
    title: c.t('শুভ সকাল, তানভীর', 'Good morning, Tanvir'), pattern: 'map', map: c.map({ buses: options().map(o => busView(o.t)), me: p.from }),
    head: c.t('কোথায় যাবেন?', 'Where to?'), desc: c.t(`${route(c, p.from, p.to)} • ${c.n(hhmm(p.deadline))}-এর আগে`, `${route(c, p.from, p.to)} • before ${hhmm(p.deadline)}`),
    rows: [{ label: c.t('আমার যাত্রা', 'My journeys'), value: c.n(c.s.past.length), onPress: () => c.go('S42') }, { label: c.t('বাসের সময়সূচি', 'Bus timetable'), onPress: () => c.go('S43') }, { label: c.t('বার্তা', 'Messages'), value: c.n(c.s.notices.length), onPress: () => c.go('S39') }, sosRow(c)],
    action: { label: c.t('আমার বাস খুঁজুন', 'Find my bus'), onPress: () => c.go('S02') },
  };
};

const track: Screen = c => {
  const j = c.s.journey; if (!j || !active(j)) return none(c);
  if (riding(j)) return onboard(c);
  const t = trip(j.trip), b = busView(t), stale = b.quality === 'STALE' || b.quality === 'UNKNOWN';
  return {
    title: c.t('লাইভ ট্র্যাকিং', 'Live tracking'), pattern: 'map', badge: badge(c, t), map: c.map({ buses: [b], me: j.from, focus: t.id }), head: etaText(c, t, j.from),
    desc: stale ? c.t('পুরোনো অবস্থান। বাস এসেছে ধরে নেবেন না।', 'Old position. Do not assume the bus has arrived.') : `${busName(c, t.id)} • ${gpsAge(c, t)}`,
    rows: [
      { label: c.t('দূরত্ব', 'Distance'), value: stale ? c.t('জানা নেই', 'Unknown') : c.t(`${c.n(Math.max(0, STOPS[j.from]!.km - b.km).toFixed(1))} কিমি`, `${Math.max(0, STOPS[j.from]!.km - b.km).toFixed(1)} km`) },
      { label: c.t('গতি', 'Speed'), value: stale ? c.t('জানা নেই', 'Unknown') : c.t(`${c.n(b.speed)} কিমি/ঘণ্টা`, `${b.speed} km/h`) },
      { label: c.t('আসন', 'Seats'), value: c.t(`${c.n(t.cap - b.onboard)} খালি`, `${t.cap - b.onboard} free`), onPress: () => c.go('S59') },
      ...(b.late > 0 ? [{ label: c.t('দেরি', 'Delay'), value: mins(c, b.late) }] : []),
      { label: c.t('বড় ম্যাপ', 'Large map'), onPress: () => c.go('S45') }, { label: c.t('কেন এই বাস?', 'Why this bus?'), onPress: () => c.go('S09') },
      { label: c.t('বাস বদলান', 'Change bus'), icon: 'swap_horiz', onPress: () => c.go('S46') }, { label: c.t('যাত্রা বাতিল', 'Cancel journey'), danger: true, onPress: () => c.go('S47') },
    ],
    action: b.stop === j.from && !stale ? { label: c.t('ওঠা যাচাই করুন', 'Verify boarding'), onPress: () => c.go('S20') } : { label: c.t('অ্যালার্ম দেখুন', 'See alarms'), onPress: () => c.go('S11') },
  };
};

const onboard: Screen = c => {
  const j = c.s.journey; if (!j || !riding(j)) return none(c);
  if (j.state === 'temp_exit') return live.S28!(c);
  const t = trip(j.trip), b = busView(t);
  return {
    title: c.t('চলমান যাত্রা', 'Journey in progress'), pattern: 'map', badge: badge(c, t), map: c.map({ buses: [b], me: j.to, focus: t.id }), head: etaText(c, t, j.to), desc: c.t(`${stopName(c, j.to)} • পরবর্তী স্টপ ${stopName(c, b.next)}`, `${stopName(c, j.to)} • next stop ${stopName(c, b.next)}`),
    rows: [{ label: c.t('গন্তব্যের অ্যালার্ম', 'Destination alarms'), onPress: () => c.go('S27') }, { label: c.t('সাময়িক নামছি', 'Stepping off briefly'), onPress: () => { act.tempExit(); c.go('S28'); } }, { label: c.t('ভাড়া', 'Fare'), value: `৳${c.n(money(j.fare?.total ?? 0))}`, onPress: () => c.go('S33') }, sosRow(c)],
    action: { label: c.t('আমি নেমেছি', 'I got off'), onPress: () => c.go('S32') },
  };
};

const pickupAlarm = (i: number): Screen => c => {
  const j = c.s.journey; if (!j || !active(j)) return none(c);
  const l = leads(), p = c.s.plan, t = trip(j.trip);
  const mute: Row = { label: c.t('শব্দ বন্ধ', 'Stop the sound'), onPress: () => { act.mute(); alarm.stop(); c.reset('S08'); } };
  const snooze: Row = { label: c.t('এক মিনিট পরে মনে করান', 'Remind me in a minute'), onPress: () => { act.snooze(); alarm.stop(); c.reset('S53'); } };
  const text = [
    { title: c.t('প্রস্তুতি নিন', 'Get ready'), head: mins(c, l[0]!), desc: c.t(`ব্যাগ গুছিয়ে নিন। ${mins(c, p.prep)} পরে রওনা দিন।`, `Pack your bag. Leave in ${mins(c, p.prep)}.`), ok: c.t('ঠিক আছে', 'OK') },
    { title: c.t('এখন বের হোন', 'Leave now'), head: mins(c, l[1]!), desc: c.t(`স্টপে হাঁটতে ${mins(c, p.walk)} লাগতে পারে।`, `The walk may take ${mins(c, p.walk)}.`), ok: c.t('রওনা হয়েছি', 'I am on my way') },
    { title: c.t('বাস কাছেই', 'Bus is close'), head: mins(c, l[2]!), desc: c.t(`${stopName(c, j.from)}-এ ${busName(c, t.id)} ধরুন।`, `Catch ${busName(c, t.id)} at ${stopName(c, j.from)}.`), ok: c.t('স্টপে আছি', 'I am at the stop') },
  ][i];
  if (text) return { title: text.title, pattern: 'alarm', head: text.head, desc: text.desc, rows: [mute, snooze, { label: c.t('যাত্রা বাতিল', 'Cancel journey'), danger: true, onPress: () => c.go('S47') }], action: { label: text.ok, onPress: () => { act.mute(); alarm.stop(); c.reset('S08'); } } };
  return {
    title: c.t('বাস এসে গেছে', 'Your bus is here'), pattern: 'alarm', head: busName(c, t.id), desc: c.t(`${stopName(c, j.from)}-এ পৌঁছেছে। এখন উঠুন।`, `Arrived at ${stopName(c, j.from)}. Board now.`),
    rows: [mute, snooze, { label: c.t('ওঠা হয়নি', 'I did not board'), onPress: () => { act.notBoarded(); alarm.stop(); c.reset('S36'); } }, { label: c.t('ভুল সতর্কতা', 'Wrong alert'), onPress: () => c.go('S38') }, { label: c.t('যাত্রা বাতিল', 'Cancel journey'), danger: true, onPress: () => c.go('S47') }],
    action: { label: c.t('ওঠা যাচাই করুন', 'Verify boarding'), onPress: () => { alarm.stop(); c.go('S20'); } }, footnote: c.t('শব্দ বন্ধ করলে ওঠা নিশ্চিত হয় না।', 'Stopping the sound does not confirm boarding.'),
  };
};
const destAlarm = (i: number): Screen => c => {
  const j = c.s.journey; if (!j || !riding(j)) return none(c); const d = stopName(c, j.to);
  const x = [{ h: c.t('৩ কিমি', '3 km'), d: c.t(`${d}-এ নামার প্রস্তুতি নিন।`, `Get ready to get off at ${d}.`) }, { h: c.t('১ কিমি', '1 km'), d: c.t('বাসের ভেতর নিরাপদে অপেক্ষা করুন।', 'Wait safely inside the bus.') }, { h: c.t('৫০০ মিটার', '500 m'), d: c.t(`পরের স্টপ ${d}`, `Next stop ${d}`) }][i]!;
  return { title: c.t('গন্তব্য কাছেই', 'Almost there'), pattern: 'alarm', head: x.h, desc: x.d, action: { label: c.t('ঠিক আছে', 'OK'), onPress: () => { act.mute(); alarm.stop(); c.reset('S26'); } } };
};
const scanResult = (c: Ctx, payload: string) => {
  const r = act.scan(payload); alarm.stop();
  if (r === 'ok') c.reset('S25'); else if (r === 'wrong') c.go('S23'); else if (r === 'expired') c.go('X14'); else if (r === 'already') c.go('S24');
  else c.say(r === 'absent' ? c.t('বাস এখনো স্টপে আসেনি।', 'The bus is not at the stop yet.') : c.t('কোডটি চেনা যায়নি।', 'Code not recognised.'));
};
const payWord = (c: Ctx, p: Journey['pay']) => ({ none: '—', unpaid: c.t('বকেয়া', 'Unpaid'), claimed: c.t('যাচাই অপেক্ষমাণ', 'Awaiting check'), verified: c.t('যাচাইকৃত', 'Verified'), disputed: c.t('আপত্তি আছে', 'Disputed') })[p];
const stateWord = (c: Ctx, x: Journey['state']) => ({ waiting: c.t('অপেক্ষায়', 'Waiting'), pending: c.t('যাচাই বাকি', 'Awaiting check'), confirmed: c.t('বাসে', 'On board'), temp_exit: c.t('সাময়িক বিরতি', 'Stepped off'), completed: c.t('সম্পন্ন', 'Completed'), cancelled: c.t('বাতিল', 'Cancelled'), missed: c.t('মিস', 'Missed') })[x];

export const live: Record<string, Screen> = {
  S01: home, S50: home, S51: home, S08: track, S26: onboard,
  S02: c => ({
    title: c.t('যাত্রা পরিকল্পনা', 'Plan a journey'), pattern: 'form', head: c.t('কোথায় যাবেন?', 'Where to?'), desc: c.t('তিনটি উত্তর দিলেই বাস দেখাব।', 'Three answers and we show your bus.'),
    rows: [stopPick(c, c.t('কোথা থেকে উঠবেন?', 'Where do you board?'), 'from', c.s.plan.to), stopPick(c, c.t('কোথায় নামবেন?', 'Where do you get off?'), 'to', c.s.plan.from),
      { label: c.t('কখন শুরু?', 'When does it start?'), pick: { value: String(c.s.plan.deadline), set: v => act.plan({ deadline: +v }), options: [600, 630, 660, 690].map(m => ({ v: String(m), label: c.n(hhmm(m)) })) } },
      { label: c.t('কী কাজে?', 'What for?'), pick: { value: c.s.plan.purpose, set: v => act.plan({ purpose: v }), options: purposes(c) } },
      { label: c.t('নিজের সময় ঠিক করুন', 'Set my own times'), value: mins(c, leads()[0]!), onPress: () => c.go('S04') }],
    action: { label: c.t('বাস খুঁজুন', 'Find buses'), onPress: () => c.go('S05') },
  }),
  S04: c => ({
    title: c.t('আমার সময়', 'My times'), pattern: 'form', head: c.t(`${c.n(hhmm(target(c.s.plan)))}-এর মধ্যে`, `By ${hhmm(target(c.s.plan))}`), desc: c.t('আপনার প্রস্তুতি আর হাঁটা ধরে অ্যালার্মের সময় ঠিক হবে।', 'Alarm times follow your preparation and walking time.'),
    rows: [numPick(c, c.t('কত আগে পৌঁছাবেন?', 'How early do you want to arrive?'), 'early', [5, 10, 15, 30]), numPick(c, c.t('তৈরি হতে লাগে', 'Getting ready takes'), 'prep', [2, 5, 8, 15]), numPick(c, c.t('স্টপে হাঁটতে লাগে', 'Walking to the stop takes'), 'walk', [3, 5, 7, 10]), numPick(c, c.t('বাড়তি সময়', 'Safety margin'), 'safety', [2, 3, 5])],
    action: { label: c.t('নিরাপদ বাস দেখুন', 'Show safe buses'), onPress: () => c.go('S05') }, footnote: c.t(`প্রথম অ্যালার্ম বাজবে বাস আসার ${mins(c, leads()[0]!)} আগে।`, `The first alarm rings ${mins(c, leads()[0]!)} before the bus.`),
  }),
  S05: c => {
    const o = options(), b = o.find(x => x.best);
    if (!o.length) return { title: c.t('বাস পাওয়া যায়নি', 'No bus found'), pattern: 'status', pending: true, head: c.t('আজ আর বাস নেই', 'No more buses today'), desc: c.t('সময় বা স্টপ বদলে দেখুন।', 'Try another time or stop.'), action: { label: c.t('আবার খুঁজুন', 'Search again'), onPress: () => c.go('S02') } };
    const safe = b && b.risk.level !== 'high';
    return {
      title: c.t('বাস বাছুন', 'Choose a bus'), pattern: 'list', head: c.t(`${c.n(o.length)}টি বাস আছে`, `${o.length} ${o.length === 1 ? 'bus' : 'buses'}`), desc: safe ? c.t(`${c.n(hhmm(target(c.s.plan)))}-এর মধ্যে পৌঁছাতে ${busName(c, b.t.id)} ভালো।`, `${busName(c, b.t.id)} suits arriving by ${hhmm(target(c.s.plan))}.`) : c.t('সময়মতো পৌঁছানোর মতো নিরাপদ বাস নেই।', 'No bus is safe for arriving on time.'),
      rows: o.map(x => ({ label: `${busName(c, x.t.id)} • ${x.best && safe ? c.t('প্রস্তাবিত', 'suggested') : riskWord(c, x.risk.level)}`, value: `${c.n(hhmm(x.board))} → ${c.n(hhmm(x.arrive))}`, onPress: () => { c.setF('view', x.t.id); c.go('S06'); } })),
      action: b && { label: c.t(`${busName(c, b.t.id)} দেখুন`, `View ${busName(c, b.t.id)}`), onPress: () => { c.setF('view', b.t.id); c.go('S06'); } }, footnote: c.t('ঝুঁকি একটি প্রাথমিক হিসাব, এখনো বাস্তব ডেটায় যাচাই হয়নি।', 'Risk is an initial estimate, not yet checked against real data.'),
    };
  },
  S06: c => {
    const t = trip(c.f('view', 'TR-208')), b = busView(t), p = c.s.plan;
    return { title: c.t('ট্রিপের বিস্তারিত', 'Trip details'), pattern: 'map', badge: badge(c, t), map: c.map({ buses: [b], me: p.from, focus: t.id }), head: c.t(`${busName(c, t.id)} • ${c.n(t.cap - b.onboard)} সিট খালি`, `${busName(c, t.id)} • ${t.cap - b.onboard} seats free`), desc: c.t('খালি সিটের নিশ্চয়তা নেই।', 'A free seat is not guaranteed.'),
      rows: [...STOPS.map((s, i) => ({ label: s[c.lang], value: c.n(hhmm(stopTime(t, i))) })).filter((_, i) => i >= p.from && i <= p.to), { label: c.t('কেন এই বাস?', 'Why this bus?'), onPress: () => c.go('S09') }], action: { label: c.t('এই বাসে যাব', 'I will take this bus'), onPress: () => choose(c, t.id) } };
  },
  S09: c => {
    const id = c.s.journey && active(c.s.journey) ? c.s.journey.trip : c.f('view', 'TR-208'), o = options().find(x => x.t.id === id), p = c.s.plan;
    if (!o) return none(c);
    return { title: c.t(`কেন ${busName(c, id)}?`, `Why ${busName(c, id)}?`), pattern: 'stats', head: o.arrive <= p.deadline ? c.t(`${mins(c, p.deadline - o.arrive)} হাতে থাকবে`, `${mins(c, p.deadline - o.arrive)} to spare`) : c.t(`${mins(c, o.arrive - p.deadline)} দেরি হবে`, `${mins(c, o.arrive - p.deadline)} late`), desc: c.t('বাস ধরা ও সময়মতো পৌঁছানো, দুটো ঝুঁকি একসঙ্গে দেখা হয়েছে।', 'Catching the bus and arriving on time are judged together.'),
      rows: [{ label: c.t('প্রস্তুতি', 'Preparation'), value: mins(c, p.prep) }, { label: c.t('হাঁটা', 'Walking'), value: mins(c, p.walk) }, { label: c.t('বাড়তি সময়', 'Safety margin'), value: mins(c, p.safety) }, { label: c.t('মোট ঝুঁকি', 'Overall risk'), value: riskWord(c, o.risk.level) }, { label: c.t('তথ্যের মান', 'Data quality'), value: badge(c, o.t)!.label }],
      action: { label: c.t('ফিরুন', 'Back'), onPress: c.back }, footnote: c.t('এটি প্রাথমিক হিসাব। বাস্তব যাত্রায় যাচাই বাকি।', 'An initial estimate. Checks on real journeys are pending.') };
  },
  S11: c => {
    const j = c.s.journey, l = leads(); const names = [c.t(`${mins(c, l[0]!)} আগে • প্রস্তুতি`, `${mins(c, l[0]!)} before • get ready`), c.t(`${mins(c, l[1]!)} আগে • বের হওয়া`, `${mins(c, l[1]!)} before • leave`), c.t(`${mins(c, l[2]!)} আগে • বাস কাছে`, `${mins(c, l[2]!)} before • bus close`), c.t('বাস পৌঁছালে • বারবার', 'On arrival • repeats')];
    return { title: c.t('স্মার্ট অ্যালার্ম', 'Smart alarm'), pattern: 'toggle', head: c.t('চারটি সতর্কতা', 'Four alerts'), desc: j && active(j) ? c.t(`${busName(c, j.trip)} • ${stopName(c, j.from)} ${c.n(hhmm(stopTime(trip(j.trip), j.from)))}`, `${busName(c, j.trip)} • ${stopName(c, j.from)} ${hhmm(stopTime(trip(j.trip), j.from))}`) : c.t('বাস বাছলে চালু হবে।', 'They start once you choose a bus.'),
      rows: [...names.map((label, i) => ({ label, toggle: { on: c.s.stagesOn[i]!, set: (v: boolean) => act.stage(i, v) } })), { label: c.t('নিজের সময় বদলান', 'Change my times'), onPress: () => c.go('S04') }, { label: c.t('ফোনে অ্যালার্ম পরীক্ষা', 'Test the alarm on this phone'), onPress: () => { c.refresh(); c.go('S14'); } }],
      action: j && active(j) ? { label: c.t('ঠিক আছে, বাস দেখি', 'Done, track my bus'), onPress: () => c.reset('S08') } : { label: c.t('বাস খুঁজুন', 'Find a bus'), onPress: () => c.go('S02') } };
  },
  S14: c => {
    const st = c.status, ok = (v: boolean) => (v ? c.t('প্রস্তুত', 'Ready') : c.t('সমস্যা আছে', 'Needs attention'));
    if (!realAlarms) return { title: c.t('অ্যালার্ম পরীক্ষা', 'Alarm test'), pattern: 'list', head: c.t('ব্রাউজারে শুধু শব্দ', 'Sound only in the browser'), desc: c.t('ফোন লক অবস্থায় অ্যালার্ম পরীক্ষা করতে Android অ্যাপ লাগবে।', 'Testing alarms on a locked phone needs the Android app.'), action: { label: c.t('শব্দ শুনুন', 'Play the sound'), onPress: () => { void alarm.test(0, '', ''); } } };
    return { title: c.t('অ্যালার্ম পরীক্ষা', 'Alarm test'), pattern: 'list', head: st ? c.t(`৪টির মধ্যে ${c.n([st.notifications, st.exact, st.battery, st.volume].filter(Boolean).length)}টি প্রস্তুত`, `${[st.notifications, st.exact, st.battery, st.volume].filter(Boolean).length} of 4 ready`) : c.t('দেখা হচ্ছে', 'Checking'), desc: c.t('পরীক্ষা চালু করে ফোন লক করুন। ৩০ সেকেন্ড পরে বাজবে।', 'Start the test and lock the phone. It rings in 30 seconds.'),
      rows: st ? [{ label: c.t('নোটিফিকেশন', 'Notifications'), value: ok(st.notifications), onPress: () => { void alarm.askNotifications().then(() => { if (!st.notifications) alarm.openSettings('notifications'); c.refresh(); }); } }, { label: c.t('ঠিক সময়ে বাজা', 'Exact timing'), value: ok(st.exact), onPress: () => alarm.openSettings('exact') }, { label: c.t('ব্যাটারি', 'Battery'), value: st.battery ? ok(true) : c.t('সীমিত', 'Restricted'), onPress: () => alarm.openSettings('battery') }, { label: c.t('অ্যালার্মের শব্দ', 'Alarm volume'), value: ok(st.volume) }, { label: c.t('শেষবার বেজেছে', 'Last rang'), value: st.lastDelivered || c.t('এখনো না', 'Not yet') }, { label: c.t('আবার দেখুন', 'Check again'), onPress: c.refresh }] : [],
      action: { label: c.t('৩০ সেকেন্ডের পরীক্ষা', '30-second test'), onPress: () => { void alarm.askNotifications().then(() => alarm.test(30, c.t('পরীক্ষার অ্যালার্ম', 'Test alarm'), c.t('এটি পরীক্ষা, বাস আসেনি।', 'This is a test, no bus has arrived.'))).then(x => c.say(x ? c.t('সেট হয়েছে। এখন ফোন লক করুন।', 'Set. Now lock your phone.') : c.t('সেট করা যায়নি। অনুমতি দেখুন।', 'Could not set it. Check permissions.'))); } }, footnote: c.t('কিছু ফোন ব্যাটারি বাঁচাতে অ্যালার্ম আটকে দেয়। পরীক্ষার দিনে শুধু এর ওপর নির্ভর করবেন না।', 'Some phones block alarms to save battery. Do not rely on this alone on an exam day.') };
  },
  S15: c => ({ title: c.t('ব্যক্তিগত শেখা', 'Personal learning'), pattern: 'list', head: c.t('এখনো শেখা হয়নি', 'Nothing learned yet'), desc: c.t('বাস্তব যাত্রা জমলে, আপনার সম্মতিতে, সময় নিজে থেকে মিলবে। এখন আপনার দেওয়া সময় ব্যবহার হয়।', 'With your consent, times will adapt once real journeys exist. Until then your own times are used.'), rows: [{ label: c.t('প্রস্তুতি', 'Preparation'), value: mins(c, c.s.plan.prep) }, { label: c.t('হাঁটা', 'Walking'), value: mins(c, c.s.plan.walk) }], action: { label: c.t('সময় বদলান', 'Change times'), onPress: () => c.go('S04') } }),
  S16: pickupAlarm(0), S17: pickupAlarm(1), S18: pickupAlarm(2), S19: pickupAlarm(3),
  S20: c => { const j = c.s.journey; if (!j || !active(j)) return none(c); if (j.state === 'confirmed') return live.S24!(c); return { title: c.t('ওঠা যাচাই', 'Verify boarding'), pattern: 'status', pending: true, head: c.t(`${busName(c, j.trip)} কাছেই`, `${busName(c, j.trip)} is near`), desc: c.t('পাশে থাকলেই ওঠা নিশ্চিত হয় না।', 'Being nearby does not confirm boarding.'), rows: [{ label: c.t('QR কাজ করছে না', 'QR does not work'), onPress: () => c.go('S22') }], action: { label: c.t('QR স্ক্যান করুন', 'Scan the QR'), onPress: () => c.go('S21') } }; },
  S21: c => { const j = c.s.journey; if (!j || !active(j)) return none(c); return { title: c.t('QR স্ক্যান', 'QR scan'), pattern: 'scan', head: c.t('বাসের ভেতরের কোড', 'The code inside the bus'), desc: c.t('ডেমোতে ক্যামেরার বদলে নমুনা কোড।', 'The demo uses sample codes instead of the camera.'), rows: [{ label: c.t('ভুল বাসের কোড দেখুন', 'Try another bus’s code'), onPress: () => scanResult(c, act.qr(j.trip === 'TR-209' ? 'TR-208' : 'TR-209')) }, { label: c.t('মেয়াদ শেষ কোড দেখুন', 'Try an expired code'), onPress: () => scanResult(c, `BTLAS-DEMO|${j.trip}|00:01`) }, { label: c.t('স্ক্যান হচ্ছে না', 'It will not scan'), onPress: () => c.go('S22') }], action: { label: c.t('ঠিক কোড স্ক্যান করুন', 'Scan the right code'), onPress: () => scanResult(c, act.qr(j.trip)) } }; },
  S22: c => { const j = c.s.journey; if (!j || !active(j)) return none(c); return { title: c.t('হাতে যাচাই', 'Manual check'), pattern: 'form', head: c.t('চালকের সাহায্য নিন', 'Ask the driver'), desc: c.t('চালক অনুমোদন দিলে তবেই ওঠা নিশ্চিত হবে।', 'Boarding counts only after the driver approves.'), rows: [{ label: c.t('বাস', 'Bus'), value: c.n(trip(j.trip).bus) }, { label: c.t('ট্রিপ', 'Trip'), value: j.trip }], action: { label: c.t('অনুরোধ পাঠান', 'Send request'), onPress: () => { act.manualRequest(); alarm.stop(); c.go('S54'); } } }; },
  S23: c => ({ title: c.t('ভুল বাস', 'Wrong bus'), pattern: 'warn', head: c.t('এটি অন্য বাস', 'This is another bus'), desc: c.s.journey ? c.t(`আপনি ${busName(c, c.s.journey.trip)} বেছেছেন। যাত্রী গণনা হয়নি।`, `You chose ${busName(c, c.s.journey.trip)}. You were not counted.`) : '', rows: [{ label: c.t('বাস বদলান', 'Change bus'), onPress: () => c.go('S46') }], action: { label: c.t('আবার স্ক্যান', 'Scan again'), onPress: () => c.go('S21') } }),
  S24: c => ({ title: c.t('আগেই উঠেছেন', 'Already on board'), pattern: 'status', head: c.t('একবারই গণনা হয়েছে', 'Counted once'), desc: c.t('নতুন করে ভাড়া ধরা হয়নি।', 'No second fare was charged.'), action: { label: c.t('যাত্রা দেখুন', 'View journey'), onPress: () => c.reset('S26') } }),
  S25: c => { const j = c.s.journey; if (!j || !riding(j)) return none(c); const b = busView(trip(j.trip)); return { title: c.t('ওঠা নিশ্চিত', 'Boarding confirmed'), pattern: 'status', head: c.t('স্বাগতম', 'Welcome aboard'), desc: c.t('বাস ধরার অ্যালার্ম বন্ধ। নামার অ্যালার্ম চালু।', 'Pickup alarms are off. Destination alarms are on.'), rows: [{ label: c.t('বাসে যাত্রী', 'On board'), value: `${c.n(b.onboard)} / ${c.n(b.t.cap)}` }, { label: c.t('গন্তব্য', 'Destination'), value: stopName(c, j.to) }], action: { label: c.t('যাত্রা দেখুন', 'View journey'), onPress: () => c.reset('S26') } }; },
  S27: c => ({ title: c.t('গন্তব্যের অ্যালার্ম', 'Destination alarms'), pattern: 'toggle', head: stopName(c, c.s.journey?.to ?? c.s.plan.to), desc: c.t('বাকি রাস্তার দূরত্ব ধরে', 'By distance left on the route'), rows: [c.t('৩ কিমি • রিমাইন্ডার', '3 km • reminder'), c.t('১ কিমি • শব্দ', '1 km • sound'), c.t('৫০০ মি • ভাইব্রেশন', '500 m • vibration'), c.t('স্টপে পৌঁছালে', 'On arrival')].map((label, i) => ({ label, toggle: { on: c.s.destOn[i]!, set: v => act.dest(i, v) } })), action: { label: c.t('ঠিক আছে', 'Done'), onPress: c.back } }),
  S28: c => ({ title: c.t('সাময়িক বিরতি', 'Stepped off'), pattern: 'status', pending: true, head: c.t('যাত্রা খোলা আছে', 'Your journey is still open'), desc: c.t('একই বাসে ফিরলে আবার ভাড়া ধরা হবে না।', 'Returning to the same bus costs nothing more.'), rows: [{ label: c.t('একেবারে নেমে গেছি', 'I got off for good'), onPress: () => { act.complete(); c.reset('S33'); } }], action: { label: c.t('আবার উঠেছি, স্ক্যান', 'Back on board, scan'), onPress: () => c.go('S21') } }),
  S29: destAlarm(0), S30: destAlarm(1), S31: destAlarm(2),
  S32: c => { const j = c.s.journey; if (!j || !riding(j)) return none(c); const b = busView(trip(j.trip)), there = b.stop === j.to; return { title: there ? c.t('পৌঁছে গেছেন', 'You have arrived') : c.t('এখানেই নামবেন?', 'Getting off here?'), pattern: there ? 'alarm' : 'warn', head: stopName(c, j.to), desc: there ? c.t('নিরাপদে নেমে তারপর নিশ্চিত করুন।', 'Get off safely, then confirm.') : c.t('বাস এখনো আপনার গন্তব্যে পৌঁছায়নি।', 'The bus has not reached your stop yet.'), rows: [{ label: c.t('এখনো বাসে আছি', 'Still on the bus'), onPress: () => { act.mute(); alarm.stop(); c.reset('S26'); } }], action: { label: c.t('আমি নেমেছি', 'I got off'), onPress: () => { act.complete(); alarm.stop(); c.reset('S33'); } } }; },
  S33: c => { const j = c.s.journey, f = j?.fare; if (!j || !f) return none(c); if (j.pay === 'claimed') return live.S34!(c); if (j.pay === 'verified') return live.S35!(c); const pct = Math.round((f.discount / f.base) * 100); return { title: c.t('ভাড়ার হিসাব', 'Fare'), pattern: 'list', head: `৳${c.n(money(f.total))}`, desc: route(c, j.from, j.to), rows: [{ label: c.t(`${c.n(f.km)} কিমি, নীতি V${c.n(f.version)}`, `${f.km} km, policy V${f.version}`), value: `৳${c.n(money(f.base))}` }, { label: c.t(`ছাড় ${c.n(pct)}%`, `Discount ${pct}%`), value: `−৳${c.n(money(f.discount))}` }, { label: c.t('অবস্থা', 'Status'), value: payWord(c, j.pay) }, { label: c.t('আপত্তি আছে', 'Dispute this'), onPress: () => { c.setF('cat', 'fare'); c.go('S38'); } }], action: j.state === 'completed' ? { label: c.t('নগদ দিয়েছি', 'I paid in cash'), onPress: () => { act.claim(); c.go('S34'); } } : { label: c.t('ফিরুন', 'Back'), onPress: c.back }, footnote: c.t('উদাহরণ হার, সরকারি ভাড়া নয়। ভাড়া দূরত্ব ধরে, সময় ধরে নয়।', 'Example rate, not an official fare. Charged by distance, not time.') }; },
  S34: c => { const j = c.s.journey; if (!j?.fare) return none(c); if (j.pay === 'verified') return live.S35!(c); return { title: c.t('যাচাই অপেক্ষমাণ', 'Awaiting check'), pattern: 'status', pending: true, head: `৳${c.n(money(j.fare.total))}`, desc: c.t('চালক নিশ্চিত করলে রসিদ পাবেন। আবার টাকা দেবেন না।', 'You get a receipt once the driver confirms. Do not pay again.'), rows: [{ label: c.t('আপত্তি আছে', 'Dispute this'), onPress: () => { c.setF('cat', 'fare'); c.go('S38'); } }], action: { label: c.t('হোমে যান', 'Go home'), onPress: () => c.reset('S01') }, footnote: c.t('ডেমো: লগ আউট করে driver অ্যাকাউন্টে নগদ যাচাই করুন, তারপর ফিরে আসুন।', 'Demo: log out, verify the cash as the driver, then come back.') }; },
  S35: c => { const j = c.s.past.find(x => x.id === c.f('receipt')) ?? c.s.journey; if (!j?.fare) return none(c); const f = j.fare; return { title: c.t('ডিজিটাল রসিদ', 'Digital receipt'), pattern: 'list', head: `৳${c.n(money(f.total))} • ${payWord(c, j.pay)}`, desc: `${busName(c, j.trip)} • ${j.trip} • DEMO`, rows: [{ label: stopName(c, j.from), value: c.n(hhmm(j.boardedAt ?? 0)) }, { label: stopName(c, j.to), value: j.alightedAt ? c.n(hhmm(j.alightedAt)) : '—' }, ...(j.alightedAt ? [{ label: c.t('সময়', 'Duration'), value: mins(c, j.alightedAt - j.boardedAt!) }] : []), { label: c.t('দূরত্ব', 'Distance'), value: c.t(`${c.n(f.km)} কিমি`, `${f.km} km`) }, { label: c.t('রেটিং দিন', 'Rate this journey'), value: j.rating ? '★'.repeat(j.rating) : '', onPress: () => c.go('S48') }], action: { label: c.t('শেষ', 'Done'), onPress: () => { c.setF('receipt', ''); c.reset('S01'); } } }; },
  S36: c => ({ title: c.t('বাস মিস হয়েছে', 'You missed the bus'), pattern: 'warn', head: c.t('চিন্তা নেই, পরের বাস আছে', 'There is another bus'), desc: c.t('অন্য বাসের সময় ও ঝুঁকি দেখে নিন।', 'Check the time and risk of the others.'), rows: [{ label: c.t('অ্যালার্ম পাইনি', 'I got no alarm'), onPress: () => { c.setF('cat', 'alarm'); c.go('S38'); } }], action: { label: c.t('বিকল্প বাস দেখুন', 'See other buses'), onPress: () => c.go('S05') } }),
  S37: c => live.S05!(c),
  S38: c => ({ title: c.t('সমস্যা জানান', 'Report a problem'), pattern: 'form', head: c.t('কী হয়েছে?', 'What happened?'), desc: c.t('পাসওয়ার্ড বা কোড লিখবেন না।', 'Do not write passwords or codes.'), rows: [{ label: c.t('বিষয়', 'Topic'), pick: { value: c.f('cat', 'bus'), set: v => c.setF('cat', v), options: [{ v: 'bus', label: c.t('বাস', 'Bus') }, { v: 'fare', label: c.t('ভাড়া', 'Fare') }, { v: 'alarm', label: c.t('অ্যালার্ম', 'Alarm') }, { v: 'ai', label: c.t('AI উত্তর', 'AI answer') }] } }, { label: c.t('বর্ণনা', 'Details'), input: { value: c.f('desc'), set: v => c.setF('desc', v), hint: c.t('এখানে লিখুন', 'Write here') } }], action: { label: c.t('জমা দিন', 'Submit'), onPress: () => { const d = c.f('desc').trim(); if (!d) return c.say(c.t('একটু লিখুন, কী হয়েছে।', 'Please write what happened.')); if (c.f('cat', 'bus') === 'fare') act.dispute(d); else act.ticket(c.f('cat', 'bus'), d); c.setF('desc', ''); c.go('S56'); } } }),
  S39: c => ({ title: c.t('বার্তা', 'Messages'), pattern: 'list', head: c.t('আজ', 'Today'), desc: c.s.notices.length ? undefined : c.t('নতুন কোনো বার্তা নেই।', 'No new messages.'), rows: c.s.notices.map(x => ({ label: c.lang === 'bn' ? x.bn : x.en, value: c.n(hhmm(x.at)) })), action: { label: c.t('হোম', 'Home'), onPress: () => c.reset('S01') } }),
  S40: c => { const id = c.s.journey?.trip; return { title: c.t('জরুরি সহায়তা', 'Emergency help'), pattern: 'warn', head: c.t('সাহায্য দরকার?', 'Do you need help?'), desc: c.t('ডেমোতে SOS শুধু এই অ্যাপের Admin-এ যায়, বাইরে কাউকে জানায় না।', 'In the demo, SOS reaches only this app’s Admin screen and alerts nobody outside.'), rows: [{ label: c.t('৯৯৯-এ আসল কল করুন', 'Make a real call to 999'), icon: 'call', danger: true, onPress: () => { void Linking.openURL('tel:999'); } }, { label: c.t('বাতিল', 'Cancel'), onPress: c.back }], action: { label: c.t('ডেমো SOS পাঠান', 'Send demo SOS'), danger: true, onPress: () => { act.incident('sos', 'student', id ?? 'TR-208'); c.go('S41'); } } }; },
  S41: c => { const i = c.s.incidents.find(x => x.kind === 'sos' && x.by === 'student'); const ok = !!i?.ack; return { title: ok ? c.t('SOS গৃহীত', 'SOS received') : c.t('SOS পাঠানো হয়েছে', 'SOS sent'), pattern: 'status', pending: !ok, head: ok ? c.t('অ্যাডমিন দেখেছেন', 'Admin has seen it') : c.t('এখনো কেউ দেখেনি', 'Nobody has seen it yet'), desc: ok ? c.t('সাহায্য কখন পৌঁছাবে তা নিশ্চিত নয়।', 'When help will arrive is not certain.') : c.t('পাঠানো আর সাহায্য পাওয়া এক কথা নয়।', 'Sent does not mean help is coming.'), rows: [{ label: c.t('৯৯৯-এ আসল কল করুন', 'Make a real call to 999'), icon: 'call', danger: true, onPress: () => { void Linking.openURL('tel:999'); } }], action: { label: c.t('ফিরুন', 'Back'), onPress: () => c.reset('S01') } }; },
  S58: c => live.S41!(c),
  S42: c => ({ title: c.t('আমার যাত্রা', 'My journeys'), pattern: 'list', head: c.t('আজকের যাত্রা', 'Today'), desc: c.s.past.length || active(c.s.journey) ? undefined : c.t('এখনো কোনো যাত্রা নেই।', 'No journeys yet.'), rows: [...(c.s.journey && active(c.s.journey) ? [{ label: `${busName(c, c.s.journey.trip)} • ${stateWord(c, c.s.journey.state)}`, onPress: () => c.reset('S08') }] : []), ...c.s.past.map(j => ({ label: `${busName(c, j.trip)} • ${stateWord(c, j.state)}`, value: j.fare ? `৳${c.n(money(j.fare.total))} ${payWord(c, j.pay)}` : '', ...(j.fare ? { onPress: () => { c.setF('receipt', j.id); c.go('S35'); } } : {}) }))], action: { label: c.t('নতুন যাত্রা', 'New journey'), onPress: () => c.go('S02') } }),
  S43: c => ({ title: c.t('বাসের সময়সূচি', 'Bus timetable'), pattern: 'list', head: c.t('রুট ০৩ • সকাল', 'Route 03 • morning'), desc: route(c, 0, 3), rows: options().length ? options().map(o => ({ label: busName(c, o.t.id), value: `${c.n(hhmm(o.board))} → ${c.n(hhmm(o.arrive))}`, onPress: () => { c.setF('view', o.t.id); c.go('S06'); } })) : [{ label: c.t('আজ আর বাস নেই', 'No more buses today') }], action: { label: c.t('বাস খুঁজুন', 'Find buses'), onPress: () => c.go('S02') } }),
  S45: c => { const j = c.s.journey; const buses = j && active(j) ? [busView(trip(j.trip))] : options().map(o => busView(o.t)); return { title: c.t('বড় ম্যাপ', 'Large map'), pattern: 'full', map: c.map({ buses, me: j && active(j) ? (riding(j) ? j.to : j.from) : c.s.plan.from }), head: j && active(j) ? etaText(c, trip(j.trip), riding(j) ? j.to : j.from) : route(c, 0, 3), desc: j && active(j) ? `${busName(c, j.trip)} • ${gpsAge(c, trip(j.trip))}` : c.t('রুটের সব বাস', 'All buses on the route'), rows: buses.map(b => ({ label: busName(c, b.t.id), value: b.phase === 'scheduled' ? c.t('এখনো ছাড়েনি', 'Not started') : c.t(`${c.n(b.speed)} কিমি/ঘণ্টা`, `${b.speed} km/h`) })), action: { label: c.t('ফিরুন', 'Back'), onPress: c.back } }; },
  S46: c => { const j = c.s.journey; return { title: c.t('বাস বদলাবেন?', 'Change bus?'), pattern: 'list', head: c.t('অন্য বাস বাছুন', 'Pick another bus'), desc: c.t('আগের অপেক্ষা ও অ্যালার্ম বন্ধ হবে।', 'The earlier wait and alarms will stop.'), rows: options().filter(o => o.t.id !== j?.trip).map(o => ({ label: `${busName(c, o.t.id)} • ${riskWord(c, o.risk.level)}`, value: `${c.n(hhmm(o.board))} → ${c.n(hhmm(o.arrive))}`, onPress: () => { alarm.stop(); choose(c, o.t.id); } })), action: { label: c.t('আগের বাসই রাখি', 'Keep my bus'), onPress: c.back } }; },
  S47: c => ({ title: c.t('যাত্রা বাতিল', 'Cancel journey'), pattern: 'warn', head: c.t('বাতিল করবেন?', 'Cancel it?'), desc: c.t('সব অ্যালার্ম বন্ধ হবে। এটাকে বাস মিস ধরা হবে না।', 'All alarms stop. This is not counted as a missed bus.'), rows: [{ label: c.t('যাত্রা রাখি', 'Keep my journey'), onPress: c.back }], action: { label: c.t('হ্যাঁ, বাতিল', 'Yes, cancel'), danger: true, onPress: () => { act.cancel(); alarm.stop(); c.reset('S01'); } } }),
  S48: c => { const r = c.s.journey?.rating ?? 0; return { title: c.t('যাত্রার রেটিং', 'Rate your journey'), pattern: 'form', head: r ? '★'.repeat(r) + '☆'.repeat(5 - r) : c.t('কেমন ছিল?', 'How was it?'), rows: [{ label: c.t('তারা দিন', 'Stars'), pick: { value: String(r), set: v => act.rate(+v), options: [1, 2, 3, 4, 5].map(x => ({ v: String(x), label: c.n(x) })) } }], action: { label: c.t('শেষ', 'Done'), onPress: () => c.reset('S01') } }; },
  S53: c => ({ title: c.t('স্নুজ চলছে', 'Snoozed'), pattern: 'status', pending: true, head: c.s.snoozeUntil ? c.t(`${c.n(hhmm(c.s.snoozeUntil))}-এ আবার বাজবে`, `Rings again at ${hhmm(c.s.snoozeUntil)}`) : c.t('স্নুজ শেষ', 'Snooze over'), desc: c.t('এর মধ্যে বাস চলে যেতে পারে।', 'The bus may leave in the meantime.'), action: { label: c.t('বাস দেখুন', 'Track my bus'), onPress: () => c.reset('S08') } }),
  S54: c => { const j = c.s.journey; if (j?.state === 'confirmed') return live.S25!(c); const no = j?.state === 'waiting'; return { title: c.t('যাচাই বাকি', 'Awaiting check'), pattern: no ? 'warn' : 'status', pending: true, head: no ? c.t('চালক অনুমোদন দেননি', 'The driver did not approve') : c.t('এখনো গণনা হয়নি', 'Not counted yet'), desc: c.t('চালকের নিশ্চিতকরণের অপেক্ষা।', 'Waiting for the driver to confirm.'), action: { label: c.t('QR দিয়ে চেষ্টা করুন', 'Try the QR code'), onPress: () => c.go('S21') }, footnote: c.t('ডেমো: লগ আউট করে driver অ্যাকাউন্টে অনুরোধ নিশ্চিত করুন।', 'Demo: log out and approve it as the driver.') }; },
  S56: c => ({ title: c.t('জমা হয়েছে', 'Submitted'), pattern: 'status', head: c.t(`টিকিট ${c.n(c.s.tickets[0]?.id ?? '')}`, `Ticket ${c.s.tickets[0]?.id ?? ''}`), desc: c.t('উত্তর এলে বার্তায় দেখবেন।', 'The reply will appear in Messages.'), action: { label: c.t('হোম', 'Home'), onPress: () => c.reset('S01') } }),
  S57: c => ({ title: c.t('বাস বিকল', 'Bus broke down'), pattern: 'warn', head: c.s.broken ? c.t(`${busName(c, c.s.broken)} থেমেছে`, `${busName(c, c.s.broken)} has stopped`) : c.t('কোনো বাস বিকল নয়', 'No breakdowns'), desc: c.t('অন্য বাস দেখুন।', 'See the other buses.'), action: { label: c.t('বিকল্প বাস', 'Other buses'), onPress: () => c.go('S46') } }),
  S59: c => { const b = busView(trip(c.s.journey?.trip ?? 'TR-208')); return { title: c.t('বাসের আসন', 'Seats'), pattern: 'stats', head: c.t(`${c.n(b.t.cap - b.onboard)} সিট খালি`, `${b.t.cap - b.onboard} seats free`), desc: c.t('সিটের নিশ্চয়তা নেই।', 'A seat is not guaranteed.'), rows: [{ label: c.t('মোট আসন', 'Capacity'), value: c.n(b.t.cap) }, { label: c.t('বাসে আছেন', 'On board'), value: c.n(b.onboard) }, { label: c.t('সামনের স্টপে অপেক্ষায়', 'Waiting ahead'), value: c.n(b.waiting.reduce((a, x) => a + x, 0)) }], action: { label: c.t('ফিরুন', 'Back'), onPress: c.back } }; },
  X03: c => { const j = c.s.journey; return { title: c.t('পুরোনো GPS', 'Old GPS'), pattern: 'warn', head: j ? gpsAge(c, trip(j.trip)) : c.t('সংকেত নেই', 'No signal'), desc: c.t('লাইভ সময় বন্ধ। বাস এসেছে ধরে নেবেন না।', 'Live times are off. Do not assume the bus has arrived.'), rows: [{ label: c.t('সময়সূচি', 'Timetable'), onPress: () => c.go('S43') }], action: { label: c.t('ফিরুন', 'Back'), onPress: () => c.reset('S08') } }; },
};

/** Intent matching over the current demo state. It answers from data or says it does not know. */
export function answer(c: Ctx, q: string): string {
  const x = q.toLowerCase(), s = getState(), has = (...w: string[]) => w.some(k => x.includes(k)), j = s.journey, at = c.t(` (${c.n(hhmm(s.now))}-এর তথ্য)`, ` (as of ${hhmm(s.now)})`);
  const id = j && active(j) ? j.trip : options().find(o => o.best)?.t.id;
  if (c.role === 'driver') {
    const b = busView(trip('TR-208'));
    if (has('কতজন', 'অপেক্ষা', 'সামনে', 'waiting', 'how many', 'next')) return c.t(`পরের স্টপ ${stopName(c, b.next)}-এ ${c.n(b.waiting[b.next]!)} জন অপেক্ষা করছেন।`, `${b.waiting[b.next]} waiting at ${stopName(c, b.next)}.`) + at;
    if (has('আদায়', 'ভাড়া', 'fare', 'collect')) return c.t(`আপনার কাছে যাচাইয়ের অপেক্ষায় ${c.n(j?.pay === 'claimed' ? 1 : 0)}টি দাবি।`, `${j?.pay === 'claimed' ? 1 : 0} fare claims are waiting for you.`) + at;
  }
  if (c.role === 'admin') {
    const v = options().map(o => busView(o.t));
    if (has('যাত্রী', 'কতজন', 'passenger', 'how many')) return c.t(`চলমান বাসগুলোতে ${c.n(v.filter(b => b.phase !== 'scheduled').reduce((a, b) => a + b.onboard, 0))} জন।`, `${v.filter(b => b.phase !== 'scheduled').reduce((a, b) => a + b.onboard, 0)} on running buses.`) + at;
    if (has('দেরি', 'late', 'delay')) { const l = [...v].sort((a, b) => b.late - a.late)[0]; return l && l.late > 0 ? c.t(`${busName(c, l.t.id)} সবচেয়ে দেরিতে, ${mins(c, l.late)}।`, `${busName(c, l.t.id)} is latest, by ${mins(c, l.late)}.`) + at : c.t('এখন কোনো বাস দেরিতে নেই।', 'No bus is late right now.') + at; }
    if (has('accuracy', 'নির্ভুল')) return c.t('বাস্তব ডেটা নেই, তাই নির্ভুলতা বলা যাচ্ছে না।', 'There is no real data yet, so accuracy is unknown.');
  }
  if (!id) return c.t('আজ আর কোনো বাস নেই।', 'There are no more buses today.') + at;
  const t = trip(id), b = busView(t), i = j && riding(j) ? j.to : s.plan.from;
  if (has('ভাড়া', 'fare', 'cost', 'price')) return c.t('চিটাগাং রোড থেকে গাউসিয়া ২০ কিমি। চলতি নীতিতে ', 'Chittagong Road to Gausia is 20 km. Under the current policy that is ') + `৳${c.n(money(j?.fare?.total ?? Math.round(Math.max(s.policies.at(-1)!.min, kmBetween(0, STOPS.length - 1) * s.policies.at(-1)!.rate) * (1 - s.policies.at(-1)!.discount) * 100) / 100))}` + at;
  if (has('সিট', 'আসন', 'seat')) return c.t(`${busName(c, id)}-এ ${c.n(t.cap - b.onboard)}টি সিট খালি। নিশ্চয়তা নেই।`, `${busName(c, id)} has ${t.cap - b.onboard} free seats, not guaranteed.`) + at;
  if (has('কোন বাস', 'ধরব', 'which', 'পরীক্ষা', 'exam')) { const o = options().find(y => (j && active(j) ? y.t.id === j.trip : y.best)); if (j && riding(j)) return c.t(`আপনি ${busName(c, j.trip)}-এ আছেন।`, `You are on ${busName(c, j.trip)}.`) + at; return o ? c.t(`${busName(c, o.t.id)} নিন। ${c.n(hhmm(o.arrive))} নাগাদ পৌঁছাতে পারেন, ${riskWord(c, o.risk.level)}।`, `Take ${busName(c, o.t.id)}. You may arrive about ${hhmm(o.arrive)}, ${riskWord(c, o.risk.level)}.`) + at : c.t('উপযুক্ত বাস নেই।', 'No suitable bus.'); }
  if (has('কোথায়', 'কতক্ষণ', 'কখন', 'where', 'when', 'long')) return `${busName(c, id)}: ${etaText(c, t, i)}` + at;
  if (has('জ্যাম', 'ট্রাফিক', 'traffic', 'jam')) return c.t('ট্রাফিকের নির্ভরযোগ্য তথ্য নেই।', 'There is no reliable traffic data.');
  return c.t('এটা আমার জানা নেই। বাস, সময়, সিট বা ভাড়া নিয়ে জিজ্ঞেস করুন।', 'I do not know that. Ask about buses, times, seats or fares.');
}
