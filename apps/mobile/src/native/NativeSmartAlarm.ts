import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  getStatus(): Promise<{ notifications: boolean; exact: boolean; battery: boolean; volume: boolean; lastDelivered: string }>;
  schedule(id: string, atMs: number, stage: number, title: string, body: string): Promise<boolean>;
  cancelAll(): void;
  ring(stage: number): void;
  stopRing(): void;
  openSettings(kind: string): void;
}
export default TurboModuleRegistry.get<Spec>('SmartAlarm');
