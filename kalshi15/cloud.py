"""Runs the owner's bot (bot.py, unchanged) on GitHub, FAKE MONEY only, and shows it on the public page /kalshi15.

OUT_DIR   where its records go (kept outside the git checkout, so saving to git never touches a file in use)
RUN_SECS  how long to run
"""
from __future__ import annotations

import asyncio
import contextlib
import io
import os
import sys
import time
from pathlib import Path

import httpx

import bot as core

SITE = "https://btc.landomando-2020.workers.dev"
EVERY = 5         # seconds between posts to the page


def use_folder(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    core.PREDICTIONS, core.TRADES, core.MEMORY = out / "predictions.csv", out / "paper_trades.csv", out / "open.json"


def snapshot(b: core.Bot, until: float) -> dict:
    """What the page shows. Everything in it is public."""
    v, m = b.view, b.market
    trades = core.records(core.TRADES, ("pnl", "contracts", "paid", "fee"))
    call = next((c for c in reversed(b.calls) if c["live"] and m and c["ticker"] == m["ticker"]), None)
    return {"until": until, "note": b.note, "price": b.price or None, "ticker": m and m["ticker"], "close": m and m["close"], "strike": m and m["strike"],
            "bid": v and v["bid"], "ask": v and v["ask"], "quantum": v and v["quantum"], "weighed": v and v["weighed"],
            "call": call and {k: call[k] for k in ("t", "side", "price", "paid", "contracts", "minute", "result")},
            "trades": len(trades), "won": sum(r["side"].lower() == r["result"] for r in trades), "pnl": round(sum(r["pnl"] for r in trades), 2),
            "last": [{"time": r["time"], "side": r["side"], "paid": r["paid"], "contracts": r["contracts"], "result": r["result"], "pnl": r["pnl"]}
                     for r in trades[-10:][::-1]]}


def results() -> str:
    text = io.StringIO()
    try:
        with contextlib.redirect_stdout(text):
            core.report()
    except SystemExit:
        text.write("No finished windows yet.")
    return ("# KALSHI15 on GitHub: results (fake money)\n\n**Not proven:** see `kalshi15/README.md`. Live page: " + SITE + "/kalshi15\n\n```\n"
            + text.getvalue().strip() + "\n```\n")


async def post(b: core.Bot, until: float) -> None:
    """Never touches the bot: if the site can't be reached, the page goes quiet and the bot carries on."""
    ask, key = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not ask or not key:
        print("No GitHub sign-in here, so nothing is sent to the page.", flush=True)
        return
    token, got, said = "", 0.0, 0.0
    async with httpx.AsyncClient(timeout=10) as client:
        while True:
            wait = EVERY
            try:
                if not token or time.time() - got > 240:
                    r = await client.get(ask + "&audience=btc-model", headers={"Authorization": "bearer " + key})
                    r.raise_for_status()
                    token, got = r.json()["value"], time.time()
                r = await client.post(SITE + "/model/post?name=kalshi15", headers={"Authorization": "Bearer " + token},
                                      json={"at": int(time.time() * 1000), "ok": True, "kalshi15": snapshot(b, until)})
                r.raise_for_status()
            except Exception as e:       # deliberately everything
                token, wait = "", 30
                if time.time() - said > 600:
                    said = time.time()
                    print(f"Couldn't send to the page: {type(e).__name__} {str(e)[:120]}", flush=True)
            await asyncio.sleep(wait)


async def main() -> None:
    secs = float(os.environ.get("RUN_SECS", 19800))
    b = core.Bot(core.load_settings())
    poster = asyncio.create_task(post(b, time.time() + secs))
    try:
        async with asyncio.timeout(secs):
            await b.run()
    except TimeoutError:
        print("This run is over.", flush=True)
    finally:
        poster.cancel()


if __name__ == "__main__":
    use_folder(Path(os.environ["OUT_DIR"]))
    if "--results" in sys.argv:
        print(results(), end="")
    else:
        asyncio.run(main())
