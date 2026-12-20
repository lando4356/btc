import unittest, tempfile
from pathlib import Path
import pandas as pd
import numpy as np
from bot import clean,features,backtest,connect,STEP,ROOT
class Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d=clean(pd.read_csv(ROOT/'tickerlayer_history.csv'))
    def test_incomplete(self):
        self.assertEqual(len(clean(self.d,now=int(self.d.timestamp.iloc[-1])+STEP-1)),len(self.d)-1)
    def test_causal(self):
        a,_,_=features(self.d.iloc[:500])
        b,_,_=features(self.d.iloc[:600])
        pd.testing.assert_frame_equal(a,b.loc[a.index])
    def test_gap(self):
        q=self.d.iloc[:250].drop(index=150).reset_index(drop=True)
        x,y,d=features(q)
        self.assertFalse(((d.timestamp>self.d.timestamp.iloc[149]) & (d.timestamp<self.d.timestamp.iloc[247])).any())
        self.assertTrue((d.timestamp>=self.d.timestamp.iloc[247]).any())
        self.assertTrue(pd.isna(y.iloc[-1]))
    def test_database(self):
        with tempfile.TemporaryDirectory() as folder:
            with connect(Path(folder)/'test.sqlite') as c:
                c.execute("INSERT INTO forecasts VALUES (900,1800,901,100,.7,101,95,105,'UP',NULL)")
                c.execute("UPDATE forecasts SET actual=102 WHERE target=1800 AND actual IS NULL")
                self.assertEqual(c.execute("SELECT actual FROM forecasts").fetchone()[0],102)
    def test_target(self):
        _,y,d=features(self.d)
        t=int(d.index[0])
        self.assertAlmostEqual(float(y.loc[t]),float(np.log(self.d.close.iloc[t+1]/self.d.close.iloc[t])))
if __name__=='__main__':unittest.main()
