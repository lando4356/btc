// EDGE15 only. Existing filename retained for installed Mac launchers.
// Paper by default. Real mode requires confirmation in the local terminal.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { buildConfig } from "./src/config.mjs";
import { managedSocket } from "./src/ws.mjs";
import { nodeSigner } from "./src/platform-node.mjs";
import { createIndex } from "./src/index.mjs";
import { createKalshi } from "./src/kalshi.mjs";
import { createLogger } from "./src/logger.mjs";
import { edgeLimits, dailyOK, decide, orderBody, kalshiFeeDollars } from "./src/lastminute-rule.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const CHECK = argv.includes("check"), ASK = argv.includes("ask") && !CHECK;
let REAL = argv.includes("real") && !CHECK, MODE = REAL ? "real" : "paper";
const example = JSON.parse(fs.readFileSync(path.join(DIR,"config.example.json"),"utf8"));
const cfg=buildConfig(example,fs.existsSync(path.join(DIR,'config.json'))?JSON.parse(fs.readFileSync(path.join(DIR,'config.json'),'utf8')):{});
cfg.limits=edgeLimits(cfg.limits);

const STATE_F=path.join(DIR,'logs-lastminute','edge15-'+(CHECK?'check':'ledger')+'.json'), STOP_F=path.join(DIR,'STOP');
const st=fs.existsSync(STATE_F)?JSON.parse(fs.readFileSync(STATE_F,'utf8')):
 {bets:{},settled:{},paperCash:10,record:{paper:{wins:0,bets:0,net:0},real:{wins:0,bets:0,net:0}}};
fs.mkdirSync(path.dirname(STATE_F),{recursive:true});
function save(){
 if(CHECK)return;
 fs.writeFileSync(STATE_F+'.tmp',JSON.stringify(st),{mode:0o600,flush:true});
 fs.renameSync(STATE_F+'.tmp',STATE_F);
}
const logger = createLogger(path.join(DIR, "logs-lastminute"));
const ev = (o) => { logger.write("events", { mode: MODE, ...o }); };
const notifier = {notify() {}}; // Local logs only. No external notifications.
const say = (...a) => console.log(new Date().toLocaleTimeString(), ...a);
const money = (x) => "$" + Number(x).toFixed(2);


let kalshi,index,busy=false;
const seen=new Map(), settling=new Set();
const stopped=()=>fs.existsSync(STOP_F)||fs.existsSync(path.join(DIR,'KILL'));
const limits=()=>MODE==='real'?cfg.limits:{...cfg.limits,floorDollars:0,maxBetFraction:1,minSecondsLeft:60};
function evaluate(m,b){
 const now=Date.now(),fresh=index.fresh(now);
 return decide({market:m,top:b.top(),now,updated:b.updated,feeds:fresh.length,
   spotTime:Math.max(...fresh.map(([,x])=>x.t)),stop:stopped() || (MODE==="real"&&!dailyOK(st.bets,kalshi.acct.balance,now,cfg.limits.maxDailyLossFraction)),used:!!st.bets[m.ticker],
   cash:MODE==='real'?(now-kalshi.acct.balanceAt<15000?kalshi.acct.balance:null):st.paperCash,limits:limits()});
}
async function tick(){
 if(busy)return;
 busy=true;
 try{
  const m=kalshi.state.market;
  if(!m)return;
  seen.set(m.ticker,m.closeMs);
  const b=kalshi.book(m.ticker),d=evaluate(m,b);
  if(CHECK||d.act!=='buy'){if(last!==d.why){say(m.ticker,d.why||'check only');last=d.why}return}
  const ticker=m.ticker,id=crypto.randomUUID();
  // Persist the attempt before sending. A timeout never triggers another order.
  const bet=st.bets[ticker]={mode:MODE,side:d.side,at:Date.now(),closeMs:m.closeMs,id,p:d.p,status:'reserved'};
  save();
  let filled=0,avg=d.askCents,fee=0;
  if(stopped()||m.closeMs-Date.now()<=Math.max(60,limits().minSecondsLeft)*1000||Date.now()-b.updated>Math.min(2000,limits().maxBookAgeMs??2000)){
    bet.status='unfilled';save();return;
  }
  if(MODE==='real'){
    const body=orderBody({ticker,side:d.side,askCents:d.askCents,count:1,id});
    const res=await kalshi.req('POST','/portfolio/events/orders',body,{auth:true,tries:4});
    const raw=res.order||res;
    filled=Number(raw.fill_count_fp??raw.fill_count??NaN);
    if(![0,1].includes(filled))throw Error('Unconfirmed fill');
    if(filled && raw.average_fill_price!=null){
      const yes=Number(raw.average_fill_price)*100;
      avg=d.side==='yes'?yes:100-yes;
      if(!(avg>0&&avg<=d.askCents+.001))throw Error('Verify fill price');
    }
    fee=filled?Number(raw.average_fee_paid??kalshiFeeDollars(1,avg)):0;
  }else{
    const f=b.fillBuy(d.side,1,d.askCents);
    filled=f.filled;avg=f.avg??avg;fee=filled?kalshiFeeDollars(1,avg):0;
  }
  const cost=filled*avg/100+fee;
  if(!Number.isFinite(cost)||cost<0||cost>1)throw Error('Verify fee');
  Object.assign(bet,{status:filled?'filled':'unfilled',filled,avgCents:avg,cost,fee});
  if(MODE==='paper')st.paperCash-=cost;
  save();ev({event:'EDGE15',ticker,...bet});say(MODE,ticker,bet.status,d.side,money(cost));
 }catch(e){
   fs.writeFileSync(STOP_F,'Review EDGE15 order state before restarting.',{flag:'a'});
   say('EDGE15 paused. Verify orders before clearing STOP.');process.exit(1);
 }finally{busy=false}
}
let last='';
async function settle(ticker,closeMs){
 settling.add(ticker);
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    let res; try { res = await kalshi.marketResult(ticker); } catch { continue; }
    if (res.result !== "yes" && res.result !== "no") continue;
    const bet = st.bets[ticker];
    if (bet && bet.filled > 0 && !bet.result) {
      const won = bet.side === res.result, pnl = (won ? bet.filled : 0) - bet.cost, R = st.record[bet.mode];
      bet.result = res.result; bet.won = won; bet.pnl = pnl; R.bets++; if (won) R.wins++; R.net += pnl;
      if (bet.mode === "paper" && won) st.paperCash += bet.filled;
      ev({ event: "RESULT", ticker, side: bet.side, filled: bet.filled, avgCents: bet.avgCents, result: res.result, won, pnl: +pnl.toFixed(2), record: { ...R, net: +R.net.toFixed(2) } });
      const SIDE = bet.side === "yes" ? "UP" : "DOWN";
      say(`${won ? "🏆 WON" : "✗ lost"} ${SIDE} EDGE15: ${won ? "+" : "−"}${money(Math.abs(pnl))} · record ${R.wins}/${R.bets} won, ${R.net >= 0 ? "+" : "−"}${money(Math.abs(R.net))}`);
      notifier.notify(won ? `EDGE15 WON +${money(pnl)}` : "EDGE15 lost", `${bet.filled} ${SIDE} at ${c3(bet.avgCents)} · record ${R.wins}/${R.bets}, ${R.net >= 0 ? "+" : "-"}${money(Math.abs(R.net))}`, won ? 5 : 2, won ? "trophy" : "x");
      if (MODE === "real") kalshi.refreshBalance().catch(() => {});
    }

    st.settled[ticker]=res.result;seen.delete(ticker);save();break;
  }
  settling.delete(ticker);
}
async function confirmReal(ask=false){
 console.log('EDGE15 · one contract per round, held to settlement. Rechecks every round. Live reserves $1 per attempt, keeps $9 in cash and pauses after a loss for 24 hours or longer if cash falls below $10. Real money can be lost. STOP or Ctrl+C to stop.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = await new Promise((r) => rl.question(ask ? "\nPress Enter for PAPER (no real money), or type REAL for real money: " : "\nType REAL to start with real money (anything else quits): ", r)); rl.close();
  if (a.trim() === "REAL") { REAL = true; MODE = "real"; return; }
  if (ask) { REAL = false; MODE = "paper"; return; }
  console.log("Not started."); process.exit(0);
}

// Only one copy may run (two would bet the same round twice).
const LOCK_F = path.join(DIR, "lastminute.lock");
function takeLock() {
  try { const pid = Number(fs.readFileSync(LOCK_F, "utf8")); if (pid && pid !== process.pid) { try { process.kill(pid, 0); console.error(`The EDGE15 bot is already running (process ${pid}). Close that window first.`); process.exit(1); } catch {} } } catch {}
  fs.writeFileSync(LOCK_F, String(process.pid), {flag:"wx"});
  process.on("exit", () => { try { if (Number(fs.readFileSync(LOCK_F, "utf8")) === process.pid) fs.unlinkSync(LOCK_F); } catch {} });
}
async function main() {
  if(!CHECK){takeLock(); if(fs.existsSync(STATE_F))Object.assign(st,JSON.parse(fs.readFileSync(STATE_F,'utf8')));}

  if(REAL||ASK)await confirmReal(ASK);
  if(!CHECK&&stopped())throw Error('STOP or KILL present');
  const signer=MODE==='real'?nodeSigner(cfg,DIR,ev):null;
  if(MODE==='real'&&!signer?.hasKey)throw Error('Local Kalshi credentials required');
  if(MODE==='real'&&Object.values(st.bets).some(b=>b.mode==='real'&&b.status==='reserved'))throw Error('Reconcile unknown order first');
  kalshi=createKalshi({cfg:{...cfg,series:'KXBTC15M',useKalshiWebSocket:false},signer,socket:managedSocket,log:ev});
  if(MODE==='real'){
    const cash=await kalshi.refreshBalance();
    if(!(cash-1>=cfg.limits.floorDollars && cash*cfg.limits.maxBetFraction>=1))throw Error('Account floor or size cap blocks one contract');
    setInterval(()=>kalshi.refreshBalance().catch(()=>{kalshi.acct.balanceAt=0}),10000);
  }
  index=createIndex({enabled:cfg.feeds,log:ev,minFeeds:3,socket:managedSocket});
  for(const [t,b] of Object.entries(st.bets))if(b.filled&&!b.result)seen.set(t,b.closeMs);
  say('EDGE15',MODE,'· 80% midpoint · 5:00 to >1:00 remaining · one contract max');
  await kalshi.refreshMarket();
  kalshi.startBookStream();
  setInterval(()=>kalshi.refreshMarket().catch(()=>{if(kalshi.state.market)kalshi.state.market.checked=0}),2500);
  setInterval(tick,250);
  if(CHECK){setTimeout(()=>process.exit(0),20000);return}
  setInterval(()=>{for(const [t,close] of seen)if(Date.now()>close+3000&&!settling.has(t)){
    if(st.bets[t]?.filled&&!st.settled[t])settle(t,close);else seen.delete(t);
  }},3000);
}
process.on("SIGINT", async () => { console.log("\nStopping."); save(); await logger.close(); process.exit(0); });
main().catch((e) => { console.error(e); process.exit(1); });
