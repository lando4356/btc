const assert=require('node:assert/strict');
const {evaluate,twap,tape}=require('../../radar-v47/btc15-live.js');
function fixture(sign){let t=900300,market={start:900000,end:900900,official_strike:65000},spot=65000+50*sign,prices={coinbase:{price:spot,ts:t,received:t},chainlink:{price:65000+2*sign,ts:t,received:t},kraken:{price:spot*(1+sign*.0003),ts:t,received:t}},q=[],basis={kraken:[]},h=[];for(let sec=124;sec>=0;sec--)for(let i=0;i<(sec<15?12:6);i++)q.push([t-sec-i*.05,65000+(sec<1?50*sign:0),1,sign===1?'Buy':'Sell']);q.sort((a,b)=>a[0]-b[0]);for(let i=64;i>2;i--)basis.kraken.push([t-i,0]);for(let i=250;i>=0;i--)h.push([t-i,65000+3*Math.sin(i)]);return [t,market,prices,q,basis,h]}
for(let s of [1,-1])assert.equal(evaluate(...fixture(s)).action,s===1?'LONG ALIGNMENT':'SHORT ALIGNMENT');
let missing=fixture(1);missing[1].official_strike=null;assert.equal(evaluate(...missing).action,'SCANNING');let stale=fixture(1);stale[2].coinbase.received-=10;assert.equal(evaluate(...stale).action,'SCANNING');
assert.equal(twap([[40,100,1,'Buy'],...[45,50,55,60,65,70,75,80,85,90,95,100].map(t=>[t,t<50?100:200,1,'Buy'])],100),(100*10+200*50)/60);
assert.equal(tape([[99,100,3,'Buy'],[99,100,1,'Sell']],100,15).ofi,.5);
console.log('BTC15 browser confluence checks passed');
