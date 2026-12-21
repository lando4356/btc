// KXBTC15M observer. All prices are in dollars, timestamps in Unix seconds.
export function predict(m,book,received,now,spotTime) {
 const wait=reason=>({side:'WAIT',reason});
 if(!Number.isFinite(now)||!/^KXBTC15M-[A-Z0-9-]+$/.test(m?.ticker)||!m.valid||!(m.strike>0)||m.end-m.start!==900||!(m.start<=now&&now<m.end))return wait('No active round');
 if(!Number.isFinite(received)||received>now+1||now-received>8||received<m.start)return wait('Book stale');
 if(!Number.isFinite(spotTime)||spotTime>now+1||now-spotTime>8)return wait('Spot stale');
 const best=k=>Math.max(0,...(book?.[k]||[]).filter(x=>x.size>0&&Number.isFinite(x.price)).map(x=>x.price));
 const bid=best('yes'),ask=1-best('no');
 if(!(bid>0&&ask<1&&ask>=bid-1e-9&&ask-bid<=.1000001))return wait('Missing, crossed or wide book');
 const p=(bid+ask)/2,elapsed=now-m.start;
 const side=elapsed<600||elapsed>=840?'WAIT':p>=.8-1e-9?'LONG':p<=.2+1e-9?'SHORT':'WAIT';
 return {side,p,bid,ask,reason:elapsed<600?'Wait for five minutes remaining':elapsed>=840?'Settlement minute':side==='WAIT'?'Below 80% threshold':'Market-implied direction'}
}

