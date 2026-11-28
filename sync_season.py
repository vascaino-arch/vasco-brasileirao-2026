"""Importa temporadas >=2027. A fonte precisa disponibilizar a edição.
Classificação esportiva por rodada nominal, não tabela oficial disciplinar.
Nunca substitui 2026 nem apaga uma temporada por erro de consulta.
"""
import datetime as dt
import json
import os
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/Sao_Paulo")
ALIASES = {
    "vascodagama":"Vasco","crvascodagama":"Vasco","vascodagamasaf":"Vasco",
    "atleticomineiro":"Atlético-MG","atleticomg":"Atlético-MG",
    "athleticoparanaense":"Athletico-PR","athleticopr":"Athletico-PR",
    "atleticopr":"Athletico-PR","redbullbragantino":"Bragantino",
    "rbbragantino":"Bragantino","gremiofbpa":"Grêmio","gremioportoalegrense":"Grêmio",
    "botafogofr":"Botafogo","botafogorj":"Botafogo","crflamengo":"Flamengo",
    "sepalmeiras":"Palmeiras","fluminensefc":"Fluminense","sccorinthianspaulista":"Corinthians",
    "saopaulofc":"São Paulo","santosfc":"Santos","cruzeiroec":"Cruzeiro",
    "ecbahia":"Bahia","ecvitoria":"Vitória","coritibafc":"Coritiba","clubedoremo":"Remo",
    "mirassolfc":"Mirassol","scinternacional":"Internacional","chapecoense":"Chapecoense"
}
def norm(s):
    return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(s or "")).encode("ascii","ignore").decode().lower())
def name(obj):
    short=obj.get("shortName") or obj.get("name") or ""
    return ALIASES.get(norm(short),ALIASES.get(norm(obj.get("name")),short.strip()))
def request(url,headers):
    req=urllib.request.Request(url,headers={"User-Agent":"Vascaino1898/2.0","Accept":"application/json",**headers})
    with urllib.request.urlopen(req,timeout=25) as res:
        return json.loads(res.read(8_000_000))
def valid_score(h,a):
    return type(h) is int and type(a) is int and h>=0 and a>=0
def score(item):
    ft=(item.get("score") or {}).get("fullTime") or {}
    return ft.get("home",ft.get("homeTeam")),ft.get("away",ft.get("awayTeam"))
def active_year(now):
    return now.year-int(now.month==1 and now.day<10)
def build(payload,old,year):
    raw=payload.get("matches") or []
    if not raw:
        raise ValueError("Calendário ainda não disponível")
    grouped={}; names={}; ids=set()
    for item in raw:
        season=(item.get("season") or {}).get("startDate","")
        if season and not season.startswith(str(year)+"-"):
            raise ValueError("Resposta contém edição incompatível")
        r=item.get("matchday")
        if type(r) is not int or not 1<=r<=38:
            continue
        home=item.get("homeTeam") or {}; away=item.get("awayTeam") or {}
        hi,ai=home.get("id"),away.get("id")
        if not hi or not ai or hi==ai:continue
        for tid,obj in ((hi,home),(ai,away)):
            n=name(obj)
            if not n:raise ValueError("Clube sem nome")
            if tid in names and names[tid]!=n:raise ValueError("Nome de clube inconsistente")
            names[tid]=n
        mid=item.get("id")
        if mid is None or mid in ids:raise ValueError("Partida sem identificador único")
        ids.add(mid)
        status={"FINISHED":"complete","IN_PLAY":"live","LIVE":"live","PAUSED":"paused","SUSPENDED":"suspended","POSTPONED":"postponed","CANCELLED":"cancelled"}.get(item.get("status"),"scheduled")
        h,a=score(item)
        if status not in ("complete","live","paused") or not valid_score(h,a):
            h=a=None
        if status=="complete" and h is None:status="awaiting_confirmation"
        kickoff=item.get("utcDate")
        date=kickoff
        if kickoff:
            try:date=dt.datetime.fromisoformat(kickoff.replace("Z","+00:00")).astimezone(TZ).strftime("%d/%m/%Y %H:%M")
            except ValueError:pass
        minute=item.get("minute")
        m=dict(id=mid,home=names[hi],away=names[ai],h=h,a=a,status=status,kickoff=kickoff,date=date,source="football-data.org",sources=["football-data.org"],consensus=1 if h is not None else 0,minute=str(minute)+"'" if minute is not None else "")
        grouped.setdefault(r,[]).append(m)
    if len(names)!=20 or len(set(names.values()))!=20 or "Vasco" not in names.values():
        raise ValueError("Participantes ainda não confirmados: exige 20 clubes e Vasco")
    previous={m.get("id"):m for rr in old.get("rounds",{}).values() for m in rr.get("matches",[]) if m.get("id") is not None}
    for mid,m in previous.items():
        if m.get("status")=="complete" and mid not in ids:
            raise ValueError("A fonte omitiu partida anteriormente encerrada")
    pairs=set()
    for r,ms in grouped.items():
        participants=[n for m in ms for n in (m["home"],m["away"])]
        if len(ms)>10 or len(participants)!=len(set(participants)):
            raise ValueError("Rodada com partidas duplicadas")
        for m in ms:
            pair=(m["home"],m["away"])
            if pair in pairs:raise ValueError("Confronto de mesmo mando duplicado")
            pairs.add(pair)
            prior=previous.get(m["id"])
            if prior and prior.get("status")=="complete" and valid_score(prior.get("h"),prior.get("a")):
                if m["status"]!="complete" or (m["h"],m["a"])!=(prior["h"],prior["a"]):
                    m.update(prior)
                    m["conflict"]=True
    totals={n:dict(team=n,j=0,points=0,w=0,d=0,l=0,gf=0,ga=0,gd=0) for n in names.values()}
    rounds={}; last=0; contiguous=True
    def add(t,gf,ga):
        t["j"]+=1;t["w"]+=int(gf>ga);t["d"]+=int(gf==ga);t["l"]+=int(gf<ga)
        t["points"]+=3 if gf>ga else 1 if gf==ga else 0
        t["gf"]+=gf;t["ga"]+=ga;t["gd"]+=gf-ga
    def table():
        ranked=sorted(totals.values(),key=lambda t:(-t["points"],-t["w"],-t["gd"],-t["gf"],t["team"]))
        return [dict(t,position=i+1) for i,t in enumerate(ranked)]
    for r in range(1,39):
        ms=sorted(grouped.get(r,[]),key=lambda m:(m.get("kickoff") or "",m["home"]))
        finals=[m for m in ms if m["status"]=="complete" and not m.get("conflict") and valid_score(m["h"],m["a"])]
        closed=len(ms)==10 and len(finals)==10 and contiguous
        for m in finals:
            add(totals[m["home"]],m["h"],m["a"]);add(totals[m["away"]],m["a"],m["h"])
        if closed:last=r
        else:contiguous=False
        status="complete" if closed else "partial" if finals or any(m["status"] in ("live","paused","suspended") for m in ms) else "future"
        rounds[str(r)]=dict(status=status,table=table() if status!="future" else [],matches=ms,source="https://www.football-data.org/",detail="Classificação esportiva por rodada nominal; desempates residuais e decisões disciplinares não validados.")
    if last<int(old.get("latestComplete",0)):
        raise ValueError("Nova consulta reduziria o histórico encerrado; revisão necessária")
    result=dict(old,season=year,rounds=rounds,latestComplete=last,source="https://www.football-data.org/",status="complete" if last==38 else "partial" if last else "preseason",providers={"football_data":{"configured":True,"ok":True,"matches":len(ids),"message":"Calendário e placares retornados pela fonte; validação cruzada separada."},"activeCount":1},sync="Classificação esportiva reconstruída por pontos, vitórias, saldo e gols pró; desempates residuais por nome, não oficiais. Placares de uma fonte não equivalem a validação independente.")
    return result
def main():
    now=dt.datetime.now(TZ);year=active_year(now)
    if year<2027:return
    path=Path("temporadas")/f"{year}.json"
    old=json.loads(path.read_text()) if path.exists() else dict(season=year,rounds={},latestComplete=0)
    if old.get("latestComplete")==38:return
    token=os.environ.get("FOOTBALL_DATA_TOKEN","").strip()
    if not token:
        print("Temporada",year,"aguardando configuração da fonte");return
    try:
        payload=request(f"https://api.football-data.org/v4/competitions/BSA/matches?season={year}",{"X-Auth-Token":token})
        result=build(payload,old,year)
    except Exception as exc:
        print("Temporada",year,"preservada:",str(exc)[:200]);return
    if result!=old:
        stamp=dt.datetime.now(dt.timezone.utc).isoformat()
        result.update(updated=stamp,checked=stamp)
        path.parent.mkdir(exist_ok=True)
        tmp=path.with_suffix(".tmp")
        tmp.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
        tmp.replace(path)
    print("Temporada",year,"rodadas completas:",result["latestComplete"])
if __name__=="__main__":
    main()
