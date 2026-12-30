"""Joins the ordered English lines with the Bengali source. '@@' lines are alignment checks."""
import json,sys,re,unicodedata
d=json.load(open('src/design/screens.json')); live=set(open('src/design/live.txt').read().split())
num=lambda t: not any('\u0980'<=c<='\u09ff' for c in re.sub('[০-৯৳]','',t))
u=[]
for k,s in d.items():
    if k in live: continue
    for t in [s['title'],s['head'],s['desc'],s['action']['label']]+[x for r in s['rows'] for x in (r['label'],r.get('value',''))]:
        if t and not num(t) and t not in u: u.append(t)
en={}; i=0
for l in open(sys.argv[1]).read().strip().split('\n'):
    if l.startswith('@@'):
        if unicodedata.normalize('NFC',u[i])!=unicodedata.normalize('NFC',l[2:]): sys.exit(f'misaligned at {i}: have {u[i]!r}, expected {l[2:]!r}; before: {u[max(0,i-6):i]} / {list(en.values())[-6:]}')
        continue
    en[u[i]]=l; i+=1
print(i,len(u),u[i:i+3]); assert i==len(u)
json.dump(en,open('src/design/en.json','w'),ensure_ascii=False,indent=0)
