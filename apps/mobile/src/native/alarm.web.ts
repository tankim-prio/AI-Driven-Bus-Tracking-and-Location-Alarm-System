/** Browser demo: short tones and, where supported, vibration while the page is open. No background alarms. */
export interface AlarmStatus { notifications: boolean; exact: boolean; battery: boolean; volume: boolean; lastDelivered: string }
export const realAlarms = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const w = globalThis as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ctx: any = null;
let timer: ReturnType<typeof setInterval> | null = null;
const beep = (stage: number) => {
  try {
    ctx ??= new w.AudioContext();
    for (let i = 0; i < Math.min(stage, 3); i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + i * 0.28;
      o.frequency.value = 660 + stage * 60; g.gain.setValueAtTime(0.12, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.24);
      o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 0.25);
    }
    if (stage >= 3) w.navigator.vibrate?.([250, 120, 250]);
  } catch { /* sound is optional in the browser */ }
};
export const alarm = {
  status: async (): Promise<AlarmStatus | null> => null,
  askNotifications: async () => {},
  test: async (_s: number, _t: string, _b: string) => { beep(4); return false; },
  ring: (stage: number) => { alarm.stop(); beep(stage); if (stage >= 4) { let n = 0; timer = setInterval(() => (n++ < 5 ? beep(stage) : alarm.stop()), 1500); } },
  stop: () => { if (timer) clearInterval(timer); timer = null; },
  openSettings: (_k: 'notifications' | 'exact' | 'battery') => {},
};
