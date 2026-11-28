"""Sincroniza previsões, desfalques e técnicos do próximo jogo do Vasco.
Respeita a frequência recomendada por endpoint e nunca publica chaves.
"""
import datetime as dt, json, os, re, unicodedata, urllib.parse, urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

TZ=ZoneInfo("America/Sao_Paulo")
DATA=Path("data.json")
OUT=Path("match-context.json")
BASE="https://v3.football.api-sports.io"
LEAGUE=71
HEADERS={"User-Agent":"Vascaino1898/2.0","Accept":"application/json"}
ALIASES={
 "vascodagama":"vasco","crvascodagama":"vasco","vascodagamasaf":"vasco",
 "atleticomineiro":"atleticomg","clubeatleticomineiro":"atleticomg",
 "athleticoparanaense":"athleticopr","atleticopr":"athleticopr",
 "redbullbragantino":"bragantino","rbbragantino":"bragantino",
 "botafogorj":"botafogo","botafogofr":"botafogo",
 "gremiofbpa":"gremio","gremioportoalegrense":"gremio",
 "saopaulofc":"saopaulo","saopaulofutebolclube":"saopaulo",
 "crflamengo":"flamengo","clubederegatasflamengo":"flamengo",
 "sccorinthianspaulista":"corinthians","corinthianspaulista":"corinthians",
 "ecbahia":"bahia","esporteclubebahia":"bahia","ecvitoria":"vitoria",
 "santosfc":"santos","cruzeiroec":"cruzeiro","fluminensefc":"fluminense",
 "coritibafc":"coritiba","coritibasaf":"coritiba","clubedoremo":"remo",
 "mirassolfc":"mirassol","scinternacional":"internacional"
}
def norm(s):
    raw=unicodedata.normalize("NFKD",str(s or "")).encode("ascii","ignore").decode().lower()
    key=re.sub(r"[^a-z0-9]","",raw)
    return ALIASES.get(key,key)
def get(url,token):
    req=urllib.request.Request(url,headers={**HEADERS,"x-apisports-key":token})
    with urllib.request.urlopen(req,timeout=22) as res:
        payload=json.loads(res.read(3_000_000))
        remaining=res.headers.get("x-ratelimit-requests-remaining")
    if payload.get("errors") and any(payload["errors"].values()):
        raise ValueError("API-Football: "+str(payload["errors"])[:180])
    return payload,remaining
def date_key(m):
    raw=str(m.get("kickoff") or m.get("utcDate") or m.get("date") or "")
    x=re.match(r"^(\d{4})-(\d{2})-(\d{2})",raw)
    if x:return "-".join(x.groups())
    x=re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})",raw)
    return f"{x.group(3)}-{x.group(2).zfill(2)}-{x.group(1).zfill(2)}" if x else ""
def date_time(m):
    key=date_key(m)
    if not key:return None
    raw=str(m.get("kickoff") or m.get("utcDate") or m.get("date") or "")
    hm=re.search(r"(\d{1,2}):(\d{2})",raw)
    try:
        if "T" in raw:return dt.datetime.fromisoformat(raw.replace("Z","+00:00")).astimezone(TZ)
        return dt.datetime.fromisoformat(key+"T"+(f"{int(hm.group(1)):02d}:{hm.group(2)}" if hm else "12:00")+":00").replace(tzinfo=TZ)
    except ValueError:return None
def find_next(data,now):
    vasco=[]
    for r,rd in data.get("rounds",{}).items():
        for m in rd.get("matches",[]):
            if norm(m.get("home"))!="vasco" and norm(m.get("away"))!="vasco":continue
            when=date_time(m)
            if when and when>=now-dt.timedelta(hours=2) and m.get("status") not in ("complete","cancelled"):
                vasco.append((when,int(r),m))
    vasco.sort(key=lambda x:x[0])
    return vasco[0] if vasco else None
def same(a,b):
    return norm(a)==norm(b)
def coach_data(payload,team_id,team_name,data,fixture_date,now):
    rows=payload.get("response") or []
    coach=next((x for x in rows if (x.get("team") or {}).get("id")==team_id),None) or (rows[0] if rows else None)
    if not coach:return None
    career=coach.get("career") or []
    stints=[x for x in career if (x.get("team") or {}).get("id")==team_id]
    stint=next((x for x in stints if not x.get("end")),None)
    if not stint and stints:stint=sorted(stints,key=lambda x:str(x.get("start") or ""))[-1]
    start=stint.get("start") if stint else None
    try:
        start_dt=dt.date.fromisoformat(start[:10]);days=max(0,(now.date()-start_dt).days)
    except (TypeError,ValueError):
        start_dt=None;days=None
    league_games=0
    if start_dt:
        for rd in data.get("rounds",{}).values():
            for m in rd.get("matches",[]):
                if not (same(m.get("home"),team_name) or same(m.get("away"),team_name)):continue
                if m.get("status")!="complete" or type(m.get("h")) is not int or type(m.get("a")) is not int:continue
                md=date_key(m)
                if md and start_dt.isoformat()<=md<fixture_date:league_games+=1
    return {"id":coach.get("id"),"name":coach.get("name"),"startDate":start,"daysInCharge":days,"leagueMatches":league_games if start_dt else None}
def write(value):
    text=json.dumps(value,ensure_ascii=False,separators=(",",":"))+"\n"
    if OUT.exists() and OUT.read_text(encoding="utf-8")==text:return False
    tmp=OUT.with_suffix(".tmp");tmp.write_text(text,encoding="utf-8");tmp.replace(OUT);return True
def fresh(section,now,seconds):
    if not isinstance(section,dict) or not section.get("updatedAt"):return False
    try:return (now-dt.datetime.fromisoformat(section["updatedAt"].replace("Z","+00:00"))).total_seconds()<seconds
    except ValueError:return False
def main():
    token=os.environ.get("API_FOOTBALL_KEY","").strip()
    if not token:
        print("API_FOOTBALL_KEY não configurada; contexto pré-jogo não consultado.");return
    now=dt.datetime.now(TZ)
    year=now.year-int(now.month==1 and now.day<10)
    season_path=DATA if year==2026 else Path("temporadas")/f"{year}.json"
    if not season_path.exists():
        print("Base da temporada",year,"ainda não publicada; contexto pré-jogo aguardando.");return
    data=json.loads(season_path.read_text(encoding="utf-8"))
    next_game=find_next(data,now)
    if not next_game:
        print("Sem próximo jogo do Vasco com data confirmada.");return
    kickoff,round_no,match=next_game;day=date_key(match)
    old={}
    if OUT.exists():
        try:old=json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:old={}
    same_fixture=old.get("season")==year and norm((old.get("fixture") or {}).get("home"))==norm(match.get("home")) and norm((old.get("fixture") or {}).get("away"))==norm(match.get("away")) and (old.get("fixture") or {}).get("date")==day
    if same_fixture and old.get("available") is False and fresh(old,now,24*3600):
        print("Contexto externo indisponível em cache; nova tentativa após 24 horas:",old.get("reason",""));return
    context=old if same_fixture else {"season":year,"fixture":None,"predictions":None,"injuries":None,"coaches":None}
    if not same_fixture or not context.get("fixture",{}).get("id"):
        query=urllib.parse.urlencode({"league":LEAGUE,"season":year,"date":day,"timezone":"America/Sao_Paulo"})
        try:
            payload,_=get(BASE+"/fixtures?"+query,token)
        except Exception as exc:
            message=str(exc)
            reason=("O plano gratuito da API-Football não libera a temporada "+str(year)+". Previsão externa, técnico e desfalques não podem ser confirmados por essa fonte; o portal mantém a estimativa estatística própria." if "Free plans do not have access to this season" in message else "API-Football indisponível nesta consulta: "+message[:180])
            context={"ok":True,"available":False,"season":year,"fixture":{"home":match["home"],"away":match["away"],"date":day,"round":round_no},"reason":reason,"source":"API-Football","sourceUrl":"https://www.api-football.com/documentation-v3","updatedAt":now.isoformat()}
            write(context);print(reason);return
        fixture=next((x for x in payload.get("response",[]) if same(x.get("teams",{}).get("home",{}).get("name"),match["home"]) and same(x.get("teams",{}).get("away",{}).get("name"),match["away"])),None)
        if not fixture:
            print("API-Football ainda não localizou o jogo; arquivo anterior preservado.");return
        context["fixture"]={"id":fixture["fixture"]["id"],"home":match["home"],"away":match["away"],"date":day,"kickoff":fixture["fixture"].get("date"),"homeId":fixture["teams"]["home"]["id"],"awayId":fixture["teams"]["away"]["id"],"round":round_no}
        context["predictions"]=None;context["injuries"]=None;context["coaches"]=None
    fixture=context["fixture"];fid=fixture["id"];updated=False
    if not fresh(context.get("predictions"),now,3600):
        try:
            p,_=get(BASE+"/predictions?fixture="+str(fid),token);row=(p.get("response") or [{}])[0]
            context["predictions"]={"updatedAt":now.isoformat(),"percent":(row.get("predictions") or {}).get("percent"),"advice":(row.get("predictions") or {}).get("advice"),"winner":((row.get("predictions") or {}).get("winner") or {}).get("name")}
            updated=True
        except Exception as exc:print("Previsão pendente:",str(exc)[:140])
    if not fresh(context.get("injuries"),now,4*3600):
        try:
            p,_=get(BASE+"/injuries?fixture="+str(fid)+"&timezone=America%2FSao_Paulo",token)
            context["injuries"]={"updatedAt":now.isoformat(),"available":True,"items":[{"team":x.get("team",{}).get("name"),"player":x.get("player",{}).get("name"),"type":x.get("type") or x.get("player",{}).get("type"),"reason":x.get("reason") or x.get("player",{}).get("reason")} for x in p.get("response",[])]}
            updated=True
        except Exception as exc:
            context["injuries"]={"updatedAt":now.isoformat(),"available":False,"items":[],"error":str(exc)[:140]};updated=True
    if not fresh(context.get("coaches"),now,24*3600):
        try:
            home_id=int(fixture["homeId"]);away_id=int(fixture["awayId"])
            hp,_=get(BASE+"/coachs?team="+str(home_id),token)
            ap,_=get(BASE+"/coachs?team="+str(away_id),token)
            context["coaches"]={"updatedAt":now.isoformat(),"home":coach_data(hp,home_id,match["home"],data,day,now),"away":coach_data(ap,away_id,match["away"],data,day,now)}
            updated=True
        except Exception as exc:
            context["coaches"]={"updatedAt":now.isoformat(),"home":None,"away":None,"error":str(exc)[:140]};updated=True
    context.update(ok=True,available=True,reason=None,source="API-Football",sourceUrl="https://www.api-football.com/documentation-v3",updatedAt=now.isoformat())
    if updated or not same_fixture:write(context)
    print("Contexto pré-jogo:",fixture["home"],"x",fixture["away"],"· previsão/lesões/técnicos consultados conforme validade do cache")
if __name__=="__main__":main()
