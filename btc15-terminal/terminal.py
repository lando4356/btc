"""Async, streaming BTC research terminal. Read-only; never submits orders."""
import argparse, asyncio, collections, json, math, time, threading, sqlite3
from pathlib import Path
import aiohttp
from aiohttp import web
from bot import refresh,cycle,connect
from futures import snapshot as positioning_snapshot
from threadpoolctl import threadpool_limits
from confluence import evaluate, fresh

ROOT=Path(__file__).resolve().parent
STEP=900
def now():return time.time()
def slot(t=None):return int(now() if t is None else t)//STEP*STEP
def num(v):
    try:
        x=float(v);return x if math.isfinite(x) else None
    except (TypeError,ValueError):return None
def arr(v):
    if isinstance(v,list):return v
    try:return json.loads(v)
    except (TypeError,ValueError):return []
def market_slug(start):return f'btc-updown-15m-{start}'
def official_strike(event,market):
    for obj in [event.get('eventMetadata'),market.get('eventMetadata'),event,market]:
        if isinstance(obj,dict):
            for k in ['priceToBeat','price_to_beat']:
                n=num(obj.get(k))
                if n is not None and n>0:return n
    return None

class State:
    def __init__(self):
        self.price={};self.hist={s:collections.deque(maxlen=1800) for s in ('coinbase','chainlink','bybit','kraken')}
        self.book={};self.flow=collections.deque();self.market={};self.status={};self.position={};self.model={};self.oracle_open={};self.pressure_cache={};self.pressure_time=0
        self.spot_trades=collections.deque();self.basis={'kraken':collections.deque(maxlen=90),'bybit':collections.deque(maxlen=90)};self.gate_cache={};self.gate_time=0;self.gate_round=None;self.gate_last='SCANNING';self.gate_events=collections.deque(maxlen=30);self.last_spot_trade_id=None
    def tick(self,source,p,t):
        p=num(p);t=num(t)
        if p is None or p<=0 or t is None or abs(t-now())>1800:return
        old=self.price.get(source)
        if old and t<old['ts']:return
        self.price[source]={'price':p,'ts':t,'received':now()}
        h=self.hist[source];second=int(t)
        if h and h[-1][0]==second:h[-1]=(second,p)
        else:h.append((second,p))
        if source=='chainlink' and int(t)%STEP==0 and slot(t)==slot():
            self.oracle_open.setdefault(slot(t),p)
            for key in list(self.oracle_open):
                if key<slot()-STEP:self.oracle_open.pop(key,None)
    def pressure(self):
        t=now()
        if t-self.pressure_time<.25:return self.pressure_cache
        while self.flow and self.flow[0][0]<t-900:self.flow.popleft()
        f=[v for v in self.flow if v[0]<=t+2]
        buy=sum(v[2] for v in f if v[1]=='Buy');sell=sum(v[2] for v in f if v[1]=='Sell')
        data={'buy':buy,'sell':sell,'trade_count':len(f),'flow_coverage':max(0,t-f[0][0]) if f else 0,'buy_share':buy/(buy+sell) if buy+sell else None}
        if self.book.get('ts',0)>t-5:
            bids=self.book['bids'];asks=self.book['asks'];b=sum(p*q for p,q in sorted(bids.items(),reverse=True)[:25]);a=sum(p*q for p,q in sorted(asks.items())[:25]);data['bid_share']=b/(a+b) if a+b else None
            if bids and asks:data['spread']=min(asks)-max(bids)
        x=data['buy_share'];y=data.get('bid_share')
        data['pressure']='WAITING' if x is None or y is None or len(f)<30 or data['flow_coverage']<5 else 'LONG PRESSURE' if x>=.55 and y>=.55 else 'SHORT PRESSURE' if x<=.45 and y<=.45 else 'MIXED'
        self.pressure_cache=data;self.pressure_time=t
        return data
    def oracle_estimate(self,m):
        strike=m.get('official_strike')
        t=now();p=self.price.get('chainlink')
        if not strike or not p or t-p['received']>5 or m.get('end',0)<=t:return None
        h=[(ts,v) for ts,v in self.hist['chainlink'] if ts>=t-300]
        samples=[(math.log(b[1]/a[1]),b[0]-a[0]) for a,b in zip(h,h[1:]) if 0<b[0]-a[0]<=10]
        if len(samples)<60 or h[-1][0]-h[0][0]<120:return None
        var=sum(r*r for r,dt in samples)/sum(dt for r,dt in samples)
        sigma=math.sqrt(var*max(1,m['end']-t))
        if sigma<=0:return None
        z=math.log(p['price']/strike)/sigma
        return {'up':.5*(1+math.erf(z/math.sqrt(2))),'sample_count':len(samples)}
    def confluence(self,m):
        t=now()
        if t-self.gate_time<.25:return self.gate_cache
        while self.spot_trades and self.spot_trades[0][0]<t-125:self.spot_trades.popleft()
        spot=self.price.get('coinbase')
        for key,h in self.basis.items():
            p=self.price.get(key)
            if fresh(spot,t) and fresh(p,t) and (not h or int(t)>h[-1][0]):
                h.append((int(t),(p['price']/spot['price']-1)*10000))
        if self.gate_round!=m.get('start'):
            self.gate_round=m.get('start');self.gate_last='SCANNING'
        result=evaluate(t,m,self.price,self.spot_trades,self.basis,self.hist['chainlink'])
        if result['action']!=self.gate_last:
            if result['action']!='SCANNING':
                self.gate_events.appendleft({'ts':t,'action':result['action'],'price':self.price.get('chainlink',{}).get('price'),'round':m.get('start')})
            self.gate_last=result['action']
        result['events']=list(self.gate_events)
        self.gate_time=t;self.gate_cache=result
        return result
    def frame(self,history=False):
        m=dict(self.market)
        if m.get('start')!=slot():m={}
        elif not m.get('official_strike') and self.oracle_open.get(m['start']):
            m['observed_open']=self.oracle_open[m['start']]
        if m.get('odds_ts',0)<now()-15:m.pop('odds',None)
        p={k:v for k,v in self.price.items()}
        out={'now':now(),'prices':p,'market':m,'status':self.status,'position':{k:v for k,v in self.position.items() if (k not in ('long_account_share','short_account_share','account_ratio_time') or self.position.get('account_ratio_time',0)>now()-2700) and (k not in ('oi_change_15m','oi_time') or self.position.get('oi_time',0)>now()-2700)} if self.position.get('observed_at',0)>now()-120 else {},'flow':self.pressure(),'model':self.model}
        out['oracle_estimate']=self.oracle_estimate(m)
        out['confluence']=self.confluence(m)
        out['points']={k:list(v) if history else ([v[-1]] if v else []) for k,v in self.hist.items()}
        return out
async def http_json(session,url,**params):
    async with session.get(url,params=params or None) as r:
        r.raise_for_status();return await r.json()
async def retry(state,key,func):
    backoff=1
    while True:
        try:
            await func();backoff=1
        except asyncio.CancelledError:raise
        except Exception as e:
            state.status[key]=str(e)[:160];await asyncio.sleep(backoff);backoff=min(20,backoff*2)
async def coinbase(session,s):
    s.spot_trades.clear();s.last_spot_trade_id=None;s.gate_time=0
    async with session.ws_connect('wss://ws-feed.exchange.coinbase.com',heartbeat=20) as ws:
        await ws.send_json({'type':'subscribe','product_ids':['BTC-USD'],'channels':['ticker','matches']})
        s.status['coinbase']='Connected'
        async for msg in ws:
            if msg.type==aiohttp.WSMsgType.TEXT:
                d=json.loads(msg.data)
                if d.get('type') in ('ticker','match') and d.get('product_id')=='BTC-USD':
                    from datetime import datetime
                    t=datetime.fromisoformat(d['time'].replace('Z','+00:00')).timestamp()
                    s.tick('coinbase',d.get('price'),t)
                    if d.get('type')=='match' and d.get('side') in ('buy','sell'):
                        trade_id=int(d['trade_id'])
                        if s.last_spot_trade_id is not None and trade_id<=s.last_spot_trade_id:continue
                        if s.last_spot_trade_id is not None and trade_id>s.last_spot_trade_id+1:
                            # A gap means the rolling tape is incomplete; warm up again.
                            s.spot_trades.clear()
                        s.last_spot_trade_id=trade_id
                        p,q=num(d.get('price')),num(d.get('size'))
                        if p and q and t>=now()-125:
                            s.spot_trades.append((t,p,q,'Buy' if d['side']=='sell' else 'Sell'))
    raise RuntimeError('Coinbase stream closed')
async def bybit(session,s):
    s.book={};s.flow.clear();s.pressure_time=0
    async with session.ws_connect('wss://stream.bybit.com/v5/public/linear',heartbeat=20) as ws:
        await ws.send_json({'op':'subscribe','args':['publicTrade.BTCUSDT','orderbook.50.BTCUSDT','tickers.BTCUSDT']})
        s.status['bybit']='Connected'
        async for msg in ws:
            if msg.type!=aiohttp.WSMsgType.TEXT:continue
            d=json.loads(msg.data);topic=d.get('topic','');a=d.get('data')
            if topic.startswith('publicTrade.') and isinstance(a,list):
                for trade in a:
                    t=float(trade['T'])/1000;p=float(trade['p']);q=float(trade['v'])
                    if t>=now()-900:s.flow.append((t,trade['S'],p*q))
                    s.tick('bybit',p,t)
                # Bybit normally provides sorted batches; enforce time order.
                if len(s.flow)>1 and s.flow[-1][0]<s.flow[-2][0]:s.flow=collections.deque(sorted(s.flow))
            elif topic.startswith('orderbook.') and isinstance(a,dict):
                if d.get('type')=='snapshot':s.book={'bids':{},'asks':{}}
                if not s.book:continue
                for key,side in [('b','bids'),('a','asks')]:
                    for p,q in a.get(key,[]):
                        p,q=float(p),float(q)
                        if q==0:s.book[side].pop(p,None)
                        else:s.book[side][p]=q
                s.book['ts']=float(d.get('ts',0))/1000
            elif topic.startswith('tickers.') and isinstance(a,dict):
                # Delta ticker updates omit unchanged fields.
                for key,dest in [('fundingRate','funding_rate'),('openInterest','open_interest_btc'),('markPrice','mark_price')]:
                    if key in a:s.position[dest]=num(a[key]);s.position['observed_at']=int(now())
    raise RuntimeError('Bybit stream closed')
async def kraken(session,s):
    s.basis['kraken'].clear()
    async with session.ws_connect('wss://futures.kraken.com/ws/v1',heartbeat=15) as ws:
        await ws.send_json({'event':'subscribe','feed':'ticker','product_ids':['PF_XBTUSD']})
        s.status['kraken']='Connected'
        async for msg in ws:
            if msg.type!=aiohttp.WSMsgType.TEXT:continue
            d=json.loads(msg.data)
            if d.get('feed')=='ticker' and d.get('product_id')=='PF_XBTUSD':
                ts=num(d.get('time'))
                if ts is None:continue
                if ts>1e11:ts/=1000
                s.tick('kraken',d.get('last'),ts)
    raise RuntimeError('Kraken futures stream closed')
async def oracle(session,s):
    async with session.ws_connect('wss://ws-live-data.polymarket.com',heartbeat=10) as ws:
        await ws.send_json({'action':'subscribe','subscriptions':[{'topic':'crypto_prices_chainlink','type':'*','filters':json.dumps({'symbol':'btc/usd'})}]})
        s.status['chainlink']='Connected'
        async def ping():
            while True:await asyncio.sleep(5);await ws.send_str('PING')
        task=asyncio.create_task(ping())
        try:
            async for msg in ws:
                if msg.type!=aiohttp.WSMsgType.TEXT or msg.data in ('PING','PONG',''):continue
                d=json.loads(msg.data)
                if d.get('topic')!='crypto_prices_chainlink':continue
                a=d.get('payload',{})
                if str(a.get('symbol','')).lower()!='btc/usd':continue
                values=a.get('data',[a])
                for v in values:
                    t=num(v.get('timestamp'));p=num(v.get('value'))
                    if t and t>1e11:t/=1000
                    s.tick('chainlink',p,t)
        finally:task.cancel()
    raise RuntimeError('Polymarket oracle stream closed')
async def discovery(session,s):
    while True:
        start=slot();slug=market_slug(start)
        try:
            e=await http_json(session,'https://gamma-api.polymarket.com/events/slug/'+slug)
            if e.get('slug')!=slug:raise ValueError('Unexpected event slug')
            candidates=[m for m in e.get('markets',[]) if m.get('slug')==slug]
            if len(candidates)!=1:raise ValueError('No unique matching 15-minute market')
            m=candidates[0]
            if m.get('closed') or not m.get('active',False):raise ValueError('Market not active')
            outcomes=arr(m.get('outcomes'));tokens=arr(m.get('clobTokenIds'))
            ids={str(o).strip().lower():str(t) for o,t in zip(outcomes,tokens)}
            if set(ids)!= {'up','down'}:raise ValueError('Market outcome mapping unavailable')
            if m.get('endDate'):
                from datetime import datetime
                end=datetime.fromisoformat(m['endDate'].replace('Z','+00:00')).timestamp()
                if abs(end-(start+STEP))>60:raise ValueError('Unexpected market end time')
            if slot()!=start:continue
            prior=s.market if s.market.get('start')==start else {}
            s.market={**prior,'start':start,'end':start+STEP,'slug':slug,'question':m.get('question',e.get('title')),'tokens':ids,'official_strike':official_strike(e,m),'url':'https://polymarket.com/event/'+slug}
            s.status['market']='Active'
        except Exception as e:
            s.status['market']=str(e)[:160]
            if s.market.get('start')!=start:s.market={}
        await asyncio.sleep(5)
def update_odds(s,token,bid,ask,start):
    m=s.market
    if m.get('start')!=start or start!=slot():return
    side=next((key for key,value in m['tokens'].items() if value==str(token)),None)
    if not side:return
    bid=num(bid);ask=num(ask)
    if bid is None or ask is None or not 0<=bid<=ask<=1:return
    old=m.setdefault('odds',{})
    old[side]={'bid':bid,'ask':ask,'mid':(bid+ask)/2,'ts':now()};m['odds_ts']=now()
async def clob(session,s):
    while not s.market.get('tokens') or s.market.get('start')!=slot():await asyncio.sleep(.25)
    start=s.market['start'];ids=list(s.market['tokens'].values())
    async with session.ws_connect('wss://ws-subscriptions-clob.polymarket.com/ws/market',heartbeat=15) as ws:
        await ws.send_json({'assets_ids':ids,'type':'market','custom_feature_enabled':True})
        s.status['odds']='Connected'
        while slot()==start:
            try:msg=await ws.receive(timeout=5)
            except asyncio.TimeoutError:
                await ws.send_str('PING');continue
            if msg.type!=aiohttp.WSMsgType.TEXT:raise RuntimeError('CLOB connection closed')
            if msg.data in ('PING','PONG',''):continue
            ds=json.loads(msg.data);ds=ds if isinstance(ds,list) else [ds]
            for d in ds:
                kind=d.get('event_type')
                if kind=='book':
                    bid=max((float(x['price']) for x in d.get('bids',[])),default=None)
                    ask=min((float(x['price']) for x in d.get('asks',[])),default=None)
                    update_odds(s,d.get('asset_id'),bid,ask,start)
                elif kind=='best_bid_ask':update_odds(s,d.get('asset_id'),d.get('best_bid'),d.get('best_ask'),start)
                elif kind=='price_change':
                    for x in d.get('price_changes',[]):update_odds(s,x.get('asset_id'),x.get('best_bid'),x.get('best_ask'),start)
async def positioning(s,db):
    while True:
        try:
            d=await asyncio.to_thread(positioning_snapshot)
            s.position.update(d);s.status['position']='Connected'
            with connect(db) as c:c.execute('INSERT OR IGNORE INTO futures_snapshots VALUES (?,?)',(d['observed_at'],json.dumps(d)))
        except Exception as e:s.status['position']=str(e)[:160]
        await asyncio.sleep(45)
def model_worker(s,directory,db):
    ms={}
    while True:
        try:
            with threadpool_limits(limits=2):
                data=refresh(directory/'coinbase.csv',120)
                try:cycle(data,db,ms,.60)
                except RuntimeError as e:s.status['model']=str(e)
                with connect(db) as c:
                    c.row_factory=sqlite3.Row
                    for ts,close in zip(data.timestamp,data.close):c.execute('UPDATE forecasts SET actual=? WHERE target=? AND actual IS NULL',(float(close),int(ts)+STEP))
                    row=c.execute('SELECT * FROM forecasts ORDER BY origin DESC LIMIT 1').fetchone()
                    score=c.execute('SELECT COUNT(*),SUM(CASE WHEN (p_up>=.5)=(actual>reference) THEN 1 ELSE 0 END) FROM forecasts WHERE actual IS NOT NULL').fetchone()
                s.model={'forecast':dict(row) if row else None,'report':ms.get('report'),'settled':score[0],'correct':score[1] or 0}
                if row and row['target']>now():s.status['model']='Ready'
        except Exception as e:s.status['model']=str(e)[:160]
        time.sleep(20 if int(now())%STEP<150 else 60)
async def record_features(s,db):
    # Persist only observations and genuine source timestamps for future model fitting.
    with connect(db) as c:
        c.execute('CREATE TABLE IF NOT EXISTS terminal_observations (observed INTEGER PRIMARY KEY, payload TEXT NOT NULL)')
    while True:
        try:
            f=s.frame();f.pop('points',None)
            with connect(db) as c:
                c.execute('INSERT OR IGNORE INTO terminal_observations VALUES (?,?)',(int(now()),json.dumps(f)))
        except Exception as e:s.status['recording']=str(e)[:160]
        await asyncio.sleep(15)
async def socket(request):
    s=request.app['state'];ws=web.WebSocketResponse(heartbeat=20,compress=False,max_msg_size=1024)
    await ws.prepare(request);await ws.send_json(s.frame(history=True))
    try:
        while not ws.closed:
            # 20Hz maximum, coalescing high-rate exchange messages.
            await ws.send_json(s.frame());await asyncio.sleep(.05)
    except (ConnectionResetError,asyncio.CancelledError):pass
    return ws
async def index(request):return web.FileResponse(ROOT/'terminal.html',headers={'Cache-Control':'no-store'})
async def health(request):return web.json_response(request.app['state'].frame())
async def start(app):
    s=app['state'];session=aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15));app['session']=session
    directory=app['directory'];db=directory/'predictions.sqlite';connect(db).close()
    app['tasks']=[asyncio.create_task(retry(s,key,lambda fn=fn:fn(session,s))) for key,fn in [('coinbase',coinbase),('bybit',bybit),('kraken',kraken),('chainlink',oracle),('market',discovery),('odds',clob)]]
    app['tasks'].append(asyncio.create_task(positioning(s,db)))
    app['tasks'].append(asyncio.create_task(record_features(s,db)))
    threading.Thread(target=model_worker,args=(s,directory,db),daemon=True).start()
async def stop(app):
    for task in app['tasks']:task.cancel()
    await asyncio.gather(*app['tasks'],return_exceptions=True);await app['session'].close()
def create_app(data_dir='runtime'):
    directory=Path(data_dir);directory.mkdir(parents=True,exist_ok=True)
    app=web.Application();app['state']=State();app['directory']=directory
    app.router.add_get('/',index);app.router.add_get('/stream',socket);app.router.add_get('/api',health)
    app.on_startup.append(start);app.on_cleanup.append(stop);return app
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8080);p.add_argument('--data-dir',default='runtime');args=p.parse_args()
    web.run_app(create_app(args.data_dir),host='127.0.0.1',port=args.port)
