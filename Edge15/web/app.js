'use strict';
const $=id=>document.getElementById(id), LC=window.LightweightCharts;
const green='#43d8a5',red='#fa6e81',muted='#8b9db2';
if (!LC) throw new Error('Bundled Lightweight Charts failed to load');
const chart=LC.createChart($('chart'),{
 autoSize:true,layout:{background:{type:'solid',color:'#111b28'},textColor:muted,attributionLogo:true},
 grid:{vertLines:{color:'#1a293b'},horzLines:{color:'#1a293b'}},
 rightPriceScale:{borderColor:'#213044',scaleMargins:{top:.12,bottom:.12}},
 timeScale:{borderColor:'#213044',timeVisible:true,secondsVisible:true,tickMarkFormatter:t=>typeof t==='number'?new Date(t*1000).toLocaleTimeString([], {hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'}):String(t),rightOffset:4,barSpacing:9,shiftVisibleRangeOnNewBar:true},
 localization:{locale:'en-US',timeFormatter:t=>typeof t==='number'?new Date(t*1000).toLocaleString():String(t),priceFormatter:p=>p.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})},
 crosshair:{mode:LC.CrosshairMode.Normal}
});
const candle=chart.addSeries(LC.CandlestickSeries,{upColor:green,downColor:red,borderVisible:false,wickUpColor:green,wickDownColor:red});
const volume=chart.addSeries(LC.HistogramSeries,{priceFormat:{type:'volume'},priceLineVisible:false,lastValueVisible:false},1);
chart.panes()[1].setHeight(76);
const markers=LC.createSeriesMarkers(candle,[]);
let vwapLine=null,minutes=5,raw=new Map(),shown=[],meta=null,marks=[],dirty=false,rebuild=true,markerSignature='',socket=null,lastMessage=0,connected=false,framePending=false;
const money=v=>Number.isFinite(v)?'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const amount=v=>Number.isFinite(v)?(v>=0?'+':'')+v.toFixed(2):'—';
const timefmt=t=>new Date(t*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
function combineBars(){
 const result=[];
 // The bridge emits bars in ascending time; sorting also handles reconnects.
 for(const [t,o,h,l,c,v] of [...raw.values()].sort((a,b)=>a[0]-b[0])){
  const time=Math.floor(t/minutes)*minutes, prev=result.at(-1);
  if(prev&&prev.time===time){prev.high=Math.max(prev.high,h);prev.low=Math.min(prev.low,l);prev.close=c;prev.volume+=v;}
  else result.push({time,open:o,high:h,low:l,close:c,volume:v});
 }
 return result;
}
function price(b){return {time:b.time,open:b.open,high:b.high,low:b.low,close:b.close};}
function vol(b){return {time:b.time,value:b.volume,color:b.close>=b.open?'#267e68':'#9e4656'};}
function renderBars(){
 const next=combineBars();
 if(!next.length){if(rebuild){candle.setData([]);volume.setData([]);shown=[];}return;}
 const last=shown.at(-1), oldRange=chart.timeScale().getVisibleLogicalRange();
 if(rebuild||!last||next[0].time!==shown[0].time){
  const prices=[],volumes=[];let prev=null;
  for(const b of next){
   if(prev!==null&&b.time-prev>minutes){prices.push({time:prev+minutes});volumes.push({time:prev+minutes});}
   prices.push(price(b));volumes.push(vol(b));prev=b.time;
  }
  candle.setData(prices);volume.setData(volumes);
  if(rebuild||!oldRange)chart.timeScale().setVisibleLogicalRange({from:Math.max(-10,prices.length-65),to:prices.length+4});
  else if(oldRange)chart.timeScale().scrollToRealTime();
  markerSignature='';rebuild=false;
 }else{
  let prev=last.time;
  for(const b of next.filter(x=>x.time>=last.time)){
   if(b.time>prev+minutes){candle.update({time:prev+minutes});volume.update({time:prev+minutes});}
   if(b.time!==last.time||b.open!==last.open||b.high!==last.high||b.low!==last.low||b.close!==last.close||b.volume!==last.volume){
    candle.update(price(b));volume.update(vol(b));
   }
   prev=b.time;
  }
 }
 shown=next;
 const markerData=[];
 for(const [t,p,side] of marks){
  const bucket=Math.floor(t/minutes)*minutes;
  // Only annotate a real observed candle. If none existed in the signal bucket,
  // the exact event is still listed below the chart.
  if(!next.some(b=>b.time===bucket))continue;
  markerData.push({time:bucket,position:side==='LONG'?'belowBar':'aboveBar',shape:side==='LONG'?'arrowUp':'arrowDown',color:side==='LONG'?green:red,text:side});
 }
 const sig=JSON.stringify(markerData);
 if(sig!==markerSignature){markerSignature=sig;markers.setMarkers(markerData);}
}
function setScore(id,v){$(id).textContent=Number.isFinite(v)?(v*100).toFixed(1)+'%':'—';$(id+'bar').style.width=Number.isFinite(v)?(Math.max(0,Math.min(1,v))*100)+'%':'0%';}
let prevEvents='';
function renderMeta(){
 const d=meta,r=connected&&d?d.result:null,s=r?r.snap:null;
 const ready=!!r&&Object.values(d.status).every(Boolean);
 $('connection').textContent=connected?(ready?'Live':'Waiting for feeds'):'Disconnected';$('connection').className='status '+(ready?'good':'bad');
 $('price').textContent=money(d?.spot);
 const ed=connected?d?.edge:null, m=ed?.market, calls=ed?.calls||[], last=calls.at(-1);
 const signal=ed?.decision||'WAIT';
 $('call').textContent=signal;$('call').className=signal==='LONG'?'good':signal==='SHORT'?'bad':'';
 $('reason').textContent=last?(last[0]?last[0]+' min':'Open')+' · YES '+(100*last[1]).toFixed(1)+'%':'No checkpoint yet';
 $('ticker').textContent=m?.ticker||'KXBTC15M';
 const left=m?Math.max(0,Math.ceil(m.end-d.now)):0;
 $('clock').textContent=m?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'—';
 $('strike').textContent='Strike '+money(m?.strike);
 $('quote').textContent=m?'YES '+(100*m.bid).toFixed(1)+' / '+(100*m.ask).toFixed(1)+'¢':'—';
 $('tracking').textContent=(ed?.status||'Offline')+' · YES estimates · 65% call threshold';
 const signature=JSON.stringify([calls,ed?.scores]);
 if($('checkpoints').dataset.key!==signature){
  $('checkpoints').dataset.key=signature;
  $('checkpoints').replaceChildren(...[0,1,5,10].map(n=>{
    const v=calls.find(x=>x[0]===n),el=document.createElement('div'),label=document.createElement('span'),score=document.createElement('strong');
    label.className='label';label.textContent=n?n+' MIN':'OPEN';score.textContent=v?(v[1]*100).toFixed(1)+'%':'—';
    if(v)score.className=v[1]>=.65?'good':v[1]<=.35?'bad':'';el.append(label,score);return el;}));
  $('compare').replaceChildren(...(ed?.scores||[]).map(([n,total,newWins,oldWins])=>{
   const el=document.createElement('div');el.className='event';
   el.textContent=(n?n+' min':'Open')+'   ·   Edge '+newWins+'/'+total+'   ·   MultiBot '+oldWins+'/'+total;return el;}));
 }
 $('feedline').textContent=d?Object.values(d.status).filter(Boolean).length+'/4 feeds · '+timefmt(d.now):'Waiting for market data';
 for(const key of ['flow','ml','regime','master'])setScore(key,ready?r[key]:null);
 $('lead').textContent=amount(s?.lead_lag);$('cvd').textContent=Number.isFinite(s?.cvd_30s)?amount(s.cvd_30s)+' BTC':'—';$('vwap').textContent=money(s?.vwap_15m);$('samples').textContent=d?.samples??0;
 if(Number.isFinite(s?.vwap_15m)){
  const options={price:s.vwap_15m,color:'#7ebeff',lineWidth:1,lineStyle:LC.LineStyle.Dashed,axisLabelVisible:true,title:'VWAP'};
  if(vwapLine)vwapLine.applyOptions(options);else vwapLine=candle.createPriceLine(options);
 }else if(vwapLine){candle.removePriceLine(vwapLine);vwapLine=null;}
 const el=$('feeds');el.replaceChildren();
 for(const [key,val] of Object.entries(d?.status??{})){const tag=document.createElement('span');tag.textContent=key+' '+(connected&&val?'LIVE':'WAIT');tag.className=connected&&val?'good':'bad';el.append(tag);}
 const es=JSON.stringify(marks);
 if(es!==prevEvents){prevEvents=es;const box=$('events');box.replaceChildren();if(!marks.length)box.textContent='No commitments yet.';
  for(const [t,p,side] of marks.slice(-8).reverse()){const row=document.createElement('div');row.className='event';const a=document.createElement('span'),b=document.createElement('span');a.textContent=side+' · '+money(p);a.className=side==='LONG'?'good':'bad';b.textContent=timefmt(t);row.append(a,b);box.append(row);}
 }
}
function schedule(){if(framePending)return;framePending=true;requestAnimationFrame(()=>{framePending=false;try{if(dirty){renderBars();dirty=false;}renderMeta();}catch(e){console.error(e);$('connection').textContent='Chart error: '+e.message;}});}
function onMessage(ev){
 const d=JSON.parse(ev.data);connected=true;lastMessage=Date.now();
 if(d.initial){raw.clear();rebuild=true;dirty=true;}
 for(const a of d.bars){
  const b=raw.get(a[0]);if(!b||a.some((x,i)=>x!==b[i])){raw.set(a[0],a);dirty=true;}
 }
 if(raw.size>15000){for(const t of [...raw.keys()].sort((a,b)=>a-b).slice(0,4000))raw.delete(t);rebuild=true;dirty=true;}
 if(JSON.stringify(marks)!==JSON.stringify(d.marks)){marks=d.marks;dirty=true;}
 meta=d.meta;schedule();
}
function connect(){
 const url=new URL('stream',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
 socket=new WebSocket(url);socket.onmessage=onMessage;socket.onopen=()=>{$('connection').textContent='Connecting to feeds';};
 socket.onclose=()=>{connected=false;schedule();setTimeout(connect,1200);};socket.onerror=()=>socket.close();
}
setInterval(()=>{if(connected&&Date.now()-lastMessage>4000){connected=false;schedule();socket.close();}},1000);
$('intervals').addEventListener('click',e=>{
 const b=e.target.closest('button[data-sec]');if(!b)return;minutes=Number(b.dataset.sec);
 document.querySelectorAll('#intervals button').forEach(x=>x.classList.toggle('selected',x===b));chart.timeScale().applyOptions({secondsVisible:minutes<60});
 rebuild=true;dirty=true;schedule();
});
$('follow').addEventListener('click',()=>chart.timeScale().scrollToRealTime());
chart.subscribeCrosshairMove(p=>{
 const b=p.seriesData.get(candle);
 $('ohlc').textContent=b&&Number.isFinite(b.open)?timefmt(p.time)+'  O '+money(b.open)+'  H '+money(b.high)+'  L '+money(b.low)+'  C '+money(b.close):'Real observed candles · Spot BTC volume';
});
connect();
