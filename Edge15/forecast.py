"""Kalshi KXBTC15M fixed-checkpoint research. No orders or credentials."""
import math,json,datetime as dt,urllib.parse,urllib.request,time,asyncio,sqlite3
from pathlib import Path
import numpy as np
BASE='https://api.elections.kalshi.com/trade-api/v2'
HERE=Path(__file__).resolve().parent
POINTS=(1,5,10)
def ts(x):return int(dt.datetime.fromisoformat(x.replace('Z','+00:00')).timestamp())
def api(path,**q):
    url=BASE+path+'?'+urllib.parse.urlencode(q)
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Edge15/1.0','Cache-Control':'no-cache'}),timeout=7) as response:
        return json.load(response)
def quote(c):
    b,a=[float(c[k]['close_dollars']) for k in ('yes_bid','yes_ask')]
    if not 0<b<=a<1 or a-b>.10:raise ValueError('Missing or wide quote')
    return (a+b)/2,a-b
def features(candles,start,minute):
    bars={int(c['end_period_ts']):c for c in candles if start<int(c['end_period_ts'])<=start+minute*60}
    last=bars[start+minute*60]
    p,spread=quote(last)
    first=quote(bars[start+60])[0]
    previous=quote(bars[start+max(1,minute-1)*60])[0]
    z=math.log(p/(1-p))
    return [p,1.,z,(p-first)*3,(p-previous)*4,spread*20]
def fit(rows):
    # Regularized logistic correction to midpoint log odds. One model per time horizon.
    x=np.array([r['x'][1:] for r in rows]);y=np.array([r['y'] for r in rows])
    base=np.array([r['x'][2] for r in rows]);beta=np.zeros(x.shape[1])
    for _ in range(12):
        p=1/(1+np.exp(-np.clip(base+x@beta,-20,20)))
        beta-=np.linalg.solve((x.T*(p*(1-p)))@x+40*np.eye(len(beta)),x.T@(p-y)+40*beta)
    return beta.tolist()
def predict(x,beta):return 1/(1+math.exp(-max(-20,min(20,x[2]+sum(a*b for a,b in zip(x[1:],beta))))))
def metrics(rows,values):
    n=len(rows)
    if not n:return {'n':0}
    return dict(n=n,accuracy=sum((p>=.5)==bool(r['y']) for p,r in zip(values,rows))/n,
        brier=sum((p-r['y'])**2 for p,r in zip(values,rows))/n)
def train(rows):
    ordered=sorted({r['start'] for r in rows})
    boundary=ordered[len(ordered)//2];valid=ordered[int(len(ordered)*.35)]
    models={};report={}
    for minute in POINTS:
        series=[r for r in rows if r['minute']==minute]
        trainset=[r for r in series if r['settled']<valid]
        validation=[r for r in series if valid<=r['start']<boundary and r['settled']<boundary]
        test=[r for r in series if r['start']>=boundary]
        candidate=fit(trainset)
        enabled=metrics(validation,[predict(r['x'],candidate) for r in validation])['brier']<metrics(validation,[r['x'][0] for r in validation])['brier']
        beta=fit([r for r in series if r['settled']<boundary]) if enabled else [0.]*5
        models[str(minute)]=beta
        values=[predict(r['x'],beta) if enabled else r['x'][0] for r in test]
        chosen=[(r,p) for r,p in zip(test,values) if abs(p-.5)>=.15]
        report[minute]={'correction_enabled':enabled,'all':metrics(test,values),'market':metrics(test,[r['x'][0] for r in test]),
                        'calls':metrics([r for r,p in chosen],[p for r,p in chosen]),'market_on_calls':metrics([r for r,p in chosen],[r['x'][0] for r,p in chosen])}
    return models,dict(first=ordered[0],test_start=boundary,last=ordered[-1],rounds=len(ordered),scores=report)
if __name__=='__main__':
    rows=json.loads((HERE/'sample.json').read_text())
    models,report=train(rows)
    print(json.dumps(report,indent=2))
    (HERE/'models.json').write_text(json.dumps(models))
    (HERE/'results.json').write_text(json.dumps(report,indent=2))
