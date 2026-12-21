"""Checks model/unified_runner.py: it runs his UNIFIED bot unchanged and only passes on what it prints. A stand-in bot prints
his exact line formats (reading, NEUTRAL with his 1970-based lock, a committed flip, readings); the runner must post
'warming up', the flip right away with the price of the reading after it, readings, and drop the NEUTRAL lock.
Run: python3 bot/test/unified-runner.check.py"""
import os, sys, tempfile, time
os.environ["RUN_SECS"] = "4"
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "model"))
import unified_runner as R

fake = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False)
fake.write('''print("Warming up live Coinbase Spot + Kraken Futures feeds...")
print("SPOT: $46,000.00 | PERP: $46,004.00 (Spread: +4.00) | CVD30s: +0.50 | ProbUP: 55.0% | STATE: [NEUTRAL] (Lock: 1800000001s)")
print("[Kraken Reconnecting] timed out")
print("")
print('[AGGR] {"venues": 27, "of": 33, "live": ["Coinbase"], "liqFeeds": ["Bybit futures", "OKX futures"], "liqL30": 125000, "liqS30": 4000, "spot": 46000, "perp": 46004}')
print(">>> COMMITTED DIRECTION FLIP: LONG <<<")
print("")
print("SPOT: $46,010.25 | PERP: $46,018.00 (Spread: +7.75) | CVD30s: +3.10 | ProbUP: 69.2% | STATE: [LONG] (Lock: 0s)")
print("SPOT: $46,011.00 | PERP: $46,016.00 (Spread: +5.00) | CVD30s: -1.20 | ProbUP: 61.0% | STATE: [LONG] (Lock: 1s)")
''')
fake.close()
posts = []
R.CODE_PATH = fake.name
R.RUN = None  # the stand-in plays his bot + the 33-exchange feed's [AGGR] line
R.fetch_code = lambda: None
R.http = lambda path, body: posts.append((path, body))
R.END = time.time() + 1.5
real_sleep = time.sleep
R.time.sleep = lambda s: real_sleep(min(s, 0.2))
R.main()
fails = 0
def ok(c, m):
    global fails
    print(("✅ " if c else "❌ ") + m); fails += (not c)
whys = [b["why"] for _, b in posts]
ok(all(p == "/model/post?name=unified" for p, _ in posts), "posts only to the unified box")
ok(whys[0] == "warming up" and posts[0][1]["unified"]["warm"] is False, "posts 'warming up' when his bot starts")
fl = [b for _, b in posts if b["why"] == "flip"]
ok(fl and fl[0]["unified"]["state"] == "LONG" and fl[0]["unified"]["flips"][0] == {"at": fl[0]["unified"]["flipAt"], "state": "LONG", "price": 46010.25, "probUp": 69.2}, "his committed flip is posted at once with the next reading's price and ProbUP")
rd = [b for _, b in posts if b["why"] == "reading"]
ok(rd and rd[0]["unified"]["state"] == "NEUTRAL" and "lock" not in rd[0]["unified"] and rd[0]["pUp"] == 55.0, "readings are passed on; his 1970-based lock before any flip is dropped")
ok(whys.count("warming up") >= 2, "when his bot stops, it is started again")
ok(fl and fl[0]["unified"].get("venues") == 27 and fl[0]["unified"].get("liqL30") == 125000 and fl[0]["unified"].get("liqFeeds") == ["Bybit futures", "OKX futures"], "the 33-exchange feed's stats (exchanges live, liquidations) ride along")
os.unlink(fake.name)
print("\n" + (f"{fails} FAILED" if fails else "all passed")); sys.exit(1 if fails else 0)
