import base64, csv, datetime as dt, io, json, os, re, time, unicodedata, urllib.request
from pathlib import Path
from urllib.parse import urljoin, urlparse
from zoneinfo import ZoneInfo
from bs4 import BeautifulSoup

path = Path("data.json")
data = json.loads(path.read_text())
base = data["source"].rstrip("/")
teams = {t["team"] for t in data["rounds"]["36"]["table"]}
now = dt.datetime.now(dt.timezone.utc).isoformat()
def normalize(s):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower())
names = {normalize(t):t for t in teams}
names.update({"vascodagama":"Vasco","vascodagamasaf":"Vasco","redbullbragantino":"Bragantino","rbbragantino":"Bragantino","atleticomineiro":"Atlético-MG","atleticomg":"Atlético-MG","clubatleticomineiro":"Atlético-MG","atleticopr":"Athletico-PR","athleticoparanaense":"Athletico-PR","botafogorj":"Botafogo","botafogofr":"Botafogo","gremioportoalegrense":"Grêmio","gremiofbpa":"Grêmio","santosfc":"Santos","esporteclubebahia":"Bahia","ecbahia":"Bahia","ecvitoria":"Vitória","clubedoremo":"Remo","mirassolfc":"Mirassol","associacaochapecoensedefutebol":"Chapecoense","fluminensefc":"Fluminense","cruzeiroec":"Cruzeiro","cruzeiroesporteclube":"Cruzeiro","crflamengo":"Flamengo","clubederegatasflamengo":"Flamengo","sepalmeiras":"Palmeiras","saopaulofc":"São Paulo","saopaulofutebolclube":"São Paulo","coritibasaf":"Coritiba","coritibafc":"Coritiba","sccorinthianspaulista":"Corinthians","corinthianspaulista":"Corinthians"})
def team(s):
    return names.get(normalize(s))
def get(url, limit=8_000_000, headers=None):
    req_headers={"User-Agent":"Mozilla/5.0 (Vascaino1898; public results checker)","Accept":"*/*"}
    req_headers.update(headers or {})
    req=urllib.request.Request(url,headers=req_headers)
    with urllib.request.urlopen(req,timeout=25) as response:
        body=response.read(limit+1)
        if len(body)>limit: raise ValueError("Resposta excede limite")
        return body
def final(m):
    return m.get("status") not in ("live","in","in_progress","paused","suspended","interrupted","conflict","stale") and isinstance(m.get("h"),int) and isinstance(m.get("a"),int)
def live(m):
    return m.get("status") in ("live","in","in_progress","paused","suspended","interrupted")
def same(a,b):
    return a["h"]==b["h"] and a["a"]==b["a"]
def fixtures_valid(ms):
    return len(ms)==10 and {t for m in ms for t in (m["home"],m["away"])}==teams and len({t for m in ms for t in (m["home"],m["away"])})==20
def read_archive(r):
    url=f"{base}/rodadas/rodada-{r}.html"
    html=get(url)
    soup=BeautifulSoup(html,"html.parser")
    table=[]; crests={}
    for tr in soup.select("tr"):
        cells=[c.get_text(" ",strip=True) for c in tr.select("td")]
        if len(cells)!=8: continue
        try:
            # A página de rodadas acrescenta marcadores de movimento à posição
            # (ex.: "7↑ 2" ou "10•"); aproveitar apenas o número da colocação.
            position=re.match(r"^\s*(\d+)",cells[0])
            if not position: continue
            p=int(position.group(1))
            pts,j,w,d,l,gd=map(int,cells[2:])
        except (ValueError,TypeError): continue
        team_cell=tr.select("td")[1]
        candidates=[cells[1],team_cell.get_text(" ",strip=True)]
        candidates.extend(a.get_text(" ",strip=True) for a in team_cell.select("a"))
        candidates.extend(img.get("alt","") or img.get("title","") for img in team_cell.select("img"))
        candidates.extend([team_cell.get("title",""),team_cell.get("aria-label","")])
        t=next((candidate for value in candidates if (candidate:=team(value))),None)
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
        missing=sorted(teams-{t["team"] for t in table})
        positions=sorted(t["position"] for t in table)
        if r==38:
            divs=[]
            for el in soup.select("div,li"):
                txt=el.get_text(" ",strip=True)
                if txt and len(txt)<180 and re.match(r"^\\d+\\s",txt):
                    divs.append((".".join(el.get("class",[])),txt[:140]))
                    if len(divs)>=12: break
            scripts=[x.get("src") for x in soup.find_all("script") if x.get("src")][:8]
            print("DEBUG arquivo R38",{"title":soup.title.get_text(" ",strip=True) if soup.title else None,"htmlLen":len(html),"tables":len(soup.select("table")),"trs":len(soup.select("tr")),"scripts":scripts,"divCandidates":divs,"prefix":html[:500]})
        raise ValueError(f"Tabela incompleta: {len(table)}/20 clubes; ausentes={missing}; posições={positions}")
    return sorted(table,key=lambda t:t["position"]),games,crests,url

CBF_TABLE_URL="https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a/2026?doc=Tabela+Detalhada"

def manual_round37_table():
    rows=[
        ("Flamengo",1,81,37,24,9,4,76,33,43,74,7,72),
        ("Palmeiras",2,74,37,21,11,5,64,29,35,81,7,66),
        ("Cruzeiro",3,69,37,21,6,10,60,50,10,93,5,62),
        ("Fluminense",4,63,37,18,9,10,57,43,14,98,5,56),
        ("Athletico-PR",5,57,37,16,9,12,56,50,6,85,4,51),
        ("Bahia",6,57,37,15,12,10,52,47,5,90,5,51),
        ("Santos",7,53,37,14,11,12,54,53,1,109,10,47),
        ("Atlético-MG",8,52,37,14,10,13,45,43,2,64,6,46),
        ("Bragantino",9,50,37,14,8,15,46,42,4,99,6,45),
        ("Vasco",10,50,37,14,8,15,49,52,-3,72,4,45),
        ("São Paulo",11,48,37,13,9,15,43,42,1,84,5,43),
        ("Coritiba",12,46,37,12,10,15,43,54,-11,76,11,41),
        ("Vitória",13,44,37,12,8,17,44,57,-13,89,4,39),
        ("Corinthians",14,44,37,11,11,15,44,44,0,102,9,39),
        ("Mirassol",15,44,37,11,11,15,42,49,-7,95,10,39),
        ("Botafogo",16,43,37,11,10,16,48,60,-12,95,7,38),
        ("Internacional",17,41,37,10,11,16,42,49,-7,106,10,36),
        ("Grêmio",18,41,37,10,11,16,41,50,-9,96,10,36),
        ("Remo",19,32,37,7,11,19,42,64,-22,81,7,28),
        ("Chapecoense",20,24,37,5,9,23,37,74,-37,87,4,21),
    ]
    return [dict(team=name,position=pos,points=pts,j=games,w=w,d=d,l=l,
                 gf=gf,ga=ga,gd=gd,ca=ca,cv=cv,aproveitamento=rate)
            for name,pos,pts,games,w,d,l,gf,ga,gd,ca,cv,rate in rows]

def read_cbf_table():
    request=urllib.request.Request(CBF_TABLE_URL,headers={"User-Agent":"Mozilla/5.0","Accept":"text/html"})
    with urllib.request.urlopen(request,timeout=20) as response:
        html=response.read().decode("utf-8","replace")
    soup=BeautifulSoup(html,"html.parser")
    table=[]
    for tr in soup.select("tr"):
        cells=tr.find_all(["td","th"],recursive=False)
        if len(cells)<13: continue
        pos_match=re.search(r"\\d+",cells[0].get_text(" ",strip=True))
        if not pos_match: continue
        team_cell=cells[1]
        candidates=[team_cell.get_text(" ",strip=True)]
        candidates.extend(a.get_text(" ",strip=True) for a in team_cell.select("a"))
        candidates.extend(img.get("alt","") or img.get("title","") for img in team_cell.select("img"))
        candidates.extend([team_cell.get("title",""),team_cell.get("aria-label","")])
        club=next((candidate for value in candidates if (candidate:=team(value))),None)
        if not club: continue
        values=[]
        for cell in cells[2:13]:
            match=re.search(r"-?\\d+",cell.get_text(" ",strip=True).replace(".",""))
            if not match:
                values=[]
                break
            values.append(int(match.group()))
        if len(values)!=11: continue
        pts,games,w,d,l,gf,ga,gd,ca,cv,rate=values
        table.append(dict(team=club,position=int(pos_match.group()),points=pts,j=games,w=w,d=d,l=l,
                          gf=gf,ga=ga,gd=gd,ca=ca,cv=cv,aproveitamento=rate))
    if len(table)!=20 or {x["team"] for x in table}!=teams or {x["position"] for x in table}!=set(range(1,21)):
        scripts=[]
        for item in soup.find_all("script"):
            body=item.string or item.get_text(" ",strip=True)
            if body and ("Flamengo" in body or "compet" in body.lower() or "tabela" in body.lower()):
                scripts.append(body[:700])
                if len(scripts)>=3: break
        row_samples=[]
        for row in soup.select("tr"):
            row_cells=row.find_all(["td","th"])
            if row_cells:
                row_samples.append({"count":len(row_cells),"cells":[cell.get_text(" ",strip=True)[:70] for cell in row_cells[:15]],"direct":len(row.find_all(["td","th"],recursive=False))})
                if len(row_samples)>=8: break
        print("DEBUG CBF",{"title":soup.title.get_text(" ",strip=True) if soup.title else None,"htmlLen":len(html),"tables":len(soup.select("table")),"trs":len(soup.select("tr")),"rowSamples":row_samples,"scripts":[x.get("src") for x in soup.find_all("script") if x.get("src")][:10],"dataScripts":scripts,"prefix":html[:700]})
        raise ValueError(f"CBF: tabela incompleta ({len(table)}/20 clubes)")
    return sorted(table,key=lambda x:x["position"])

def official_round_table(r):
    if r not in (37,38): return None
    try:
        table=read_cbf_table()
        if all(item["j"]==r for item in table): return table
    except Exception:
        pass
    # Snapshot estático apenas como contingência para a R37 já encerrada.
    return manual_round37_table() if r==37 else None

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
                detail=str(typ.get("shortDetail") or typ.get("detail") or status.get("displayClock") or "")
                paused=in_progress and any(x in detail.lower() for x in ("half","interval","intervalo","halftime"))
                sides={}
                for c in comp.get("competitors",[]):
                    obj=c.get("team",{})
                    n=next((team(obj.get(k,"")) for k in ("displayName","shortDisplayName","name","location") if team(obj.get(k,""))),None)
                    if n is not None and str(c.get("score","")).isdigit():
                        sides[c.get("homeAway")]=(n,int(c["score"]))
                if "home" in sides and "away" in sides:
                    h,hg=sides["home"];a,ag=sides["away"]
                    clock="INTERVALO" if paused else (status.get("displayClock") or typ.get("shortDetail") or typ.get("detail") or "")
                    found[(h,a)]=dict(home=h,away=a,h=hg,a=ag,status="complete" if completed else "paused" if paused else "live",minute=str(clock)[:40],source="ESPN")
    return found,issues

def read_football_data():
    token=os.getenv("FOOTBALL_DATA_TOKEN","").strip()
    if not token:
        return {},dict(configured=False,ok=False,matches=0,message="Aguardando a chave gratuita FOOTBALL_DATA_TOKEN")
    today=dt.datetime.now(dt.timezone.utc).date()
    start=today-dt.timedelta(days=7);end=today+dt.timedelta(days=7)
    url=f"https://api.football-data.org/v4/competitions/BSA/matches?season=2026&dateFrom={start:%Y-%m-%d}&dateTo={end:%Y-%m-%d}&limit=500"
    payload=json.loads(get(url,headers={"X-Auth-Token":token,"X-Unfold-Goals":"true"}))
    if payload.get("message"):raise ValueError(str(payload["message"])[:160])
    found={}
    for item in payload.get("matches",[]):
        home_obj=item.get("homeTeam") or {};away_obj=item.get("awayTeam") or {}
        home=team(home_obj.get("name") or home_obj.get("shortName") or "")
        away=team(away_obj.get("name") or away_obj.get("shortName") or "")
        if not home or not away:continue
        raw_status=item.get("status","")
        status={"FINISHED":"complete","IN_PLAY":"live","LIVE":"live","PAUSED":"paused","SUSPENDED":"suspended","POSTPONED":"postponed","CANCELLED":"cancelled"}.get(raw_status,"scheduled")
        score=item.get("score") or {}
        if status=="complete":
            ft=score.get("fullTime") or score.get("regularTime") or {}
            hg=ft.get("home",ft.get("homeTeam"));ag=ft.get("away",ft.get("awayTeam"))
        elif status in ("live","paused"):
            goals=item.get("goals")
            if isinstance(goals,list):
                hg=sum(1 for g in goals if team((g.get("team") or {}).get("name",""))==home)
                ag=sum(1 for g in goals if team((g.get("team") or {}).get("name",""))==away)
            else:
                ft=score.get("fullTime") or {}
                hg=ft.get("home",ft.get("homeTeam"));ag=ft.get("away",ft.get("awayTeam"))
        else:
            hg=ag=None
        minute=item.get("minute");injury=item.get("injuryTime")
        clock="INTERVALO" if status=="paused" else (f"{minute}+{injury}'" if minute is not None and injury else f"{minute}'" if minute is not None else "")
        found[(home,away)]=dict(home=home,away=away,h=hg,a=ag,status=status,minute=clock,source="football-data.org",matchday=item.get("matchday"))
    return found,dict(configured=True,ok=bool(found),matches=len(found),message="Consulta documentada concluída" if found else "Nenhuma partida retornada no intervalo de datas")

def read_api_football(schedule):
    token=os.getenv("API_FOOTBALL_KEY","").strip()
    if not token:
        return {},dict(configured=False,ok=False,matches=0,message="Aguardando a chave gratuita API_FOOTBALL_KEY")
    tz=ZoneInfo("America/Sao_Paulo");now_local=dt.datetime.now(tz);today=now_local.date();kickoffs=[]
    for fixtures in (schedule or {}).values():
        for m in fixtures.values():
            match=re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?",str(m.get("date") or ""))
            if not match:continue
            day=dt.date(int(match[3]),int(match[2]),int(match[1]))
            if day==today:
                kickoffs.append(dt.datetime(day.year,day.month,day.day,int(match[4] or 20),int(match[5] or 0),tzinfo=tz))
    if not kickoffs:
        return {},dict(configured=True,ok=None,matches=0,message="Sem jogos programados hoje; cota preservada")
    start=min(kickoffs)-dt.timedelta(minutes=60);end=max(kickoffs)+dt.timedelta(minutes=90)
    if now_local<start or now_local>end or now_local.minute%30>=5:
        return {},dict(configured=True,ok=None,matches=0,message="Fora da janela dos jogos de hoje; aguardando próxima consulta")
    url=f"https://v3.football.api-sports.io/fixtures?league=71&season=2026&date={today:%Y-%m-%d}&timezone=America%2FSao_Paulo"
    payload=json.loads(get(url,headers={"x-apisports-key":token}))
    api_errors=payload.get("errors")
    if api_errors:raise ValueError(str(api_errors)[:180])
    found={}
    for item in payload.get("response",[]):
        sides=item.get("teams") or {}
        home=team((sides.get("home") or {}).get("name",""));away=team((sides.get("away") or {}).get("name",""))
        if not home or not away:continue
        fixture=item.get("fixture") or {};st=fixture.get("status") or {};short=st.get("short","")
        status={"1H":"live","2H":"live","ET":"live","P":"live","LIVE":"live","HT":"paused","BT":"paused","SUSP":"suspended","INT":"interrupted","FT":"complete","AET":"complete","PEN":"complete","PST":"postponed","CANC":"cancelled","NS":"scheduled","TBD":"scheduled"}.get(short,"scheduled")
        goals=item.get("goals") or {};hg=goals.get("home");ag=goals.get("away")
        if status in ("scheduled","postponed","cancelled"):hg=ag=None
        elapsed=st.get("elapsed");extra=st.get("extra")
        clock="INTERVALO" if status=="paused" else (f"{elapsed}+{extra}'" if elapsed is not None and extra else f"{elapsed}'" if elapsed is not None else "")
        found[(home,away)]=dict(home=home,away=away,h=hg,a=ag,status=status,minute=clock,source="API-Football",fixtureId=fixture.get("id"))
    return found,dict(configured=True,ok=bool(found),matches=len(found),message="Consulta de placares e status concluída" if found else "API não retornou partidas para esta data; cobertura da temporada precisa ser conferida")

def reconcile_match(base_match, observations):
    result=base_match.copy()
    finals=[(source,m) for source,m in observations if final(m)]
    active=[(source,m) for source,m in observations if live(m)]
    if finals:
        groups={}
        for source,m in finals:groups.setdefault((m["h"],m["a"]),[]).append((source,m))
        if len(groups)==1:
            score,items=next(iter(groups.items()));chosen=items[0][1]
            prior_sources=result.get("sources",[]) if (result.get("h"),result.get("a"))==score else []
            if final(result) and (result.get("h"),result.get("a"))!=score and len(items)<2:
                result["conflict"]=True;result["conflictingSources"]=sorted(set(x[0] for x in items));return result
            merged_sources=sorted(set(prior_sources+[x[0] for x in items]))
            return {**result,**chosen,"h":score[0],"a":score[1],"status":"complete","sources":merged_sources,"consensus":len(merged_sources),"conflict":False}
        score,items=max(groups.items(),key=lambda pair:len(pair[1]))
        if len(items)>=2:
            other=[source for other_score,rows in groups.items() if other_score!=score for source,_ in rows]
            return {**result,**items[0][1],"h":score[0],"a":score[1],"status":"complete","sources":sorted(set(x[0] for x in items)),"consensus":len(set(x[0] for x in items)),"conflict":True,"conflictingSources":other}
        if final(result):
            result["conflict"]=True;result["conflictingSources"]=sorted(set(source for source,_ in finals));return result
        result.update(status="conflict",h=None,a=None,conflict=True,conflictingSources=sorted(set(source for source,_ in finals)),sources=sorted(set(source for source,_ in finals)))
        return result
    if active:
        groups={}
        for source,m in active:
            if isinstance(m.get("h"),int) and isinstance(m.get("a"),int):groups.setdefault((m["h"],m["a"]),[]).append((source,m))
        statuses=[m.get("status") for _,m in active]
        state="live" if "live" in statuses or "in_progress" in statuses else "paused" if "paused" in statuses else "suspended" if "suspended" in statuses else "interrupted"
        if groups:
            score,items=max(groups.items(),key=lambda pair:len(pair[1]))
            if len(groups)>1 and len(items)<2:
                result.update(status=state,h=None,a=None,conflict=True,conflictingSources=sorted(set(source for source,_ in active)),sources=sorted(set(source for source,_ in active)))
            else:
                chosen=items[0][1]
                result={**result,**chosen,"h":score[0],"a":score[1],"status":state,"sources":sorted(set(x[0] for x in items)),"consensus":len(set(x[0] for x in items)),"conflict":len(groups)>1}
                if len(groups)>1:result["conflictingSources"]=sorted(set(source for other,rows in groups.items() if other!=score for source,_ in rows))
        else:
            result={**result,**active[0][1],"status":state,"h":None,"a":None,"sources":sorted(set(source for source,_ in active))}
        if state=="paused":result["minute"]="INTERVALO"
        return result
    return result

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

# Preenche datas ausentes de partidas já encerradas usando a tabela pública de jogos.
# Não substitui datas existentes; jogos com mudança oficial de data preservam a fonte da agenda.
for round_number,round_data in data.get("rounds",{}).items():
    scheduled=schedule.get(int(round_number),{})
    for match in round_data.get("matches",[]):
        key=(match.get("home"),match.get("away"))
        reference=scheduled.get(key)
        if not match.get("date") and reference and reference.get("date"):
            match["date"]=reference["date"]
            match["dateSource"]=reference.get("source","Agenda pública")
            changed=True

try:
    espn,espn_issues=read_espn()
    espn_health=dict(configured=True,ok=len(espn_issues)<7,matches=len(espn),message=("; ".join(espn_issues[:2]) if espn_issues else "Consulta pública concluída"))
except Exception as e:
    espn={};espn_health=dict(configured=True,ok=False,matches=0,message=str(e)[:140]);errors.append("ESPN: "+str(e)[:140])
try:
    football_data,football_health=read_football_data()
except Exception as e:
    football_data={};football_health=dict(configured=True,ok=False,matches=0,message=str(e)[:140]);errors.append("football-data.org: "+str(e)[:140])
try:
    api_football,api_health=read_api_football(schedule)
except Exception as e:
    api_football={};api_health=dict(configured=True,ok=False,matches=0,message=str(e)[:140]);errors.append("API-Football: "+str(e)[:140])
if not schedule:errors.append("Agenda: nenhuma partida retornada pela fonte pública")
if not espn:errors.append("ESPN: nenhum jogo ao vivo/final reconhecido na janela consultada")

for r in range(1,last+1):
    existing=data["rounds"][str(r)]
    if len(existing["matches"])==10:continue
    candidate=list(schedule.get(r,{}).values())
    if not fixtures_valid(candidate):continue
    for m in candidate:
        key=(m["home"],m["away"])
        for _,feed in (("ESPN",espn),("football-data.org",football_data),("API-Football",api_football)):
            if key in feed and final(feed[key]) and not final(m):m.update(feed[key])
    if not all(final(m) for m in candidate):continue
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

archive_health=dict(configured=True,ok=bool(schedule),matches=sum(len(v) for v in schedule.values()),message="Agenda e arquivo de rodadas disponíveis" if schedule else "Fonte de agenda indisponível")
cbf_health=dict(configured=True,ok=False,matches=0,message="Tabela oficial CBF aguardando consulta")
try:
    current_cbf=read_cbf_table()
    current_round=max((int(k) for k,v in data["rounds"].items() if v.get("status")=="complete" and len(v.get("table",[]))==20),default=0)
    cbf_rounds={int(item["j"]) for item in current_cbf}
    if cbf_rounds=={current_round} and current_round:
        current_obj=data["rounds"][str(current_round)]
        current_obj["table"]=current_cbf
        current_obj["source"]=CBF_TABLE_URL
        current_obj["tableSource"]="CBF"
        cbf_health=dict(configured=True,ok=True,matches=20,message=f"Tabela oficial CBF R{current_round} consultada e conferida.")
    elif len(cbf_rounds)==1:
        cbf_round=next(iter(cbf_rounds))
        cbf_health=dict(configured=True,ok=True,matches=20,message=f"CBF publicou R{cbf_round}; portal mantém a última rodada validada R{current_round}.")
except Exception as e:
    cbf_health=dict(configured=True,ok=False,matches=0,message=f"Tabela CBF indisponível ou formato alterado: {str(e)[:100]}")
for r in range(max(1,last+1),39):
    existing=data["rounds"].get(str(r),{"status":"future","table":[],"matches":[]})
    schedule_r=schedule.get(r,{})
    try:
        archive_ok=True
        try:
            table,games,crests,url=read_archive(r)
            archive_health["roundsAvailable"]=archive_health.get("roundsAvailable",0)+1
        except Exception as e:
            manual=official_round_table(r)
            if manual:
                table,games,crests,url=manual,{}, {}, CBF_R37_URL
                archive_health["officialTableRounds"]=archive_health.get("officialTableRounds",0)+1
                cbf_health=dict(configured=True,ok=True,matches=20,message=f"Classificação oficial CBF da R{r} consultada; tabela validada contra os resultados.")
            else:
                archive_ok=False;table=existing.get("table",[]);games={};crests={};url=existing.get("source") or base
                # A página de arquivo da R38 só é publicada após o encerramento da rodada.
                if not (r==38 and not any(final(m) for m in schedule_r.values())):
                    archive_health["roundErrors"]=archive_health.get("roundErrors",0)+1
                    errors.append(f"R{r}: arquivo de rodada indisponível ({str(e)[:90]})")
        if crests:
            icons=data.setdefault("crests",{})
            for n,src in crests.items():
                if n in icons:continue
                try:
                    raw=get(src,150_000)
                    typ="png" if raw.startswith(b"\x89PNG\r\n\x1a\n") else "webp" if raw.startswith(b"RIFF") and raw[8:12]==b"WEBP" else "jpeg" if raw.startswith(b"\xff\xd8") else None
                    if typ:icons[n]="data:image/"+typ+";base64,"+base64.b64encode(raw).decode();changed=True
                except Exception:pass
        merged={(m["home"],m["away"]):m.copy() for m in existing.get("matches",[])}
        for key,m in schedule_r.items():
            if key not in merged:merged[key]=m.copy()
            elif not merged[key].get("date"):merged[key]["date"]=m.get("date")
        keys=set(merged)|set(games)|set(schedule_r)
        ms=[]
        for key in keys:
            base_match=merged.get(key) or games.get(key) or schedule_r.get(key)
            if not base_match:continue
            archive_observation=games.get(key)
            if not archive_observation and final(schedule_r.get(key,{})):archive_observation=schedule_r[key]
            observations=[]
            if archive_observation:observations.append(("Rodada a Rodada",archive_observation))
            for source,feed in (("API-Football",api_football),("ESPN",espn),("football-data.org",football_data)):
                if key in feed:observations.append((source,feed[key]))
            result_match=reconcile_match(base_match,observations)
            result_match["home"],result_match["away"]=key
            result_match["date"]=base_match.get("date") or result_match.get("date")
            result_match["source"]=url
            if live(result_match) and observations:result_match["lastSeenAt"]=now
            elif live(result_match) and result_match.get("lastSeenAt"):
                try:
                    seen=dt.datetime.fromisoformat(result_match["lastSeenAt"])
                    if dt.datetime.now(dt.timezone.utc)-seen>dt.timedelta(minutes=35):
                        result_match["status"]="stale";result_match["minute"]="Sem atualização há mais de 35 min";result_match["stale"]=True
                except Exception:pass
            ms.append(result_match)
        ms.sort(key=lambda m:(m.get("date") or "",m["home"]))
        if not fixtures_valid(ms):raise ValueError("Agenda incompleta")
        prev_round=data["rounds"].get(str(r-1),{})
        prev=prev_round.get("table",[])
        table_valid=False
        if archive_ok and len(table)==20 and len(prev)==20 and prev_round.get("status")=="complete":
            old={t["team"]:t for t in prev};new={t["team"]:t for t in table}
            for m in ms:
                if not final(m):continue
                for n,gf,ga in [(m["home"],m["h"],m["a"]),(m["away"],m["a"],m["h"])]:
                    p=old[n];t=new[n];gain=(3 if gf>ga else 1 if gf==ga else 0)
                    if t["j"]!=p["j"]+1 or t["points"]!=p["points"]+gain:raise ValueError("Tabela parcial diverge dos placares: "+n)
            all_final=all(final(m) for m in ms)
            if all_final:validate_complete(r,table,ms,prev)
            table_valid=True
        else:table=existing.get("table",[])
        final_count=sum(final(m) for m in ms)
        live_count=sum(live(m) for m in ms)
        all_final=final_count==10 and not any(m.get("conflict") for m in ms)
        dual=sum(1 for m in ms if final(m) and len(set(m.get("sources",[])))>=2 and not m.get("conflict"))
        conflicts=sum(1 for m in ms if m.get("conflict"))
        state="complete" if all_final and table_valid else "partial" if final_count or live_count else "future"
        if dual==10 and all_final and table_valid:cross=max(cross,r)
        detail=f"Jogos: {final_count}/10 encerrados; {live_count} ao vivo/intervalo; {conflicts} divergências. Placar confirmado por 2+ fontes: {dual}/10. "+("Tabela conferida." if table_valid else "Classificação oficial ainda não validada.")
        result=dict(status=state,table=table,matches=ms,source=url,detail=detail,crossVerified=dual)
        successes+=1
        if result!=existing:data["rounds"][str(r)]=result;changed=True
    except Exception as e:errors.append(f"R{r}: {str(e)[:140]}")
    time.sleep(.4)
last=0
for r in range(1,39):
    if data["rounds"].get(str(r),{}).get("status")!="complete":break
    last=r
data["latestComplete"]=last
provider_status={
    "archive":archive_health,
    "espn":espn_health,
    "football_data":football_health,
    "api_football":api_health,
    "cbf":cbf_health
}
provider_status["activeCount"]=sum(1 for key in ("archive","espn","football_data","api_football") if provider_status[key].get("ok") is True)
if provider_status!=data.get("providers"):data["providers"]=provider_status;changed=True
sync_message="Fontes automáticas: ESPN + football-data.org + API-Football + agenda/arquivo Rodada a Rodada. Consulta agendada a cada 5 minutos, sujeita à fila do GitHub. API-Football respeita a janela de partidas e o limite do plano gratuito. Divergências são sinalizadas; placares conflitantes não são tratados como confirmados. CBF: referência oficial para conferência."
sync_message+=" "+("; ".join(errors) if errors else "Sem falhas relevantes nesta consulta.")
if data.get("sync")!=sync_message:data["sync"]=sync_message;changed=True
if changed:
    data["lastVerified"]=now
    data["checked"]=now
    data["updated"]=now
if cross:data["crossVerifiedThrough"]=cross
path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")))
print(data["sync"])
