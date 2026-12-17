import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';
import {RadarCoordinator, message, parseRSS, parseYouTubeAtom} from './coordinator.js';
import {decodeSocial, socialCandidate, SOCIAL_COUNTS} from './social.js';
import {classify_, duplicate_, record_} from './editorial.js';

// Every request is intercepted. These tests cannot publish to Telegram.
const realFetch=globalThis.fetch;
const secret='test-only-'.repeat(4);
const igSecret='test-instagram-'.repeat(3);
const event=(text='Vasco negocia contratação do atacante Teste Silva por 5 milhões',extra={})=>({handle:'sergiostn_',kind:'post',public:true,text,...extra});
function harness({state={},telegram='ok'}={}){
 const stored={mode:'active',startAt:Date.now()-3600000,history:[],health:{},uncertain:0,...state};
 let current=structuredClone(stored);const calls=[];
 const env={TELEGRAM_BOT_TOKEN:'123:test',TELEGRAM_CHAT_ID:'-123',X_PUSH_SECRET:secret,IG_PUSH_SECRET:igSecret,CF_RELAY_SECRET:secret};
 const ctx={storage:{get:async()=>structuredClone(current),put:async(_,v)=>{current=structuredClone(v);}}};
 const c=new RadarCoordinator(ctx,env);
 env.RADAR_COORDINATOR={idFromName:n=>n,get:()=>({fetch:(url,init)=>c.fetch(new Request(url,init))})};
 globalThis.fetch=async(url,init={})=>{
  calls.push({url:String(url),body:init.body?JSON.parse(init.body):null});
  if(!String(url).startsWith('https://api.telegram.org/'))throw Error('Unexpected external request');
  if(telegram==='uncertain')throw Error('Simulated response loss');
  if(telegram==='rejected')return Response.json({ok:false,error_code:400},{status:400});
  return Response.json({ok:true,result:{message_id:1}});
 };
 const postRaw=(body,platform='x',headers={})=>worker.fetch(new Request('https://test/social/'+platform,{method:'POST',headers:{'Content-Type':'text/plain','X-Radar-Secret':platform==='x'?secret:igSecret,...headers},body}),env);
 const post=(v=event(),platform='x',headers={})=>postRaw(JSON.stringify(v),platform,{'Content-Type':'application/json',...headers});
 return {c,env,calls,post,postRaw,state:()=>current};
}
test.afterEach(()=>{globalThis.fetch=realFetch;});

test('normalization accepts multiline text, accents, quotes and public posts',()=>{
 const value=decodeSocial('@sergiostn_\npost\npublic\nVasco negocia "Teste"\nPreço: 5 milhões','text/plain');
 assert.equal(value.handle,'sergiostn_');assert.match(value.text,/Preço/);
 assert.ok(socialCandidate('x',value,Date.now()));
 assert.equal(decodeSocial('Canal do Pedrosa\npost\npublic\nVasco anuncia reforço','text/plain').handle,'pedrosa');
 assert.equal(decodeSocial('Sérgio Santana repostou\nrepost\npublic\nVasco vence partida','text/plain').handle,'sergiostn_');
 for(const [name,handle] of [['Diogo Dantas','diogodantas'],['Joanna de Assis','joannadeassis'],['André Hernan','andrehernan'],['Rodrigo Capelo','rodrigocapelo'],['Bruno Andrade','brunoandrd']]){
  assert.equal(decodeSocial(name+'\npost\npublic\nVasco anuncia novidade','text/plain').handle,handle);
  assert.equal(decodeSocial(name+' repostou\nrepost\npublic\nVasco anuncia novidade','text/plain').handle,handle);
 }
 for(const [name,handle] of [['ge','ge_vasco'],['Bruno Murito','brunomurito'],['Colina 1927','colina_1927'],['Tutinha','gustavotutinha'],['Gustavo Tutinha','gustavotutinha'],['ESPN Brasil','espnbrasil'],['Venê Casagrande','venecasagrande']])assert.equal(decodeSocial(name+'\npost\npublic\nVasco anuncia novidade','text/plain').handle,handle);
 assert.equal(socialCandidate('x',event(undefined,{handle:'Canal do Pedrosa'}),Date.now()).publisher,'X / @pedrosa (aviso Android)');
 assert.equal(decodeSocial('Novas notificações do post para Canal do Pedrosa e Sergio Santana\npost\npublic\nResumo agrupado','text/plain'),null);
 assert.equal(decodeSocial('{invalid','application/json'),null);
 assert.equal(decodeSocial('x'.repeat(12001),'text/plain'),null);
 assert.equal(decodeSocial('anything','application/xml'),null);
 assert.equal(socialCandidate('x',event('Mensagem privada sobre Vasco'),Date.now()),null);
 assert.equal(socialCandidate('x',event(undefined,{public:false}),Date.now()),null);
 assert.equal(socialCandidate('x',event(undefined,{handle:'unknown'}),Date.now()),null);
 assert.equal(socialCandidate('x',event(undefined,{published_at:'2000-01-01'}),Date.now()),null);
 assert.equal(socialCandidate('x',event(undefined,{kind:'reel'}),Date.now()),null);
 assert.equal(SOCIAL_COUNTS.x,94);assert.equal(SOCIAL_COUNTS.instagram,16);
 for(const handle of ['joannadeassis','gatomestre','rjufo','brunoandrd'])assert.ok(socialCandidate('x',event(undefined,{handle}),Date.now()));
 for(const handle of ['datafutebol','vasco_stats','transmissoestv_','r10score'])assert.ok(socialCandidate('x',event(undefined,{handle}),Date.now()));
 for(const handle of ['datafutebol_','brasileirao','sudamericana','forteuniao','transmissoestv_','r10score'])assert.ok(socialCandidate('instagram',event(undefined,{handle}),Date.now()));
});
test('profile links remain explicitly identified and foreign author links are rejected',()=>{
 const n=socialCandidate('x',event(undefined,{url:'https://x.com/another/status/123'}),Date.now());
 assert.equal(n.profileOnly,true);assert.equal(n.url,'https://x.com/sergiostn_');
 assert.match(message(n),/Perfil da fonte/);assert.match(message(n),/Trecho recebido por notificação/);
 const direct=socialCandidate('x',event(undefined,{url:'https://twitter.com/sergiostn_/status/123?utm_source=x'}),Date.now());
 assert.equal(direct.profileOnly,false);assert.equal(direct.url,'https://x.com/sergiostn_/status/123');
});
test('long copy-ready text keeps visible link and fits Telegram with intact Unicode',()=>{
 const n=socialCandidate('x',event('Vasco negocia Teste Silva. '+ 'Informação recebida ⚽💢 '.repeat(250)),Date.now());
 const msg=message(n);assert.ok(msg.length<=4096);assert.ok(msg.endsWith(n.url));
 assert.ok(msg.isWellFormed());assert.match(msg,/Fonte:/);assert.match(msg,/Trecho recebido/);assert.match(msg,/…/);
});
test('long titles remain comparable across publishers and new body details pass',()=>{
 const title='Vasco negocia contratação do atacante Teste Silva '+Array.from({length:50},(_,i)=>'palavra'+i).join(' ');
 const n={id:'a',title,body:title,publisher:'ESPN Brasil',site:'https://espn.com.br/',status:'Em apuração / negociação',category:'Mercado da bola',stamp:Date.now()};
 const h=[record_(n)];assert.ok(h[0].title.length>180);
 assert.equal(duplicate_({...n,id:'b'},h),true);
 const update={...n,id:'b',publisher:'Terra',site:'https://terra.com.br/',body:title+' '+'texto '.repeat(250)+'Proposta de 12 milhões por 3 anos'};
 assert.equal(duplicate_(update,h),false);assert.equal(update.updateReason,'Fonte relevante trouxe novos detalhes');
 assert.equal(duplicate_({...update,id:'c'},[...h,record_(update)]),true);
});
test('new amount, contract term and denial pass; repetition does not',()=>{
 const make=(title,id,publisher='ESPN Brasil',site='https://espn.com.br/')=>({title,id,publisher,site,...classify_({title,dedicated:true}),stamp:Date.now()});
 const first=make('Vasco negocia Teste Silva por 5 milhões','a');const history=[record_(first)];
 assert.equal(duplicate_(make(first.title,'b'),history),true);
 const sameSource=make('Vasco negocia Teste Silva por 7 milhões','c');assert.equal(duplicate_(sameSource,history),true);
 const value=make('Vasco negocia Teste Silva por 7 milhões','d','Terra','https://terra.com.br/');assert.equal(duplicate_(value,history),false);history.push(record_(value));
 const term=make('Vasco negocia Teste Silva por 7 milhões por 3 anos','e','LANCE!','https://lance.com.br/');assert.equal(duplicate_(term,history),false);history.push(record_(term));
 const denial=make('Vasco nega proposta por Teste Silva de 7 milhões por 3 anos','f','ge','https://ge.globo.com/');assert.equal(duplicate_(denial,history),false);
});
test('different wording about the same transfer is one story',()=>{
 const a={id:'a',title:'Vasco chega a acordo com o Red Bull Bragantino e acerta a contratação de Mosquera; veja os detalhes',publisher:'ESPN Brasil',site:'https://espn.com.br/',stamp:Date.now(),...classify_({title:'Vasco chega a acordo com o Red Bull Bragantino e acerta a contratação de Mosquera',dedicated:true})};
 const b={id:'b',title:'Vasco acerta contratação de atacante ex-Red Bull Bragantino até 2030',publisher:'Terra',site:'https://terra.com.br/',stamp:Date.now(),...classify_({title:'Vasco acerta contratação de atacante ex-Red Bull Bragantino até 2030',dedicated:true})};
 assert.equal(duplicate_(b,[record_(a)]),false);assert.equal(b.updateReason,'Fonte relevante trouxe novos detalhes');
 const repeat={...b,id:'c',publisher:'LANCE!',site:'https://lance.com.br/'};
 assert.equal(duplicate_(repeat,[record_(a),record_(b)]),true);
});
test('social text preserves a validated native permalink',()=>{
 const x=socialCandidate('x',event('Vasco anuncia reforço https://x.com/sergiostn_/status/123'),Date.now());
 assert.equal(x.url,'https://x.com/sergiostn_/status/123');assert.equal(x.profileOnly,false);
 const ig=socialCandidate('instagram',event('Vasco anuncia reforço https://www.instagram.com/p/Example/',{handle:'canaldopedrosa',kind:'post'}),Date.now());
 assert.equal(ig.url,'https://www.instagram.com/p/Example/');assert.equal(ig.profileOnly,false);
});
test('authentication failure never reaches coordinator or Telegram',async()=>{
 const h=harness();
 const response=await h.post(event(),'instagram',{'X-Radar-Secret':secret});
 assert.equal(response.status,401);
 assert.deepEqual(await response.json(),{ok:false,error:'unauthorized',outcome:'unauthorized'});
 assert.equal(h.calls.length,0);assert.equal(h.state().socialEvents,undefined);
});
test('malformed or grouped MacroDroid notifications return safe distinct outcomes',async()=>{
 const h=harness();
 for(const [input,headers,status,outcome] of [
  ['Sérgio Santana\npublic\nconteúdo',{},400,'invalid_event'],
  ['Novas notificações do post para Canal do Pedrosa e Sergio Santana\npost\npublic\ntexto',{},400,'grouped_notification'],
  ['{}',{'Content-Type':'application/xml'},415,'unsupported_content_type'],
  ['a'.repeat(16001),{},413,'payload_too_large'],
 ]){
  const response=await h.postRaw(input,'x',headers);
  assert.equal(response.status,status);
  assert.deepEqual(await response.json(),{ok:false,error:outcome,outcome});
 }
 assert.equal(h.calls.length,0);
 assert.equal(h.state().socialEvents,undefined);
});
test('MacroDroid plain text reaches Telegram by both routes',async()=>{
 const h=harness();
 const x=await h.postRaw('Canal do Pedrosa\npost\npublic\nVasco negocia um novo goleiro','x',{'Content-Type':'text/plain; charset=UTF-8'});
 const ig=await h.postRaw('canaldopedrosa\nreel\npublic\nVasco divulga fotos do treino','instagram');
 assert.equal((await x.json()).outcome,'sent');
 assert.equal((await ig.json()).outcome,'sent');
 assert.equal(h.calls.length,2);
});
test('concurrent duplicate notifications send once, persist diagnostic and consume one quota',async()=>{
 const h=harness();const replies=await Promise.all([h.post(),h.post()]);
 const bodies=await Promise.all(replies.map(r=>r.json()));
 assert.equal(bodies.reduce((sum,x)=>sum+x.sent,0),1);assert.equal(h.calls.length,1);
 assert.deepEqual(bodies.map(x=>x.outcome).sort(),['duplicate','sent']);
 assert.equal(h.state().social.x,1);assert.equal(h.state().socialEvents.x.outcome,'duplicate');
 assert.ok(h.state().lastSocial.at);assert.equal(h.state().history.length,1);
 assert.match(h.calls[0].body.text,/Trecho recebido/);
});
test('Instagram pilot uses same publisher and keeps visible source URL',async()=>{
 const h=harness();const r=await h.post(event('Vasco divulga treino',{handle:'canaldopedrosa',url:'https://www.instagram.com/p/Example/'}),'instagram');
 assert.equal((await r.json()).sent,1);assert.equal(h.state().social.instagram,1);
 assert.ok(h.calls[0].body.text.endsWith('https://www.instagram.com/p/Example/'));
});
test('pause, unknown profile and daily cap have persisted diagnostic',async()=>{
 let h=harness({state:{pausePublication:true}});assert.equal((await h.post()).status,409);assert.equal(h.state().socialEvents.x.outcome,'paused_or_inactive');assert.equal(h.calls.length,0);
 h=harness();assert.equal((await h.post(event(undefined,{handle:'unknown'}))).status,400);assert.equal(h.state().socialEvents.x.outcome,'source_not_allowed');assert.equal(h.calls.length,0);
 h=harness({state:{social:{day:new Date().toISOString().slice(0,10),x:150,instagram:0}}});assert.equal((await h.post()).status,429);assert.equal(h.state().socialEvents.x.outcome,'daily_cap');assert.equal(h.calls.length,0);
});
test('policy rejects irrelevant, private, and stale content without returning request data',async()=>{
 const h=harness();
 for(const [body,platform,outcome] of [
  [event('publicou uma foto',{handle:'canaldopedrosa'}),'instagram','not_relevant'],
  [event('mensagem direta sobre o Vasco'),'x','non_public_notification'],
  [event(undefined,{published_at:'2000-01-01'}),'x','post_outside_window'],
 ]){
  const response=await h.post(body,platform);
  assert.equal(response.status,400);
  assert.deepEqual(await response.json(),{ok:false,error:outcome,outcome});
  assert.equal(h.state().socialEvents[platform].outcome,outcome);
 }
 assert.equal(h.calls.length,0);
});
test('known duplicate after daily quota remains a successful no-op',async()=>{
 const h=harness();await h.post();const state=h.state();state.social.x=150;
 const again=harness({state});const r=await (await again.post()).json();assert.equal(r.duplicate,true);assert.equal(again.calls.length,0);
});
test('ambiguous Telegram delivery remains reserved and does not resend',async()=>{
 const h=harness({telegram:'uncertain'});assert.equal((await (await h.post()).json()).outcome,'delivery_uncertain');
 assert.equal(h.state().socialEvents.x.outcome,'delivery_uncertain');assert.equal(h.state().history.length,1);
 await h.post();assert.equal(h.calls.length,1);
});
test('explicit Telegram rejection is diagnosed and does not retain a reservation',async()=>{
 const h=harness({telegram:'rejected'});assert.equal((await (await h.post()).json()).outcome,'delivery_rejected');
 assert.equal(h.state().socialEvents.x.outcome,'delivery_rejected');assert.equal(h.state().history.length,0);
});
test('status reports diagnostic without storing notification text or secrets',async()=>{
 const h=harness();await h.post();const data=await (await h.c.fetch(new Request('https://internal/status'))).json();
 assert.equal(data.socialEvents.x.outcome,'sent');assert.ok(data.lastSocial.at);
 const status=JSON.stringify(data);assert.ok(!status.includes(secret));assert.ok(!status.includes('Teste Silva'));
});
test('RSS parser rejects HTML and accepts allowlisted dated entries',()=>{
 assert.throws(()=>parseRSS('<html>Denied</html>',{name:'ge',hosts:['ge.globo.com']}));
 const xml='<rss><channel><item><title>Vasco anuncia treino</title><link>https://ge.globo.com/a</link><pubDate>'+new Date().toUTCString()+'</pubDate></item></channel></rss>';
 assert.equal(parseRSS(xml,{name:'ge',hosts:['ge.globo.com']}).length,1);
 assert.equal(parseRSS(xml,{name:'UOL',hosts:['uol.com.br']}).length,0);
});
test('YouTube parser pins the official channel ID and keeps only safe canonical videos',()=>{
 const source={kind:'youtube',name:'Canal do Pedrosa',channelId:'UCYso1FunnN8smnrhdcqpWbQ'};
 const entry='<entry><yt:videoId>abcDEF123_-</yt:videoId><yt:channelId>UCYso1FunnN8smnrhdcqpWbQ</yt:channelId><title>Vasco negocia novo reforço</title><published>'+new Date().toISOString()+'</published><media:group><media:description>Informação sobre o Vasco.</media:description><media:thumbnail url="https://i.ytimg.com/vi/abcDEF123_-/hqdefault.jpg"/></media:group></entry>';
 const xml='<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/"><yt:channelId>Yso1FunnN8smnrhdcqpWbQ</yt:channelId>'+entry+'</feed>';
 const [item]=parseYouTubeAtom(xml,source);
 assert.equal(item.publisher,'Canal do Pedrosa');
 assert.equal(item.url,'https://www.youtube.com/watch?v=abcDEF123_-');
 assert.equal(item.photo,'https://i.ytimg.com/vi/abcDEF123_-/hqdefault.jpg');
 assert.equal(item.evidence,'');
 assert.equal(item.dedicated,false);
 assert.ok(classify_(item));
 assert.throws(()=>parseYouTubeAtom(xml,{...source,channelId:'UCZiYbVptd3PVPf4f6eR6UaQ'}),/mismatch/);
 assert.throws(()=>parseYouTubeAtom('<!DOCTYPE feed><feed><yt:channelId>Yso1FunnN8smnrhdcqpWbQ</yt:channelId></feed>',source),/invalid_atom/);
});
test('approved YouTube channel still requires an explicit Vasco subject',()=>{
 const generic={title:'Veja os gols da rodada',desc:'',dedicated:false};
 assert.equal(classify_(generic),null);
 assert.ok(classify_({...generic,title:'Veja os gols do Vasco na rodada'}));
});
test('failed direct source backs off while other sources continue; success clears retry',async()=>{
 const h=harness();const requests=[];
 globalThis.fetch=async url=>{requests.push(String(url));return new URL(url).hostname==='www.gazetaesportiva.com'?new Response('busy',{status:503,headers:{'Retry-After':'3600'}}):new Response('<rss><channel></channel></rss>');};
 await h.c.fetch(new Request('https://internal/tick'));
 assert.equal(h.state().health.gazeta.error,'HTTP_503');assert.ok(h.state().health.gazeta.nextAttempt>Date.now()+3500000);
 await h.c.fetch(new Request('https://internal/tick'));
 assert.equal(requests.filter(u=>new URL(u).hostname==='www.gazetaesportiva.com').length,1);assert.equal(requests.filter(u=>u.includes('pox.globo.com')).length,2);
 const state=h.state();state.health.gazeta.nextAttempt=Date.now()-1;const fresh=harness({state});
 globalThis.fetch=async()=>new Response('<rss><channel></channel></rss>');
 await fresh.c.fetch(new Request('https://internal/tick'));assert.equal(fresh.state().health.gazeta.nextAttempt,undefined);assert.equal(fresh.state().health.gazeta.failures,0);
});
test('Google refusal backs off all indexed groups while direct RSS continues',async()=>{
 const h=harness();const calls=[];
 globalThis.fetch=async url=>{calls.push(String(url));return String(url).includes('news.google.com')?new Response('busy',{status:429}):new Response('<rss><channel></channel></rss>');};
 await h.c.fetch(new Request('https://internal/tick'));await h.c.fetch(new Request('https://internal/tick'));
 assert.equal(calls.filter(u=>u.includes('news.google.com')).length,3);assert.equal(calls.filter(u=>u.includes('pox.globo.com')).length,2);
});

test('stale UOL feed is retired and never fetched',async()=>{
 const h=harness({state:{health:{uol:{error:'fetch_or_parse'}}}}),urls=[];
 globalThis.fetch=async url=>{urls.push(String(url));return new Response('<rss><channel></channel></rss>')};
 await h.c.fetch(new Request('https://internal/tick'));
 assert.equal(urls.some(u=>u.includes('rss.esporte.uol.com.br')),false);
 assert.equal(h.state().health.uol.error,'retired_stale_feed');
});
