import unittest,tempfile
from unittest.mock import patch
from live import *
class Research(unittest.IsolatedAsyncioTestCase):
    def test_no_future(self):
        def c(t,v):return dict(end_period_ts=t,yes_bid=dict(close_dollars=v),yes_ask=dict(close_dollars=v+.02))
        self.assertEqual(features([c(60,.6),c(120,.99)],0,1),features([c(60,.6)],0,1))
        with self.assertRaises(KeyError):features([c(120,.5)],0,1)
    def test_ledger(self):
        db=Ledger(':memory:')
        self.assertEqual(db.add('test',5,100,700,.73,.72,.3,1000),1)
        self.assertEqual(db.add('test',5,101,700,.2,.1,.8,1000),0)
        db.settle('test',1);db.settle('test',0)
        self.assertEqual(db.scores()[2],[5,1,1,0])
    def test_replay(self):
        models,report=train(json.loads((HERE/'sample.json').read_text()))
        self.assertEqual(report['rounds'],1000)
        for m in POINTS:self.assertEqual(report['scores'][m]['all']['n'],500)
    async def test_live(self):
        with tempfile.TemporaryDirectory() as folder:
            e=Edge(Path(folder));s=1797840000;e.market=dict(start=s,end=s+900,ticker='TEST');e.stamp=s+63
            data=dict(markets=[dict(market_ticker='TEST',candlesticks=[dict(end_period_ts=s+60,yes_bid=dict(close_dollars=.2),yes_ask=dict(close_dollars=.22))])])
            with patch('live.api',return_value=data),patch('live.time.time',return_value=s+64):
                await e.record();await e.record()
            self.assertEqual(len(e.calls),1)
            self.assertEqual(e.decorate(e.legacy.view(s+64))['edge']['decision'],'SHORT')
            self.assertEqual(e.decorate(e.legacy.view(s+80))['edge']['decision'],'WAIT')
            self.assertIsNone(e.decorate(e.legacy.view(s+900))['edge']['market'])
            e.log.db.close()
