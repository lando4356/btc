import unittest
from unittest.mock import patch
from terminal import State,slot,market_slug,official_strike,update_odds
class TerminalTest(unittest.TestCase):
    def test_strike(self):
        self.assertEqual(official_strike({'eventMetadata':{'priceToBeat':'65000.23'}},{}),65000.23)
        self.assertIsNone(official_strike({'price':65000},{}))
    def test_rollover(self):
        s=State();t=900000;s.market={'start':t,'end':t+900}
        with patch('terminal.now',return_value=t+901):
            self.assertEqual(s.frame()['market'],{})
    def test_outcome(self):
        s=State();t=900000;s.market={'start':t,'tokens':{'up':'a','down':'b'}}
        with patch('terminal.now',return_value=t+2):
            update_odds(s,'b',.3,.32,t);update_odds(s,'a',.68,.70,t)
            self.assertAlmostEqual(s.market['odds']['down']['mid'],.31)
            self.assertAlmostEqual(s.market['odds']['up']['mid'],.69)
            update_odds(s,'a',.8,.7,t)
            self.assertAlmostEqual(s.market['odds']['up']['mid'],.69)
    def test_oracle_reference_separation(self):
        s=State();t=900000;s.market={'start':t}
        with patch('terminal.now',return_value=t+2):
            s.tick('coinbase',65000,t)
            self.assertNotIn('observed_open',s.frame()['market'])
            s.tick('chainlink',65001,t)
            self.assertEqual(s.frame()['market']['observed_open'],65001)
    def test_pressure(self):
        s=State();t=900000
        with patch('terminal.now',return_value=t):
            s.book={'ts':t,'bids':{100:10},'asks':{101:1}}
            for i in range(35):s.flow.append((t-35+i,'Buy',100))
            self.assertEqual(s.pressure()['pressure'],'LONG PRESSURE')
if __name__=='__main__':unittest.main()
