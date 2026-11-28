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
    return m.get("status") not in ("live","in","in_progress") and isinstance(m.get("h"),int) and isinstance(m.get("a"),int)
def live(m):
    return m.get("status") in ("live","in","in_progress")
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
        rows.setdefault(r,{})[(h,a)]=dict(home=h,away=a,h=int(s[1]) if s else None,a=int(s[2]) if s else None,status="complete" if s else "scheduled",date=c[1]+" "+c[2],source=url)
    if not rows: raise ValueError("Calendário não reconhecido")
    return rows

def read_espn():
    # Consulta datas individuais: a faixa longa anterior retornava HTTP 400.
    today=dt.datetime.now(dt.timezone.utc).date()
    found={};issues=[]
    for offset in range(-1,6):
        day=today+dt.timedelta(days=offset)
        url=f"https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?dates={day:%Y%m%d}"
        try:
            feed=json.loads(get(url))
        except Exception as e:
            issues.append(f"{day:%Y%m%d} {str(e)[:90]}")
            continue
        for event in feed.get("events",[]):
            for comp in event.get("competitions",[]):
                status=comp.get("status") or event.get("status") or {}
                typ=status.get("type",{})
                state=typ.get("state")
                completed=typ.get("completed") is True or state=="post"
                in_progress=state=="in" and not completed
                if not completed and not in_progress:continue
                sides={}
                for c in comp.get("competitors",[]):
                    obj=c.get("team",{})
                    n=next((team(obj.get(k,"")) for k in ("displayName","shortDisplayName","name","location") if team(obj.get(k,""))),None)
                    if n is not None and str(c.get("score","")).isdigit():
                        sides[c.get("homeAway")]=(n,int(c["score"]))
                if "home" in sides and "away" in sides:
                    h,hg=sides["home"];a,ag=sides["away"]
                    clock=status.get("displayClock") or typ.get("shortDetail") or typ.get("detail") or ""
                    found[(h,a)]=dict(home=h,away=a,h=hg,a=ag,status="complete" if completed else "live",minute=str(clock)[:40],source="ESPN")
    return found,issues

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
try:
    espn,espn_issues=read_espn() if last<38 else ({},[])
    errors.extend("ESPN: "+x for x in espn_issues[:3])
except Exception as e:espn={};errors.append("ESPN: "+str(e)[:140])
if last<38 and not espn:errors.append("ESPN: nenhum placar ao vivo ou final reconhecido nesta janela")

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

for r in range(max(1,last+1),39):
    existing=data["rounds"].get(str(r),{"status":"future","table":[],"matches":[]})
    try:
        archive_ok=True
        try:
            table,games,crests,url=read_archive(r)
        except Exception as e:
            archive_ok=False
            table=existing.get("table",[])
            games={}
            crests={}
            url=existing.get("source") or base
            errors.append(f"R{r}: tabela histórica indisponível; mantendo jogos e classificação já conhecidos ({str(e)[:90]})")
        if crests:
            icons=data.setdefault("crests",{})
            for n,src in crests.items():
                if n in icons:continue
                try:
                    raw=get(src,150_000)
                    typ="png" if raw.startswith(b"\x89PNG\r\n\x1a\n") else "webp" if raw.startswith(b"RIFF") and raw[8:12]==b"WEBP" else "jpeg" if raw.startswith(b"\xff\xd8") else None
                    if typ:icons[n]="data:image/"+typ+";base64,"+base64.b64encode(raw).decode();changed=True
                except Exception:pass
        schedule_r=schedule.get(r,{})
        merged={(m["home"],m["away"]):m.copy() for m in existing.get("matches",[])}
        for key,m in schedule_r.items():
            current=merged.get(key)
            if current and final(current) and final(m) and not same(current,m):
                raise ValueError("Agenda diverge de placar já confirmado: "+" x ".join(key))
            if current is None or not final(current):
                merged[key]={**m,"date":m.get("date") or (current or {}).get("date")}
        for key,m in games.items():
            current=merged.get(key,{})
            if final(current) and final(m) and not same(current,m):
                raise ValueError("Fonte diverge de placar salvo")
            for alt in (schedule_r.get(key),espn.get(key)):
                if alt and final(alt) and not same(m,alt):
                    raise ValueError("Fontes divergem: "+" x ".join(key))
            merged[key]={**current,**m,"status":"complete","date":current.get("date") or m.get("date")}
        for key,m in espn.items():
            if key not in merged:continue
            current=merged[key]
            if final(current) and final(m):
                if not same(current,m):raise ValueError("ESPN diverge de placar já confirmado: "+" x ".join(key))
                continue
            if final(m) and not final(current):
                merged[key]={**current,**m,"status":"complete","date":current.get("date") or m.get("date")}
            elif live(m) and not final(current):
                merged[key]={**current,**m,"status":"live","date":current.get("date") or m.get("date")}
        ms=list(merged.values())
        if not fixtures_valid(ms):raise ValueError("Agenda incompleta")
        prev_round=data["rounds"].get(str(r-1),{})
        prev=prev_round.get("table",[])
        table_valid=False
        if archive_ok and len(table)==20 and len(prev)==20 and prev_round.get("status")=="complete":
            old={t["team"]:t for t in prev}
            new={t["team"]:t for t in table}
            for m in ms:
                for n,gf,ga in [(m["home"],m["h"],m["a"]),(m["away"],m["a"],m["h"])]:
                    p=old[n];t=new[n];played=final(m);gain=(3 if gf>ga else 1 if gf==ga else 0) if played else 0
                    if t["j"]!=p["j"]+int(played) or t["points"]!=p["points"]+gain:
                        raise ValueError("Tabela parcial diverge dos placares: "+n)
            all_final=all(final(m) for m in ms)
            if all_final:validate_complete(r,table,ms,prev)
            table_valid=True
        else:
            table=existing.get("table",[])
        final_count=sum(final(m) for m in ms)
        live_count=sum(live(m) for m in ms)
        all_final=final_count==10
        dual=sum(1 for m in ms if final(m) and (m["home"],m["away"]) in espn and final(espn[(m["home"],m["away"])]) and same(m,espn[(m["home"],m["away"])]))
        state="complete" if all_final and table_valid else "partial" if final_count or live_count else "future"
        if dual==10 and all_final and table_valid:cross=max(cross,r)
        detail=f"Jogos: {final_count}/10 encerrados; {live_count} ao vivo. ESPN: {dual}/10 placares finais comparados. "+("Tabela conferida." if table_valid else "Classificação oficial ainda não validada.")
        result=dict(status=state,table=table,matches=ms,source=url,detail=detail,crossVerified=dual)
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
if changed:
    data["lastVerified"]=now
    data["checked"]=now
    data["updated"]=now
if cross:data["crossVerifiedThrough"]=cross
data["sync"]="Agenda pública + ESPN Scoreboard (consultas por data); execução agendada a cada 10 minutos. Placar ao vivo permanece parcial até o encerramento e a conferência da tabela. Resultados divergentes não substituem o histórico. CBF: conferência manual. "+("; ".join(errors) if errors else "Sem divergências nesta consulta.")
path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
print(data["sync"])
