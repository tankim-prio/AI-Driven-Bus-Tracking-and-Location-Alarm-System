/**
 * DEMO engine. A simulated morning on one fictional route so that the three roles can be tried
 * without a server. Nothing here is live data; the UI labels it DEMO on every screen.
 */
import { useSyncExternalStore } from 'react';
import { makeLine, pointAt, slice, type Level, type MapData } from '../core/geo';
import road from './route03.json';
import {
  alarmLeads, dueStage, etaInterval, fare, gpsQuality, nextJourney, tripRisk,
  type BoardingEvent, type Eta, type Fare, type FarePolicy, type JourneyState, type Quality, type Risk,
} from '../core';

export const STOPS = [
  { bn: 'চিটাগাং রোড', en: 'Chittagong Road', km: 0, at: 0 },
  { bn: 'কাঁচপুর', en: 'Kanchpur', km: 2, at: 8 },
  { bn: 'মদনপুর', en: 'Madanpur', km: 4.8, at: 19 },
  { bn: 'গাউসিয়া', en: 'Gausia', km: 17.2, at: 70 },
] as const;
export const DWELL = 2;
const DEPOT = { km: -8.5, at: -22 };

export interface Trip { id: string; bus: string; dep: number; cap: number; base: number; alight: number[]; wait: number[] }
export const TRIPS: Trip[] = [
  { id: 'TR-207', bus: '01', dep: 510, cap: 50, base: 41, wait: [3, 4, 2, 0], alight: [0, 3, 5, 33] },
  { id: 'TR-208', bus: '02', dep: 525, cap: 50, base: 37, wait: [4, 7, 3, 0], alight: [0, 2, 4, 31] },
  { id: 'TR-209', bus: '03', dep: 540, cap: 50, base: 29, wait: [6, 5, 1, 0], alight: [0, 1, 2, 26] },
  { id: 'TR-210', bus: '04', dep: 555, cap: 50, base: 22, wait: [2, 3, 4, 0], alight: [0, 2, 1, 19] },
];

export type Role = 'student' | 'driver' | 'admin';
export interface Plan { from: number; to: number; deadline: number; early: number; prep: number; walk: number; safety: number; purpose: string }
export interface Alarm { kind: 'pickup' | 'dest'; stage: number }
export interface Journey {
  id: string; trip: string; state: JourneyState; from: number; to: number;
  boardedAt?: number; alightedAt?: number; fare?: Fare; pay: 'none' | 'unpaid' | 'claimed' | 'verified' | 'disputed'; rating?: number;
}
export interface Incident { id: string; kind: 'sos' | 'breakdown' | 'route'; by: Role; trip: string; at: number; ack?: number; done?: number }
export interface Ticket { id: number; text: string; cat: string; at: number; open: boolean; reply?: string }
export interface Log { at: number; bn: string; en: string }
export interface DemoState {
  now: number; speed: number; hold: boolean; gpsLostAt: number | null;
  plan: Plan; stagesOn: boolean[]; destOn: boolean[]; fired: number[]; destFired: number[];
  alarm: Alarm | null; snoozeUntil: number | null; journey: Journey | null; past: Journey[];
  delay: Record<string, number>; paused: string | null; ended: string[]; started: string[]; broken: string | null;
  policies: FarePolicy[]; incidents: Incident[]; tickets: Ticket[]; audit: Log[]; notices: Log[];
  approved: boolean; qrIssued: number; serial: number; delivered: number; routeOk: 'none' | 'asked' | 'yes' | 'no';
}

const initial = (): DemoState => ({
  now: 500, speed: 0, hold: false, gpsLostAt: null,
  plan: { from: 0, to: 3, deadline: 630, early: 15, prep: 5, walk: 7, safety: 3, purpose: 'exam' },
  stagesOn: [true, true, true, true], destOn: [true, true, true, true], fired: [], destFired: [],
  alarm: null, snoozeUntil: null, journey: null, past: [],
  delay: {}, paused: null, ended: [], started: [], broken: null,
  policies: [{ version: 2, rate: 2.2, min: 10, discount: 0.5 }, { version: 3, rate: 2.5, min: 10, discount: 0.5 }],
  incidents: [], tickets: [], audit: [], notices: [], approved: false, qrIssued: 0, serial: 1, delivered: 0, routeOk: 'none',
});

let s: DemoState = initial();
const subs = new Set<() => void>();
const set = (p: Partial<DemoState>) => { s = { ...s, ...p }; subs.forEach(f => f()); };
export const getState = () => s;
export const useDemo = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, getState, getState);

export const trip = (id: string) => TRIPS.find(t => t.id === id)!;
export const hhmm = (m: number) => {
  const x = Math.floor(m + 1e-6);
  return `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
const log = (bn: string, en: string) => [{ at: s.now, bn, en }, ...s.audit].slice(0, 60);
const note = (bn: string, en: string) => [{ at: s.now, bn, en }, ...s.notices].slice(0, 30);

/** Minutes since scheduled departure, with accumulated delay removed. */
const clock = (t: Trip, at = s.now) => at - t.dep - (s.delay[t.id] ?? 0);
export const stopTime = (t: Trip, i: number) => t.dep + STOPS[i]!.at + (s.delay[t.id] ?? 0);

function kmAt(c: number): number {
  const pts: [number, number][] = [[DEPOT.at, DEPOT.km]];
  STOPS.forEach((p, i) => { pts.push([p.at, p.km]); if (i < STOPS.length - 1) pts.push([p.at + DWELL, p.km]); });
  if (c <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [a, x] = pts[i - 1]!, [b, y] = pts[i]!;
    if (c <= b) return x + ((c - a) / (b - a)) * (y - x);
  }
  return STOPS[STOPS.length - 1]!.km;
}

export interface BusView {
  t: Trip; phase: 'scheduled' | 'running' | 'at_stop' | 'paused' | 'broken' | 'ended'; km: number; speed: number;
  stop: number | null; next: number; ageSec: number; acc: number; quality: Quality; onboard: number; waiting: number[]; late: number;
}

export function busView(t: Trip): BusView {
  const seenAt = s.gpsLostAt ?? s.now;
  const c = clock(t, seenAt);
  const km = kmAt(c);
  const last = STOPS.length - 1;
  const ended = s.ended.includes(t.id) || c > STOPS[last]!.at + 10;
  const stop = STOPS.findIndex((p, i) => c >= p.at && c <= p.at + (i === last ? 10 : DWELL));
  const passed = STOPS.filter((p, i) => c > p.at + (i === last ? 10 : DWELL)).length;
  const mine = s.journey?.trip === t.id ? s.journey : null;
  const wait = t.wait.map((w, i) => (i < passed ? 0 : w + (mine && (mine.state === 'waiting' || mine.state === 'pending') && mine.from === i ? 1 : 0)));
  let on = t.base;
  for (let i = 0; i < passed; i++) on += t.wait[i]! - t.alight[i]!;
  if (mine?.state === 'confirmed') on += 1;
  const phase = ended ? 'ended' : s.broken === t.id ? 'broken' : s.paused === t.id ? 'paused'
    : c < DEPOT.at && !s.started.includes(t.id) ? 'scheduled' : stop >= 0 ? 'at_stop' : 'running';
  const moving = phase === 'running';
  const ageSec = s.gpsLostAt === null ? 3 : 3 + (s.now - s.gpsLostAt) * 60;
  const acc = 12;
  return {
    t, phase, km, speed: moving ? Math.max(5, Math.round((kmAt(c + 0.5) - km) * 120)) : 0, stop: stop >= 0 ? stop : null,
    next: Math.min(passed + (stop >= 0 ? 1 : 0), last), ageSec, acc, quality: gpsQuality(ageSec, acc, 5),
    onboard: Math.max(0, Math.min(t.cap, on)), waiting: wait, late: Math.round(s.delay[t.id] ?? 0),
  };
}

/** ETA from historical segment times plus the delay seen so far. Null when the signal cannot support one. */
export function etaTo(t: Trip, i: number): Eta | null {
  const b = busView(t);
  if (b.phase === 'scheduled' || b.phase === 'ended' || b.phase === 'broken') return null;
  return etaInterval(stopTime(t, i) - s.now, b.quality);
}

export const target = (p: Plan) => p.deadline - p.early;
export interface Option { t: Trip; board: number; arrive: number; risk: Risk; best: boolean }
export function options(): Option[] {
  const p = s.plan;
  const list = TRIPS.filter(t => stopTime(t, p.from) + DWELL > s.now && !s.ended.includes(t.id) && s.broken !== t.id).map(t => {
    const board = stopTime(t, p.from), arrive = stopTime(t, p.to);
    // Someone already waiting for this bus is following its alarms, so preparation is not counted again from now.
    const mine = s.journey?.trip === t.id && (s.journey.state === 'waiting' || s.journey.state === 'pending');
    const ideal = board - p.prep - p.walk - p.safety, leave = mine ? ideal : Math.max(s.now, ideal);
    return { t, board, arrive, risk: tripRisk(leave, p, { boardBy: board + DWELL, arrive }, target(p), busView(t).quality), best: false };
  });
  let pick = -1;
  list.forEach((o, i) => { if (o.risk.level === 'low' ) pick = i; });
  if (pick < 0) list.forEach((o, i) => { if (pick < 0 || o.risk.failure < list[pick]!.risk.failure) pick = i; });
  else pick = list.findIndex(o => o.risk.failure <= Math.min(...list.map(x => x.risk.failure)) + 0.1);
  if (pick >= 0) list[pick]!.best = true;
  return list;
}
export const leads = () => alarmLeads(s.plan);
export const policy = () => s.policies[s.policies.length - 1]!;
export const kmBetween = (a: number, b: number) => Math.abs(STOPS[b]!.km - STOPS[a]!.km);

const event = (e: BoardingEvent): boolean => {
  const j = s.journey; if (!j) return false;
  const n = nextJourney(j.state, e); if (n === j.state) return false;
  const p: Journey = { ...j, state: n };
  if (n === 'confirmed' && !j.boardedAt) {
    p.boardedAt = s.now; p.fare = fare(kmBetween(j.from, j.to), policy()); p.pay = 'unpaid';
  }
  if (n === 'completed') p.alightedAt = s.now;
  set({ journey: p });
  return true;
};
const closeJourney = () => { if (s.journey) set({ past: [s.journey, ...s.past.filter(x => x.id !== s.journey!.id)] }); };

const DEST_KM = [3, 1, 0.5, 0.02];
function step(dt: number) {
  if (s.hold) return;
  const now = s.now + dt;
  const delay = { ...s.delay };
  const stuck = s.paused ?? s.broken;
  if (stuck) delay[stuck] = (delay[stuck] ?? 0) + dt;
  set({ now, delay });
  const j = s.journey; if (!j) return;
  const t = trip(j.trip), b = busView(t);
  if (s.snoozeUntil !== null) {
    if (now >= s.snoozeUntil) {
      const again = Math.max(...s.fired);
      set({ snoozeUntil: null });
      if (j.state === 'waiting' && again > 0) return fire({ kind: 'pickup', stage: again });
    } else return;
  }
  if (j.state === 'waiting' || j.state === 'pending') {
    const c = clock(t) - STOPS[j.from]!.at;
    if (b.quality === 'LIVE' && b.stop === j.from) {
      if (!s.fired.includes(4)) {
        set({ fired: [...s.fired, 4] });
        if (s.stagesOn[3]) return fire({ kind: 'pickup', stage: 4 });
      }
    } else if (c > DWELL && s.gpsLostAt === null) {
      if (event('bus_departed')) {
        set({ alarm: null, notices: note(`বাস ${t.bus} ছেড়ে গেছে। আপনি ওঠেননি।`, `Bus ${t.bus} left before you boarded.`) });
        closeJourney();
      }
      return;
    } else {
      const st = dueStage(-c, leads(), s.stagesOn.slice(0, 3), s.fired);
      if (st) { set({ fired: [...s.fired, st] }); return fire({ kind: 'pickup', stage: st }); }
    }
  } else if (j.state === 'confirmed' && b.quality === 'LIVE') {
    const rem = STOPS[j.to]!.km - b.km;
    for (let i = 3; i >= 0; i--) {
      if (rem <= DEST_KM[i]! && !s.destFired.some(f => f >= i + 1)) {
        set({ destFired: [...s.destFired, i + 1] });
        if (s.destOn[i]) return fire({ kind: 'dest', stage: i + 1 });
        break;
      }
    }
  }
}
function fire(a: Alarm) { set({ alarm: a, hold: true, delivered: s.delivered + 1 }); }

export const act = {
  reset: () => { s = initial(); set({}); },
  setSpeed: (speed: number) => set({ speed, hold: speed > 0 ? false : s.hold, alarm: speed > 0 ? null : s.alarm }),
  tick: (realSec: number) => { const before = s.now; if (s.speed > 0 && !s.hold) for (let left = (realSec * s.speed) / 60; left > 1e-9; left -= 0.1) step(Math.min(0.1, left)); act.loop(before); },
  /** Repeats the morning while nobody has chosen or started a bus, so that a visitor always finds buses to try. */
  loop: (before: number) => { if (!s.journey && !s.started.length && ((before < 522 && s.now >= 522) || s.now >= 650)) set({ now: 500, delay: {}, gpsLostAt: null }); },
  /** Runs until the next alarm or a change in the journey, at most 150 simulated minutes. */
  nextEvent: () => {
    const before = s.journey?.state;
    set({ hold: false, alarm: null });
    for (let i = 0; i < 1500 && !s.hold; i++) { step(0.1); if (s.journey?.state !== before) break; }
  },
  advance: (min: number) => { set({ hold: false, alarm: null }); for (let i = 0; i < min * 10 && !s.hold; i++) step(0.1); },
  gps: (on: boolean) => set({ gpsLostAt: on ? null : s.now, notices: on ? note('GPS সংকেত ফিরেছে।', 'GPS signal is back.') : note('GPS সংকেত নেই। লাইভ সময় বন্ধ।', 'No GPS signal. Live times are off.') }),
  plan: (p: Partial<Plan>) => set({ plan: { ...s.plan, ...p } }),
  stage: (i: number, v: boolean) => set({ stagesOn: s.stagesOn.map((x, k) => (k === i ? v : x)) }),
  dest: (i: number, v: boolean) => set({ destOn: s.destOn.map((x, k) => (k === i ? v : x)) }),
  choose: (id: string) => {
    if (s.journey && (s.journey.state === 'confirmed' || s.journey.state === 'temp_exit')) return false;
    if (s.journey?.trip === id && s.journey.state === 'waiting') return true;
    set({
      journey: { id: `J-${s.serial}`, trip: id, state: 'waiting', from: s.plan.from, to: s.plan.to, pay: 'none' },
      serial: s.serial + 1, fired: [], destFired: [], alarm: null, hold: false, snoozeUntil: null,
    });
    return true;
  },
  cancel: () => { if (event('cancel')) { closeJourney(); set({ alarm: null, hold: false, snoozeUntil: null }); } },
  mute: () => set({ alarm: null, hold: s.alarm?.kind === 'pickup' && s.alarm.stage === 4 ? true : s.alarm?.kind === 'dest' && s.alarm.stage === 4 }),
  snooze: () => set({ alarm: null, hold: false, snoozeUntil: s.now + 1 }),
  notBoarded: () => { set({ alarm: null, hold: false }); for (let i = 0; i < 60 && s.journey?.state === 'waiting'; i++) step(0.1); },
  issueQr: () => set({ qrIssued: s.now }),
  qr: (id: string) => `BTLAS-DEMO|${id}|${hhmm(s.now + 1)}`,
  scan: (payload: string): 'ok' | 'wrong' | 'expired' | 'already' | 'absent' | 'invalid' => {
    const [tag, id, exp] = payload.split('|');
    if (tag !== 'BTLAS-DEMO' || !id || !exp) return 'invalid';
    const j = s.journey; if (!j) return 'invalid';
    if (j.trip !== id) return 'wrong';
    if (exp < hhmm(s.now)) return 'expired';
    if (j.state === 'confirmed') return 'already';
    if (busView(trip(id)).phase === 'running' && j.state !== 'temp_exit') return 'absent';
    const first = !j.boardedAt;
    if (!event('qr_ok')) return 'invalid';
    set({ alarm: null, hold: false, ...(first ? { destFired: [] } : {}), audit: log(`${j.id} QR দিয়ে উঠেছেন`, `${j.id} boarded by QR`) });
    return 'ok';
  },
  manualRequest: () => event('manual_request'),
  manualDecide: (ok: boolean) => { if (event(ok ? 'manual_approve' : 'manual_reject')) set({ hold: ok ? false : s.hold, alarm: null, audit: log(ok ? 'ওঠা হাতে নিশ্চিত' : 'ওঠার অনুরোধ বাতিল', ok ? 'Boarding approved by hand' : 'Boarding request rejected') }); },
  tempExit: () => event('temp_exit'),
  complete: () => { if (event('complete')) { closeJourney(); set({ alarm: null, hold: false }); } },
  claim: () => pay('unpaid', 'claimed'),
  verifyPay: () => { if (pay('claimed', 'verified')) set({ audit: log('নগদ ভাড়া নিশ্চিত', 'Cash fare verified'), notices: note('রসিদ প্রস্তুত।', 'Your receipt is ready.') }); },
  dispute: (text: string) => {
    if (s.journey && (s.journey.pay === 'claimed' || s.journey.pay === 'unpaid')) { set({ journey: { ...s.journey, pay: 'disputed' } }); closeJourney(); }
    act.ticket('fare', text);
  },
  rate: (n: number) => { if (s.journey) { set({ journey: { ...s.journey, rating: n } }); closeJourney(); } },
  pause: (id: string | null) => set({ paused: id, audit: log(id ? `${id} বিরতি` : 'ট্রিপ আবার চালু', id ? `${id} paused` : 'Trip resumed') }),
  start: (id: string) => set({ started: s.started.includes(id) ? s.started : [...s.started, id], audit: log(`${id} শুরু`, `${id} started`) }),
  end: (id: string) => {
    if (s.journey?.trip === id && (s.journey.state === 'confirmed' || s.journey.state === 'temp_exit')) return false;
    set({ ended: [...s.ended, id], paused: null, audit: log(`${id} শেষ, GPS বন্ধ`, `${id} ended, GPS off`) }); return true;
  },
  incident: (kind: Incident['kind'], by: Role, id: string) => {
    if (s.incidents.some(i => i.kind === kind && i.by === by && i.trip === id && !i.done)) return;
    set({
      incidents: [{ id: `E-${17 + s.incidents.length}`, kind, by, trip: id, at: s.now }, ...s.incidents],
      ...(kind === 'breakdown' ? { broken: id, notices: note(`বাস ${trip(id).bus} বিকল। বিকল্প বাস দেখুন।`, `Bus ${trip(id).bus} broke down. See other buses.`) } : {}),
      ...(kind === 'route' ? { routeOk: 'asked' as const } : {}),
      audit: log(kind === 'sos' ? 'SOS এসেছে' : kind === 'breakdown' ? 'বাস বিকল' : 'বিকল্প পথের অনুরোধ', kind === 'sos' ? 'SOS received by server' : kind === 'breakdown' ? 'Breakdown reported' : 'Detour requested'),
    });
  },
  ack: (id: string) => set({ incidents: s.incidents.map(i => (i.id === id && !i.ack ? { ...i, ack: s.now } : i)), audit: log(`${id} প্রাপ্তি স্বীকার`, `${id} acknowledged`) }),
  resolve: (id: string) => {
    const i = s.incidents.find(x => x.id === id);
    set({ incidents: s.incidents.map(x => (x.id === id ? { ...x, ack: x.ack ?? s.now, done: s.now } : x)), broken: i?.kind === 'breakdown' ? null : s.broken, audit: log(`${id} সমাধান`, `${id} resolved`) });
  },
  detour: (ok: boolean) => set({ routeOk: ok ? 'yes' : 'no', incidents: s.incidents.map(i => (i.kind === 'route' && !i.done ? { ...i, ack: s.now, done: s.now } : i)), audit: log(ok ? 'বিকল্প পথ অনুমোদিত' : 'বিকল্প পথ প্রত্যাখ্যাত', ok ? 'Detour approved' : 'Detour rejected') }),
  ticket: (cat: string, text: string) => set({ tickets: [{ id: 118 + s.tickets.length, text, cat, at: s.now, open: true }, ...s.tickets] }),
  reply: (id: number, text: string) => set({ tickets: s.tickets.map(t => (t.id === id ? { ...t, open: false, reply: text } : t)), notices: note(`টিকিট ${id}: ${text}`, `Ticket ${id}: ${text}`), audit: log(`টিকিট ${id} উত্তর`, `Ticket ${id} answered`) }),
  newPolicy: (rate: number, min: number, discount: number) => {
    if (!(rate > 0) || !(min >= 0) || !(discount >= 0 && discount <= 1)) return false;
    const version = policy().version + 1;
    set({ policies: [...s.policies, { version, rate, min, discount }], audit: log(`ভাড়ার নীতি V${version} চালু`, `Fare policy V${version} in force`) }); return true;
  },
  /** The office cancels a trip that has not ended. A waiting rider is released and told. */
  cancelTrip: (id: string) => {
    const j = s.journey;
    if (s.ended.includes(id) || (j?.trip === id && (j.state === 'confirmed' || j.state === 'temp_exit'))) return false;
    if (j?.trip === id && event('cancel')) closeJourney();
    set({ ended: [...s.ended, id], alarm: null, hold: false, snoozeUntil: null, notices: note(`বাস ${trip(id).bus}-এর ট্রিপ বাতিল। অন্য বাস দেখুন।`, `The Bus ${trip(id).bus} trip is cancelled. See other buses.`), audit: log(`${id} বাতিল`, `${id} cancelled`) });
    return true;
  },
  message: (bn: string, en: string) => set({ notices: note(bn, en), audit: log('সবার কাছে বার্তা', 'Message to everyone') }),
  approve: (ok: boolean) => set({ approved: ok, audit: log(ok ? 'ST-1032 অনুমোদিত' : 'ST-1032 প্রত্যাখ্যাত', ok ? 'ST-1032 approved' : 'ST-1032 rejected') }),
};
function pay(from: Journey['pay'], to: Journey['pay']): boolean {
  if (s.journey?.pay !== from) return false;
  set({ journey: { ...s.journey, pay: to } }); if (s.journey.state === 'completed') closeJourney(); return true;
}

const LINE = makeLine(road.segments, [DEPOT.km, ...STOPS.map(x => x.km)]);
/** Invented traffic by time of day, so that the colours can be tried. The map says DEMO. */
const jam = (): Level[] => (s.now >= 480 && s.now < 600 ? ['moderate', 'heavy', 'free'] : s.now >= 960 && s.now < 1140 ? ['heavy', 'moderate', 'moderate'] : ['free', 'free', 'free']);
const color = (b: BusView) => (b.quality !== 'LIVE' || b.phase === 'scheduled' || b.phase === 'ended' ? '#5E6E80' : b.phase === 'broken' ? '#B3261E' : b.phase === 'paused' || b.late > 2 ? '#A84300' : b.phase === 'at_stop' ? '#194FC0' : '#0A6B4F');
export function demoMap(m: { buses: BusView[]; me?: number; focus?: string; follow?: boolean }, lang: 'bn' | 'en', label: (x: string) => string): MapData {
  const j = jam();
  return {
    tag: lang === 'bn' ? 'DEMO • নমুনা বাস' : 'DEMO • simulated', demo: true, follow: m.follow, lead: slice(LINE, DEPOT.km, 0),
    stops: STOPS.map((x, i) => ({ id: x.en, name: x[lang], at: pointAt(LINE, x.km), me: m.me === i, up: i % 2 === 1 && i < STOPS.length - 1 })),
    roads: STOPS.slice(1).map((x, i) => ({ level: j[i]!, at: slice(LINE, STOPS[i]!.km, x.km) })),
    buses: m.buses.map(b => ({ id: b.t.id, label: label(b.t.bus), at: pointAt(LINE, b.km), color: color(b), focus: m.focus === b.t.id })),
  };
}
