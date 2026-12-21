import numpy as np,json,glob,math
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import ExtraTreesClassifier
a=json.load(open('Edge15/strikes.json'))
h={t:k for t,k,*_ in a}
bars={x['market_ticker']:x['candlesticks'] for f in glob.glob('research/c*.json') for x in json.load(open(f))['markets']}
ticks={x['start']:x['ticker'] for x in json.load(open('Edge15/sample.json'))}
out={}
for minute in (0,1,5,10,13):
 rows=[]
 for t,k,y,end in a:
  try:
   if not minute:
    r=np.diff(np.log([h[t-i*900] for i in range(16,-1,-1)]))*1000
    v=max(.25,np.std(r))
    x=[np.clip(r[-i:].sum()/v/i**.5,-3,3) for i in (1,2,4,8,16)]+[np.std(r[-4:])/v,np.sign(r).mean()]
    p=.5
   else:
    b={c['end_period_ts']:c for c in bars[ticks[t]]}
    def quote(i):
     c=b[t+i*60];l,u=[float(c[z]['close_dollars']) for z in ['yes_bid','yes_ask']]
     if not 0<l<=u<1 or u-l>.1000001:raise ValueError
     return (l+u)/2,u-l
    p,w=quote(minute);p1=quote(1)[0];prev=quote(max(minute-1,1))[0]
    x=[math.log(p/(1-p)),(p-p1)*3,(p-prev)*4,w*20]
   rows.append((t,end,x,y,p))
  except (ValueError,KeyError,TypeError):pass
 X=np.array([z[2] for z in rows]);Y=np.array([z[3] for z in rows]);P=np.array([z[4] for z in rows])
 T=np.array([z[0] for z in rows]);E=np.array([z[1] for z in rows])
 train=E<a[350][0];val=(T>=a[350][0])&(E<a[500][0]);test=T>=a[500][0]
 pred=[P]
 for model in [LogisticRegression(C=.1),ExtraTreesClassifier(n_estimators=150,min_samples_leaf=25,random_state=1)]:
  model.fit(X[train],Y[train]);pred.append(model.predict_proba(X)[:,1])
 loss=lambda p,i:np.mean((p[i]-Y[i])**2)
 best=min(range(3),key=lambda j:loss(pred[j],val))
 def stats(p,i):
  return [int(i.sum()),int(((p[i]>=.5)==Y[i]).sum()),round(float(loss(p,i)),5)]
 calls=test&(np.abs(P-.5)>=.2999999)
 out[minute]=dict(validation=[round(float(loss(p,val)),5) for p in pred],selected=best,selected_test=stats(pred[best],test),baseline=stats(P,test),strong=stats(P,calls) if minute else None)
print(json.dumps(out));json.dump(out,open('report.json','w'))
