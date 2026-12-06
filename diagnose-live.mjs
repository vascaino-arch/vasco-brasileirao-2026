import {lookup} from 'node:dns/promises';
import {readFileSync,writeFileSync} from 'node:fs';
const worker='https://vascaino1898-live.juanpatrickmagalhaesazevedo.workers.dev';
const pages='https://vascaino-arch.github.io/vasco-brasileirao-2026';
const raw='https://raw.githubusercontent.com/vascaino-arch/vasco-brasileirao-2026/main';
const year=2026;
const stamp=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null};
const ageSeconds=(v,now=Date.now())=>stamp(v)===null?null:Math.round((now-stamp(v))/1000);
function officialRound(d){
 const finished=Object.entries(d?.rounds||{}).filter(([,r])=>r.status==='complete'&&r.table?.length).map(([n])=>+n);
 return Math.max(0,...finished);
}
function summarize(d,now=Date.now()){
 const rounds=d?.rounds||{},matches=Object.values(rounds).flatMap(r=>r.matches||[]);
 return {
  season:d?.season??null,updated:d?.updated??null,ageSeconds:ageSeconds(d?.updated,now),
  lastOfficial:officialRound(d),rounds:Object.keys(rounds).length,
  round37:(rounds[37]?.matches||[]).filter(m=>m.status==='complete'&&Number.isInteger(m.h)&&Number.isInteger(m.a)&&!m.conflict).length,
  round38:rounds[38]?.matches?.length??0,
  live:matches.filter(m=>['live','paused','interrupted'].includes(m.status)).length,
  conflicts:matches.filter(m=>m.conflict).length,
  heartbeat:d?.liveSync?.checkedAt??null,heartbeatAgeSeconds:ageSeconds(d?.liveSync?.checkedAt,now),
  provider:d?.liveSync?.provider??null,liveSyncPresent:!!d?.liveSync,
  baseSource:d?.liveSync?.baseSource??null,baseUpdatedAt:d?.liveSync?.baseUpdatedAt??null
 };
}
async function probeJson(label,url,kind){
 const t=performance.now();
 try{
  const response=await fetch(url,{cache:'no-store',headers:{Accept:'application/json',Origin:'https://vascaino-arch.github.io'},signal:AbortSignal.timeout(10000)});
  const body=await response.text();let json;try{json=JSON.parse(body)}catch{}
  return {label,url,ok:response.ok&&!!json,status:response.status,elapsedMs:Math.round(performance.now()-t),cors:response.headers.get('access-control-allow-origin'),cache:response.headers.get('cf-cache-status'),bytes:Buffer.byteLength(body),json,kind};
 }catch(e){return {label,url,ok:false,status:0,elapsedMs:Math.round(performance.now()-t),error:String(e.cause?.code||e.message||e),kind};}
}
async function probeText(label,url){
 const t=performance.now();
 try{
  const response=await fetch(url,{cache:'no-store',headers:{Accept:'text/html,application/javascript,*/*'},signal:AbortSignal.timeout(10000)});
  const body=await response.text();
  return {label,url,ok:response.ok&&body.length>0,status:response.status,elapsedMs:Math.round(performance.now()-t),bytes:Buffer.byteLength(body),text:body};
 }catch(e){return {label,url,ok:false,status:0,elapsedMs:Math.round(performance.now()-t),error:String(e.cause?.code||e.message||e)};}
}
function parsePageConfig(html,sw,workerSource){
 const poll=html.match(/LIVE_POLL_MS\s*=\s*(\d+)/);
 const preview=html.match(/match-preview\.js\?v=(\d+)/);
 const extras=html.match(/extras\.js\?v=(\d+)/);
 const cache=sw.match(/const CACHE\s*=\s*['"]([^'"]+)['"]/);
 const workerVersion=workerSource.match(/WORKER_VERSION\s*=\s*['"]([^'"]+)['"]/);
 const fast=workerSource.match(/FAST_SCORE_SECONDS\s*=\s*(\d+)/);
 return {livePollMs:poll?Number(poll[1]):null,matchPreviewVersion:preview?Number(preview[1]):null,extrasVersion:extras?Number(extras[1]):null,serviceWorkerCache:cache?.[1]||null,workerCodeVersion:workerVersion?.[1]||null,fastScoreSeconds:fast?Number(fast[1]):null};
}
function assess(health,remote,pagesData,rawData,pageConfig,expected,now=Date.now()){
 const findings=[];
 if(!health.ok)findings.push('Endpoint /health indisponível');
 if(!remote.ok)findings.push('Endpoint /data.json do Worker indisponível');
 if(!pagesData.ok)findings.push('data.json do GitHub Pages indisponível');
 if(!rawData.ok)findings.push('data.json do GitHub raw indisponível');
 if(health.ok&&health.json?.ok!==true)findings.push('Health retornou ok diferente de true');
 if(remote.ok){
  const d=remote.json;
  if(Number(d?.season)!==year||!d?.rounds||!Array.isArray(d.rounds[38]?.matches))findings.push('Estrutura ou temporada incompatível no Worker');
  if(!d?.liveSync?.checkedAt)findings.push('Sem heartbeat: não é possível comprovar execução do Cron pelo endpoint');
  if(ageSeconds(d?.liveSync?.checkedAt,now)!==null&&ageSeconds(d.liveSync.checkedAt,now)>360)findings.push('Heartbeat superior a 6 min: verificar Cron');
  if(!d?.rounds?.[37]||d.rounds[37].status!=='complete')findings.push('Worker ainda não contém R37 consolidada');
  if((d.rounds?.[38]?.matches||[]).length!==10)findings.push('Worker não contém as 10 partidas da R38');
  if(d?.liveSync?.checkedAt&&remote.cors!=='*'&&remote.cors!==pages.split('/').slice(0,3).join('/'))findings.push('CORS incompatível com o portal');
 }
 if(remote.ok&&pagesData.ok&&officialRound(remote.json)<officialRound(pagesData.json))findings.push('Worker está atrás da classificação oficial publicada no Pages');
 if(pagesData.ok&&rawData.ok&&stamp(pagesData.json?.updated)!==null&&stamp(rawData.json?.updated)!==null&&stamp(pagesData.json.updated)<stamp(rawData.json.updated))findings.push('Pages está atrás da base GitHub raw');
 if(remote.ok&&pagesData.ok){
  const heartbeatAge=ageSeconds(remote.json?.liveSync?.checkedAt,now);
  const baseUpdated=stamp(remote.json?.liveSync?.baseUpdatedAt||remote.json?.updated);
  const pagesUpdated=stamp(pagesData.json?.updated);
  const interval=Math.max(60,Number(remote.json?.liveSync?.intervalSeconds)||300);
  const allowedLagSeconds=Math.ceil(interval+120);
  if(remote.json?.liveSync?.baseSource&&baseUpdated!==null&&pagesUpdated!==null&&Math.max(0,(pagesUpdated-baseUpdated)/1000)>allowedLagSeconds)findings.push('Worker mantém base mais antiga que Pages além da janela permitida');
  if(!remote.json?.liveSync?.baseSource&&heartbeatAge!==null&&heartbeatAge>360)findings.push('Worker v4 sem origem da base após um ciclo de Cron');
 }
 if(pageConfig.livePollMs!==5000)findings.push('Polling publicado diferente de 5 segundos');
 if(pageConfig.matchPreviewVersion===null||pageConfig.matchPreviewVersion!==expected.matchPreviewVersion)findings.push('Versão do módulo match-preview não é a esperada');
 if(pageConfig.extrasVersion===null||pageConfig.extrasVersion!==expected.extrasVersion)findings.push('Versão do módulo extras não é a esperada');
 if(!pageConfig.serviceWorkerCache||pageConfig.serviceWorkerCache!==expected.serviceWorkerCache)findings.push('Cache do PWA não está na versão esperada');
 if(pageConfig.fastScoreSeconds!==10)findings.push('Cache upstream ESPN mudou; revisar cotas antes de aceitar');
 if(pageConfig.workerCodeVersion&&health.ok&&health.json?.version&&pageConfig.workerCodeVersion!==health.json.version)findings.push('Código Worker no GitHub difere da versão informada pelo /health');
 return findings;
}
async function main(){
 const now=Date.now(),local=JSON.parse(readFileSync('data.json','utf8'));
 let dns;try{const t=performance.now();const records=await lookup(new URL(worker).hostname,{all:true});dns={ok:true,elapsedMs:Math.round(performance.now()-t),records:records.map(r=>r.family)}}catch(e){dns={ok:false,error:e.code||e.message}}
 const q='?season='+year+'&_diagnostic='+now;
 const results=await Promise.all([
  probeJson('Worker health',worker+'/health'+q,'health'),
  probeJson('Worker data',worker+'/data.json'+q,'data'),
  probeJson('Pages data',pages+'/data.json?_diagnostic='+now,'data'),
  probeJson('GitHub raw',raw+'/data.json?_diagnostic='+now,'data'),
  probeText('Pages HTML',pages+'/index.html?_diagnostic='+now),
  probeText('Service worker',pages+'/sw.js?_diagnostic='+now),
  probeText('Worker source',raw+'/live-worker.js?_diagnostic='+now)
 ]);
 const [health,remote,pagesData,rawData,html,sw,workerSource]=results;
 const pageConfig=parsePageConfig(html.text||'',sw.text||'',workerSource.text||'');
 const publicResults=results.map(({json,text,kind,...r})=>({...r,summary:kind==='health'?{ok:json?.ok??null,version:json?.version??null,checked:json?.checked??null,updated:json?.updated??null,liveSync:json?.liveSync??null,cache:json?.cache??null}:json?summarize(json):null}));
 const expected=parsePageConfig(readFileSync('index.html','utf8'),readFileSync('sw.js','utf8'),readFileSync('live-worker.js','utf8'));
 const findings=assess(health,remote,pagesData,rawData,pageConfig,expected,now);
 const baseSync={
  source:remote.json?.liveSync?.baseSource??null,
  baseUpdatedAt:remote.json?.liveSync?.baseUpdatedAt??null,
  pagesUpdatedAt:pagesData.json?.updated??null,
  lagSeconds:stamp(pagesData.json?.updated)!==null&&stamp(remote.json?.liveSync?.baseUpdatedAt||remote.json?.updated)!==null?Math.round((stamp(pagesData.json.updated)-stamp(remote.json.liveSync?.baseUpdatedAt||remote.json.updated))/1000):null
 };
 const report={
  checkedAt:new Date().toISOString(),dns,checkout:summarize(local,now),
  pageConfig,expected,baseSync,results:publicResults,findings,
  limits:'HTTP response time measures DNS/endpoint delivery, not source-to-screen or real-goal-to-portal delay. Cron execution requires heartbeat or Cloudflare logs; actual event propagation requires a timestamped real match event.'
 };
 console.log(JSON.stringify(report,null,2));
 writeFileSync('live-diagnostic-report.json',JSON.stringify(report,null,2)+'\n');
 if(!dns.ok||!health.ok||health.json?.ok!==true||!remote.ok||!pagesData.ok||!rawData.ok||findings.length)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
