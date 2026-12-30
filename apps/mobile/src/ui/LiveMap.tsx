import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { boundsOf, LEVEL_COLOR, type MapData, type P } from '../core/geo';
import { loadStyle, type Style } from './style';

export interface LiveMapProps { data: MapData; traffic: boolean; focusKey: number; mode: 'whole' | 'follow' | 'free'; fail: () => void; stopView: (name: string, me: boolean, up: boolean) => React.ReactElement; busView: (label: string, color: string, big: boolean) => React.ReactElement; meView: React.ReactElement }
const line = (at: P[], color = '') => ({ type: 'Feature' as const, properties: { color }, geometry: { type: 'LineString' as const, coordinates: at } });

/** Pan and zoom road map drawn inside the app (MapLibre, OpenFreeMap, OpenStreetMap data). */
export function LiveMap({ data, traffic, focusKey, mode, fail, stopView, busView, meView }: LiveMapProps) {
  const [style, setStyle] = useState<Style | null>(null);
  const [drawn, setDrawn] = useState(false);
  const cam = useRef<CameraRef>(null);
  useEffect(() => { let on = true; loadStyle().then(s => on && setStyle(s), () => on && fail()); return () => { on = false; }; }, [fail]);
  const focus = data.buses.find(b => b.focus)?.at ?? data.me;
  const pad = { top: 60, bottom: 78, left: 48, right: 60 };
  useEffect(() => {
    if (!drawn || mode === 'free') return;
    if (mode === 'whole' || !focus) void cam.current?.fitBounds(boundsOf(data), { padding: pad, duration: 600 });
    else void cam.current?.easeTo({ center: focus, zoom: 14, duration: 900 });
    // Follows the bus until the map is dragged by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, mode, drawn, mode === 'follow' ? focus?.join() : '']);
  if (!style) return <View style={{ flex: 1 }} />;
  return (
    <Map androidView="texture" style={{ flex: 1 }} mapStyle={style as never} logo={false} compass={false} attribution attributionPosition={{ bottom: 6, right: 6 }} onDidFinishLoadingStyle={() => setDrawn(true)} onDidFailLoadingMap={fail}>
      <Camera ref={cam} initialViewState={{ bounds: boundsOf(data), padding: pad }} />
      {!!data.lead && <GeoJSONSource id="lead" data={line(data.lead)}><Layer id="lead-line" type="line" source="lead" paint={{ 'line-color': '#6B7C93', 'line-width': 4, 'line-dasharray': [1, 1.5] }} /></GeoJSONSource>}
      <GeoJSONSource id="road" data={{ type: 'FeatureCollection', features: data.roads.map(r => line(r.at, traffic ? LEVEL_COLOR[r.level] : LEVEL_COLOR.unknown)) }}>
        <Layer id="road-edge" type="line" source="road" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#FFFFFF', 'line-width': 10 }} />
        <Layer id="road-line" type="line" source="road" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': ['get', 'color'], 'line-width': 6 }} />
      </GeoJSONSource>
      {data.stops.map(s => <Marker key={s.id} id={s.id} lngLat={s.at} anchor={s.up ? 'bottom' : 'top'} offset={[0, s.up ? 8 : -8]}>{stopView(s.name, !!s.me, !!s.up)}</Marker>)}
      {data.buses.map(b => <Marker key={b.id} id={b.id} lngLat={b.at} anchor="bottom">{busView(b.label, b.color, !!b.focus)}</Marker>)}
      {!!data.me && <Marker key="me" id="me" lngLat={data.me} anchor="center">{meView}</Marker>}
    </Map>
  );
}
