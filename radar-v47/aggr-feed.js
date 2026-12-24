// /pro's aggr.trade feed: the same 33 BTC markets as /unified (and aggr.trade), each straight from the exchange, no keys.
// The exchange list and the parsing below are copied from radar-v47/unified.html (bot/test/pro-page.check.mjs checks they
// stay the same). startAggr(onTrade, onLiq): every trade as (market, price, size, buy, exchange time, size is already USD),
// every liquidation as (market, price, size, was a long). Returns stop().
const VENUES={'Coinbase':['spot','USD'],'Bitstamp':['spot','USD'],'Kraken':['spot','USD'],'Bitfinex':['spot','USD'],'Gemini':['spot','USD'],'Binance':['spot','USDT'],'Binance.US':['spot','USDT'],
 'Gate.io':['spot','USDT'],'MEXC':['spot','USDT'],'Bitget':['spot','USDT'],'Bybit spot':['spot','USDT'],'OKX spot':['spot','USDT'],'HTX':['spot','USDT'],'Crypto.com':['spot','USDT'],'Poloniex':['spot','USDT'],
 'Bybit futures':['perp','USDT'],'OKX futures':['perp','USDT'],'Kraken futures':['perp','USD'],'Bitget futures':['perp','USDT'],'Gate futures':['perp','USDT'],'MEXC futures':['perp','USDT'],'Deribit':['perp','USD'],
 'Binance futures':['perp','USDT'],'Binance COIN-M':['perp','USD'],'Bybit inverse':['perp','USD'],'OKX inverse':['perp','USD'],'BitMEX':['perp','USD'],'Bitfinex futures':['perp','USDT'],'HTX futures':['perp','USDT'],
 'Crypto.com futures':['perp','USD'],'Hyperliquid':['perp','USD'],'dYdX':['perp','USD'],'Phemex':['perp','USDT']};
let stopped=true;const open=new Set();
function vfeed(name,url,subs,onmsg,ping){ // one exchange websocket, reconnecting (backs off quietly when an exchange refuses your country)
  let ws,pi=null;if(stopped)return;vfeed.n=vfeed.n||{};try{ws=new WebSocket(url);ws.binaryType='arraybuffer'}catch(e){return}
  open.add(ws);ws.onopen=()=>{(subs||[]).forEach(m=>ws.send(typeof m==='string'?m:JSON.stringify(m)));if(ping)pi=setInterval(()=>{try{ws.send(typeof ping[0]==='string'?ping[0]:JSON.stringify(ping[0]))}catch(e){}},ping[1])};
  ws.onmessage=async e=>{vfeed.n[name]=0;let t=e.data;
    if(typeof t!=='string'){try{t=await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream('gzip'))).text()}catch(x){return}} // HTX sends gzip
    if(t==='pong')return;let m;try{m=JSON.parse(t)}catch(x){return}try{onmsg(m,ws)}catch(x){}};
  ws.onclose=()=>{clearInterval(pi);open.delete(ws);if(stopped)return;const n=vfeed.n[name]||0;vfeed.n[name]=n+1;setTimeout(()=>vfeed(name,url,subs,onmsg,ping),Math.min(60000,3000*2**n))};
  ws.onerror=()=>{try{ws.close()}catch(e){}};
}
function feeds(agg,aggLiq){ // aggr.trade's BTC markets, each straight from the exchange (no keys)
  const A=agg,L=aggLiq;
  // ---- spot ----
  vfeed('Coinbase','wss://ws-feed.exchange.coinbase.com',[{type:'subscribe',product_ids:['BTC-USD'],channels:['matches','heartbeat']}],m=>{
    if(m.type==='match'||m.type==='last_match')A('Coinbase',+m.price,m.size*m.price,m.side==='sell',Date.parse(m.time))}); // maker sell = taker buy // maker sell = taker buy; ticker = top of book (spoof check)
  vfeed('Bitstamp','wss://ws.bitstamp.net',[{event:'bts:subscribe',data:{channel:'live_trades_btcusd'}}],m=>{if(m.event!=='trade')return;const d=typeof m.data==='string'?JSON.parse(m.data):m.data;A('Bitstamp',+d.price,d.amount*d.price,+d.type===0,d.microtimestamp?d.microtimestamp/1000:0)});
  vfeed('Kraken','wss://ws.kraken.com/v2',[{method:'subscribe',params:{channel:'trade',symbol:['BTC/USD']}}],m=>{if(m.channel==='trade'&&m.type==='update'&&m.data)m.data.forEach(d=>A('Kraken',+d.price,d.qty*d.price,d.side==='buy',Date.parse(d.timestamp)))},[{method:'ping'},30000]);
  vfeed('Bitfinex','wss://api-pub.bitfinex.com/ws/2',[{event:'subscribe',channel:'trades',symbol:'tBTCUSD'}],m=>{if(Array.isArray(m)&&m[1]==='te'&&Array.isArray(m[2])){const a=+m[2][2],px=+m[2][3];A('Bitfinex',px,Math.abs(a)*px,a>0,+m[2][1])}});
  vfeed('Gemini','wss://api.gemini.com/v1/marketdata/btcusd?trades=true&bids=false&offers=false&heartbeat=false',null,m=>{if(m.type==='update'&&m.events&&m.socket_sequence>0)m.events.forEach(e=>{if(e.type==='trade')A('Gemini',+e.price,e.amount*e.price,e.makerSide==='ask')})});
  vfeed('Binance','wss://data-stream.binance.vision/ws/btcusdt@trade',null,d=>{if(d.e==='trade')A('Binance',+d.p,d.q*d.p,!d.m,+d.T)});
  vfeed('Binance.US','wss://stream.binance.us:9443/ws/btcusdt@trade',null,d=>{if(d.e==='trade')A('Binance.US',+d.p,d.q*d.p,!d.m,+d.T)});
  vfeed('Gate.io','wss://api.gateio.ws/ws/v4/',[{time:Math.floor(Date.now()/1000),channel:'spot.trades',event:'subscribe',payload:['BTC_USDT']}],m=>{if(m.channel==='spot.trades'&&m.event==='update'&&m.result){const r=m.result;A('Gate.io',+r.price,r.amount*r.price,r.side==='buy',+r.create_time_ms)}},[{time:0,channel:'spot.ping'},20000]);
  vfeed('MEXC','wss://wbs.mexc.com/ws',[{method:'SUBSCRIPTION',params:['spot@public.deals.v3.api@BTCUSDT']}],m=>{const d=m.d&&m.d.deals;if(Array.isArray(d))d.forEach(x=>A('MEXC',+x.p,x.v*x.p,x.S===1,+x.t))},[{method:'PING'},20000]); // MEXC's JSON stream (it may only serve its newer protobuf one)
  vfeed('Bitget','wss://ws.bitget.com/v2/ws/public',[{op:'subscribe',args:[{instType:'SPOT',channel:'trade',instId:'BTCUSDT'}]}],m=>{if(m.arg&&m.arg.channel==='trade'&&Array.isArray(m.data)&&m.action!=='snapshot')m.data.forEach(d=>A('Bitget',+d.price,d.size*d.price,d.side==='buy',+d.ts))},['ping',25000]);
  vfeed('Bybit spot','wss://stream.bybit.com/v5/public/spot',[{op:'subscribe',args:['publicTrade.BTCUSDT']}],m=>{if(m.topic==='publicTrade.BTCUSDT'&&m.data)m.data.forEach(d=>A('Bybit spot',+d.p,d.v*d.p,d.S==='Buy',+d.T))},[{op:'ping'},20000]);
  vfeed('HTX','wss://api.huobi.pro/ws',[{sub:'market.btcusdt.trade.detail',id:'t'}],(m,ws)=>{if(m.ping){ws.send(JSON.stringify({pong:m.ping}));return}if(m.tick&&Array.isArray(m.tick.data))m.tick.data.forEach(d=>A('HTX',+d.price,d.amount*d.price,d.direction==='buy',+d.ts))});
  vfeed('Poloniex','wss://ws.poloniex.com/ws/public',[{event:'subscribe',channel:['trades'],symbols:['BTC_USDT']}],m=>{if(m.channel==='trades'&&Array.isArray(m.data))m.data.forEach(d=>A('Poloniex',+d.price,+d.amount||d.quantity*d.price,d.takerSide==='buy',+d.ts))},[{event:'ping'},25000]);
  // ---- perpetual futures + liquidations ----
  vfeed('Bybit futures','wss://stream.bybit.com/v5/public/linear',[{op:'subscribe',args:['publicTrade.BTCUSDT','allLiquidation.BTCUSDT']}],m=>{
    if(m.topic==='publicTrade.BTCUSDT'&&m.data)m.data.forEach(d=>A('Bybit futures',+d.p,d.v*d.p,d.S==='Buy',+d.T));
    else if(m.topic==='allLiquidation.BTCUSDT'&&m.data)[].concat(m.data).forEach(d=>L('Bybit futures',+d.p,d.v*d.p,d.S==='Buy',+d.T))},[{op:'ping'},20000]); // Buy = a long was liquidated
  vfeed('OKX futures','wss://ws.okx.com:8443/ws/v5/public',[{op:'subscribe',args:[{channel:'trades',instId:'BTC-USDT-SWAP'},{channel:'trades',instId:'BTC-USDT'},{channel:'liquidation-orders',instType:'SWAP'}]}],m=>{
    if(!m.arg||!m.data)return;const ch=m.arg.channel;
    if(ch==='trades'){const fut=m.arg.instId==='BTC-USDT-SWAP';m.data.forEach(d=>A(fut?'OKX futures':'OKX spot',+d.px,(fut?d.sz*0.01:+d.sz)*d.px,d.side==='buy',+d.ts))} // 1 swap contract = 0.01 BTC
    else if(ch==='liquidation-orders')m.data.forEach(o=>{if(o.instId==='BTC-USDT-SWAP'||o.instFamily==='BTC-USDT')(o.details||[]).forEach(d=>L('OKX futures',+d.bkPx,d.sz*0.01*d.bkPx,d.posSide==='long'||(d.posSide==='net'&&d.side==='sell'),+d.ts))})},['ping',25000]);
  vfeed('Kraken futures','wss://futures.kraken.com/ws/v1',[{event:'subscribe',feed:'trade',product_ids:['PF_XBTUSD']}],m=>{if(m.feed==='trade'&&m.price>0)A('Kraken futures',+m.price,m.qty*m.price,m.side==='buy',+m.time)});
  vfeed('Bitget futures','wss://ws.bitget.com/v2/ws/public',[{op:'subscribe',args:[{instType:'USDT-FUTURES',channel:'trade',instId:'BTCUSDT'}]}],m=>{if(m.arg&&m.arg.channel==='trade'&&Array.isArray(m.data)&&m.action!=='snapshot')m.data.forEach(d=>A('Bitget futures',+d.price,d.size*d.price,d.side==='buy',+d.ts))},['ping',25000]);
  vfeed('Gate futures','wss://fx-ws.gateio.ws/v4/ws/usdt',[{time:Math.floor(Date.now()/1000),channel:'futures.trades',event:'subscribe',payload:['BTC_USDT']}],m=>{if(m.channel==='futures.trades'&&m.event==='update'&&Array.isArray(m.result))m.result.forEach(d=>A('Gate futures',+d.price,Math.abs(d.size)*0.0001*d.price,d.size>0,+d.create_time_ms))},[{time:0,channel:'futures.ping'},20000]); // 1 contract = 0.0001 BTC
  let mexFirst=true;
  vfeed('MEXC futures','wss://contract.mexc.com/edge',[{method:'sub.deal',param:{symbol:'BTC_USDT'}}],m=>{if(m.channel!=='push.deal'||!m.data)return;if(mexFirst){mexFirst=false;return}[].concat(m.data).forEach(d=>A('MEXC futures',+d.p,d.v*0.0001*d.p,d.T===1,+d.t))},[{method:'ping'},15000]); // 1 contract = 0.0001 BTC
  vfeed('Deribit','wss://www.deribit.com/ws/api/v2',[{jsonrpc:'2.0',id:1,method:'public/subscribe',params:{channels:['trades.BTC-PERPETUAL.100ms']}}],m=>{if(m.params&&Array.isArray(m.params.data))m.params.data.forEach(d=>{A('Deribit',+d.price,+d.amount,d.direction==='buy',+d.timestamp,true);if(d.liquidation)for(const w of String(d.liquidation))if(w==='T'||w==='M')L('Deribit',+d.price,+d.amount,w==='T'?d.direction==='sell':d.direction==='buy',+d.timestamp)})}); // liquidation: T = taker side liquidated, M = maker side, MT = both (direction is the taker's) // amount = dollars; liquidation trades are flagged (.raw needs a logged-in connection, so the public 100ms channel)
  vfeed('Binance futures','wss://fstream.binance.com/stream?streams=btcusdt@aggTrade/btcusdt@forceOrder',null,m=>{const d=m.data||m;
    if(d.e==='aggTrade')A('Binance futures',+d.p,d.q*d.p,!d.m,+d.T);else if(d.e==='forceOrder'&&d.o&&d.o.s==='BTCUSDT'){const px=+d.o.ap||+d.o.p;L('Binance futures',px,d.o.q*px,d.o.S==='SELL',+d.o.T)}});
  vfeed('Binance COIN-M','wss://dstream.binance.com/stream?streams=btcusd_perp@aggTrade/btcusd_perp@forceOrder',null,m=>{const d=m.data||m; // 1 contract = $100
    if(d.e==='aggTrade')A('Binance COIN-M',+d.p,d.q*100,!d.m,+d.T,true);else if(d.e==='forceOrder'&&d.o)L('Binance COIN-M',+d.o.ap||+d.o.p,d.o.q*100,d.o.S==='SELL',+d.o.T)});
  vfeed('Bybit inverse','wss://stream.bybit.com/v5/public/inverse',[{op:'subscribe',args:['publicTrade.BTCUSD']}],m=>{if(m.topic==='publicTrade.BTCUSD'&&m.data)m.data.forEach(d=>A('Bybit inverse',+d.p,+d.v,d.S==='Buy',+d.T,true))},[{op:'ping'},20000]);
  vfeed('OKX inverse','wss://ws.okx.com:8443/ws/v5/public',[{op:'subscribe',args:[{channel:'trades',instId:'BTC-USD-SWAP'}]}],m=>{if(m.arg&&m.arg.channel==='trades'&&m.data)m.data.forEach(d=>A('OKX inverse',+d.px,d.sz*100,d.side==='buy',+d.ts,true))},['ping',25000]);
  vfeed('BitMEX','wss://ws.bitmex.com/realtime?subscribe=trade:XBTUSD',null,m=>{if(m.table==='trade'&&m.action==='insert'&&m.data)m.data.forEach(d=>A('BitMEX',+d.price,+d.size,d.side==='Buy',Date.parse(d.timestamp),true))});
  vfeed('Bitfinex futures','wss://api-pub.bitfinex.com/ws/2',[{event:'subscribe',channel:'trades',symbol:'tBTCF0:USTF0'}],m=>{if(Array.isArray(m)&&m[1]==='te'&&Array.isArray(m[2])){const a=+m[2][2],px=+m[2][3];A('Bitfinex futures',px,Math.abs(a)*px,a>0,+m[2][1])}});
  vfeed('HTX futures','wss://api.hbdm.com/linear-swap-ws',[{sub:'market.BTC-USDT.trade.detail',id:'t'}],(m,ws)=>{if(m.ping){ws.send(JSON.stringify({pong:m.ping}));return}if(m.tick&&Array.isArray(m.tick.data))m.tick.data.forEach(d=>A('HTX futures',+d.price,+d.trade_turnover||(+d.quantity||d.amount*0.001)*d.price,d.direction==='buy',+d.ts))});
  const cdc={};
  vfeed('Crypto.com','wss://stream.crypto.com/exchange/v1/market',[{id:1,method:'subscribe',params:{channels:['trade.BTC_USDT','trade.BTCUSD-PERP']}}],(m,ws)=>{
    if(m.method==='public/heartbeat'){ws.send(JSON.stringify({id:m.id,method:'public/respond-heartbeat'}));return}
    const r=m.result;if(!r||!Array.isArray(r.data))return;const perp=r.instrument_name==='BTCUSD-PERP',last=cdc[r.instrument_name],nw=(a,b)=>a.length!==b.length?a.length>b.length:a>b;
    // each (re)subscribe starts with the last 50 trades: only trade IDs newer than the newest already seen count (the very first push is history)
    for(const d of r.data){const id=String(d.d||'');if(last!==undefined&&id&&nw(id,last))A(perp?'Crypto.com futures':'Crypto.com',+d.p,d.q*d.p,d.s==='BUY',+d.t);if(id&&(cdc[r.instrument_name]===undefined||nw(id,cdc[r.instrument_name])))cdc[r.instrument_name]=id}});
  let hl=true;
  vfeed('Hyperliquid','wss://api.hyperliquid.xyz/ws',[{method:'subscribe',subscription:{type:'trades',coin:'BTC'}}],m=>{if(m.channel!=='trades'||!Array.isArray(m.data))return;if(hl){hl=false;return}m.data.forEach(d=>A('Hyperliquid',+d.px,d.sz*d.px,d.side==='B',+d.time))},[{method:'ping'},50000]);
  vfeed('dYdX','wss://indexer.dydx.trade/v4/ws',[{type:'subscribe',channel:'v4_trades',id:'BTC-USD'}],m=>{if(m.type==='channel_data'&&m.contents&&Array.isArray(m.contents.trades))m.contents.trades.forEach(d=>A('dYdX',+d.price,d.size*d.price,d.side==='BUY',Date.parse(d.createdAt)))});
  vfeed('Phemex','wss://ws.phemex.com',[{id:1,method:'trade_p.subscribe',params:['BTCUSDT']}],m=>{if(Array.isArray(m.trades_p)&&m.type==='incremental')m.trades_p.forEach(d=>A('Phemex',+d[2],d[3]*d[2],d[1]==='Buy',d[0]/1e6))},[{id:0,method:'server.ping',params:[]},20000]);
}
export function startAggr(onTrade,onLiq){stopped=false;feeds(onTrade,onLiq);return()=>{stopped=true;for(const ws of open)ws.close();open.clear()}}
export {VENUES};
