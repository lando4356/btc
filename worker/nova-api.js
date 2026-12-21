// NOVA15 (/nova) data routes, from the owner's NOVA15-Live source (worker/index.template.js), served here under /nova/api/.
// Read-only public data: Kalshi's open KXBTC15M market (strike, odds), its order book and trades, settled rounds,
// Coinbase 1m candles, Bybit positioning, spot quotes and a same-origin spot stream fallback. No keys, no orders.
const mem=new Map();
const J=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const now=()=>Date.now()/1000; const slot=()=>Math.floor(now()/900)*900;const iso=t=>new Date(t*1000).toISOString().replace('.000Z','Z');
const arr=x=>typeof x==='string'?JSON.parse(x):x;
async function get(url,timeout=7500){const r=await fetch(url,{headers:{accept:"application/json","user-agent":"NOVA15-research/1.0"},signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error("HTTP "+r.status);return r.json()}
const KALSHI='https://api.elections.kalshi.com/trade-api/v2';
async function market(){
 const t=now(),start=slot(),cache=mem.get('kalshi');
 if(cache&&Date.now()-cache.at<2500&&cache.end>t)return cache;
 const data=await get(KALSHI+'/markets?series_ticker=KXBTC15M&status=open&limit=100');
 const matches=(data.markets||[]).filter(m=>String(m.ticker).startsWith('KXBTC15M-')&&Date.parse(m.open_time)/1000<=t&&Date.parse(m.close_time)/1000>t).sort((a,b)=>Date.parse(a.close_time)-Date.parse(b.close_time));
 const m=matches[0];if(!m) return {start,end:start+900,at:Date.now(),discoveryError:'No open KXBTC15M market'};
 const end=Date.parse(m.close_time)/1000;
 const out={start:end-900,end,ticker:m.ticker,eventTicker:m.event_ticker,exchangeIndex:Number.isInteger(Number(m.exchange_index))?Number(m.exchange_index):null,volume:Number(m.volume_fp??m.volume),openInterest:Number(m.open_interest_fp??m.open_interest),rulesPrimary:m.rules_primary,at:Date.now(),odds:{}};
 const strike=Number(m.floor_strike);if(Number.isFinite(strike)&&strike>0){out.strike=strike;out.strikeSource='Kalshi published floor strike'}
 for(const [side,key] of [['up','yes'],['down','no']]){
 const quote=(k)=>m[k+'_dollars']!=null?Number(m[k+'_dollars']):m[k]!=null?Number(m[k])/100:null;
 const bid=quote(key+'_bid'),ask=quote(key+'_ask');
 if(bid!==null&&ask!==null&&Number.isFinite(bid)&&Number.isFinite(ask)&&bid>=0&&ask>0&&ask<=1&&bid<=ask)out.odds[side]={bid,ask,at:Date.now()};
 }
 mem.set('kalshi',out);return out;
}
async function spot(source='coinbase'){
 const map={
 coinbase:()=>get('https://api.exchange.coinbase.com/products/BTC-USD/ticker',2500).then(x=>({source:'coinbase',price:Number(x.price),t:Date.parse(x.time)/1000})),
 krakenspot:()=>get('https://api.kraken.com/0/public/Ticker?pair=XBTUSD',2500).then(x=>({source:'krakenspot',price:Number(Object.values(x.result)[0].c[0]),t:now(),snapshot:true})),
 bitstamp:()=>get('https://www.bitstamp.net/api/v2/ticker/btcusd/',2500).then(x=>({source:'bitstamp',price:Number(x.last),t:Number(x.timestamp)})),
 binanceus:()=>get('https://api.binance.us/api/v3/ticker/price?symbol=BTCUSD',2500).then(x=>({source:'binanceus',price:Number(x.price),t:now(),snapshot:true}))
 };
 if(!Object.hasOwn(map,source))source='coinbase';const key='spot:'+source,c=mem.get(key);if(c&&Date.now()-c.at<1200)return c;
 const q=await map[source]();if(!(q.price>0&&Number.isFinite(q.t)&&Math.abs(q.t-now())<12))throw Error('Spot quote too old or unavailable');
 const v={quotes:[q],at:Date.now()};mem.set(key,v);return v;
}
// Read-only, same-origin SSE relay for mobile clients where external WebSockets fail.
async function streamSpot(source,signal){
 const endpoints={
 coinbase:{url:'https://advanced-trade-ws.coinbase.com',sub:{type:'subscribe',product_ids:['BTC-USD'],channel:'market_trades'}},
 bitstamp:{url:'https://ws.bitstamp.net/',sub:{event:'bts:subscribe',data:{channel:'live_trades_btcusd'}}},
 krakenspot:{url:'https://ws.kraken.com/v2',sub:{method:'subscribe',params:{channel:'trade',symbol:['BTC/USD'],snapshot:false}}},
 binanceus:{url:'https://stream.binance.us:9443/ws/btcusd@trade'}
 };
 const endpoint=endpoints[source];if(!endpoint)return J({error:'Unknown stream source'},400);
 const upstream=await fetch(endpoint.url,{headers:{Upgrade:'websocket'},signal:AbortSignal.timeout(5000)});
 const ws=upstream.webSocket;if(!ws)throw Error('Upstream stream unavailable: HTTP '+upstream.status);
 const encoder=new TextEncoder();let stopped=false,beat,limit,controller;
 const finish=()=>{if(stopped)return;stopped=true;clearInterval(beat);clearTimeout(limit);try{ws.close(1000,'Relay finished')}catch{}try{controller.close()}catch{}};
 const output=new ReadableStream({start(c){controller=c;
 const emit=(data)=>{if(!stopped)try{c.enqueue(encoder.encode('data: '+JSON.stringify(data)+'\n\n'))}catch{finish()}};
 const quote=(price,t)=>{price=Number(price);t=Number(t);if(price>0&&Number.isFinite(t)&&Math.abs(now()-t)<12)emit({source,price,t})};
 ws.addEventListener('message',e=>{try{const d=JSON.parse(e.data);
 if(source==='coinbase'&&d.channel==='market_trades'){for(const e of d.events||[])if(e.type==='update')for(const x of e.trades||[])if(x.product_id==='BTC-USD')quote(x.price,Date.parse(x.time)/1000);}
 else if(source==='bitstamp'&&d.event==='trade'&&d.channel==='live_trades_btcusd')quote(d.data.price,Number(d.data.microtimestamp)/1e6);
 else if(source==='krakenspot'&&d.channel==='trade'&&d.type==='update')for(const x of d.data||[])if(x.symbol==='BTC/USD')quote(x.price,Date.parse(x.timestamp)/1000);
 else if(source==='binanceus'&&d.e==='trade')quote(d.p,Number(d.T)/1000);
 }catch{}});
 ws.addEventListener('close',finish);ws.addEventListener('error',finish);ws.accept();if(endpoint.sub)ws.send(JSON.stringify(endpoint.sub));
 c.enqueue(encoder.encode('retry: 1200\n: relay connected\n\n'));beat=setInterval(()=>{try{if(!stopped)c.enqueue(encoder.encode(': heartbeat\n\n'))}catch{finish()}},5000);
 limit=setTimeout(finish,55000);signal?.addEventListener('abort',finish,{once:true});
 },cancel(){finish()}});
 return new Response(output,{headers:{'content-type':'text/event-stream; charset=utf-8','cache-control':'no-cache, no-transform','x-accel-buffering':'no'}});
}
// Public, read-only Kalshi market depth and trade history.
async function marketDetails(ticker){
 if(!/^KXBTC15M-[A-Z0-9-]+$/.test(ticker))return null;
 const key='detail:'+ticker,c=mem.get(key);if(c&&Date.now()-c.at<3500)return c;
 const e=encodeURIComponent(ticker);
 const [book,trades]=await Promise.allSettled([get(KALSHI+'/markets/'+e+'/orderbook?depth=8',3500),get(KALSHI+'/markets/trades?ticker='+e+'&limit=30',3500)]);
 let out={ticker,at:Date.now(),book:null,trades:null};
 if(book.status==='fulfilled'){let x=book.value;const side=k=>{const fixed=x.orderbook_fp?.[k+'_dollars'],legacy=x.orderbook?.[k];const rows=Array.isArray(fixed)?fixed:Array.isArray(legacy)?legacy:null;return rows?rows.map(([p,n])=>({price:Number(p)/(fixed?1:100),size:Number(n)})).filter(v=>v.price>=0&&v.price<=1&&v.size>0).sort((a,b)=>b.price-a.price).slice(0,8):null};out.book={yes:side('yes'),no:side('no')}}
 if(trades.status==='fulfilled')out.trades=(trades.value.trades||[]).filter(x=>!x.ticker||x.ticker===ticker).map(x=>{const side=x.taker_side;const p=x[side+'_price_dollars']!=null?Number(x[side+'_price_dollars']):Number(x[side+'_price'])/100;return {side,price:p,size:Number(x.count_fp??x.count),at:Date.parse(x.created_time)}}).filter(x=>['yes','no'].includes(x.side)&&x.price>=0&&x.price<=1&&x.size>0&&Number.isFinite(x.at)).sort((a,b)=>b.at-a.at).slice(0,15);
 mem.set(key,out);if(mem.size>25)for(const k of mem.keys())if(k.startsWith('detail:')&&k!==key)mem.delete(k);return out;
}
async function settled(){
 let c=mem.get('settled');if(c&&Date.now()-c.at<30000)return c;
 const data=await get(KALSHI+'/markets?series_ticker=KXBTC15M&status=settled&limit=15');
 const rows=(data.markets||[]).filter(m=>String(m.ticker).startsWith('KXBTC15M-')&&['yes','no'].includes(m.result)&&Date.parse(m.close_time)<Date.now()).sort((a,b)=>Date.parse(b.close_time)-Date.parse(a.close_time)).slice(0,5).map(m=>{let strike=Number(m.floor_strike),v=Number(String(m.expiration_value??'').replace(/[$,]/g,''));return {ticker:m.ticker,close:Date.parse(m.close_time),side:m.result,strike:strike>0?strike:null,final:v>1000&&v<10000000&&(!strike||Math.abs(v-strike)<strike*.1)?v:null}});
 const out={rows,at:Date.now()};mem.set('settled',out);return out;
}
async function warmup(){
 const hit=mem.get('warm');if(hit&&Date.now()-hit.at<45000)return hit;
 const end=Math.floor(now()/60)*60,start=end-120*60;
 let rows=await get('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start='+encodeURIComponent(iso(start))+'&end='+encodeURIComponent(iso(end)));
 rows=rows.filter(x=>x[0]+60<=end).sort((a,b)=>a[0]-b[0]).map(x=>({t:x[0]+60,p:x[4],o:x[3],h:x[2],l:x[1],v:x[5]}));let out={source:'Coinbase completed 1m closes',rows,at:Date.now()};mem.set('warm',out);return out;
}
async function positions(){
 const hit=mem.get('pos');if(hit&&Date.now()-hit.at<60000)return hit;
 const params='category=linear&symbol=BTCUSDT';
 let out={at:Date.now()};
 const a=await Promise.allSettled([get('https://api.bybit.com/v5/market/account-ratio?'+params+'&period=15min&limit=2'),get('https://api.bybit.com/v5/market/open-interest?'+params+'&intervalTime=15min&limit=2')]);
 try{let l=a[0].value.result.list.sort((x,y)=>Number(y.timestamp)-Number(x.timestamp));if(now()-Number(l[0].timestamp)/1000<=2700){out.long=Number(l[0].buyRatio);out.short=Number(l[0].sellRatio)}}catch{}
 try{let l=a[1].value.result.list.sort((x,y)=>Number(y.timestamp)-Number(x.timestamp));if(l.length>=2&&Number(l[0].timestamp)-Number(l[1].timestamp)===900000&&Number(l[1].openInterest)>0&&now()-Number(l[0].timestamp)/1000<=2700)out.oi=Number(l[0].openInterest)/Number(l[1].openInterest)-1}catch{}
 mem.set('pos',out);return out;
}
export async function novaApi(req, u) {
 const p = u.pathname.slice('/nova/api'.length);
 try {
 if(p==='/stream')return await streamSpot(u.searchParams.get('source')||'coinbase',req.signal);
 if(p==='/spot')return J(await spot(u.searchParams.get('source')||'coinbase'));
 if(p==='/details')return J(await marketDetails(u.searchParams.get('ticker')||''));
 if(p==='/settled')return J(await settled());
 if(p==='/market')return J(await market());
 if(p==='/warmup')return J(await warmup());
 if(p==='/positions')return J(await positions());
 return J({error:'Not found'},404);
 }catch(e){return J({error:String(e.message||e)},502)}
}
