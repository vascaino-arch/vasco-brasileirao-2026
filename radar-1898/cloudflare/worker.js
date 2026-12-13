// Radar 1898 — Cloudflare Workers Free, RSS diagnostics and bounded payload.
// No public ingestion or manual collection endpoint. Secrets never logged.
// Publisher-advertised feeds, availability still to be verified in production.
const groups={
 ge:'https://pox.globo.com/rss/ge/futebol/times/vasco',
 uol:'https://rss.esporte.uol.com.br/futebol/clubes/vasco.xml',
 gazeta:'https://www.gazetaesportiva.com/times/vasco/feed/'
};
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
async function readBounded(res,max){
 if(!res.body)throw Error('NOT_RSS_XML');
 const reader=res.body.getReader(),decoder=new TextDecoder();let size=0,parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>max){await reader.cancel();throw Error('RESPONSE_TOO_LARGE');}
  parts.push(decoder.decode(value,{stream:true}));}
  parts.push(decoder.decode());return parts.join('');
 }finally{reader.releaseLock();}
}
async function collectFeed(key,url){
 let status=null,stage='fetch',chars=null;
 try{
  const res=await fetch(url,{headers:{Accept:'application/rss+xml, application/xml, text/xml'},signal:AbortSignal.timeout(12000)});
  status=res.status;
  if(!res.ok){if(res.body)await res.body.cancel();throw Error('HTTP_'+status);}
  stage='read';
  const length=Number(res.headers.get('content-length')||0);
  if(length>3000000){if(res.body)await res.body.cancel();throw Error('RESPONSE_TOO_LARGE');}
  const xml=await readBounded(res,3000000);chars=xml.length;
  stage='validate';
  const reduced=compactRSS(xml);
  console.log(JSON.stringify({phase:'rss',group:key,http:status,chars,forwarded:reduced.length,ok:true}));
  return {key,xml:reduced,ok:true};
 }catch(e){
  // Feed failures are independent. Do not log response bodies, URLs or credentials.
  const name=String(e.name||'Error');
  const msg=String(e.message||'');
  const reason=/^(HTTP_\d+|NOT_RSS_XML|RESPONSE_TOO_LARGE|OVERSIZE_NO_ITEMS|OVERSIZE_FIRST_ITEM)$/.test(msg)?msg:(name==='TimeoutError'||name==='AbortError'?'TIMEOUT':'TRANSPORT_OR_RUNTIME');
  console.warn(JSON.stringify({phase:'rss',group:key,http:status,stage,chars,reason,ok:false}));
  return {key,ok:false,reason};
 }
}
async function cycle(env){
 if(!env.RADAR_ENDPOINT||!env.CF_RELAY_SECRET||env.CF_RELAY_SECRET.length<32)throw Error('Missing secret bindings');
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(env.RADAR_ENDPOINT))throw Error('Invalid endpoint');
 const results=await Promise.all(Object.entries(groups).map(([key,url])=>collectFeed(key,url)));
 const feeds=results.filter(f=>f.ok).map(({key,xml})=>({key,xml}));
 const diagnostics=results.filter(f=>!f.ok).map(({key,reason})=>({key,ok:false,reason}));
 if(!feeds.length)console.warn('DIRECT_RSS_UNAVAILABLE_ALL — indexed Apps Script fallback remains available');
 const body=JSON.stringify({platform:'direct-rss',secret:env.CF_RELAY_SECRET,feeds,diagnostics});
 if(body.length>900000){console.error('RELAY_PAYLOAD_TOO_LARGE');return;}
 let stage='post',postHttp=null,responseHttp=null,redirects=0;const started=Date.now();
 try{
  // Never repeat the POST after an uncertain response. Follow only Google's
  // content-service redirects, with GET and no secret or original body.
  let res=await fetch(env.RADAR_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body,redirect:'manual',signal:AbortSignal.timeout(25000)});
  postHttp=res.status;responseHttp=res.status;
  console.log(JSON.stringify({phase:'relay_step',stage:'post_response',http:postHttp,feeds:feeds.map(f=>f.key)}));
  while(res.status===302||res.status===303){
   stage='redirect_validate';
   const loc=res.headers.get('location');
   if(!loc||!/^https:\/\/script\.googleusercontent\.com\//.test(loc)||redirects>=2)throw Error('UNEXPECTED_RELAY_REDIRECT');
   if(res.body){try{await res.body.cancel();}catch(e){}}
   stage='redirect_get';redirects++;
   res=await fetch(loc,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(20000)});
   responseHttp=res.status;
  }
  stage='response_status';
  if(!res.ok)throw Error('RELAY_HTTP_'+res.status);
  stage='response_json';
  let reply;try{reply=await res.json();}catch(e){throw Error('RELAY_NOT_JSON');}
  if(!reply||!reply.ok){const why=String(reply?.error||'unknown');throw Error('RELAY_REJECTED_'+(/^[a-z_]{1,60}$/.test(why)?why:'unknown'));}
  console.log(JSON.stringify({phase:'relay',groups:reply.groups,sent:reply.sent,errors:reply.errors,degraded:!!reply.degraded,paused:!!reply.paused,ok:true,postHttp,responseHttp,redirects,ms:Date.now()-started}));
 }catch(e){
  const msg=String(e.message||''),name=String(e.name||'Error');
  const reason=/^(UNEXPECTED_RELAY_REDIRECT|RELAY_HTTP_\d+|RELAY_NOT_JSON|RELAY_REJECTED_[a-z_]+)$/.test(msg)?msg:
   (name==='TimeoutError'||name==='AbortError'?'TIMEOUT':/network connection lost/i.test(msg)?'NETWORK_CONNECTION_LOST':/too many subrequests/i.test(msg)?'SUBREQUEST_LIMIT':'RELAY_TRANSPORT_OR_RUNTIME');
  console.error(JSON.stringify({phase:'relay',ok:false,reason,stage,postHttp,responseHttp,redirects,ms:Date.now()-started,errorType:['TypeError','Error','TimeoutError','AbortError','RangeError'].includes(name)?name:'Other'}));
 }
}
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(cycle(env));},
 async fetch(){return new Response('Radar 1898 — direct RSS collector v3.7; no public ingestion.',{status:200,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Radar-Version':'3.7'}});}
};
