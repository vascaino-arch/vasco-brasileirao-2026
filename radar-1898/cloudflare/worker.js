// Cloudflare Workers Free — public news RSS only. No social scraping or paid API.
// Add a cron * * * * * and the two secret bindings. No public manual trigger.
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
async function cycle(env){
 if(!env.RADAR_ENDPOINT||!env.CF_RELAY_SECRET||env.CF_RELAY_SECRET.length<32)throw Error('Missing secret bindings');
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(env.RADAR_ENDPOINT))throw Error('Invalid endpoint');
 const results=await Promise.allSettled(Object.entries(groups).map(async ([key,domains])=>{
  const r=await fetch(rss(domains),{headers:{Accept:'application/rss+xml, application/xml, text/xml'},signal:AbortSignal.timeout(10000)});
  if(!r.ok){if(r.body)await r.body.cancel();throw Error('HTTP '+r.status);}
  const xml=await r.text();if(xml.length>200000)throw Error('feed too large');
  return {key,xml};
 }));
 const feeds=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
 if(!feeds.length)throw Error('All RSS feeds failed');
 const body=JSON.stringify({platform:'portal-relay',secret:env.CF_RELAY_SECRET,feeds});
 if(body.length>900000)throw Error('Relay payload too large');
 const res=await fetch(env.RADAR_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body,redirect:'follow',signal:AbortSignal.timeout(25000)});
 if(!res.ok)throw Error('Relay HTTP '+res.status);
 const reply=await res.json();
 if(!reply.ok)throw Error('Relay rejected batch: '+String(reply.error||'unknown'));
 console.log(JSON.stringify({groups:reply.groups,sent:reply.sent,errors:reply.errors}));
}
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(cycle(env));},
 async fetch(){return new Response('Radar 1898 — cron collector; no public ingestion.',{status:200});}
};
