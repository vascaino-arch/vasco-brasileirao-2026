"""Import older championships from an open match dataset. Keep only fully checked seasons."""
import csv, datetime, io, json, re, unicodedata, urllib.request
from pathlib import Path
path=Path("data.json");data=json.loads(path.read_text())
years={2023:(45,15),2024:(50,10),2025:(45,14)}
if all(y in data.get("historyFullSeasons",[]) for y in years):raise SystemExit(0)
url="https://raw.githubusercontent.com/adaoduque/Brasileirao_Dataset/master/campeonato-brasileiro-full.csv"
def norm(s):return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower())
def year(s):
    m=re.search(r"\b(20\d{2})\b",s)
    return int(m.group()) if m else None
try:
    with urllib.request.urlopen(url,timeout=25) as res: raw=res.read(12_000_001)
    if len(raw)>12_000_000:raise ValueError("Arquivo excede limite")
    rows=list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    for y,(expected_points,expected_pos) in years.items():
        if y in data.get("historyFullSeasons",[]):continue
        matches=[]
        for m in rows:
            if year(m.get("data",""))!=y:continue
            r=int(m["rodada"]);h=m["mandante"].strip();a=m["visitante"].strip()
            f=int(m["mandante_Placar"]);g=int(m["visitante_Placar"])
            matches.append((r,h,a,f,g))
        clubs={n for _,h,a,_,_ in matches for n in (h,a)}
        vasco=next((n for n in clubs if norm(n) in ("vasco","vascodagama")),None)
        if len(matches)!=380 or len(clubs)!=20 or not vasco:
            print(y,"temporada incompleta no dataset");continue
        table={n:[0,0,0,0] for n in clubs};out={}
        for r in range(1,39):
            games=[m for m in matches if m[0]==r]
            if len(games)!=10 or len({n for _,h,a,_,_ in games for n in (h,a)})!=20:raise ValueError(f"{y} R{r} incompleta")
            for _,h,a,f,g in games:
                for n,gf,ga in ((h,f,g),(a,g,f)):
                    t=table[n];t[0]+=3 if gf>ga else 1 if gf==ga else 0;t[1]+=int(gf>ga);t[2]+=gf-ga;t[3]+=gf
            ordered=sorted(clubs,key=lambda n:tuple(-v for v in table[n]))
            v=table[vasco];i=ordered.index(vasco)
            # no invented tie-break when fully tied
            tied=sum(table[n]==v for n in clubs)>1
            out[str(r)]=[None if tied else i+1,v[0]]
        if out["38"]!=[expected_pos,expected_points]:
            print(y,"diverge do fechamento publicado pelo ge");continue
        data.setdefault("historical",{})[str(y)]=out
        data["historicalSource"]="https://github.com/adaoduque/Brasileirao_Dataset"
        data.setdefault("historyFullSeasons",[]).append(y)
        print(y,"38 rodadas completas; fechamento conferido")
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
except Exception as e:print("Importação histórica pendente; preservados os marcos existentes:",e)
