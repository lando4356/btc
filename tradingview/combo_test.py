"""Picks and tests the rules in btc-15min-combo.pine.

Needs numpy, pandas, and Binance BTCUSDT 1-minute zips (data.binance.vision, monthly
2026-06..11 + daily 2026-12) in one folder:   python3 tradingview/combo_test.py <folder>
Indicator choice: Jun-Sep, checked on Oct-Dec. Money: recorded Kalshi asks in bot/live/,
bought 1 s or more after the candle closed, taker fee, held to the end.
"""
import sys
import numpy as np, pandas as pd, glob, zipfile, itertools
S=sys.argv[1]; ROOT=__file__.rsplit('/',2)[0] if '/' in __file__ else '..'
def load():
    a=[]
    for f in glob.glob(S+'/*.zip'):
        a.append(pd.read_csv(zipfile.ZipFile(f).open(zipfile.ZipFile(f).namelist()[0]),header=None,usecols=range(6),names='t o h l c v'.split()))
    d=pd.concat(a); d['t']=np.where(d.t>1e14,d.t//1000,d.t).astype('int64'); return d.sort_values('t').drop_duplicates('t').reset_index(drop=True)
m1=load()
def rma(x,n): return x.ewm(alpha=1/n,adjust=False).mean()
def tr(d): p=d.c.shift(); return pd.concat([d.h-d.l,(d.h-p).abs(),(d.l-p).abs()],axis=1).max(axis=1)
def supertrend(d,n=10,m=3.0):
    a=rma(tr(d),n).values; hl2=((d.h+d.l)/2).values; c=d.c.values
    up=hl2-m*a; dn=hl2+m*a; t=np.ones(len(d))
    for i in range(1,len(d)):
        if c[i-1]>up[i-1]: up[i]=max(up[i],up[i-1])
        if c[i-1]<dn[i-1]: dn[i]=min(dn[i],dn[i-1])
        k=t[i-1]; t[i]=1 if k==-1 and c[i]>dn[i-1] else -1 if k==1 and c[i]<up[i-1] else k
    return t
def utbot(d,key=1.0,n=10):
    a=(key*rma(tr(d),n)).values; c=d.c.values; s=np.zeros(len(d)); pos=np.zeros(len(d))
    for i in range(1,len(d)):
        p=s[i-1]
        if c[i]>p and c[i-1]>p: s[i]=max(p,c[i]-a[i])
        elif c[i]<p and c[i-1]<p: s[i]=min(p,c[i]+a[i])
        else: s[i]=c[i]-a[i] if c[i]>p else c[i]+a[i]
        pos[i]=1 if c[i-1]<p and c[i]>p else -1 if c[i-1]>p and c[i]<p else pos[i-1]
    return pos
def squeeze(d,n=20):
    base=((d.h.rolling(n).max()+d.l.rolling(n).min())/2+d.c.rolling(n).mean())/2
    y=(d.c-base).fillna(0).values; x=np.arange(n); w=x-x.mean()
    sl=np.convolve(y,w[::-1],'full')[:len(y)]/(w**2).sum()
    mean=pd.Series(y).rolling(n).mean().fillna(0).values
    return np.sign(mean+sl*(n-1-x.mean()))
def wavetrend(d):
    ap=(d.h+d.l+d.c)/3; e=ap.ewm(span=10,adjust=False).mean(); dv=(ap-e).abs().ewm(span=10,adjust=False).mean()
    w1=((ap-e)/(0.015*dv)).fillna(0).ewm(span=21,adjust=False).mean(); return np.sign(w1-w1.rolling(4).mean()).values
IND={'SuperTrend':supertrend,'UTBot':utbot,'Squeeze':squeeze,'WaveTrend':wavetrend}
sig={}  # value known at minute-close time index
for tf in (1,3,5,15):
    g=m1.groupby(m1.t//(tf*60000)*(tf*60000)).agg(o=('o','first'),h=('h','max'),l=('l','min'),c=('c','last'),t=('t','first'))
    end=g.t//(tf*60000)*(tf*60000)+tf*60000
    for n,f in IND.items():
        s=pd.Series(f(g.reset_index(drop=True)),index=end.values)
        sig[f'{n} {tf}m']=s.reindex(m1.t+60000,method='ffill').values
SIG=pd.DataFrame(sig,index=(m1.t+60000).values)  # index = time the value is known
# rounds on Binance
m1['r']=m1.t//900000
R=m1.groupby('r').agg(o=('o','first'),c=('c','last'),n=('t','size')); R=R[R.n==15]
px=pd.Series(m1.c.values,index=(m1.t+60000).values)
split=pd.Timestamp('2026-10-01').value//10**6; split2=pd.Timestamp('2026-11-01').value//10**6

cand=['UTBot 1m','UTBot 5m','WaveTrend 1m','SuperTrend 1m','Squeeze 1m']
def atr1():
    return pd.Series(rma(tr(m1),14).values,index=(m1.t+60000).values)
A=atr1()
rs=R.index.values*900000
mins=range(2,13)
P=np.array([np.sign(px.reindex(rs+k*60000).values-R.o.values) for k in mins])
Z=np.array([np.abs(px.reindex(rs+k*60000).values-R.o.values)/A.reindex(rs+k*60000).values for k in mins])
V={c:np.array([SIG[c].reindex(rs+k*60000).values for k in mins]) for c in cand}
y=np.sign(R.c-R.o).values
combos=[()]+[c for n in (1,2,3,4,5) for c in itertools.combinations(cand,n)]
def first(combo,z):
    ok=(P!=0)&(Z>=z)
    for c in combo: ok&=V[c]==P
    has=ok.any(0); i=ok.argmax(0); side=P[i,np.arange(len(i))]
    return has,i,side
print('combo, min distance (ATRs) | Jun-Sep calls/win/min | Oct-Dec calls/win/min')
res=[]
for z in (0,1,2):
  for c in combos:
    has,i,side=first(c,z); o=[]
    for m in (rs<split, rs>=split):
        k=has&m&(y!=0); o+= [k.sum(), np.mean(side[k]==y[k])*100, np.mean(np.array(list(mins))[i[k]])]
    res.append((z,c,o))
for z,c,o in res:
    if len(c) in (0,5) or c in [('UTBot 1m',),('UTBot 5m',),('WaveTrend 1m',),('SuperTrend 1m',),('Squeeze 1m',),('UTBot 1m','WaveTrend 1m'),('UTBot 5m','WaveTrend 1m'),('UTBot 1m','UTBot 5m','WaveTrend 1m')]:
        print(z,'+'.join(c) or 'price side only','| %d %.1f%% m%.1f | %d %.1f%% m%.1f'%tuple(o))
# money on recorded Kalshi asks
T=pd.concat([pd.read_csv(f) for f in sorted(glob.glob(ROOT+'/bot/live/ticks-*.csv'))]).drop_duplicates(['ticker','t']).sort_values('t')
rounds=T.groupby('closeTs').agg(strike=('strike','first'))
nxt=pd.Series(rounds.strike.values,index=rounds.index-900000)
win=np.sign(nxt.reindex(rounds.index)-rounds.strike).dropna()
print('\nkalshi rounds with result',len(win),'last',pd.to_datetime(rounds.index.max(),unit='ms'))
# drop frozen quotes (PROGRESS.md)
run=(T[['ticker','yesBid','yesAsk']]!=T[['ticker','yesBid','yesAsk']].shift()).any(axis=1).cumsum()
span=T.groupby(run).t.transform('max')-T.groupby(run).t.transform('min')
T=T[~((span>=8000)&(T.yesBid>=3)&(T.yesAsk<=97))]
grp={k:(g.t.values,g.yesAsk.values,g.noAsk.values) for k,g in T.groupby('closeTs')}
def money(c,z,lo=20,hi=80):
    out=[]
    for close,w in win.items():
        g=grp.get(close); 
        if g is None or w==0: continue
        start=close-900000; o=px.get(start)
        if o is None: continue
        for k in range(2,13):
            tt=start+k*60000
            if tt not in px.index: break
            d=px[tt]-o; s=np.sign(d)
            if s==0 or abs(d)/A[tt]<z or any(SIG.at[tt,n]!=s for n in c): continue
            j=np.searchsorted(g[0],tt+1000)
            if j>=len(g[0]) or g[0][j]-tt>5000: continue
            ask=(g[1] if s>0 else g[2])[j]
            if not (lo<=ask<=hi): continue
            p=ask/100; fee=np.ceil(7*p*(1-p))/100
            out.append((close,float(s==w),p,(s==w)-p-fee)); break
    a=np.array(out); h=len(a)//2
    return f'{len(a)} buys, won {a[:,1].mean()*100:.1f}%, paid {a[:,2].mean()*100:.0f}c, {a[:,3].mean()*100:+.1f}c each (halves {a[:h,3].mean()*100:+.1f} / {a[h:,3].mean()*100:+.1f}, se {a[:,3].std()/len(a)**.5*100:.1f})'
for z in (0,1,2):
    for c in [(),('UTBot 1m',),('WaveTrend 1m',),('UTBot 1m','WaveTrend 1m'),('UTBot 5m','WaveTrend 1m'),('UTBot 1m','UTBot 5m','WaveTrend 1m'),tuple(cand)]:
        print(z,'+'.join(c) or 'price side only','|',money(c,z))
