// Radar 1898 — Cloudflare Workers Free, RSS diagnostics and bounded payload.
// No public ingestion or manual collection endpoint. Secrets never logged.
const groups={
 geral:[],
 esportes:['ge.globo.com','espn.com.br','uol.com.br'],
 especializados:['vasco.com.br','netvasco.com.br','supervasco.com'],
 imprensa:['lance.com.br','estadao.com.br','oglobo.globo.com']
};
function rss(domains){
 const q='("Vasco da Gama" OR "Vasco" OR "cruz-maltino")'+(domains.length?' ('+domains.map(d=>'site:'+d).join(' OR ')+')':'')+' when:1d';
 return 'https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=pt-BR&gl=BR&ceid=BR:pt-419';
}
// The receiving Apps Script reads at most 35 items. Keep XML well formed
// when reducing oversized standard Google RSS feeds. Do not truncate arbitrary XML.
function compactRSS(xml){
 const first=xml.indexOf('<item>');
 if(!/<rss(?:\s|>)/i.test(xml.slice(0,2048))||!/<\/rss>\s*$/i.test(xml))throw Error('NOT_RSS_XML');
 if(xml.length<=190000)return xml;
 if(first<0)throw Error('OVERSIZE_NO_ITEMS');
 let end=first,count=0;
 while(count<35){
  const next=xml.indexOf('</item>',end);
  if(next<0||next+7>185000)break;
  end=next+7;count++;
 }
 if(!count)throw Error('OVERSIZE_FIRST_ITEM');
 return xml.slice(0,end)+'</channel></rss>';
}
async function collectFeed(key,domains){
 let status=null,stage='fetch',chars=null;
 try{
  const res=await fetch(rss(domains),{headers:{Accept:'application/rss+xml, application/xml, text/xml'},signal:AbortSignal.timeout(12000)});
  status=res.status;
  if(!res.ok){if(res.body)await res.body.cancel();throw Error('HTTP_'+status);}
  stage='read';
  const length=Number(res.headers.get('content-length')||0);
  if(length>3000000){if(res.body)await res.body.cancel();throw Error('RESPONSE_TOO_LARGE');}
  const xml=await res.text();chars=xml.length;
  if(chars>3000000)throw Error('RESPONSE_TOO_LARGE');
  stage='validate';
  const reduced=compactRSS(xml);
  console.log(JSON.stringify({phase:'rss',group:key,http:status,chars,forwarded:reduced.length,ok:true}));
  return {key,xml:reduced};
 }catch(e){
  // Feed failures are independent. Do not log response bodies, URLs or credentials.
  const name=String(e.name||'Error');
  const msg=String(e.message||'');
  const reason=/^(HTTP_\d+|NOT_RSS_XML|RESPONSE_TOO_LARGE|OVERSIZE_NO_ITEMS|OVERSIZE_FIRST_ITEM)$/.test(msg)?msg:(name==='TimeoutError'||name==='AbortError'?'TIMEOUT':'TRANSPORT_OR_RUNTIME');
  console.warn(JSON.stringify({phase:'rss',group:key,http:status,stage,chars,reason,ok:false}));
  return null;
 }
}
async function cycle(env){
 if(!env.RADAR_ENDPOINT||!env.CF_RELAY_SECRET||env.CF_RELAY_SECRET.length<32)throw Error('Missing secret bindings');
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(env.RADAR_ENDPOINT))throw Error('Invalid endpoint');
 const results=await Promise.all(Object.entries(groups).map(([key,domains])=>collectFeed(key,domains)));
 const feeds=results.filter(Boolean);
 if(!feeds.length){console.error('RSS_UNAVAILABLE_ALL — local Apps Script fallback remains available');return;}
 const body=JSON.stringify({platform:'portal-relay',secret:env.CF_RELAY_SECRET,feeds});
 if(body.length>900000){console.error('RELAY_PAYLOAD_TOO_LARGE');return;}
 try{
  // Apps Script ContentService normally redirects the response to googleusercontent.
  // Never resend the authenticated POST to a redirect destination.
  let res=await fetch(env.RADAR_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body,redirect:'manual',signal:AbortSignal.timeout(25000)});
  if(res.status===302||res.status===303){
   const loc=res.headers.get('location');
   if(!loc||!/^https:\/\/script\.googleusercontent\.com\//.test(loc)){
    if(res.body)await res.body.cancel();
    throw Error('UNEXPECTED_RELAY_REDIRECT');
   }
   if(res.body)await res.body.cancel();
   res=await fetch(loc,{method:'GET',redirect:'error',signal:AbortSignal.timeout(20000)});
  }
  if(!res.ok)throw Error('RELAY_HTTP_'+res.status);
  let reply;try{reply=await res.json();}catch(e){throw Error('RELAY_NOT_JSON');}
  if(!reply.ok){const why=String(reply.error||'unknown');throw Error('RELAY_REJECTED_'+(/^[a-z_]+$/.test(why)?why:'unknown'));}
  console.log(JSON.stringify({phase:'relay',groups:reply.groups,sent:reply.sent,errors:reply.errors,ok:true}));
 }catch(e){
  const msg=String(e.message||'');
  console.error(JSON.stringify({phase:'relay',ok:false,reason:/^(UNEXPECTED_RELAY_REDIRECT|RELAY_HTTP_\d+|RELAY_NOT_JSON|RELAY_REJECTED_[a-z_]+)$/.test(msg)?msg:'RELAY_TRANSPORT_OR_TIMEOUT'}));
 }
}
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(cycle(env));},
 async fetch(){return new Response('Radar 1898 — cron collector v2.1; no public ingestion.',{status:200});}
};
