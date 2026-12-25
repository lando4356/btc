"""Downloads public history: Coinbase 1-minute BTC candles, and Kalshi KXBTC15M results and 1-minute quotes.

No account or key is needed. Safe to re-run: it only fetches what is missing.
Usage: python data.py [days]     (default 390)
"""
from __future__ import annotations

import asyncio
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx
import numpy as np

DATA = Path(__file__).parent / "data"
KALSHI = "https://api.elections.kalshi.com/trade-api/v2"
COINBASE = "https://api.exchange.coinbase.com"
SERIES = "KXBTC15M"


def ts(iso: str) -> int:
    return int(datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp())


def iso(t: int) -> str:
    return datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def num(x) -> float:
    try:
        return float(x)
    except (TypeError, ValueError):
        return float("nan")


async def get(client: httpx.AsyncClient, url: str, params: dict | None = None):
    """The JSON at a public address. Whatever goes wrong, from a dropped line to a web page where numbers should be, ends as a RuntimeError."""
    delay = 1.0
    for attempt in range(8):
        try:
            r = await client.get(url, params=params)
            if r.status_code == 200:
                return r.json()
            if r.status_code not in (429, 500, 502, 503, 504):
                raise RuntimeError(f"HTTP {r.status_code} from {url}: {r.text[:200]}")
        except (httpx.HTTPError, ValueError):
            pass
        await asyncio.sleep(delay)
        delay = min(delay * 2, 20)
    raise RuntimeError(f"gave up on {url}")


async def coinbase(client: httpx.AsyncClient, days: int) -> None:
    path = DATA / "btc_1m.npy"
    now = int(time.time()) // 60 * 60
    start = now - days * 86400
    have = np.load(path) if path.exists() else np.empty((0, 6))
    seen = set(have[:, 0].astype(int).tolist())
    # A chunk is 300 minutes, the most Coinbase returns per request.
    chunks = [t for t in range(start - start % 18000, now, 18000)
              if sum((t + 60 * i) in seen for i in range(300)) < 280]
    print(f"Coinbase: {len(chunks)} requests needed")
    rows, gate, done = [], asyncio.Semaphore(4), 0

    async def one(t: int) -> None:
        nonlocal done
        async with gate:
            got = await get(client, f"{COINBASE}/products/BTC-USD/candles",
                            {"granularity": 60, "start": iso(t), "end": iso(t + 299 * 60)})
            # Coinbase order is time, low, high, open, close, volume. Drop the minute still in progress.
            rows.extend(r for r in got if r[0] + 60 <= now)
            done += 1
            if done % 200 == 0:
                print(f"  {done}/{len(chunks)}", flush=True)
            await asyncio.sleep(0.45)

    await asyncio.gather(*(one(t) for t in chunks))
    if rows:
        merged = {int(r[0]): r for r in have.tolist()}
        merged.update({int(r[0]): r for r in rows})
        have = np.array([merged[k] for k in sorted(merged)], dtype=float)
        np.save(path, have)
    print(f"Coinbase: {len(have)} minutes, {iso(int(have[0, 0]))} to {iso(int(have[-1, 0]))}")


async def markets(client: httpx.AsyncClient) -> dict:
    path = DATA / "markets.json"
    have = json.loads(path.read_text()) if path.exists() else {}
    for url, extra in ((f"{KALSHI}/historical/markets", {}), (f"{KALSHI}/markets", {"status": "settled"})):
        cursor = ""
        while True:
            d = await get(client, url, {"series_ticker": SERIES, "limit": 1000, "cursor": cursor, **extra})
            fresh = 0
            for m in d["markets"]:
                if m.get("result") not in ("yes", "no") or m["ticker"] in have:
                    continue
                fresh += 1
                have[m["ticker"]] = {"open": ts(m["open_time"]), "close": ts(m["close_time"]),
                                     "strike": num(m.get("floor_strike")), "final": num(m.get("expiration_value")),
                                     "yes": m["result"] == "yes", "volume": num(m.get("volume_fp"))}
            cursor = d.get("cursor") or ""
            if not cursor or not d["markets"] or not fresh:
                break
            await asyncio.sleep(0.2)
    path.write_text(json.dumps(have))
    print(f"Kalshi: {len(have)} settled markets")
    return have


async def quotes(client: httpx.AsyncClient, mk: dict) -> None:
    """One row per market-minute: close_ts, minute_end_ts, bid, ask, bid_low, ask_high, volume."""
    path = DATA / "quotes.json"
    have = json.loads(path.read_text()) if path.exists() else {}
    cutoff = ts((await get(client, f"{KALSHI}/historical/cutoff"))["market_settled_ts"])

    def rows(candles, m):
        out = []
        for c in candles:
            t = c["end_period_ts"]
            if not m["open"] < t <= m["close"]:
                continue
            b, a = c.get("yes_bid") or {}, c.get("yes_ask") or {}
            pick = lambda d, k: num(d.get(f"{k}_dollars", d.get(k)))
            out.append([t, pick(b, "close"), pick(a, "close"), pick(b, "low"), pick(a, "high"),
                        num(c.get("volume_fp", c.get("volume")))])
        return out

    recent = sorted((m["close"], t) for t, m in mk.items() if m["close"] > cutoff + 3600 and t not in have)
    print(f"Kalshi quotes: {len(recent)} recent markets to fetch")
    for i in range(0, len(recent), 20):
        part = recent[i:i + 20]
        lo, hi = mk[part[0][1]]["open"], part[-1][0]
        if hi - lo > 8 * 3600:  # a gap in the listing; keep the request inside Kalshi's size limit
            part = [p for p in part if p[0] - lo <= 8 * 3600]
            hi = part[-1][0]
        d = await get(client, f"{KALSHI}/markets/candlesticks",
                      {"market_tickers": ",".join(t for _, t in part), "start_ts": lo, "end_ts": hi, "period_interval": 1})
        for m in d["markets"]:
            have[m["market_ticker"]] = rows(m["candlesticks"], mk[m["market_ticker"]])
        await asyncio.sleep(0.25)
    path.write_text(json.dumps(have))

    # Older markets are only served one at a time, so take an evenly spread sample of every 4th one. The order
    # is coarse first, then finer, so stopping early still leaves a sample spread over the whole period.
    old = [t for _, t in sorted((m["close"], t) for t, m in mk.items() if m["close"] <= cutoff)]
    order = list(dict.fromkeys(t for step in (64, 32, 16, 8, 4) for t in old[::step]))
    todo = [t for t in order if t not in have]
    print(f"Kalshi quotes: {len(todo)} older markets to fetch", flush=True)
    gap, last_save = 0.2, time.time()
    pending: set[asyncio.Task] = set()
    done = 0

    async def one(t: str) -> None:
        nonlocal gap, done
        m = mk[t]
        while True:
            try:
                r = await client.get(f"{KALSHI}/historical/markets/{t}/candlesticks",
                                     params={"start_ts": m["open"], "end_ts": m["close"], "period_interval": 1})
            except httpx.TransportError:
                await asyncio.sleep(2)
                continue
            if r.status_code == 429:  # slow everything down a little, then try this one again
                gap = min(gap * 1.15, 2.0)
                await asyncio.sleep(3)
                continue
            if r.status_code == 200:
                have[t] = rows(r.json()["candlesticks"], m)
            done += 1
            gap = max(gap * 0.998, 0.12)
            return

    for t in todo:
        pending = {p for p in pending if not p.done()}
        if len(pending) >= 6:
            await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
        pending.add(asyncio.create_task(one(t)))
        await asyncio.sleep(gap)
        if time.time() - last_save > 30:
            save(path, have)
            last_save = time.time()
            print(f"  {done}/{len(todo)}  ({1 / gap:.1f} per second)", flush=True)
    await asyncio.gather(*pending)
    save(path, have)
    print(f"Kalshi quotes: {len(have)} markets")


def save(path: Path, obj) -> None:
    """Write to a temporary file first, so a reader never sees half a file."""
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj))
    tmp.replace(path)


async def main() -> None:
    DATA.mkdir(exist_ok=True)
    days = int(sys.argv[1]) if len(sys.argv) > 1 else 390
    async with httpx.AsyncClient(timeout=30) as client:
        await coinbase(client, days)
        await quotes(client, await markets(client))


if __name__ == "__main__":
    asyncio.run(main())
