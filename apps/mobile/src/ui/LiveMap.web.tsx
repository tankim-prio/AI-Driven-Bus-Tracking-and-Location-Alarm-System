import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { View } from 'react-native';
import maplibre from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { boundsOf, LEVEL_COLOR, type P } from '../core/geo';
import type { LiveMapProps } from './LiveMap';
import { loadStyle } from './style';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PAD = { top: 56, bottom: 78, left: 48, right: 60 };
const doc = () => (globalThis as any).document;
const line = (at: P[], color = '') => ({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: at } });

/** The same map in the browser demo. */
export function LiveMap({ data, traffic, focusKey, mode, fail, stopView, busView, meView }: LiveMapProps) {
  const box = useRef<any>(null), map = useRef<any>(null);
  const pins = useRef(new Map<string, { el: any; pin: any }>());
  const [ready, setReady] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => {
    let off = false;
    loadStyle().then(style => {
      if (off) return;
      const m: any = new maplibre.Map({ container: box.current, style: style as any, bounds: boundsOf(data), fitBoundsOptions: { padding: PAD }, attributionControl: { compact: true } });
      map.current = m;
      m.on('load', () => {
        if (data.lead) { m.addSource('lead', { type: 'geojson', data: line(data.lead) }); m.addLayer({ id: 'lead', type: 'line', source: 'lead', paint: { 'line-color': '#6B7C93', 'line-width': 4, 'line-dasharray': [1, 1.5] } }); }
        m.addSource('road', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        const layout = { 'line-cap': 'round', 'line-join': 'round' };
        m.addLayer({ id: 'edge', type: 'line', source: 'road', layout, paint: { 'line-color': '#FFF', 'line-width': 10 } });
        m.addLayer({ id: 'road', type: 'line', source: 'road', layout, paint: { 'line-color': ['get', 'color'], 'line-width': 6 } });
        setReady(true);
      });
    }).catch(() => !off && fail());
    const all = pins.current;
    return () => { off = true; map.current?.remove(); map.current = null; all.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const colors = data.roads.map(r => r.level).join();
  useEffect(() => { if (ready) map.current?.getSource('road')?.setData({ type: 'FeatureCollection', features: data.roads.map(r => line(r.at, traffic ? LEVEL_COLOR[r.level] : LEVEL_COLOR.unknown)) }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready, colors, traffic]);
  const items = [...data.stops.map(s => ({ id: `s${s.id}`, at: s.at, anchor: s.up ? 'bottom' : 'top', dy: s.up ? 8 : -8, view: stopView(s.name, !!s.me, !!s.up) })), ...data.buses.map(b => ({ id: `b${b.id}`, at: b.at, anchor: 'bottom', dy: 0, view: busView(b.label, b.color, !!b.focus) })), ...(data.me ? [{ id: 'me', at: data.me, anchor: 'center', dy: 0, view: meView }] : [])];
  const where = items.map(i => i.id + i.at.join()).join();
  useEffect(() => {
    if (!ready || !map.current) return;
    let added = false;
    for (const i of items) {
      const p = pins.current.get(i.id);
      if (p) p.pin.setLngLat(i.at);
      else { const el = doc().createElement('div'); if (i.id[0] === 'b') el.style.zIndex = '2'; pins.current.set(i.id, { el, pin: new maplibre.Marker({ element: el, anchor: i.anchor as any, offset: [0, i.dy] }).setLngLat(i.at).addTo(map.current) }); added = true; }
    }
    for (const [id, p] of pins.current) if (!items.some(i => i.id === id)) { p.pin.remove(); pins.current.delete(id); added = true; }
    if (added) redraw(n => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, where]);
  const focus = data.buses.find(b => b.focus)?.at ?? data.me;
  useEffect(() => {
    if (!ready || mode === 'free') return;
    if (mode === 'whole' || !focus) map.current?.fitBounds(boundsOf(data), { padding: PAD, duration: 600 }); else map.current?.easeTo({ center: focus, zoom: 14, duration: 600 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, mode, ready, mode === 'follow' ? focus?.join() : '']);
  return <View style={{ flex: 1 }}><View ref={box} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />{items.map(i => { const p = pins.current.get(i.id); return p ? createPortal(i.view, p.el, i.id) : null; })}</View>;
}
