import test from "node:test";
import assert from "node:assert/strict";
import { score, call, createFlow } from "../src/flow.mjs";
const M = 1797811200000, row = (k, vol, buy) => [M - k * 60000, 0, 0, 0, 0, 0, M - k * 60000 + 59999, String(vol), 1, 0, String(buy), 0];
const rows = (buyShare) => [...Array.from({ length: 31 }, (_, i) => row(31 - i, 6e6, 31 - i <= 10 ? 6e6 * buyShare : 3e6)), row(0, 1e9, 1e9)];
test("flow: only finished minutes count, balanced money is zero", () => { assert.ok(Math.abs(score(rows(0.5), M).value) < 1e-9); assert.equal(score(rows(0.5).slice(5), M), null); const s = score(rows(0.8), M); assert.ok(Math.abs(s.net - 36e6) < 1); assert.ok(Math.abs(s.value - Math.asinh(36e6 / (100001 * Math.sqrt(600)) / 3)) < 1e-6); });
test("flow: bets AGAINST a one-sided push, inside the price and time limits", () => {
  const top = { yesAsk: 62, noAsk: 39 }, up = { value: 2.3, minute: M }, dn = { value: -1.9, minute: M };
  assert.deepEqual([call(up, top, 500, M + 1000).side, call(up, top, 500, M + 1000).very], ["no", true]); assert.equal(call(dn, top, 500, M + 1000).side, "yes"); assert.equal(call({ value: 1.8, minute: M }, top, 500, M).buy, undefined);
  assert.equal(call(up, top, 20, M).buy, undefined); assert.equal(call(up, { yesAsk: 97, noAsk: 4 }, 500, M).buy, undefined); assert.match(call(up, top, 500, M + 40000).why, /next minute/);
});
test("flow: reads once a minute and reports trouble", async () => { let n = 0; const f = createFlow({ get: async () => { n++; return { ok: true, json: async () => rows(0.8) }; } }); await f.tick(M + 1100); await f.tick(M + 4100); assert.equal(n, 1); assert.ok(f.st.last.value > 1); const g = createFlow({ get: async () => ({ ok: false, status: 451 }) }); await g.tick(M + 1100); assert.equal(g.st.error, "HTTP 451"); });
