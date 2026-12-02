const PAGES_BASE = "https://vascaino-arch.github.io/vasco-brasileirao-2026/";
const GITHUB_RAW_BASE = "https://raw.githubusercontent.com/vascaino-arch/vasco-brasileirao-2026/main/";
const rawUrl = (year,base=GITHUB_RAW_BASE) => base + (year===2026?"data.json":"temporadas/"+year+".json");
const cacheKey = year => "data-"+year+".json";
const WORKER_VERSION = "live-2026-12-02-v4";

async function fetchBaseData(year,now=new Date()){
  const targets=[
    {source:"GitHub Pages",url:rawUrl(year,PAGES_BASE)},
    {source:"GitHub raw",url:rawUrl(year,GITHUB_RAW_BASE)}
  ];
  const results=await Promise.all(targets.map(async target=>{
    try{
      const response=await fetch(target.url+"?v="+now.getTime(),{
        headers:{"Accept":"application/json"},
        cache:"no-store",
        signal:AbortSignal.timeout(7000)
      });
      if(!response.ok)throw new Error("HTTP "+response.status);
      const data=await response.json();
      if(Number(data.season)!==year)throw new Error("Temporada incompatível");
      return {source:target.source,data};
    }catch(error){
      return {source:target.source,error:String(error.message||error).slice(0,120)};
    }
  }));
  const valid=results.filter(item=>item.data);
  if(!valid.length)throw new Error("Pages e GitHub raw indisponíveis: "+results.map(x=>x.source+": "+(x.error||"sem resposta")).join("; "));
  valid.sort((a,b)=>(Date.parse(b.data.updated)||0)-(Date.parse(a.data.updated)||0));
  return {
    data:valid[0].data,
    source:valid[0].source,
    sources:valid.map(item=>({source:item.source,updated:item.data.updated||null})),
    errors:results.filter(item=>item.error).map(item=>({source:item.source,error:item.error}))
  };
}
const FAST_SCORE_SECONDS = 10;
function activeYear(now=new Date()){const p=dateParts(now);return Math.max(2026,+p.year-(+p.month===1&&+p.day<10?1:0));}
const LIVE = new Set(["live", "paused", "suspended", "interrupted"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store, max-age=0"
};

function jsonResponse(value, status) {
  return new Response(JSON.stringify(value), {
    status: status || 200,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" }
  });
}

function normalize(value) {
  return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function resolverFor(data) {
  const names = new Map();
  const table = data.rounds?.[String(data.latestComplete)]?.table || [];
  for (const item of table) names.set(normalize(item.team), item.team);
  for(const round of Object.values(data.rounds||{}))for(const m of round.matches||[])for(const n of [m.home,m.away])if(n)names.set(normalize(n),n);
  const aliases = {
    vascodagama: "Vasco", vascodagamasaf: "Vasco",
    redbullbragantino: "Bragantino", rbbragantino: "Bragantino",
    atleticomineiro: "Atlético-MG", atleticomg: "Atlético-MG", clubatleticomineiro: "Atlético-MG",
    atleticopr: "Athletico-PR", athleticoparanaense: "Athletico-PR",
    botafogorj: "Botafogo", botafogofr: "Botafogo",
    gremioportoalegrense: "Grêmio", gremiofbpa: "Grêmio",
    santosfc: "Santos", esporteclubebahia: "Bahia", ecbahia: "Bahia",
    ecvitoria: "Vitória", clubedoremo: "Remo", mirassolfc: "Mirassol",
    associacaochapecoensedefutebol: "Chapecoense", fluminensefc: "Fluminense",
    cruzeiroec: "Cruzeiro", cruzeiroesporteclube: "Cruzeiro",
    crflamengo: "Flamengo", clubederegatasflamengo: "Flamengo",
    sepalmeiras: "Palmeiras", saopaulofc: "São Paulo", saopaulofutebolclube: "São Paulo",
    coritibasaf: "Coritiba", coritibafc: "Coritiba",
    sccorinthianspaulista: "Corinthians", corinthianspaulista: "Corinthians"
  };
  for (const [alias, canonical] of Object.entries(aliases)) names.set(alias, canonical);
  return function resolve(name) { return names.get(normalize(name)) || null; };
}

function dateParts(now) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(now);
  const values = {};
  for (const part of parts) values[part.type] = part.value;
  return values;
}

function shiftDate(isoDate, days) {
  const date = new Date(isoDate + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function kickoffMillis(value) {
  const iso=String(value||"");if(/^\d{4}-\d{2}-\d{2}T/.test(iso)){const t=Date.parse(iso);return Number.isFinite(t)?t:null;}
  const match = String(value || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!match) return null;
  const day = Number(match[1]), month = Number(match[2]), year = Number(match[3]);
  const hour = Number(match[4] || 20), minute = Number(match[5] || 0);
  // Horário oficial do calendário: Brasília (UTC-3).
  return Date.UTC(year, month - 1, day, hour + 3, minute);
}

function hasMatchWindow(data, now) {
  const current = now.getTime();
  for (const round of Object.values(data.rounds || {})) {
    for (const match of round.matches || []) {
      const kickoff = kickoffMillis(match.kickoff||match.date);
      if (kickoff && current >= kickoff - 30 * 60000 && current <= kickoff + 150 * 60000) return true;
      if (LIVE.has(match.status) && match.lastSeenAt) {
        const age = current - Date.parse(match.lastSeenAt);
        if (Number.isFinite(age) && age >= 0 && age < 6 * 60 * 60000) return true;
      }
    }
  }
  return false;
}

function key(home, away) { return home + "|" + away; }

async function getJson(url, headers, timeoutMs=5000) {
  const response = await fetch(url, {
    headers: headers || {},
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) throw new Error("HTTP " + response.status + " em " + url);
  return await response.json();
}

async function readEspn(resolve, now, fast=false) {
  const local = dateParts(now).year + "-" + dateParts(now).month + "-" + dateParts(now).day;
  const utc = now.toISOString().slice(0, 10);
  const dates = Array.from(new Set(fast?[local]:[local, utc])).map(value => value.replace(/-/g, ""));
  const found = new Map();
  const issues = [];
  let successful = 0;

  for (const date of dates) {
    const url = "https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?dates=" + date;
    try {
      const feed = await getJson(url, { "Accept": "application/json" }, fast?2000:5000);
      successful++;
      for (const event of feed.events || []) {
        for (const competition of event.competitions || []) {
          const status = competition.status || event.status || {};
          const type = status.type || {};
          const state = type.state;
          const completed = type.completed === true || state === "post";
          const inProgress = state === "in" && !completed;
          if (!completed && !inProgress) continue;

          const detail = String(type.shortDetail || type.detail || status.displayClock || "");
          const paused = inProgress && /half|interval|halftime/i.test(detail);
          const sides = {};
          for (const competitor of competition.competitors || []) {
            const object = competitor.team || {};
            const name = resolve(object.displayName || object.shortDisplayName || object.name || object.location || "");
            const score = String(competitor.score == null ? "" : competitor.score);
            if (name && /^\d+$/.test(score)) sides[competitor.homeAway] = { team: name, score: Number(score) };
          }
          if (!sides.home || !sides.away) continue;

          const home = sides.home.team, away = sides.away.team;
          const clock = paused ? "INTERVALO" : String(status.displayClock || type.shortDetail || type.detail || "");
          found.set(key(home, away), {
            home, away, h: sides.home.score, a: sides.away.score,
            status: completed ? "complete" : paused ? "paused" : "live",
            minute: clock.slice(0, 40), source: "ESPN"
          });
        }
      }
    } catch (error) {
      issues.push(String(error.message || error).slice(0, 130));
    }
  }

  return {
    matches: found,
    health: {
      configured: true,
      ok: successful > 0,
      matches: found.size,
      message: successful > 0 ? "Consulta pública concluída" : (issues.join("; ") || "ESPN indisponível")
    }
  };
}

async function readFootballData(resolve, token, now, year) {
  if (!token) {
    return {
      matches: new Map(),
      health: { configured: false, ok: false, matches: 0, message: "Token FOOTBALL_DATA_TOKEN não configurado no Cloudflare" }
    };
  }

  const today = dateParts(now);
  const localDate = today.year + "-" + today.month + "-" + today.day;
  const from = shiftDate(localDate, -1);
  const to = shiftDate(localDate, 1);
  const url = "https://api.football-data.org/v4/competitions/BSA/matches?season=" + year + "&dateFrom=" + from + "&dateTo=" + to + "&limit=500";
  const payload = await getJson(url, { "X-Auth-Token": token, "X-Unfold-Goals": "true" });
  if (payload.message) throw new Error(String(payload.message).slice(0, 150));

  const found = new Map();
  for (const item of payload.matches || []) {
    const home = resolve((item.homeTeam || {}).name || (item.homeTeam || {}).shortName || "");
    const away = resolve((item.awayTeam || {}).name || (item.awayTeam || {}).shortName || "");
    if (!home || !away) continue;

    const rawStatus = item.status || "";
    const status = {
      FINISHED: "complete", IN_PLAY: "live", LIVE: "live", PAUSED: "paused",
      SUSPENDED: "suspended", POSTPONED: "postponed", CANCELLED: "cancelled"
    }[rawStatus] || "scheduled";

    const score = item.score || {};
    let homeGoals = null, awayGoals = null;
    if (status === "complete") {
      const full = score.fullTime || score.regularTime || {};
      homeGoals = full.home ?? full.homeTeam;
      awayGoals = full.away ?? full.awayTeam;
    } else if (LIVE.has(status)) {
      if (Array.isArray(item.goals)) {
        homeGoals = item.goals.filter(goal => resolve((goal.team || {}).name || "") === home).length;
        awayGoals = item.goals.filter(goal => resolve((goal.team || {}).name || "") === away).length;
      } else {
        const full = score.fullTime || {};
        homeGoals = full.home ?? full.homeTeam;
        awayGoals = full.away ?? full.awayTeam;
      }
    }
    if (status === "scheduled" || status === "postponed" || status === "cancelled") continue;

    const minute = item.minute;
    const injury = item.injuryTime;
    const clock = status === "paused" ? "INTERVALO" :
      (minute != null && injury != null ? String(minute) + "+" + String(injury) + "'" :
      minute != null ? String(minute) + "'" : "");

    found.set(key(home, away), {
      home, away, h: homeGoals, a: awayGoals, status,
      minute: clock, source: "football-data.org"
    });
  }

  return {
    matches: found,
    health: {
      configured: true, ok: true, matches: found.size,
      message: found.size ? "Consulta documentada concluída" : "Nenhuma partida retornada no intervalo"
    }
  };
}

async function readApiFootball(resolve,token,now,year){
 const health={configured:!!token,ok:null,matches:0,message:token?"Consulta limitada para preservar cota":"Chave API_FOOTBALL_KEY não configurada no Cloudflare"};
 if(!token)return {matches:new Map(),health};
 const p=dateParts(now),date=p.year+"-"+p.month+"-"+p.day;
 const payload=await getJson("https://v3.football.api-sports.io/fixtures?league=71&season="+year+"&date="+date+"&timezone=America%2FSao_Paulo",{"x-apisports-key":token});
 if(payload.errors&&Object.keys(payload.errors).length)throw Error("API-Football retornou erro ou limite");
 const matches=new Map();
 for(const item of payload.response||[]){
  const home=resolve(item.teams?.home?.name),away=resolve(item.teams?.away?.name);
  if(!home||!away)continue;
  const st=item.fixture?.status||{},status={FT:"complete",AET:"complete",PEN:"complete","1H":"live","2H":"live",LIVE:"live",HT:"paused",SUSP:"suspended",INT:"interrupted"}[st.short];
  if(!status)continue;
  const minute=status==="paused"?"INTERVALO":st.elapsed==null?"":String(st.elapsed)+(st.extra?"+"+st.extra:"")+"'";
  matches.set(key(home,away),{home,away,h:item.goals?.home,a:item.goals?.away,status,minute,source:"API-Football"});
 }
 return {matches,health:{configured:true,ok:true,matches:matches.size,message:"Consulta de contingência concluída"}};
}
function unique(values) { return Array.from(new Set(values.filter(Boolean))); }
function hasScore(match) { return Number.isInteger(match.h) && Number.isInteger(match.a); }

function reconcile(base, observations, nowIso) {
  const finals = observations.filter(item => item.status === "complete" && hasScore(item));
  const active = observations.filter(item => LIVE.has(item.status));

  if (base.status === "complete" && hasScore(base) && active.length) {
    const wrong = active.filter(item => hasScore(item) && (item.h !== base.h || item.a !== base.a));
    if (wrong.length) return { ...base, conflict: true, conflictingSources: unique(wrong.map(item => item.source)) };
    return base;
  }

  if (finals.length) {
    const groups = new Map();
    for (const item of finals) {
      const score = item.h + "-" + item.a;
      if (!groups.has(score)) groups.set(score, []);
      groups.get(score).push(item);
    }
    const ranked = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
    if (ranked.length === 1) {
      const score = ranked[0][0].split("-").map(Number);
      const items = ranked[0][1];
      const existingFinal = base.status === "complete" && hasScore(base);
      if (existingFinal && (base.h !== score[0] || base.a !== score[1]) && items.length < 2) {
        return { ...base, conflict: true, conflictingSources: unique(items.map(item => item.source)) };
      }
      const previousSources = existingFinal && base.h === score[0] && base.a === score[1]
        ? (Array.isArray(base.sources) ? base.sources : ["Rodada a Rodada"]) : [];
      const sources = unique(previousSources.concat(items.map(item => item.source)));
      const chosen = items[0];
      if (!existingFinal && sources.length < 2) {
        return {
          ...base, ...chosen, h: score[0], a: score[1],
          status: "awaiting_confirmation", sources, consensus: sources.length,
          unconfirmed: true, conflict: false, lastSeenAt: nowIso
        };
      }
      return {
        ...base, ...chosen, h: score[0], a: score[1],
        status: "complete", sources, consensus: sources.length,
        unconfirmed: sources.length < 2, conflict: false, lastSeenAt: nowIso
      };
    }

    const winner = ranked[0];
    if (winner[1].length >= 2) {
      const score = winner[0].split("-").map(Number);
      const losing = ranked.slice(1).flatMap(group => group[1].map(item => item.source));
      return {
        ...base, ...winner[1][0], h: score[0], a: score[1],
        status: "complete", sources: unique(winner[1].map(item => item.source)),
        consensus: unique(winner[1].map(item => item.source)).length,
        conflict: true, conflictingSources: unique(losing), lastSeenAt: nowIso
      };
    }
    return {
      ...base, status: "conflict", h: null, a: null, conflict: true,
      sources: unique(finals.map(item => item.source)),
      conflictingSources: unique(finals.map(item => item.source)), lastSeenAt: nowIso
    };
  }

  if (active.length) {
    const state = active.some(item => item.status === "live") ? "live" :
      active.some(item => item.status === "paused") ? "paused" :
      active.some(item => item.status === "suspended") ? "suspended" : "interrupted";
    const groups = new Map();
    for (const item of active) {
      if (!hasScore(item)) continue;
      const score = item.h + "-" + item.a;
      if (!groups.has(score)) groups.set(score, []);
      groups.get(score).push(item);
    }
    const allSources = unique(active.map(item => item.source));
    if (!groups.size) {
      return { ...base, ...active[0], h: null, a: null, status: state, sources: allSources, consensus: 0, unconfirmed: true, lastSeenAt: nowIso };
    }
    const ranked = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);
    if (ranked.length > 1 && ranked[0][1].length < 2) {
      return {
        ...base, status: state, h: null, a: null, conflict: true,
        sources: allSources, conflictingSources: allSources, minute: "PLACAR EM CONFERÊNCIA",
        lastSeenAt: nowIso
      };
    }
    const score = ranked[0][0].split("-").map(Number);
    const chosen = ranked[0][1];
    const sources = unique(chosen.map(item => item.source));
    const losing = ranked.slice(1).flatMap(group => group[1].map(item => item.source));
    return {
      ...base, ...chosen[0], h: score[0], a: score[1], status: state,
      sources, consensus: sources.length, unconfirmed: sources.length < 2,
      conflict: ranked.length > 1, conflictingSources: unique(losing), lastSeenAt: nowIso
    };
  }

  return base;
}

function preserveRecentLive(cached, base, now) {
  for (const [roundNumber, cachedRound] of Object.entries(cached.rounds || {})) {
    const targetRound = base.rounds && base.rounds[roundNumber];
    if (!targetRound) continue;
    for (const oldMatch of cachedRound.matches || []) {
      if (!oldMatch.lastSeenAt) continue;
      const age = now.getTime() - Date.parse(oldMatch.lastSeenAt);
      if (!Number.isFinite(age) || age > 10 * 60000 || age < 0) continue;
      const keep = LIVE.has(oldMatch.status) || oldMatch.status === "awaiting_confirmation" ||
        oldMatch.status === "conflict" || (oldMatch.status === "complete" && oldMatch.consensus >= 2);
      if (!keep) continue;
      const target = (targetRound.matches || []).find(item => item.home === oldMatch.home && item.away === oldMatch.away);
      if (!target) continue;
      if (target.status === "complete" && hasScore(target) && target.consensus >= 2) continue;
      Object.assign(target, oldMatch);
    }
  }
  return base;
}

async function refresh(env) {
  const now = new Date();
  const nowIso = now.toISOString();
  const year=activeYear(now),kvKey=cacheKey(year);
  const baseInfo=await fetchBaseData(year,now);
  const baseData=baseInfo.data;
  const cachedText = await env.LIVE_CACHE.get(kvKey, { cacheTtl: 30 });
  const cachedData = cachedText ? JSON.parse(cachedText) : null;
  let data = baseData;
  if(cachedData&&Number(cachedData.season)===year)data=preserveRecentLive(cachedData,baseData,now);

  let changed = false;
  let apiHealth=data.providers?.api_football||{configured:!!env.API_FOOTBALL_KEY,ok:null,matches:0,message:"Aguardando janela de partidas"};
  const resolve = resolverFor(data);
  const inWindow = hasMatchWindow(data, now);
  if(cachedText&&!inWindow&&now.getUTCMinutes()%5!==0)return;
  let espnHealth = data.providers && data.providers.espn || { configured: true, ok: null, matches: 0, message: "Fora da janela de partidas" };
  let footballHealth = data.providers && data.providers.football_data || { configured: false, ok: false, matches: 0, message: "Token não configurado" };

  if (inWindow) {
    let espn = { matches: new Map(), health: { configured: true, ok: false, matches: 0, message: "ESPN indisponível" } };
    let football = { matches: new Map(), health: footballHealth };
    let api={matches:new Map(),health:apiHealth};
    await Promise.all([
      (async()=>{try{espn=await readEspn(resolve,now);}catch(error){espn.health={configured:true,ok:false,matches:0,message:String(error.message||error).slice(0,140)};}})(),
      (async()=>{try{football=await readFootballData(resolve,env.FOOTBALL_DATA_TOKEN||"",now,year);}catch(error){football.health={configured:!!env.FOOTBALL_DATA_TOKEN,ok:false,matches:0,message:String(error.message||error).slice(0,140)};}})(),
      (async()=>{if(now.getUTCMinutes()%30!==0)return;try{api=await readApiFootball(resolve,env.API_FOOTBALL_KEY||"",now,year);}catch(error){api.health={configured:!!env.API_FOOTBALL_KEY,ok:false,matches:0,message:String(error.message||error).slice(0,140)};}})()
    ]);
    apiHealth=api.health;
    espnHealth = espn.health;
    footballHealth = football.health;

    for (const round of Object.values(data.rounds || {})) {
      for (const match of round.matches || []) {
        const observations = [];
        const matchKey = key(match.home, match.away);
        if (espn.matches.has(matchKey)) observations.push(espn.matches.get(matchKey));
        if (football.matches.has(matchKey)) observations.push(football.matches.get(matchKey));
        if (api.matches.has(matchKey)) observations.push(api.matches.get(matchKey));

        if (observations.length) {
          const next = reconcile(match, observations, nowIso);
          if (JSON.stringify(next) !== JSON.stringify(match)) {
            Object.assign(match, next);
            changed = true;
          }
        } else if (LIVE.has(match.status) && match.lastSeenAt) {
          const age = now.getTime() - Date.parse(match.lastSeenAt);
          if (Number.isFinite(age) && age > 5 * 60000 && match.status !== "stale") {
            match.status = "stale";
            match.stale = true;
            match.minute = "Sem atualização há mais de 5 min";
            changed = true;
          }
        }
      }
    }

    data.providers = data.providers || {};
    data.providers.espn = espnHealth;
    data.providers.football_data = footballHealth;
    data.providers.api_football=apiHealth;
    data.providers.liveMode = {
      configured: true, ok: espnHealth.ok === true || footballHealth.ok === true || apiHealth.ok===true,
      matches: (espnHealth.matches || 0) + (footballHealth.matches || 0),
      message: "Consulta ao vivo programada a cada 1 minuto"
    };
    data.providers.activeCount = ["archive", "espn", "football_data", "api_football"].filter(name => data.providers[name] && data.providers[name].ok === true).length;

    const activeMatches = Object.values(data.rounds || {}).flatMap(round => round.matches || []).filter(match => LIVE.has(match.status)).length;
    data.liveSync = {
      provider: "Cloudflare Workers Cron",
      intervalSeconds: 60,
      checkedAt: nowIso,
      activeMatches: activeMatches,
      espn: espnHealth,
      footballData: footballHealth, apiFootball:apiHealth
    };
  } else {
    for (const round of Object.values(data.rounds || {})) {
      for (const match of round.matches || []) {
        if (LIVE.has(match.status) && match.lastSeenAt) {
          const age = now.getTime() - Date.parse(match.lastSeenAt);
          if (Number.isFinite(age) && age > 5 * 60000) {
            match.status = "stale";
            match.stale = true;
            match.minute = "Sem atualização há mais de 5 min";
            changed = true;
          }
        }
      }
    }
  }

  if (changed) data.updated = nowIso;
  data.checked = nowIso;

  if(!inWindow)data.liveSync={provider:"Cloudflare Workers Cron",intervalSeconds:300,checkedAt:nowIso,activeMatches:0};
  data.liveSync.baseSource=baseInfo.source;
  data.liveSync.baseUpdatedAt=baseData.updated||null;
  data.liveSync.baseSources=baseInfo.sources;
  const serialized = JSON.stringify(data);
  if (serialized !== cachedText) {
    await env.LIVE_CACHE.put(kvKey, serialized, { expirationTtl: 60 * 60 * 24 * 30 });
  }
  console.log("Vascaíno 1898 live refresh", { inWindow, changed, updated: data.updated, baseSource:baseInfo.source, baseUpdatedAt:baseData.updated||null });
}

// Fast, provisional ESPN observations; never write these to KV.
function fastEligible(round, match, now) {
  if(round.status==="complete" || match.status==="complete" || match.status==="awaiting_confirmation" || match.conflict)return false;
  const kickoff=kickoffMillis(match.kickoff||match.date);
  const time=now.getTime();
  return !!kickoff && time>=kickoff-15*60000 && time<=kickoff+180*60000;
}

function applyFastScores(data, packet, now) {
  const observed=Date.parse(packet.observedAt);
  if(!packet.ok||!Number.isFinite(observed)||observed>now.getTime()||now.getTime()-observed>FAST_SCORE_SECONDS*1000+2000)return false;
  const observations=new Map(packet.matches.map(m=>[key(m.home,m.away),m]));
  let changed=false;
  for(const round of Object.values(data.rounds||{}))for(const match of round.matches||[]){
    if(!fastEligible(round,match,now))continue;
    const item=observations.get(key(match.home,match.away));
    if(!item||!hasScore(item)||item.h<0||item.a<0||!LIVE.has(item.status)&&item.status!=="complete")continue;
    if(observed<=Math.max(Date.parse(match.lastSeenAt)||0,Date.parse(data.liveSync?.checkedAt)||0))continue;
    // A single fast observation must not erase corroboration on unchanged scores.
    if(match.h===item.h&&match.a===item.a&&match.status===item.status&&match.consensus>=2)continue;
    const next=reconcile(match,[item],packet.observedAt);
    Object.assign(match,next);
    if(round.status==="future")round.status="partial";
    changed=true;
  }
  if(changed && observed>(Date.parse(data.updated)||0))data.updated=packet.observedAt;
  return changed;
}

async function fastSnapshot(cached, request, year, now) {
  const data=JSON.parse(cached);
  if(Number(data.season)!==year||!Object.values(data.rounds||{}).some(round=>(round.matches||[]).some(match=>fastEligible(round,match,now))))return cached;
  const cache=caches.default;
  const local=dateParts(now);
  const cacheUrl=new URL("/__internal-fast-scores-v3",request.url);
  cacheUrl.search="?season="+year+"&day="+local.year+local.month+local.day;
  const cacheRequest=new Request(cacheUrl.toString(),{method:"GET"});
  let packet;
  const hit=await cache.match(cacheRequest);
  if(hit)packet=await hit.json();
  else{
    const observedAt=new Date().toISOString();
    const feed=await readEspn(resolverFor(data),now,true);
    packet={observedAt,ok:feed.health.ok===true,matches:[...feed.matches.values()]};
    // Cache the small observation packet, including short error backoff. No shared KV writes.
    await cache.put(cacheRequest,new Response(JSON.stringify(packet),{headers:{"Content-Type":"application/json","Cache-Control":"public, max-age="+(packet.ok?FAST_SCORE_SECONDS:15)}})).catch(()=>{});
  }
  return applyFastScores(data,packet,new Date())?JSON.stringify(data):cached;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const year=Number(url.searchParams.get("season")||activeYear());
    if(!Number.isInteger(year)||year<2026||year>activeYear()+1)return jsonResponse({ok:false,error:"Temporada inválida"},400);
    const kvKey=cacheKey(year);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/health") {
      try {
        const cached = await env.LIVE_CACHE.get(kvKey, { cacheTtl: 30 });
        if (!cached) return jsonResponse({ ok: true, version:WORKER_VERSION, season:year, cache: "empty", message: "Aguardando a primeira execução do agendador" });
        const data = JSON.parse(cached);
        return jsonResponse({ ok: true, version:WORKER_VERSION, fastScoreSeconds:FAST_SCORE_SECONDS, season:year, updated: data.updated || null, checked:data.checked||null, liveSync: data.liveSync || null });
      } catch (error) {
        return jsonResponse({ ok: false, error: String(error.message || error) }, 500);
      }
    }

    if (url.pathname === "/data.json" || url.pathname === "/") {
      try {
        let cached = await env.LIVE_CACHE.get(kvKey, { cacheTtl: 30 });
        if (!cached) {
          const baseInfo=await fetchBaseData(year,new Date());
          cached=JSON.stringify(baseInfo.data);
        }
        if(year===activeYear()&&request.method==='GET'){
          try{cached=await fastSnapshot(cached,request,year,new Date());}catch(error){console.warn('Fast score fallback',String(error.message||error));}
        }
        return new Response(cached, {
          headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" }
        });
      } catch (error) {
        return jsonResponse({ ok: false, error: String(error.message || error) }, 500);
      }
    }

    return new Response("Not found", { status: 404, headers: CORS });
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(refresh(env).catch(error=>{console.error("Falha no refresh",String(error.message||error));throw error;}));
  }
};
