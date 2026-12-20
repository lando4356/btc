"""BTC15: read-only next-candle forecasting, with time-ordered validation."""
import argparse, json, math, os, sqlite3, time, threading, urllib.request, urllib.parse
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from datetime import datetime, timezone
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import accuracy_score, brier_score_loss, log_loss
from threadpoolctl import threadpool_limits
from futures import snapshot
STEP=900
ROOT=Path(__file__).resolve().parent

def clean(df, now=None):
    df=df.copy()
    for c in ['timestamp','open','high','low','close','volume']:
        df[c]=pd.to_numeric(df[c],errors='coerce')
    df=df.dropna(subset=['timestamp','open','high','low','close']).sort_values('timestamp').drop_duplicates('timestamp',keep='last')
    df=df[(df.timestamp%STEP==0)&(df.timestamp+STEP<=(now if now is not None else time.time()))]
    df=df[(df.low>0)&(df.high>=df[['open','close','low']].max(axis=1))&(df.low<=df[['open','close']].min(axis=1))]
    df['timestamp']=df.timestamp.astype('int64')
    return df.reset_index(drop=True)

def features(df):
    d=df.copy(); c=d.close; r=np.log(c).diff(); v=np.log1p(d.volume.where(d.volume>=0)); x=pd.DataFrame(index=d.index)
    for n in (1,2,4,8,16,32,96):
        x[f'ret{n}']=np.log(c/c.shift(n))
    for n in (4,16,48,96):
        x[f'vol{n}']=r.rolling(n).std()
        x[f'trend{n}']=np.log(c/c.rolling(n).mean())
        x[f'volume{n}']=(v-v.rolling(n).mean())/(v.rolling(n).std()+1e-8)
    x['range']=np.log(d.high/d.low)
    x['body']=np.log(c/d.open)
    x['position']=(c-d.low)/(d.high-d.low+1e-8)-.5
    x['upperwick']=(d.high-d[['open','close']].max(axis=1))/c
    x['lowerwick']=(d[['open','close']].min(axis=1)-d.low)/c
    x['rsi']=(r.clip(lower=0).rolling(14).mean()/(r.abs().rolling(14).mean()+1e-10))-.5
    x['volratio']=x.vol4/(x.vol48+1e-8)
    x['hour_sin']=np.sin(2*np.pi*(d.timestamp%86400)/86400)
    x['hour_cos']=np.cos(2*np.pi*(d.timestamp%86400)/86400)
    x['weekend']=(pd.to_datetime(d.timestamp,unit='s',utc=True).dt.weekday>=5).astype(float)
    # Require 97 consecutive bars for the longest lag; never bridge gaps.
    valid=(d.timestamp-d.timestamp.shift(96)==96*STEP)
    x=x.replace([np.inf,-np.inf],np.nan)
    # Volume can be unavailable from some providers; use a fixed neutral value.
    x[[c for c in x if c.startswith('volume')]]=x[[c for c in x if c.startswith('volume')]].fillna(0)
    valid &= x.notna().all(axis=1)
    next_ok=d.timestamp.shift(-1)-d.timestamp==STEP
    y=np.log(d.close.shift(-1)/c).where(next_ok)
    return x.loc[valid], y.loc[valid], d.loc[valid]

class Model:
    def __init__(self): pass
    def fit(self,x,y,cal_x,cal_y):
        z=(y>0).astype(int); cz=(cal_y>0).astype(int)
        if z.nunique()<2 or cz.nunique()<2: raise ValueError('Both directions required for training and calibration')
        self.a=make_pipeline(StandardScaler(),LogisticRegression(C=.15,max_iter=500)).fit(x,z)
        self.b=HistGradientBoostingClassifier(max_iter=100,max_leaf_nodes=15,min_samples_leaf=45,l2_regularization=8,random_state=1).fit(x,z)
        self.reg=HistGradientBoostingRegressor(loss='absolute_error',max_iter=85,max_leaf_nodes=12,min_samples_leaf=55,l2_regularization=8,random_state=1).fit(x,y)
        self.cal=LogisticRegression(C=1,max_iter=500).fit(self.raw(cal_x),cz)
        self.q=float(np.quantile(np.abs(cal_y-self.reg.predict(cal_x)),.90,method='higher'))
        return self
    def raw(self,x):
        p=np.clip(np.column_stack([self.a.predict_proba(x)[:,1],self.b.predict_proba(x)[:,1]]),.001,.999)
        return np.log(p/(1-p))
    def predict(self,x):
        return self.cal.predict_proba(self.raw(x))[:,1],self.reg.predict(x)

def split_model(x,y,end):
    # Purge one row between groups so no label spans a split boundary.
    cut=int(end*.82)
    return Model().fit(x.iloc[:cut-1],y.iloc[:cut-1],x.iloc[cut:end-1],y.iloc[cut:end-1])

def backtest(df,threshold=.60):
    x,y,d=features(df); keep=y.notna(); x,y,d=x[keep],y[keep],d[keep]
    n=len(x)
    if n<1500: raise ValueError('Need at least 1,500 labeled, contiguous feature rows')
    ps=[]; ys=[]; rs=[]; preds=[]; covered=[]; base=[]; folds=[]
    for a,b in zip([.55,.70,.85],[.70,.85,1.0]):
        s,e=int(n*a),int(n*b)
        m=split_model(x,y,s); p,r=m.predict(x.iloc[s:e]); actual=y.iloc[s:e].to_numpy()
        truth=(actual>0).astype(int)
        ps.extend(p);ys.extend(truth);rs.extend(actual);preds.extend(r);covered.extend(abs(actual-r)<=m.q)
        baseline=int((y.iloc[:s-1]>0).mean()>=.5); base.extend([baseline]*len(p))
        folds.append({'start':iso(int(d.timestamp.iloc[s])+STEP),'end':iso(int(d.timestamp.iloc[e-1])+2*STEP),'n':len(p),'accuracy':float(accuracy_score(truth,p>=.5))})
    p=np.array(ps); y=np.array(ys); r=np.array(rs); pred=np.array(preds)
    select=np.maximum(p,1-p)>=threshold; correct=(p>=.5)==y
    return {'source':'input candles','observations':n,'out_of_sample':len(p),'accuracy':float(correct.mean()),'majority_baseline':float(np.mean(np.array(base)==y)),'brier':float(brier_score_loss(y,p)),'coinflip_brier':.25,'log_loss':float(log_loss(y,p,labels=[0,1])),'coverage':float(select.mean()),'selected_accuracy':float(correct[select].mean()) if select.any() else None,'selected_count':int(select.sum()),'confidence_threshold':threshold,'return_mae_bps':float(abs(r-pred).mean()*10000),'flat_price_mae_bps':float(abs(r).mean()*10000),'nominal_90_interval_coverage':float(np.mean(covered)),'folds':folds}

def iso(ts): return datetime.fromtimestamp(ts,timezone.utc).isoformat()
def request_candles(start,end):
    params=urllib.parse.urlencode({'start':iso(start),'end':iso(end),'granularity':STEP})
    req=urllib.request.Request('https://api.exchange.coinbase.com/products/BTC-USD/candles?'+params,headers={'User-Agent':'BTC15-research/1.0','Accept':'application/json'})
    with urllib.request.urlopen(req,timeout=20) as resp: rows=json.load(resp)
    if not isinstance(rows,list): raise RuntimeError('Unexpected market response')
    return pd.DataFrame(rows,columns=['timestamp','low','high','open','close','volume'])

def refresh(cache,days):
    now=int(time.time()); end=now//STEP*STEP
    old=clean(pd.read_csv(cache)) if cache.exists() else pd.DataFrame()
    start=end-days*86400 if old.empty else max(end-days*86400,int(old.timestamp.max())-STEP*2)
    rows=[old]
    while start<end:
        stop=min(start+STEP*280,end)
        rows.append(request_candles(start,stop))
        start=stop
        time.sleep(.12)
    d=clean(pd.concat(rows,ignore_index=True),now)
    d=d[d.timestamp>=end-days*86400]
    if d.empty: raise RuntimeError('No candles returned')
    tmp=cache.with_suffix('.tmp'); d.to_csv(tmp,index=False); os.replace(tmp,cache)
    return d

def connect(path):
    conn=sqlite3.connect(path)
    conn.execute('CREATE TABLE IF NOT EXISTS forecasts (origin INTEGER PRIMARY KEY,target INTEGER,created INTEGER,reference REAL,p_up REAL,estimate REAL,lo REAL,hi REAL,signal TEXT,actual REAL)')
    conn.execute('CREATE TABLE IF NOT EXISTS futures_snapshots (observed INTEGER PRIMARY KEY,payload TEXT NOT NULL)')
    return conn

def cycle(data,db,model_state,threshold,now=None):
    now=int(time.time()) if now is None else now
    d=clean(data,now); x,y,rows=features(d)
    if x.empty: raise RuntimeError('Missing sufficient uninterrupted candles')
    origin=int(rows.timestamp.iloc[-1])+STEP
    if origin!=now//STEP*STEP: raise RuntimeError('Waiting for fresh completed candle')
    with connect(db) as conn:
        for ts,close in zip(d.timestamp,d.close):
            conn.execute('UPDATE forecasts SET actual=? WHERE target=? AND actual IS NULL',(float(close),int(ts)+STEP))
        prior=conn.execute('SELECT 1 FROM forecasts WHERE origin=?',(origin,)).fetchone()
        if prior: return
    if now-origin>120: raise RuntimeError('Waiting for next candle; no late forecast issued')
    keep=y.notna(); tx,ty=x[keep],y[keep]
    if len(tx)<1500: raise RuntimeError('Not enough historical observations')
    if model_state.get('model') is None or now-model_state.get('trained',0)>86400:
        model_state['report']=backtest(d,threshold)
        model_state['model']=split_model(tx,ty,len(tx))
        model_state['trained']=now
    m=model_state['model']; p,r=m.predict(x.iloc[[-1]]); p,r=float(p[0]),float(r[0])
    ref=float(rows.close.iloc[-1]); report=model_state['report']
    # Do not silently substitute a different model: keep report-aligned estimates.
    # Confidence threshold alone is not evidence of an edge.
    passed=report['selected_count']>=100 and report['brier']<.25 and report['selected_accuracy'] is not None and report['selected_accuracy']>.5 and report['accuracy']>report['majority_baseline']
    signal=('UP' if p>=threshold else 'DOWN' if p<=1-threshold else 'NO SIGNAL') if passed else 'NO SIGNAL'
    # For real runs, reject predictions that were computed too late.
    if time.time()-origin>120: raise RuntimeError('Forecast computation finished too late; no prediction stored')
    with connect(db) as conn:
        conn.execute('INSERT OR IGNORE INTO forecasts VALUES (?,?,?,?,?,?,?,?,?,NULL)',(origin,origin+STEP,int(time.time()),ref,p,ref*math.exp(r),ref*math.exp(r-m.q),ref*math.exp(r+m.q),signal))

def dashboard(db,state,port):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path=='/api':
                with connect(db) as c:
                    c.row_factory=sqlite3.Row
                    rows=[dict(r) for r in c.execute('SELECT * FROM forecasts ORDER BY origin DESC LIMIT 100')]
                    score=c.execute('SELECT COUNT(*), SUM(CASE WHEN (p_up>=.5)=(actual>reference) THEN 1 ELSE 0 END) FROM forecasts WHERE actual IS NOT NULL').fetchone()
                payload=json.dumps({'status':state.get('status','Starting'),'report':state.get('report'),'rows':rows,'settled':score[0],'correct':score[1] or 0,'futures':state.get('futures'),'futures_status':state.get('futures_status','Connecting')}).encode()
                self.send_response(200);self.send_header('Content-Type','application/json')
            elif self.path=='/':
                payload=(ROOT/'dashboard.html').read_bytes();self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8')
            else:
                self.send_error(404);return
            self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(payload)
        def log_message(self,*args): pass
    ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()

def futures_worker(db,state):
    while True:
        try:
            snap=snapshot()
            with connect(db) as c:
                c.execute('INSERT OR IGNORE INTO futures_snapshots VALUES (?,?)',(snap['observed_at'],json.dumps(snap)))
            state['futures']=snap;state['futures_status']='Live'
        except Exception as e:
            state['futures']=None;state['futures_status']='Unavailable: '+str(e)
        time.sleep(45)

def main():
    parser=argparse.ArgumentParser(); sub=parser.add_subparsers(dest='mode',required=True)
    b=sub.add_parser('backtest');b.add_argument('--csv',required=True);b.add_argument('--out')
    l=sub.add_parser('live');l.add_argument('--days',type=int,default=120);l.add_argument('--port',type=int,default=8080);l.add_argument('--data-dir',default='runtime')
    args=parser.parse_args()
    with threadpool_limits(limits=2):
        if args.mode=='backtest':
            result=backtest(clean(pd.read_csv(args.csv)));s=json.dumps(result,indent=2)
            print(s)
            if args.out: Path(args.out).write_text(s+'\n')
        else:
            if not 30<=args.days<=365: parser.error('--days must be 30–365')
            directory=Path(args.data_dir);directory.mkdir(parents=True,exist_ok=True)
            db=directory/'predictions.sqlite';connect(db).close();state={}
            threading.Thread(target=dashboard,args=(db,state,args.port),daemon=True).start()
            threading.Thread(target=futures_worker,args=(db,state),daemon=True).start()
            print(f'Dashboard: http://127.0.0.1:{args.port}',flush=True)
            while True:
                try:
                    data=refresh(directory/'coinbase.csv',args.days)
                    # Settle old forecasts even if the latest forecast window has passed.
                    with connect(db) as conn:
                        for ts,close in zip(data.timestamp,data.close):
                            conn.execute('UPDATE forecasts SET actual=? WHERE target=? AND actual IS NULL',(float(close),int(ts)+STEP))
                    cycle(data,db,state,.60);state['status']='Live · Coinbase BTC-USD · read-only'
                except Exception as e:
                    state['status']=str(e);print(state['status'],flush=True)
                time.sleep(20 if int(time.time())%STEP<150 else 60)
if __name__=='__main__':main()
