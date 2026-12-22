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
const minuteAt=new Map(), candles={}, historicalCandles=new Map(), intervals=[1,5,15,60];let candleInterval=1,scaleKey='',scaleMin=null,scaleMax=null;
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
let feedWorker=null;try{const w=new Worker('/nova-feeds.js?v=3');feedWorker=w;workerStarted=true;w.onmessage=e=>{const d=e.data;if(d.type==='status')status[d.name]=d.s;else if(d.type==='batch')for(const x of d.a||[])applyTradeBatch(x);else if(d.type==='flip')for(const r of d.a||[])fFlip(r)};w.onerror=()=>{status.worker='unavailable';w.terminate();workerStarted=false;feedWorker=null}}catch{status.worker='unavailable'}
// Coinbase BTC-USD on the page itself: Coinbase Exchange "matches", one message per trade the moment it prints (no 100 ms
// batching), plus a heartbeat every second so a quiet tape isn't mistaken for a dead socket. Coinbase reports the maker's
// side, so a "sell" maker is a taker buy. Trade ids are remembered so the gap filler below never counts a trade twice.
const cbSeen=new Set();function cbSeenAdd(id){cbSeen.add(id);if(cbSeen.size>8000)cbSeen.delete(cbSeen.values().next().value)}
socket('coinbase','wss://ws-feed.exchange.coinbase.com',{type:'subscribe',product_ids:['BTC-USD'],channels:['matches','heartbeat']},d=>{
 if((d.type==='match'||d.type==='last_match')&&d.product_id==='BTC-USD'){if(d.trade_id!=null){if(cbSeen.has(d.trade_id))return;cbSeenAdd(d.trade_id)}
  if(d.type==='match')fTrade('Coinbase',+d.price,+d.size,d.side==='sell',true);else fTrade('Coinbase',+d.price,0,false,false); // flip box: as the learner reads it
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
// ---- DEMAND / SUPPLY zones and TP / SL boxes (owner, Dec 21 2026 11:19 PM CT: "add supply and demand zones to my chart and sl tp"):
// the rules of Sweaty Hands and /calls (his Bucko settings), unchanged: ATR 14, swings 2 left / 2 right; demand = the last red candle
// (within 4) before a big green candle (body 60%+ of its range, range 1.2+ ATR) that closes over the last swing high (supply = the
// mirror), gone once a candle closes through it. Stop 0.2 ATR past the last swing, kept 0.3-3 ATR away; target 1.5x the stop.
// From closed Coinbase 1-minute candles (the request the Flip box already makes). Display only: no bets.
let ZN={key:'',zones:[],A:[],SH:[],SL:[],c:[]};const TPSL=new Map();let ZHUD={zones:[],boxes:[]};
function zonesTake(rows){ // Coinbase rows, newest first: [time, low, high, open, close, volume]
 const now=Date.now()/1000,c=rows.filter(r=>r[0]+60<=now&&r[1]>0).map(r=>({t:r[0],l:r[1],h:r[2],o:r[3],c:r[4]})).reverse(),n=c.length,key=n?n+':'+c[n-1].t:'';if(!n||key===ZN.key)return;
 const A=new Array(n).fill(NaN),SH=new Array(n).fill(NaN),SL=new Array(n).fill(NaN),zones=[];let s=0,lastSH=NaN,lastSL=NaN;
 for(let i=0;i<n;i++){const b=c[i],tr=i?Math.max(b.h-b.l,Math.abs(b.h-c[i-1].c),Math.abs(b.l-c[i-1].c)):b.h-b.l;
  if(i<14){s+=tr;if(i===13){s/=14;A[i]=s}}else{s=(s*13+tr)/14;A[i]=s}
  const p=i-2;if(p-2>=0){let isH=true,isL=true;for(let k=p-2;k<=i;k++){if(k===p)continue;if(k<p){if(!(c[k].h<c[p].h))isH=false;if(!(c[k].l>c[p].l))isL=false}else{if(!(c[k].h<=c[p].h))isH=false;if(!(c[k].l>=c[p].l))isL=false}}if(isH)lastSH=c[p].h;if(isL)lastSL=c[p].l}
  SH[i]=lastSH;SL[i]=lastSL;
  for(const z of zones)if(z.end==null&&(z.dir>0?b.c<z.bot:b.c>z.top))z.end=b.t;
  if(i>0&&A[i]>0){const rng=b.h-b.l,br=rng>0?Math.abs(b.c-b.o)/rng:0,big=br>=0.6&&rng>=1.2*A[i];
   const up=big&&b.c>b.o&&!isNaN(SH[i])&&b.c>SH[i]&&c[i-1].c<=SH[i],dn=big&&b.c<b.o&&!isNaN(SL[i])&&b.c<SL[i]&&c[i-1].c>=SL[i];
   if(up||dn){const d=up?1:-1;let k0=i-1;for(let k=i-1;k>=Math.max(0,i-4);k--)if(d>0?c[k].c<c[k].o:c[k].c>c[k].o){k0=k;break}
    const q=c[k0];zones.push(d>0?{dir:1,top:Math.max(q.o,q.c),bot:q.l,t:q.t,born:b.t+60,end:null}:{dir:-1,top:q.h,bot:Math.min(q.o,q.c),t:q.t,born:b.t+60,end:null})}}
 }
 ZN={key,zones,A,SH,SL,c};
}
function tpsl(who,t,d,entry,endT){ // d: 1 = UP, -1 = DOWN; the levels are set once per call and don't move after
 const id=who+t;let b=TPSL.get(id);
 if(!b){const c=ZN.c;let i=-1;for(let k=c.length-1;k>=0;k--)if(c[k].t+60<=t){i=k;break}
  if(i<0||!(ZN.A[i]>0)||!(entry>0)||t-c[i].t>300)return null;const a=ZN.A[i],sw=d>0?ZN.SL[i]:ZN.SH[i];
  const base=!isNaN(sw)&&(sw-entry)*d<0?sw:d>0?Math.min(c[i].l,entry):Math.max(c[i].h,entry),risk=Math.min(Math.max((entry-(base-d*0.2*a))*d,0.3*a),3*a);
  b={who,t,d,entry,sl:entry-d*risk,tp:entry+d*1.5*risk,res:'open',endT};TPSL.set(id,b);if(TPSL.size>100)TPSL.delete(TPSL.keys().next().value)}
 if(b.res==='open')for(const [s,q] of candles['coinbase:1']||[]){if(s<=t||s>=b.endT)continue;const hs=d>0?q.l<=b.sl:q.h>=b.sl,ht=d>0?q.h>=b.tp:q.l<=b.tp;if(hs||ht){b.res=hs?'sl':'tp';b.endT=s+1;break}} // both in one candle = SL
 return b;
}
// BUY / SELL (owner, Dec 21 2026 11:20 PM CT: "Chart has to move through a zone to call the buy or sell"): BUY when a 1-second candle closes
// over the top of a supply zone (price came from under it), SELL when one closes under the bottom of a demand zone; once per zone.
let ZC=[],zcAt=0;
function zoneCalls(){const now=Date.now()/1000;if(now-zcAt<.5)return;zcAt=now;
 const q=[...(candles['coinbase:1']||[]).values()].filter(c=>c.t+1<=now).sort((a,b)=>a.t-b.t);
 for(const z of ZN.zones){const id=z.dir+':'+z.t;if(ZC.some(c=>c.id===id))continue;const until=z.end==null?Infinity:z.end+60;
  for(let i=1;i<q.length;i++){const c=q[i],p=q[i-1];if(c.t<z.born||c.t>until||c.t-p.t>10)continue;
   if(z.dir<0?p.c<=z.top&&c.c>z.top:p.c>=z.bot&&c.c<z.bot){ZC.push({id,t:c.t+1,d:-z.dir,price:c.c,end:Math.floor(c.t/900)*900+900});ZC.sort((a,b)=>a.t-b.t);if(ZC.length>50)ZC.shift();break}}}}
function callBoxes(){if(!spotKeys.includes(selected))return[];zoneCalls();const c=ZC.at(-1),b=c&&tpsl(c.d>0?'BUY':'SELL',c.t,c.d,c.price,c.end);return b?[b]:[]} // the newest call's TP / SL, to the end of Kalshi's round
let fpsN=0,fpsT=performance.now(),FPSV=0;
function draw(){ // the TV chart (ORACLE finplot look, owner Dec 20 7:49 PM: "make the chart the one we used on my tv at 60fps"), redrawn every screen frame
  fpsN++;{const pn=performance.now();if(pn-fpsT>=1000){FPSV=fpsN*1000/(pn-fpsT);fpsN=0;fpsT=pn}}
  const dpr=Math.min(3,window.devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  cx.setTransform(dpr,0,0,dpr,0,0);cx.fillStyle='#fff';cx.fillRect(0,0,W,H);
  const t=Date.now()/1000,r=market.end?market.end-900:round,CS=candleInterval,SPAN=CS===1?120:CS===5?300:900; // 1 s = last 2 minutes, like the TV
  const x1=t+CS,x0=x1-SPAN,AX=W<450?86:98,padT=28,timeH=22,volH=Math.round(H*.18),priceH=H-padT-volH-timeH-6,plotW=W-AX,vTop=padT+priceH+6,vMid=vTop+volH/2;
  // data: candles of the chosen feed, its 60 s TWAP (cyan), Kalshi's strike (amber), the live price
  const CM=new Map();if(selected==='coinbase'&&CS===60)for(const [k,c] of historicalCandles)if(k+CS>=x0&&k<=x1)CM.set(k,c);
  for(const [k,c] of candles[selected+':'+CS]||[])if(k+CS>=x0&&k<=x1)CM.set(k,c);
  const cs=[...CM].sort((a,b)=>a[0]-b[0]);
  const lp=(fastHist[selected]||[]).filter(q=>q[0]>=x0-2&&q[0]<=t),px=prices[selected];
  const live=lp.length?lp.at(-1)[1]:px&&px.price||null;
  const tw=plotTwap(hist[selected]||[],Math.max(x0,0),t),twNow=tw.length?tw.at(-1).tw:null;
  const K=spotKeys.includes(selected)?(market.strike||manual?.strike):null;
  $('empty').hidden=cs.length>0||lp.length>0;
  let lo=Infinity,hi=-Infinity;for(const [,c] of cs){lo=Math.min(lo,c.l);hi=Math.max(hi,c.h)}
  if(chartMode==='line')for(const q of lp){lo=Math.min(lo,q[1]);hi=Math.max(hi,q[1])}
  for(const q of tw){lo=Math.min(lo,q.tw);hi=Math.max(hi,q.tw)}if(live){lo=Math.min(lo,live);hi=Math.max(hi,live)}
  if(K&&isFinite(lo)&&Math.abs(K-(lo+hi)/2)<400){lo=Math.min(lo,K);hi=Math.max(hi,K)}
  if(!isFinite(lo)){cx.fillStyle='#888';cx.font=FN;cx.fillText('Waiting for trades…',12,24);return}
  // the open call's TP and SL are always on the chart (owner, Dec 21 11:22 PM CT: "Tp label would be on the chart"), under the APEX box;
  // zones open the scale only while the candles stay readable (at most 2.5x), past that they're named at the edge
  const BX=callBoxes().filter(b=>b.endT>x0),ref=live||(lo+hi)/2,zs=[];
  if(spotKeys.includes(selected))for(const d of [-1,1]){const z=ZN.zones.filter(z=>z.dir===d&&z.end==null).sort((a,b)=>Math.abs((a.top+a.bot)/2-ref)-Math.abs((b.top+b.bot)/2-ref));zs.push(...z.slice(0,2))}
  {const max=Math.max(hi-lo,8)*2.5,fit=(a,b)=>{const l=Math.min(lo,a),h=Math.max(hi,b);if(h-l<=max){lo=l;hi=h}};
   for(const z of zs)fit(z.bot,z.top);
   for(const b of BX)if(b.res==='open'&&b.endT>t){const u=Math.max(b.tp,b.sl),d=Math.min(b.tp,b.sl),pad=(Math.max(hi,u)-Math.min(lo,d))*.06;lo=Math.min(lo,d-pad);hi=Math.max(hi,u+pad,lo+(u-lo)/(1-Math.min(.35,96/priceH)))}}
  {const span=Math.max(hi-lo,4);lo-=span*.08;hi+=span*.08}
  const X=s=>(s-x0)/SPAN*plotW,Xi=x=>x0+x/plotW*SPAN,Y=p=>padT+(1-(p-lo)/(hi-lo))*priceH,Yi=y=>lo+(1-(y-padT)/priceH)*(hi-lo),cw=plotW*CS/SPAN;
  const shadow=on=>{cx.shadowColor=on?'rgba(0,0,0,.28)':'transparent';cx.shadowBlur=on?6:0;cx.shadowOffsetY=on?2:0};
  // grid, price axis, time axis
  cx.font='600 13px Menlo,ui-monospace,monospace';cx.textBaseline='middle';cx.lineWidth=1;
  const nearTag=y=>[K,twNow,live].some(v=>v!=null&&Math.abs(Y(v)-y)<16);
  const step=[1,2,5,10,20,25,50,100,200,500].find(s=>(hi-lo)/s<=6)||1000;
  for(let p=Math.ceil(lo/step)*step;p<=hi;p+=step){const y=Y(p);if(y<padT-2||y>padT+priceH+2)continue;cx.strokeStyle='rgba(0,0,0,.08)';cx.beginPath();cx.moveTo(0,y);cx.lineTo(plotW,y);cx.stroke();if(!nearTag(y)){cx.fillStyle='#333';cx.fillText(f0(p),plotW+6,y)}}
  const ts=CS===1?30:CS===5?60:180;let lastL=-1e9;cx.textBaseline='alphabetic';
  for(let s=Math.ceil(x0/ts)*ts;s<=x1;s+=ts){const x=X(s);cx.strokeStyle=s===r?'rgba(176,136,0,.55)':'rgba(0,0,0,.08)';cx.beginPath();cx.moveTo(x,padT);cx.lineTo(x,H-timeH+2);cx.stroke();
    const d=new Date(s*1000),lbl=`${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}`+(CS===1?':'+String(d.getSeconds()).padStart(2,'0'):''),w=cx.measureText(lbl).width,lx=Math.min(x-w/2,plotW-w-2);
    if(lx-lastL>=w+14&&lx>=0){cx.fillStyle='#555';cx.fillText(lbl,lx,H-5);lastL=lx}}
  cx.textBaseline='middle';cx.strokeStyle='rgba(0,0,0,.35)';cx.beginPath();cx.moveTo(plotW+.5,padT);cx.lineTo(plotW+.5,H-timeH);cx.stroke();
  // demand (green) / supply (red) zones, then the TP (green side) / SL (red side) box of the newest zone call, behind the candles
  cx.save();cx.beginPath();cx.rect(0,padT,plotW,priceH);cx.clip();
  for(const z of zs){if(!(z.top>lo&&z.bot<hi))continue;const zx=Math.max(-2,X(z.t)),y0=Y(z.top),zh=Math.max(2,Y(z.bot)-y0),c=z.dir>0?'16,185,129':'239,68,68';cx.fillStyle=`rgba(${c},.13)`;cx.fillRect(zx,y0,plotW-zx,zh);cx.strokeStyle=`rgba(${c},.75)`;cx.setLineDash([4,3]);cx.strokeRect(zx+.5,y0+.5,plotW-zx,zh);cx.setLineDash([])}
  for(const b of BX){const bx0=Math.max(0,X(b.t)),bx1=b.endT>t?plotW:Math.max(bx0+4,X(b.endT)),w=bx1-bx0,ye=Y(b.entry),yt=Y(b.tp),ys=Y(b.sl);cx.globalAlpha=b.res==='open'&&b.endT>t?1:.45;
   cx.fillStyle='rgba(16,185,129,.16)';cx.fillRect(bx0,Math.min(ye,yt),w,Math.abs(yt-ye));cx.fillStyle='rgba(239,68,68,.16)';cx.fillRect(bx0,Math.min(ye,ys),w,Math.abs(ys-ye));
   for(const [y,c,ds] of [[yt,'#059669',[]],[ys,'#dc2626',[]],[ye,'#666',[3,3]]]){cx.strokeStyle=c;cx.lineWidth=ds.length?1:2;cx.setLineDash(ds);cx.beginPath();cx.moveTo(bx0,y);cx.lineTo(bx1,y);cx.stroke()}cx.setLineDash([]);cx.lineWidth=1;cx.globalAlpha=1}
  cx.restore();
  // Kalshi's strike: amber dashed on a shadow
  if(K!=null&&K>=lo&&K<=hi){const y=Y(K);shadow(true);cx.strokeStyle='#f59e0b';cx.lineWidth=3;cx.setLineDash([8,5]);cx.beginPath();cx.moveTo(0,y);cx.lineTo(plotW,y);cx.stroke();cx.setLineDash([]);shadow(false)}
  // 60 s TWAP: cyan on a shadow
  shadow(true);cx.strokeStyle='#06b6d4';cx.lineWidth=3.2;cx.lineJoin='round';cx.beginPath();tw.forEach((q,i)=>{const x=X(q.t+.5),y=Y(q.tw);i?cx.lineTo(x,y):cx.moveTo(x,y)});cx.stroke();shadow(false);
  // candles (hollow up #26a69a, solid down #ef5350) with buy / sell volume under them, or the price line
  const vb=new Map();for(const q of flow){if(q.t<x0||q.t>t)continue;const b=Math.floor(q.t/CS)*CS,v=vb.get(b)||{b:0,s:0};v[q.side==='Buy'?'b':'s']+=q.n;vb.set(b,v)}
  let vmax=1;for(const v of vb.values())vmax=Math.max(vmax,v.b,v.s);
  const bw=Math.max(1.5,cw*.8);
  for(const [b,v] of vb){const x=X(b)+cw/2,hb=v.b/vmax*(volH/2-2),hs=v.s/vmax*(volH/2-2);cx.fillStyle='#92d2cc';cx.fillRect(x-bw/2,vMid-hb,bw,hb);cx.fillStyle='#f7a9a7';cx.fillRect(x-bw/2,vMid,bw,hs)}
  cx.strokeStyle='rgba(0,0,0,.15)';cx.lineWidth=1;cx.beginPath();cx.moveTo(0,vMid);cx.lineTo(plotW,vMid);cx.stroke();
  if(chartMode==='line'){if(lp.length){shadow(true);cx.strokeStyle='#111';cx.lineWidth=2.8;cx.lineJoin='round';cx.beginPath();lp.forEach((q,i)=>{const x=X(q[0]),y=Y(q[1]);i&&q[0]-lp[i-1][0]<=5?cx.lineTo(x,y):cx.moveTo(x,y)});cx.stroke();shadow(false)}}
  else for(const [s,c] of cs){const x=X(s)+cw/2,up=c.c>=c.o,col=up?FP.bull:FP.bear;cx.strokeStyle=col;cx.lineWidth=Math.max(1.2,Math.min(2.5,bw/6));
    cx.beginPath();cx.moveTo(x,Y(c.h));cx.lineTo(x,Y(c.l));cx.stroke();const yo=Y(c.o),yc=Y(c.c),top=Math.min(yo,yc),bh=Math.max(1.5,Math.abs(yc-yo));
    if(up){cx.fillStyle='#fff';cx.fillRect(x-bw/2,top,bw,bh);cx.strokeRect(x-bw/2,top,bw,bh)}else{cx.fillStyle=col;cx.fillRect(x-bw/2,top,bw,bh)}}
  cx.lineWidth=1;
  // the engine's LONG ▲ / SHORT ▼ calls
  for(const m of markers){if(m.round!==round||m.k!==selected||m.t<x0)continue;const x=X(m.t),y=Math.max(padT+22,Math.min(padT+priceH-22,Y(m.price))),L=m.dir==='LONG';
    cx.fillStyle=L?'#10b981':'#ef4444';shadow(true);cx.beginPath();if(L){cx.moveTo(x,y+6);cx.lineTo(x-9,y+21);cx.lineTo(x+9,y+21)}else{cx.moveTo(x,y-6);cx.lineTo(x-9,y-21);cx.lineTo(x+9,y-21)}cx.closePath();cx.fill();shadow(false)}
  // APEX: its UP % over time as a band along the bottom of the price area (green = leaning UP, red = DOWN), its calls as purple ▲▼
  if(APH.length){const by=padT+priceH-9,bh=8;cx.fillStyle='rgba(0,0,0,.05)';cx.fillRect(0,by,plotW,bh);
   for(let i=0;i<APH.length;i++){const a=APH[i],b=APH[i+1],s0=Math.max(a.t,x0),s1=Math.min(b?b.t:t,t);if(s1<=x0||s0>=x1||s1<=s0)continue;const d=Math.min(1,Math.abs(a.p-.5)*2);
    cx.fillStyle=a.p>=.5?`rgba(16,185,129,${.25+.75*d})`:`rgba(239,68,68,${.25+.75*d})`;cx.fillRect(X(s0),by,Math.max(1,X(s1)-X(s0)),bh)}
   cx.fillStyle='#6d28d9';cx.font='bold 10px -apple-system,sans-serif';cx.textBaseline='bottom';cx.fillText('APEX % over time',4,by-1);cx.textBaseline='middle'}
  for(const c of APC){if(c.t<x0||c.price==null)continue;const x=X(c.t),y=Math.max(padT+22,Math.min(padT+priceH-30,Y(c.price))),U=c.side==='UP';
   cx.fillStyle='#7c3aed';shadow(true);cx.beginPath();if(U){cx.moveTo(x,y+6);cx.lineTo(x-10,y+23);cx.lineTo(x+10,y+23)}else{cx.moveTo(x,y-6);cx.lineTo(x-10,y-23);cx.lineTo(x+10,y-23)}cx.closePath();cx.fill();shadow(false);
   cx.font='bold 11px -apple-system,sans-serif';cx.textAlign='center';cx.fillText('APEX',x,U?y+35:y-29);cx.textAlign='start'}
  // BUY / SELL: price moved all the way through a zone
  if(spotKeys.includes(selected))for(const c of ZC){if(c.t<x0)continue;const U=c.d>0,x=Math.min(plotW-24,Math.max(24,X(c.t))),y=Math.max(padT+44,Math.min(padT+priceH-52,Y(c.price))),k=U?1:-1;
   cx.fillStyle=U?'#059669':'#dc2626';shadow(true);cx.beginPath();cx.moveTo(x,y+k*5);cx.lineTo(x-13,y+k*24);cx.lineTo(x+13,y+k*24);cx.closePath();cx.fill();shadow(false);
   cx.font='800 14px -apple-system,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(U?'BUY':'SELL',x,y+k*34);cx.textAlign='start'}
  // zone and TP / SL names over the candles, right side, never on top of each other; off the scale = at the edge with an arrow
  {const T=padT+Math.min(86,priceH*.3),B=padT+priceH-30,put=[],rows=[];ZHUD={zones:[],boxes:[],at:[]};cx.font='bold 11px -apple-system,sans-serif';
   for(const b of BX){const on=b.res==='open'&&b.endT>t;if(!on&&b.res==='open')continue;if(on||b.res==='tp')rows.push([b.tp,`${b.who} TP ${f0(b.tp)}${b.res==='tp'?' ✅':''}`,'#059669']);if(on||b.res==='sl')rows.push([b.sl,`${b.who} SL ${f0(b.sl)}${b.res==='sl'?' ❌':''}`,'#dc2626']);ZHUD.boxes.push(`${b.who} ${b.d>0?'UP':'DOWN'} TP ${f0(b.tp)} SL ${f0(b.sl)} ${b.res}`)}
   for(const d of [-1,1]){const own=zs.filter(z=>z.dir===d);own.forEach((z,i)=>{const seen=z.top>lo&&z.bot<hi;ZHUD.zones.push((d>0?'DEMAND ':'SUPPLY ')+f0(z.bot)+'–'+f0(z.top));if(seen||i===0)rows.push([(z.top+z.bot)/2,(d>0?'DEMAND':'SUPPLY')+(seen?'':' '+f0(z.bot)+'–'+f0(z.top)),d>0?'#047857':'#b91c1c'])})}
   for(const [p,s,c] of rows){const up=p>hi,dn=p<lo,txt=(up?'↑ ':dn?'↓ ':'')+s,w=cx.measureText(txt).width+8;let y=Math.min(B,Math.max(T,Y(p)));const dir=y>(T+B)/2?-1:1;for(let k=0;k<12&&put.some(q=>Math.abs(q-y)<16);k++)y+=dir*16;put.push(y);ZHUD.at.push([txt,y,Y(p)]);
    cx.fillStyle='rgba(255,255,255,.88)';cx.fillRect(plotW-w-3,y-8,w,16);cx.fillStyle=c;cx.textBaseline='middle';cx.fillText(txt,plotW-w+1,y+.5)}}
  // value tags on the price axis: strike (amber), TWAP (cyan), live price (black)
  const tags=[];if(K!=null&&K>=lo&&K<=hi)tags.push([Y(K),f0(K),'#f59e0b','#111']);if(twNow!=null)tags.push([Y(twNow),f0(twNow),'#06b6d4','#fff']);if(live)tags.push([Y(live),f2(live),'#111','#fff']);
  tags.sort((a,b)=>a[0]-b[0]);for(let i=1;i<tags.length;i++)if(tags[i][0]-tags[i-1][0]<20)tags[i][0]=tags[i-1][0]+20;
  cx.font='bold 13px Menlo,ui-monospace,monospace';for(const [y0,txt,bg,fg] of tags){const y=Math.min(padT+priceH-9,Math.max(padT+9,y0));cx.fillStyle=bg;cx.fillRect(plotW,y-10,AX,20);cx.fillStyle=fg;cx.fillText(txt,plotW+5,y+.5)}
  // legend + fps
  cx.font=FB;cx.textBaseline='middle';{const items=[[CS+'s candles','#333'],['TWAP 60s','#06b6d4'],['Strike','#f59e0b']].concat(APH.length?[['APEX','#a78bfa']]:[]);let w=10;for(const [n] of items)w+=cx.measureText(n).width+20;
    cx.fillStyle='rgba(102,102,102,.75)';cx.fillRect(4,4,w,21);let x=10;for(const [n,c] of items){cx.fillStyle=c==='#333'?'#ddd':c;cx.fillRect(x,11,10,6);cx.fillStyle='#eee';cx.fillText(n,x+13,14.5);x+=cx.measureText(n).width+20}
    cx.fillStyle='#888';const fs=FPSV?FPSV.toFixed(0)+' fps':'',fw=cx.measureText(fs).width;cx.fillText(fs,plotW-fw-6,4+w+fw+12>plotW?36:14.5)} // on a phone the legend is wide: fps goes under it
  // APEX consensus ON the chart (owner Dec 20 10:02 PM: "add the apex consensus percents for up and down ... on the chart"):
  // the same consensus as Sweaty Hands' model page: UP % = pApex with its x/4 YES votes, DOWN % = 1 − pApex with its x/4 NO votes.
  // Drawn into the chart so it also shows in full screen. Grey when APEX hasn't posted for 20 s.
  {const now=Date.now(),A=AP,stale=!A||now-A.postedAt>20000,hx=6,hy=31,rows=[['▲ UP',A?A.pApex:null,A?A.votesYes:null,'#059669'],['▼ DOWN',A?1-A.pApex:null,A?A.votesNo:null,'#dc2626']];
   const pct=p=>p==null?'—':Math.round(p*100)+'%',F1='800 17px -apple-system,sans-serif',F2='bold 11px -apple-system,sans-serif';
   cx.font=F1;let lw=0;for(const r of rows)lw=Math.max(lw,cx.measureText(r[0]+' 100%').width);cx.font=F2;const vw=cx.measureText('4/4').width;
   const bw=10+lw+8+4*14+6+vw+10,bh=18+2*24+4;
   cx.fillStyle='rgba(255,255,255,.9)';cx.strokeStyle=stale?'#bbb':'#7c3aed';cx.lineWidth=1.5;cx.beginPath();cx.roundRect?cx.roundRect(hx,hy,bw,bh,7):cx.rect(hx,hy,bw,bh);cx.fill();cx.stroke();
   cx.textBaseline='middle';cx.fillStyle=stale?'#999':'#6d28d9';cx.fillText(stale?(A?'APEX CONSENSUS · silent':'APEX CONSENSUS · waiting…'):'APEX CONSENSUS',hx+10,hy+11);
   let txt=[];rows.forEach(([lab,p,v,c],k)=>{const y=hy+18+k*24+12,col=stale?'#9ca3af':c,n=v==null?0:Math.max(0,Math.min(4,v));
    cx.font=F1;cx.fillStyle=col;cx.fillText(lab+' '+pct(stale?null:p),hx+10,y);
    for(let q=0;q<4;q++){const sx=hx+10+lw+8+q*14;cx.fillStyle=q<n&&!stale?col:'rgba(0,0,0,.08)';cx.fillRect(sx,y-5,10,10);cx.strokeStyle=col;cx.lineWidth=1;cx.strokeRect(sx+.5,y-4.5,9,9)}
    cx.font=F2;cx.fillStyle=col;cx.fillText((v==null||stale?'–':v)+'/4',hx+10+lw+8+4*14+6,y);txt.push(lab+' '+pct(stale?null:p)+' '+(v==null||stale?'–':v)+'/4')});
   APHUD=txt.join(' · ')}
  // crosshair on touch: dashed lines, price on the axis, time at the bottom, the candle's OHLC
  if(XH&&XH.x>=0&&XH.x<=plotW&&XH.y>=padT&&XH.y<=H-timeH){cx.strokeStyle=FP.cross;cx.setLineDash([4,3]);cx.beginPath();cx.moveTo(XH.x+.5,padT);cx.lineTo(XH.x+.5,H-timeH);if(XH.y<=padT+priceH){cx.moveTo(0,XH.y+.5);cx.lineTo(plotW,XH.y+.5)}cx.stroke();cx.setLineDash([]);
    cx.font='bold 13px Menlo,ui-monospace,monospace';if(XH.y<=padT+priceH){cx.fillStyle='#333';cx.fillRect(plotW,XH.y-10,AX,20);cx.fillStyle='#fff';cx.fillText(f2(Yi(XH.y)),plotW+5,XH.y+.5)}
    const d=new Date(Xi(XH.x)*1000),tt=`${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`,w=cx.measureText(tt).width+10,bx=Math.min(plotW-w,Math.max(0,XH.x-w/2));
    cx.fillStyle='#333';cx.fillRect(bx,H-timeH,w,timeH);cx.fillStyle='#fff';cx.fillText(tt,bx+5,H-timeH/2);
    const c=cs.find(([s])=>Xi(XH.x)>=s&&Xi(XH.x)<s+CS);if(c){const o=c[1];cx.fillStyle='#222';cx.font='600 12px Menlo,ui-monospace,monospace';cx.fillText(`O ${f0(o.o)} H ${f0(o.h)} L ${f0(o.l)} C ${f0(o.c)}`,8,padT+12)}}
  cx.textBaseline='alphabetic';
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
// APEX (owner Dec 20 9:51 PM: "Put apex on the chart please"): his MACRO-TREND APEX V2 from the same feed as Sweaty Hands' APEX box
// (after4=). Its UP/DOWN %, 4 votes and signal in the strip above the chart, its % over time as a band along the chart's bottom,
// its round calls (BUY YES / BUY NO) as purple ▲▼. NOTE: APEX runs on Polymarket's 5-minute round (its post says market "pm5").
let AP=null,APH=[],APC=[],APHUD='';
// MODEL bot (owner Dec 20 10:06 PM: "Add the bot that scans next round at the top with the others"): his 15-minute model, the
// "hit-and-run" bot on Sweaty Hands. It runs about every minute and calls the NEXT round (the one after the run). Same rule as
// Sweaty Hands: BET UP at P(Up) 55%+, BET DOWN at 45% or less, else NO BET (leans). From the same request as the scan bot.
let ML=null;
function renderModel(){const box=$('modelBox');if(!box)return;const L=ML,now=Date.now(),W=900000,ago=ms=>ms<60000?Math.max(0,Math.round(ms/1000))+'s ago':Math.round(ms/60000)+'m ago';
 const v=p=>p==null?'skip':p>=55?'up':p<=45?'dn':'skip';
 if(!L||!L.ok||L.pUp==null){box.className='panel botbox wide';set('mCall',L&&!L.ok?'LAST RUN FAILED':'…');$('mCall').className='botcall muted';set('mMeta',L?'':scErr?'Can’t reach the model feed':'Waiting for the model’s first run…');set('mAge',L&&L.at?'run '+ago(now-L.at):'');set('mUp','UP —');set('mDown','DOWN —');$('mBar').style.width='50%';set('mAcc','');$('mHist').replaceChildren();return}
 const old=now-L.at>5*60000,d=v(L.pUp),s=Math.floor(L.at/W)*W+W,over=now>=s+W;
 box.className='panel botbox wide'+(old||over?'':d==='up'?' long':d==='dn'?' short':'');
 set('mCall',d==='up'?'▲ BET UP '+L.pUp.toFixed(1)+'%':d==='dn'?'▼ BET DOWN '+(100-L.pUp).toFixed(1)+'%':'NO BET · leans '+(L.pUp>=50?'UP '+L.pUp.toFixed(1):'DOWN '+(100-L.pUp).toFixed(1))+'%');
 $('mCall').className='botcall '+(old?'muted':d==='up'?'green':d==='dn'?'red':'');
 set('mMeta','for the '+utc(s/1000).slice(0,5)+'–'+utc((s+W)/1000).slice(0,5)+' UTC round'+(over?' · round over':now<s?' (next round)':' (this round)')+(old?' · model quiet '+ago(now-L.at):''));
 set('mAge','run '+ago(now-L.at));set('mUp','UP '+L.pUp.toFixed(1)+'%');set('mDown','DOWN '+(100-L.pUp).toFixed(1)+'%');$('mBar').style.width=L.pUp+'%';
 const acc=(L.lines||[]).map(x=>String(x).match(/^Out-of-Sample Accuracy.*?:\s*([\d.]+)/)).find(Boolean);set('mAcc','Bets UP at 55%+ · DOWN at 45% or less'+(acc?' · tested accuracy '+(acc[1]*100).toFixed(1)+'%':''));
 const rs=(L.recent||[]).slice(0,4),key=rs.map(r=>r.at).join();
 if($('mHist').dataset.k!==key){const el=$('mHist');el.dataset.k=key;el.replaceChildren();for(const r of rs){const q=v(r.pUp),sp=document.createElement('span');sp.className=q==='up'?'green':q==='dn'?'red':'muted';sp.textContent=utc(r.at/1000).slice(0,5)+' '+(q==='up'?'▲':q==='dn'?'▼':'·')+(r.pUp!=null?r.pUp.toFixed(1):'');el.append(sp)}}}
function apexTake(L){const a=L&&L.apex;if(!a||!Number.isFinite(a.pApex))return;AP={...a,postedAt:L.postedAt};
 const t=(a.at||L.postedAt)/1000;if(!APH.length||t>APH[APH.length-1].t+.5){APH.push({t,p:a.pApex,y:a.votesYes,n:a.votesNo});if(APH.length>4000)APH.shift()}
 const rc=a.roundCall;if(rc&&rc.at&&/^BUY (YES|NO)$/.test(rc.type)&&!APC.some(c=>Math.abs(c.at-rc.at)<60000&&c.side===(rc.type==='BUY YES'?'UP':'DOWN'))){const k=spotKeys.includes(selected)?selected:'coinbase',h=hist[k]||[],sec=rc.at/1000;let px=null;for(let i=h.length-1;i>=0;i--)if(h[i][0]<=sec){px=h[i][1];break}
  APC.push({at:rc.at,t:sec,side:rc.type==='BUY YES'?'UP':'DOWN',price:px??prices[k]?.price??a.idx,reason:rc.reason||''});if(APC.length>50)APC.shift()}}
function renderApex(){const el=$('apexStrip');if(!el)return;const a=AP,now=Date.now();
 if(!a){el.className='apexstrip muted';el.textContent='APEX · waiting for its first post…';return}
 const age=now-a.postedAt,up=Math.round(a.pApex*100),sq=(n,c)=>'■'.repeat(Math.max(0,Math.min(4,n||0)))+'□'.repeat(4-Math.max(0,Math.min(4,n||0)));
 if(age>90000){el.className='apexstrip muted';el.textContent=`APEX · offline (last post ${Math.round(age/60000)}m ago)`;return}
 const lean=up>=50?'up':'down',rc=APC.length&&now-APC[APC.length-1].at<300000?APC[APC.length-1]:null;
 el.className='apexstrip '+lean;
 el.innerHTML=`<b>APEX</b> <span class="green">▲ UP ${up}%</span> <span class="red">▼ DOWN ${100-up}%</span> <span class="votes"><span class="green">${sq(a.votesYes)}</span> <span class="red">${sq(a.votesNo)}</span></span>`+(rc?` <b class="${rc.side==='UP'?'green':'red'}">🎯 BUY ${rc.side}</b>`:'')+`<br><small>${String(a.signal||'').replace(/[<>&]/g,'').slice(0,80)}${a.market==='pm5'?' · Polymarket 5-min round':''}</small>`}
async function scanPoll(){
 if(document.hidden){setTimeout(scanPoll,2000);return}
 let gotApex=false;
 try{const j=await api('/model/latest?name=both&after=9e15&after2='+(SC&&SC.postedAt||0)+'&after4='+(AP&&AP.postedAt||0)+'&after5='+(UN&&UN.postedAt||0)+'&wait='+(SC?20:0),30000);SC=j.scan||null;if(j.unified!==undefined)UN=j.unified;ML=j.latest||ML;if(j.apex&&(!AP||j.apex.postedAt>AP.postedAt)){apexTake(j.apex);gotApex=true}scErr=null}catch(e){scErr=String(e.message||e)}
 renderScan();renderApex();renderModel();renderUnified();setTimeout(scanPoll,scErr?10000:gotApex?3000:250); // APEX posts every few seconds: at most one request per 3 s for it (site request limit)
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

// ---- FLIP · BIG FLIP (owner, Dec 20 2026 10:46 PM CT: "Add big flip and flip in the same box and put it on the page with
// the chart I'm using"): the radar page's two flip readings, side by side in one box.
// FLIP WATCH = the radar's flipWatch(), same rules: chance price touches the strike again (settlement-aware) >= 40% AND
// momentum (10 s toward the strike after a flat / away 45 s) or flow (5 s takers toward it while 50 s lags) turning;
// each alert is scored 2 minutes later (did price cross?), record kept on this phone.
// BIG FLIP = the radar's flip learner with the brain that learns nonstop on GitHub every second (/model/latest?name=flip,
// fresh < 10 min); if it's missing, this phone learns on its own with the same math. The reading is flip/core.mjs
// (served as /flip-core.mjs, byte-identical, parity-checked) on the inputs the learner itself reads: Coinbase, Kraken,
// Bitstamp and Gemini spot trades = the price, OKX BTC futures (Kraken futures as backup) for the futures lead, $ volume
// from all of them, Coinbase 1-minute candles for volatility. Strike + clock = Kalshi's round only. Display only.
let FC=null;import('/flip-core.mjs?v=1').then(m=>{FC=m}).catch(()=>{});
const FS={hist:[],trades:[],szs:[],VB:[],perp:[],perpOk:false,candleVol:null},fEx={};let fLastPush=0,fLastOkx=0;
function fAddVol(name,usd,buy,now){if(!(usd>0)||!isFinite(usd))return;const sec=Math.floor(now/1000);let b=FS.VB[FS.VB.length-1];if(!b||b.s!==sec){b={s:sec,d:{}};FS.VB.push(b);if(FS.VB.length>320)FS.VB.splice(0,FS.VB.length-300)}const x=b.d[name]||(b.d[name]=[0,0]);x[buy?0:1]+=usd}
function fComposite(now){const v=Object.values(fEx).filter(e=>now-e.t<30000).map(e=>e.p);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null}
function fTrade(name,price,sz,buy,isTrade,now=Date.now()){if(!(price>0))return;fEx[name]={p:price,t:now};if(isTrade){FS.szs.push(sz);if(FS.szs.length>400)FS.szs.shift();FS.trades.push({t:now,sz,buy,ex:name});fAddVol(name,sz*price,buy,now)}const c=fComposite(now);if(c!=null&&now-fLastPush>200){FS.hist.push({t:now,p:c});fLastPush=now}}
function fFlip(r){const [name,p,q,buy,kind,t]=r;if(kind==='spot')fTrade(name,p,q,!!buy,q>0,t);else if(kind==='okx'){FS.perpOk=true;fLastOkx=t;FS.perp.push({t,p});fAddVol('OKX futures',q*0.01*p,!!buy,t)}else if(kind==='krf'){fAddVol('Kraken futures',q*p,!!buy,t);if(t-fLastOkx>10000){FS.perpOk=true;FS.perp.push({t,p})}}}
setInterval(()=>{const now=Date.now();while(FS.hist.length&&FS.hist[0].t<now-1200000)FS.hist.shift();while(FS.trades.length&&FS.trades[0].t<now-120000)FS.trades.shift();while(FS.perp.length&&FS.perp[0].t<now-120000)FS.perp.shift()},5000);
async function fCandles(){if(document.hidden)return;try{const all=await(await fetch('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60',{cache:'no-store'})).json();zonesTake(all);const k=all.slice(1,61).reverse();const cl=k.map(c=>c[4]),rs=[];for(let i=1;i<cl.length;i++)rs.push(Math.log(cl[i]/cl[i-1]));if(!rs.length)return;const mu=rs.reduce((a,b)=>a+b,0)/rs.length;FS.candleVol=Math.sqrt(rs.reduce((a,b)=>a+(b-mu)**2,0)/rs.length)/Math.sqrt(60)}catch(e){}}
fCandles();setInterval(fCandles,60000);
let FSH=null; // the GitHub brain (learning nonstop every second), when fresh
async function fPull(){if(document.hidden)return;try{const j=await api('/model/latest?name=flip',15000),L=j&&j.latest,f=L&&L.flip;FSH=f&&Array.isArray(f.w)&&f.w.length===15&&Date.now()-L.postedAt<600000?{...f,postedAt:L.postedAt}:null}catch(e){}}
setInterval(fPull,30000);setTimeout(fPull,1500);
let FLB=null,fSaved=0,FLW=[],fwPend=null,fwLast=0;try{FLB=JSON.parse(localStorage.getItem('novaFlipBrain')||'null');FLW=JSON.parse(localStorage.getItem('novaFlipAlerts')||'[]')}catch(e){}
function setH(id,h){const e=$(id);if(e&&e.innerHTML!==h)e.innerHTML=h}
function fRead(w,price,useS,left,now){const f=FC.feats(FS,price,useS,left,now);let pl=FC.sgm(FC.dotp(w,f.x));const tcap=left<=150?Math.min(1,2*FC.settleFlip(FS,price,useS,left,now)):1;if(pl>tcap)pl=tcap;return{...f,pl,tcap}}
function flipUpdate(){
 const box=$('flipBox');if(!box||!FC)return;
 if(!FLB||!Array.isArray(FLB.pend))FLB=FC.newBrain(FLB);
 const now=Date.now(),price=fComposite(now),start=Math.floor(now/900000)*900,strike=market.strike&&market.start===start?market.strike:null,left=strike&&market.end?market.end-now/1000:null;
 const nf=Object.values(fEx).filter(e=>now-e.t<30000).length,fut=FS.perpOk&&FS.perp.length&&now-FS.perp[FS.perp.length-1].t<10000;
 set('fAge',nf+' spot feeds'+(fut?' · futures ✓':' · no futures'));
 // FLIP WATCH (the radar's flipWatch)
 if(fwPend){const seen=FS.hist.filter(h=>h.t>=fwPend.t),crossed=fwPend.side==='up'?seen.some(h=>h.p>=fwPend.strike):seen.some(h=>h.p<=fwPend.strike);
  if(crossed||now-fwPend.t>120000||fwPend.win!==start){FLW.push({t:fwPend.t,side:fwPend.side,hit:crossed?1:0});try{localStorage.setItem('novaFlipAlerts',JSON.stringify(FLW.slice(-200)))}catch(e){}fwPend=null}}
 const n0=FLW.length,hh=FLW.filter(x=>x.hit).length;set('fwRec',n0?`Alerts: price crossed within 2 min after ${hh} of ${n0}`:'Each alert is scored 2 min later');
 let fw={h:'WAIT',side:null,sub:''};
 if(price==null)fw.sub='Waiting for spot prices';
 else if(strike==null)fw.sub='No Kalshi strike yet';
 else if(left<45)fw={h:'TOO LATE',side:null,sub:'Under 45s left'};
 else{const d0=price-strike,touch=Math.min(1,2*FC.settleFlip(FS,price,strike,left,now)),tp=Math.round(touch*100),side=d0<0?'up':'down',dir=side==='up'?1:-1;
  const p10=FS.hist.find(x=>x.t>=now-10000),p45=FS.hist.find(x=>x.t>=now-45000),m10=p10?price-p10.p:0,m45=p45?price-p45.p:0,th=price*0.00002;
  const a=m10*dir>th&&m45*dir<=th*2,b=FC.imbW(FS,now,5000)*dir>0.2&&FC.imbW(FS,now,50000)*dir<0.1,c=touch>=0.4,nm=side==='up'?'UP':'DOWN';
  const why=`$${Math.abs(d0).toFixed(0)} ${side==='up'?'below':'above'} the strike · touch again ${tp}%<br>Momentum turning ${a?'<b>✓</b>':'✗'} · Flow turning ${b?'<b>✓</b>':'✗'}`;
  if(c&&(a||b)){const o=market.odds&&market.odds[side],ask=o&&o.ask!=null&&Date.now()-o.at<20000?Math.round(o.ask*100):null;
   if(!fwPend&&now-fwLast>90000){fwPend={t:now,side,strike,win:start};fwLast=now}
   fw={h:'FLIP WATCH: '+nm,side,sub:why+(ask!=null?`<br>${side==='up'?'Up':'Down'} is the cheap side, asking ${ask}¢`:'')}}
  else fw={h:c?'CLOSE TO STRIKE':'FAR FROM STRIKE',side:null,sub:why}}
 set('fwCall',fw.h);$('fwCall').className='botcall flipcall '+(fw.side==='up'?'green':fw.side==='down'?'red':'muted');setH('fwSub',fw.sub);
 // BIG FLIP (the radar's flip learner, the GitHub brain's weights)
 const SH=FSH;if(!SH)FC.step(FLB,FS,{price,useS:strike,left:left??0,now});
 if(!SH&&now-fSaved>60000){fSaved=now;try{localStorage.setItem('novaFlipBrain',JSON.stringify({w:FLB.w,n:FLB.n,res:FLB.res.slice(-3000)}))}catch(e){}}
 const pc=x=>x==null?'—':Math.round(x*100)+'%',ST=SH?{n:SH.res?SH.res.length:0,trusted:!!SH.trusted,hiN:SH.hiN,hiHit:SH.hiHit}:FC.stats(FLB);
 setH('bfBrain',SH?`🧠 GitHub brain: ${(SH.n||0).toLocaleString()} answers learned · `+(SH.hiN?`said 60%+ ${SH.hiN.toLocaleString()}s, flip followed ${pc(SH.hiHit)}`:"hasn't said 60%+ yet")+` · ${Math.max(0,Math.round((Date.now()-SH.postedAt)/1000))}s ago`
  :`Learning on this phone (GitHub brain offline): ${ST.n} scored seconds`+(ST.hiN?` · 60%+ → flip ${pc(ST.hiHit)}`:''));
 let bf={h:'WAIT',side:null,sub:''};
 if(price==null)bf.sub='Waiting for spot prices';
 else if(strike==null)bf.sub='No Kalshi strike yet';
 else if(left<30)bf={h:'TOO LATE',side:null,sub:'Under 30s left'};
 else{const r=fRead(SH?SH.w:FLB.w,price,strike,left,now),side=r.dir>0?'up':'down',nm=r.dir>0?'UP':'DOWN',L=r.L;
  const sgn=v=>v==null?'—':(v*r.dir>=0?'+':'−')+'$'+Math.abs(v).toFixed(0);
  const line=`Learned <b>${pc(r.pl)}</b> it crosses ${r.h>=120?'within 2 min':'before the round ends'} · formula ${pc(r.pb)}`+(r.tcap<1?`<br>⏱ The clock allows at most ${pc(r.tcap)} now`:'')+
   `<br><span class="muted">Vol 15s ${Math.round(50+50*L.f15)}% toward · 1m ${Math.round(50+50*L.f60)}% · surge ${Math.exp(L.surge*2).toFixed(1)}x · futures lead ${sgn(L.lead)} · 30s ${sgn(L.pm)}</span>`;
  if(!ST.trusted&&ST.n<1800)bf={h:'LEARNING '+ST.n+'/1800',side:null,sub:line};
  else if(!ST.trusted)bf={h:'NOT PROVEN YET',side:null,sub:line+"<br>Hasn't beaten the plain formula yet: don't trust it"};
  else if(r.pl>=0.6)bf={h:'BIG FLIP LIKELY: '+nm,side,sub:line};
  else bf={h:'NO BIG FLIP SIGNAL',side:null,sub:line}}
 set('bfCall',bf.h);$('bfCall').className='botcall flipcall '+(bf.side==='up'?'green':bf.side==='down'?'red':'muted');setH('bfSub',bf.sub);
 const sd=bf.side||fw.side;box.className='panel botbox wide'+(sd==='up'?' long':sd==='down'?' short':'');
}

// ---- UNIFIED · commitment lock (owner, Dec 21 2026 1:09 AM CT: "Make another new bot" + his UnifiedBTCBot file): his bot runs
// on GitHub exactly as sent (model/unified_runner.py: Coinbase spot + Kraken futures, a river forest learning from 5-minute
// outcomes, his Hysteresis Commitment Lock); this box only shows what it prints, from the same /model/latest?name=both
// request as the other boxes (after5=): its locked STATE, ProbUP, spread / CVD and its committed flips. Display only.
let UN=null;
function renderUnified(){const box=$('uniBox');if(!box)return;const U=UN&&UN.unified,now=Date.now(),hm=t=>new Date(t).toISOString().slice(11,19),ago=ms=>ms<60000?Math.max(0,Math.round(ms/1000))+'s ago':Math.round(ms/60000)+'m ago',mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 if(!U||!U.warm||U.probUp==null){box.className='panel botbox wide';set('uCall',U?'WARMING UP':'…');$('uCall').className='botcall muted';set('uMeta',U?'His bot is connecting to Coinbase spot + Kraken futures':'Waiting for the unified bot’s first post');set('uUp','UP —');set('uDown','DOWN —');$('uBar').style.width='50%';set('uFlow','');set('uAge',UN?'started '+ago(now-(U&&U.started||UN.postedAt)):'');return}
 const stale=now-UN.postedAt>120000,st=U.state,L=st==='LONG',S=st==='SHORT';
 box.className='panel botbox wide'+(stale?'':L?' long':S?' short':'');
 set('uCall',stale?'OFFLINE':L?'▲ LONG · LOCKED':S?'▼ SHORT · LOCKED':'NEUTRAL');$('uCall').className='botcall '+(stale?'muted':L?'green':S?'red':'');
 const f=(U.flips||[])[0];
 set('uMeta',stale?'Last reading '+ago(now-UN.postedAt):(L||S)&&f?`since ${hm(f.at)} UTC @ ${money(f.price)} · held ${mmss((now-f.at)/1000)} · flips only after 60 s at ProbUP ${L?'≤ 30%':'≥ 70%'} for 3 s`:'No commitment yet · enters at ProbUP ≥ 68% with futures $5+ over spot, or ≤ 32% with futures $5+ under');
 set('uUp','UP '+U.probUp.toFixed(1)+'%');set('uDown','DOWN '+(100-U.probUp).toFixed(1)+'%');$('uBar').style.width=U.probUp+'%';
 set('uFlow',`Spot ${money(U.spot)} · Perp ${money(U.perp)} · spread ${U.spread>=0?'+':'−'}$${Math.abs(U.spread).toFixed(2)} · CVD 30s ${U.cvd30>=0?'+':'−'}${Math.abs(U.cvd30).toFixed(2)} BTC · forest ${U.learning?'learning from 5-min outcomes':'learns after 5 min'}`);
 set('uAge','reading '+ago(now-UN.postedAt));
 const fs=(U.flips||[]).slice(0,4),key=fs.map(x=>x.at).join();
 if($('uHist').dataset.k!==key){const el=$('uHist');el.dataset.k=key;el.replaceChildren();for(const x of fs){const d=document.createElement('div');d.className='scanrow';const a=document.createElement('span');a.className='muted';a.textContent=hm(x.at)+' UTC';const b=document.createElement('span');b.className=x.state==='LONG'?'green':'red';b.textContent=(x.state==='LONG'?'▲ LONG':'▼ SHORT')+' @ '+money(x.price);d.append(a,b);el.append(d)}}
}
setInterval(renderUnified,1000);

// every screen frame (60 Hz, or 120 Hz where Safari allows): the chart scrolls and the price updates each frame
function animate(ts){dirty=true;draw();showPrice();requestAnimationFrame(animate)}requestAnimationFrame(animate);setInterval(refresh,250);refresh();setInterval(oracleUpdate,250);oracleUpdate();setInterval(flipUpdate,1000);setTimeout(backfillCoinbase,1500);scanPoll();
