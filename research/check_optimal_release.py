"""Re-computes the cost model of Wang et al. (SSRN 5139665) from its equations and stated values, then tests it with a late GPS position.\nThe best shown time (17 min) agrees with the paper. The saving does not: about 4.6% here against 9.1% reported; cause not found."""
import numpy as np
z=110134/(12*30*8*60)
def ec(t,tp=20,mape=.10,tf=6,h=10,b=2.5,th=1.5,d=7,bias=0,actual_mape=None,N=400000,seed=0):
    r=np.random.default_rng(seed); lam=mape*np.sqrt(np.pi/2)
    s=lam*tp if actual_mape is None else actual_mape*np.sqrt(np.pi/2)*tp
    tr=tp+bias+s*np.clip(r.standard_normal(N),-3,3); ts=r.uniform(0,max(t-tf,0),N)
    ok=ts+tf<=tr
    c=np.where(ok,b*(tr-ts)+th*ts,b*tf+th*ts+d*(tr+h-ts-tf))*z
    return c.mean(),1-ok.mean()
def best(**k):
    R=range(10,28); v={t:ec(t,**k) for t in R}; t=min(v,key=lambda x:v[x][0]); return t,v
t,v=best(); print('base best',t,{x:(round(v[x][0],2),round(v[x][1],3)) for x in (12,16,17,18,20)})
print('saving vs mean',round(v[20][0]-v[t][0],2),round((v[20][0]-v[t][0])/v[20][0]*100,1),'% vs lower',round(v[12][0]-v[t][0],2))
for m in(.05,.15): t,v=best(mape=m); print('mape',m,t,round(v[20][0]-v[t][0],2))
for d in(4,12,44): t,v=best(d=d); print('delta',d,t,round(v[20][0]-v[t][0],2))
print('--- their rule (show 17) when reality differs from the model')
for lab,k in(('as assumed',{}),('error twice as large',dict(actual_mape=.2)),('stale GPS: bus 4 min earlier than shown',dict(bias=-4)),('both',dict(actual_mape=.2,bias=-4))):
    c,m=ec(17,**k); t,v=best(**k); print(lab,'miss',round(m*100,1),'% cost',round(c,1),'| best would be',t,'miss',round(v[t][1]*100,1),'% cost',round(v[t][0],1))
