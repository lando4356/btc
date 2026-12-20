# The owner's "KALSHI 15M BTC — PRE-APEX TICK & TWAP CHART" (sent Dec 19 8:43 PM CT: "that code with absolutely nothing
# extra done to it"). Exactly as he sent it; the ONE change is the FIX line on its paste-mangled Coinbase address.
# pre_apex_finplot.py runs his Kalshi15mChart class on the 144 fps finplot chart.
import asyncio
import json
import time
from collections import deque
from datetime import datetime, timezone
import websockets
from rich.console import Console
from rich.live import Live
from rich.panel import Panel
from rich.table import Table
from rich.text import Text

# --- CONFIGURATION ---
WINDOW_SEC = 900          # 15-minute Kalshi KXBTC15M round
TWAP_SEC = 60             # Kalshi 60-second settlement TWAP window
FLOW_WINDOW_SEC = 15      # Rolling window for order flow & tape velocity
OFI_THRESHOLD = 0.35      # +/- 35% net buy/sell imbalance required
MIN_VELOCITY = 8.0        # Minimum trades/sec to confirm real momentum

console = Console()

class Kalshi15mChart:
    def __init__(self):
        self.trades = deque(maxlen=5000)       # (timestamp, price, size, side)
        self.price_history = deque(maxlen=60)  # For ASCII sparkline chart
        self.current_round_id = None
        self.strike_price = None
        self.last_signal = "WAIT"
        self.signal_history = deque(maxlen=8)

    def get_round_info(self, ts: float):
        round_start = int(ts // WINDOW_SEC) * WINDOW_SEC
        round_end = round_start + WINDOW_SEC
        secs_left = max(0, int(round_end - ts))
        return round_start, secs_left

    def on_trade(self, price: float, size: float, side: str, ts: float):
        round_start, secs_left = self.get_round_info(ts)

        # Lock new 15-minute strike price at boundary (:00, :15, :30, :45)
        if self.current_round_id != round_start:
            self.current_round_id = round_start
            self.strike_price = price
            self.signal_history.clear()
            self.last_signal = "NEW ROUND - LOCKED STRIKE"

        self.trades.append((ts, price, size, side))
        if not self.price_history or ts - self.price_history[-1][0] >= 1.0:
            self.price_history.append((ts, price))

    def compute_metrics(self):
        now = time.time()
        if not self.trades or self.strike_price is None:
            return None

        spot = self.trades[-1][1]
        _, secs_left = self.get_round_info(now)

        # 1. 60-Second Rolling TWAP (Settlement Proxy)
        twap_prices = [p for (t, p, _, _) in self.trades if now - t <= TWAP_SEC]
        twap_60s = sum(twap_prices) / len(twap_prices) if twap_prices else spot

        # 2. Order Flow Imbalance (OFI) & Tape Velocity (last 15s)
        recent = [(t, p, s, side) for (t, p, s, side) in self.trades if now - t <= FLOW_WINDOW_SEC]
        buy_vol = sum(s for (_, _, s, side) in recent if side == "buy")
        sell_vol = sum(s for (_, _, s, side) in recent if side == "sell")
        total_vol = buy_vol + sell_vol
        ofi = (buy_vol - sell_vol) / total_vol if total_vol > 0 else 0.0
        velocity = len(recent) / FLOW_WINDOW_SEC

        # 3. Distance from 15m Strike
        diff = spot - self.strike_price

        # 4. Call LONG / SHORT before final 45s lock
        signal = "NEUTRAL"
        if 45 < secs_left < 870 and velocity >= MIN_VELOCITY:
            if ofi >= OFI_THRESHOLD and spot > twap_60s and diff > -15:
                signal = "LONG (BUY YES)"
            elif ofi <= -OFI_THRESHOLD and spot < twap_60s and diff < 15:
                signal = "SHORT (BUY NO)"

        if signal != "NEUTRAL" and signal != self.last_signal:
            stamp = datetime.now(timezone.utc).strftime("%H:%M:%S")
            self.signal_history.appendleft(f"[{stamp} UTC] {signal} @ ${spot:,.2f} (OFI {ofi:+.2f})")
            self.last_signal = signal

        return {
            "spot": spot,
            "strike": self.strike_price,
            "diff": diff,
            "twap_60s": twap_60s,
            "ofi": ofi,
            "velocity": velocity,
            "secs_left": secs_left,
            "signal": signal,
        }

    def render_sparkline(self) -> str:
        if len(self.price_history) < 2:
            return "Collecting ticks..."
        prices = [p for _, p in self.price_history]
        lo, hi = min(prices), max(prices)
        span = max(hi - lo, 0.01)
        bars = " ▂▃▄▅▆▇█"
        return "".join(bars[min(7, int(((p - lo) / span) * 7))] for p in prices)

    def render_ui(self) -> Panel:
        m = self.compute_metrics()
        if not m:
            return Panel("Connecting to Coinbase live BTC-USD feed...", title="Kalshi KXBTC15M Live Chart")

        mins, secs = divmod(m["secs_left"], 60)
        diff_color = "green" if m["diff"] >= 0 else "red"
        sig_color = "bold green" if "LONG" in m["signal"] else ("bold red" if "SHORT" in m["signal"] else "yellow")

        table = Table.grid(expand=True)
        table.add_column(justify="left")
        table.add_column(justify="right")

        table.add_row(f"BTC Spot: [bold white]${m['spot']:,.2f}[/]", f"Time Left: [bold cyan]{mins:02d}:{secs:02d}[/]")
        table.add_row(f"15m Strike: [bold yellow]${m['strike']:,.2f}[/]", f"vs Strike: [{diff_color}]{m['diff']:+.2f}[/]")
        table.add_row(f"60s TWAP: [white]${m['twap_60s']:,.2f}[/]", f"Tape Speed: [white]{m['velocity']:.1f} tx/s[/]")
        table.add_row(f"Order Flow: [white]{m['ofi']:+.2f}[/]", f"LIVE CALL: [{sig_color}]{m['signal']}[/]")

        spark = self.render_sparkline()
        history_text = "\n".join(self.signal_history) if self.signal_history else "Waiting for high-velocity order flow trigger..."

        body = Text.from_markup(
            f"{spark}\n\n"
            f"[bold underline]Recent Entry Calls:[/]\n{history_text}"
        )

        grid = Table.grid(expand=True)
        grid.add_row(table)
        grid.add_row("")
        grid.add_row(body)

        return Panel(grid, title="KALSHI 15M BTC — PRE-APEX TICK & TWAP CHART", border_style="cyan")

async def stream_coinbase(chart: Kalshi15mChart):
    url = "wss://ws-feed.exchange.coinbase.com"  # FIX: the paste had "wss://https://coinbase.com" (mangled); Coinbase's real feed
    sub = {"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches"]}

    with Live(chart.render_ui(), refresh_per_second=10, console=console) as live:
        while True:
            try:
                async with websockets.connect(url) as ws:
                    await ws.send(json.dumps(sub))
                    async for raw in ws:
                        msg = json.loads(raw)
                        if msg.get("type") == "match":
                            price = float(msg["price"])
                            size = float(msg["size"])
                            # Coinbase 'side' is maker side; taker buy = maker 'sell'
                            taker_side = "buy" if msg["side"] == "sell" else "sell"
                            chart.on_trade(price, size, taker_side, time.time())
                            live.update(chart.render_ui())
            except Exception:
                await asyncio.sleep(1)

if __name__ == "__main__":
    chart = Kalshi15mChart()
    asyncio.run(stream_coinbase(chart))
