/**
 * Pure decision logic shared by the demo and the live client.
 * services/api/app/core.py mirrors this file; packages/shared/vectors.json tests both.
 * Every threshold here is an initial engineering value, not a calibrated one.
 */

export type Quality = 'LIVE' | 'DEGRADED' | 'STALE' | 'UNKNOWN';

/** D-003: the LIVE age limit follows the reporting interval, so a healthy but distant bus is not flagged. */
export function gpsQuality(ageSec: number, accuracyM: number, intervalSec: number, onRoute = true): Quality {
  if (ageSec > 90) return 'STALE';
  if (!onRoute || accuracyM > 100) return 'UNKNOWN';
  const liveAge = Math.max(15, 1.5 * intervalSec);
  return ageSec <= liveAge && accuracyM <= 30 ? 'LIVE' : 'DEGRADED';
}

export interface Eta { lo: number; mid: number; hi: number }

/** Widens the interval when data is weak and declines to predict when it is stale or unknown. */
export function etaInterval(midMin: number, q: Quality): Eta | null {
  if (q === 'STALE' || q === 'UNKNOWN') return null;
  const mid = Math.max(0, midMin);
  const spread = (0.5 + 0.12 * mid) * (q === 'DEGRADED' ? 2.5 : 1);
  return { lo: Math.max(0, mid - spread), mid, hi: mid + spread * 1.3 };
}

export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804 * Math.exp((-z * z) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

export const failureRisk = (miss: number, lateGivenBoarded: number) => miss + (1 - miss) * lateGivenBoarded;

export interface Personal { prep: number; walk: number; safety: number }
export interface TripTimes { boardBy: number; arrive: number }
export interface Risk { miss: number; late: number; failure: number; level: 'low' | 'medium' | 'high' }

/** Uncalibrated prior model: normal errors on getting ready, bus timing and in-vehicle time. All in minutes. */
export function tripRisk(leaveAt: number, p: Personal, t: TripTimes, deadline: number, q: Quality = 'LIVE'): Risk {
  const w = q === 'LIVE' ? 1 : 1.8;
  const readySd = Math.hypot(0.25 * p.prep, 0.15 * p.walk, 2 * w);
  const miss = 1 - normalCdf((t.boardBy - (leaveAt + p.prep + p.walk)) / readySd);
  const travelSd = Math.max(3, 0.12 * (t.arrive - t.boardBy)) * w;
  const late = 1 - normalCdf((deadline - t.arrive) / travelSd);
  const failure = failureRisk(miss, late);
  return { miss, late, failure, level: failure < 0.2 ? 'low' : failure < 0.5 ? 'medium' : 'high' };
}

/** Minutes before arrival for stages 1-3. Stage 4 needs a confirmed arrival, never a zero ETA. */
export function alarmLeads(p: Personal): [number, number, number] {
  const s1 = p.prep + p.walk + p.safety;
  const s2 = p.walk + p.safety;
  return [s1, s2, s2 > 5 ? 5 : Math.max(1, s2 - 2)];
}

/** Returns the most urgent stage that is due and has not fired, or 0. Earlier unfired stages are skipped. */
export function dueStage(minutesToBus: number, leads: number[], enabled: boolean[], fired: number[]): number {
  for (let i = leads.length - 1; i >= 0; i--) {
    if (minutesToBus <= leads[i]!) {
      if (fired.some(f => f >= i + 1)) return 0;
      if (enabled[i]) return i + 1;
    }
  }
  return 0;
}

export type JourneyState = 'waiting' | 'pending' | 'confirmed' | 'temp_exit' | 'completed' | 'cancelled' | 'missed';
export type BoardingEvent =
  | 'qr_ok' | 'manual_request' | 'manual_approve' | 'manual_reject'
  | 'temp_exit' | 'complete' | 'cancel' | 'bus_departed';

const T: Partial<Record<JourneyState, Partial<Record<BoardingEvent, JourneyState>>>> = {
  waiting: { qr_ok: 'confirmed', manual_request: 'pending', cancel: 'cancelled', bus_departed: 'missed' },
  pending: { qr_ok: 'confirmed', manual_approve: 'confirmed', manual_reject: 'waiting', cancel: 'cancelled' },
  confirmed: { temp_exit: 'temp_exit', complete: 'completed' },
  temp_exit: { qr_ok: 'confirmed', complete: 'completed' },
};
/** Unknown transitions leave the state alone, which makes repeats idempotent and terminal states final. */
export const nextJourney = (s: JourneyState, e: BoardingEvent): JourneyState => T[s]?.[e] ?? s;

export interface FarePolicy { version: number; rate: number; min: number; discount: number }
export interface Fare { km: number; base: number; discount: number; total: number; version: number }
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
/** Distance between confirmed stops along the approved route. Never duration. */
export function fare(km: number, p: FarePolicy): Fare {
  const base = r2(Math.max(p.min, km * p.rate));
  const total = r2(base * (1 - p.discount));
  return { km, base, discount: r2(base - total), total, version: p.version };
}

/** Whole taka without decimals, otherwise always two. */
export const money = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
