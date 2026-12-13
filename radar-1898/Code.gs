/**
 * Radar Vascaíno 1898 — Google Apps Script V8.
 * No paid APIs. Configure secrets in Script Properties, never in source.
 */
const R = {
  maxAgeMs: 6 * 3600000, maxPerRun: 5, historySize: 180,
  topics: [
    ['SAF e questões jurídicas', /\b(saf|cade|anresf|justica|judicial|tribunal|lamacchia|recuperacao|crefisa|processo|investidor|acionista)\b/],
    ['Categorias de base', /\b(base|sub[- ]?(?:15|17|20|23)|copinha|garotos da colina)\b/],
    ['Lesões e departamento médico', /\b(lesao|lesionado|lesionado[s]?|cirurgia|departamento medico|contusao|desfalque|recuperacao fisica|machucado|exames medicos)\b/],
    ['Contratos e renovações', /\b(renova|renovacao|renovou|renovar|prorroga|vinculo|contrato|rescisao)\b/],
    ['Mercado da bola', /\b(contrata|contratacao|contratacoes|reforco|reforcos|negocia|negociacao|proposta|sondagem|mercado|transferencia|emprestimo|acerto|interesse|oferta|venda|compra|alvo)\b/],
    ['Jogos e escalações', /\b(jogo|jogos|escalacao|escalado|partida|rodada|placar|gol|gols|campeonato|brasileirao|carioca|libertadores|copa|arbitro|ingressos|classificacao|amistoso)\b/],
    ['Notícias do elenco', /\b(elenco|treino|treinamento|jogador|jogadores|atacante|goleiro|zagueiro|lateral|meia|volante|tecnico|treinador|preparacao|coletiva|entrevista|atleta|capitao)\b/]
  ],
  domains: ['ge.globo.com','espn.com.br','uol.com.br','vasco.com.br','netvasco.com.br','supervasco.com','lance.com.br','estadao.com.br','oglobo.globo.com']
};
function p_(){return PropertiesService.getScriptProperties();}
function norm_(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim();}
function plain_(s){return String(s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();}
function esc_(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function url_(s){return /^https?:\/\/[^\s<>"']+$/i.test(String(s||''))?String(s):'';}
function host_(s){const m=String(s||'').match(/^https?:\/\/([^/?#]+)/i);return m?m[1].toLowerCase().replace(/^www\./,''):'';}
function isHost_(s,d){const h=host_(s);return h===d||h.endsWith('.'+d);}
function key_(s){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s))).slice(0,25);}
function canonical_(s){return String(s).replace(/^https?:\/\/(?:www\.)?(?:fxtwitter\.com|fixupx\.com|twitter\.com)\//i,'https://x.com/').replace(/#.*$/,'').replace(/([?&])(?:utm_[^=&]+|fbclid|gclid)=[^&]*/g,'$1').replace(/\?&/,'?').replace(/[?&]+$/,'');}
function google_(q){return 'https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=pt-BR&gl=BR&ceid=BR:pt-419';}
function sources_(){
 const pr=p_(), all=[{name:'Google Notícias',url:google_('("Vasco da Gama" OR "Vasco" OR "cruz-maltino") when:1d'),google:true}];
 const group=R.domains.map(d=>'site:'+d).join(' OR ');
 const rotation=[
   {name:'UOL',url:'https://rss.esporte.uol.com.br/futebol/clubes/vasco.xml',dedicated:true},
   {name:'Portais selecionados',url:google_('("Vasco" OR "cruz-maltino") ('+group+') when:1d'),google:true},
   {name:'ge',url:pr.getProperty('GE_RSS_URL')||google_('Vasco site:ge.globo.com when:1d'),google:!pr.getProperty('GE_RSS_URL'),dedicated:!!pr.getProperty('GE_RSS_URL')},
   {name:'Vasco oficial',url:pr.getProperty('VASCO_RSS_URL')||google_('Vasco site:vasco.com.br when:1d'),google:!pr.getProperty('VASCO_RSS_URL'),dedicated:!!pr.getProperty('VASCO_RSS_URL')}
 ];
 const cursor=Number(pr.getProperty('CURSOR')||0);
 all.push(rotation[cursor%rotation.length]);
 // Opt-in only after checking authorization, feed availability and handles.
 if(pr.getProperty('ENABLE_X_FEEDS')==='true'){
   const handles=(pr.getProperty('X_HANDLES')||'').split(',').map(x=>x.trim().replace(/^@/,'')).filter(x=>/^[a-z0-9_]{1,15}$/i.test(x));
   if(handles.length){const batch=Math.min(handles.length,Math.max(1,Math.min(3,Number(pr.getProperty('X_FEEDS_PER_RUN'))||1)));for(let i=0;i<batch;i++){const h=handles[(cursor*batch+i)%handles.length];all.push({name:'X / @'+h,url:'https://fxtwitter.com/'+h+'/feed.xml?count=15&safe=1',x:true,handle:h});}}
 }
 pr.setProperty('CURSOR',String((cursor+1)%1000000));return all;
}
function child_(e,k){const x=e.getChildren().find(a=>a.getName()===k);return x?x.getText():'';}
function attr_(e,k){const a=e.getAttribute(k);return a?a.getValue():'';}
function parse_(xml,s){
 const root=XmlService.parse(xml).getRootElement(), channel=root.getChildren().find(e=>e.getName()==='channel')||root;
 return channel.getChildren().filter(e=>['item','entry'].includes(e.getName())).slice(0,35).map(e=>{
  const link=e.getChildren().find(x=>x.getName()==='link'&&(!attr_(x,'rel')||attr_(x,'rel')==='alternate'));
  let u=url_(link?(attr_(link,'href')||link.getText()):child_(e,'guid'));if(!u)return null;
  const se=e.getChildren().find(x=>x.getName()==='source');
  const publisher=s.google&&se?plain_(se.getText()):s.name;
  const pubsite=se?attr_(se,'url'):u;
  let title=plain_(child_(e,'title'));
  if(s.google&&publisher&&title.endsWith(' - '+publisher))title=title.slice(0,-publisher.length-3);
  const desc=plain_(child_(e,'description')||child_(e,'summary')||child_(e,'content'));
  const stamp=Date.parse(child_(e,'pubDate')||child_(e,'published')||child_(e,'updated'));
  if(!title||!Number.isFinite(stamp))return null;
  const directOfficial=!s.google&&!s.x&&isHost_(u,'vasco.com.br');
  return {title:title.slice(0,700),desc:s.x?desc.slice(0,900):'',url:s.x&&typeof xPost_==='function'?(xPost_(canonical_(u),[String(s.handle||'').toLowerCase()])||{url:canonical_(u)}).url:canonical_(u),publisher,stamp,dedicated:!!s.dedicated,x:!!s.x,official:directOfficial||(s.x&&/^vascodagama$/i.test(s.handle||'')),indexed:!!s.google,site:pubsite};
 }).filter(Boolean);
}
function classify_(n){
 const t=norm_(n.title+' '+n.desc);
 if(!n.dedicated&&!/\b(vasco|vascaino[s]?|cruz[- ]maltino[s]?|gigante da colina|sao januario)\b/.test(t))return null;
 if(/\b(basquete|beach soccer|futebol americano|futsal|volei|remo olimpico|e-sports)\b/.test(t))return null;
 const category=(R.topics.find(x=>x[1].test(t))||[])[0]||'Notícias do elenco';
 const uncertain=/\b(rumor|rumores|especulacao|pode|poderia|sondagem|interesse|negociacao|negocia|estuda|avalia|possivel|proposta|mira|alvo|encaminha|perto|suposto)\b/.test(t);
 const denial=/\b(desmente|desmentiu|nega|negou|nao confirma|nao contratou|nao vai)\b/.test(t);
 const status=denial?'Desmentido ou negativa — conferir fonte':uncertain?'Em apuração / negociação':n.official?'Fonte oficial do clube':'Informação divulgada pela fonte';
 return {category,status};
}
function tokens_(t){return [...new Set(norm_(t).split(' ').filter(w=>w.length>2&&!['vasco','vascaino','cruz-maltino','colina','para','com','dos','das','por','uma','que','novo','nova','clube','futebol','sobre'].includes(w)))];}
function detail_(t){return (norm_(t).match(/\b(?:\d+(?:[.,]\d+)?(?:\s*(?:milhoes|milhao|mil|anos|meses|dias))?|oficial|anuncia|assina|desmente|nega|renova|fecha|acerto|confirmado|confirmada)\b/g)||[]).sort().join('|');}
function duplicate_(n,h){
 const a=tokens_(n.title);
 return h.some(x=>{
  if(x.id===n.id)return true;
  if(x.status!==n.status||x.category!==n.category||x.detail!==detail_(n.title))return false;
  const b=tokens_(x.title), union=new Set(a.concat(b)).size;
  return a.length>=3&&b.length>=3&&union>0&&a.filter(y=>b.includes(y)).length/union>=0.80;
 });
}
function load_(){let a=[];for(let i=0;i<9;i++){try{a=a.concat(JSON.parse(p_().getProperty('H'+i)||'[]'));}catch(e){throw Error('Histórico inválido: H'+i);}}return a.filter(x=>x.stamp>Date.now()-48*3600000);}
function save_(h){
 h=h.slice(-R.historySize);const out={};
 for(let i=0;i<9;i++)out['H'+i]=JSON.stringify(h.slice(i*20,(i+1)*20));p_().setProperties(out);
}
function record_(n){return {id:n.id,title:n.title.slice(0,180),status:n.status,category:n.category,detail:detail_(n.title).slice(0,100),stamp:n.stamp};}
function telegram_(n){
 const pr=p_(),token=pr.getProperty('TELEGRAM_BOT_TOKEN'),chat=pr.getProperty('TELEGRAM_CHAT_ID');
 if(!token||!chat)throw Error('Configure TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID.');
 const preview=n.x?n.url.replace(/^https:\/\/x\.com\//,'https://fxtwitter.com/'):n.url;
 const msg='💢 <b>RADAR VASCAÍNO 1898 | '+esc_(n.category.toUpperCase())+'</b>\n\n<b>'+esc_(n.title)+'</b>'+
 (n.x&&n.desc&&norm_(n.desc)!==norm_(n.title)?'\n\n'+esc_(n.desc.slice(0,500)):'')+
 '\n\n📰 Fonte: '+esc_(n.publisher)+(n.indexed?' (via Google Notícias)':'')+'\n🔎 '+esc_(n.status)+
 '\n🕒 '+Utilities.formatDate(new Date(n.stamp),'America/Belem','dd/MM HH:mm')+
 '\n<a href="'+esc_(n.url)+'">'+(n.indexed?'Abrir notícia indexada':'Ler publicação original')+'</a>';
 const res=UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'post',contentType:'application/json',payload:JSON.stringify({chat_id:chat,text:msg,parse_mode:'HTML',link_preview_options:{url:preview,prefer_large_media:true,show_above_text:true}}),muteHttpExceptions:true});
 if(res.getResponseCode()!==200)throw Error('Telegram HTTP '+res.getResponseCode());
}
function collect_(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(100))return;
 const started=Date.now(),pr=p_();
 try{
  // 70 min budget leaves margin for execution overhead and manual tests.
  const day=Utilities.formatDate(new Date(),'UTC','yyyy-MM-dd');
  if(pr.getProperty('BUDGET_DAY')!==day){pr.setProperties({BUDGET_DAY:day,RUNTIME_MS:'0'});}
  if(Number(pr.getProperty('RUNTIME_MS')||0)>70*60000)return;
  const since=Number(pr.getProperty('START_AT')||Date.now());
  if(!pr.getProperty('START_AT'))pr.setProperty('START_AT',String(since));
  const ss=sources_(),history=load_();let items=[];
  // Individual source failure does not prevent other sources.
  try{
   const replies=UrlFetchApp.fetchAll(ss.map(s=>({url:s.url,muteHttpExceptions:true,followRedirects:true,headers:{Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml'}})));
   replies.forEach((r,i)=>{try{if(r.getResponseCode()!==200)throw Error('HTTP '+r.getResponseCode());items=items.concat(parse_(r.getContentText(),ss[i]));}catch(e){console.warn(ss[i].name+': '+e.message);}});
  }catch(e){console.warn('Falha no lote de fontes: '+e.message);}
  if(typeof xBackups_==='function'){try{items=items.concat(xBackups_());}catch(e){console.warn('Rotas X de reserva indisponíveis');}}
  items=items.filter(n=>n.stamp>=Math.max(since,Date.now()-R.maxAgeMs)&&n.stamp<=Date.now()+5*60000).sort((a,b)=>a.stamp-b.stamp);
  let sent=0;
  for(const n of items){
   if(sent>=R.maxPerRun)break;
   const c=classify_(n);if(!c)continue;Object.assign(n,c,{id:key_(n.url)});
   if(duplicate_(n,history))continue;
   try{telegram_(n);history.push(record_(n));save_(history);sent++;}catch(e){console.warn('Envio falhou: '+e.message);break;}
  }
 }finally{
  pr.setProperty('RUNTIME_MS',String(Number(pr.getProperty('RUNTIME_MS')||0)+Date.now()-started));lock.releaseLock();
 }
}
function instalarRadar(){
 const pr=p_();if(!pr.getProperty('TELEGRAM_BOT_TOKEN')||!pr.getProperty('TELEGRAM_CHAT_ID'))throw Error('Configure o bot antes de instalar.');
 if(!pr.getProperty('START_AT'))pr.setProperty('START_AT',String(Date.now()));
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='collect_').forEach(t=>ScriptApp.deleteTrigger(t));
 ScriptApp.newTrigger('collect_').timeBased().everyMinutes(1).create();
}
function pararRadar(){ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='collect_').forEach(t=>ScriptApp.deleteTrigger(t));}
function testarFontes(){
 const p=p_(),c=p.getProperty('CURSOR');try{
  for(let i=0;i<4;i++){sources_().forEach(s=>{try{const r=UrlFetchApp.fetch(s.url,{muteHttpExceptions:true});console.log(s.name+' HTTP '+r.getResponseCode()+' itens: '+(r.getResponseCode()===200?parse_(r.getContentText(),s).length:0));}catch(e){console.warn(s.name+': '+e.message);}});}
 }finally{p.setProperty('CURSOR',c||'0');}
}
function testarTelegram(){
 telegram_({title:'Mensagem de teste do Radar 1898 (não é notícia)',url:'https://vasco.com.br/',publisher:'Teste técnico',category:'Sistema',status:'Teste de integração',stamp:Date.now()});
}
function testarRegras(){
 function ok(x,m){if(!x)throw Error(m);}
 const n={title:'Vasco negocia contratação de atacante',desc:'',dedicated:false};
 const c=classify_(n);ok(c.category==='Mercado da bola'&&c.status.indexOf('apuração')>=0,'Negociação');
 ok(classify_({title:'Flamengo contrata atacante',desc:''})===null,'Filtro de clube');
 ok(classify_({title:'Vasco anuncia reforço para o sub-20',desc:''}).category==='Categorias de base','Base');
 const a=Object.assign(n,c,{id:'1',stamp:Date.now()});ok(duplicate_(a,[record_(a)]),'Duplicata');
 ok(!duplicate_(Object.assign({},a,{id:'2',title:'Vasco anuncia contratação de atacante por 20 milhões',status:'Fonte oficial do clube'}),[record_(a)]),'Atualização');
 console.log('5 verificações concluídas.');
}
