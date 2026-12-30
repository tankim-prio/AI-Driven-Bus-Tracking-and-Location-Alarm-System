import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  getStatus(): Promise<{ notifications: boolean; exact: boolean; battery: boolean; volume: boolean; lastDelivered: string }>;
  schedule(id: string, atMs: number, stage: number, title: string, body: string): Promise<boolean>;
  cancelAll(): void;
  ring(stage: number): void;
  stopRing(): void;
  openSettings(kind: string): void;
  /** Starts the foreground location service for one trip. Resolves to ok, no_permission, location_off, bad_address or failed. */
  startTracking(url: string, token: string, title: string, body: string): Promise<string>;
  stopTracking(): void;
  trackingStatus(): Promise<{ running: boolean; queued: number; sent: number; lat: number; lon: number; accuracy: number; at: number; sentAt: number; error: string }>;
  /** Encrypted with a key that stays in the Android Keystore. */
  saveSession(text: string): Promise<boolean>;
  loadSession(): Promise<string>;
}
export default TurboModuleRegistry.get<Spec>('SmartAlarm');
