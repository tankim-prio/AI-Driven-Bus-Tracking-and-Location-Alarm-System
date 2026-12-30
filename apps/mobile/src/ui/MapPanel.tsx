import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GOOGLE_MAPS } from '../config';
import { boundsOf, LEVEL_COLOR, type MapData, type P } from '../core/geo';
import { GoogleMap } from './GoogleMap';
import { Icon, styles, T, useTheme, type IconName, type Lang } from './kit';
import { LiveMap } from './LiveMap';

const Stop = ({ name, me, up }: { name: string; me: boolean; up: boolean }) => (
  <View collapsable={false} style={{ alignItems: 'center', width: 130, flexDirection: up ? 'column-reverse' : 'column' }}>
    <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 4, borderColor: me ? '#0A6B4F' : '#12386E', backgroundColor: '#FFF' }} />
    <Text numberOfLines={1} style={[styles.font, { fontSize: 12.5, fontWeight: '700', color: '#132B45', backgroundColor: '#FFFFFFE6', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden', marginVertical: 2 }]}>{name}</Text>
  </View>);
const Bus = ({ label, color, big }: { label: string; color: string; big: boolean }) => (
  <View collapsable={false} style={{ alignItems: 'center' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: color, borderRadius: 11, paddingHorizontal: 9, height: big ? 34 : 28, borderWidth: 2, borderColor: '#FFF' }}>
      <Icon n="directions_bus" s={big ? 18 : 14} c="#FFF" /><Text style={[styles.font, { color: '#FFF', fontWeight: '700', fontSize: big ? 16 : 14 }]}>{label}</Text>
    </View>
    <View style={{ width: 3, height: 8, backgroundColor: color }} />
  </View>);
const Me = <View collapsable={false} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#1A73E8', borderWidth: 4, borderColor: '#FFF' }} />;

/** Used only while the road map cannot load, for example without internet. */
function Sketch({ data }: { data: MapData }) {
  const t = useTheme(); const [size, setSize] = useState({ w: 376, h: 240 });
  const [x0, y0, x1, y1] = boundsOf(data), k = Math.cos((y0 * Math.PI) / 180);
  const m = 58, foot = 34, scale = Math.min((size.w - 2 * m) / ((x1 - x0) * k), (size.h - 2 * m - foot) / (y1 - y0));
  const xy = ([x, y]: P): P => [size.w / 2 + (x - (x0 + x1) / 2) * k * scale, (size.h - foot) / 2 + 6 - (y - (y0 + y1) / 2) * scale];
  const at = (p: P, w: number, up: number, key: string, el: React.ReactElement) => { const [x, y] = xy(p); return <View key={key} style={{ position: 'absolute', left: x - w / 2, top: y - up, width: w, alignItems: 'center' }}>{el}</View>; };
  return (
    <View onLayout={e => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, backgroundColor: t.dark ? '#223A35' : '#E9EEE6', overflow: 'hidden' }}>
      {data.roads.flatMap((r, i) => r.at.slice(1).map((p, j) => { const [a, b] = xy(r.at[j]!), [c, d] = xy(p), n = Math.hypot(c - a, d - b); return <View key={`${i}-${j}`} style={{ position: 'absolute', left: (a + c) / 2 - n / 2 - 2, top: (b + d) / 2 - 3, width: n + 4, height: 6, borderRadius: 3, backgroundColor: LEVEL_COLOR[r.level], transform: [{ rotate: `${Math.atan2(d - b, c - a)}rad` }] }} />; }))}
      {data.stops.map(s => at(s.at, 130, s.up ? 30 : 8, s.id, <Stop name={s.name} me={!!s.me} up={!!s.up} />))}
      {data.buses.map(b => at(b.at, 90, b.focus ? 42 : 36, b.id, <Bus label={b.label} color={b.color} big={!!b.focus} />))}
      {!!data.me && at(data.me, 22, 11, 'me', Me)}
    </View>
  );
}

export function MapPanel({ data, h, lang }: { data: MapData; h: number; lang: Lang }) {
  const [failed, setFailed] = useState(false), [traffic, setTraffic] = useState(true), [mode, setMode] = useState<'whole' | 'follow' | 'free'>(data.follow ? 'follow' : 'whole'), [n, setN] = useState(0);
  useEffect(() => setMode(data.follow ? 'follow' : 'whole'), [data.follow]);
  const fail = useCallback(() => setFailed(true), []);
  const bn = lang === 'bn', can = data.buses.some(b => b.focus) || !!data.me;
  const p = { data, traffic, mode, focusKey: n, fail, stopView: (name: string, me: boolean, up: boolean) => <Stop name={name} me={me} up={up} />, busView: (label: string, color: string, big: boolean) => <Bus label={label} color={color} big={big} />, meView: Me };
  const btn = (icon: IconName, label: string, on: boolean, f: () => void) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={f} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#194FC0' : '#FFF', elevation: 3, borderWidth: 1, borderColor: '#C9D6E6' }}><Icon n={icon} c={on ? '#FFF' : '#24425F'} /></Pressable>;
  const used = [...new Set(data.roads.map(r => r.level))];
  const names = { free: ['ফাঁকা', 'Clear'], moderate: ['ধীর', 'Slow'], heavy: ['জ্যাম', 'Jam'], unknown: ['তথ্য নেই', 'No data'] };
  return (
    <View style={{ height: h }}>
      <View style={{ flex: 1 }} onTouchMove={() => { if (mode !== 'free') setMode('free'); }}>{failed ? <Sketch data={data} /> : GOOGLE_MAPS ? <GoogleMap {...p} /> : <LiveMap {...p} />}</View>
      <View style={{ position: 'absolute', left: 10, top: 10, gap: 6, alignItems: 'flex-start' }} pointerEvents="none">
        <Text style={[styles.font, { fontSize: 13, fontWeight: '700', color: data.demo ? '#6B3500' : '#07432F', backgroundColor: data.demo ? '#FFE3A3' : '#C9F2DF', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' }]}>{data.tag}</Text>
        {failed && <Text style={[styles.font, { fontSize: 12.5, color: '#132B45', backgroundColor: '#FFFFFFE6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' }]}>{bn ? 'রাস্তার ম্যাপ আসেনি, শুধু পথ' : 'Road map unavailable, route only'}</Text>}
      </View>
      <View style={{ position: 'absolute', right: 10, top: 10, gap: 8 }}>
        {btn('traffic', bn ? 'ট্রাফিকের রং' : 'Traffic colours', traffic, () => setTraffic(v => !v))}
        {can && !failed && btn('my_location', bn ? 'বাসের সঙ্গে চলুন' : 'Follow the bus', mode === 'follow', () => { setMode('follow'); setN(x => x + 1); })}
        {!failed && btn('route', bn ? 'পুরো পথ দেখুন' : 'Show the whole route', false, () => { setMode('whole'); setN(x => x + 1); })}
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 8, bottom: 6, gap: 4, alignItems: 'flex-start' }}>
        {traffic && !GOOGLE_MAPS && <View style={{ flexDirection: 'row', gap: 8, backgroundColor: '#FFFFFFE6', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>{used.map(l => <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 14, height: 5, borderRadius: 3, backgroundColor: LEVEL_COLOR[l] }} /><T s={12} c="#132B45">{names[l][bn ? 0 : 1]}</T></View>)}</View>}
        {!GOOGLE_MAPS && <Text style={[styles.font, { fontSize: 10.5, color: '#24425F', backgroundColor: '#FFFFFFD9', paddingHorizontal: 5, borderRadius: 5, overflow: 'hidden' }]}>© OpenStreetMap contributors{failed ? '' : ' • OpenMapTiles • OpenFreeMap'}</Text>}
      </View>
    </View>
  );
}
