import { readFileSync, writeFileSync } from 'node:fs';
const d = JSON.parse(readFileSync('src/design/screens.json')); const live = new Set([...['student', 'driver', 'admin'].flatMap(f => [...readFileSync(`src/screens/${f}.ts`, 'utf8').matchAll(/(?:^|\s)([SDAX]\d\d):/g)].map(m => m[1])), ...[...readFileSync('App.tsx', 'utf8').matchAll(/(C\d\d)(?::| = )/g)].map(m => m[1]), 'S49', 'D20', 'A38']);
writeFileSync('../../docs/SCREENS.csv', '\ufeffid,title,state\n' + Object.entries(d).map(([k, v]) => `${k},"${v.title}",${live.has(k) ? 'works in demo' : 'design only'}`).join('\n') + '\n');
console.log(Object.keys(d).filter(k => live.has(k)).length, 'live');
