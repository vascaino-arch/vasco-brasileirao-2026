import unittest
from build_archive import build_season, canonical, current_season_matches, repair_adjacent_postponement

class ArchiveTests(unittest.TestCase):
    def test_team_aliases(self):
        self.assertEqual(canonical("Vasco da Gama"),"Vasco")
        self.assertEqual(canonical("Atletico-MG"),"Atlético-MG")
    def test_build_historical_rounds(self):
        rows=[
          {"data":"01/01/2003","rodada":"1","mandante":"Vasco da Gama","visitante":"A","mandante_Placar":"2","visitante_Placar":"0"},
          {"data":"01/01/2003","rodada":"1","mandante":"B","visitante":"C","mandante_Placar":"1","visitante_Placar":"0"},
          {"data":"08/01/2003","rodada":"2","mandante":"A","visitante":"B","mandante_Placar":"1","visitante_Placar":"1"},
          {"data":"08/01/2003","rodada":"2","mandante":"C","visitante":"Vasco da Gama","mandante_Placar":"0","visitante_Placar":"0"},
          {"data":"15/01/2003","rodada":"3","mandante":"Vasco da Gama","visitante":"B","mandante_Placar":"0","visitante_Placar":"1"},
          {"data":"15/01/2003","rodada":"3","mandante":"C","visitante":"A","mandante_Placar":"0","visitante_Placar":"3"}
        ]
        record={"clubs":4,"total":3,"points":4,"w":1,"d":1,"l":1,"gf":2,"ga":1,"gd":1,"position":2}
        season=build_season(2003,record,rows)
        self.assertEqual(season["latestComplete"],3)
        self.assertEqual(len(season["rounds"]["1"]["table"]),4)
        self.assertEqual(season["rounds"]["3"]["status"],"complete")
        self.assertEqual(next(x for x in season["rounds"]["3"]["table"] if x["team"]=="Vasco")["points"],4)

    def test_infers_unique_postponed_fixture(self):
        payload={
          "1ª Rodada":[{"clubs":{"home":"A","away":"B"},"goals":{"home":"1","away":"0"}}],
          "2ª Rodada":[
            {"clubs":{"home":"A","away":"C"},"goals":{"home":"1","away":"0"}},
            {"clubs":{"home":"B","away":"D"},"goals":{"home":"0","away":"1"}},
            {"clubs":{"home":"C","away":"D"},"goals":{"home":"0","away":"0"}}
          ]
        }
        moves=repair_adjacent_postponement(payload,4)
        self.assertEqual(len(moves),1)
        self.assertEqual(len(payload["1ª Rodada"]),2)
        self.assertEqual(len(payload["2ª Rodada"]),2)
        self.assertEqual(payload["1ª Rodada"][-1]["_rescheduled_from_round"],2)

    def test_current_archive_only_finished(self):
        d={"season":2026,"rounds":{"1":{"matches":[{"home":"Vasco","away":"A","h":1,"a":0,"status":"complete"},{"home":"B","away":"C","h":None,"a":None,"status":"scheduled"}]}}}
        matches=current_season_matches(d)
        self.assertEqual(len(matches),1)
        self.assertEqual(matches[0]["home"],"Vasco")

    def test_current_archive_uses_round_status_when_match_status_missing(self):
        d={"season":2026,"rounds":{"1":{"status":"complete","matches":[
            {"home":"Vasco","away":"A","h":1,"a":0,"date":"29/01/2026"},
            {"home":"B","away":"C","h":2,"a":1,"date":"29/01/2026"}
        ]},"2":{"status":"partial","matches":[
            {"home":"A","away":"Vasco","h":None,"a":None,"date":"05/02/2026"}
        ]}}}
        matches=current_season_matches(d)
        self.assertEqual(len(matches),2)
        self.assertTrue(all(m["status"]=="complete" for m in matches))
        self.assertEqual(matches[0]["date"],"29/01/2026")
if __name__=="__main__":unittest.main()
