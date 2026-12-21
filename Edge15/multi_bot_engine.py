"""Read-only public market-data research engine. No exchange account or orders."""
import asyncio,json,logging,math,os,pickle,time,sys,subprocess
from collections import deque
from dataclasses import dataclass
from pathlib import Path
import numpy as np
import websockets
from river import forest,preprocessing

log=logging.getLogger(__name__)
STALE=12
COINBASE="wss://ws-feed.exchange.coinbase.com"
BITSTAMP="wss://ws.bitstamp.net"
KRAKEN_SPOT="wss://ws.kraken.com"
KRAKEN_PERP="wss://futures.kraken.com/ws/v1"
VENUES=("COINBASE","BITSTAMP","KRAKEN_SPOT","KRAKEN_PERP")
@dataclass(frozen=True)
class Candle:
    t:int; o:float; h:float; l:float; c:float; volume:float

class SharedAggrFeed:
    def __init__(self):
        self.tape=deque(maxlen=250000)
        self.spot_prices={}
        self.perp_price=None
        self.last_seen={}
        self.errors={}
        self.candles=deque(maxlen=7200)
        self.live=None
    def record(self,exchange,price,size,side,is_perp=False,now=None):
        p,s=float(price),float(size); now=time.time() if now is None else now
        if not (math.isfinite(p) and p>0 and math.isfinite(s) and s>0 and side in (-1,1)): return
        self.last_seen[exchange]=now; self.errors.pop(exchange,None)
        if is_perp:
            self.perp_price=p
            # Futures product quantity is deliberately not used as spot BTC volume.
            return
        self.spot_prices[exchange]=p
        self.tape.append((now,exchange,p,s,side))
        while self.tape and self.tape[0][0]<now-900: self.tape.popleft()
        comp=self.composite(now)
        if comp is None:return
        t=int(now)
        if self.live is None or self.live.t!=t:
            if self.live is not None:self.candles.append(self.live)
            self.live=Candle(t,comp,comp,comp,comp,s)
        else:
            c=self.live
            self.live=Candle(t,c.o,max(c.h,comp),min(c.l,comp),comp,c.volume+s)
    def composite(self,now):
        prices=[p for x,p in self.spot_prices.items() if now-self.last_seen.get(x,0)<=STALE]
        return float(np.median(prices)) if prices else None
    @property
    def composite_spot(self):return self.composite(time.time())
    def healthy(self,now):return {v:0<=now-self.last_seen.get(v,-1e15)<=STALE for v in VENUES}
    def parse(self,venue,d):
        if venue=="COINBASE" and isinstance(d,dict) and d.get("type")=="match" and d.get("product_id")=="BTC-USD":
            self.record(venue,d["price"],d["size"],1 if d["side"]=="sell" else -1)
        elif venue=="BITSTAMP" and isinstance(d,dict) and d.get("event")=="trade":
            t=d["data"]; self.record(venue,t["price"],t["amount"],1 if int(t["type"])==0 else -1)
        elif venue=="KRAKEN_SPOT" and isinstance(d,list) and len(d)>=4 and d[-2]=="trade":
            for t in d[1]:self.record(venue,t[0],t[1],1 if t[3]=="b" else -1)
        elif venue=="KRAKEN_PERP" and isinstance(d,dict) and d.get("feed")=="trade" and d.get("product_id")=="PF_XBTUSD":
            self.record(venue,d["price"],d["qty"],1 if d["side"]=="buy" else -1,True)
    async def stream(self,venue,url,sub):
        delay=1
        while True:
            try:
                async with websockets.connect(url,open_timeout=10,ping_interval=20,ping_timeout=20) as ws:
                    await ws.send(json.dumps(sub))
                    async for raw in ws:
                        d=json.loads(raw)
                        if isinstance(d,dict) and (d.get("event") in ("error","bts:error") or d.get("status")=="error" or d.get("type")=="error"):
                            raise RuntimeError(str(d)[:200])
                        try:self.parse(venue,d)
                        except (KeyError,ValueError,TypeError,IndexError,AttributeError) as exc:
                            log.warning("%s malformed message: %s",venue,exc)
                        delay=1
            except asyncio.CancelledError:raise
            except Exception as exc:
                self.errors[venue]=str(exc)[:120]; log.warning("%s: %s",venue,exc)
                await asyncio.sleep(delay);delay=min(30,delay*2)
    def stream_coinbase(self):return self.stream("COINBASE",COINBASE,{"type":"subscribe","product_ids":["BTC-USD"],"channels":["matches"]})
    def stream_bitstamp(self):return self.stream("BITSTAMP",BITSTAMP,{"event":"bts:subscribe","data":{"channel":"live_trades_btcusd"}})
    def stream_kraken_spot(self):return self.stream("KRAKEN_SPOT",KRAKEN_SPOT,{"event":"subscribe","pair":["XBT/USD"],"subscription":{"name":"trade"}})
    def stream_kraken_perp(self):return self.stream("KRAKEN_PERP",KRAKEN_PERP,{"event":"subscribe","feed":"trade","product_ids":["PF_XBTUSD"]})
    def get_snapshot(self,now=None):
        now=time.time() if now is None else now
        spot=self.composite(now)
        if not all(self.healthy(now).values()) or not spot or not self.perp_price or len(self.tape)<20:return None
        t15=[t for t in self.tape if 0<=now-t[0]<=900]
        t5=[t for t in t15 if now-t[0]<=300]
        t30=[t for t in t5 if now-t[0]<=30]
        if not t30 or not t5:return None
        volume=sum(t[3] for t in t30); v15=sum(t[3] for t in t15)
        vwap=sum(t[2]*t[3] for t in t15)/v15
        return dict(ts=now,spot=spot,perp=self.perp_price,lead_lag=self.perp_price-spot,
                    cvd_30s=sum(t[3]*t[4] for t in t30),vol_30s=volume,
                    buy_ratio_30s=sum(t[3] for t in t30 if t[4]==1)/volume,
                    cvd_5m=sum(t[3]*t[4] for t in t5),range_5m=max(t[2] for t in t5)-min(t[2] for t in t5),
                    vwap_15m=vwap,vwap_diff=spot-vwap,coverage=now-t15[0][0])

class FlowSniperBot:
    name="FLOW_SNIPER"
    def evaluate(self,snap):
        return float(np.clip(.5+np.tanh(snap["lead_lag"]/25)*.25+(snap["buy_ratio_30s"]-.5)*.60+np.tanh(snap["cvd_30s"]/15)*.15,.05,.95))

class OnlineMLBot:
    name="ML_LEARNER"
    def __init__(self,model_path=None):
        self.model_path=Path(model_path).expanduser() if model_path else None
        self.queue=deque();self.samples_learned=0
        self.model=preprocessing.StandardScaler()|forest.ARFClassifier(n_models=15,seed=42)
        if self.model_path and self.model_path.exists():
            # Only loads a checkpoint previously written by this application.
            with self.model_path.open("rb") as f:
                data=pickle.load(f)
            self.model=data["model"]; self.samples_learned=data["samples"]
    def save(self):
        if not self.model_path:return
        self.model_path.parent.mkdir(parents=True,exist_ok=True)
        tmp=self.model_path.with_suffix(".tmp")
        with tmp.open("wb") as f:pickle.dump({"model":self.model,"samples":self.samples_learned},f)
        os.replace(tmp,self.model_path)
    def evaluate(self,snap):
        now=snap["ts"]; feats={k:snap[k] for k in ("lead_lag","cvd_30s","buy_ratio_30s","cvd_5m","vwap_diff")}
        while self.queue and now-self.queue[0][0]>=180:
            t,old_spot,old_feats=self.queue.popleft()
            # Do not label missing outcomes using a much later price.
            if now-t>185:continue
            if snap["spot"]==old_spot:continue
            self.model.learn_one(old_feats,int(snap["spot"]>old_spot));self.samples_learned+=1
            if self.samples_learned%60==0:self.save()
        raw=self.model.predict_proba_one(feats).get(1,.5);trust=min(1,self.samples_learned/100)
        self.queue.append((now,snap["spot"],feats))
        return float(trust*raw+(1-trust)*.5)

class RegimeGuardBot:
    name="REGIME_GUARD"
    def evaluate(self,snap):
        return float(np.clip(.5+np.tanh(snap["vwap_diff"]/60)*.35+np.tanh(snap["cvd_5m"]/40)*.15,.05,.95)),snap["range_5m"]>=35

class MultiBotMasterEngine:
    def __init__(self,model_path=None):
        self.feed=SharedAggrFeed();self.bot_flow=FlowSniperBot();self.bot_ml=OnlineMLBot(model_path);self.bot_regime=RegimeGuardBot()
        self.state="NEUTRAL";self.last_flip_ts=0;self.flip_streak=0;self.marks=deque(maxlen=1000)
        self.ENTER_THRESH=.65;self.FLIP_THRESH=.33;self.MIN_HOLD_SEC=75;self.CONFIRM_TICKS=3
        self.result=None;self.reason="WARMING UP"
    def _commit(self,state,now,price):
        self.state=state;self.last_flip_ts=now;self.flip_streak=0;self.marks.append((now,price,state))
    def step(self,snap):
        if snap is None:
            self.result=None;self.flip_streak=0;self.reason="WAIT • FEED STALE";return
        now=snap["ts"];f=self.bot_flow.evaluate(snap);m=self.bot_ml.evaluate(snap);r,active=self.bot_regime.evaluate(snap)
        p=.45*f+.30*m+.25*r;held=now-self.last_flip_ts
        # Original entry/chop/lock rules; prevent consecutive stale confirmations.
        if self.state=="NEUTRAL":
            if active and p>=self.ENTER_THRESH:self._commit("LONG",now,snap["spot"])
            elif active and p<=1-self.ENTER_THRESH:self._commit("SHORT",now,snap["spot"])
        else:
            target="SHORT" if self.state=="LONG" else "LONG"
            qualifies=held>=self.MIN_HOLD_SEC and (p<=self.FLIP_THRESH if target=="SHORT" else p>=1-self.FLIP_THRESH)
            self.flip_streak=self.flip_streak+1 if qualifies else 0
            if self.flip_streak>=self.CONFIRM_TICKS:self._commit(target,now,snap["spot"])
        self.reason="ACTIVE" if active else "CHOP"
        self.result=dict(snap=snap,flow=f,ml=m,regime=r,master=p,active=active)
    def view(self,now=None):
        now=time.time() if now is None else now
        return dict(now=now,spot=self.feed.composite(now),perp=self.feed.perp_price,status=self.feed.healthy(now),errors=dict(self.feed.errors),
                    candles=tuple(self.feed.candles),live=self.feed.live,marks=tuple(self.marks),state=self.state,reason=self.reason,
                    result=self.result,samples=self.bot_ml.samples_learned,held=max(0,now-self.last_flip_ts) if self.state!="NEUTRAL" else 0)
    async def run(self,publish=None,stop=None):
        tasks=[asyncio.create_task(fn()) for fn in (self.feed.stream_coinbase,self.feed.stream_bitstamp,self.feed.stream_kraken_spot,self.feed.stream_kraken_perp)]
        next_step=0
        try:
            while stop is None or not stop.is_set():
                now=time.time(); mono=time.monotonic()
                if mono>=next_step:
                    self.step(self.feed.get_snapshot(now));next_step=mono+1
                    if publish is None:
                        r=self.result
                        print(f"{self.state} | {self.reason} | "+(f"BTC {r['snap']['spot']:,.2f} | Flow {r['flow']:.0%} ML {r['ml']:.0%} VWAP {r['regime']:.0%} | Master {r['master']:.1%}" if r else str(self.feed.healthy(now))),flush=True)
                if publish:publish(self.view(now))
                await asyncio.sleep(.05 if publish else .2)
        finally:
            for t in tasks:t.cancel()
            await asyncio.gather(*tasks,return_exceptions=True);self.bot_ml.save()

DATA=Path.home()/"Library/Application Support/MultiBot Master/brain.pkl"
if __name__=="__main__":
    logging.basicConfig(level=logging.INFO)
    try:asyncio.run(MultiBotMasterEngine(DATA).run())
    except KeyboardInterrupt:pass
