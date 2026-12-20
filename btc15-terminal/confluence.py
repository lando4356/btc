"""Six causal, illustrative gates. Alignment is a research observation, not a trade order."""
import math, statistics

def twap(trades,t,window=60):
    start=t-window
    valid=sorted((ts,p) for ts,p,*_ in trades if ts<=t)
    prior=[(ts,p) for ts,p in valid if ts<=start]
    if not prior or start-prior[-1][0]>10:return None
    value=prior[-1][1];prev=start;total=0
    for ts,p in valid:
        if ts<=start:continue
        if ts-prev>10:return None
        total+=value*(ts-prev);prev=ts;value=p
    if t-prev>10:return None
    return (total+value*(t-prev))/window

def tape(trades,t,n):
    active=[q for q in trades if t-n<q[0]<=t]
    buy=sum(p*q for ts,p,q,side in active if side=='Buy')
    sell=sum(p*q for ts,p,q,side in active if side=='Sell')
    return {'ofi':(buy-sell)/(buy+sell) if buy+sell else None,'buy':buy,'sell':sell,'count':len(active),'velocity':len(active)/n}

def oracle_sigma(points,t,left):
    h=[(ts,p) for ts,p in points if t-300<=ts<=t and p>0]
    obs=[(math.log(b[1]/a[1]),b[0]-a[0]) for a,b in zip(h,h[1:]) if 0<b[0]-a[0]<=10]
    if len(obs)<60 or h[-1][0]-h[0][0]<120:return None
    return h[-1][1]*math.sqrt(sum(r*r for r,_ in obs)/sum(d for _,d in obs)*max(1,left))

def fresh(price,t,limit=5):
    return bool(price and 0<=t-price['received']<=limit and -2<=t-price['ts']<=limit)

def evaluate(t,market,prices,spot_trades,basis_samples,oracle_points):
    left=market.get('end',0)-t
    spot=prices.get('coinbase');oracle=prices.get('chainlink')
    spot_ok=fresh(spot,t);oracle_ok=fresh(oracle,t)
    tape_data={str(n):tape(spot_trades,t,n) for n in (5,15,30,60)}
    tw=twap(spot_trades,t) if spot_ok else None
    tw_delta=(spot['price']-tw)/tw*10000 if tw and spot_ok else None
    prior=[ts for ts,*_ in spot_trades if t-125<=ts<=t]
    full=bool(prior and min(prior)<=t-120 and spot_ok)
    ofi=tape_data['15']['ofi'] if full and tape_data['15']['count']>=10 else None
    fast_ofi=tape_data['5']['ofi'] if full and tape_data['5']['count']>=5 else None
    v=tape_data['15']['velocity'] if full else None
    prior_v=sum(1 for ts,*_ in spot_trades if t-120<ts<=t-15)/105 if full else None
    speed=bool(v is not None and prior_v is not None and v>=max(6,prior_v*1.1))
    basis=None;venue=None
    # Prefer USD Kraken futures; USDT Bybit is explicit fallback, not an identical quote.
    for k in ('kraken','bybit'):
        h=[(ts,b) for ts,b in basis_samples.get(k,[]) if t-65<=ts<t-2]
        if fresh(prices.get(k),t) and spot_ok and len(h)>=30 and h[-1][0]-h[0][0]>=30:
            current=(prices[k]['price']/spot['price']-1)*10000
            basis=current-statistics.median(b for _,b in h);venue=k;break
    strike=market.get('official_strike')
    diff=oracle['price']-strike if strike and oracle_ok else None
    sigma=oracle_sigma(oracle_points,t,left) if left>0 and oracle_ok else None
    buffer=max(5,min(85,1.5*sigma)) if sigma is not None else None
    fields={'twap60':tw,'twap_delta_bps':tw_delta,'tape':tape_data,'velocity':v,'baseline_velocity':prior_v,'lead_bps':basis,'lead_venue':venue,'strike_diff':diff,'strike_buffer':buffer}
    def gates(sign):
        check=[('Time window',45<left<870 if market else None,f'{max(0,left):.0f}s remaining' if market else 'No market'),
               ('Spot vs 60s TWAP',None if tw_delta is None else sign*(spot['price']-tw)>2 and sign*tw_delta>=.3,f'{tw_delta:+.2f} bp' if tw_delta is not None else 'Collecting 60s'),
               ('Spot taker imbalance',None if ofi is None or fast_ofi is None else sign*ofi>.28 and sign*fast_ofi>0,f'{ofi:+.0%} / {fast_ofi:+.0%}' if ofi is not None and fast_ofi is not None else 'Collecting tape'),
               ('Perp basis innovation',None if basis is None else sign*basis>=max(.3,3/spot['price']*10000),f'{basis:+.2f} bp · {venue}' if basis is not None else 'Collecting basis'),
               ('Tape velocity',None if v is None else speed,f'{v:.1f} tx/s vs {prior_v:.1f}' if v is not None else 'Collecting 120s'),
               ('Oracle strike buffer',None if diff is None or buffer is None else 0<=sign*diff<=buffer,f'${diff:+.2f} / ${buffer:.2f}' if diff is not None and buffer is not None else 'Official strike / volatility unavailable')]
        return [{'name':a,'status':'WAIT' if b is None else 'PASS' if b else 'FAIL','detail':c} for a,b,c in check]
    up=gates(1);down=gates(-1)
    u=sum(x['status']=='PASS' for x in up);d=sum(x['status']=='PASS' for x in down)
    action='LONG ALIGNMENT' if u==6 else 'SHORT ALIGNMENT' if d==6 else 'SCANNING'
    return {**fields,'action':action,'up_count':u,'down_count':d,'up':up,'down':down}
