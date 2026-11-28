import unittest
from sync_season import build, active_year
from datetime import datetime
from zoneinfo import ZoneInfo

def sample():
    teams=[{"id":i+1,"shortName":"Vasco" if i==0 else f"Clube {i}"} for i in range(20)]
    matches=[]
    for i in range(0,20,2):
        matches.append({"id":i+1,"matchday":1,"season":{"startDate":"2027-01-27"},"homeTeam":teams[i],"awayTeam":teams[i+1],"status":"FINISHED","score":{"fullTime":{"home":2,"away":1}}})
    return {"matches":matches}

class TestSeason(unittest.TestCase):
    def test_switch(self):
        tz=ZoneInfo("America/Sao_Paulo")
        self.assertEqual(active_year(datetime(2027,1,9,23,59,tzinfo=tz)),2026)
        self.assertEqual(active_year(datetime(2027,1,10,tzinfo=tz)),2027)
        self.assertEqual(active_year(datetime(2028,1,10,tzinfo=tz)),2028)
    def test_table(self):
        d=build(sample(),{},2027)
        self.assertEqual(d["latestComplete"],1)
        t=d["rounds"]["1"]["table"]
        self.assertEqual(len(t),20)
        self.assertEqual(sum(x["gd"] for x in t),0)
        self.assertEqual(sum(x["points"] for x in t),30)
        self.assertEqual(next(x for x in t if x["team"]=="Vasco")["points"],3)
    def test_wrong_season(self):
        with self.assertRaises(ValueError):build(sample(),{},2028)
    def test_conflict_preserves_old(self):
        old=build(sample(),{},2027)
        p=sample();p["matches"][0]["score"]["fullTime"]["home"]=0
        with self.assertRaises(ValueError):build(p,old,2027)
    def test_missing_calendar(self):
        with self.assertRaises(ValueError):build({"matches":[]},{},2027)
if __name__=="__main__":
    unittest.main()
