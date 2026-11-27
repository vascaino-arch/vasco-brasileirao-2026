"""Expand historical series from a public match dataset, without fabricating missing rounds."""
import csv, datetime, io, json, re, unicodedata, urllib.request
from pathlib import Path
path=Path("data.json");data=json.loads(path.read_text());records=data.get("seasonRecords",{})
if not records:raise SystemExit(0)
checked=set(data.get("historyFullSeasons",[]))
if all(len(data.get("historicalMatches",{}).get(y,[]))==rec["total"] for y,rec in records.items()):raise SystemExit(0)
today=datetime.date.today().isoformat()
if data.get("historyImportDate")==today:raise SystemExit(0)
data["historyImportDate"]=today
url="https://raw.githubusercontent.com/adaoduque/Brasileirao_Dataset/master/campeonato-brasileiro-full.csv"
def norm(s):return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(s)).encode("ascii","ignore").decode().lower())
def year(s):
    m=re.search(r"\b(20\d{2})\b",s)
    return int(m.group()) if m else None
def read():
    with urllib.request.urlopen(url,timeout=30) as response: raw=response.read(12_000_001)
    if len(raw)>12_000_000:raise ValueError("Arquivo excede limite")
    return list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
notes=[]
try:
    rows=read()
    for sy,record in records.items():
        y=int(sy)
        if y in checked or len(data.get("historicalMatches",{}).get(sy,[]))==record["total"]:continue
        try:
            matches=[]
            for m in rows:
                if year(m.get("data",""))!=y:continue
                r=int(m.get("rodada") or m["rodata"]);h=m["mandante"].strip();a=m["visitante"].strip()
                f=int(m["mandante_Placar"]);g=int(m["visitante_Placar"])
                matches.append((r,h,a,f,g))
            n,T=record["clubs"],record["total"]
            clubs={n for _,h,a,_,_ in matches for n in (h,a)}
            vasco=next((n for n in clubs if norm(n) in ("vasco","vascodagama")),None)
            if len(matches)!=n*T//2 or len(clubs)!=n or not vasco:raise ValueError("edição incompleta na base")
            if len({(h,a) for _,h,a,_,_ in matches})!=len(matches):raise ValueError("confrontos duplicados")
            table={n:[0,0,0,0,0,0,0] for n in clubs};out={}
            # Points, wins, goal difference, goals for, draws, defeats and goals against.
            for r in range(1,T+1):
                games=[m for m in matches if m[0]==r]
                if len(games)!=n//2 or len({n for _,h,a,_,_ in games for n in (h,a)})!=n:raise ValueError(f"R{r} incompleta")
                for _,h,a,f,g in games:
                    for name,gf,ga in ((h,f,g),(a,g,f)):
                        t=table[name];t[0]+=3 if gf>ga else 1 if gf==ga else 0;t[1]+=int(gf>ga);t[2]+=gf-ga;t[3]+=gf;t[4]+=int(gf==ga);t[5]+=int(gf<ga);t[6]+=ga
                v=table[vasco]
                better=sum(tuple(t[:4])>tuple(v[:4]) for t in table.values())
                tied=sum(t[:4]==v[:4] for t in table.values())>1
                out[str(r)]=[None if tied else better+1,v[0]]
            if table[vasco]!=[record[k] for k in ("points","w","gd","gf","d","l","ga")]:raise ValueError("retrospecto final diverge da campanha publicada")
            # Known final official positions prevail over purely sporting recalculations.
            out[str(T)]=[record["position"],record["points"]]
            old=data.get("historical",{}).get(sy,{})
            # Existing historical points must agree to prevent silent overwrites.
            for r,t in old.items():
                if t[1] is not None and r in out and t[1]!=out[r][1]:raise ValueError("pontos divergentes na R"+r)
            # Retain published positions whenever already available; other positions are recalculated.
            for r,t in old.items():
                if t[0] is not None and r in out:out[r][0]=t[0]
            data.setdefault("historical",{})[sy]=out
            checked.add(y);notes.append(sy+": "+str(T)+" rodadas importadas; retrospecto final conferido")
        except Exception as e:notes.append(sy+": "+str(e))
    data["historyFullSeasons"]=sorted(checked)
    data["historicalSource"]="https://github.com/adaoduque/Brasileirao_Dataset"
except Exception as e:notes.append("Importação pendente: "+str(e))
data["historyImportStatus"]=" | ".join(notes)
path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
print(data["historyImportStatus"])
