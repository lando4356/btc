import unittest,math
from confluence import twap,tape,evaluate
class ConfluenceTests(unittest.TestCase):
    def test_true_twap(self):
        t=100
        trades=[(40,100,1,'Buy')]+[(v,200 if v>=50 else 100,1,'Buy') for v in range(45,101,5)]
        self.assertAlmostEqual(twap(trades,t), (100*10+200*50)/60)
    def test_missing_twap(self):
        self.assertIsNone(twap([(99,100,1,'Buy')],100))
    def test_notional_ofi(self):
        self.assertAlmostEqual(tape([(99,100,3,'Buy'),(99,100,1,'Sell')],100,15)['ofi'],.5)
    def fixture(self,side=1):
        t=900300
        market={'start':900000,'end':900900,'official_strike':65000}
        px=65000+50*side
        prices={'coinbase':{'price':px,'ts':t,'received':t},'chainlink':{'price':65000+2*side,'ts':t,'received':t},'kraken':{'price':px*(1+side*.0003),'ts':t,'received':t}}
        trades=[]
        for sec in range(124,-1,-1):
            for i in range(12 if sec<15 else 6):
                if t-sec-i*.05<=t:trades.append((t-sec-i*.05,65000+side*(50 if sec<1 else 0),1,'Buy' if side==1 else 'Sell'))
        basis={'kraken':[(t-i,0) for i in range(64,2,-1)]}
        points=[(t-i,65000+math.sin(i)*3) for i in range(250,-1,-1)]
        return t,market,prices,trades,basis,points
    def test_long_short(self):
        for direction,label in [(1,'LONG ALIGNMENT'),(-1,'SHORT ALIGNMENT')]:
            g=evaluate(*self.fixture(direction));self.assertEqual(g['action'],label,g)
    def test_no_official_strike(self):
        t,m,p,q,b,o=self.fixture();m['official_strike']=None;g=evaluate(t,m,p,q,b,o);self.assertEqual(g['action'],'SCANNING');self.assertEqual(g['up'][-1]['status'],'WAIT')
    def test_stale(self):
        t,m,p,q,b,o=self.fixture();p['coinbase']['received']=t-10;g=evaluate(t,m,p,q,b,o);self.assertEqual(g['action'],'SCANNING');self.assertEqual(g['up'][1]['status'],'WAIT')
if __name__=='__main__':unittest.main()
