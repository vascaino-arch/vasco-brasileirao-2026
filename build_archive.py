"""Constrói arquivos de temporadas históricas e a base H2H do Brasileirão.
Só publica uma temporada quando a fonte passa por validações de cobertura e retrospecto do Vasco.
"""
# Inclui também temporadas já validadas localmente, ainda que faltem no índice H2H anterior.
import csv, datetime as dt, io, json, re, unicodedata, urllib.request
from pathlib import Path

DATA=Path("data.json")
OUT=Path("temporadas")
H2H=Path("historical-matches.json")
SOURCE="https://github.com/adaoduque/Brasileirao_Dataset"
CSV_URL="https://raw.githubusercontent.com/adaoduque/Brasileirao_Dataset/master/campeonato-brasileiro-full.csv"

def norm(value):
    return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(value or "")).encode("ascii","ignore").decode().lower())

ALIASES={
 "vascodagama":"Vasco","crvascodagama":"Vasco","vascodagamasaf":"Vasco","vasco":"Vasco",
 "atleticomineiro":"Atlético-MG","atleticomg":"Atlético-MG","clubeatleticomineiro":"Atlético-MG",
 "athleticoparanaense":"Athletico-PR","athleticopr":"Athletico-PR","atleticopr":"Athletico-PR",
 "redbullbragantino":"Bragantino","rbbragantino":"Bragantino","bragantino":"Bragantino",
 "saopaulo":"São Paulo","saopaulofc":"São Paulo","saopaulofutebolclube":"São Paulo",
 "gremio":"Grêmio","gremiofbpa":"Grêmio","gremioportoalegrense":"Grêmio",
 "botafogorj":"Botafogo","botafogofr":"Botafogo",
 "flamengo":"Flamengo","crflamengo":"Flamengo","clubederegatasflamengo":"Flamengo",
 "santosfc":"Santos","santos":"Santos","cruzeiroec":"Cruzeiro",
 "ecbahia":"Bahia","esporteclubebahia":"Bahia","ecvitoria":"Vitória",
 "clubedoremo":"Remo","mirassolfc":"Mirassol","scinternacional":"Internacional",
 "chapecoense":"Chapecoense","coritibafc":"Coritiba","coritibasaf":"Coritiba",
 "sccorinthianspaulista":"Corinthians","corinthianspaulista":"Corinthians",
 "fluminensefc":"Fluminense","screcife":"Sport","fortalezaec":"Fortaleza","ecjuventude":"Juventude","camineiro":"Atlético-MG","cearasc":"Ceará"
}
CANONICAL_NAMES={
 "bahia":"Bahia","cruzeiro":"Cruzeiro","corinthians":"Corinthians","coritiba":"Coritiba",
 "criciuma":"Criciúma","figueirense":"Figueirense","fluminense":"Fluminense",
 "fortaleza":"Fortaleza","goias":"Goiás","guarani":"Guarani","internacional":"Internacional",
 "juventude":"Juventude","paysandu":"Paysandu","parana":"Paraná","pontepreta":"Ponte Preta",
 "saocaetano":"São Caetano","vitoria":"Vitória","vasco":"Vasco","atleticomg":"Atlético-MG",
 "atleticopr":"Athletico-PR","gremio":"Grêmio","flamengo":"Flamengo","saopaulo":"São Paulo",
 "santos":"Santos","botafogo":"Botafogo","palmeiras":"Palmeiras","bragantino":"Bragantino",
"remo":"Remo","mirassol":"Mirassol","chapecoense":"Chapecoense",
 "atleticogo":"Atlético-GO","cuiaba":"Cuiabá","ceara":"Ceará","sport":"Sport",
 "america":"América-MG","avai":"Avaí","nautico":"Náutico","santacruz":"Santa Cruz"
}

def canonical(value):
    raw=" ".join(str(value or "").split())
    key=norm(raw)
    return ALIASES.get(key,CANONICAL_NAMES.get(key,raw.title()))

def year_of(value):
    found=re.search(r"\b(20\d{2})\b",str(value or ""))
    return int(found.group(1)) if found else None

def read_source():
    request=urllib.request.Request(CSV_URL,headers={"User-Agent":"Vascaino1898/2.0","Accept":"text/csv"})
    with urllib.request.urlopen(request,timeout=35) as response:
        raw=response.read(15_000_001)
    if len(raw)>15_000_000:
        raise ValueError("CSV histórico excede o limite de leitura")
    return list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))

def empty_team(name):
    return dict(team=name,j=0,points=0,w=0,d=0,l=0,gf=0,ga=0,gd=0)

def apply_result(table,home,away,h,a):
    for name,gf,ga in ((home,h,a),(away,a,h)):
        t=table[name]
        t["j"]+=1
        t["w"]+=int(gf>ga);t["d"]+=int(gf==ga);t["l"]+=int(gf<ga)
        t["points"]+=3 if gf>ga else 1 if gf==ga else 0
        t["gf"]+=gf;t["ga"]+=ga;t["gd"]+=gf-ga

def ranked(table):
    ordered=sorted(table.values(),key=lambda t:(-t["points"],-t["w"],-t["gd"],-t["gf"],norm(t["team"])))
    return [dict(item,position=i+1) for i,item in enumerate(ordered)]

def build_from_games(year,record,games,source):
    clubs={m["home"] for m in games}|{m["away"] for m in games}
    expected=int(record["clubs"])*int(record["total"])//2
    if len(games)!=expected or len(clubs)!=int(record["clubs"]) or "Vasco" not in clubs:
        raise ValueError(f"{year}: cobertura incompleta ({len(games)}/{expected} jogos; {len(clubs)}/{record['clubs']} clubes)")
    if len({(m["round"],m["home"],m["away"]) for m in games})!=len(games):
        raise ValueError(f"{year}: confrontos duplicados")
    table={club:empty_team(club) for club in clubs}
    rounds={}
    for rnd in range(1,int(record["total"])+1):
        current=sorted([m for m in games if m["round"]==rnd],key=lambda m:(m["date"],m["home"],m["away"]))
        participants=[name for m in current for name in (m["home"],m["away"])]
        if len(current)!=int(record["clubs"])//2 or len(participants)!=int(record["clubs"]) or len(set(participants))!=int(record["clubs"]):
            raise ValueError(f"{year}: rodada {rnd} incompleta ou com clube repetido")
        for m in current:apply_result(table,m["home"],m["away"],m["h"],m["a"])
        rounds[str(rnd)]=dict(status="complete",table=ranked(table),matches=[{k:v for k,v in m.items() if k not in ("season","round")} for m in current],source=source,detail="Classificação histórica reconstituída por pontos, vitórias, saldo e gols pró. Desempates oficiais e decisões disciplinares podem alterar posições.")
    v=table["Vasco"]
    if any(v[key]!=int(record[key]) for key in ("points","w","gd","gf","d","l","ga")):
        raise ValueError(f"{year}: retrospecto final do Vasco diverge do registro de referência")
    if any(t["j"]!=int(record["total"]) for t in table.values()):
        raise ValueError(f"{year}: clubes não completaram o número esperado de jogos")
    return dict(season=year,status="complete",updated=dt.datetime.now(dt.timezone.utc).isoformat(),checked=dt.datetime.now(dt.timezone.utc).isoformat(),latestComplete=int(record["total"]),rounds=rounds,source=source,classificationMethod="reconstruída; desempates residuais não oficiais",officialVascoPosition=int(record["position"]))

def build_season(year,record,source_rows):
    games=[]
    for row in source_rows:
        if year_of(row.get("data"))!=year:continue
        round_value=row.get("rodada") or row.get("rodata")
        try:rnd=int(round_value);h=int(row["mandante_Placar"]);a=int(row["visitante_Placar"])
        except (TypeError,ValueError,KeyError):continue
        home=canonical(row.get("mandante"));away=canonical(row.get("visitante"))
        if not home or not away or home==away or h<0 or a<0 or not 1<=rnd<=int(record["total"]):
            raise ValueError("Partida com identificação ou placar inválido")
        games.append(dict(season=year,round=rnd,home=home,away=away,h=h,a=a,date=str(row.get("data") or ""),status="complete",source=SOURCE))
    return build_from_games(year,record,games,SOURCE)

def fetch_json(url):
    request=urllib.request.Request(url,headers={"User-Agent":"Vascaino1898/2.0","Accept":"application/json"})
    with urllib.request.urlopen(request,timeout=35) as response:
        raw=response.read(12_000_001)
    if len(raw)>12_000_000:raise ValueError("Arquivo histórico excede o limite de leitura")
    return json.loads(raw)

def normalized_date(value,year):
    raw=str(value or "").strip()
    x=re.match(r"^(\d{1,2})/(\d{1,2})/(\d{2,4})$",raw)
    if x:
        day,month,yr=map(int,x.groups())
        if yr<100:yr=2000+yr
        return f"{yr:04d}-{month:02d}-{day:02d}"
    x=re.match(r"^(\d{4})-(\d{2})-(\d{2})",raw)
    if x:return "-".join(x.groups())
    return raw

def repair_adjacent_postponement(payload,club_count):
    keys=sorted(payload,key=lambda k:int(re.findall(r"\d+",str(k))[0]) if re.findall(r"\d+",str(k)) else 999)
    all_clubs={canonical((m.get("clubs") or {}).get(side)) for rows in payload.values() if isinstance(rows,list) for m in rows for side in ("home","away")}
    moved=[]
    for i,key in enumerate(keys[:-1]):
        current=payload.get(key,[])
        if not isinstance(current,list):continue
        participants={canonical((m.get("clubs") or {}).get(side)) for m in current for side in ("home","away")}
        if len(current)==club_count//2 and len(participants)==club_count:continue
        missing=all_clubs-participants
        if len(current)==club_count//2-1 and len(missing)==2:
            next_key=keys[i+1];following=payload.get(next_key,[])
            candidates=[m for m in following if {canonical((m.get("clubs") or {}).get("home")),canonical((m.get("clubs") or {}).get("away"))}==missing]
            if len(candidates)==1 and len(following)==club_count//2+1:
                candidate=candidates[0];following.remove(candidate);candidate["_rescheduled_from_round"]=int(re.findall(r"\d+",str(next_key))[0]);current.append(candidate)
                moved.append((key,next_key))
    return moved

def build_leeo_season(year,record):
    url=f"https://raw.githubusercontent.com/leeofernandes1980/brasileirao-dataset/main/data/brasileirao-{year}.json"
    payload=fetch_json(url);games=[]
    repaired=repair_adjacent_postponement(payload,int(record["clubs"])) if year==2003 else []
    for label,items in payload.items():
        nums=re.findall(r"\d+",str(label))
        if not nums or not isinstance(items,list):continue
        rnd=int(nums[0])
        for item in items:
            try:
                home=canonical((item.get("clubs") or {}).get("home"))
                away=canonical((item.get("clubs") or {}).get("away"))
                h=int((item.get("goals") or {}).get("home"));a=int((item.get("goals") or {}).get("away"))
            except (TypeError,ValueError):continue
            games.append(dict(season=year,round=rnd,home=home,away=away,h=h,a=a,date=normalized_date(item.get("date"),year),status="complete",source="https://github.com/leeofernandes1980/brasileirao-dataset",rescheduledFromRound=item.get("_rescheduled_from_round")))
    result=build_from_games(year,record,games,"leeofernandes1980/brasileirao-dataset")
    if repaired:result["roundRepair"]={"type":"inferred-adjacent-postponement","moves":[{"from":int(re.findall(r"\d+",str(b))[0]),"to":int(re.findall(r"\d+",str(a))[0])} for a,b in repaired],"note":"Partida deslocada para a rodada anterior porque era o único confronto entre os dois clubes ausentes naquela rodada e a rodada seguinte tinha uma partida excedente."}
    return result

def build_openfootball_2025(record):
    url="https://raw.githubusercontent.com/openfootball/football.json/master/2025/br.1.json"
    payload=fetch_json(url);games=[]
    for item in payload.get("matches",[]):
        nums=re.findall(r"\d+",str(item.get("round") or ""))
        if not nums:continue
        score=item.get("score")
        if isinstance(score,list) and len(score)>=2:ft=score
        elif isinstance(score,dict):ft=score.get("ft")
        else:ft=None
        if not isinstance(ft,list) or len(ft)<2:continue
        try:h=int(ft[0]);a=int(ft[1])
        except (TypeError,ValueError):continue
        games.append(dict(season=2025,round=int(nums[-1]),home=canonical(item.get("team1")),away=canonical(item.get("team2")),h=h,a=a,date=normalized_date(item.get("date"),2025),status="complete",source="https://github.com/openfootball/football.json"))
    return build_from_games(2025,record,games,"openfootball/football.json")

def current_season_matches(data):
    result=[]
    for rnd,round_data in data.get("rounds",{}).items():
        for m in round_data.get("matches",[]):
            status=m.get("status") or round_data.get("status")
            if status!="complete" or type(m.get("h")) is not int or type(m.get("a")) is not int or m.get("conflict"):
                continue
            result.append(dict(season=int(data["season"]),round=int(rnd),home=canonical(m.get("home")),away=canonical(m.get("away")),h=m["h"],a=m["a"],date=str(m.get("date") or m.get("kickoff") or ""),status="complete",source=m.get("source") or round_data.get("source") or data.get("source") or "Base da temporada"))
    return result

def write_json(path,value):
    path.parent.mkdir(parents=True,exist_ok=True)
    text=json.dumps(value,ensure_ascii=False,separators=(",",":"))+"\n"
    if path.exists() and path.read_text(encoding="utf-8")==text:
        return False
    temp=path.with_suffix(path.suffix+".tmp")
    temp.write_text(text,encoding="utf-8")
    temp.replace(path)
    return True

def main():
    data=json.loads(DATA.read_text(encoding="utf-8"))
    records=data.get("seasonRecords",{})
    old={}
    if H2H.exists():
        try:old=json.loads(H2H.read_text(encoding="utf-8"))
        except Exception:old={}
    today=dt.datetime.now(dt.timezone.utc).date().isoformat()
    historic={str(y):list(ms) for y,ms in old.get("seasons",{}).items() if str(y)!=str(data["season"])}
    if not historic:
        for item in old.get("matches",[]):
            sy=str(item.get("season") or "")
            if sy and sy!=str(data["season"]):historic.setdefault(sy,[]).append(item)
    need_source=not historic or old.get("sourceDate")!=today
    if need_source:
        try:
            rows=read_source()
            for sy,record in records.items():
                year=int(sy)
                if year>=int(data["season"]):
                    continue
                try:
                    season=build_season(year,record,rows)
                    OUT.mkdir(exist_ok=True)
                    write_json(OUT/f"{year}.json",season)
                    historic[str(year)]=[m for r in season["rounds"].values() for m in r["matches"]]
                except Exception as exc:
                    if str(year) not in historic:
                        print("Arquivo histórico não criado:",str(exc)[:220])
            source_date=today
        except Exception as exc:
            print("Fonte histórica indisponível; arquivos existentes preservados:",str(exc)[:220])
            source_date=old.get("sourceDate")
    else:
        source_date=old.get("sourceDate")
    fallback_date=old.get("fallbackDate")
    if fallback_date!=today:
        sources={2003:build_leeo_season,2020:build_leeo_season,2025:build_openfootball_2025}
        for year,builder in sources.items():
            record=records.get(str(year))
            if not record or Path(OUT,f"{year}.json").exists():continue
            try:
                season=builder(year,record) if year!=2025 else builder(record)
                OUT.mkdir(exist_ok=True);write_json(OUT/f"{year}.json",season)
                historic[str(year)]=[m for rd in season["rounds"].values() for m in rd["matches"]]
                print("Temporada",year,"validada por fonte alternativa:",len(historic[str(year)]),"jogos")
            except Exception as exc:print("Fonte alternativa não validou",year,":",str(exc)[:180])
        fallback_date=today
    else:
        fallback_date=old.get("fallbackDate")
    # Reaproveita arquivos históricos completos que já existem no repositório,
    # mesmo quando a coleta do arquivo H2H anterior deixou de indexá-los.
    for sy,record in records.items():
        year=int(sy)
        if year>=int(data["season"]) or str(year) in historic:
            continue
        season_path=OUT/f"{year}.json"
        if not season_path.exists():
            continue
        try:
            season=json.loads(season_path.read_text(encoding="utf-8"))
            matches=[m for rd in season.get("rounds",{}).values() for m in rd.get("matches",[])]
            expected=int(record["clubs"])*int(record["total"])//2
            valid=(len(matches)==expected and all(m.get("status")=="complete" and type(m.get("h")) is int and type(m.get("a")) is int and m.get("date") for m in matches))
            if valid:
                historic[str(year)]=matches
            else:
                print("Arquivo histórico existente não entrou no H2H:",year,"cobertura/data incompleta")
        except Exception as exc:
            print("Não foi possível ler arquivo histórico existente",year,":",str(exc)[:160])
    current=current_season_matches(data)
    historic[str(data["season"])]=current
    all_matches=[m for year in sorted(historic,key=int) for m in historic[year]]
    coverage={y:len(ms) for y,ms in historic.items()}
    unchanged=old.get("matches")==all_matches and old.get("coverage")==coverage and old.get("sourceDate")==source_date and old.get("fallbackDate")==fallback_date
    archive=dict(updated=old.get("updated") if unchanged else dt.datetime.now(dt.timezone.utc).isoformat(),sourceDate=source_date,fallbackDate=fallback_date,source=SOURCE,coverage=coverage,matches=all_matches)
    write_json(H2H,archive)
    years={2026}
    years.update(int(y) for y in historic if Path("temporadas",str(y)+".json").exists())
    if Path("temporadas","2027.json").exists():years.add(2027)
    index_path=Path("season-index.json")
    old_index=json.loads(index_path.read_text(encoding="utf-8")) if index_path.exists() else {}
    season_list=sorted(years,reverse=True)
    index=dict(updated=old_index.get("updated") if old_index.get("seasons")==season_list else dt.datetime.now(dt.timezone.utc).isoformat(),seasons=season_list)
    write_json(index_path,index)
    print("Arquivo de confrontos:",len(all_matches),"partidas em",len(historic),"temporadas; bases:",sorted(years,reverse=True))

if __name__=="__main__":
    main()
