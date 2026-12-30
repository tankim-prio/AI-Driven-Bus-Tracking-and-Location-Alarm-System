import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { GOOGLE_MAPS } from '../config';
import { STOPS, type BusView } from '../demo/engine';

export const realMap = GOOGLE_MAPS;
/** Rough positions for development. They must be surveyed before anyone relies on them. */
const LL = [[23.698, 90.508], [23.705, 90.521], [23.689, 90.548], [23.789, 90.568]].map(([latitude, longitude]) => ({ latitude: latitude!, longitude: longitude! }));
const at = (km: number) => {
  for (let i = 1; i < STOPS.length; i++) if (km <= STOPS[i]!.km) {
    const f = Math.max(0, (km - STOPS[i - 1]!.km) / (STOPS[i]!.km - STOPS[i - 1]!.km)), a = LL[i - 1]!, b = LL[i]!;
    return { latitude: a.latitude + f * (b.latitude - a.latitude), longitude: a.longitude + f * (b.longitude - a.longitude) };
  }
  return LL[LL.length - 1]!;
};
/** Google map drawn inside the app. The traffic layer is display only; its data is never read or stored. */
export function RealMap({ h, buses, me, lang, trafficLabel, text }: { h: number; buses: BusView[]; me?: number; lang: 'bn' | 'en'; trafficLabel: string; text: (s: string, on: boolean) => React.ReactNode }) {
  const [traffic, setTraffic] = useState(true);
  return (
    <View style={{ height: h }}>
      <MapView provider={PROVIDER_GOOGLE} style={{ flex: 1 }} showsTraffic={traffic} toolbarEnabled={false} initialRegion={{ latitude: 23.742, longitude: 90.538, latitudeDelta: 0.14, longitudeDelta: 0.1 }}>
        <Polyline coordinates={LL} strokeColor="#194FC0" strokeWidth={5} />
        {STOPS.map((s, i) => <Marker key={s.en} coordinate={LL[i]!} title={s[lang]} pinColor={me === i ? 'green' : 'azure'} />)}
        {buses.map(b => <Marker key={b.t.id} coordinate={at(b.km)} title={`${b.t.bus} • DEMO`} pinColor={b.quality === 'LIVE' ? 'orange' : 'violet'} zIndex={5} />)}
      </MapView>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: traffic }} onPress={() => setTraffic(v => !v)} style={{ position: 'absolute', right: 10, top: 10, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: traffic ? '#194FC0' : '#FFF' }}>{text(trafficLabel, traffic)}</Pressable>
    </View>
  );
}
