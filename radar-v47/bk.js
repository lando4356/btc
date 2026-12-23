// The Bucko-settings call rules, copied from BK in calls.html (bot/test/lock.check.mjs keeps the two the same). Only addition: each candle also carries its 11 long / short points.
const BK = (() => {
  // Defaults = the owner's Bucko chart settings (see the note at the top of the file).
  const DEF = { swL: 2, swR: 2, minGap: 4, revGate: 'liqOrExh', whip: 5, exhAtr: 1.5, wickMult: 1.2, slMode: 'swing', rr: 1.5,
    atrLen: 14, minBody: 0.6, dispMult: 1.2, biasAlign: false,
    e: [8, 13, 21, 34], htfLen: 50, chopLook: 100, chopPct: 20, chopPenalty: 2, maxExt: 2.5,
    slBuf: 0.2, minSlAtr: 0.3, maxSlAtr: 3.0, atrSl: 1.0, minScore: 8, fvgMin: 0.15 };
  const GRADE = s => s >= 10 ? 'A' : s >= 8 ? 'B' : s >= 6 ? 'C' : 'D';
  const POINTS = ['Lines stacked', '1-hour trend', 'Trigger', 'Big candle', 'Strong close', 'Volume 1x+', 'Volume 1.5x+', 'Not chop', 'Good location', 'London / New York', 'Fresh FVG'];
  function ema(src, n) { // seeded with the simple average of the first n values (same as TradingView)
    const out = new Array(src.length).fill(NaN), a = 2 / (n + 1); let s = NaN, sum = 0;
    for (let i = 0; i < src.length; i++) {
      if (i < n) { sum += src[i]; if (i === n - 1) { s = sum / n; out[i] = s; } continue; }
      s = a * src[i] + (1 - a) * s; out[i] = s;
    }
    return out;
  }
  function rma(src, n) {
    const out = new Array(src.length).fill(NaN); let s = NaN, sum = 0;
    for (let i = 0; i < src.length; i++) {
      if (i < n) { sum += src[i]; if (i === n - 1) { s = sum / n; out[i] = s; } continue; }
      s = (s * (n - 1) + src[i]) / n; out[i] = s;
    }
    return out;
  }
  function sma(src, n) {
    const out = new Array(src.length).fill(NaN); let sum = 0;
    for (let i = 0; i < src.length; i++) { sum += src[i]; if (i >= n) sum -= src[i - n]; if (i >= n - 1) out[i] = sum / n; }
    return out;
  }
  function atr(c, n) {
    const tr = c.map((b, i) => i === 0 ? b.h - b.l : Math.max(b.h - b.l, Math.abs(b.h - c[i - 1].c), Math.abs(b.l - c[i - 1].c)));
    return rma(tr, n);
  }
  function percentrank(src, n) { // % of the previous n values at or below this one
    const out = new Array(src.length).fill(NaN);
    for (let i = n; i < src.length; i++) {
      if (isNaN(src[i]) || isNaN(src[i - n])) continue;
      let k = 0; for (let j = i - n; j < i; j++) if (src[j] <= src[i]) k++;
      out[i] = (k / n) * 100;
    }
    return out;
  }
  function session(t) { const h = new Date(t).getUTCHours(); return h < 7 ? 'Asia' : h < 12 ? 'London' : h < 21 ? 'New York' : 'Asia'; }
  function run(c, htf, tfMs, opt) {
    const o = Object.assign({}, DEF, opt || {}), n = c.length;
    const C = c.map(b => b.c), H = c.map(b => b.h), L = c.map(b => b.l), O = c.map(b => b.o), V = c.map(b => b.v || 0);
    const e1 = ema(C, o.e[0]), e2 = ema(C, o.e[1]), e3 = ema(C, o.e[2]), e4 = ema(C, o.e[3]);
    const A = atr(c, o.atrLen), vS = sma(V, 20), aR = percentrank(A, o.chopLook);
    const hC = (htf || []).map(b => b.c), hE = ema(hC, o.htfLen);
    const SH = new Array(n).fill(NaN), SL = new Array(n).fill(NaN), rows = new Array(n), sig = [], fvg = [], zones = [];
    let hk = -1, lastSH = NaN, lastSL = NaN, lastI = -1e9, lastSide = 0;
    const b = x => (x ? 1 : 0);
    for (let i = 0; i < n; i++) {
      // 1-hour trend from the last CLOSED 1-hour candle (no peeking)
      while (hk + 1 < hC.length && htf[hk + 1].t <= c[i].t) hk++;
      const j = hk - 1, htfBull = j >= 0 && hC[j] > hE[j], htfBear = j >= 0 && hC[j] < hE[j];
      // swing levels known BEFORE this candle (for sweeps), then new swing points, confirmed swR candles later
      const pSH = lastSH, pSL = lastSL, p = i - o.swR;
      if (p - o.swL >= 0) {
        let isH = true, isL = true;
        for (let k = p - o.swL; k <= i; k++) {
          if (k === p) continue;
          if (k < p) { if (!(H[k] < H[p])) isH = false; if (!(L[k] > L[p])) isL = false; }
          else { if (!(H[k] <= H[p])) isH = false; if (!(L[k] >= L[p])) isL = false; }
        }
        if (isH) lastSH = H[p];
        if (isL) lastSL = L[p];
      }
      SH[i] = lastSH; SL[i] = lastSL;
      // boxes: this candle fills old FVGs / breaks old zones, then may leave a new FVG
      for (const f of fvg) if (f.end == null && (f.dir > 0 ? L[i] <= f.bot : H[i] >= f.top)) f.end = i;
      for (const z of zones) if (z.end == null && (z.dir > 0 ? C[i] < z.bot : C[i] > z.top)) z.end = i;
      if (i >= 2 && A[i] > 0) {
        if (L[i] > H[i - 2] && L[i] - H[i - 2] >= o.fvgMin * A[i]) fvg.push({ dir: 1, top: L[i], bot: H[i - 2], i: i - 1, made: i, end: null });
        if (H[i] < L[i - 2] && L[i - 2] - H[i] >= o.fvgMin * A[i]) fvg.push({ dir: -1, top: L[i - 2], bot: H[i], i: i - 1, made: i, end: null });
      }
      let fvgUp = false, fvgDn = false;
      for (let k = fvg.length - 1; k >= 0 && fvg[k].made >= i - 2; k--) if (fvg[k].end == null) { if (fvg[k].dir > 0) fvgUp = true; else fvgDn = true; }
      // candle and trend facts
      const stackBull = e1[i] > e2[i] && e2[i] > e3[i] && e3[i] > e4[i], stackBear = e1[i] < e2[i] && e2[i] < e3[i] && e3[i] < e4[i];
      const tBull = stackBull && htfBull, tBear = stackBear && htfBear;
      const bosUp = i > 0 && !isNaN(SH[i]) && C[i] > SH[i] && C[i - 1] <= SH[i];
      const bosDn = i > 0 && !isNaN(SL[i]) && C[i] < SL[i] && C[i - 1] >= SL[i];
      const rng = H[i] - L[i], body = Math.abs(C[i] - O[i]), br = rng > 0 ? body / rng : 0, pos = rng > 0 ? (C[i] - L[i]) / rng : 0.5;
      const upWick = H[i] - Math.max(O[i], C[i]), loWick = Math.min(O[i], C[i]) - L[i];
      const dispUp = C[i] > O[i] && br >= o.minBody && rng >= o.dispMult * A[i];
      const dispDn = C[i] < O[i] && br >= o.minBody && rng >= o.dispMult * A[i];
      const volRatio = vS[i] > 0 ? V[i] / vS[i] : NaN, volOk = vS[i] > 0 ? volRatio >= 1 : true, volBig = vS[i] > 0 && volRatio >= 1.5;
      const chop = aR[i] < o.chopPct;
      const sess = session(c[i].t), sessOk = sess !== 'Asia';
      const extL = A[i] > 0 ? (C[i] - e3[i]) / A[i] : NaN, extS = A[i] > 0 ? (e3[i] - C[i]) / A[i] : NaN;
      const strDn = A[i] > 0 ? (e3[i] - L[i]) / A[i] : NaN, strUp = A[i] > 0 ? (H[i] - e3[i]) / A[i] : NaN;
      // the two kinds of call
      const contL = bosUp && extL <= o.maxExt, contS = bosDn && extS <= o.maxExt;
      const liqL = !isNaN(pSL) && L[i] < pSL && C[i] > pSL && C[i] > O[i];
      const liqS = !isNaN(pSH) && H[i] > pSH && C[i] < pSH && C[i] < O[i];
      const exhL = strDn >= o.exhAtr && loWick >= o.wickMult * body && C[i] >= O[i];
      const exhS = strUp >= o.exhAtr && upWick >= o.wickMult * body && C[i] <= O[i];
      const useL = o.revGate === 'liq' || o.revGate === 'liqOrExh' || o.revGate === 'liqAndExh', useE = o.revGate === 'exh' || o.revGate === 'liqOrExh' || o.revGate === 'liqAndExh';
      const gate = (l, e) => o.revGate === 'liqAndExh' ? l && e : (useL && l) || (useE && e);
      const revL = !contL && gate(liqL, exhL), revS = !contS && gate(liqS, exhS);
      const pts = (up, cont, rev) => [
        b(up ? stackBull : stackBear), b(up ? htfBull : htfBear), b(cont || rev), b(up ? dispUp : dispDn),
        b(up ? pos >= 0.7 : pos <= 0.3), b(volOk), b(volBig), b(!chop),
        b(cont ? (up ? extL : extS) <= o.maxExt : rev ? (up ? strDn : strUp) >= 1 : false), b(sessOk), b(up ? fvgUp : fvgDn)];
      const sum = a => a.reduce((x, y) => x + y, 0);
      const pL = pts(true, contL, revL), pS = pts(false, contS, revS);
      const rawL = sum(pL), rawS = sum(pS), sL = rawL - (chop ? o.chopPenalty : 0), sS = rawS - (chop ? o.chopPenalty : 0);
      const spaced = A[i] > 0 && i - lastI >= o.minGap, sideOk = d => d === lastSide || i - lastI >= o.whip;
      const candL = (contL || revL) && (!o.biasAlign || tBull) && spaced && sideOk(1) && sL >= o.minScore;
      const candS = (contS || revS) && (!o.biasAlign || tBear) && spaced && sideOk(-1) && sS >= o.minScore;
      const side = candL && candS ? (sL > sS ? 1 : sS > sL ? -1 : 0) : candL ? 1 : candS ? -1 : 0;
      if (side) {
        const up = side > 0, cont = up ? contL : contS, l = useL && (up ? liqL : liqS), e = useE && (up ? exhL : exhS);
        const entry = C[i], a = A[i];
        let sl;
        if (o.slMode === 'atr') sl = entry - side * o.atrSl * a;
        else {
          const swing = up ? SL[i] : SH[i], base = !cont ? (up ? L[i] : H[i]) : (!isNaN(swing) && (swing - entry) * side < 0 ? swing : up ? L[i] : H[i]);
          sl = base - side * o.slBuf * a;
        }
        const risk = Math.min(Math.max((entry - sl) * side, o.minSlAtr * a), o.maxSlAtr * a);
        sl = entry - side * risk;
        const score = up ? sL : sS;
        sig.push({ i, t: c[i].t, side, type: cont ? 'trend' : 'rev', why: cont ? 'structure break' : l && e ? 'sweep + exhaustion' : l ? 'liquidity sweep' : 'exhaustion',
          score, raw: up ? rawL : rawS, grade: GRADE(score), pts: up ? pL : pS, chop, withTrend: up ? tBull : tBear,
          entry, sl, tp: entry + side * o.rr * risk, result: 'open', exitI: null, after15: null });
        lastI = i; lastSide = side;
      }
      // demand / supply: the last opposite candle before a big candle that breaks structure
      if ((bosUp && dispUp) || (bosDn && dispDn)) {
        const d = bosUp && dispUp ? 1 : -1; let k0 = i - 1;
        for (let k = i - 1; k >= Math.max(0, i - 4); k--) if (d > 0 ? C[k] < O[k] : C[k] > O[k]) { k0 = k; break; }
        if (k0 >= 0) zones.push(d > 0 ? { dir: 1, top: Math.max(O[k0], C[k0]), bot: L[k0], i: k0, end: null } : { dir: -1, top: H[k0], bot: Math.min(O[k0], C[k0]), i: k0, end: null });
      }
      rows[i] = { pL, pS, stackBull, stackBear, tBull, tBear, htfBull, htfBear, chop, sess, sessOk, volRatio, extL, extS };
    }
    // each call on its own: target or stop first (both in one candle counts as a loss), and where BTC was 15 minutes later
    for (const s of sig) {
      for (let m = s.i + 1; m < n; m++) {
        const hitS = s.side > 0 ? L[m] <= s.sl : H[m] >= s.sl, hitT = s.side > 0 ? H[m] >= s.tp : L[m] <= s.tp;
        if (hitS || hitT) { s.result = hitS ? 'loss' : 'win'; s.exitI = m; break; }
      }
      const tgt = s.t + 15 * 60000; // the candle that CLOSES 15 minutes after this one closed
      for (let m = s.i + 1; m < n && c[m].t <= tgt; m++) if (c[m].t === tgt) { const d = (C[m] - s.entry) * s.side; s.after15 = d > 0 ? 'right' : d < 0 ? 'wrong' : 'flat'; }
    }
    return { e3, A, SH, SL, rows, sig, open: sig.filter(s => s.result === 'open'), fvg, zones, lastI, o };
  }
  function score(sig, rr) {
    const k = list => { const w = list.filter(s => s.result === 'win').length, l = list.filter(s => s.result === 'loss').length; return { n: list.length, w, l, winPct: w + l ? (100 * w) / (w + l) : null }; };
    const all = k(sig), r15 = sig.filter(s => s.after15 === 'right').length, w15 = sig.filter(s => s.after15 === 'wrong').length;
    return Object.assign(all, { open: sig.length - all.w - all.l, netR: all.w * rr - all.l, r15, w15, pct15: r15 + w15 ? (100 * r15) / (r15 + w15) : null,
      withT: k(sig.filter(s => s.withTrend)), notT: k(sig.filter(s => !s.withTrend)), rev: k(sig.filter(s => s.type === 'rev')) });
  }
  return { run, score, session, DEF, GRADE, POINTS };
})();
window.BK = BK;
