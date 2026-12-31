import { PermissionsAndroid, Platform } from 'react-native';
import Native from './NativeSmartAlarm';

export interface Tracking { running: boolean; queued: number; sent: number; lat: number; lon: number; accuracy: number; at: number; sentAt: number; error: string }
export const phone = {
  canTrack: Native != null,
  askLocation: async () => {
    if (Platform.OS !== 'android') return false;
    const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION!, coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION!;
    return (await PermissionsAndroid.requestMultiple([fine, coarse]))[fine] === 'granted';
  },
  /** Android 17 asks before an app may reach a server on the same Wi-Fi. */
  askLocalNetwork: async (base: string) => {
    if (Platform.OS !== 'android' || Number(Platform.Version) < 37 || base.startsWith('https:') || base.includes('//localhost')) return true;
    return (await PermissionsAndroid.request('android.permission.ACCESS_LOCAL_NETWORK' as never)) === 'granted';
  },
  track: async (url: string, token: string, title: string, body: string) => (Native ? Native.startTracking(url, token, title, body) : 'failed'),
  stopTracking: () => Native?.stopTracking(),
  tracking: async (): Promise<Tracking | null> => (Native ? Native.trackingStatus() : null),
  save: async (text: string) => { await Native?.saveSession(text); },
  load: async () => (Native ? Native.loadSession() : ''),
  schedule: async (id: string, at: number, stage: number, title: string, body: string) => (Native ? Native.schedule(id, at, stage, title, body) : false),
  clearAlarms: () => Native?.cancelAll(),
};
