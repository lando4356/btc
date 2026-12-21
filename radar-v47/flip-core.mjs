// The radar page's flip learner (radar-v47/index.html, "Flip learner (teaches itself from what it sees)"), the same math in
// Node, so it can learn nonstop on GitHub (owner, Dec 20 2026: "Let it run nonstop and learn every second of the input
// and output and directions with all of it"). Same question as the page: "does price cross the strike before
// min(2 min, the end of this window)?", same 15 readings (9 original + 6 live: all-source $ volume flow 15 s / 1 m,
// volume surge, futures lead 10 s, futures move 30 s, 3 s momentum), same online logistic regression. Differences, all
// because it now samples EVERY SECOND instead of every 5 s: learning rate / 5 (same learning per minute), up to 300
// questions waiting for their answer (2 min at 1/s), and the trust check counts 30 min of scored seconds (1,800)
// and scores the last 3,000 (the page needed 150 five-second samples = 12.5 min).
export const NF = 15, HZ = 120000, W0 = [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
export const LR = 0.03 / 5, L2 = 0.01, MINN = 1800, KEEP = 3000, MAXPEND = 300;
export const sgm = (z) => 1 / (1 + Math.exp(-z)), dotp = (w, x) => w.reduce((a, b, i) => a + b * x[i], 0), clp = (v, a, b) => Math.max(a, Math.min(b, v));
export function tcdf4(z) { const t = z * Math.SQRT2, q = 1 + t * t / 4, x = t / Math.sqrt(q); return 0.5 + 0.375 * x * (1 - (t * t / q) / 12); }

// S = live state: { hist:[{t,p}], trades:[{t,sz,buy}], szs:[], VB:[{s,d:{name:[buy$,sell$]}}], perp:[{t,p}], perpOk, candleVol }
export function vol(S, now) {
  const b = {}; S.hist.filter((x) => x.t > now - 600000).forEach((x) => (b[Math.floor(x.t / 10000)] = x.p));
  const k = Object.keys(b).map(Number).sort((a, c) => a - c), rs = [];
  for (let i = 1; i < k.length; i++) rs.push(Math.log(b[k[i]] / b[k[i - 1]]) / Math.sqrt(10 * (k[i] - k[i - 1])));
  const own = rs.length >= 12 ? Math.sqrt(rs.reduce((a, x) => a + x * x, 0) / rs.length) : 0;
  if (S.candleVol && own) return Math.max(Math.sqrt(0.7 * S.candleVol * S.candleVol + 0.3 * own * own), 0.00002);
  return Math.max(S.candleVol || own || 0, 0.00002);
}
const sum = (arr, buy) => arr.filter((t) => t.buy === buy).reduce((a, t) => a + t.sz, 0);
export function imbW(S, now, ms) { const w = S.trades.filter((t) => t.t > now - ms), b = sum(w, true), s = sum(w, false); return b + s ? (b - s) / (b + s) : 0; }
export function settleFlip(S, price, useS, left, now) {
  const sig = vol(S, now) * price, T = Math.max(0, left); let mean, sd;
  if (T > 60) { mean = price; sd = sig * Math.sqrt(T - 40); }
  else { const kn = S.hist.filter((h) => h.t >= now - (60 - T) * 1000), Ak = kn.length ? kn.reduce((a, h) => a + h.p, 0) / kn.length : price;
    mean = ((60 - T) * Ak + T * price) / 60; sd = (T / 60) * sig * Math.sqrt(Math.max(T, 0.001) / 3); }
  if (!(sd > 0)) return mean > useS === price > useS ? 0 : 1;
  const pAbove = 1 - tcdf4((useS - mean) / sd);
  return price < useS ? pAbove : 1 - pAbove;
}
export function perpLead(S, now, price) {
  if (!S.perpOk || !S.perp.length || now - S.perp[S.perp.length - 1].t > 10000) return null;
  const a = S.perp.find((x) => x.t >= now - 10000), b = S.hist.find((h) => h.t >= now - 10000);
  if (!a || !b) return null;
  return (S.perp[S.perp.length - 1].p / a.p - price / b.p) * price;
}
export function vbSum(S, now, ms) { const s0 = Math.floor((now - ms) / 1000); let b = 0, s = 0; for (let i = S.VB.length - 1; i >= 0 && S.VB[i].s >= s0; i--) for (const k in S.VB[i].d) { b += S.VB[i].d[k][0]; s += S.VB[i].d[k][1]; } return { b, s, t: b + s }; }
export function liveX(S, price, dir, now) {
  const u = price * 0.0001, v15 = vbSum(S, now, 15000), v60 = vbSum(S, now, 60000), v300 = vbSum(S, now, 300000), avg15 = v300.t / 20;
  const f15 = v15.t ? (v15.b - v15.s) / v15.t * dir : 0, f60 = v60.t ? (v60.b - v60.s) / v60.t * dir : 0, surge = avg15 > 0 ? clp(Math.log((v15.t + 1) / (avg15 + 1)), -2, 2) / 2 : 0;
  const pl = perpLead(S, now, price), lead = pl == null ? 0 : clp(pl * dir / u, -3, 3) / 3;
  const pa = S.perpOk && S.perp.length && now - S.perp[S.perp.length - 1].t < 10000 ? S.perp.find((x) => x.t >= now - 30000) : null, pm = pa ? clp((S.perp[S.perp.length - 1].p - pa.p) * dir / u, -3, 3) / 3 : 0;
  const p3 = S.hist.find((x) => x.t >= now - 3000), m3 = p3 ? clp((price - p3.p) * dir / u, -3, 3) / 3 : 0;
  return { x: [f15, f60, surge, lead, pm, m3], f15, f60, surge, v15: v15.t, lead: pl, pm: pa ? S.perp[S.perp.length - 1].p - pa.p : null };
}
export function feats(S, price, useS, left, now) {
  const d0 = price - useS, dir = d0 < 0 ? 1 : -1, h = Math.min(left, HZ / 1000);
  const sdh = vol(S, now) * price * Math.sqrt(Math.max(h, 1));
  const pb = clp(2 * (1 - tcdf4(Math.abs(d0) / sdh)), 0.001, 0.999);
  const p10 = S.hist.find((x) => x.t >= now - 10000), p45 = S.hist.find((x) => x.t >= now - 45000), u = price * 0.0001;
  const m10 = p10 ? (price - p10.p) * dir / u : 0, m45 = p45 ? (price - p45.p) * dir / u : 0;
  const med = S.szs.length > 20 ? [...S.szs].sort((a, b) => a - b)[Math.floor(S.szs.length / 2)] : 0.05, thr = Math.max(5 * med, 0.2);
  const w30 = S.trades.filter((t) => t.t > now - 30000), tot = w30.reduce((a, t) => a + t.sz, 0) || 1;
  const big = w30.filter((t) => t.sz >= thr).reduce((a, t) => a + (t.buy ? 1 : -1) * t.sz, 0) * dir;
  const L = liveX(S, price, dir, now);
  const x = [1, clp(Math.log(pb / (1 - pb)), -5, 5) / 3, clp(Math.abs(d0) / sdh, 0, 4) / 2, left / 900, clp(m10, -3, 3) / 3, clp(m45, -3, 3) / 3, imbW(S, now, 5000) * dir, imbW(S, now, 50000) * dir, clp(big / tot, -1, 1)].concat(L.x);
  return { x, pb, dir, h, L };
}

// The brain: weights, count, the waiting questions and the scored answers.
export function newBrain(saved) {
  const w = saved && Array.isArray(saved.w) && saved.w.length <= NF && saved.w.every(Number.isFinite) ? saved.w.concat(W0.slice(saved.w.length)) : W0.slice();
  return { w, n: (saved && saved.n) || 0, pend: [], res: Array.isArray(saved && saved.res) ? saved.res.slice(-KEEP) : [] };
}
// 1) score questions whose time is up (did price touch the strike in that time?) and learn from each; 2) ask a new one.
export function step(B, S, { price, useS, left, now, sample = true }) {
  let learned = 0;
  for (let i = B.pend.length - 1; i >= 0; i--) {
    const q = B.pend[i], qh = (q.h || HZ / 1000) * 1000; if (now - q.t < qh) continue;
    const seen = S.hist.filter((h) => h.t >= q.t && h.t <= q.t + qh);
    if (seen.length >= Math.min(20, Math.max(5, qh / 3000))) {
      const y = (q.dir > 0 ? seen.some((h) => h.p >= q.strike) : seen.some((h) => h.p <= q.strike)) ? 1 : 0;
      B.res.push([+q.pl.toFixed(4), +q.pb.toFixed(4), y]); if (B.res.length > KEEP) B.res.splice(0, B.res.length - KEEP);
      const g = sgm(dotp(B.w, q.x)) - y; for (let k = 0; k < NF; k++) B.w[k] -= LR * (g * q.x[k] + L2 * (B.w[k] - W0[k]));
      B.n++; learned++;
    }
    B.pend.splice(i, 1);
  }
  if (price == null || useS == null || !(left >= 30)) return { learned, now: null };
  const f = feats(S, price, useS, left, now); let pl = sgm(dotp(B.w, f.x));
  const tcap = left <= 150 ? Math.min(1, 2 * settleFlip(S, price, useS, left, now)) : 1; if (pl > tcap) pl = tcap;
  if (sample && left >= 35 && Math.abs(price - useS) > 0) { B.pend.push({ t: now, x: f.x, pl, pb: f.pb, dir: f.dir, strike: useS, h: f.h }); if (B.pend.length > MAXPEND) B.pend.shift(); }
  return { learned, now: { dir: f.dir, pl, pb: f.pb, h: f.h, price, strike: useS, left, L: f.L } };
}
// How it's doing on the last 3,000 scored seconds, and whether it has earned trust (same test as the page).
export function stats(B) {
  const R = B.res.slice(-KEEP), n = R.length; if (!n) return { n: 0, trusted: false };
  const bl = R.reduce((a, r) => a + (r[0] - r[2]) ** 2, 0) / n, bb = R.reduce((a, r) => a + (r[1] - r[2]) ** 2, 0) / n, br = R.reduce((a, r) => a + r[2], 0) / n;
  const hi = R.filter((r) => r[0] >= 0.6), hit = hi.length ? hi.filter((r) => r[2]).length / hi.length : null;
  return { n, flips: br, bl, bb, base: br * (1 - br), hiN: hi.length, hiHit: hit, trusted: n >= MINN && bl < Math.min(bb, br * (1 - br)) };
}
