/** Road-line helpers shared by the demo and the live client. Points are [longitude, latitude]. */
export type P = [number, number];
export type LinePoint = [number, number, number]; // longitude, latitude, route km

export const metres = (a: readonly number[], b: readonly number[]) => {
  const k = Math.cos(((a[1]! + b[1]!) / 2) * (Math.PI / 180));
  return Math.hypot((a[0]! - b[0]!) * k, a[1]! - b[1]!) * 111195;
};
/** Joins road segments, stretching each one so that its ends fall on the approved route distances. */
export function makeLine(segments: number[][][], kms: readonly number[]): LinePoint[] {
  const out: LinePoint[] = [];
  segments.forEach((seg, i) => {
    let d = 0; const c = seg.map((p, j) => (d += j ? metres(seg[j - 1]!, p) : 0));
    seg.forEach((p, j) => { if (j || !i) out.push([p[0]!, p[1]!, kms[i]! + ((kms[i + 1]! - kms[i]!) * c[j]!) / d]); });
  });
  return out;
}
export function pointAt(line: LinePoint[], km: number): P {
  const first = line[0]!, last = line[line.length - 1]!;
  if (km <= first[2]) return [first[0], first[1]];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!;
    if (km <= b[2]) { const f = b[2] > a[2] ? (km - a[2]) / (b[2] - a[2]) : 0; return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]; }
  }
  return [last[0], last[1]];
}
export const slice = (line: LinePoint[], from: number, to: number): P[] =>
  [pointAt(line, from), ...line.filter(p => p[2] > from && p[2] < to).map((p): P => [p[0], p[1]]), pointAt(line, to)];

export type Level = 'free' | 'moderate' | 'heavy' | 'unknown';
export const LEVEL_COLOR: Record<Level, string> = { free: '#1E9E5A', moderate: '#F29900', heavy: '#D93025', unknown: '#2E6BE6' };
export interface MapStop { id: string; name: string; at: P; me?: boolean; up?: boolean }
export interface MapBus { id: string; label: string; at: P; color: string; focus?: boolean }
export interface MapData { stops: MapStop[]; buses: MapBus[]; roads: { level: Level; at: P[] }[]; lead?: P[]; me?: P; tag: string; demo: boolean; follow?: boolean }
export const boundsOf = (m: MapData): [number, number, number, number] => {
  const all = [...m.roads.flatMap(r => r.at), ...m.buses.map(b => b.at)], x = all.map(p => p[0]), y = all.map(p => p[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
