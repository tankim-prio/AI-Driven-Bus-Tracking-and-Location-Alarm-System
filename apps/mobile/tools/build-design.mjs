// Turns the design source (one screen per line) into typed data. Times such as 10:30 stay whole.
import { readFileSync, writeFileSync } from 'node:fs';
const cut = s => { const m = s.match(/^(.*?)>([CSDAX]\d\d)$/); return m ? [m[1], m[2]] : [s, undefined]; };
const time = /(?:(?<![0-9])[0-9]{1,2}:[0-9]{2}(?![0-9])|(?<![০-৯])(?<!বাস )[০-৯]{1,2}:[০-৯]{2}(?![০-৯]))/g;
const pair = s => {
  const keep = [...s.matchAll(time)].map(m => m.index + m[0].indexOf(':'));
  for (let i = 0; i < s.length; i++) if (s[i] === ':' && !keep.includes(i)) return [s.slice(0, i), s.slice(i + 1)];
  return [s];
};
const out = {};
for (const line of readFileSync(new URL('../src/design/source.txt', import.meta.url), 'utf8').split('\n')) {
  if (!line.includes('|')) continue;
  const [id, title, pattern, head, desc, rows, action] = line.trim().split('|').length === 7 ? line.trim().split('|') : (() => { const p = line.trim().split('|'); return [p[0], p[1], p[2], p[3], p[4], p.length > 6 ? p.slice(5, -1).join('|') : '', p[p.length - 1]]; })();
  const [aLabel, aTo] = cut(action);
  out[id] = { title, pattern, head, desc, rows: rows ? rows.split(';').map(r => { const [t, to] = cut(r); const [label, value] = pair(t); return { label, ...(value !== undefined ? { value } : {}), ...(to ? { to } : {}) }; }) : [], action: { label: aLabel, to: aTo } };
}
writeFileSync(new URL('../src/design/screens.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, 'screens');
