/** The browser cannot run the location service or background alarms, so it says so instead of pretending. */
export interface Tracking { running: boolean; queued: number; sent: number; lat: number; lon: number; accuracy: number; at: number; sentAt: number; error: string }
export const phone = {
  canTrack: false,
  askLocation: async () => false,
  askLocalNetwork: async (_b: string) => true,
  track: async (_u: string, _k: string, _t: string, _b: string) => 'failed',
  stopTracking: () => {},
  tracking: async (): Promise<Tracking | null> => null,
  save: async (_t: string) => {},
  load: async () => '',
  schedule: async (_i: string, _a: number, _s: number, _t: string, _b: string) => false,
  clearAlarms: () => {},
};
