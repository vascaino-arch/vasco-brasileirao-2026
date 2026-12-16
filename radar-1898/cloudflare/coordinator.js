import {inspectSocialCandidate} from './social.js';
import {R,plain_,norm_,esc_,canonical_,isHost_,portalExcluded_,classify_,duplicate_,record_,photoUrl_,httpsKnown_,articleUrl_,ogPhoto_} from './editorial.js';

// Pilot, OFF until migration is explicitly completed. One named object owns the history.
const SOURCES={
 ge:{url:'https://pox.globo.com/rss/ge/futebol/times/vasco',name:'ge',hosts:['ge.globo.com','globoesporte.globo.com']},
 gazeta:{url:'https://www.gazetaesportiva.com/times/vasco/feed/',name:'Gazeta Esportiva',hosts:['gazetaesportiva.com']},
 youtube_pedrosa:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCYso1FunnN8smnrhdcqpWbQ',name:'Canal do Pedrosa',channelId:'UCYso1FunnN8smnrhdcqpWbQ'},
 youtube_colina_1927:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCSaNDXxbimYvYeQunExpHfA',name:'Colina 1927',channelId:'UCSaNDXxbimYvYeQunExpHfA'},
 youtube_colina_em_foco:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCmUrA7zBGjIUvWcGVYsRvGQ',name:'Colina em Foco',channelId:'UCmUrA7zBGjIUvWcGVYsRvGQ'},
 youtube_oh_vasco:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCIqEszK87UANT5tj8RCyGFg',name:'Oh Vida Oh Vasco',channelId:'UCIqEszK87UANT5tj8RCyGFg'},
 youtube_atencao_vascainos:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCRfPAk1AyQXr0VHVHFtaaag',name:'Atenção Vascaínos',channelId:'UCRfPAk1AyQXr0VHVHFtaaag'},
 youtube_av_mais:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCUXM3_K7lObpRExY2pRPQPQ',name:'AV Mais',channelId:'UCUXM3_K7lObpRExY2pRPQPQ'},
 youtube_prof_jose_humberto:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCp0fZHbMhngjllew6LlMNcw',name:'Prof. José Humberto',channelId:'UCp0fZHbMhngjllew6LlMNcw'},
 youtube_fanatico_vascaino:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCmfCqii97QZdcQ6d5qyz4GA',name:'Fanático Vascaíno',channelId:'UCmfCqii97QZdcQ6d5qyz4GA'},
 youtube_cazetv:{kind:'youtube',url:'https://www.youtube.com/feeds/videos.xml?channel_id=UCZiYbVptd3PVPf4f6eR6UaQ',name:'CazéTV',channelId:'UCZiYbVptd3PVPf4f6eR6UaQ'}
};
// Independent indexed searches: three balanced groups, strict publisher allowlist.
const indexedGroups=Array.from({length:3},(_,i)=>R.domains.filter((_,j)=>j%3===i));
for(const [i,hosts] of indexedGroups.entries()){
 const q='("Vasco" OR "cruz-maltino" OR "cruzmaltino") ('+hosts.map(d=>'site:'+d).join(' OR ')+') when:1d -site:netvasco.com.br -site:supervasco.com -site:supervasco.com.br';
 SOURCES['index'+(i+1)]={name:'Google Notícias — grupo '+(i+1),url:'https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=pt-BR&gl=BR&ceid=BR:pt-419',hosts,indexed:true};
}
// Honor temporary refusal and Retry-After. Never switch identities to bypass a block.
function retryAt(now,failures,retryAfter){
 const wait=Math.min(240,15*2**Math.min(4,Math.max(0,failures-1)))*60000;
 const raw=String(retryAfter||'').trim();
 const requested=/^\d+$/.test(raw)?now+Number(raw)*1000:Date.parse(raw);
 return Math.max(now+wait,Number.isFinite(requested)?requested:0);
}
const TTL=48*3600000,MAX=180;
const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}});
const text=(x,n)=>String(x??'').slice(0,n);
const saneUrl=u=>typeof u==='string'&&u.length<=2048&&/^https:\/\/[a-z0-9.-]+\/[^\s<>"'\\]*$/i.test(u);
function unxml(s){return String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');}
function tag(s,k){const m=s.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>','i'));return m?unxml(m[1]).trim():'';}
function attr(s,k){const m=s.match(new RegExp('\\b'+k+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27)','i'));return m?unxml(m[1]??m[2]):'';}
export function parseRSS(xml,source){
 if(typeof xml!=='string'||xml.length>2000000||!/^\s*(?:<\?xml[^>]*>\s*)?<rss(?:\s|>)/i.test(xml)||!/<\/rss>\s*$/i.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('invalid_rss');
 const out=[];
 for(const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)){
  if(out.length>=35)break;
  const x=m[1],url=canonical_(tag(x,'link')),stamp=Date.parse(tag(x,'pubDate'));
  let title=plain_(tag(x,'title')),publisher=source.name,site=url;
  if(source.indexed){
   const src=x.match(/<source\b[^>]*>[\s\S]*?<\/source>/i)?.[0]||'';
   site=attr(src,'url');publisher=plain_(tag(x,'source'));
   if(!publisher||!/^https?:\/\/[a-z0-9.-]+(?:\/|$)/i.test(site)||!source.hosts.some(d=>isHost_(site,d)))continue;
   if(!/^https:\/\/news\.google\.com\/rss\/articles\/[a-zA-Z0-9_-]+(?:\?[^#\s]*)?$/.test(url))continue;
   if(title.endsWith(' - '+publisher))title=title.slice(0,-publisher.length-3);
  }else if(!source.hosts.some(d=>isHost_(url,d)))continue;
  title=title.slice(0,700);
  if(!title||!saneUrl(url)||!Number.isFinite(stamp)||portalExcluded_(publisher,site,url))continue;
  let photo='';
  for(const t of x.matchAll(/<(?:media:thumbnail|media:content|enclosure)\b[^>]*>/gi)){
   if(!/^<media:thumbnail\b/i.test(t[0])&&!/^image\//i.test(attr(t[0],'type'))&&attr(t[0],'medium')!=='image')continue;
   photo=photoUrl_(attr(t[0],'url'));if(photo)break;
  }
  out.push({title,url,stamp,publisher,site,evidence:source.indexed?'':plain_(tag(x,'description')).slice(0,1500),desc:'',photo:source.indexed?'':photo,dedicated:!source.indexed,indexed:!!source.indexed,official:isHost_(site,'vasco.com.br')});
 }
 return out;
}
export function parseYouTubeAtom(xml,source){
 if(!source||source.kind!=='youtube'||!/^UC[A-Za-z0-9_-]{22}$/.test(source.channelId||''))throw Error('invalid_youtube_source');
 if(typeof xml!=='string'||xml.length>2000000||!/^[\s\S]{0,200}<feed(?:\s|>)/i.test(xml)||!/<\/feed>\s*$/i.test(xml)||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('invalid_atom');
 const expected=source.channelId.slice(2),feedChannel=tag(xml,'yt:channelId');
 if(feedChannel!==expected)throw Error('youtube_channel_mismatch');
 const out=[];
 for(const m of xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)){
  if(out.length>=15)break;
  const x=m[1],videoId=tag(x,'yt:videoId'),entryChannel=tag(x,'yt:channelId');
  if(!/^[A-Za-z0-9_-]{11}$/.test(videoId)||(entryChannel&&entryChannel!==source.channelId))continue;
  const title=plain_(tag(x,'title')).slice(0,700),stamp=Date.parse(tag(x,'published'));
  if(!title||!Number.isFinite(stamp))continue;
  const url='https://www.youtube.com/watch?v='+videoId;
  let photo='';
  const thumbnail=x.match(/<media:thumbnail\b[^>]*>/i)?.[0]||'';
  if(thumbnail)photo=photoUrl_(attr(thumbnail,'url'));
  // Keep alerts concise: channel descriptions commonly contain promotional links
  // and boilerplate that add no verified fact to the video headline.
  out.push({title,url,stamp,publisher:source.name,site:'https://www.youtube.com/channel/'+source.channelId,evidence:'',desc:'',photo,dedicated:false,indexed:false,official:false});
 }
 return out;
}
function parseSource(xml,source){return source.kind==='youtube'?parseYouTubeAtom(xml,source):parseRSS(xml,source);}
async function bounded(r,limit){
 if(!r.body)throw Error('empty_response');
 const reader=r.body.getReader(),decoder=new TextDecoder();let bytes=0,out='';
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw Error('oversize');}out+=decoder.decode(value,{stream:true});}return out+decoder.decode();}finally{reader.releaseLock();}
}
async function hash(s){
 const a=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 return btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').slice(0,25);
}
function safeRecord(x){
 if(!x||typeof x.title!=='string'||!Number.isFinite(x.stamp)||typeof x.id!=='string')return null;
 return {id:text(x.id,80),title:text(x.title,700),publisher:text(x.publisher,140),site:text(x.site,300),official:x.official===true,status:text(x.status,120),category:text(x.category,100),detail:text(x.detail,100),facts:Array.isArray(x.facts)?x.facts.filter(v=>typeof v==='string').slice(0,9).map(v=>text(v,55)):undefined,stamp:x.stamp};
}
function cleanCandidate(x){
 if(!x||!saneUrl(x.url)||typeof x.title!=='string'||!x.title.trim()||!Number.isFinite(x.stamp)||portalExcluded_(x.publisher,x.site,x.url))return null;
 return {id:text(x.id,80),title:text(x.title,700),url:canonical_(x.url),publisher:text(x.publisher,140),site:text(x.site,300),stamp:x.stamp,desc:text(x.desc,3500),body:text(x.body,4096),evidence:text(x.evidence,1500),photo:photoUrl_(x.photo),category:text(x.category,100),status:text(x.status,140),dedicated:x.dedicated===true,official:x.official===true,indexed:x.indexed===true,x:x.x===true,ig:x.ig===true,profileOnly:x.profileOnly===true,receivedOnly:x.receivedOnly===true};
}
function compact(h,now){return h.filter(x=>x.stamp>=now-TTL).slice(-MAX);}
function defaults(){return {mode:'relay',startAt:0,history:[],pauseCollection:false,pausePublication:false,health:{},uncertain:0,lastDelivery:null};}
function configured(env){return typeof env.TELEGRAM_BOT_TOKEN==='string'&&/^\d+:[A-Za-z0-9_-]+$/.test(env.TELEGRAM_BOT_TOKEN)&&typeof env.TELEGRAM_CHAT_ID==='string'&&/^(-?\d+|@[A-Za-z0-9_]+)$/.test(env.TELEGRAM_CHAT_ID);}
// Authentication checks are read-only. Never log URLs, tokens, response bodies or raw exceptions.
async function tg(env,method,data){
 const readOnly=method==='getMe';
 let code=0,stage='fetch';
 try{
  const opts={method:readOnly?'GET':'POST',redirect:'manual',signal:AbortSignal.timeout(12000)};
  if(!readOnly){opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(data);}
  const r=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/'+method,opts);
  code=r.status;stage='read';
  let body=null;try{body=JSON.parse(await bounded(r,100000));}catch{}
  if(r.ok&&body?.ok===true)return {ok:true,code};
  const apiCode=Number.isInteger(body?.error_code)?body.error_code:null;
  const reason=code===401||apiCode===401?'unauthorized':code===403||apiCode===403?'forbidden':code===404?'not_found':code===429?'rate_limited':code>=300&&code<400?'redirect':code>=500?'upstream':!body?'invalid_response':'api_rejected';
  return {ok:false,rejected:code>=400&&code<500&&body?.ok===false,code,apiCode,reason};
 }catch(e){return {ok:false,rejected:false,code,reason:e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':stage==='fetch'?'transport':'response_read'};}
}
function authFailure_(prefix,method,r){
 const reason=['unauthorized','forbidden','not_found','rate_limited','redirect','upstream','invalid_response','api_rejected','timeout','transport','response_read'].includes(r.reason)?r.reason:'unknown';
 console.warn(JSON.stringify({phase:'telegram_auth',method,http:r.code||null,apiCode:r.apiCode||null,reason}));
 return json({ok:false,error:prefix+'_'+reason},409);
}
// Copy-ready plain text: preserve full URL and metadata even if the message is long.
function cutText(s,limit){
 s=String(s||'').trim();
 if(limit<=0)return '';
 if(s.length<=limit)return s;
 let t=s.slice(0,limit-1).replace(/[\uD800-\uDBFF]$/,'');
 const i=t.lastIndexOf(' ');
 if(i>t.length*.85)t=t.slice(0,i);
 return t.trimEnd()+'…';
}
function relatedText(a,b){
 const x=norm_(a),y=norm_(b);
 if(!x||!y||x===y||x.includes(y))return true;
 const sa=new Set(x.split(' ')),sb=new Set(y.split(' '));
 const common=[...sa].filter(k=>sb.has(k)).length;
 return common/Math.min(sa.size,sb.size)>.85&&Math.min(sa.size,sb.size)/Math.max(sa.size,sb.size)>.75;
}
function conciseText(n,meta){
 const title=plain_(n.title).replace(/\s*\[sem link direto\]\s*$/i,'').trim();
 const raw=[n.body,n.desc,n.evidence,meta.description].map(plain_).filter(Boolean).join(' ');
 const cleaned=raw.replace(/https?:\/\/\S+/g,' ').replace(/\s+/g,' ').trim();
 const candidates=cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[];
 const details=[];
 for(const sentence of candidates){
  const value=sentence.trim();
  if(!value||relatedText(title,value)||details.some(x=>relatedText(x,value)))continue;
  if(/\b(?:leia mais|veja tambem|clique aqui|siga-nos|assine|publicidade)\b/i.test(value))continue;
  details.push(value);if(details.length===2)break;
 }
 return cutText(title,360)+(details.length?'\n\n'+cutText(details.join(' '),700):'');
}
export function message(n,meta={}){
 const when=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Belem',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(n.stamp));
 const head='💢 RADAR VASCAÍNO 1898 | '+n.category.toUpperCase()+'\n\n'+(n.updateReason?'🆕 ATUALIZAÇÃO — '+n.updateReason+'\n\n':'');
 const linkLabel=!n.url?'🔗 Fonte: '+(n.site||n.publisher):n.profileOnly?'🔗 Perfil da fonte (link direto indisponível)':n.indexed&&!articleUrl_(n.url)?'🔗 Notícia indexada':'🔗 Link original';
 const excerptNote=n.x||n.ig?'\n📱 Trecho recebido por notificação; confira a publicação na fonte.':'';
 const foot=excerptNote+'\n\n📰 Fonte: '+n.publisher+'\n🔎 '+n.status+'\n🕒 '+(n.receivedOnly?'Detectado em: ':'')+when+'\n\n'+(n.url?linkLabel+':\n'+n.url:linkLabel);
 return head+conciseText(n,meta)+foot;
}
function publicDescription(html){
 const head=String(html||'').slice(0,200000).split(/<\/head\s*>/i)[0],values={};
 for(const m of head.matchAll(/<meta\b[^>]*>/gi)){
  const attrs={};
  for(const a of m[0].matchAll(/([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/gi))attrs[a[1].toLowerCase()]=a[2]??a[3]??a[4]??'';
  const key=String(attrs.property||attrs.name||'').toLowerCase();
  if(['description','og:description','twitter:description'].includes(key)&&!values[key])values[key]=plain_(attrs.content||'');
 }
 return cutText([values.description,values['og:description'],values['twitter:description']].filter(Boolean).sort((a,b)=>b.length-a.length)[0]||'',1000);
}
async function directMeta(n){
 const photo=photoUrl_(n.photo);
 const url=articleUrl_(n.url);
 if(!url||n.x||n.ig||n.receivedOnly||n.profileOnly)return {photo,description:''};
 try{
  const r=await fetch(url,{redirect:'manual',headers:{Accept:'text/html',Range:'bytes=0-199999'},signal:AbortSignal.timeout(4500)});
  if(![200,206].includes(r.status)){if(r.body)await r.body.cancel();return {photo,description:''};}
  const html=await bounded(r,400000);
  return {photo:photo||ogPhoto_(html,url),description:publicDescription(html)};
 }catch{return {photo,description:''};}
}
async function deliver(env,n){
 const meta=await directMeta(n),photo=photoUrl_(meta.photo);
 // Indexed Google RSS URLs are opaque and extremely long: do not show or preview them.
 const indexedOpaque=n.indexed&&!articleUrl_(n.url);
 const display={...n,url:indexedOpaque?'':n.url};
 const msg=message(display,meta);
 // A long alert becomes one copyable text message with requested link preview.
 if(photo&&msg.length<=1024){
  const r=await tg(env,'sendPhoto',{chat_id:env.TELEGRAM_CHAT_ID,photo,caption:msg});
  if(r.ok)return {...r,kind:'photo'};
  if(!r.rejected||![400,413,415].includes(r.code))return r;
 }
 const r=await tg(env,'sendMessage',{chat_id:env.TELEGRAM_CHAT_ID,text:msg,...(indexedOpaque?{}:{link_preview_options:{url:n.url,prefer_large_media:true,show_above_text:true}})});
 return {...r,kind:'text'};
}
export class RadarCoordinator{
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.tail=Promise.resolve();}
 fetch(request){
  // Serialize decisions across cron and authenticated Apps Script submissions.
  const task=this.tail.then(()=>this.handle(request));
  this.tail=task.catch(()=>{});
  return task.catch(()=>json({ok:false,error:'coordinator_failure'},503));
 }
 async save(s){await this.ctx.storage.put('radar-state',s);}
 async handle(r){
  const path=new URL(r.url).pathname,now=Date.now(),s=await this.ctx.storage.get('radar-state')||defaults();
  if(path==='/status')return json({ok:true,mode:s.mode,lastDelivery:s.lastDelivery,health:s.health,uncertain:s.uncertain,lastSocial:s.lastSocial||null,socialEvents:s.socialEvents||{},lastCycle:s.lastCycle||null,social:s.social||null,history:s.history.length,pauseCollection:s.pauseCollection,pausePublication:s.pausePublication});
  if(path==='/tick'){
   if(s.mode!=='active')return json({ok:true,mode:s.mode});
   if(s.pauseCollection||s.pausePublication)return json({ok:true,mode:s.mode,paused:true});
   // Google News groups share one origin: after a refusal pause the whole group.
   const indexedBlocked=Number(s.indexedRetry?.until||0)>now;
   const result=await Promise.all(Object.entries(SOURCES).filter(([key,source])=>source.indexed?!indexedBlocked:!(s.health[key]?.nextAttempt>now)).map(async([key,source])=>{
    try{const a=await fetch(source.url,{headers:{Accept:'application/rss+xml, application/xml, text/xml'},signal:AbortSignal.timeout(10000)});
     if(!a.ok){if(a.body)await a.body.cancel();return {key,error:'HTTP_'+a.status,retryAfter:a.headers.get('Retry-After'),items:[]};}
     return {key,items:parseSource(await bounded(a,2000000),source)};
    }catch{return {key,error:'fetch_or_parse',items:[]};}
   }));
   const indexed=result.filter(x=>SOURCES[x.key].indexed);
   const refused=indexed.filter(x=>['HTTP_429','HTTP_503','HTTP_403'].includes(x.error));
   if(refused.length){
    const failures=(s.indexedRetry?.failures||0)+1;
    s.indexedRetry={failures,until:Math.max(...refused.map(x=>retryAt(now,failures,x.retryAfter)))};
   }else if(indexed.length&&indexed.every(x=>!x.error))delete s.indexedRetry;
   // Retire the stale UOL feed; retain the indexed fallback through Apps Script.
   if(s.health.uol)s.health.uol={at:now,count:0,latest:null,error:'retired_stale_feed'};
   for(const x of result){
    const latest=x.items.reduce((m,n)=>Math.max(m,n.stamp),0),old=s.health[x.key]||{};
    const failures=x.error?(old.failures||0)+1:0;
    s.health[x.key]={at:now,count:x.items.length,latest:latest||old.latest||null,error:x.error||(x.items.length?null:'empty_feed'),failures};
    if(!SOURCES[x.key].indexed&&x.error)s.health[x.key].nextAttempt=retryAt(now,failures,x.retryAfter);
   }
   for(const key of Object.keys(SOURCES).filter(k=>SOURCES[k].indexed)){
    if(s.indexedRetry?.until>now)s.health[key]={...s.health[key],nextAttempt:s.indexedRetry.until};
   }
   await this.save(s);
   const items=result.flatMap(x=>x.items).sort((a,b)=>a.stamp-b.stamp);
   const outcomes=await this.process(s,items,now,false);
   s.lastCycle={at:Date.now(),read:items.length,...outcomes};await this.save(s);
   return json({ok:true,mode:s.mode,...outcomes,read:items.length,health:s.health});
  }
  if(r.method!=='POST')return json({ok:false,error:'method'},405);
  let v;try{v=JSON.parse(await bounded(r,160000));}catch{return json({ok:false,error:'invalid_body'},400);}
  if(path==='/prepare'){
   if(s.mode==='active'||(s.mode==='prepared'&&s.lastDelivery&&!s.pausePublication))return json({ok:false,error:'already_prepared'},409);
   if(!configured(this.env))return json({ok:false,error:'telegram_secrets_missing'},409);
   const bot=await tg(this.env,'getMe',{});
   if(!bot.ok)return authFailure_('telegram_auth','getMe',bot);
   const chat=await tg(this.env,'getChat',{chat_id:this.env.TELEGRAM_CHAT_ID});
   if(!chat.ok)return authFailure_('telegram_chat','getChat',chat);
   if(!Array.isArray(v.history)||v.history.length>MAX)return json({ok:false,error:'invalid_history'},400);
   s.history=compact(v.history.map(safeRecord).filter(Boolean),now);s.startAt=now;
   s.pauseCollection=v.pauseCollection===true;s.pausePublication=v.pausePublication===true;s.mode='prepared';
   await this.save(s);return json({ok:true,mode:s.mode,history:s.history.length});
  }
  if(path==='/activate'){
   if(s.mode==='active')return json({ok:true,mode:s.mode});
   if(s.mode!=='prepared')return json({ok:false,error:'not_prepared'},409);
   s.mode='active';await this.save(s);return json({ok:true,mode:s.mode});
  }
  if(path==='/export-pause'){
   // Operator rollback: freeze before exporting, to avoid dual publishers.
   s.mode='prepared';s.pausePublication=true;await this.save(s);return json({ok:true,history:s.history});
  }
  if(path==='/control'){
   if(s.mode==='relay')return json({ok:false,error:'not_prepared'},409);
   s.pauseCollection=v.pauseCollection===true;s.pausePublication=v.pausePublication===true;await this.save(s);return json({ok:true,mode:s.mode});
  }
  if(path==='/social'){
   const platform=v.platform;
   if(!['x','instagram'].includes(platform))return json({ok:false,error:'invalid_platform'},400);
   // Diagnostics contain no notification text, user data, URLs or secrets.
   const finish=async(payload,status=200)=>{
    const outcome=payload.error||(payload.duplicate||payload.duplicates?'duplicate':payload.sent?'sent':payload.uncertain?'delivery_uncertain':payload.rejected?'delivery_rejected':'invalid_event');
    s.socialEvents={...(s.socialEvents||{}),[platform]:{at:Date.now(),outcome}};
    await this.save(s);return json({...payload,outcome},status);
   };
   if(s.mode!=='active'||s.pauseCollection||s.pausePublication)return finish({ok:false,error:'paused_or_inactive'},409);
   const {candidate:n,error}=inspectSocialCandidate(platform,v.event,now);
   if(error)return finish({ok:false,error},400);
   n.id=await hash(n.idSeed);
   const day=new Date(now).toISOString().slice(0,10);
   if(!s.social||s.social.day!==day)s.social={day,x:0,instagram:0};
   // Repeated notifications do not consume quota, even after the cap is reached.
   if(duplicate_(n,compact(s.history,now)))return finish({ok:true,duplicate:true,sent:0});
   if(s.social[platform]>=(platform==='x'?150:50))return finish({ok:false,error:'daily_cap'},429);
   s.social[platform]++;await this.save(s);
   const out=await this.process(s,[n],now,true);
   if(out.sent===1)s.lastSocial={platform,at:Date.now()};
   console.log(JSON.stringify({phase:'social',platform,sent:out.sent,duplicates:out.duplicates,uncertain:out.uncertain,rejected:out.rejected}));
   return finish({ok:out.sent===1||out.duplicates===1,...out});
  }
  if(path==='/submit'){
   if(!['prepared','active'].includes(s.mode))return json({ok:false,error:'not_prepared'},409);
   if(s.pauseCollection||s.pausePublication)return json({ok:false,error:'paused'},409);
   if(!Array.isArray(v.items)||v.items.length!==1)return json({ok:false,error:'invalid_items'},400);
   const out=await this.process(s,v.items,now,true);return json({ok:out.sent===1||out.duplicates===1,...out});
  }
  return json({ok:false,error:'not_found'},404);
 }
 async process(s,items,now,trusted){
  let sent=0,duplicates=0,uncertain=0,rejected=0,invalid=0;
  s.history=compact(s.history,now);
  for(const raw of items){
   if(sent>=5||uncertain||rejected||Date.now()-now>40000)break;
   const n=cleanCandidate(raw);
   if(!n||n.stamp<now-R.maxAgeMs||n.stamp>now+300000||(!trusted&&n.stamp<s.startAt)){invalid++;continue;}
   // Never publish a source-only pill. Opaque indexed URLs have no verified
   // destination here; a later direct-feed item remains eligible.
   if(n.indexed&&!articleUrl_(n.url)){invalid++;continue;}
   if(!trusted){const cl=classify_(n);if(!cl){invalid++;continue;}Object.assign(n,cl);n.id=await hash(n.url);}
   if(!n.id||!n.category||!n.status){invalid++;continue;}
   if(duplicate_(n,s.history)){duplicates++;continue;}
   // Reserve BEFORE the network call. If response or execution is lost, do not repeat it.
   const record={...record_(n),pending:true};s.history=compact([...s.history,record],now);await this.save(s);
   const outcome=await deliver(this.env,n);
   if(outcome.ok){delete record.pending;sent++;s.lastDelivery={at:Date.now(),kind:outcome.kind};}
   else if(outcome.rejected){s.history=s.history.filter(x=>x!==record);rejected++;}
   else{s.uncertain++;uncertain++;}
   await this.save(s);
  }
  return {sent,duplicates,uncertain,rejected,invalid};
 }
}
