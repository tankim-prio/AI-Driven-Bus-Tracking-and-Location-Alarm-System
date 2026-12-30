/** OpenFreeMap: free vector tiles from OpenStreetMap data, no key and no card. It comes without a guarantee, so the app also works without it. */
const URL_ = 'https://tiles.openfreemap.org/styles/liberty';
type Layer = { id: string; layout?: Record<string, unknown> };
export type Style = { version: 8; layers: Layer[] };
let ready: Style | null = null;
export async function loadStyle(): Promise<Style> {
  if (ready) return ready;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(URL_, { signal: stop.signal });
    if (!r.ok) throw new Error(`map style ${r.status}`);
    const s = (await r.json()) as Style;
    // The renderer cannot join Bengali letters correctly, so place names on the base map use Latin script. Stop names are drawn by the app.
    for (const l of s.layers) {
      const f = l.layout?.['text-field'];
      if (f && !JSON.stringify(f).includes('ref')) l.layout!['text-field'] = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ''];
    }
    return (ready = s);
  } finally { clearTimeout(t); }
}
