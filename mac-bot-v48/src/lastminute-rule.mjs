// Compatibility filename. EDGE15 is the sole source of direction.
import { predict } from '../edge15/signal.mjs';
export const kalshiFeeDollars = (count, priceCents) => { const p = priceCents / 100; return Math.ceil(0.07 * count * p * (1 - p) * 10000 - 1e-6) / 10000; };


export function decide({market,top,now,updated,spotTime,feeds,stop,used,cash,limits}) {
  const wait=why=>({act:'none',why});
  if(stop || used) return wait(stop?'STOP':'round already attempted');
  if(!(feeds>=3 && now>=updated && now-updated<=Math.min(2000,limits.maxBookAgeMs??2000))) return wait('feed or book stale');
  const m={ticker:market.ticker,start:market.openMs/1000,end:market.closeMs/1000,
    strike:market.strike,valid:market.status==='active' && ['greater','greater_or_equal'].includes(market.strikeType)
      && now>=market.checked && now-market.checked<=8000};
  const book={yes:[{price:top.yesBid/100,size:top.yesBidQty}],no:[{price:top.noBid/100,size:top.noBidQty}]};
  const r=predict(m,book,updated/1000,now/1000,spotTime/1000);
  if(r.side==='WAIT') return wait(r.reason);
  const side=r.side==='LONG'?'yes':'no', ask=top[side+'Ask'];
  if(!((limits.maxContracts??1)>=1 && ask>=(limits.minPriceCents??0) && ask<=(limits.maxPriceCents??100) && market.closeMs-now>1000*Math.max(60,limits.minSecondsLeft) && top[side+'AskQty']>=1 && ask>0 && ask<100))
    return wait('insufficient time or liquidity');
  // Reserve a full dollar per contract including fees. No resizing or transfers.
  if(!(Number.isFinite(cash) && cash-1>=limits.floorDollars && cash*limits.maxBetFraction>=1 && limits.maxBuysPerWindow>=1))
    return wait('cash floor or order size limit');
  return {act:'buy',side,askCents:ask,count:1,cost:ask/100+kalshiFeeDollars(1,ask),p:r.p};
}

// Kalshi V2 order body on the YES book. Buy UP at a = bid YES at a; buy DOWN at a = ask (sell) YES at 100 - a.
export function orderBody({ ticker, side, askCents, count, id }) {
  const yes = side === "yes" ? askCents : 100 - askCents;
  return { ticker, client_order_id: id, side: side === "yes" ? "bid" : "ask", count: String(count), price: (Math.round(yes * 100) / 10000).toFixed(4), time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross" };
}


// Reserve a dollar for every unresolved order and count gross losses over 24h.
export function dailyOK(bets,cash,now,fraction){
  const cap=Math.min(.1,Number(fraction??.1));
  let loss=0;
  for(const b of Object.values(bets)){
    if(b.mode!=='real'||b.status==='unfilled')continue;
    if(!b.result)loss+=1;
    else if(!b.won && now-b.at<86400000)loss+=b.cost;
  }
  return Number.isFinite(cash)&&loss+1<=Math.min(1,cash*cap);
}

// EDGE15 alone migrates the stock v48 settings. Retain stricter custom caps.
export function edgeLimits(limits) {
  const floor=Number(limits.floorDollars),fraction=Number(limits.maxBetFraction);
  if(!Number.isFinite(floor)||!Number.isFinite(fraction))throw Error('Invalid account settings');
  return {...limits,
    floorDollars:floor===15?9:Math.max(9,floor),
    maxBetFraction:fraction === 0.03 ? 0.10 :Math.min(.10,fraction),
    maxContracts:Math.min(1,limits.maxContracts??1),
    maxPriceCents:Math.min(90,limits.maxPriceCents??90),
    maxDailyLossFraction:Math.min(.1,limits.maxDailyLossFraction??.1)
  };
}
