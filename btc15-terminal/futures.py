"""Public perpetual market positioning and pressure; not individual positions."""
import json, time, urllib.parse, urllib.request, math
from concurrent.futures import ThreadPoolExecutor
BASE='https://api.bybit.com'
def get(path,**params):
    req=urllib.request.Request(BASE+path+'?'+urllib.parse.urlencode(params),headers={'User-Agent':'BTC15-research/2.0','Accept':'application/json'})
    with urllib.request.urlopen(req,timeout=12) as r: body=json.load(r)
    if body.get('retCode')!=0: raise RuntimeError(body.get('retMsg','Bybit error'))
    return body['result'],int(body['time'])
def ratio(n,d):
    return n/d if d>0 else None
def normalize(ticker,book,accounts,oi,trades,now_ms):
    result={'observed_at':now_ms//1000,'source':'Bybit BTCUSDT linear perpetual'}
    t=ticker['list'][0]; result['funding_rate']=float(t['fundingRate']); result['open_interest_btc']=float(t['openInterest']); result['perp_price']=float(t['lastPrice'])
    a=sorted(accounts['list'],key=lambda x:int(x['timestamp']),reverse=True)
    if a and 0<=now_ms-int(a[0]['timestamp'])<=45*60*1000:
        result['long_account_share']=float(a[0]['buyRatio']);result['short_account_share']=float(a[0]['sellRatio'])
        result['account_ratio_time']=int(a[0]['timestamp'])//1000
    b=sorted(oi['list'],key=lambda x:int(x['timestamp']),reverse=True)
    if len(b)>=2 and 0<=now_ms-int(b[0]['timestamp'])<=45*60*1000 and int(b[0]['timestamp'])-int(b[1]['timestamp'])==900000 and float(b[1]['openInterest'])>0:
        result['oi_change_15m']=float(b[0]['openInterest'])/float(b[1]['openInterest'])-1
        result['oi_time']=int(b[0]['timestamp'])//1000
    if abs(now_ms-int(book['ts']))<=30000:
        bid=sum(float(q)*float(p) for p,q in book['b'][:25]);ask=sum(float(q)*float(p) for p,q in book['a'][:25])
        result['bid_depth_share']=ratio(bid,bid+ask)
    recent=[v for v in trades['list'] if 0<=now_ms-int(v['time'])<=900000 and v['side'] in ('Buy','Sell')]
    if recent:
        buy=sum(float(v['size'])*float(v['price']) for v in recent if v['side']=='Buy')
        sell=sum(float(v['size'])*float(v['price']) for v in recent if v['side']=='Sell')
        result['taker_buy_share']=ratio(buy,buy+sell);result['trade_count']=len(recent)
        result['trade_window_seconds']=(max(int(t['time']) for t in recent)-min(int(t['time']) for t in recent))/1000
    buy=result.get('taker_buy_share');bid=result.get('bid_depth_share');count=result.get('trade_count',0);window=result.get('trade_window_seconds',0)
    # Descriptive heuristics only; these are not trained direction probabilities.
    if buy is None or bid is None or count<30 or window<5:
        result['pressure']='INSUFFICIENT DATA'
    elif buy>=.55 and bid>=.55:result['pressure']='LONG PRESSURE'
    elif buy<=.45 and bid<=.45:result['pressure']='SHORT PRESSURE'
    else:result['pressure']='MIXED / NEUTRAL'
    return result
def snapshot():
    common={'category':'linear','symbol':'BTCUSDT'}
    specs=[('/v5/market/tickers',{}),('/v5/market/orderbook',{'limit':25}),('/v5/market/account-ratio',{'period':'15min','limit':3}),('/v5/market/open-interest',{'intervalTime':'15min','limit':3}),('/v5/market/recent-trade',{'limit':1000})]
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs=[pool.submit(get,path,**common,**params) for path,params in specs]
        results=[j.result() for j in jobs]
    now=int(time.time()*1000)
    if any(abs(now-ts)>60000 for _,ts in results):raise RuntimeError('Futures feed timestamp is stale')
    return normalize(*(x[0] for x in results),now)
