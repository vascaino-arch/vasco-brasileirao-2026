import base64, csv, datetime as dt, io, json, re, time, unicodedata, urllib.request
from pathlib import Path
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup

path = Path("data.json")
data = json.loads(path.read_text())
base = data["source"].rstrip("/")
teams = {t["team"] for t in data["rounds"]["36"]["table"]}
now = dt.datetime.now(dt.timezone.utc).isoformat()
def normalize(s):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower())
names = {normalize(t):t for t in teams}
names.update({"vascodagama":"Vasco","redbullbragantino":"Bragantino","rbbragantino":"Bragantino","atleticomineiro":"Atlético-MG","clubatleticomineiro":"Atlético-MG","atleticopr":"Athletico-PR","athleticoparanaense":"Athletico-PR","atleticoparanaense":"Athletico-PR","botafogorj":"Botafogo","gremioportoalegrense":"Grêmio","santosfc":"Santos","esporteclubebahia":"Bahia","ecvitoria":"Vitória","clubedoremo":"Remo","mirassolfc":"Mirassol","associacaochapecoensedefutebol":"Chapecoense"})
def team(s):
    return names.get(normalize(s))
def get(url, limit=8_000_000):
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (Vascaino1898; public results checker)","Accept":"*/*"})
    with urllib.request.urlopen(req,timeout=25) as response:
        body=response.read(limit+1)
        if len(body)>limit: raise ValueError("Resposta excede limite")
        return body
def final(m):
    return isinstance(m.get("h"),int) and isinstance(m.get("a"),int)
def same(a,b):
    return a["h"]==b["h"] and a["a"]==b["a"]
def fixtures_valid(ms):
    return len(ms)==10 and {t for m in ms for t in (m["home"],m["away"])}==teams and len({t for m in ms for t in (m["home"],m["away"])})==20
def read_archive(r):
    url=f"{base}/rodadas/rodada-{r}.html"
    soup=BeautifulSoup(get(url),"html.parser")
    table=[]; crests={}
    for tr in soup.select("tr"):
        cells=[c.get_text(" ",strip=True) for c in tr.select("td")]
        if len(cells)!=8: continue
        try: p,pts,j,w,d,l,gd=map(int,[cells[0],*cells[2:]])
        except ValueError: continue
        t=team(cells[1])
        if not t: continue
        table.append(dict(team=t,position=p,points=pts,j=j,w=w,d=d,l=l,gd=gd))
        image=tr.find("img")
        if image:
            src=urljoin(url,image.get("src") or image.get("data-src") or "")
            if urlparse(src).scheme=="https" and urlparse(src).hostname=="images.fotmob.com": crests[t]=src
    games={}
    for li in soup.select("li"):
        links=[team(a.get_text(" ",strip=True)) for a in li.select("a")]
        links=[x for x in links if x]
        label=li.get_text(" ",strip=True)
        score=re.search(r"(\d+)\s*[x×]\s*(\d+)",label)
        if len(links)==2 and score and "encerrad" in normalize(label):
            h,a=map(int,score.groups())
            games[tuple(links)]=dict(home=links[0],away=links[1],h=h,a=a,date=None,source=url)
    if len(table)!=20 or {t["team"] for t in table}!=teams or {t["position"] for t in table}!=set(range(1,21)):
        raise ValueError("Tabela incompleta ou formato alterado")
    return sorted(table,key=lambda t:t["position"]),games,crests,url

def read_schedule():
    url="https://brasileiraoemrodadas.com.br/docs/serie_a_2026/"
    soup=BeautifulSoup(get(url),"html.parser")
    rows={}
    for tr in soup.select("tr"):
        c=[td.get_text(" ",strip=True) for td in tr.select("td")]
        if len(c)<6: continue
        rm=re.search(r"(\d+)",c[0]); h=team(c[3]);a=team(c[5])
        if not rm or not h or not a: continue
        r=int(rm.group(1))
        if not 1<=r<=38:continue
        s=re.fullmatch(r"(\d+)\s*[x×]\s*(\d+)",c[4])
        rows.setdefault(r,{})[(h,a)]=dict(home=h,away=a,h=int(s[1]) if s else None,a=int(s[2]) if s else None,date=c[1]+" "+c[2],source=url)
    if not rows: raise ValueError("Calendário não reconhecido")
    return rows

def read_espn():
    url="https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?dates=20261124-20261203&limit=100"
    feed=json.loads(get(url))
    found={}
    for event in feed.get("events",[]):
        for comp in event.get("competitions",[]):
            status=comp.get("status",{}).get("type",{})
            if status.get("completed") is not True or status.get("state")!="post":continue
            sides={}
            for c in comp.get("competitors",[]):
                obj=c.get("team",{})
                n=next((team(obj.get(k,"")) for k in ("displayName","shortDisplayName","name","location") if team(obj.get(k,""))),None)
                if n is not None and str(c.get("score","")).isdigit():sides[c.get("homeAway")]=(n,int(c["score"]))
            if "home" in sides and "away" in sides:
                h,hg=sides["home"]; a,ag=sides["away"]
                found[(h,a)]=dict(home=h,away=a,h=hg,a=ag)
    return found
def validate_complete(r,table,ms,prev):
    if not fixtures_valid(ms) or not all(final(m) for m in ms):raise ValueError("10 placares finais exigidos")
    if any(t["j"]!=r or t["w"]+t["d"]+t["l"]!=r or t["points"]!=3*t["w"]+t["d"] for t in table):raise ValueError("Contagem de jogos divergente")
    if sum(t["gd"] for t in table)!=0 or sum(t["w"] for t in table)!=sum(t["l"] for t in table):raise ValueError("Classificação inconsistente")
    if prev:
        p={t["team"]:t for t in prev}
        for m in ms:
            for n,gf,ga in [(m["home"],m["h"],m["a"]),(m["away"],m["a"],m["h"])]:
                t=next(t for t in table if t["team"]==n);q=p[n]
                if t["points"]-q["points"]!=(3 if gf>ga else 1 if gf==ga else 0):raise ValueError("Placar diverge dos pontos: "+n)
                if q.get("gd") is not None and t["gd"]-q["gd"]!=gf-ga:raise ValueError("Placar diverge do saldo: "+n)

errors=[]; changed=False; successes=0; cross=data.get("crossVerifiedThrough",0); last=data["latestComplete"]
try:schedule=read_schedule()
except Exception as e:schedule={};errors.append("Agenda: "+str(e)[:140])
try:espn=read_espn() if last<38 else {}
except Exception as e:espn={};errors.append("ESPN: "+str(e)[:140])
if last<38 and not espn:errors.append("ESPN: sem placares finais reconhecidos; validação independente pendente")

# Preenche lacunas de jogos antigos apenas se a rodada, pontos e placares existentes concordarem.
for r in range(1,last+1):
    existing=data["rounds"][str(r)]
    if len(existing["matches"])==10:continue
    candidate=list(schedule.get(r,{}).values())
    if not fixtures_valid(candidate) or not all(final(m) for m in candidate):continue
    try:
        prev={t["team"]:t for t in data["rounds"].get(str(r-1),{}).get("table",[])}
        cur={t["team"]:t for t in existing["table"]}
        for m in candidate:
            for n,gf,ga in [(m["home"],m["h"],m["a"]),(m["away"],m["a"],m["h"])]:
                p=prev.get(n,{"points":0})["points"]
                if cur[n]["points"]-p!=(3 if gf>ga else 1 if gf==ga else 0):raise ValueError("pontos")
        refs={(m["home"],m["away"]):m for m in candidate}
        if any(final(m) and ((m["home"],m["away"]) not in refs or not same(m,refs[(m["home"],m["away"])])) for m in existing["matches"]):raise ValueError("placar preservado")
        existing["matches"]=candidate;changed=True;successes+=1
    except Exception as e:errors.append(f"R{r}: histórico divergente ({e})")

for r in range(max(1,last),39):
    existing=data["rounds"].get(str(r),{"status":"future","table":[],"matches":[]})
    try:
        table,games,crests,url=read_archive(r)
        if crests:
            icons=data.setdefault("crests",{})
            for n,src in crests.items():
                if n in icons:continue
                try:
                    raw=get(src,150_000)
                    typ="png" if raw.startswith(b"\x89PNG\r\n\x1a\n") else "webp" if raw.startswith(b"RIFF") and raw[8:12]==b"WEBP" else "jpeg" if raw.startswith(b"\xff\xd8") else None
                    if typ:icons[n]="data:image/"+typ+";base64,"+base64.b64encode(raw).decode();changed=True
                except Exception:pass
        if r<=last:continue
        if data["rounds"].get(str(r-1),{}).get("status")!="complete":continue
        schedule_r=schedule.get(r,{})
        merged={(m["home"],m["away"]):m.copy() for m in existing["matches"]}
        for key,m in schedule_r.items():
            if key not in merged or not final(merged[key]):merged[key]={**m,"h":None,"a":None}
        for key,m in games.items():
            if key in merged and final(merged[key]) and not same(merged[key],m):raise ValueError("Fonte diverge de placar salvo")
            for alt in (schedule_r.get(key),espn.get(key)):
                if alt and final(alt) and not same(m,alt):raise ValueError("Fontes divergem: "+" x ".join(key))
            merged[key]={**merged.get(key,{}),**m,"date":merged.get(key,{}).get("date")}
        ms=list(merged.values())
        prev=data["rounds"][str(r-1)]["table"]
        # Compara pontos, vitórias, jogos e saldo da classificação parcial aos resultados confirmados.
        if not fixtures_valid(ms):raise ValueError("Agenda incompleta")
        old={t["team"]:t for t in prev}
        new={t["team"]:t for t in table}
        for m in ms:
            for n,gf,ga in [(m["home"],m["h"],m["a"]),(m["away"],m["a"],m["h"])]:
                p=old[n];t=new[n];played=final(m);gain=(3 if gf>ga else 1 if gf==ga else 0) if played else 0
                if t["j"]!=p["j"]+int(played) or t["points"]!=p["points"]+gain:raise ValueError("Tabela parcial diverge dos placares: "+n)
        all_final=all(final(m) for m in ms)
        dual=sum(1 for m in ms if final(m) and (m["home"],m["away"]) in espn and same(m,espn[(m["home"],m["away"])]))
        if all_final:validate_complete(r,table,ms,prev)
        state="complete" if all_final else "partial" if any(final(m) for m in ms) else "future"
        if state=="future":continue
        result=dict(status=state,table=table,matches=ms,source=url,detail=f"Arquivo: {sum(final(m) for m in ms)}/10 jogos finais. ESPN: {dual}/10 placares comparados. CBF: conferência manual.",crossVerified=dual)
        if dual==10 and all_final:cross=max(cross,r)
        successes+=1
        if result!=existing:data["rounds"][str(r)]=result;changed=True
    except Exception as e:errors.append(f"R{r}: {str(e)[:140]}")
    time.sleep(.5)
last=0
for r in range(1,39):
    if data["rounds"].get(str(r),{}).get("status")!="complete":break
    last=r
data["latestComplete"]=last
data["checked"]=now
if successes:data["lastVerified"]=now
if cross:data["crossVerifiedThrough"]=cross
if changed:data["updated"]=now
data["sync"]="Arquivo Rodada a Rodada + agenda ge; ESPN como segunda fonte independente quando disponível. Resultados divergentes não substituem o histórico. CBF: conferência manual. "+("; ".join(errors) if errors else "Sem divergências nesta consulta.")
path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
print(data["sync"])
