#!/usr/bin/env python3
import io, json, re, unicodedata, xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo
from urllib.parse import quote
from difflib import SequenceMatcher
import requests
import pandas as pd
import pdfplumber
from bs4 import BeautifulSoup

PROJECTION_URL="https://classificacaogeral.com.br/ranking-cbf/2027"
PROJECTION_API_URL="https://api.classificacaogeral.com.br/v1/rankings/cbf/2027"
OFFICIAL_PDF="https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNC_Ranking_Nacional_dos_Clubes_2026_27e24418e7.pdf"
CBF_URL="https://www.cbf.com.br/futebol-brasileiro/ranking"
RANKING_CBF_URL="https://www.rankingcbf.com/"
CASSIO_ZIRPOLI_URL="https://cassiozirpoli.com.br/ranking-da-cbf-em-2027-traz-o-bahia-em-8o-lugar-e-seis-clubes-do-nordeste-no-top-30/"
OUT="ranking-cbf.json"
NEWS_RSS="https://news.google.com/rss/search?q=Ranking+CBF+2027&hl=pt-BR&gl=BR&ceid=BR:pt-419"
HEADERS={"User-Agent":"Mozilla/5.0 (compatible; Vascaíno1898RankingBot/1.0)"}
STATES=set("AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split())
STATE_OVERRIDES={
    "santa catarina":"SC","guapore":"RO","ivinhema":"MS","tirol cefat":"CE",
    "velo clube":"SP","araguaina":"TO","iape":"MA","laguna":"RN",
    "monte roraima":"RR","piaui":"PI","serra branca":"PB",
    "abecat ouvidorense":"GO","blumenau":"SC","decisao":"PE",
    "inhumas":"GO","noroeste":"SP","betim":"MG","bare":"RR","pantanal":"MS"
}

def get(url):
    r=requests.get(url,headers=HEADERS,timeout=35); r.raise_for_status(); return r

def norm(value):
    value=unicodedata.normalize("NFKD",str(value or "")).encode("ascii","ignore").decode().lower()
    value=re.sub(r"[^a-z0-9]+"," ",value).strip()
    aliases={"vasco da gama":"vasco","red bull bragantino":"bragantino","bragantino":"bragantino","sao bernardo fc":"sao bernardo"}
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

def parse_official_api():
    url="https://api.classificacaogeral.com.br/v1/rankings/cbf/2026"
    payload=get(url).json()
    rows=payload.get("rows")
    if not isinstance(rows,list) or len(rows)<230:
        raise RuntimeError(f"Transcrição estruturada do RNC 2026 incompleta: {len(rows) if isinstance(rows,list) else 'sem rows'} clubes")
    clubs={}
    for row in rows:
        name=str(row.get("name") or "").strip()
        state=str(row.get("federation") or row.get("state") or "").strip().upper()
        if state not in STATES:
            suffix=re.match(r"^(.*?)(?:\s+|/)([A-Z]{2})$",name)
            if suffix and suffix.group(2) in STATES:
                name,state=suffix.group(1).strip(),suffix.group(2)
        rank=number(row.get("rank") or row.get("position"))
        points=number(row.get("points"))
        if name and rank and points:
            clubs[(norm(name),state)]={"rank":rank,"points":points,"name":name,"state":state}
    if len(clubs)<230:
        raise RuntimeError(f"RNC 2026 estruturado incompleto após normalização: {len(clubs)} clubes")
    return clubs,payload

def parse_projection():
    response=get(PROJECTION_API_URL)
    payload=response.json()
    rows=payload.get("rows")
    if not isinstance(rows,list) or len(rows)<200:
        raise RuntimeError(f"API de projeção incompleta: {len(rows) if isinstance(rows,list) else 'sem rows'} clubes")
    out=[]
    for row in rows:
        name=str(row.get("name") or "").strip()
        state=str(row.get("federation") or row.get("state") or "").strip().upper()
        rank=number(row.get("rank") or row.get("position"))
        points=number(row.get("points"))
        if state not in STATES:
            suffix=re.match(r"^(.*?)(?:\s+|/)([A-Z]{2})$",name)
            if suffix and suffix.group(2) in STATES:
                name,state=suffix.group(1).strip(),suffix.group(2)
        if state not in STATES:
            state=STATE_OVERRIDES.get(norm(name),"")
        if norm(name)=="primavera":
            state="MT" if points==380 else "SP" if points==125 else state
        if not name or not rank or not points:
            continue
        out.append({
            "name":name,
            "state":state,
            "rank2027":rank,
            "points2027":points,
            "provisional":bool(row.get("provisional")),
            "officialRank2026":number(row.get("officialRank")) or None,
            "logo":row.get("logo")
        })
    if len(out)<200:
        raise RuntimeError(f"Projeção incompleta após normalização: {len(out)} clubes")
    out.sort(key=lambda c:(c["rank2027"],c["name"]))
    if len({(norm(c["name"]),c["state"]) for c in out})!=len(out):
        raise RuntimeError("A projeção contém clubes duplicados após normalização")
    return out,payload

def collect_google_news(now):
    queries={
        "google":"Ranking CBF 2027",
        "ge":"site:ge.globo.com ranking CBF 2027",
        "espn":"site:espn.com.br ranking CBF 2027",
        "cassioZirpoli":"site:cassiozirpoli.com.br ranking CBF 2027"
    }
    result={}
    for source,query in queries.items():
        url="https://news.google.com/rss/search?q="+quote(query)+"&hl=pt-BR&gl=BR&ceid=BR:pt-419"
        try:
            root=ET.fromstring(get(url).content)
            items=[]
            for item in root.findall(".//item")[:15]:
                items.append({
                    "title":item.findtext("title",""),
                    "url":item.findtext("link",""),
                    "published":item.findtext("pubDate","")
                })
            result[source]={"url":url,"checkedAt":now.isoformat(timespec="minutes"),"items":items}
        except Exception as exc:
            result[source]={"url":url,"checkedAt":now.isoformat(timespec="minutes"),"error":str(exc),"items":[]}
    return result

def main():
    projection,projection_meta=parse_projection()
    current_projection_meta=projection_meta
    previous=None
    try:
        with open(OUT,encoding="utf-8") as previous_file:
            previous=json.load(previous_file)
    except Exception:
        previous=None
    ranking_status="projecao"
    official2027_meta=None
    ranking_meta=projection_meta
    if previous and previous.get("status")=="oficial" and previous.get("official2027") and len(previous.get("clubs",[]))>=200:
        projection=[{
            "name":c["name"],"state":c.get("state",""),"rank2027":c["rank2027"],
            "points2027":c["points2027"],"provisional":c.get("provisional",False),
            "officialRank2026":c.get("rank2026"),"logo":c.get("logo")
        } for c in previous["clubs"]]
        ranking_status="oficial"
        official2027_meta=previous["official2027"]
        ranking_meta=previous.get("projection2027") or projection_meta
    pdf_official=parse_official_pdf(get(OFFICIAL_PDF).content)
    official,official_meta=parse_official_api()
    common=set(pdf_official)&set(official)
    pdf_mismatches=[{"name":pdf_official[k]["name"],"state":k[1],"pdfRank":pdf_official[k]["rank"],"apiRank":official[k]["rank"],"pdfPoints":pdf_official[k]["points"],"apiPoints":official[k]["points"]} for k in common if pdf_official[k]["rank"]!=official[k]["rank"] or pdf_official[k]["points"]!=official[k]["points"]]
    if pdf_mismatches:
        raise RuntimeError("Divergência entre o PDF oficial CBF 2026 e a transcrição estruturada: "+json.dumps(pdf_mismatches[:5],ensure_ascii=False))
    now=datetime.now(ZoneInfo("America/Sao_Paulo"))
    news=collect_google_news(now)
    def safe_page(url):
        try:
            response=get(url)
            return response,{"url":url,"checkedAt":now.isoformat(timespec="minutes"),"httpStatus":response.status_code,"title":BeautifulSoup(response.text,"lxml").title.get_text(" ",strip=True) if BeautifulSoup(response.text,"lxml").title else None}
        except Exception as exc:
            return None,{"url":url,"checkedAt":now.isoformat(timespec="minutes"),"error":str(exc)}
    ranking_site,ranking_check=safe_page(RANKING_CBF_URL)
    cbf_page,cbf_check=safe_page(CBF_URL)
    projection_page,projection_check=safe_page(PROJECTION_URL)
    cassio_page,cassio_check=safe_page(CASSIO_ZIRPOLI_URL)
    cassio_check['validation']='pending_content_review'
    def page_title(soup):
        return soup.title.get_text(" ",strip=True) if soup.title else None

    clubs=[]
    unmatched=[]
    for c in projection:
        base=official.get((norm(c["name"]),c["state"]))
        if not base and c.get("officialRank2026") is not None:
            candidates=[v for v in official.values() if v["rank"]==c["officialRank2026"] and (not c["state"] or v["state"]==c["state"])]
            if candidates:
                base=max(candidates,key=lambda v:SequenceMatcher(None,norm(c["name"]),norm(v["name"])).ratio())
                if SequenceMatcher(None,norm(c["name"]),norm(base["name"])).ratio()<0.45:
                    base=None
        if not base and c["state"]:
            candidates=[v for (n,uf),v in official.items() if uf==c["state"] and (n in norm(c["name"]) or norm(c["name"]) in n)]
            if len(candidates)==1:
                base=candidates[0]
        old_rank=base["rank"] if base else c.get("officialRank2026")
        old_points=base["points"] if base else None
        if not base:
            unmatched.append({"name":c["name"],"state":c["state"],"officialRank2026":old_rank})
        clubs.append({
            "name":c["name"],
            "state":c["state"],
            "rank2026":old_rank,
            "points2026":old_points,
            "rank2027":c["rank2027"],
            "points2027":c["points2027"],
            "positionGain":old_rank-c["rank2027"] if old_rank is not None else None,
            "pointsGain":c["points2027"]-old_points if old_points is not None else None,
            "provisional":c["provisional"],
            "logo":c.get("logo")
        })
    clubs.sort(key=lambda c:(c["rank2027"],c["name"]))
    vasco=next((c for c in clubs if norm(c["name"])=="vasco" and c["state"]=="RJ"),None)
    if not vasco:
        raise RuntimeError("Vasco/RJ não encontrado na projeção")
    if len(clubs)!=len(projection):
        raise RuntimeError("A quantidade de clubes mudou durante o processamento")

    audit=projection_meta.get("audit") or {}
    if audit and audit.get("matched") is not None and audit.get("total") is not None:
        if audit.get("matched")!=audit.get("total") or audit.get("extra"):
            raise RuntimeError("A auditoria histórica da projeção não está integralmente conciliada")

    data={
      "title":"Ranking Nacional de Clubes — "+("oficial 2027" if ranking_status=="oficial" else "projeção 2027"),
      "updatedAt":now.isoformat(timespec="minutes"),
      "status":ranking_status,
      "totalClubs":len(clubs),
      "loadedClubs":len(clubs),
      "official2026":{"url":OFFICIAL_PDF,"published":"2025-12-23","source":"CBF","clubsParsed":len(official),"pdfRowsParsed":len(pdf_official),"structuredRows":len(official),"pdfCrossCheckRows":len(common),"pdfMismatches":len(pdf_mismatches)},
      "official2027":official2027_meta,
      "projection2027":{
        "url":official2027_meta.get("url") if official2027_meta else PROJECTION_URL,
        "apiUrl":PROJECTION_API_URL,
        "lastCalculation":ranking_meta.get("lastCalculation") or ranking_meta.get("publishedAt") or projection_meta.get("publishedAt"),
        "scoresCheckedAt":projection_meta.get("scoresCheckedAt"),
        "live":projection_meta.get("live"),
        "kind":"official" if ranking_status=="oficial" else projection_meta.get("kind"),
        "method":"Ranking oficial 2027 publicado pela CBF." if ranking_status=="oficial" else "Projeção não oficial do RNC com período 2022–2026 e pesos anuais de 1 a 5; considera as posições e fases disponíveis, sem antecipar resultados futuros."
      },
      "projectionAudit":audit,
      "coverage":projection_meta.get("coverage",[]),
      "sourceChecks":{
        "cbf":{**cbf_check,"official2027Published":ranking_status=="oficial","official2027Pdf":official2027_meta.get("url") if official2027_meta else None},
        "rankingCbf":ranking_check,
        "classificacaoGeral":{**projection_check,"apiUrl":PROJECTION_API_URL,"publishedAt":current_projection_meta.get("publishedAt")},
        "cassioZirpoli":cassio_check,
        "googleNews":news
      },
      "pressSources":{
        "cassioZirpoli":CASSIO_ZIRPOLI_URL,
        "ge":"https://ge.globo.com/",
        "espn":"https://www.espn.com.br/futebol/",
        "googleNews":"https://news.google.com/search?q=ranking%20CBF%202027&hl=pt-BR&gl=BR&ceid=BR%3Apt-419"
      },
      "unmatchedOfficial2026":unmatched,
      "clubs":clubs
    }
    with open(OUT,"w",encoding="utf-8") as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
        f.write("\n")
    print(
      f"Atualizado: {len(clubs)} clubes; baseline oficial {len(official)} clubes; "
      f"Vasco {vasco['rank2027']}º / {vasco['points2027']} pts; "
      f"variação {vasco['positionGain']} posições e {vasco['pointsGain']} pontos; "
      f"sem correspondência oficial: {len(unmatched)}."
    )

if __name__=="__main__": main()
