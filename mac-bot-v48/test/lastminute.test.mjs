import test from 'node:test';
import assert from 'node:assert/strict';
import {decide,orderBody} from '../src/lastminute-rule.mjs';
import {KBook} from '../src/book.mjs';
import {buildConfig} from '../src/config.mjs';
const market={ticker:'KXBTC15M-TEST',strike:44000,status:'active',strikeType:'greater_or_equal',openMs:0,closeMs:900000,checked:600000};
const limits=buildConfig({}).limits;
const run=(left=300,yes=81,no=17,changes={})=>{
 const now=900000-left*1000,b=new KBook(market.ticker);
 b.applySnapshot({yes:[[yes,2]],no:[[no,2]]},now);
 return decide({market:{...market,checked:now},top:b.top(),feeds:3,now,spotTime:now,updated:now,cash:100,limits,...changes});
};
test('only EDGE15 between the cutoffs',()=>{
 assert.equal(run().side,'yes');assert.equal(run(61,17,81).side,'no');
 for(const t of [899,301,300.001,60,59,1,0])assert.equal(run(t).act,'none');
 for(const a of [[49,50],[1,98]])assert.equal(run(20,...a).act,'none');
 assert.equal(run(120,49,50).act,'none');
});
test('account, stop, duplicate and data vetoes',()=>{
 for(const x of [{stop:true},{used:true},{cash:null},{cash:10},{cash:16},{feeds:2},{updated:597999},{spotTime:590000},{market:{...market,status:'closed'}},{market:{...market,checked:0}},{limits:{...limits,minSecondsLeft:310}}])
 assert.equal(run(300,81,17,x).act,'none',JSON.stringify(x));
});
test('one IOC contract, both sides',()=>{
 for(const [a,b,dir,p] of [[81,17,'bid','0.8300'],[17,81,'ask','0.1700']]){
 const d=run(150,a,b),o=orderBody({...d,ticker:market.ticker,id:'test'});
 assert.equal(o.count,'1');assert.equal(o.price,p);assert.equal(o.side,dir);assert.equal(o.time_in_force,'immediate_or_cancel');
 }
});
import {dailyOK} from '../src/lastminute-rule.mjs';
test('price, contract and daily loss caps',()=>{
 for(const caps of [{maxPriceCents:80},{minPriceCents:85},{maxContracts:0}])assert.equal(run(200,81,17,{limits:{...limits,...caps}}).act,'none');
 assert.equal(dailyOK({},40,1000,.1),true);
 assert.equal(dailyOK({a:{mode:'real',status:'reserved'}},40,1000,.04),false);
 assert.equal(dailyOK({a:{mode:'real',at:999,result:'no',won:false,cost:.9}},40,1000,.04),false);
});

import {edgeLimits} from '../src/lastminute-rule.mjs';
test('EDGE15 account with $10 and no prior exposure',()=>{
 const caps=edgeLimits(limits);
 assert.equal(caps.floorDollars,9);
 assert.equal(caps.maxBetFraction,.1);
 for(const [yes,no] of [[81,17],[17,81]]){
  const d=run(300,yes,no,{limits:caps,cash:10});
  assert.equal(d.act,'buy');assert.equal(d.count,1);assert.ok(d.cost<=1);
  assert.equal(run(300,yes,no,{limits:caps,cash:9.99}).act,'none');
 }
 assert.equal(run(300,94,4,{limits:caps,cash:10}).act,'none');
 assert.equal(dailyOK({},10,5000,.1),true);
 assert.equal(dailyOK({a:{mode:'real',at:0,result:'no',won:false,cost:.83}},100,5000,.1),false);
 assert.equal(dailyOK({a:{mode:'real',at:0,result:'no',won:false,cost:.83}},10,86400001,.1),true);
 assert.equal(edgeLimits({...limits,maxBetFraction:.02}).maxBetFraction,.02);
 assert.equal(edgeLimits({...limits,floorDollars:30}).floorDollars,30);
});
