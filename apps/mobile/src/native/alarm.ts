import { PermissionsAndroid, Platform } from 'react-native';
import Native from './NativeSmartAlarm';

export interface AlarmStatus { notifications: boolean; exact: boolean; battery: boolean; volume: boolean; lastDelivered: string }
export const realAlarms = Native != null;
export const alarm = {
  status: async (): Promise<AlarmStatus | null> => (Native ? Native.getStatus() : null),
  askNotifications: async () => {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS!);
  },
  test: async (seconds: number, title: string, body: string) => (Native ? Native.schedule('test', Date.now() + seconds * 1000, 4, title, body) : false),
  ring: (stage: number) => Native?.ring(stage),
  stop: () => Native?.stopRing(),
  openSettings: (kind: 'notifications' | 'exact' | 'battery') => Native?.openSettings(kind),
};
