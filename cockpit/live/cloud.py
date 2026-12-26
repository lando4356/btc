"""The owner's Cockpit screen (the Dec 23 page with $15 fake bets, engine.py next to this file is that exact program), nonstop on
GitHub and shown to everyone on /cockpit. FAKE money: there is no Kalshi login and no order code.

OUT_DIR   where its record goes (outside the git checkout, so saving to git never touches a file in use)
RUN_SECS  how long to run
"""
import asyncio, json, os, sys, time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ["OUT_DIR"]); OUT.mkdir(parents=True, exist_ok=True)
os.environ["COCKPIT_PAPER"] = str(OUT / "state.json")
sys.path[:0] = [str(Path(__file__).resolve().parent), str(ROOT / "model")]
import engine as M  # noqa: E402  this folder's engine; paper_blend below then settles with the same one
import paper_blend as B  # noqa: E402
import aiohttp  # noqa: E402

SITE = os.environ.get("SITE", "https://btc.landomando-2020.workers.dev")
EVERY, PAST_EVERY, TAIL, STEP, WARMUP = 5, 60, 75, 5, 720  # seconds. TAIL must stay longer than PAST_EVERY, or the chart gets holes


def picture(E, since):
    """the heatmap, one column every 5 seconds (the page fills the seconds between)"""
    return [q for q in E.liq if q[0] >= since and q[0] % STEP == 0]


def frame(E, until):
    """what the Mac's page gets 20 times a second, plus the last 75 seconds for a page that missed some"""
    now = E.state["t"]
    return {**E.state, "c1": E.candles()[-3:], "calls": E.calls(), "bar": None, "liq": None, "until": until,
            "tail": [q for q in E.secs if q[0] >= now - TAIL], "liqs": picture(E, now - TAIL)}


def past(E):
    """what a page gets when it opens"""
    now = time.time()
    return {"history": [q for q in E.secs if q[0] >= now - 450], "liq": picture(E, now - 900), "c1": E.candles(), "calls": E.calls()}


def settle(E, now, result):
    """bets our own average scored, or that were open across a restart, get Kalshi's official result"""
    if B.correct({**E.paper, "plus": {"open": None, "trades": []}}, now, result): E.save_paper()


def warm_up(E, until):
    """no new bets before 12 minutes of prices (its swing size needs 10); open ones still settle"""
    real = E.paper_step
    E.paper_step = lambda now, s: real(now, s if now >= until else {**s, "market": None})


def results(E):
    out = ["# Cockpit on GitHub (fake money)", "", f"_Updated {datetime.now(timezone.utc):%a, %d %b %Y %H:%M} UTC_. Live: {SITE}/cockpit", "",
           "Started from $0 on 26 Dec 2026. $15 a round at Kalshi's order-book price and fee. **Not proven** until 100+ bets are ahead in both halves.", "",
           "| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |", "|---|---|---|---|---|---|---|"]
    out += [f"| {n} | {B.line(E.paper[k]['trades'])} |" for k, n in (("blend", "Blend"), ("lines", "The calls"), ("spec", "Same calls, never sold"))]
    return "\n".join(out) + "\n"


async def post(E, until):
    """sends the screen to the site. If it can't be reached, the page goes quiet and the bot carries on"""
    ask, key = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not ask or not key: print("No GitHub sign-in here, so nothing is sent to the page.", flush=True); return
    token, got, said, sent = "", 0.0, 0.0, 0.0
    async with aiohttp.ClientSession(trust_env=True, timeout=aiohttp.ClientTimeout(total=10)) as http:
        async def send(name, data):
            async with http.post(f"{SITE}/cockpit/{name}", data=json.dumps(data, separators=(",", ":"), allow_nan=False), headers={"Authorization": "Bearer " + token}, ssl=M.TLS) as r: r.raise_for_status()
        while True:
            t0, wait = time.time(), EVERY
            try:
                if not token or t0 - got > 240:
                    async with http.get(ask + "&audience=btc-model", headers={"Authorization": "bearer " + key}, ssl=M.TLS) as r: r.raise_for_status(); token, got = (await r.json())["value"], t0
                if E.state.get("spot"):
                    if t0 - sent >= PAST_EVERY: await send("past", past(E)); sent = t0
                    await send("now", frame(E, until))
            except asyncio.CancelledError: raise
            except Exception as e:
                token, wait = "", 30
                if t0 - said > 600: said = t0; print(f"Couldn't send to the page: {type(e).__name__} {str(e)[:120]}", flush=True)
            await asyncio.sleep(max(0.5, wait - (time.time() - t0)))


async def main():
    E, secs = M.E, float(os.environ.get("RUN_SECS", 19800)); end = time.time() + secs
    warm_up(E, time.time() + WARMUP); settle(E, time.time(), B.kalshi_result)
    jobs = [asyncio.create_task(c) for c in (
        M.socket_loop("Coinbase", M.COINBASE, [{"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches", "level2_batch"]}], M.on_coinbase),
        M.socket_loop("Kraken perp", M.KRAKEN, [{"event": "subscribe", "feed": "trade", "product_ids": [M.PERP]}], M.on_kraken),
        M.kalshi_loop(), M.candle_loop(), M.beat(), post(E, end))]
    said = 0.0
    while time.time() < end:
        await asyncio.sleep(min(60, max(0.1, end - time.time()))); now = time.time()
        plus = {**E.paper, "plus": {"open": None, "trades": []}}
        found = await asyncio.to_thread(lambda: {k: B.kalshi_result(k) for k in {t["ticker"] for _, t in B.waiting(plus, now)}})
        settle(E, now, found.get); (OUT / "RESULTS.md").write_text(results(E), encoding="utf-8")
        if now - said >= 300:
            said = now; v = E.paper_view()["blend"]
            print(f"{datetime.now(timezone.utc):%H:%M:%S} Blend {v['n']} bets, ${v['pnl']:+.2f}", {k: e for k, e in E.errors.items() if e} or "", flush=True)
    for j in jobs: j.cancel()
    await asyncio.gather(*jobs, return_exceptions=True)
    E.save_paper(); (OUT / "RESULTS.md").write_text(results(E), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
