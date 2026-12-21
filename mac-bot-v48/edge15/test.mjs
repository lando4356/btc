import {predict} from './signal.mjs'
import assert from 'node:assert/strict'
const m={ticker:'KXBTC15M-TEST',strike:47000,start:900,end:1800,valid:true};
const run=(y,n,t=1500,b=t,s=t,market=m)=>predict(market,{yes:[{price:y,size:1}],no:[{price:n,size:2}]},b,t,s).side;
assert.equal(run(.79,.19),'LONG');assert.equal(run(.19,.79),'SHORT')
for(const a of [[.49,.49],[.7,.1],[.9,.2],[0,.95],[.9,.09,910],[.9,.09,1750],[.9,.09,1800],[.9,.09,1500,1491],[.9,.09,1500,1500,1491],[.9,.09,1500,1500,1500,{...m,valid:false}]])assert.equal(run(...a),'WAIT')
console.log('12 direction and veto tests passed')

assert.equal(run(.79,.19,1499.99),'WAIT')
assert.equal(run(.79,.19,1739.9),'LONG')
assert.equal(run(.79,.19,1740),'WAIT')
