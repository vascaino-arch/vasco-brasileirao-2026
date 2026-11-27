import json, re, unicodedata, urllib.request, datetime, time
from pathlib import Path
from bs4 import BeautifulSoup

path = Path("data.json")
data = json.loads(path.read_text())
base = data["source"].rstrip("/")
teams = {t["team"] for t in data["rounds"]["36"]["table"]}
def normalize(s):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower())
names = {normalize(t):t for t in teams}
def team(s):
    return names.get(normalize(s))
def load(r):
    url = f"{base}/rodadas/rodada-{r}.html"
    req = urllib.request.Request(url,headers={"User-Agent":"Vasco2026 dashboard (public results archive)"})
    with urllib.request.urlopen(req,timeout=25) as response:
        soup = BeautifulSoup(response.read(),"html.parser")
    table = []
    for tr in soup.select("tr"):
        cells = [c.get_text(" ",strip=True) for c in tr.select("td")]
        if len(cells)!=8: continue
        try:
            p, pts, j, w, d, l, gd = map(int,[cells[0],*cells[2:]])
        except ValueError: continue
        t=team(cells[1])
        if t: table.append(dict(team=t,position=p,points=pts,j=j,w=w,d=d,l=l,gd=gd))
    games = {}
    for li in soup.select("li"):
        links=[team(a.get_text(" ",strip=True)) for a in li.select("a")]
        links=[x for x in links if x]
        score=re.search(r"(\d+)\s*[x×]\s*(\d+)",li.get_text(" ",strip=True))
        if len(links)==2 and score:
            h,a=map(int,score.groups())
            games[tuple(links)]=dict(home=links[0],away=links[1],h=h,a=a,date=None)
    matches=list(games.values())
    if len(table)!=20 or {t["team"] for t in table}!=teams or {t["position"] for t in table}!=set(range(1,21)):
        raise ValueError("Tabela incompleta ou formato alterado")
    if len(matches)!=10 or {t for m in matches for t in [m["home"],m["away"]]}!=teams:
        raise ValueError("Dez placares finais ainda não localizados")
    if any(t["j"]!=r or t["w"]+t["d"]+t["l"]!=r or t["points"]!=3*t["w"]+t["d"] for t in table):
        raise ValueError("Rodada parcial ou contagem divergente")
    if sum(t["gd"] for t in table)!=0 or sum(t["w"] for t in table)!=sum(t["l"] for t in table):
        raise ValueError("Classificação inconsistente")
    old=data["rounds"].get(str(r-1),{}).get("table",[])
    if old:
        prev={t["team"]:t for t in old}
        for m in matches:
            for n, gf, ga in [(m["home"],m["h"],m["a"]),(m["away"],m["a"],m["h"])]:
                t=next(t for t in table if t["team"]==n)
                p=prev[n]
                if t["points"]-p["points"]!=(3 if gf>ga else 1 if gf==ga else 0):
                    raise ValueError("Placar diverge da evolução dos pontos")
    return dict(status="complete",table=sorted(table,key=lambda x:x["position"]),matches=matches,source=url,detail="Arquivo independente; dez resultados e classificação consistentes. Conferência oficial CBF não automatizada.")
errors=[]
changed=False
for r in range(1,39):
    existing=data["rounds"].get(str(r),{})
    if existing.get("status")=="complete" and len(existing.get("matches",[]))==10: continue
    try:
        new=load(r)
        if existing.get("status")=="complete":
            old={t["team"]:(t["position"],t["points"]) for t in existing["table"]}
            if old!={t["team"]:(t["position"],t["points"]) for t in new["table"]}: raise ValueError("Divergência com histórico preservado")
        data["rounds"][str(r)]=new
        changed=True
    except Exception as e:
        errors.append(f"R{r}: {str(e)[:160]}")
    time.sleep(0.5)
last=0
for r in range(1,39):
    if data["rounds"].get(str(r),{}).get("status")!="complete": break
    last=r
data["latestComplete"]=last
now=datetime.datetime.now(datetime.timezone.utc).isoformat()
data["checked"]=now
if changed: data["updated"]=now
data["sync"]="Consulta ao arquivo independente; validação de dez placares e consistência interna. Confirmação oficial CBF não automatizada. "+("; ".join(errors) if errors else "Sem pendências de importação.")
path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
print(data["sync"])
