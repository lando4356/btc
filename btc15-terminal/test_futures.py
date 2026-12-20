import unittest
from futures import normalize
NOW=1800000000000
def sample(side='Buy',bid='9',ask='1'):
    ticker={'list':[{'fundingRate':'0.0001','openInterest':'1000','lastPrice':'80000'}]}
    book={'ts':NOW,'b':[['80000',bid]],'a':[['80001',ask]]}
    accounts={'list':[{'timestamp':str(NOW-900000),'buyRatio':'0.6','sellRatio':'0.4'}]}
    oi={'list':[{'timestamp':str(NOW-900000),'openInterest':'1000'},{'timestamp':str(NOW-1800000),'openInterest':'900'}]}
    trades={'list':[{'time':str(NOW-i*1000),'price':'80000','size':'1','side':side} for i in range(35)]}
    return normalize(ticker,book,accounts,oi,trades,NOW)
class FuturesTests(unittest.TestCase):
    def test_long(self):
        d=sample();self.assertEqual(d['pressure'],'LONG PRESSURE');self.assertAlmostEqual(d['long_account_share'],.6);self.assertAlmostEqual(d['oi_change_15m'],1/9)
    def test_short(self):
        self.assertEqual(sample('Sell','1','9')['pressure'],'SHORT PRESSURE')
    def test_mixed(self):
        self.assertEqual(sample('Buy','1','9')['pressure'],'MIXED / NEUTRAL')
if __name__=='__main__':unittest.main()
