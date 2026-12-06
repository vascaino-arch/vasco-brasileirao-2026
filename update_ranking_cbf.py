#!/usr/bin/env python3
import io, json, re, unicodedata, xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo
import requests
import pandas as pd
import pdfplumber

PROJECTION_URL="https://classificacaogeral.com.br/ranking-cbf/2027"
OFFICIAL_PDF="https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNC_Ranking_Nacional_dos_Clubes_2026_27e24418e7.pdf"
CBF_URL="https://www.cbf.com.br/futebol-brasileiro/ranking"
RANKING_CBF_URL="https://www.rankingcbf.com/"
OUT="ranking-cbf.json"
NEWS_RSS="https://news.google.com/rss/search?q=Ranking+CBF+2027&hl=pt-BR&gl=BR&ceid=BR:pt-419"
HEADERS={"User-Agent":"Mozilla/5.0 (compatible; Vascaíno1898RankingBot/1.0)"}
STATES=set("AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split())

def get(url):
    r=requests.get(url,headers=HEADERS,timeout=35); r.raise_for_status(); return r

def norm(value):
    value=unicodedata.normalize("NFKD",str(value or "")).encode("ascii","ignore").decode().lower()
    value=re.sub(r"[^a-z0-9]+"," ",value).strip()
    aliases={"vasco da gama":"vasco","red bull bragantino":"bragantino","bragantino":"bragantino"}
    return aliases.get(value,value)

def number(value):
    m=re.search(r"\d[\d.]*",str(value or "").replace(",",".")); return int(m.group(0).replace(".","")) if m else 0

def parse_official_pdf(content):
    clubs={}
    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for page in pdf.pages:
            words=page.extract_words(x_tolerance=2,y_tolerance=2,keep_blank_chars=False)
            rows=defaultdict(list)
            for word in words: rows[round(float(word["top"])/2)*2].append(word)
            for row in rows.values():
                for half in (0,1):
                    col=sorted([w for w in row if (float(w["x0"])<306)==(half==0)],key=lambda w:float(w["x0"]))
                    tokens=[w["text"] for w in col]
                    if len(tokens)<4 or not tokens[0].isdigit(): continue
                    pos=int(tokens[0])
                    state_index=next((i for i in range(1,len(tokens)) if tokens[i].upper() in STATES),None)
                    if state_index is None:
                        found=next(((i,re.match(r"(.+?)([A-Z]{2})$",tokens[i])) for i in range(1,len(tokens))),None)
                        if not found or not found[1] or found[1].group(2) not in STATES: continue
                        state_index=found[0]; state=found[1].group(2)
                        club_tokens=tokens[1:state_index]+[found[1].group(1)]
                    else:
                        state=tokens[state_index].upper(); club_tokens=tokens[1:state_index]
                    if state_index+1>=len(tokens): continue
                    pts=number(tokens[state_index+1]); name=" ".join(club_tokens).strip()
                    if name and pts: clubs[(norm(name),state)]={"rank":pos,"points":pts,"name":name,"state":state}
    if len(clubs)<200: raise RuntimeError(f"PDF oficial incompleto: {len(clubs)} clubes")
    return clubs

def parse_projection(html):
    from bs4 import BeautifulSoup
    soup=BeautifulSoup(html,"lxml")
    marker=soup.find(string=re.compile(r"Página\s+1\s+de"))
    if marker:
        try:
            api_payload=get("https://api.classificacaogeral.com.br/v1/rankings/cbf/2027").json()
            print("API_JSON_KEYS",list(api_payload.keys()))
            print("API_JSON_ROWS_COUNT",len(api_payload.get("rows",[])))
            print("API_JSON_SAMPLE",json.dumps(api_payload.get("rows",[])[:4],ensure_ascii=False)[:5000])
            print("API_JSON_VASCO",json.dumps([x for x in api_payload.get("rows",[]) if "vasco" in str(x.get("name","")).lower()],ensure_ascii=False)[:2000])
            chunk=requests.get("https://classificacaogeral.com.br/chunk-QDL5UYE4.js",headers=HEADERS,timeout=20).text
            print("RANKING_CHUNK_STATUS",len(chunk),chunk[:120])
            envchunk=requests.get("https://classificacaogeral.com.br/chunk-3XKUKKK2.js",headers=HEADERS,timeout=20).text
            configchunk=requests.get("https://classificacaogeral.com.br/chunk-ILLB3QOJ.js",headers=HEADERS,timeout=20).text
            apichunk=requests.get("https://classificacaogeral.com.br/chunk-NZAAVFNT.js",headers=HEADERS,timeout=20).text
            mainjs=requests.get("https://classificacaogeral.com.br/main-YN4F4AAX.js",headers=HEADERS,timeout=20).text
            print("RANKING_ENV_CHUNK_STATUS",len(envchunk),envchunk[:3000],envchunk[-1600:])
            print("RANKING_CONFIG_CHUNK_STATUS",len(configchunk),configchunk[:1800],configchunk[-800:])
            print("RANKING_API_CHUNK_STATUS",len(apichunk),apichunk[-4500:])
            for host in ("https://api.classificacaogeral.com.br","https://api.classificacaogeral.com","https://football-api.classificacaogeral.com.br","https://api.football.classificacaogeral.com.br","https://footballapi.classificacaogeral.com.br","https://api-sports.classificacaogeral.com.br"):
                try:
                    response=requests.get(host+"/v1/rankings/cbf/2027",headers=HEADERS,timeout=8)
                    print("API_HOST_PROBE",host,response.status_code,response.url,response.text[:180])
                except Exception as exc: print("API_HOST_PROBE",host,str(exc)[:180])
            for token in ("footballApiUrl","apiUrl","https://","http://","baseUrl"):
                positions=[m.start() for m in re.finditer(re.escape(token),apichunk,re.I)]
                for p in positions[:40]:
                    print("API_CONTEXT_DEBUG",token,apichunk[max(0,p-420):p+850])
            for token in ("footballApiUrl","provide:fe","useValue:","api.classificacao","football-api"):
                positions=[m.start() for m in re.finditer(re.escape(token),mainjs,re.I)]
                for p in positions[:30]:
                    print("MAIN_CONFIG_DEBUG",token,mainjs[max(0,p-420):p+850])
            for token in ("footballApiUrl","apiUrl","https://","http://","baseUrl"):
                positions=[m.start() for m in re.finditer(re.escape(token),envchunk,re.I)]
                for p in positions[:20]:
                    print("ENV_CONTEXT_DEBUG",token,envchunk[max(0,p-420):p+850])
            for token in ("HttpClient","ranking","/api/","api/","page","limit","offset","http"):
                positions=[m.start() for m in re.finditer(re.escape(token),chunk,re.I)]
                for p in positions[:12]:
                    print("CHUNK_CONTEXT_DEBUG",token,chunk[max(0,p-420):p+850])
        except Exception as exc: print("RANKING_CHUNK_DEBUG_ERROR",str(exc))
        print("PAGINATION_DEBUG",str(marker.parent.parent)[:5000])
        print("FORMS_DEBUG",[str(x)[:1500] for x in soup.find_all("form")])
        print("BUTTONS_DEBUG",[str(x)[:1000] for x in soup.find_all("button") if "próxima" in x.get_text(" ",strip=True).lower() or "proxima" in x.get_text(" ",strip=True).lower()])
        scripts=[x.get("src") for x in soup.find_all("script") if x.get("src")]
        print("SCRIPTS_DEBUG",scripts[-15:])
        for src in scripts[-5:]:
            try:
                js=requests.get(requests.compat.urljoin("https://classificacaogeral.com.br/",src),headers=HEADERS,timeout=15).text
                matches=re.findall(r'["\']([^"\']*(?:/api/|ranking|clubes|clubs)[^"\']*)["\']',js,re.I)
                print("JS_ENDPOINT_DEBUG",src,matches[:100])
                for token in ("ranking-cbf","CbfRanking","/api/","api/","clubs","clubes"):
                    positions=[m.start() for m in re.finditer(re.escape(token),js,re.I)]
                    for p in positions[:12]:
                        print("JS_CONTEXT_DEBUG",token,js[max(0,p-420):p+780])
                for term in ("HttpClient","fetch(","assets/",".json","http"):
                    p=js.lower().find(term.lower())
                    if p>=0: print("JS_SNIPPET_DEBUG",term,js[max(0,p-350):p+1000])
            except Exception as exc: print("JS_FETCH_DEBUG",src,str(exc))
    tables=pd.read_html(io.StringIO(html)); chosen=None
    for df in tables:
        cols=[str(c).strip().lower() for c in df.columns]; joined=" ".join(cols)
        if "clube" in joined and "pontos" in joined and ("2026" in joined or "pos" in joined):
            chosen=df.copy(); break
    if chosen is None: raise RuntimeError("Tabela da projeção 2027 não encontrada")
    chosen.columns=[str(c).strip().lower() for c in chosen.columns]
    def col(part): return next((c for c in chosen.columns if part in c),None)
    cpos,cclub,cstate,cpoints=col("pos"),col("clube"),col("uf"),col("pontos")
    if not all((cpos,cclub,cstate,cpoints)): raise RuntimeError(f"Colunas inesperadas: {chosen.columns.tolist()}")
    out=[]
    for _,row in chosen.iterrows():
        name,state=str(row[cclub]).strip(),str(row[cstate]).strip().upper()
        if not name or name.lower()=="nan" or state not in STATES: continue
        out.append({"name":name,"state":state,"rank2027":number(row[cpos]),"points2027":number(row[cpoints])})
    if len(out)<200: raise RuntimeError(f"Projeção incompleta: {len(out)} clubes")
    return out

def main():
    projection=parse_projection(get(PROJECTION_URL).text)
    official=parse_official_pdf(get(OFFICIAL_PDF).content)
    ranking_site=get(RANKING_CBF_URL); cbf_page=get(CBF_URL)
    news_response=get(NEWS_RSS)
    news_root=ET.fromstring(news_response.content)
    news_items=[]
    for item in news_root.findall(".//item")[:30]:
        news_items.append({"title":item.findtext("title",""),"url":item.findtext("link",""),"published":item.findtext("pubDate","")})
    clubs=[]
    for c in projection:
        base=official.get((norm(c["name"]),c["state"]))
        if not base:
            candidates=[v for (n,uf),v in official.items() if uf==c["state"] and (n in norm(c["name"]) or norm(c["name"]) in n)]
            if len(candidates)==1: base=candidates[0]
        old_rank=base["rank"] if base else None; old_points=base["points"] if base else None
        clubs.append({**c,"rank2026":old_rank,"points2026":old_points,
          "positionGain":old_rank-c["rank2027"] if old_rank else None,
          "pointsGain":c["points2027"]-old_points if old_points is not None else None})
    clubs.sort(key=lambda c:(c["rank2027"],c["name"]))
    now=datetime.now(ZoneInfo("America/Sao_Paulo"))
    data={"title":"Ranking Nacional de Clubes — projeção 2027","updatedAt":now.isoformat(timespec="minutes"),
      "status":"projecao","totalClubs":len(clubs),"loadedClubs":len(clubs),
      "official2026":{"url":OFFICIAL_PDF,"published":"2025-12-23","source":"CBF"},
      "projection2027":{"url":PROJECTION_URL,"lastCalculation":now.isoformat(timespec="minutes"),
        "method":"Projeção não oficial baseada nas posições e fases atuais; não prevê resultados futuros."},
      "corroboratingSource":{"url":RANKING_CBF_URL,"checkedAt":now.isoformat(timespec="minutes"),"httpStatus":ranking_site.status_code},
      "cbfSourceCheck":{"url":CBF_URL,"checkedAt":now.isoformat(timespec="minutes"),"httpStatus":cbf_page.status_code},
      "pressSources":["https://ge.globo.com/","https://www.espn.com.br/futebol/"],"newsSearch":{"url":NEWS_RSS,"checkedAt":now.isoformat(timespec="minutes"),"items":news_items},"clubs":clubs}
    vasco=next((c for c in clubs if norm(c["name"])=="vasco" and c["state"]=="RJ"),None)
    if not vasco: raise RuntimeError("Vasco não encontrado")
    with open(OUT,"w",encoding="utf-8") as f: json.dump(data,f,ensure_ascii=False,indent=2); f.write("\n")
    print(f"Atualizado: {len(clubs)} clubes; Vasco {vasco['rank2027']}º / {vasco['points2027']} pts; variação {vasco['positionGain']} posições e {vasco['pointsGain']} pontos.")

if __name__=="__main__": main()
