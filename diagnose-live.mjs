import {lookup} from 'node:dns/promises';
import {readFileSync,writeFileSync} from 'node:fs';
const worker='https://vascaino1898-live.juanpatrickmagalhaesazevedo.workers.dev';
const pages='https://vascaino-arch.github.io/vasco-brasileirao-2026';
const raw='https://raw.githubusercontent.com/vascaino-arch/vasco-brasileirao-2026/main';
const year=2026;
const stamp=v=>{const n=Date.parse(v);return Number.isFinite(n)?n:null};
function summarize(d,now=Date.now()){
 const rounds=d?.rounds||{},matches=Object.values(rounds).flatMap(r=>r.matches||[]);
 const finished=Object.entries(rounds).filter(([,r])=>r.status==='complete'&&r.table?.length).map(([n])=>+n);
 const age=v=>stamp(v)===null?null:Math.round((now-stamp(v))/1000);
 return {season:d?.season??null,updated:d?.updated??null,ageSeconds:age(d?.updated),lastOfficial:Math.max(0,...finished),rounds:Object.keys(rounds).length,round37:(rounds[37]?.matches||[]).filter(m=>m.status==='complete'&&Number.isInteger(m.h)&&Number.isInteger(m.a)&&!m.conflict).length,round38:rounds[38]?.matches?.length??0,live:matches.filter(m=>['live','paused','interrupted'].includes(m.status)).length,conflicts:matches.filter(m=>m.conflict).length,heartbeat:d?.liveSync?.checkedAt??null,heartbeatAgeSeconds:age(d?.liveSync?.checkedAt),provider:d?.liveSync?.provider??null,liveSyncPresent:!!d?.liveSync};
}
function assess(health,remote,local,now=Date.now()){
 const findings=[];
 if(!health.ok)findings.push('Endpoint /health indisponível');
 if(!remote.ok)findings.push('Endpoint /data.json indisponível');
 if(remote.ok){
  const d=remote.json;
  if(Number(d?.season)!==year||!d?.rounds||!Array.isArray(d.rounds[38]?.matches))findings.push('Estrutura ou temporada incompatível');
  if(!d?.liveSync?.checkedAt)findings.push('Sem heartbeat: não é possível comprovar execução do Cron pelo endpoint');
  if(stamp(d?.updated)!==null&&stamp(local?.updated)!==null&&stamp(d.updated)<stamp(local.updated))findings.push('Worker anterior à base GitHub do checkout');
  if(stamp(d?.liveSync?.checkedAt)!==null&&now-stamp(d.liveSync.checkedAt)>360000)findings.push('Heartbeat superior a 6 min: verificar Cron');
  if(remote.cors!=='*'&&remote.cors!==pages.split('/').slice(0,3).join('/'))findings.push('CORS incompatível com o portal');
 }
 if(health.ok&&health.json?.ok!==true)findings.push('Health retornou ok diferente de true');
 return findings;
}
async function probe(label,url,kind){
 const t=performance.now();let response;
 try{
  response=await fetch(url,{cache:'no-store',headers:{Accept:'application/json',Origin:'https://vascaino-arch.github.io'},signal:AbortSignal.timeout(10000)});
  const body=await response.text();let json;try{json=JSON.parse(body)}catch{}
  return {label,url,ok:response.ok&&!!json,status:response.status,elapsedMs:Math.round(performance.now()-t),cors:response.headers.get('access-control-allow-origin'),cache:response.headers.get('cf-cache-status'),bytes:Buffer.byteLength(body),json,kind};
 }catch(e){return {label,url,ok:false,status:0,elapsedMs:Math.round(performance.now()-t),error:String(e.cause?.code||e.message||e),kind}}
}
async function main(){
 const now=Date.now(),local=JSON.parse(readFileSync('data.json','utf8'));
 let dns;try{const t=performance.now();const records=await lookup(new URL(worker).hostname,{all:true});dns={ok:true,elapsedMs:Math.round(performance.now()-t),records:records.map(r=>r.family)}}catch(e){dns={ok:false,error:e.code||e.message}}
 const q='?season='+year+'&_diagnostic='+now;
 const results=await Promise.all([probe('Worker health',worker+'/health'+q,'health'),probe('Worker data',worker+'/data.json'+q,'data'),probe('Pages data',pages+'/data.json?_diagnostic='+now,'data'),probe('GitHub raw',raw+'/data.json?_diagnostic='+now,'data')]);
 const publicResults=results.map(({json,kind,...r})=>({...r,summary:kind==='health'?{ok:json?.ok??null,version:json?.version??null,checked:json?.checked??null,updated:json?.updated??null,liveSync:json?.liveSync??null,cache:json?.cache??null}:json?summarize(json):null}));
 const findings=assess(results[0],results[1],results[3].ok?results[3].json:local);
 const report={checkedAt:new Date().toISOString(),dns,checkout:summarize(local),results:publicResults,findings,limits:'HTTP response time is not goal-to-screen delay; Cron execution requires heartbeat or Cloudflare logs.'};
 console.log(JSON.stringify(report,null,2));writeFileSync('live-diagnostic-report.json',JSON.stringify(report,null,2)+'\n');
 if(!dns.ok||!results[0].ok||!results[1].ok||results[0].json?.ok!==true||Number(results[1].json?.season)!==year||!Array.isArray(results[1].json?.rounds?.[38]?.matches))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
