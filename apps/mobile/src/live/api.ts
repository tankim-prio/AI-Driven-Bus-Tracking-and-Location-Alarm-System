/** Client for the real server. It holds no demo data and knows nothing about the demo engine. */
import type { Eta, Quality, Risk } from '../core';

export type Role = 'student' | 'driver' | 'admin';
export interface Session { mode: 'live'; base: string; access: string; refresh: string; role: Role; name: string; memberId: string }
export interface Loc { quality: Quality; lat: number | null; lon: number | null; km?: number; speed?: number | null; age_s?: number; at_stop: number | null; recorded_at: string | null }
export interface Trip { id: string; bus: string; route_id: string; departs_at: string; status: 'scheduled' | 'active' | 'paused' | 'ended' | 'cancelled'; occupancy: { capacity: number; onboard: number; free: number; waiting: number[]; temporarily_off: number }; location: Loc }
export interface RouteInfo { id: string; name: string; line: [number, number, number][]; traffic: { from: number; kmh: number | null; level: 'free' | 'moderate' | 'heavy' | 'unknown' }[]; stops: { position: number; name_bn: string; name_en: string; lat: number; lon: number; km: number; minutes: number }[] }
export interface TripEta { stop: number; scheduled: string; quality: Quality; source: 'gps' | 'schedule'; eta: Eta | null; arrived: boolean; passed?: boolean }
export interface Journey { id: string; trip_id: string; from_pos: number; to_pos: number; state: 'waiting' | 'pending' | 'confirmed' | 'temp_exit' | 'completed' | 'missed' | 'cancelled'; boarded_at: string | null; completed_at: string | null }
export interface Fare { journey_id: string; km: string; base: string; discount: string; total: string; status: 'unpaid' | 'claimed' | 'verified' | 'disputed'; policy_version: number }
export interface Option { trip: Omit<Trip, 'location'>; boards_at: string; arrives_at: string; source: 'gps' | 'schedule'; risk: Risk; suggested: boolean }
export interface Incident { id: string; kind: 'sos' | 'breakdown' | 'route'; trip_id: string | null; note: string; created_at: string; acknowledged_at: string | null; resolved_at: string | null }
export interface Complaint { id: string; category: string; text: string; reply: string | null; created_at: string; from: string }
export interface Requests { boarding: { journey_id: string; student: string }[]; cash: { journey_id: string; student: string; total: string }[] }
export interface Setup { routes: { id: string; name: string }[]; vehicles: { id: string; number: string; capacity: number }[]; drivers: { id: string; name: string; member_id: string }[] }
export interface Person { id: string; name: string; member_id: string; role: Role; status: string }

export class ApiError extends Error { constructor(public code: string, public http: number) { super(code); } }
export const eventId = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0')).join('');

async function send(url: string, method: string, body: unknown, token: string): Promise<unknown> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  let r: Response;
  try {
    r = await fetch(url, { method, signal: stop.signal, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  } catch { throw new ApiError('no_network', 0); } finally { clearTimeout(t); }
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(typeof j?.detail === 'string' ? j.detail : r.status === 422 ? 'check_input' : `server_${r.status}`, r.status);
  return j;
}

export async function signIn(base: string, email: string, password: string): Promise<Session> {
  const root = `${base}/api/v1`;
  const a = (await send(`${root}/auth/login`, 'POST', { email: email.trim(), password, device: 'AI-BTLAS Android' }, '')) as { access_token: string; refresh_token: string; role: Role };
  const me = (await send(`${root}/users/me`, 'GET', undefined, a.access_token)) as { name: string; member_id: string; role: Role };
  return { mode: 'live', base, access: a.access_token, refresh: a.refresh_token, role: me.role, name: me.name, memberId: me.member_id };
}
export const register = (base: string, b: { institution_code: string; member_id: string; name: string; email: string; password: string }) => send(`${base}/api/v1/auth/register`, 'POST', b, '');

export class Api {
  private renewing: Promise<void> | null = null;
  constructor(public session: Session, private changed: (s: Session) => void, private ended: () => void) {}
  get root() { return `${this.session.base}/api/v1`; }
  async call<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
    const used = this.session.access;
    try { return (await send(this.root + path, method, body, used)) as T; } catch (e) {
      if (!(e instanceof ApiError) || e.http !== 401) throw e;
      if (this.session.access === used) await this.renew();
      return (await send(this.root + path, method, body, this.session.access)) as T;
    }
  }
  /** Several requests can fail together; only one of them renews the sign-in. */
  private renew() {
    this.renewing ??= (async () => {
      try {
        const a = (await send(`${this.root}/auth/refresh`, 'POST', { refresh_token: this.session.refresh }, '')) as { access_token: string; refresh_token: string };
        this.session = { ...this.session, access: a.access_token, refresh: a.refresh_token };
        this.changed(this.session);
      } catch (e) { if (e instanceof ApiError && e.http === 401) this.ended(); throw e; }
    })().finally(() => { this.renewing = null; });
    return this.renewing;
  }
  get = <T,>(path: string) => this.call<T>('GET', path);
  post = <T,>(path: string, body?: unknown) => this.call<T>('POST', path, body);
}

const M: Record<string, [string, string]> = {
  no_network: ['সার্ভার পাওয়া যাচ্ছে না। নেট ও ঠিকানা দেখুন।', 'Cannot reach the server. Check the network and address.'],
  wrong_details: ['ইমেইল বা পাসওয়ার্ড ভুল।', 'Wrong email or password.'],
  account_pending: ['অ্যাডমিন এখনো অ্যাকাউন্ট অনুমোদন করেননি।', 'An admin has not approved the account yet.'],
  account_suspended: ['অ্যাকাউন্ট স্থগিত। অফিসে যোগাযোগ করুন।', 'The account is suspended. Contact the office.'],
  too_many_attempts: ['অনেকবার চেষ্টা হয়েছে। পাঁচ মিনিট পরে করুন।', 'Too many tries. Wait five minutes.'],
  not_signed_in: ['আবার লগইন করুন।', 'Please sign in again.'],
  institution_not_found: ['প্রতিষ্ঠানের কোড মেলেনি।', 'Institution code not found.'],
  already_registered: ['এই ইমেইল বা আইডি আগে থেকেই আছে।', 'This email or ID is already registered.'],
  check_input: ['তথ্যগুলো আবার দেখুন।', 'Check what you entered.'],
  code_invalid: ['কোড মেলেনি। চালকের ফোনের নতুন কোড দিন।', 'Wrong code. Use the current one on the driver’s phone.'],
  another_trip_is_active: ['আগের ট্রিপ এখনো চলছে।', 'Another trip is still running.'],
  passengers_unresolved: ['যাত্রী এখনো বাসে। আগে নামা নিশ্চিত করতে বলুন।', 'Passengers are still on board. Ask them to confirm getting off.'],
  already_travelling: ['আপনি এখন একটি বাসে আছেন।', 'You are already on a bus.'],
  trip_not_available: ['এই ট্রিপে এখন ওঠা যাবে না।', 'This trip is not available.'],
  driver_or_bus_already_booked: ['ওই সময়ে চালক বা বাস ব্যস্ত।', 'The driver or bus is busy at that time.'],
  wrong_password: ['এখনকার পাসওয়ার্ড ভুল।', 'The current password is wrong.'],
  too_early: ['এই ট্রিপের সময় এখনো অনেক দূরে।', 'It is too early to start this trip.'],
  account_deletion_requested: ['অ্যাকাউন্ট মোছার অনুরোধ জমা আছে।', 'This account is waiting to be removed.'],
  time_is_past: ['সময় পার হয়ে গেছে।', 'That time has passed.'],
};
export const message = (e: unknown, lang: 'bn' | 'en') => { const k = e instanceof ApiError ? e.code : ''; return M[k]?.[lang === 'bn' ? 0 : 1] ?? (lang === 'bn' ? `কাজটি হয়নি (${k || 'app'})।` : `That did not work (${k || 'app'}).`); };
