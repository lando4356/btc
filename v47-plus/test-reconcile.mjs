// Mocked unit tests for live Kalshi position reconcile. No network, no orders.
import {
  reconcileLivePositions, parseKalshiPositions, _setTestDeps, _testState,
} from "./practice-engine.mjs";

let failed = 0;
function assert(cond, msg) {
  if (!cond) { failed++; console.error("FAIL:", msg); }
  else console.log("ok:", msg);
}

function pos(overrides) {
  return {
    ticker: "KXBTC15M-99", side: "yes", count: 5, entry: 40, cost: 2.1, t: 1_000_000,
    setup: "turn", close: 1_000_000 + 15 * 60 * 1000, strike: 90000, peak: 42,
    live: true, orderId: "bot-buy-1", ...overrides,
  };
}

function api({ positions = [], fills = [], busy = false, sells = [] }) {
  return {
    buy: async () => { throw new Error("buy should not be called"); },
    sell: async (req) => { sells.push(req); throw new Error("sell should not be called during reconcile"); },
    quote: async () => { throw new Error("quote should not be called"); },
    killed: () => false,
    busy: () => busy,
    positions: async () => ({ market_positions: positions }),
    fills: async () => fills,
  };
}

function sellFill({ count = 5, yes = 0.50, t = 1_000_500, orderId = "phone-sell-1", ticker = "KXBTC15M-99" } = {}) {
  return {
    fill_id: orderId + "-f",
    order_id: orderId,
    ticker,
    action: "sell",
    side: "yes",
    book_side: "ask",
    outcome_side: "no",
    count_fp: String(count),
    yes_price_dollars: yes.toFixed(4),
    no_price_dollars: (1 - yes).toFixed(4),
    created_time: new Date(t).toISOString(),
    ts: Math.floor(t / 1000),
  };
}

// 1. paper mode is a no-op
{
  const open = pos();
  _setTestDeps({ live: false, liveApi: null, state: { bank: 17.9, open, run70: null, fav75: [], trades: [], win: {}, external: [] } });
  const r = await reconcileLivePositions(1_001_000);
  assert(r.skipped === "paper", "paper mode skips reconcile");
  assert(_testState().open === open && _testState().open.count === 5, "paper mode does not close the open leg");
}

// 2. full close at the real fill price; no sell order
{
  const sells = [];
  const open = pos();
  _setTestDeps({
    live: true,
    liveApi: api({ positions: [], fills: [sellFill({ count: 5, yes: 0.50 })], sells }),
    state: { bank: 17.9, open, run70: null, fav75: [], trades: [], win: {}, external: [] },
  });
  const r = await reconcileLivePositions(1_002_000);
  const st = _testState();
  assert(r.ok && r.closed.includes("KXBTC15M-99"), "full close reports the ticker");
  assert(st.open == null, "full close clears state.open");
  assert(sells.length === 0, "full close does not send a take-profit sell");
  assert(st.trades[0] && st.trades[0].ev === "MANUAL" && st.trades[0].how === "manual", "trade tagged MANUAL/manual");
  assert(st.trades[0].exit === 50, "uses the real sell fill price (50¢)");
  assert(st.trades[0].count === 5, "closed count is 5");
  assert(st.bank > 17.9, "bank is credited for the manual sell");
}

// 3. partial reduce: record manual slice, remainder marked not-managed, no sell
{
  const sells = [];
  const open = pos();
  _setTestDeps({
    live: true,
    liveApi: api({
      positions: [{ ticker: "KXBTC15M-99", position_fp: "2.00" }],
      fills: [sellFill({ count: 3, yes: 0.55, orderId: "phone-sell-3" })],
      sells,
    }),
    state: { bank: 17.9, open, run70: null, fav75: [], trades: [], win: {}, external: [] },
  });
  const r = await reconcileLivePositions(1_002_000);
  const st = _testState();
  assert(r.ok && r.reduced.includes("KXBTC15M-99"), "partial reduce reports the ticker");
  assert(st.open && st.open.count === 2 && st.open.manualHold === true, "remainder is 2 and manualHold");
  assert(sells.length === 0, "partial reduce does not send a take-profit sell");
  assert(st.trades[0] && st.trades[0].ev === "MANUAL" && st.trades[0].exit === 55 && st.trades[0].count === 3, "manual slice is 3 @ 55¢");
}

// 4. unchanged matching position
{
  const open = pos();
  _setTestDeps({
    live: true,
    liveApi: api({ positions: [{ ticker: "KXBTC15M-99", position_fp: "5.00" }], fills: [] }),
    state: { bank: 17.9, open, run70: null, fav75: [], trades: [], win: {}, external: [] },
  });
  const r = await reconcileLivePositions(1_002_000);
  const st = _testState();
  assert(r.ok && (!r.closed || !r.closed.length) && (!r.reduced || !r.reduced.length), "no close when counts match");
  assert(st.open === open && st.open.count === 5 && !st.open.manualHold, "matching position is left alone");
}

// 5. unknown Kalshi position is shown, not managed
{
  _setTestDeps({
    live: true,
    liveApi: api({ positions: [{ ticker: "KXBTC15M-88", position_fp: "-3.00" }], fills: [] }),
    state: { bank: 20, open: null, run70: null, fav75: [], trades: [], win: {}, external: [] },
  });
  const r = await reconcileLivePositions(1_002_000);
  const st = _testState();
  assert(r.ok && st.open == null && st.run70 == null, "external position is not taken over as a bot leg");
  assert(st.external && st.external.length === 1 && st.external[0].ticker === "KXBTC15M-88" && st.external[0].side === "no" && st.external[0].count === 3 && st.external[0].unmanaged, "external NO x3 is listed unmanaged");
}

// 6. extra contracts on the same side are unmanaged surplus
{
  const open = pos({ count: 5 });
  _setTestDeps({
    live: true,
    liveApi: api({ positions: [{ ticker: "KXBTC15M-99", position_fp: "8.00" }], fills: [] }),
    state: { bank: 17.9, open, run70: null, fav75: [], trades: [], win: {}, external: [] },
  });
  const r = await reconcileLivePositions(1_002_000);
  const st = _testState();
  assert(st.open && st.open.count === 5 && !st.open.manualHold, "bot still only manages the 5 it opened");
  assert(st.external && st.external[0] && st.external[0].count === 3 && st.external[0].unmanaged, "the extra 3 show as unmanaged");
}

// 7. parseKalshiPositions signs
{
  const rows = parseKalshiPositions({ market_positions: [
    { ticker: "A", position_fp: "4.00" },
    { ticker: "B", position_fp: "-2.00" },
    { ticker: "C", position_fp: "0.00" },
  ]});
  assert(rows.length === 2 && rows[0].side === "yes" && rows[0].count === 4 && rows[1].side === "no" && rows[1].count === 2, "parseKalshiPositions maps signed position_fp");
}

if (failed) {
  console.error(failed + " test(s) failed");
  process.exit(1);
}
console.log("ALL RECONCILE TESTS PASSED");
