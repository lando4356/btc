// Run node observer.mjs with Node 22+. Read-only, no access to trading configuration.
import {predict} from './signal.mjs'
const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(10000),cache:'no-store'});if(!r.ok)throw Error('Feed unavailable');return r.json()}
const base='https://api.elections.kalshi.com/trade-api/v2/markets',time=()=>Date.now()/1000
async function poll(){
 const {markets}=await get(base+'?series_ticker=KXBTC15M&status=open&limit=100')
 const x=markets.find(a=>a.status==='active'&&Date.parse(a.open_time)<=Date.now()&&Date.now()<Date.parse(a.close_time))
 if(!x||!/^KXBTC15M-[A-Z0-9-]+$/.test(x.ticker))throw Error('No round')
 const m={ticker:x.ticker,valid:['greater','greater_or_equal'].includes(x.strike_type),strike:+x.floor_strike,start:Date.parse(x.open_time)/1000,end:Date.parse(x.close_time)/1000}
 const stamp=time()
 const [{orderbook_fp:b},spot]=await Promise.all([get(base+'/'+x.ticker+'/orderbook?depth=8'),get('https://api.exchange.coinbase.com/products/BTC-USD/ticker')])
 const rows=k=>b[k+'_dollars'].map(([price,size])=>({price:+price,size:+size}))
 return {ticker:m.ticker,...predict(m,{yes:rows('yes'),no:rows('no')},stamp,time(),+spot.price>0?Date.parse(spot.time)/1000:NaN)}
}
do{
 const result=await poll().catch(()=>({side:'WAIT',reason:'Feed unavailable'}))
 console.log(JSON.stringify({time:new Date(),...result}))
 if(process.argv.includes('--once'))break
 await new Promise(r=>setTimeout(r,4000))
}while(true)
