import React from 'react';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { boundsOf, LEVEL_COLOR, type P } from '../core/geo';
import type { LiveMapProps } from './LiveMap';

const ll = ([longitude, latitude]: P) => ({ latitude, longitude });
/** Optional. Used only when the owner supplies a Google key, which needs a Google billing account. The traffic layer is display only. */
export function GoogleMap({ data, traffic, stopView, busView, meView }: LiveMapProps) {
  const [w, s, e, n] = boundsOf(data);
  return (
    <MapView provider={PROVIDER_GOOGLE} style={{ flex: 1 }} showsTraffic={traffic} toolbarEnabled={false} initialRegion={{ latitude: (s + n) / 2, longitude: (w + e) / 2, latitudeDelta: (n - s) * 1.3, longitudeDelta: (e - w) * 1.3 }}>
      {data.roads.map((r, i) => <Polyline key={i} coordinates={r.at.map(ll)} strokeColor={LEVEL_COLOR.unknown} strokeWidth={5} />)}
      {data.stops.map(x => <Marker key={x.id} coordinate={ll(x.at)} anchor={{ x: 0.5, y: x.up ? 1 : 0 }}>{stopView(x.name, !!x.me, !!x.up)}</Marker>)}
      {data.buses.map(b => <Marker key={b.id} coordinate={ll(b.at)} anchor={{ x: 0.5, y: 1 }} zIndex={5}>{busView(b.label, b.color, !!b.focus)}</Marker>)}
      {!!data.me && <Marker coordinate={ll(data.me)}>{meView}</Marker>}
    </MapView>
  );
}
