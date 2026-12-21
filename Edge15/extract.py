from forecast import *
def extract(markets,cache):
    rows=[]
    for m in markets:
        t=m['ticker'];start=ts(m['open_time'])
        if m['result'] not in ('yes','no') or m.get('status')!='finalized' or not m.get('settlement_ts') or ts(m['close_time'])!=start+900:continue
        for minute in POINTS:
            try:x=features(cache[t],start,minute)
            except (ValueError,KeyError,TypeError):continue
            rows.append(dict(ticker=t,start=start,settled=ts(m['settlement_ts']),minute=minute,x=x,y=int(m['result']=='yes')))
    return sorted(rows,key=lambda r:(r['start'],r['minute']))
if __name__=='__main__':
    markets=api('/markets',series_ticker='KXBTC15M',status='settled',limit=1000)['markets']
    cache={}
    for i in range(0,len(markets),20):
        batch=markets[i:i+20]
        data=api('/markets/candlesticks',market_tickers=','.join(m['ticker'] for m in batch),start_ts=ts(batch[-1]['open_time']),end_ts=ts(batch[0]['close_time']),period_interval=1)
        cache.update({m['market_ticker']:m['candlesticks'] for m in data['markets']})
        time.sleep(.35)
    Path('fresh-sample.json').write_text(json.dumps(extract(markets,cache)))
