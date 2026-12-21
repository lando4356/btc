from forecast import *
from opening import inputs
from multi_bot_engine import MultiBotMasterEngine
from collections import deque
import logging
FOLDER=Path.home()/'Library/Application Support/Edge15'
def direction(p):return 'LONG' if p>=.65 else 'SHORT' if p<=.35 else 'WAIT'
class Ledger:
    def __init__(self,path):
        self.db=sqlite3.connect(path)
        self.db.execute("""CREATE TABLE IF NOT EXISTS calls(ticker TEXT,minute INTEGER,stamp REAL,expires REAL,forecast REAL,benchmark REAL,prior REAL,spot REAL,outcome INTEGER,PRIMARY KEY(ticker,minute))""")
    def add(self,ticker,minute,stamp,end,p,mid,old,spot):
        with self.db:
            return self.db.execute('INSERT OR IGNORE INTO calls VALUES (?,?,?,?,?,?,?,?,NULL)',(ticker,minute,stamp,end,p,mid,old,spot)).rowcount
    def settle(self,ticker,y):
        with self.db:self.db.execute('UPDATE calls SET outcome=? WHERE ticker=? AND outcome IS NULL',(y,ticker))
    def scores(self):
        out=[]
        for m in (0,*POINTS):
            rows=self.db.execute('SELECT forecast,prior,outcome FROM calls WHERE minute=? AND outcome IS NOT NULL AND prior IS NOT NULL',(m,)).fetchall()
            out.append([m,len(rows),sum((p>=.5)==bool(y) for p,o,y in rows),sum((o>=.5)==bool(y) for p,o,y in rows)])
        return out
class Edge:
    def __init__(self,folder=FOLDER):
        folder.mkdir(exist_ok=True,parents=True)
        self.legacy=MultiBotMasterEngine(folder/'shadow.pkl')
        self.log=Ledger(folder/'scores.sqlite')
        self.beta=json.loads((HERE/'models.json').read_text())
        self.open_beta=json.loads((HERE/'opening.json').read_text())['beta']
        self.status='Connecting to Kalshi';self.market=None;self.stamp=0;self.calls=[];self.scores=self.log.scores()
        self.marks=deque(maxlen=200);self.prior=None;self.prior_time=0
    def update(self,m,now):
        if not (m.get('ticker','').startswith('KXBTC15M-') and m.get('status')=='active' and m.get('strike_type') in ('greater_or_equal','greater') and float(m.get('floor_strike') or 0)>0):raise ValueError('Awaiting an active strike')
        start=ts(m['open_time']);end=ts(m['close_time'])
        if end-start!=900 or not start<=now<end:raise ValueError('Round outside current time')
        self.market=dict(start=start,end=end,strike=float(m['floor_strike']),ticker=m['ticker'],bid=float(m['yes_bid_dollars']),ask=float(m['yes_ask_dollars']))
        self.stamp=now;self.status='Tracking'
        self.calls=self.log.db.execute('SELECT minute,forecast,stamp FROM calls WHERE ticker=? ORDER BY minute',(m['ticker'],)).fetchall()
    async def record(self):
        m=self.market;t=m['ticker'];s=m['start'];age=time.time()-s
        # Only log genuinely observed checkpoint windows, never fill missed predictions.
        minute=next((n for n in (0,*POINTS) if n*60<=age<n*60+30),None)
        if minute is None or any(row[0]==minute for row in self.calls):return
        if minute==0:
            past=await asyncio.to_thread(api,'/markets',series_ticker='KXBTC15M',status='settled',limit=30)
            h={ts(r['open_time']):float(r['floor_strike']) for r in past['markets'] if r.get('floor_strike') and ts(r['open_time'])<s}
            h[s]=m['strike'];p=predict(inputs(h,s),self.open_beta);mid=None
        else:
            data=await asyncio.to_thread(api,'/markets/candlesticks',market_tickers=t,start_ts=s,end_ts=s+minute*60,period_interval=1)
            bars=next(r['candlesticks'] for r in data['markets'] if r['market_ticker']==t)
            x=features(bars,s,minute);mid=x[0];beta=self.beta[str(minute)]
            p=predict(x,beta) if any(beta) else mid
        now=time.time()
        if not 0<=now-s-minute*60<30 or now-self.stamp>12:return
        old=self.prior if 0<=now-self.prior_time<=2 else None
        spot=self.legacy.feed.composite(now)
        if self.log.add(t,minute,now,m['end'],p,mid,old,spot):
            self.calls.append((minute,p,now))
            if direction(p)!='WAIT' and spot:self.marks.append((now,spot,direction(p)))
    async def poll(self):
        while True:
            try:
                data=await asyncio.to_thread(api,'/markets',series_ticker='KXBTC15M',status='open',limit=100)
                now=time.time()
                m=next((m for m in data['markets'] if ts(m['open_time'])<=now<ts(m['close_time'])),None)
                if not m:raise ValueError('Waiting for official round')
                self.update(m,now)
                try:await self.record()
                except Exception as e:self.status='Awaiting checkpoint data';logging.warning('Checkpoint: %s',e)
            except Exception as e:self.status='Kalshi unavailable';logging.warning('Market: %s',e)
            await asyncio.sleep(3)
    async def settle(self):
        while True:
            pending=self.log.db.execute('SELECT DISTINCT ticker FROM calls WHERE outcome IS NULL AND expires<? ORDER BY expires DESC LIMIT 50',(time.time(),)).fetchall()
            for (t,) in pending:
                try:
                    r=(await asyncio.to_thread(api,'/markets/'+urllib.parse.quote(t,safe='')))['market']
                    if r.get('ticker')==t and r.get('status') in ('settled','finalized') and r.get('result') in ('yes','no'):
                        self.log.settle(t,int(r['result']=='yes'));self.scores=self.log.scores()
                except Exception as e:logging.warning('Settlement: %s',e)
                await asyncio.sleep(.3)
            await asyncio.sleep(20)
    def decorate(self,v):
        now=v['now'];m=self.market
        self.prior=v['result']['master'] if v['result'] and all(v['status'].values()) else None
        self.prior_time=v['result']['snap']['ts'] if self.prior is not None else 0
        valid=bool(m and m['start']<=now<m['end'] and 0<=now-self.stamp<=12)
        calls=self.calls[:] if valid else []
        return dict(v,marks=tuple(self.marks),edge=dict(market=m if valid else None,calls=calls,scores=self.scores,
            status=self.status if valid else 'Waiting for fresh Kalshi data',decision=direction(calls[-1][1]) if calls else 'WAIT'))
    async def run(self,publish,stop):
        tasks=[asyncio.create_task(self.poll()),asyncio.create_task(self.settle())]
        try:await self.legacy.run(lambda v:publish(self.decorate(v)),stop)
        finally:
            for task in tasks:task.cancel()
            await asyncio.gather(*tasks,return_exceptions=True)
