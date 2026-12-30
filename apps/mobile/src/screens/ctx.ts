import type { BusView, DemoState, Role } from '../demo/engine';
import type { MapData } from '../core/geo';
import type { Lang, Spec } from '../ui/kit';
import type { AlarmStatus } from '../native/alarm';
export interface Ui { lang: Lang; dark: boolean; large: boolean }
export interface Ctx {
  s: DemoState; lang: Lang; t: (bn: string, en: string) => string; n: (x: string | number) => string;
  go: (id: string) => void; back: () => void; reset: (id: string) => void;
  f: (key: string, def?: string) => string; setF: (key: string, v: string) => void;
  ui: Ui; setUi: (p: Partial<Ui>) => void; role: Role | null; signOut: () => void; map: (m: { buses: BusView[]; me?: number; focus?: string; follow?: boolean }) => MapData;
  status: AlarmStatus | null; refresh: () => void; say: (m: string) => void;
}
export type Screen = (c: Ctx) => Spec;
