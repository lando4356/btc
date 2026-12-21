"""Offline integration checks; fixture data is never used by the normal launcher."""
import asyncio,time,unittest
from urllib.request import urlopen
from multi_bot_engine import MultiBotMasterEngine,VENUES
from dashboard import Dashboard,payload
from websockets.asyncio.client import connect

def fixture(now):
    e=MultiBotMasterEngine()
    for i in range(60):
        t=now-59+i
        for v in VENUES[:-1]:e.feed.record(v,100000+i,1,1,now=t)
        e.feed.record("KRAKEN_PERP",100100+i,3,1,True,t)
    e.step(e.feed.get_snapshot(now))
    return e

class Tests(unittest.IsolatedAsyncioTestCase):
    def test_unchanged_engine(self):
        now=int(time.time());e=fixture(now);self.assertEqual(e.state,"LONG")
        self.assertEqual(e.feed.get_snapshot(now)["vol_30s"],93)
        self.assertIsNone(e.feed.get_snapshot(now+13))
        s=e.feed.get_snapshot(now);e.bot_flow.evaluate=lambda _:0;e.bot_ml.evaluate=lambda _:0;e.bot_regime.evaluate=lambda _:(0,True)
        for dt in (75,76,77):e.step(dict(s,ts=now+dt))
        self.assertEqual(e.state,"SHORT")
    def test_incremental(self):
        now=int(time.time());e=fixture(now);d,c=payload(e.view(now),None)
        self.assertTrue(d["initial"]);self.assertEqual(len(d["bars"]),60)
        d2,c2=payload(e.view(now),c)
        self.assertEqual(len(d2["bars"]),1);self.assertFalse(d2["initial"])
        self.assertEqual(c,c2);self.assertEqual(d["meta"]["state"],"LONG")
    async def test_http_websocket(self):
        import json
        now=int(time.time());e=fixture(now);d=Dashboard();d.publish(e.view(now))
        server=await d.start("127.0.0.1",0)
        try:
            html=await asyncio.to_thread(lambda:urlopen(d.url(),timeout=3).read())
            self.assertIn(b"Edge 15",html)
            async with connect(d.url().replace("http:","ws:")+"stream",origin=f"http://127.0.0.1:{d.port}") as ws:
                m=json.loads(await asyncio.wait_for(ws.recv(),3));self.assertEqual(len(m["bars"]),60)
                e.feed.record("COINBASE",100099,1,1,now=now+1);d.publish(e.view(now+1))
                m=json.loads(await asyncio.wait_for(ws.recv(),3));self.assertEqual(len(m["bars"]),2)
        finally:server.close();await server.wait_closed()
if __name__=="__main__":unittest.main()
