'use strict';
// NOVA15 on this site (/nova): the owner's NOVA15-Live app.js with the live-feed / chart fixes and the Oracle + SCAN boxes he asked for.

const $=id=>document.getElementById(id), set=(id,v)=>{const e=$(id);if(e.textContent!==String(v))e.textContent=v}, N=()=>Date.now()/1000, slot=t=>Math.floor(t/900)*900, money=v=>v==null?'—':Number(v).toLocaleString('en-US',{style:'currency',currency:'USD'}), pct=v=>v==null?'—':(v*100).toFixed(1)+'%', cent=v=>v==null?'—':(v*100).toFixed(0)+'¢', compact=v=>v==null?'—':'$'+Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(v), finite=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(+v)?+v:null, time=t=>new Date(t*1000).toISOString().slice(11,16);
const prices={}, hist={coinbase:[],bitstamp:[],krakenspot:[],binanceus:[],bybit:[],kraken:[],okx:[]}, status={}, minutes=new Map(), fastHist={}, MAX_FAST=10000;let market={},flow=[],position={},book={b:new Map(),a:new Map(),ts:0},manual=null,selected='coinbase',chosen=false,trained=null,round=slot(N()),lastOddsSocket=null,marketFailures=0,forecast=null,dirty=true,modelVol=null,clobKey='',lastMarketRound=null,autoLocked=false,settleLock=null,lastFrame=0;
const names={bitstamp:'Bitstamp BTC/USD',krakenspot:'Kraken spot BTC/USD',binanceus:'Binance.US spot BTC/USD',coinbase:'Coinbase BTC/USD',bybit:'Bybit BTCUSDT perpetual',kraken:'Kraken BTC perpetual',okx:'OKX BTC perpetual'};
function tick(k,p,t,mode='stream',hasEventTime=true,ohlc=null){
 p=finite(p);t=finite(t);let n=N(),prev=prices[k];
 if(p===null||p<=0||t===null||Math.abs(t-n)>30||prev&&t<prev.ts&&!(prev.mode!=='stream'&&mode==='stream'))return;
 if(mode==='rest'&&prev&&!prev.snapshot&&n-prev.at<3)return;
 if(mode==='relay'&&prev?.mode==='stream'&&n-prev.at<2)return;
 prices[k]={price:p,ts:t,at:n,snapshot:mode==='rest',hasEventTime,mode};
 let a=hist[k],sec=Math.floor(t);if(a.length&&a.at(-1)[0]>sec){}else if(a.length&&a.at(-1)[0]===sec)a[a.length-1]=[sec,p,mode];else a.push([sec,p,mode]);if(a.length>3700)a.splice(0,a.length-3700);
 let fast=fastHist[k]??(fastHist[k]=[]),bucket=Math.floor(n*10)/10;if(fast.length&&fast.at(-1)[0]===bucket)fast[fast.length-1]=[bucket,p];else fast.push([bucket,p]);if(fast.length>MAX_FAST+100)fast.splice(0,fast.length-MAX_FAST);
 if(k==='coinbase'){let minute=Math.floor(t/60)*60+60;minutes.set(minute,p);minuteAt.set(minute,t);if(minutes.size>250)for(let key of minutes.keys())if(key<n-10800)minutes.delete(key)}
 if(typeof recordCandle==='function')recordCandle(k,t,p,ohlc);dirty=true
}
const minuteAt=new Map(), candles={}, historicalCandles=new Map(), intervals=[5,15,60];let candleInterval=15,scaleKey='',scaleMin=null,scaleMax=null;
function recordCandle(k,t,p,ohlc){for(const step of intervals){const key=k+':'+step,m=candles[key]??(candles[key]=new Map()),bin=Math.floor(t/step)*step,prev=m.get(bin),o=ohlc?.o??p,h=ohlc?.h??p,l=ohlc?.l??p;if(prev){prev.h=Math.max(prev.h,h);prev.l=Math.min(prev.l,l);prev.c=p;prev.lt=t}else m.set(bin,{t:bin,o,h,l,c:p,ft:t,lt:t});if(m.size>800)m.delete(m.keys().next().value)}}
document.querySelectorAll('[data-bar]').forEach(b=>b.onclick=()=>{candleInterval=+b.dataset.bar;document.querySelectorAll('[data-bar]').forEach(x=>x.classList.toggle('active',x===b));scaleKey='';dirty=true});
let markers=[];try{markers=JSON.parse(localStorage.getItem('nova-chart-signals-v1')||'[]').filter(m=>m.round===round).slice(-100)}catch{}
let markState={candidate:null,since:0,marked:false,lastDir:null,lastAt:0},lastSignalRender='';
function confirmMark(state,dir,t){if(dir!==state.candidate){state.candidate=dir;state.since=t;state.marked=false}if(!dir||state.marked||t-state.since<1)return false;if(state.lastDir===dir&&t-state.lastAt<10)return false;state.marked=true;state.lastDir=dir;state.lastAt=t;return true}
function updateMarks(call,f,t){const dir=call.includes('UP / YES')?'LONG':call.includes('DOWN / NO')?'SHORT':null,k=f?.feed?Object.keys(prices).find(k=>prices[k]===f.feed):null;
 if(confirmMark(markState,dir&&market.ticker&&k?dir:null,t)&&f&&k){markers.push({round,t,price:f.feed.price,dir,k,p:dir==='LONG'?f.p:1-f.p});markers=markers.filter(x=>x.round===round).slice(-100);try{localStorage.setItem('nova-chart-signals-v1',JSON.stringify(markers))}catch{}dirty=true}
 const label=dir?dir==='LONG'?'▲ LONG / UP':'▼ SHORT / DOWN':call;set('chartSignal',label);$('chartSignal').className='signalflag '+(dir==='LONG'?'green':dir==='SHORT'?'red':'muted');
 const active=markers.filter(m=>m.round===round&&m.k===selected),key=selected+':'+active.length+':'+(active.at(-1)?.t||0);set('chartCount',active.length+' signals this round');if(key!==lastSignalRender){lastSignalRender=key;const el=$('signalHistory');el.replaceChildren();for(const m of active.slice(-4).reverse())rowInto(el,[new Date(m.t*1000).toISOString().slice(11,19),m.dir,money(m.price),pct(m.p)],['muted',m.dir==='LONG'?'green':'red','','']);if(!active.length){const n=document.createElement('small');n.textContent='No qualifying live signals plotted yet.';el.append(n)}}}
function clean(k,t=N()){let p=prices[k];return p&&t-p.at<(p.snapshot?5:4)&&Math.abs(t-p.ts)<(p.snapshot?12:6)?p:null}
function trade(k,p,q,side,t){p=finite(p);q=finite(q);if(p&&q&&p>0&&q>0&&['Buy','Sell'].includes(side)&&t>=N()-60){flow.push({k,t,n:p*q,side});tick(k,p,t)}}
const SOCKS=[]; // every page socket; wake() reopens a dead one at once (iPhone kills sockets while the page is in the background)
function socket(name,url,subscription,handler,ping=null){const S={ws:null,last:0,delay:1000,retry:null,kill:null};SOCKS.push(S);
 function connect(){clearTimeout(S.retry);S.retry=null;let ws,timer,watch;try{ws=new WebSocket(url)}catch(e){status[name]='unavailable';S.retry=setTimeout(connect,S.delay);return}S.ws=ws;const done=()=>{clearInterval(timer);clearInterval(watch)};S.kill=()=>{done();ws.onopen=ws.onclose=ws.onmessage=ws.onerror=null;try{ws.close()}catch(_){}};
 ws.onopen=()=>{status[name]='connected';S.delay=1000;S.last=N();watch=setInterval(()=>{if(N()-S.last>15)ws.close()},5000);ws.send(JSON.stringify(subscription));if(ping)timer=setInterval(()=>{if(ws.readyState===1)ws.send(typeof ping==='string'?ping:JSON.stringify(ping));},10000)};
 ws.onmessage=e=>{S.last=N();try{handler(JSON.parse(e.data))}catch(_){}};ws.onerror=()=>ws.close();
 ws.onclose=()=>{done();if(S.ws!==ws)return;S.ws=null;status[name]='reconnecting';S.delay=Math.min(30000,S.delay*1.7);S.retry=setTimeout(connect,S.delay)}}
 S.wake=()=>{if(S.ws&&S.ws.readyState===1&&N()-S.last<3)return;if(S.ws){S.kill();S.ws=null}S.delay=1000;connect()};connect();return S}
let workerStarted=false;
function applyTradeBatch(x){if(!hist[x.k]||!Number.isFinite(x.t))return;tick(x.k,x.p,x.t,'stream',true,x);
 for(const [side,n] of [['Buy',x.buy],['Sell',x.sell]])if(n>0)flow.push({k:x.k,t:x.t,n,side,count:side==='Buy'?x.buyCount:x.sellCount})
}
let feedWorker=null;try{const w=new Worker('/nova-feeds.js?v=2');feedWorker=w;workerStarted=true;w.onmessage=e=>{const d=e.data;if(d.type==='status')status[d.name]=d.s;else if(d.type==='batch')for(const x of d.a||[])applyTradeBatch(x)};w.onerror=()=>{status.worker='unavailable';w.terminate();workerStarted=false;feedWorker=null}}catch{status.worker='unavailable'}
// Coinbase BTC-USD on the page itself: Coinbase Exchange "matches", one message per trade the moment it prints (no 100 ms
// batching), plus a heartbeat every second so a quiet tape isn't mistaken for a dead socket. Coinbase reports the maker's
// side, so a "sell" maker is a taker buy. Trade ids are remembered so the gap filler below never counts a trade twice.
const cbSeen=new Set();function cbSeenAdd(id){cbSeen.add(id);if(cbSeen.size>8000)cbSeen.delete(cbSeen.values().next().value)}
socket('coinbase','wss://ws-feed.exchange.coinbase.com',{type:'subscribe',product_ids:['BTC-USD'],channels:['matches','heartbeat']},d=>{
 if((d.type==='match'||d.type==='last_match')&&d.product_id==='BTC-USD'){if(d.trade_id!=null){if(cbSeen.has(d.trade_id))return;cbSeenAdd(d.trade_id)}
  const side=d.side==='sell'?'Buy':'Sell';trade('coinbase',d.price,d.size,side,Date.parse(d.time)/1000);if(d.type==='match')oracleTrade(parseFloat(d.price),parseFloat(d.size),side==='Buy'?'buy':'sell')}});
socket('bybit','wss://stream.bybit.com/v5/public/linear',{op:'subscribe',args:['orderbook.50.BTCUSDT','tickers.BTCUSDT']},d=>{if(d.topic==='publicTrade.BTCUSDT'){for(let a of d.data||[])trade('bybit',a.p,a.v,a.S,+a.T/1000)}else if(d.topic==='orderbook.50.BTCUSDT'){if(d.type==='snapshot')book={b:new Map(),a:new Map(),ts:+d.ts/1000};if(!book.ts)return;for(let k of ['a','b'])for(let [p,q] of d.data?.[k]||[]){if(+q===0)book[k].delete(+p);else book[k].set(+p,+q)}book.ts=+d.ts/1000}else if(d.topic==='tickers.BTCUSDT'){if(d.data?.fundingRate!=null){position.funding=finite(d.data.fundingRate);position.fundingAt=N()}if(d.data?.openInterest!=null){position.openInterest=finite(d.data.openInterest);position.oiAt=N()}}},{op:'ping'});
socket('kraken','wss://futures.kraken.com/ws/v1',{event:'subscribe',feed:'ticker',product_ids:['PF_XBTUSD']},d=>{if(d.feed==='ticker'&&d.last)oPerp=parseFloat(d.last);if(d.feed==='ticker'&&d.product_id==='PF_XBTUSD'&&d.time){let t=+d.time;tick('kraken',d.last,t>1e11?t/1000:t)}});
socket('okx','wss://ws.okx.com:8443/ws/v5/public',{op:'subscribe',args:[{channel:'tickers',instId:'BTC-USDT-SWAP'}]},d=>{if(d.arg?.channel==='tickers')for(let x of d.data||[])tick('okx',x.last,+x.ts/1000)},'ping');
async function api(url,timeout=18000){let r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
const KALSHI='https://api.elections.kalshi.com/trade-api/v2';
function parseMarket(data){const t=N(),m=(data.markets||[]).filter(x=>String(x.ticker).startsWith('KXBTC15M-')&&Date.parse(x.open_time)/1000<=t&&Date.parse(x.close_time)/1000>t).sort((a,b)=>Date.parse(a.close_time)-Date.parse(b.close_time))[0];if(!m)return null;const end=Date.parse(m.close_time)/1000,o={start:end-900,end,ticker:m.ticker,eventTicker:m.event_ticker,volume:finite(m.volume_fp??m.volume),openInterest:finite(m.open_interest_fp??m.open_interest),rulesPrimary:m.rules_primary,odds:{}};if(finite(m.floor_strike)>0){o.strike=+m.floor_strike;o.strikeSource='Kalshi published floor strike'}for(const [side,k] of [['up','yes'],['down','no']]){let b=finite(m[k+'_bid_dollars']),a=finite(m[k+'_ask_dollars']);if(b===null&&m[k+'_bid']!=null)b=+m[k+'_bid']/100;if(a===null&&m[k+'_ask']!=null)a=+m[k+'_ask']/100;if(b!==null&&a!==null&&b>=0&&a>0&&a<=1&&b<=a)o.odds[side]={bid:b,ask:a,at:Date.now()}}return o}
async function discover(){if(document.hidden){setTimeout(discover,1000);return}try{let m;try{m=await api('/nova/api/market');if(!m.ticker)throw Error(m.discoveryError||'No market')}catch(e){m=parseMarket(await api(KALSHI+'/markets?series_ticker=KXBTC15M&status=open&limit=100'))}if(!m||m.end<=N()||!m.ticker)throw Error('No current Kalshi market');m.odds=Object.fromEntries(Object.entries(m.odds||{}).map(([k,q])=>[k,{...q,at:q.at/1000}]));market=m;status.market='connected';marketFailures=0}catch(e){marketFailures++;status.market='unavailable'}finally{setTimeout(discover,marketFailures?Math.min(15000,3000*marketFailures):5000)}}
const spotKeys=['coinbase','bitstamp','krakenspot','binanceus'];let relay=null,relaySource='',relayOpened=0,relayLast=0,relayRetry=0;
function stopRelay(){if(relay){relay.close();relay=null}relaySource=''}
function driveRelay(){if(document.hidden){stopRelay();return}const target=spotKeys.includes(selected)?selected:'coinbase',p=prices[target],t=N();
 if(p?.mode==='stream'&&clean(target,t)){stopRelay();status.relay='standby';return}
 if(relay&&relaySource!==target)stopRelay();
 if(relay&&t-Math.max(relayOpened,relayLast)>12){stopRelay();relayRetry=t+3;status.relay='reconnecting'}
 if(!relay&&t>=relayRetry&&typeof EventSource!=='undefined'){
 try{const es=new EventSource('/nova/api/stream?source='+encodeURIComponent(target));relay=es;relaySource=target;relayOpened=t;relayLast=0;status.relay='connecting';
 es.onopen=()=>{if(relay===es){relayOpened=N();status.relay='connected'}};
 es.onmessage=e=>{if(relay!==es)return;try{const q=JSON.parse(e.data);if(q.source!==target)return;relayLast=N();tick(q.source,q.price,q.t,'relay',true);status.relay='connected'}catch{}};
 es.onerror=()=>{if(relay===es){stopRelay();relayRetry=N()+3;status.relay='reconnecting'}};
 }catch(e){relayRetry=t+5;status.relay='unavailable'}
 }}
setInterval(driveRelay,1000);

async function spotFallback(){if(document.hidden){setTimeout(spotFallback,1500);return}
 const target=spotKeys.includes(selected)?selected:'coinbase',p=prices[target];
 try{if(!clean(target)||p?.snapshot||N()-p.at>2){
   let r;try{r=await api('/nova/api/spot?source='+target,3500)}catch(e){
    if(target!=='coinbase')throw e;
    const raw=await api('https://api.exchange.coinbase.com/products/BTC-USD/ticker',2500);r={quotes:[{source:'coinbase',price:+raw.price,t:Date.parse(raw.time)/1000}]}
   }
   for(const q of r.quotes||[])if(hist[q.source]&&Math.abs(N()-q.t)<12)tick(q.source,q.price,q.t,'rest',!q.snapshot);
   status.rest='connected';
 }else status.rest='standby'}catch(e){status.rest='unavailable'}
 finally{setTimeout(spotFallback,1500)}
}
async function warmup(){if(document.hidden){setTimeout(warmup,2000);return}try{let w=await api('/nova/api/warmup');for(let a of w.rows||[])if(a.t<=N()&&a.p>0){minutes.set(a.t,a.p);if([a.o,a.h,a.l,a.p].every(Number.isFinite))historicalCandles.set(a.t-60,{t:a.t-60,o:a.o,h:a.h,l:a.l,c:a.p})}status.warmup='connected'}catch(e){status.warmup='unavailable'}setTimeout(warmup,60000)}
async function positions(){if(document.hidden){setTimeout(positions,2000);return}try{let p=await api('/nova/api/positions');Object.assign(position,p);status.position='connected'}catch(e){status.position='unavailable'}setTimeout(positions,65000)}
fetch('/nova-model.json').then(r=>r.json()).then(m=>{trained=m;set('acc',pct(m.test.selected.accuracy));set('acc5',pct(m.by_left['5'].accuracy));set('training',m.trained_data.bars.toLocaleString())}).catch(()=>{});
discover();warmup();positions();spotFallback();
let detail=null,results=null;
async function detailsPoll(){if(document.hidden){setTimeout(detailsPoll,1000);return}const ticker=market.ticker;try{if(ticker){const d=await api('/nova/api/details?ticker='+encodeURIComponent(ticker),5000);if(d?.ticker===market.ticker){detail=d;renderDepth()}}}catch{}setTimeout(detailsPoll,10000)}
async function settledPoll(){if(document.hidden){setTimeout(settledPoll,2000);return}try{results=await api('/nova/api/settled',9000);renderResults()}catch{}setTimeout(settledPoll,35000)}
function rowInto(parent,values,classes=[]){const row=document.createElement('div');row.className='taperow';values.forEach((v,i)=>{const el=document.createElement('span');el.textContent=v;if(classes[i])el.className=classes[i];row.append(el)});parent.append(row)}
function renderDepth(){const b=$('kbook'),tr=$('ktape');b.replaceChildren();tr.replaceChildren();if(!detail||detail.ticker!==market.ticker)return;
 const num=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:2});
 for(let i=0;i<6;i++){let y=detail.book?.yes?.[i],n=detail.book?.no?.[i];if(y||n)rowInto(b,[y?cent(y.price):'—',y?num(y.size):'—',n?cent(n.price):'—',n?num(n.size):'—'],['green','','red',''])}
 for(const x of (detail.trades||[]).slice(0,8))rowInto(tr,[new Date(x.at).toISOString().slice(11,19),x.side.toUpperCase(),cent(x.price),num(x.size)],['muted',x.side==='yes'?'green':'red','','']);
}
function renderResults(){const p=$('ksettled');p.replaceChildren();for(const x of results?.rows||[])rowInto(p,[new Date(x.close).toISOString().slice(11,16)+' UTC',x.side.toUpperCase(),money(x.strike),money(x.final)],['muted',x.side==='yes'?'green':'red','',''])}
setTimeout(detailsPoll,1000);settledPoll();
function cdf(x){let sign=x<0?-1:1;let a=Math.abs(x)/Math.sqrt(2),t=1/(1+.3275911*a),erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-a*a);return .5*(1+sign*erf)}
function volatility(t){let end=Math.floor(t/60)*60,returns=[];for(let k=end-59*60;k<=end;k+=60){let p=minutes.get(k),q=minutes.get(k-60);if(p>0&&q>0)returns.push(Math.log(p/q));else return {vol:trained?.vol_prior_1m,source:'15-day historical prior'}}let avg=returns.reduce((a,b)=>a+b,0)/returns.length,v=Math.sqrt(returns.reduce((a,b)=>a+(b-avg)**2,0)/(returns.length-1));return {vol:v>0?v:trained?.vol_prior_1m,source:v>0?'60 fresh completed spot minutes':'15-day historical prior'}}
// Equal-time, one-second spot samples. Never manufacture missing official index values.
function lastMinute(samples,t,end,mark,maxGap=3){
 const start=end-60,elapsed=Math.max(0,Math.min(60,Math.floor(t-start))),remaining=60-elapsed;
 let cursor=0,last=null,sum=0,count=0,direct=0,carried=0,snapshots=0;
 for(let i=0;i<elapsed;i++){const sec=start+i;while(cursor<samples.length&&samples[cursor][0]<=sec)last=samples[cursor++];if(last&&sec-last[0]<=maxGap){sum+=last[1];count++;if(last[0]!==sec)carried++;else if(last[2]==='rest')snapshots++;else direct++}}
 return {elapsed,remaining,count,sum,direct,carried,snapshots,mean:count?sum/count:null,projected:count===elapsed&&mark>0?(sum+remaining*mark)/60:null}
}
function spotSource(t){if(settleLock)return clean(settleLock,t)?settleLock:null;return (spotKeys.includes(selected)&&clean(selected,t))?selected:spotKeys.find(k=>clean(k,t))}
function settlementView(t){const end=market.end||round+900,left=end-t,k=spotSource(t),mark=k?prices[k].price:null;if(left<=60&&left>0&&k&&!settleLock)settleLock=k;
 if(!k||left>60||left<=0)return {left,k,elapsed:Math.max(0,Math.min(60,Math.floor(60-left))),count:0,mean:null,projected:null,needed:null};
 const a=lastMinute(hist[k],t,end,mark,prices[k].snapshot?4:3),strike=market.strike||manual?.strike;
 return {...a,left,k,needed:strike&&a.count===a.elapsed&&a.remaining>0?(strike*60-a.sum)/a.remaining:null}
}
function settlementMath(settle,strike,mark){
 if(!strike||!settle||settle.left>60||settle.projected==null||settle.count!==settle.elapsed||!mark)return null;
 const rounded=Math.round((settle.projected+1e-9)*100)/100,margin=rounded-strike,required=settle.remaining>0?(strike*60-settle.sum)/settle.remaining:null;
 return {rounded,margin,required,side:rounded>=strike?'YES':'NO',remainingGap:required===null?null:required-mark}
}
function pressure(buyShare){if(buyShare==null||!Number.isFinite(buyShare))return {label:'WAIT · no trades',color:'muted'};if(buyShare>=.52)return {label:'↑ UP pressure',color:'green'};if(buyShare<=.48)return {label:'↓ DOWN pressure',color:'red'};return {label:'↔ MIXED pressure',color:'muted'}}
function entryLabel(f,left,officialStrike,live){
 if(left<=0)return 'WAIT · round closed';
 if(left<=60)return 'WAIT · settlement proxy only';
 if(!officialStrike)return 'WAIT · official strike missing';
 if(!live||live.snapshot)return 'WAIT · live stream required';
 if(!f)return 'WAIT · data missing';
 return f.p>=.65?'LONG ↑ UP / YES bias':f.p<=.35?'SHORT ↓ DOWN / NO bias':'WAIT · mixed';
}
function estimate(t,settle){let k=settle.k||spotSource(t),oracle=k&&clean(k,t),strike=market.strike||manual?.strike,left=(market.end||round+900)-t;if(!oracle||!strike||left<=0||!trained)return null;let v=volatility(t);if(!v.vol)return null;modelVol=v;
 // Brownian arithmetic proxy: variance of final-minute average before the window,
 // and variance of the remaining integrated price conditional on accumulated samples inside it.
 let mu=oracle.price,sd;
 if(left>60)sd=oracle.price*v.vol*Math.sqrt((left-60)/60+1/3);
 else{if(settle.projected===null||settle.count!==settle.elapsed)return null;mu=settle.projected;sd=oracle.price*v.vol*Math.pow(Math.max(.001,settle.remaining/60),1.5)/Math.sqrt(3)}
 // Proxy/index basis error is unknown: leave a conservative floor, especially near expiry.
 sd=Math.max(5,sd);
 return {p:cdf((mu-strike)/sd),price:mu,lo:mu-1.28155*sd,hi:mu+1.28155*sd,vol:v.vol,source:v.source,left,feed:oracle,sd}}
$('setStrike').onclick=()=>{let n=finite($('manual').value);if(n&&n>0){manual={start:round,strike:n};$('manual').value='';dirty=true}};
function choose(k){selected=k;document.querySelectorAll('[data-source]').forEach(b=>b.classList.toggle('active',b.dataset.source===k));dirty=true}document.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>{chosen=true;choose(b.dataset.source)});
function showPrice(){let p=prices[selected];if(!p){set('price','—');set('fresh','Waiting for feed');return}let received=Math.max(0,N()-p.at),age=Math.max(0,N()-p.ts);set('price',money(p.price));set('fresh',(clean(selected)?p.snapshot?'HTTP snapshot':p.mode==='relay'?'Server live stream':'WebSocket': 'STALE')+' · '+(p.hasEventTime?age.toFixed(1)+'s price age':received.toFixed(1)+'s since receipt (exchange age unknown)'))}
function refresh(){let t=N(),r=slot(t);if(r!==round){round=r;manual=null;market={};settleLock=null;markers=[];markState={candidate:null,since:0,marked:false,lastDir:null,lastAt:0};scaleKey='';if(lastOddsSocket){lastOddsSocket.onclose=null;lastOddsSocket.close();lastOddsSocket=null;clobKey=''}dirty=true}if(!chosen&&!autoLocked){let k=spotKeys.find(x=>clean(x,t));if(k){autoLocked=true;if(k!==selected)choose(k)}}let p=prices[selected],live=clean(selected,t);let strike=market.strike||manual?.strike;let left=Math.max(0,(market.end||round+900)-t),s=Math.ceil(left);set('timer',String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'));$('timerBar').style.width=100*left/900+'%';set('utc',time(round)+' UTC');set('status',live?(p.snapshot?'REST · ':p.mode==='relay'?'RELAY · ':'LIVE · ')+selected.toUpperCase():'FEED WAIT');$('status').className='status '+(live?'green':'gold');set('sourceLabel',names[selected]);set('price',money(p?.price));showPrice();set('strike',money(strike));set('strikeSource',market.strike?market.strikeSource:manual?'MANUAL · unverified':'Not yet available');set('diff',['coinbase','bitstamp','krakenspot','binanceus'].includes(selected)&&live&&strike?((live.price-strike)>=0?'+':'−')+money(Math.abs(live.price-strike)):'—');const l=$('marketLink');l.hidden=!market.ticker;if(market.ticker)l.href='https://kalshi.com/markets/kxbtc15m/btc-15-min/'+String(market.eventTicker||market.ticker).toLowerCase();set('marketStatus',!market.ticker?'Discovering the current market':market.strike?'Official market strike received':'Market found · official strike unavailable');
let odds=market.odds||{},up=odds.up&&t-odds.up.at<20?odds.up:null,down=odds.down&&t-odds.down.at<20?odds.down:null;set('up',cent(up?.ask));set('down',cent(down?.ask));set('upBid',up?'Bid '+cent(up.bid):'Live ask unavailable');set('downBid',down?'Bid '+cent(down.bid):'Live ask unavailable');
let settle=settlementView(t);$('settlementPanel').classList.toggle('finalminute',settle.left<=60&&settle.left>0);set('settlePhase',settle.left>60?'Starts in '+Math.ceil(settle.left-60)+'s':settle.left>0?'FINAL 60s · '+Math.ceil(settle.left)+'s left':'Round ended');set('settleAvg',money(settle.mean));set('settleProjected',money(settle.projected));set('settleNeeded',money(settle.needed));let m=settlementMath(settle,strike,settle.k?prices[settle.k]?.price:null);set('settleCoverage',settle.left>60?'Collecting live ticks before final minute':(settle.count||0)+' / '+settle.elapsed+' elapsed seconds covered · '+(settle.direct||0)+' stream, '+(settle.snapshots||0)+' snapshot, '+(settle.carried||0)+' carried'+(settle.k?' · '+names[settle.k]:' · no fresh feed'));set('settleMargin',m?(m.margin>=0?'+':'−')+money(Math.abs(m.margin)):'—');set('settleDirection',m?m.side==='YES'?'↑ UP / YES (proxy)':'↓ DOWN / NO (proxy)':'WAIT · incomplete average');$('settleDirection').className='value '+(m?.side==='YES'?'green':m?.side==='NO'?'red':'muted');set('settleFormula',m?'('+settle.elapsed+'s × '+money(settle.mean)+' + '+settle.remaining+'s × '+money(prices[settle.k].price)+') ÷ 60 = '+money(settle.projected)+' (proxy, rounded to cents)':'The last 60 seconds count equally. A late price crossing alone does not decide the result.');$('settleProgress').style.width=100*settle.elapsed/60+'%';set('settleRule',market.rulesPrimary||'Settlement reference: Kalshi’s specified 60-second index average. Spot prices are only a proxy; official index and result may differ.');forecast=estimate(t,settle);let f=forecast;const late=settle.left<=60,call=entryLabel(f,settle.left,market.strike,f?.feed);set('prob',late?'—':pct(f?.p));set('signal',call);updateMarks(call,f,t);$('signal').className='value '+(call.includes('UP / YES')?'green':call.includes('DOWN / NO')?'red':'muted');set('downProb',!late&&f?'NO '+pct(1-f.p):'—');$('probbar').style.display=late?'none':'';$('probbar').style.width=100*(f?.p??.5)+'%';set('modelStatus',late?'Final-minute projection below · no verified reference-index feed':f?'Spot proxy · '+f.source+(manual&&!market.strike?' · manual strike':''):'Awaiting fresh spot and Kalshi strike');set('range',!late&&f?money(f.lo)+' – '+money(f.hi):'—');set('edge',!late&&f&&up&&down?((f.p-up.ask)*100).toFixed(1)+' / '+((1-f.p-down.ask)*100).toFixed(1)+'¢':'—');set('modelVol',modelVol?'Volatility '+(modelVol.vol*100).toFixed(3)+'% / min':'Volatility —');
flow=flow.filter(x=>x.t>=t-300);let b=0,a=0;let flow60=flow.filter(x=>x.t>=t-60);for(let q of flow60){if(q.side==='Buy')b+=q.n;else a+=q.n}let sh=b+a?b/(b+a):null;let fp=pressure(sh);set('flow',fp.label);$('flow').className='value '+fp.color;set('flowBuyPct',sh==null?'—':pct(sh)+' buy');set('flowSellPct',sh==null?'—':pct(1-sh)+' sell');$('flowbar').style.width=100*(sh??.5)+'%';set('buy',flow60.length?compact(b):'—');set('sell',flow60.length?compact(a):'—');set('flowSample',flow60.length?flow60.reduce((sum,x)=>sum+(x.count||1),0).toLocaleString()+' trade events · aggregated USD/USDT':'Waiting for trades');
let perps=flow.filter(x=>x.k==='bybit'),pb=0,ps=0;for(const x of perps)x.side==='Buy'?pb+=x.n:ps+=x.n;let perpShare=pb+ps?pb/(pb+ps):null,pp=pressure(perpShare);set('perp5',pp.label);$('perp5').className=pp.color;set('perpPct',perpShare==null?'—':pct(perpShare)+' buy / '+pct(1-perpShare)+' sell');set('flowConsensus',sh==null||perpShare==null?'WAIT · incomplete flow':fp.color===pp.color&&fp.color!=='muted'?fp.color==='green'?'Both flows favor UP':'Both flows favor DOWN':'Mixed flows · no clear direction');$('flowConsensus').className=fp.color===pp.color&&fp.color!=='muted'?fp.color:'muted';let prev=minutes.get(Math.floor((t-3600)/60)*60),cb=clean('coinbase',t);set('hourMove',prev&&cb?pct(cb.price/prev-1):'—');set('distVol',f&&f.sd&&strike?(Math.abs(f.price-strike)/f.sd).toFixed(2)+'×':'—');set('kalshiVol',Number.isFinite(market.volume)?market.volume.toLocaleString():'—');set('kalshiOI',Number.isFinite(market.openInterest)?market.openInterest.toLocaleString():'—');if(detail&&detail.ticker===market.ticker){set('depthAge','Snapshot '+Math.floor((Date.now()-detail.at)/1000)+'s old');if(Date.now()-detail.at>20000){$('kbook').replaceChildren();$('ktape').replaceChildren();set('depthAge','STALE · awaiting refresh')}}else{$('kbook').replaceChildren();$('ktape').replaceChildren();set('depthAge','Waiting for current market')}set('long',pct(position.long));set('oi',pct(position.oi));set('funding',position.fundingAt&&t-position.fundingAt<120?(position.funding*100).toFixed(4)+'%':'—');let bid=0,ask=0;if(t-book.ts<5){for(let [p,q] of [...book.b].sort((a,b)=>b[0]-a[0]).slice(0,25))bid+=p*q;for(let [p,q] of [...book.a].sort((a,b)=>a[0]-b[0]).slice(0,25))ask+=p*q}set('depth',bid+ask?pct(bid/(bid+ask)):'—');
let feed=$('feeds');if(!feed.children.length)for(let k of ['coinbase','bitstamp','krakenspot','binanceus','bybit','kraken','okx','market','relay','rest','warmup','position']){let s=document.createElement('span');s.className='tag';s.id='f_'+k;feed.append(s)}for(let e of feed.children){let k=e.id.slice(2),ok=clean(k,t)||(['market','relay','rest','warmup','position'].includes(k)&&status[k]==='connected');e.className='tag '+(ok?'live':'');e.textContent=k.toUpperCase()+' '+(ok?'LIVE':status[k]||'WAIT')}
if(f&&t-round>=60&&t-round<840){const minute=Math.floor(t/60);try{let log=JSON.parse(localStorage.getItem('nova-checkpoints')||'[]');if(!log.length||log[log.length-1].minute!==minute){log.push({minute,round,at:t,prob:f.p,strike,source:f.source,manual:!!manual&&!market.strike});localStorage.setItem('nova-checkpoints',JSON.stringify(log.slice(-2000)))}}catch(_){}}
dirty=true}
const canvas=$('canvas'),ctx=canvas.getContext('2d');new ResizeObserver(()=>dirty=true).observe(canvas);
const FP={bg:'#fff',fg:'#000',odd:'#eaeaea',grid:'rgba(0,0,0,.2)',bull:'#26a69a',bear:'#ef5350',vbull:'#92d2cc',vbear:'#f7a9a7',cross:'rgba(0,0,0,.44)',legBg:'rgba(102,102,102,.67)',legTx:'#ddd'};
// Chart renderer adapted from the owner's Claude Code PR #108 (one-finplot).
// Data comes from NOVA's selected exchange, not the old Claude bot or its endpoints.
const cv=canvas,cx=ctx;let XH=null,chartMode='both';const FN='600 12.5px -apple-system,sans-serif',FB='bold 12.5px -apple-system,sans-serif';
{const plot=$('plot'),open=()=>{plot.classList.add('full');document.body.classList.add('chartfull');dirty=true},close=()=>{plot.classList.remove('full');document.body.classList.remove('chartfull');dirty=true};$('fsOpen').onclick=open;$('fsClose').onclick=close;addEventListener('resize',()=>{dirty=true})}
cv.addEventListener('pointerdown',e=>{const r=cv.getBoundingClientRect();XH={x:e.clientX-r.left,y:e.clientY-r.top};dirty=true});
cv.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'&&!e.buttons)return;const r=cv.getBoundingClientRect();XH={x:e.clientX-r.left,y:e.clientY-r.top};dirty=true});
cv.addEventListener('pointerleave',()=>{XH=null;dirty=true});
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{chartMode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x===b));dirty=true});
const f0=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:0}),f2=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),sg=n=>(n>=0?'+':'−')+f0(Math.abs(n)),usdK=n=>Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(n);
function plotTwap(samples,from,end){
 const out=[],q=[];let sum=0,i=0,last=null;
 for(let sec=Math.floor(from)-60;sec<=Math.floor(end);sec++){while(i<samples.length&&samples[i][0]<=sec)last=samples[i++];
  while(q.length&&q[0][0]<=sec-60)sum-=q.shift()[1];
  if(last&&sec-last[0]<=3){q.push([sec,last[1]]);sum+=last[1]}
  if(sec>=from&&q.length===60)out.push({t:sec,tw:sum/60})
 }return out
}
function draw(){ // Claude's finplot renderer with NOVA mobile data adapter
  if(!dirty)return;dirty=false;
  const dpr=Math.min(3,window.devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);
  const tms=Date.now(),t=tms/1000,r=market.end?market.end-900:round,P=900,FINAL=60,CS=candleInterval;
  const windowSeconds=CS===60?900:CS===15?300:180,x0=Math.max(r,t-windowSeconds),x1=Math.max(x0+Math.min(60,windowSeconds),Math.min(r+P,t+8)),axW=W<450?92:100,pw=W-axW,ph=Math.round(H*.76),vTop=ph+3,vH=H-vTop-21,X=s=>(s-x0)/(x1-x0)*pw,Xi=x=>x0+x/pw*(x1-x0);
  const OB=new Map();if(selected==='coinbase'&&CS===60)for(const [k,c] of historicalCandles)if(k+CS>=x0&&k<=x1)OB.set(k*1000,c);
  for(const [k,c] of candles[selected+':'+CS]||[])if(k+CS>=x0&&k<=x1)OB.set(k*1000,c);
  const px=prices[selected],raw=(fastHist[selected]||[]).filter(q=>q[0]>=x0-3&&q[0]<=x1),leadPts=raw.map(q=>({t:q[0]*1000,v:q[1]}));
  if(px&&leadPts.length===0&&px.at>=x0&&px.at<=x1)leadPts.push({t:px.at*1000,v:px.price});
  const secs=plotTwap(hist[selected]||[],x0,t),lead=leadPts.at(-1)?.v??null,twLatest=secs.at(-1)?.tw??null,K=spotKeys.includes(selected)?(market.strike||manual?.strike):null,E={K,tw:twLatest};
  const buckets=new Map();for(const q of flow){if(q.t<x0||q.t>t)continue;const key=Math.floor(q.t/5)*5000,b=buckets.get(key)||{b:0,s:0};b[q.side==='Buy'?'b':'s']+=q.n;buckets.set(key,b)}
  const calls=markers.filter(m=>m.round===round&&m.k===selected).map(m=>({at:m.t*1000,px:m.price,side:m.dir==='LONG'?'UP':'DOWN'}));
  const S={leadPts,secs,lead,buckets,calls,cd:null};$('empty').hidden=leadPts.length>0||OB.size>0;
  // panels: price (white), volume (finplot's odd-plot grey), time axis strip
  cx.fillStyle=FP.bg;cx.fillRect(0,0,W,H);cx.fillStyle=FP.odd;cx.fillRect(0,vTop,pw,vH);
  const cs=[];for(const [k,c] of OB){const s=k/1000;if(s+CS>=x0&&s<=x1)cs.push([s,c])}
  const lp=S.leadPts.filter(q=>q.t/1000>=x0-3),tw=S.secs.filter(q=>q.t>=x0&&q.tw!=null);
  const vals=lp.map(q=>q.v).concat(tw.map(q=>q.tw));for(const [,c] of cs)vals.push(c.h,c.l);if(E.K!=null)vals.push(E.K);
  cx.font=FN;
  if(!vals.length){cx.fillStyle='#555';cx.font='13px -apple-system';cx.fillText('Connecting…',10,20);return}
  let lo=Math.min(...vals),hi=Math.max(...vals);const pad=Math.max((hi-lo)*0.12,6),sk=selected+':'+CS+':'+round;if(sk!==scaleKey||scaleMin==null){scaleKey=sk;scaleMin=Math.floor((lo-pad)/10)*10;scaleMax=Math.ceil((hi+pad)/10)*10}else{if(lo<scaleMin+1)scaleMin=Math.floor((lo-pad)/10)*10;if(hi>scaleMax-1)scaleMax=Math.ceil((hi+pad)/10)*10}lo=scaleMin;hi=scaleMax;
  const Y=p=>ph-(p-lo)/(hi-lo)*ph,Yi=y=>lo+(ph-y)/ph*(hi-lo);
  // grid + axes (finplot: thin black grid at 20%, numbers on the right, times at the bottom)
  cx.strokeStyle=FP.grid;cx.lineWidth=1;cx.fillStyle=FP.fg;
  const step=Math.pow(10,Math.floor(Math.log10((hi-lo)/4)));const st=[1,2,5,10].map(k=>k*step).find(k=>(hi-lo)/k<=5)||step*10;
  for(let p=Math.ceil(lo/st)*st;p<hi;p+=st){const yy=Math.round(Y(p))+.5;cx.globalAlpha=.25;cx.beginPath();cx.moveTo(0,yy);cx.lineTo(pw,yy);cx.stroke();cx.globalAlpha=1;if(![E.K,S.lead,E.tw].some(v=>v!=null&&Math.abs(Y(v)-yy)<16))cx.fillText(f0(p),pw+5,yy+4.5)}
  for(let s=Math.ceil(x0/(x1-x0<120?15:60))*(x1-x0<120?15:60);s<=x1;s+=(x1-x0<120?15:60)){const xx=Math.round(X(s))+.5;cx.globalAlpha=s===r?.6:.25;cx.strokeStyle=s===r?'#b08800':FP.grid;cx.beginPath();cx.moveTo(xx,0);cx.lineTo(xx,vTop+vH);cx.stroke();cx.globalAlpha=1;
    const d=new Date(s*1000);cx.fillStyle='#333';cx.fillText(`${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}`,xx-15,H-4)}
  cx.strokeStyle=FP.fg;cx.globalAlpha=.6;cx.beginPath();cx.moveTo(pw+.5,0);cx.lineTo(pw+.5,vTop+vH);cx.moveTo(0,vTop+vH+.5);cx.lineTo(pw,vTop+vH+.5);cx.stroke();cx.globalAlpha=1;
  {const xx=Math.round(X(r+P-FINAL))+.5;cx.strokeStyle='rgba(176,136,0,.35)';cx.setLineDash([2,3]);cx.beginPath();cx.moveTo(xx,0);cx.lineTo(xx,ph);cx.stroke();cx.setLineDash([])} // the last 45 s
  // candles: hollow up, solid down, 1px wicks (finplot)
  const bw=Math.max(2,(X(CS)-X(0))*0.78);
  if(chartMode==='both')for(const [s,c] of cs){const xl=X(s)+(X(CS)-X(0)-bw)/2,xm=Math.round(xl+bw/2)+.5,up=c.c>=c.o,col=up?FP.bull:FP.bear;
    cx.strokeStyle=col;cx.lineWidth=Math.max(1.5,Math.min(3,bw/5));cx.beginPath();cx.moveTo(xm,Y(c.h));cx.lineTo(xm,Y(c.l));cx.stroke();cx.lineWidth=1;
    const yt=Y(Math.max(c.o,c.c)),yb=Y(Math.min(c.o,c.c)),hh=Math.max(1,yb-yt);
    cx.fillStyle=col;cx.fillRect(xl,yt,bw,Math.max(2,hh))}
  // price to beat (gold), 60s TWAP (cyan dashed), Fast Lead (green / black line)
  if(E.K!=null){const yy=Math.round(Y(E.K))+.5;cx.strokeStyle='#c99a00';cx.setLineDash([7,4]);cx.lineWidth=1.6;cx.beginPath();cx.moveTo(Math.max(0,X(r)),yy);cx.lineTo(pw,yy);cx.stroke();cx.setLineDash([]);cx.lineWidth=1}
  cx.strokeStyle='#00a6c7';cx.lineWidth=1.6;cx.setLineDash([5,3]);cx.beginPath();tw.forEach((q,i)=>{const xx=X(q.t+0.5),yy=Y(q.tw);i?cx.lineTo(xx,yy):cx.moveTo(xx,yy)});cx.stroke();cx.setLineDash([]);
  if(lp.length){const above=E.K!=null&&S.lead>=E.K;cx.strokeStyle=above?'#0a8f4e':'#111';cx.lineWidth=chartMode==='both'?2.2:2.8;cx.globalAlpha=chartMode==='both'?.85:1;cx.lineJoin='round';cx.lineCap='round';cx.beginPath();
    lp.forEach((q,i)=>{const xx=X(q.t/1000),yy=Y(q.v);if(i&&q.t-lp[i-1].t<=5000)cx.lineTo(xx,yy);else cx.moveTo(xx,yy)});cx.stroke();cx.lineWidth=1;cx.globalAlpha=1;
    cx.fillStyle=cx.strokeStyle;cx.beginPath();cx.arc(X(lp.at(-1).t/1000),Y(S.lead),4.5,0,7);cx.fill()}
  if(S.lead!=null&&E.tw!=null){const xx=X(lp.at(-1).t/1000)+6,a=Y(S.lead),b=Y(E.tw),g=S.lead-E.tw;cx.strokeStyle='rgba(0,0,0,.35)';cx.beginPath();cx.moveTo(xx,a);cx.lineTo(xx,b);cx.stroke();
    cx.fillStyle=g>=0?'#0a8f4e':'#c62828';cx.font=FB;cx.fillText('gap '+sg(g,0),Math.min(xx+3,pw-64),(a+b)/2+4);cx.font=FN}
  // right-axis value tags
  const tags=[];if(S.lead!=null)tags.push([Y(S.lead),f2(S.lead),E.K!=null&&S.lead>=E.K?'#0a8f4e':'#c62828','#fff']);if(E.tw!=null)tags.push([Y(E.tw),f0(E.tw),'#00a6c7','#fff']);if(E.K!=null)tags.push([Y(E.K),f0(E.K),'#e3b341','#1a1400']);
  tags.sort((a,b)=>a[0]-b[0]);for(let i=1;i<tags.length;i++)if(tags[i][0]-tags[i-1][0]<19)tags[i][0]=tags[i-1][0]+19;for(const g of tags)tag(g[1],Math.min(ph-9,Math.max(9,g[0])),g[2],g[3],pw);
  // the engine's calls
  for(const c of S.calls){const s=c.at/1000;if(s<x0||s>x1)continue;const xx=X(s),yy=Math.max(21,Math.min(ph-30,Y(c.px))),U=c.side==='UP';
    cx.fillStyle=U?FP.bull:FP.bear;cx.beginPath();if(U){cx.moveTo(xx,yy+6);cx.lineTo(xx-7,yy+18);cx.lineTo(xx+7,yy+18)}else{cx.moveTo(xx,yy-6);cx.lineTo(xx-7,yy-18);cx.lineTo(xx+7,yy-18)}cx.fill();
    cx.font=FB;cx.textAlign='center';cx.fillText(U?'LONG':'SHORT',xx,U?yy+31:yy-23);cx.textAlign='start';cx.font=FN}
  // volume panel: buy (green) / sell (red) per 5 s in finplot's volume colors, the round's CVD, whale prints
  const bk=[];for(const [k,b] of S.buckets){const s=k/1000;if(s>=x0&&s<=t)bk.push([s,b])}bk.sort((a,b)=>a[0]-b[0]);
  const mv=Math.max(1,...bk.map(([,b])=>Math.max(b.b,b.s))),mid=vTop+vH/2,vw=Math.max(1,X(5)-X(0)-1);
  for(const [s,b] of bk){const xx=X(s);const hb=b.b/mv*(vH/2-1),hs=b.s/mv*(vH/2-1);cx.fillStyle=FP.vbull;cx.fillRect(xx,mid-hb,vw,hb);cx.fillStyle=FP.vbear;cx.fillRect(xx,mid,vw,hs);
    cx.strokeStyle=FP.bull;cx.strokeRect(Math.round(xx)+.5,Math.round(mid-hb)+.5,Math.max(1,Math.round(vw)-1),Math.max(0,Math.round(hb)-1));cx.strokeStyle=FP.bear;cx.strokeRect(Math.round(xx)+.5,Math.round(mid)+.5,Math.max(1,Math.round(vw)-1),Math.max(0,Math.round(hs)-1))}
  let cum=0;const cp=[];for(const [s,b] of bk){if(s<r)continue;cum+=b.b-b.s;cp.push([s+5,cum])}
  if(cp.length>1){const m=Math.max(1,...cp.map(x=>Math.abs(x[1])));cx.strokeStyle='#6a1b9a';cx.lineWidth=1.4;cx.beginPath();cp.forEach(([s,v],i)=>{const xx=X(s),yy=mid-v/m*(vH/2-1);i?cx.lineTo(xx,yy):cx.moveTo(xx,yy)});cx.stroke();cx.lineWidth=1}
  cx.fillStyle='#333';cx.fillText('CVD',pw+5,mid-3);cx.fillText((cum>=0?'+':'−')+usdK(cum),pw+5,mid+9);
  // legend (finplot's grey box, top-left)
  {const items=[[CS+'s BTC','#333'],['Price','#0a8f4e'],['Spot avg','#00a6c7'],['Strike','#c99a00']];cx.font=FB;let w=8;for(const [n] of items)w+=cx.measureText(n).width+16;
    cx.fillStyle=FP.legBg;cx.fillRect(4,4,w,20);let xx=10;for(const [n,c] of items){cx.fillStyle=c==='#333'?FP.legTx:c;cx.fillRect(xx,12,8,5);cx.fillStyle=FP.legTx;cx.fillText(n,xx+11,19);xx+=cx.measureText(n).width+16}cx.font=FN}
  
  // crosshair (finplot): dashed lines + price on the right axis + time at the bottom
  if(XH&&XH.x>=0&&XH.x<=pw&&XH.y>=0&&XH.y<=vTop+vH){cx.strokeStyle=FP.cross;cx.setLineDash([4,3]);cx.beginPath();cx.moveTo(XH.x+.5,0);cx.lineTo(XH.x+.5,vTop+vH);if(XH.y<=ph){cx.moveTo(0,XH.y+.5);cx.lineTo(pw,XH.y+.5)}cx.stroke();cx.setLineDash([]);
    if(XH.y<=ph)tag(f2(Yi(XH.y)),XH.y,'#333','#fff',pw);const d=new Date(Xi(XH.x)*1000),ts=`${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
    cx.font=FB;const w=cx.measureText(ts).width+8;cx.fillStyle='#333';cx.fillRect(Math.min(pw-w,Math.max(0,XH.x-w/2)),H-18,w,17);cx.fillStyle='#fff';cx.fillText(ts,Math.min(pw-w,Math.max(0,XH.x-w/2))+4,H-5);cx.font=FN;
    const c=cs.find(([s])=>Xi(XH.x)>=s&&Xi(XH.x)<s+CS);if(c){const [,o]=c;cx.fillStyle='#222';cx.font='600 12px ui-monospace,Menlo,monospace';cx.fillText(`O ${f0(o.o)} H ${f0(o.h)} L ${f0(o.l)} C ${f0(o.c)}`,6,40+(S.cd?14:0));cx.font=FN}}
}
function tag(txt,y,bg,fg,x){const axWTag=Math.max(50,cv.clientWidth-x-1);cx.font=FB;const w=cx.measureText(txt).width+8;cx.fillStyle=bg;cx.fillRect(x+1,y-9,Math.min(w,axWTag),18);cx.fillStyle=fg;cx.fillText(txt,x+4,y+4.5);cx.font=FN}




// ---- ORACLE · 6 gates: the owner's "Kalshi 15M BTC Oracle" engine, his rules exactly as in his file (radar-v47/oracle.html):
// Coinbase trades (taker side) over 2 minutes, his 60 s average, 15 s order-flow imbalance and trades per second, Kraken
// perp lead, 45-870 s left, within $85 of the strike; LONG / SHORT only when all 6 line up, checked 4 times a second.
// One change, the same as on /oracle: the strike is Kalshi's own floor strike for this round (no Kalshi strike = no call).
const oTrades=[],oCalls=[];let oSpot=null,oPerp=null,oLast='SCANNING',oRound=null;
function oracleTrade(p,s,side){const now=Date.now()/1000;oSpot=p;oTrades.push({t:now,price:p,size:s,side});while(oTrades.length&&now-oTrades[0].t>120)oTrades.shift()}
const utc=t=>new Date(t*1000).toISOString().slice(11,19);
function gate(id,cls,txt){const e=$(id);if(e.className!==cls)e.className=cls;if(e.textContent!==txt)e.textContent=txt}
function oracleUpdate(){
 const now=Date.now()/1000,start=Math.floor(now/900)*900,left=Math.max(0,start+900-now);
 if(oRound!==start){oRound=start;oCalls.length=0;oLast='SCANNING'}
 const strike=market.strike&&market.start===start?market.strike:null,box=$('oracleBox');
 set('oTag',strike?'✓ Kalshi':'');
 if(!oSpot||!strike){box.className='panel botbox';set('oCall','WAIT');$('oCall').className='botcall muted';set('oSub',!oSpot?'Waiting for Coinbase':'No Kalshi strike yet: no call');set('oUp','UP –/6');set('oDown','DOWN –/6');
  for(let i=1;i<=6;i++)gate('og'+i,'',['Time','TWAP','OFI','Perp','Speed','Buffer'][i-1]);set('oLast','');return}
 // his engine, line for line
 const twapTrades=oTrades.filter(x=>now-x.t<=60);
 const twap60=twapTrades.length?twapTrades.reduce((a,b)=>a+b.price,0)/twapTrades.length:oSpot;
 const recent=oTrades.filter(x=>now-x.t<=15);
 let buyVol=0,sellVol=0;
 recent.forEach(x=>x.side==='buy'?buyVol+=x.size:sellVol+=x.size);
 const ofi=(buyVol+sellVol)>0?(buyVol-sellVol)/(buyVol+sellVol):0;
 const velocity=recent.length/15;
 const diff=oSpot-strike;
 const perpLead=oPerp?(oPerp-oSpot):0;
 const g1=left>45&&left<870;
 const g2Long=oSpot>twap60+2;
 const g2Short=oSpot<twap60-2;
 const g3Long=ofi>0.28;
 const g3Short=ofi<-0.28;
 const g4Long=perpLead>3;
 const g4Short=perpLead<-3;
 const g5=velocity>=6.0;
 const g6=Math.abs(diff)<85;
 let call='SCANNING';
 if(g1&&g5&&g6){
  if(g2Long&&g3Long&&g4Long)call='LONG (BUY YES)';
  else if(g2Short&&g3Short&&g4Short)call='SHORT (BUY NO)';
 }
 if(call!=='SCANNING'&&call!==oLast)oCalls.push({t:now,price:oSpot,type:call.includes('LONG')?'LONG':'SHORT'});
 oLast=call;
 // the box
 const up=[g1,g2Long,g3Long,g4Long,g5,g6].filter(Boolean).length,dn=[g1,g2Short,g3Short,g4Short,g5,g6].filter(Boolean).length,L=call.includes('LONG'),S=call.includes('SHORT');
 box.className='panel botbox'+(L?' long':S?' short':'');
 set('oCall',L?'▲ LONG':S?'▼ SHORT':'SCANNING');$('oCall').className='botcall '+(L?'green':S?'red':'');
 set('oSub',L?'BUY YES · 6/6 bullish @ '+money(oSpot):S?'BUY NO · 6/6 bearish @ '+money(oSpot):'Waiting for 6/6 gate alignment');
 set('oUp','UP '+up+'/6');set('oDown','DOWN '+dn+'/6');
 const dir=(l,s)=>l?'up':s?'dn':'';
 gate('og1',g1?'on':'','Time '+(g1?'ACTIVE':'LOCKED'));
 gate('og2',dir(g2Long,g2Short),'TWAP '+(g2Long?'ABOVE':g2Short?'BELOW':'FLAT'));
 gate('og3',dir(g3Long,g3Short),'OFI '+(ofi*100).toFixed(0)+'%');
 gate('og4',dir(g4Long,g4Short),'Perp '+(perpLead>=0?'+':'')+'$'+perpLead.toFixed(1));
 gate('og5',g5?'on':'','Speed '+velocity.toFixed(1)+'/s');
 gate('og6',g6?'on':'','Buffer $'+Math.abs(diff).toFixed(0));
 const c=oCalls.at(-1);set('oLast',c?'Last: '+(c.type==='LONG'?'▲ LONG':'▼ SHORT')+' '+utc(c.t)+' @ '+money(c.price)+' · '+oCalls.length+' this round':'No call this round yet');
}

// ---- SCAN bot: the owner's terminal scan bot (its reading about every 30 s and each call the moment it fires), from this
// site's /model/latest, the same feed as Sweaty Hands' SCAN box. A call is about its Kalshi 15-minute window.
let SC=null,scErr=null;
async function scanPoll(){
 if(document.hidden){setTimeout(scanPoll,2000);return}
 try{const j=await api('/model/latest?name=both&after=9e15&after2='+(SC&&SC.postedAt||0)+'&wait='+(SC?20:0),30000);SC=j.scan||null;scErr=null}catch(e){scErr=String(e.message||e)}
 renderScan();setTimeout(scanPoll,scErr?10000:250);
}
function renderScan(){
 const S=SC,now=Date.now(),box=$('scanBox'),W=900000,ago=ms=>ms<60000?Math.max(0,Math.round(ms/1000))+'s ago':Math.round(ms/60000)+'m ago';
 if(!S){box.className='panel botbox';set('sCall',scErr?'OFFLINE':'…');$('sCall').className='botcall muted';set('sMeta',scErr?'Can’t reach the scan feed ('+scErr.slice(0,30)+')':'Waiting for the scan bot’s first post…');set('sAge','');set('sUp','UP —');set('sDown','DOWN —');set('sTag','');return}
 const has=!!(S.signal&&S.signalAt),fresh=has&&now-S.signalAt<W,U=S.signal==='UP';
 box.className='panel botbox'+(fresh?(U?' long':' short'):'');
 if(has&&fresh){set('sCall',(U?'▲ ':'▼ ')+(S.signalKind==='bounce'?'BOUNCE ':'CALL ')+S.signal+(S.signalConf!=null?' '+S.signalConf.toFixed(1)+'%':''));$('sCall').className='botcall '+(U?'green':'red');
  set('sMeta','@ '+money(S.signalPrice)+' · '+utc(S.signalAt/1000).slice(0,5)+'–'+utc((S.signalAt+W)/1000).slice(0,5)+' UTC')}
 else{set('sCall','SCANNING');$('sCall').className='botcall';set('sMeta',has?'Last call '+S.signal+' '+utc(S.signalAt/1000).slice(0,5)+' UTC · window over':'No call yet · calls at 60%+')}
 const st=(S.lines||[])[1]||'',tg=((S.lines||[])[2]||'').match(/\[(Volume Takeoff|Volume Breakdown|Vol Exhaustion Top|Vol Exhaustion Bottom)\]/);
 const training=/training/.test(st);
 set('sUp',S.pUp!=null&&!training?'UP '+S.pUp.toFixed(1)+'%':'UP —');set('sDown',S.pUp!=null&&!training?'DOWN '+(100-S.pUp).toFixed(1)+'%':'DOWN —');
 $('sBar').style.width=(S.pUp!=null&&!training?S.pUp:50)+'%';
 set('sAge',S.at?'reading '+ago(now-S.at):'');
 set('sTag',training?'⏳ training on fresh data (about a minute)':tg?tg[1]:'');
 const rs=(S.recent||[]).filter(r=>r.side&&now-r.at<3*3600000).slice(0,3),key=rs.map(r=>r.at).join();
 if($('sHist').dataset.k!==key){const el=$('sHist');el.dataset.k=key;el.replaceChildren();for(const r of rs){const d=document.createElement('div');d.className='scanrow';const a=document.createElement('span');a.className='muted';a.textContent=utc(r.at/1000).slice(0,5)+' UTC';const b=document.createElement('span');b.className=r.side==='UP'?'green':'red';b.textContent=(r.side==='UP'?'▲ ':'▼ ')+r.side+(r.pUp!=null?' '+(r.side==='UP'?r.pUp:100-r.pUp).toFixed(1)+'%':'');d.append(a,b);el.append(d)}}
}
setInterval(renderScan,1000);

// ---- Gaps: when the page was in the background (iPhone freezes it and its sockets die) or a socket dropped, Coinbase's
// line had a hole. Coinbase's own trade history fills it (and, on opening, the last 15 minutes), so the chart, the 60 s
// average and the final-minute tracker have every second. Straight from Coinbase (no request to this site).
let cbFilling=false,cbVerified=0,cbFloor=null;
function cbGapFrom(t){
 if(cbFloor==null)return Math.floor(t-900);
 const lo=Math.max(t-900,cbFloor);let prev=null;
 for(const q of hist.coinbase){if(q[0]<lo){prev=q;continue}const s=prev?prev[0]:lo;if(q[0]-s>=4&&q[0]>cbVerified)return s;prev=q}
 const s=prev?prev[0]:lo;return t-s>=4&&t>cbVerified+4?s:null;
}
function fillCandle(key,step,t,p){const m=candles[key]??(candles[key]=new Map()),bin=Math.floor(t/step)*step,c=m.get(bin);if(!c){m.set(bin,{t:bin,o:p,h:p,l:p,c:p,ft:t,lt:t});return}c.h=Math.max(c.h,p);c.l=Math.min(c.l,p);if(c.ft==null||t<c.ft){c.o=p;c.ft=t}if(c.lt==null||t>c.lt){c.c=p;c.lt=t}}
async function backfillCoinbase(){
 if(cbFilling||document.hidden)return;const from=cbGapFrom(N());if(from==null)return;cbFilling=true;
 try{
  const got=[];let after=null,oldest=Infinity;
  for(let page=0;page<20&&oldest>from;page++){
   const r=await fetch('https://api.exchange.coinbase.com/products/BTC-USD/trades?limit=1000'+(after!=null?'&after='+after:''),{cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(!r.ok)break;const rows=await r.json();if(!Array.isArray(rows)||!rows.length)break;
   for(const x of rows){const tt=Date.parse(x.time)/1000,id=+x.trade_id;if(!(tt>0)||!(+x.price>0))continue;got.push({id,t:tt,p:+x.price,q:+x.size,side:x.side==='sell'?'Buy':'Sell'});if(tt<oldest)oldest=tt;if(after==null||id<after)after=id}
  }
  got.sort((a,b)=>a.t-b.t);const have=new Set(hist.coinbase.map(q=>q[0])),add=new Map(),fast=[],t=N();
  for(const x of got){if(x.t<from||cbSeen.has(x.id))continue;cbSeenAdd(x.id);
   if(x.t>=t-300)flow.push({k:'coinbase',t:x.t,n:x.p*x.q,side:x.side});
   const sec=Math.floor(x.t);if(!have.has(sec))add.set(sec,x.p);
   for(const step of intervals)fillCandle('coinbase:'+step,step,x.t,x.p);
   const mk=Math.floor(x.t/60)*60+60;if(!(minuteAt.get(mk)>x.t)){minutes.set(mk,x.p);minuteAt.set(mk,x.t)}
   fast.push([Math.floor(x.t*10)/10,x.p]);
  }
  if(add.size){const a=hist.coinbase.concat([...add].map(([s,p])=>[s,p,'stream']));a.sort((x,y)=>x[0]-y[0]);if(a.length>3700)a.splice(0,a.length-3700);hist.coinbase=a}
  if(fast.length){const f=fastHist.coinbase||[],hb=new Set(f.map(q=>q[0]));const m=f.concat(fast.filter(q=>!hb.has(q[0])));m.sort((x,y)=>x[0]-y[0]);const d=[];for(const q of m)if(d.length&&d.at(-1)[0]===q[0])d[d.length-1]=q;else d.push(q);if(d.length>MAX_FAST)d.splice(0,d.length-MAX_FAST);fastHist.coinbase=d}
  if(got.length)cbVerified=Math.max(cbVerified,got.at(-1).t);
  if(cbFloor==null)cbFloor=from;status.history=got.length?'connected':'unavailable';dirty=true;
 }catch(e){status.history='unavailable';if(cbFloor==null)cbFloor=Math.floor(N()-900)}
 finally{cbFilling=false}
}
setInterval(()=>{if(!document.hidden&&cbGapFrom(N())!=null)backfillCoinbase()},5000);

// ---- Back from the background: reopen dead sockets at once (page and feed worker), then fill the hole.
function wake(){for(const s of SOCKS)s.wake();if(feedWorker)feedWorker.postMessage({type:'wake'});dirty=true;setTimeout(backfillCoinbase,1500)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
window.addEventListener('pageshow',e=>{if(e.persisted)wake()});

// every screen frame (60 Hz, or 120 Hz where Safari allows): the chart scrolls and the price updates each frame
function animate(ts){dirty=true;draw();showPrice();requestAnimationFrame(animate)}requestAnimationFrame(animate);setInterval(refresh,250);refresh();setInterval(oracleUpdate,250);oracleUpdate();setTimeout(backfillCoinbase,1500);scanPoll();
