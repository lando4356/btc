'use strict';
// Direct exchange trade transport, batched away from the UI thread.
// Protocol references: github.com/Tucsky/aggr/tree/master/src/worker/exchanges
const N=()=>Date.now()/1000, pending=new Map(), seen=new Map();
function batch(k,p,q,side,t,id){
 p=Number(p);q=Number(q);t=Number(t);
 if(!(p>0&&q>0&&Math.abs(N()-t)<20&&['Buy','Sell'].includes(side)))return;
 if(id!=null){let s=seen.get(k)||new Set();if(s.has(id))return;s.add(id);if(s.size>4000)s.delete(s.values().next().value);seen.set(k,s)}
 const bucket=Math.floor(t*10),key=k+':'+bucket;let b=pending.get(key);
 if(!b){b={k,t,o:p,h:p,l:p,p,buy:0,sell:0,count:0,buyCount:0,sellCount:0};pending.set(key,b)}
 b.h=Math.max(b.h,p);b.l=Math.min(b.l,p);if(t>=b.t){b.p=p;b.t=t}b.count++;b[side==='Buy'?'buyCount':'sellCount']++;b[side==='Buy'?'buy':'sell']+=p*q;
}
setInterval(()=>{if(!pending.size)return;const a=[...pending.values()].sort((x,y)=>x.t-y.t);pending.clear();postMessage({type:'batch',a})},50);
// FLIP · BIG FLIP box: the same raw trades the nonstop flip learner (flip/learner.mjs) reads, one by one (not batched):
// Bitstamp / Kraken / Gemini spot, OKX BTC futures (futures lead + $ volume), Kraken futures ($ volume, backup lead).
const flipRaw=[];function fr(name,p,q,buy,kind){p=+p;q=+q;if(p>0)flipRaw.push([name,p,q>0?q:0,buy?1:0,kind,Date.now()])}
setInterval(()=>{if(flipRaw.length)postMessage({type:'flip',a:flipRaw.splice(0)})},50);
// Sockets reopen right away when the page comes back (iPhone freezes a page in the background and its sockets die).
const SOCKS=[];onmessage=e=>{if(e.data&&e.data.type==='wake')for(const s of SOCKS)s.wake()};
function open(name,url,subs,handle,ping){const S={ws:null,last:0,delay:1000,retry:null,kill:null};SOCKS.push(S);function connect(){clearTimeout(S.retry);S.retry=null;let w,watch,pinger;const state=s=>postMessage({type:'status',name,s});try{w=new WebSocket(url)}catch{S.retry=setTimeout(connect,S.delay);return}S.ws=w;const done=()=>{clearInterval(watch);clearInterval(pinger)};S.kill=()=>{done();w.onopen=w.onclose=w.onmessage=w.onerror=null;try{w.close()}catch{}};state('connecting');w.onopen=()=>{state('connected');S.delay=1000;S.last=N();for(const sub of subs)w.send(JSON.stringify(sub));watch=setInterval(()=>{if(N()-S.last>25)w.close()},5000);if(ping)pinger=setInterval(()=>{if(w.readyState===1)w.send(JSON.stringify(ping))},15000)};w.onmessage=e=>{S.last=N();try{handle(JSON.parse(e.data))}catch{}};w.onerror=()=>w.close();w.onclose=()=>{done();if(S.ws!==w)return;S.ws=null;state('reconnecting');S.delay=Math.min(20000,S.delay*1.5);S.retry=setTimeout(connect,S.delay)}}
 S.wake=()=>{if(S.ws&&S.ws.readyState===1&&N()-S.last<3)return;if(S.ws){S.kill();S.ws=null}S.delay=1000;connect()};connect()}
// coinbase: moved to the page (Coinbase Exchange matches, one message per trade, no batching)
open('bitstamp','wss://ws.bitstamp.net/',[{event:'bts:subscribe',data:{channel:'live_trades_btcusd'}}],d=>{const x=d.data;if(d.event==='trade'&&d.channel==='live_trades_btcusd'&&x){batch('bitstamp',x.price,x.amount,+x.type===0?'Buy':'Sell',Number(x.microtimestamp)/1e6,x.id);fr('Bitstamp',x.price,x.amount,+x.type===0,'spot')}});
open('krakenspot','wss://ws.kraken.com/v2',[{method:'subscribe',params:{channel:'trade',symbol:['BTC/USD'],snapshot:false}}],d=>{if(d.channel==='trade'&&d.type==='update')for(const x of d.data||[])if(x.symbol==='BTC/USD'){batch('krakenspot',x.price,x.qty,x.side==='buy'?'Buy':'Sell',Date.parse(x.timestamp)/1000,x.trade_id);fr('Kraken',x.price,x.qty,x.side==='buy','spot')}});
open('bybit','wss://stream.bybit.com/v5/public/linear',[{op:'subscribe',args:['publicTrade.BTCUSDT']}],d=>{if(d.topic==='publicTrade.BTCUSDT')for(const x of d.data||[])batch('bybit',x.p,x.v,x.S,+x.T/1000,x.i)},{op:'ping'});
open('gemini','wss://api.gemini.com/v1/marketdata/btcusd?trades=true&bids=false&offers=false&heartbeat=true',[],d=>{if(d.type==='update'&&d.events)for(const e of d.events)if(e.type==='trade')fr('Gemini',e.price,e.amount,e.makerSide==='ask','spot')});
open('okxfut','wss://ws.okx.com:8443/ws/v5/public',[{op:'subscribe',args:[{channel:'trades',instId:'BTC-USDT-SWAP'}]}],d=>{if(d.data&&d.arg&&d.arg.channel==='trades')for(const x of d.data)fr('OKX futures',x.px,x.sz,x.side==='buy','okx')});
open('krakenfut','wss://futures.kraken.com/ws/v1',[{event:'subscribe',feed:'trade',product_ids:['PF_XBTUSD']}],d=>{if(d.feed==='trade'&&d.price>0)fr('Kraken futures',d.price,d.qty,d.side==='buy','krf')});
