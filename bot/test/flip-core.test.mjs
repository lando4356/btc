// flip/core.mjs (the nonstop flip learner): it asks every second, scores each question after its 2 minutes, learns from it.
// Run: node --test bot/test/flip-core.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { newBrain, step, stats, W0, NF } from "../../flip/core.mjs";

const mk = () => ({ hist: [], trades: [], szs: [], VB: [], perp: [], perpOk: false, candleVol: 0.0002 });
test("asks every second, scores after 2 minutes (touched the strike = 1), learns, keeps an older brain", () => {
  const S = mk(), B = newBrain({ w: [0.1, 2.9, 0, 0, 0, 0, 0, 0, 0], n: 5 });
  assert.equal(B.w.length, NF); assert.equal(B.w[1], 2.9); assert.equal(B.n, 5);
  const t0 = 1e12, strike = 46040;
  for (let k = 0; k < 600; k++) S.hist.push({ t: t0 - 600000 + k * 1000, p: 46000 + Math.sin(k / 9) * 3 });
  for (let s = 0; s < 3; s++) step(B, S, { price: 46000, useS: strike, left: 600, now: t0 + s * 1000 });
  assert.equal(B.pend.length, 3, "one question a second");
  for (let k = 1; k <= 125; k++) S.hist.push({ t: t0 + k * 1000, p: k > 60 ? 46045 : 46000 }); // crossed after a minute
  const before = B.w.slice(), r = step(B, S, { price: 46045, useS: strike, left: 470, now: t0 + 122500 });
  assert.equal(r.learned, 3); assert.equal(B.n, 8); assert.deepEqual(B.res.map((x) => x[2]), [1, 1, 1]);
  assert.ok(B.w.some((w, i) => w !== before[i]), "weights moved");
  assert.equal(stats(B).trusted, false, "needs 1,800 scored seconds first");
  assert.equal(newBrain(null).w.join(), W0.join());
});
