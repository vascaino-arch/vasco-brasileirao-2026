/**
 * Radar Vascaíno 1898 — V4.0 / Google Apps Script V8.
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
  domains: ['ge.globo.com','espn.com.br','uol.com.br','vasco.com.br','lance.com.br','estadao.com.br','oglobo.globo.com','itatiaia.com.br','cnnbrasil.com.br','gazetaesportiva.com','terra.com.br','band.com.br','r7.com','odia.ig.com.br','tupi.fm']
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
// Editorial exclusion chosen by the operator. Portal routes only, not social profiles.
const EXCLUDED_PORTALS=['netvasco.com.br','supervasco.com','supervasco.com.br'];
function portalExcluded_(publisher,site,url){
 const name=norm_(publisher);
 // Admit YouTube only when the channel name itself is on the editorial allowlist.
 const video=/\b(?:youtube|youtu be)\b/.test(name)||[site,url].some(v=>/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(String(v||'')));
 if(video){
  const approved=['pedrosa','canal do pedrosa','colina 1927','colina em foco','oh vida oh vasco','fabio azevedo','cazetv','caze tv','danteskoo','atencao vascainos'];
  const channel=name.replace(/\s*[-|]\s*youtube\s*$/,'').trim();
  if(!approved.includes(channel))return true;
 }
 const address=v=>/^https?:\/\//i.test(String(v||''))?String(v):'https://'+String(v||'');
 return /^(?:net\s*vasco|super\s*vasco)\b/.test(name)||EXCLUDED_PORTALS.some(d=>isHost_(address(site),d)||isHost_(address(url),d));
}
function google_(q){return 'https://news.google.com/rss/search?q='+encodeURIComponent(q+' '+EXCLUDED_PORTALS.map(d=>'-site:'+d).join(' '))+'&hl=pt-BR&gl=BR&ceid=BR:pt-419';}
function sources_(){
 const pr=p_(), all=[{name:'Google Notícias',url:google_('("Vasco da Gama" OR "Vasco" OR "cruz-maltino") when:1d'),google:true}];
 const group=R.domains.map(d=>'site:'+d).join(' OR ');
 const rotation=[
   {name:'UOL (busca indexada de reserva)',url:google_('Vasco site:uol.com.br when:3d'),google:true},
   {name:'Portais selecionados',url:google_('("Vasco" OR "cruz-maltino") ('+group+') when:1d'),google:true},
   {name:'ge',url:pr.getProperty('GE_RSS_URL')||google_('Vasco site:ge.globo.com when:1d'),google:!pr.getProperty('GE_RSS_URL'),dedicated:!!pr.getProperty('GE_RSS_URL')},
   {name:'Vasco oficial',url:pr.getProperty('VASCO_RSS_URL')||google_('Vasco site:vasco.com.br when:7d'),google:!pr.getProperty('VASCO_RSS_URL'),dedicated:!!pr.getProperty('VASCO_RSS_URL')}
 ];
 const cursor=Number(pr.getProperty('CURSOR')||0);
 // Cloudflare adds parallel coverage; local collection remains a fallback if relay stops.
 all.push(...rotation); // All portal search groups each tick; runtime guard remains in collect_.
 // Opt-in only after checking authorization, feed availability and handles.
 if(pr.getProperty('ENABLE_X_FEEDS')==='true'){
   const handles=(pr.getProperty('X_HANDLES')||'').split(',').map(x=>x.trim().replace(/^@/,'')).filter(x=>/^[a-z0-9_]{1,15}$/i.test(x));
   if(handles.length&&!fxPaused_()){const batch=Math.min(handles.length,Math.max(1,Math.min(3,Math.floor(Number(pr.getProperty('X_FEEDS_PER_RUN'))||1))));for(let i=0;i<batch;i++){const h=handles[(cursor*batch+i)%handles.length];all.push(fxSource_(h));}}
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
  if(!s.x&&portalExcluded_(publisher,pubsite,u))return null;
  let title=plain_(child_(e,'title'));
  if(s.google&&publisher&&title.endsWith(' - '+publisher))title=title.slice(0,-publisher.length-3);
  const desc=plain_(child_(e,'description')||child_(e,'summary')||child_(e,'content'));
  const stamp=Date.parse(child_(e,'pubDate')||child_(e,'published')||child_(e,'updated'));
  if(!title||!Number.isFinite(stamp))return null;
  const directOfficial=!s.google&&!s.x&&isHost_(u,'vasco.com.br');
  const photo=rssPhoto_(e);
  return {title:title.slice(0,700),desc:s.x?desc.slice(0,900):'',evidence:!s.google&&!s.x?desc.slice(0,500):'',url:s.x&&typeof xPost_==='function'?(xPost_(canonical_(u),[String(s.handle||'').toLowerCase()])||{url:canonical_(u)}).url:canonical_(u),publisher,stamp,photo,dedicated:!!s.dedicated,x:!!s.x,official:directOfficial||(s.x&&/^vascodagama$/i.test(s.handle||'')),indexed:!!s.google,site:pubsite};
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
// V3.4: conservative story matching + material changes from available text.
// No inference from headline length, publisher reputation, or elapsed time.
function storyTokens_(t){
 const skip=new Set(['vasco','vascaino','vascainos','cruz-maltino','gigante','colina','para','com','dos','das','por','uma','que','novo','nova','clube','futebol','sobre','veja','saiba','entenda','detalhes','noticia','noticias','hoje','agora','apos','mais','ainda','tambem','segundo','jornalista','fonte','exclusivo','exclusiva','atualizacao','informacao','informacoes','como','quanto','quando','onde','porque','pelo','pela','pode','deve']);
 const canonical={negocia:'negoci',negociacao:'negoci',negociacoes:'negoci',contrata:'contrat',contratacao:'contrat',contratar:'contrat',contratado:'contrat',reforco:'contrat',renova:'renov',renovacao:'renov',renovou:'renov',renovar:'renov',acertou:'acerto',acerta:'acerto',fechou:'fecha',assina:'assin',assinou:'assin',assinatura:'assin',anunciou:'anuncia',anuncio:'anuncia',propostas:'proposta',milhao:'milhoes'};
 return [...new Set(norm_(t).split(' ').filter(w=>w.length>2&&!skip.has(w)&&!/^\d+$/.test(w)).map(w=>canonical[w]||w))];
}
const STORY_GENERIC=new Set(['negoci','contrat','renov','acerto','fecha','assin','anuncia','proposta','atacante','zagueiro','goleiro','lateral','meia','volante','jogador','tecnico','treinador','equipe','elenco','mercado','temporada','contrato','milhoes','anos','meses','dias','reais','euros','dolares','interesse','sondagem','compra','venda','valor','valores','salario','emprestimo','transferencia','oficial','confirmado','confirmada','diretoria','presidente','empresario','partida','jogo','jogos','lesao','exames','medicos','treino','decisao','justica','processo','tribunal','documento','comunicado','identificadores']);
function storyRelated_(n,x){
 if(n.id&&n.id===x.id)return true;
 if(norm_(n.title)===norm_(x.title))return true;
 const market=['Mercado da bola','Contratos e renovações'];
 if(n.category!==x.category&&!(market.includes(n.category)&&market.includes(x.category)))return false;
 // New institutional document numbers must not be merged into a generic alert.
 if(n.receivedOnly&&/ANRESF — site institucional/.test(n.publisher||''))return false;
 const a=storyTokens_(n.title),b=storyTokens_(x.title);
 const shared=a.filter(w=>b.includes(w)),min=Math.min(a.length,b.length),union=new Set(a.concat(b)).size;
 if(min<2||!union||!shared.some(w=>!STORY_GENERIC.has(w)))return false;
 return (shared.length>=3&&shared.length/min>=.75&&shared.length/union>=.42)||
        (shared.length>=2&&shared.length===min&&shared.length/union>=.5&&shared.some(w=>['negoci','contrat','renov','assin','acerto','proposta'].includes(w)));
}
function editorialStage_(s){return /Desmentido|negativa/.test(s||'')?'denial':/apuração|negociação/.test(s||'')?'rumor':'report';}
function editorialFacts_(n){
 // Google News descriptions often contain lists of other articles, not summaries.
 // Use the actual headline, social text and direct RSS excerpt only.
 const excerpts=[n.body||n.title||'',n.desc||'',n.evidence||''].filter(Boolean);
 const raw=[...new Set(excerpts)].join(' ').slice(0,9000).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const clean=norm_(raw),facts=new Set();
 const add=f=>{if(facts.size<9&&f.length<=55)facts.add(f);};
 // Keep decimal and currency context; ignore bare clickbait counts.
 const amounts=raw.matchAll(/(?:\b(r\$|us\$|€|usd|eur|brl)\s*)?(\d+(?:[.,]\d+)*)(?:\s*(bilhoes|bilhao|milhoes|milhao|mil|reais|euros|dolares|%|por cento|anos|ano|meses|mes|dias|dia|semanas|semana|parcelas|parcela|jogos|jogo))?/g);
 for(const m of amounts){
  if(!m[1]&&!m[3])continue;
  const unit=({bilhao:'bilhoes',milhao:'milhoes',ano:'anos',mes:'meses',dia:'dias',semana:'semanas',parcela:'parcelas',jogo:'jogos','por cento':'%'})[m[3]]||m[3]||'';
  const currency=({'r$':'brl','us$':'usd','€':'eur'})[m[1]]||m[1]||'';
  add('num:'+m[2].replace(/(\d)\.(?=\d{3}(?:\D|$))/g,'$1').replace(',','.')+' '+unit+(currency?' '+currency:''));
 }
 for(const m of raw.matchAll(/\b(?:ate|em|dia|prazo de)\s+(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|20[2-4]\d)\b/g))add('data:'+m[1]);
 const cues=[
  ['opcao-compra',/\bopcao de compra\b/],['obrigacao-compra',/\bobrigacao de compra\b/],['proposta-formal',/\bproposta (?:formal|oficial|enviada|apresentada)\b/],
  ['emprestimo',/\bemprestimo\b/],['salario',/\b(?:salario|salarios|remuneracao)\b/],['bonus',/\b(?:bonus|luvas|premiacao)\b/],
  ['parcelamento',/\b(?:parcelas|parcelamento|parcelado)\b/],['direitos-economicos',/\bdireitos economicos\b/],
  ['exames',/\bexames medicos\b/],['chegada',/\b(?:desembarque|desembarca|desembarcou|chegada ao rio)\b/],
  ['assinatura',/\b(?:assinou|assina|assinatura do contrato)\b/],['acordo',/\b(?:acordo fechado|acerto fechado|acertou a contratacao|fechou a contratacao|acordo verbal|acordo encaminhado)\b/],
  ['cirurgia',/\b(?:cirurgia|operacao cirurgica)\b/],['diagnostico',/\b(?:ruptura|fratura|lesao muscular|lesao ligamentar|entorse)\b/],
  ['liminar',/\b(?:liminar|tutela de urgencia)\b/],['decisao',/\b(?:decisao judicial|sentenca|acordao)\b/],['prazo',/\b(?:prazo de|contrato ate|contrato valido ate)\b/]
 ];
 for(const [tag,re] of cues)if(re.test(clean))add('det:'+tag);
 return [...facts].sort();
}
function factsFromRecord_(x){return Array.isArray(x.facts)?x.facts:editorialFacts_({title:x.title});}
function duplicate_(n,h){
 const matches=h.filter(x=>storyRelated_(n,x));
 delete n.updateReason;
 if(!matches.length)return false;
 const facts=editorialFacts_(n),known=new Set(matches.flatMap(factsFromRecord_));
 const novel=facts.filter(f=>!known.has(f));
 const stage=editorialStage_(n.status);
 const last=matches[matches.length-1],oldStage=editorialStage_(last.status);
 const alreadyStage=matches.some(x=>editorialStage_(x.status)===stage);
 const exactPrior=matches.some(x=>norm_(x.title)===norm_(n.title)&&editorialStage_(x.status)===stage);
 if(novel.length){n.updateReason='Novos detalhes na fonte';return false;}
 if(!exactPrior&&!alreadyStage&&(stage==='denial'||(stage==='report'&&oldStage==='rumor'))){
  n.updateReason=stage==='denial'?'Negativa ou desmentido':'Evolução da apuração';return false;
 }
 // Existing same-URL records without evidence remain compatible; preserve new
 // institutional identifiers rather than collapsing two distinct documents.
 if(n.receivedOnly&&/ANRESF — site institucional/.test(n.publisher||'')&&matches.some(x=>x.id===n.id&&x.detail!==detail_(n.title).slice(0,100)))return false;
 return true;
}
function load_(){let a=[];for(let i=0;i<9;i++){try{a=a.concat(JSON.parse(p_().getProperty('H'+i)||'[]'));}catch(e){throw Error('Histórico inválido: H'+i);}}return a.filter(x=>x.stamp>Date.now()-48*3600000);}
function utf8Size_(s){
 let n=0;for(const ch of s){const p=ch.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}return n;
}
function historyChunks_(h){
 // Keep the existing nine property keys; reserve margin below 9 KB/value.
 const out=Array.from({length:9},()=>[]);let i=8;
 for(const x of h.slice(-R.historySize).reverse()){
  let next=[x,...out[i]];
  if(utf8Size_(JSON.stringify(next))>8000){if(i===0)break;i--;next=[x];if(utf8Size_(JSON.stringify(next))>8000)continue;}
  out[i]=next;
 }
 return out.map(a=>JSON.stringify(a));
}
function save_(h){const out={};historyChunks_(h).forEach((v,i)=>out['H'+i]=v);p_().setProperties(out);}
function record_(n){return {id:n.id,title:n.title.slice(0,700),status:n.status,category:n.category,detail:detail_(n.title).slice(0,100),facts:editorialFacts_(n),stamp:n.stamp};}
// V3.5: public publisher thumbnails, no paywall bypass or invented images.
const ARTICLE_HOSTS=[...R.domains,'globoesporte.globo.com','espn.com'];
const IMAGE_HOSTS=[...ARTICLE_HOSTS,'glbimg.com','espncdn.com','uolcdn.com','globo.com'];
function httpsKnown_(raw,hosts){
 const u=String(raw||'').trim().replace(/&amp;/gi,'&').replace(/&#38;/g,'&');
 if(u.length>2048||!/^https:\/\/[a-z0-9.-]+(?:\/[^\s<>"'\\]*)?$/i.test(u))return '';
 return hosts.some(d=>isHost_(u,d))&&!portalExcluded_('',u,u)?u:'';
}
function photoUrl_(raw){
 const u=httpsKnown_(raw,IMAGE_HOSTS);
 if(!u||/\/(?:logo[s]?|favicon|avatar[s]?|placeholder[s]?)(?:[\/._-]|$)/i.test(u)||/\.(?:svg|gif|ico)(?:[?#]|$)/i.test(u))return '';
 return u;
}
function rssPhoto_(item){
 const candidates=[];
 const visit=(node,depth)=>{
  if(depth>2)return;
  for(const e of node.getChildren()){
   const name=e.getName(),ns=e.getNamespace(),uri=ns?ns.getURI():'',type=attr_(e,'type'),medium=attr_(e,'medium');
   if(name==='thumbnail'&&/search\.yahoo\.com\/mrss/.test(uri))candidates.push(attr_(e,'url'));
   if(name==='content'&&/search\.yahoo\.com\/mrss/.test(uri)&&(medium==='image'||/^image\//i.test(type)))candidates.push(attr_(e,'url'));
   if(name==='enclosure'&&/^image\//i.test(type))candidates.push(attr_(e,'url'));
   if(name==='group'&&/search\.yahoo\.com\/mrss/.test(uri))visit(e,depth+1);
  }
 };
 visit(item,0);return candidates.map(photoUrl_).find(Boolean)||'';
}
function articleUrl_(raw){
 const u=httpsKnown_(raw,ARTICLE_HOSTS);
 return u&&/^https:\/\/[^/]+\/[^?#/][^?#]*/i.test(u)?u:'';
}
function ogPhoto_(html,page){
 const head=String(html||'').slice(0,200000).split(/<\/head\s*>/i)[0],values={};
 for(const m of head.matchAll(/<meta\b[^>]*>/gi)){
  const attrs={};
  for(const a of m[0].matchAll(/([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/gi))attrs[a[1].toLowerCase()]=a[2]??a[3]??a[4]??'';
  const key=String(attrs.property||attrs.name||'').toLowerCase();
  if(['og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src'].includes(key)&&!values[key])values[key]=attrs.content||'';
 }
 for(const k of ['og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src']){
  let u=values[k]||'';
  if(u.startsWith('//'))u='https:'+u;
  else if(u.startsWith('/')&&page)u=page.match(/^https:\/\/[^/]+/i)[0]+u;
  const photo=photoUrl_(u);if(photo)return photo;
 }
 return '';
}
function publicArticleMeta_(n){
 const provided=photoUrl_(n.photo),direct=articleUrl_(n.url);
 if(provided)return {photo:provided,link:direct||n.url};
 if(n.profileOnly||n.x||n.ig||n.receivedOnly)return {photo:'',link:n.url};
 let page=direct;
 try{
  // Standard public HTTP redirects only; no opaque Google ID decoding.
  if(!page&&n.indexed&&/^https:\/\/news\.google\.com\/rss\/articles\/[A-Za-z0-9_-]+(?:\?[^<>"'\s]*)?$/i.test(n.url)){
   const res=UrlFetchApp.fetch(n.url,{muteHttpExceptions:true,followRedirects:false});
   if([301,302,303,307,308].includes(res.getResponseCode())){
    const headers=res.getAllHeaders();const k=Object.keys(headers).find(x=>x.toLowerCase()==='location');
    page=articleUrl_(k?String(headers[k]):'');
   }
  }
  if(!page)return {photo:'',link:n.url};
  const res=UrlFetchApp.fetch(page,{muteHttpExceptions:true,followRedirects:false,headers:{Accept:'text/html',Range:'bytes=0-199999'}});
  if(![200,206].includes(res.getResponseCode()))return {photo:'',link:page};
  return {photo:ogPhoto_(res.getContentText(),page),link:page};
 }catch(e){return {photo:'',link:page||n.url};}
}
function photoRejected_(code,body){return [400,413,415].includes(code)&&body&&body.ok===false;}
function photoCaption_(msg,n,link){
 if(msg.length<=1024)return msg;
 const s='💢 <b>RADAR VASCAÍNO 1898 | '+esc_(n.category.toUpperCase())+'</b>\n\n'+
 (n.updateReason?'🆕 <b>ATUALIZAÇÃO — '+esc_(n.updateReason.slice(0,100))+'</b>\n\n':'')+
 '<b>'+esc_(n.title.slice(0,350))+'</b>\n\n📰 Fonte: '+esc_(n.publisher.slice(0,100))+'\n🔎 '+esc_(n.status.slice(0,100))+
 '\n🕒 '+Utilities.formatDate(new Date(n.stamp),'America/Belem','dd/MM HH:mm')+
 '\n<a href="'+esc_(link)+'">'+(n.indexed&&link===n.url?'Abrir notícia indexada':'Ler publicação original')+'</a>';
 return s.length<=1024?s:'';
}
function telegramRequest_(token,method,payload){
 let res;try{res=UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'post',contentType:'application/json',payload:JSON.stringify(payload),muteHttpExceptions:true});}
 catch(e){throw Error('Telegram: falha de transporte, entrega não confirmada');}
 let body=null;try{body=JSON.parse(res.getContentText());}catch(e){}
 return {code:res.getResponseCode(),body};
}
function noteDelivery_(kind){try{p_().setProperty('RADAR_LAST_DELIVERY',JSON.stringify({at:Date.now(),kind}));}catch(e){console.warn('RADAR: não foi possível gravar o indicador de entrega');}}
// V4: optional Cloudflare publisher. Legacy delivery remains default.
function centralActive_(){return p_().getProperty('RADAR_PUBLISH_MODE')==='cloudflare';}
function centralRequest_(action,payload){
 const pr=p_(),base=String(pr.getProperty('RADAR_CF_URL')||'').replace(/\/+$/,''),secret=pr.getProperty('CF_RELAY_SECRET');
 if(!/^https:\/\/radar-vascaino-1898\.[a-z0-9-]+\.workers\.dev$/i.test(base)||!secret||secret.length<32)throw Error('Configure RADAR_CF_URL e CF_RELAY_SECRET nas propriedades do script.');
 let response;
 try{response=UrlFetchApp.fetch(base+'/internal/radar/'+action,{method:'post',contentType:'application/json',headers:{'X-Radar-Secret':secret},payload:JSON.stringify(payload||{}),followRedirects:false,muteHttpExceptions:true});}
 catch(e){throw Error('Coordenador Cloudflare: transporte indisponível, sem envio local de emergência.');}
 let v;try{v=JSON.parse(response.getContentText());}catch(e){throw Error('Coordenador Cloudflare: resposta inválida.');}
 if(response.getResponseCode()!==200||!v.ok){
  const reason=String(v.error||'not_delivered');
  throw Error('Coordenador Cloudflare: '+(/^[a-z_]{1,60}$/.test(reason)?reason:'request_failed'));
 }
 return v;
}
function centralPublish_(n){
 const meta=publicArticleMeta_(n);
 const candidate={...n,id:n.id||key_(n.url+'|'+n.title),url:meta.link,photo:meta.photo};
 const result=centralRequest_('submit',{items:[candidate]});
 if(result.sent===1){noteDelivery_('cloudflare');return true;}
 if(result.duplicates===1)return false;
 throw Error('Entrega pelo coordenador não confirmada.');
}
// Run once after the V4 Worker is Ready and the two Telegram secrets are set there.
function ativarPublicacaoCloudflare(){
 const pr=p_(),lock=LockService.getScriptLock();
 if(!lock.tryLock(10000))throw Error('Radar ocupado; execute novamente.');
 try{
  if(!centralActive_()){
   const control={history:load_(),pauseCollection:pr.getProperty('RADAR_PAUSE_COLLECTION')==='true',pausePublication:pr.getProperty('RADAR_PAUSE_PUBLICATION')==='true'};
   centralRequest_('prepare',control);
   // The old publisher is disabled BEFORE the independent cron is activated.
   pr.setProperty('RADAR_PUBLISH_MODE','cloudflare');
  }
  const r=centralRequest_('activate',{});
  console.log('Publicação central ativada: '+r.mode+'. Google encaminha candidatos; Cloudflare publica diretamente.');
 }finally{lock.releaseLock();}
}
function diagnosticarPublicacaoCloudflare(){
 const s=centralRequest_('status',{});
 console.log(JSON.stringify({mode:s.mode,history:s.history,lastDelivery:s.lastDelivery,lastSocial:s.lastSocial,socialEvents:s.socialEvents,lastCycle:s.lastCycle,health:s.health,uncertain:s.uncertain,pauseCollection:s.pauseCollection,pausePublication:s.pausePublication}));
}
function voltarPublicacaoGoogle(){
 const pr=p_(),lock=LockService.getScriptLock();
 if(!lock.tryLock(10000))throw Error('Radar ocupado; execute novamente.');
 try{
  // Freeze central sender before returning to Google; import reservations too.
  const r=centralRequest_('export-pause',{});
  if(!Array.isArray(r.history))throw Error('Histórico central inválido; nenhuma mudança de modo.');
  const h=load_(),merged=new Map();
  for(const x of h.concat(r.history))merged.set(x.id+'|'+x.title+'|'+x.status,x);
  save_([...merged.values()].sort((a,b)=>a.stamp-b.stamp));
  pr.deleteProperty('RADAR_PUBLISH_MODE');
  console.log('Publicação direta Google restaurada; histórico central incorporado.');
 }finally{lock.releaseLock();}
}

function telegram_(n){
 const pr=p_(),token=pr.getProperty('TELEGRAM_BOT_TOKEN'),chat=pr.getProperty('TELEGRAM_CHAT_ID');
 if(pr.getProperty('RADAR_PAUSE_PUBLICATION')==='true')throw Error('Publicações pausadas pelo administrador');
 if(centralActive_())return centralPublish_(n);
 if(!token||!chat)throw Error('Configure TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID.');
 const meta=publicArticleMeta_(n),preview=meta.link;
 const msg='💢 <b>RADAR VASCAÍNO 1898 | '+esc_(n.category.toUpperCase())+'</b>\n\n'+(n.updateReason?'🆕 <b>ATUALIZAÇÃO — '+esc_(n.updateReason)+'</b>\n\n':'')+'<b>'+esc_(n.title)+'</b>'+
 (n.x&&n.desc&&norm_(n.desc)!==norm_(n.title)?'\n\n'+esc_(n.desc.slice(0,500)):'')+
 (n.updateReason&&n.evidence&&norm_(n.evidence)!==norm_(n.title)?'\n\nTrecho do RSS: '+esc_(n.evidence.slice(0,220))+(n.evidence.length>220?'…':''):'')+
 '\n\n📰 Fonte: '+esc_(n.publisher)+(n.indexed?' (via Google Notícias)':'')+'\n🔎 '+esc_(n.status)+
 '\n🕒 '+(n.receivedOnly?'Detectado em: ':'')+Utilities.formatDate(new Date(n.stamp),'America/Belem','dd/MM HH:mm')+
 '\n<a href="'+esc_(preview)+'">'+(n.profileOnly?'Abrir perfil':n.indexed&&preview===n.url?'Abrir notícia indexada':'Ler publicação original')+'</a>';
 const caption=meta.photo?photoCaption_(msg,n,preview):'';
 if(caption){
  const photo=telegramRequest_(token,'sendPhoto',{chat_id:chat,photo:meta.photo,caption,parse_mode:'HTML'});
  if(photo.code===200&&photo.body?.ok===true){console.log('RADAR_MEDIA: photo');noteDelivery_('photo');return true;}
  if(!photoRejected_(photo.code,photo.body))throw Error('Telegram foto HTTP '+photo.code);
  console.log('RADAR_MEDIA: foto recusada; usando prévia');
 }
 const res=telegramRequest_(token,'sendMessage',{chat_id:chat,text:msg,parse_mode:'HTML',link_preview_options:{url:preview,prefer_large_media:true,show_above_text:true}});
 if(res.code!==200||res.body?.ok!==true)throw Error('Telegram HTTP '+res.code);
 console.log('RADAR_MEDIA: mensagem com prévia solicitada');noteDelivery_('text');return true;
}

function collect_(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(100)){console.log('RADAR_CYCLE: lock_busy');return;}
 const started=Date.now(),pr=p_(),stats={at:started,state:'running',read:0,eligible:0,filtered:0,duplicates:0,sent:0,errors:0};
 try{
  // 70 min budget leaves margin for execution overhead and manual tests.
  const day=Utilities.formatDate(new Date(),'UTC','yyyy-MM-dd');
  if(pr.getProperty('BUDGET_DAY')!==day){pr.setProperties({BUDGET_DAY:day,RUNTIME_MS:'0'});}
  if(Number(pr.getProperty('RUNTIME_MS')||0)>=70*60000){stats.state='local_budget';return;}
  const since=Number(pr.getProperty('START_AT')||Date.now());
  if(!pr.getProperty('START_AT'))pr.setProperty('START_AT',String(since));
  if(pr.getProperty('RADAR_PAUSE_COLLECTION')==='true'||pr.getProperty('RADAR_PAUSE_PUBLICATION')==='true'){stats.state='paused';return;}
  const ss=sources_();let items=[],health={};
  try{health=JSON.parse(pr.getProperty('PORTAL_HEALTH')||'{}');}catch(e){}
  // Keep the X transport separate: an outage must not affect portal collection.
  for(const group of [ss.filter(s=>!s.x),ss.filter(s=>s.x)]){
   if(!group.length)continue;
   try{
    const replies=UrlFetchApp.fetchAll(group.map(s=>fxRequest_(s)));
    replies.forEach((res,i)=>{const s=group[i];
     if(s.x){const outcome=fxResult_(s,res);items=items.concat(outcome.items);console.log(s.name+' '+outcome.label+'; itens: '+outcome.items.length);}
     else {try{if(res.getResponseCode()!==200)throw Error('HTTP '+res.getResponseCode());const parsed=parse_(res.getContentText(),s);items=items.concat(parsed);health[s.name]={at:Date.now(),count:parsed.length,status:parsed.length?'ok':'empty',latest:parsed.reduce((a,n)=>Math.max(a,n.stamp),0)};}catch(e){stats.errors++;health[s.name]={at:Date.now(),count:0,status:'failed',http:res.getResponseCode()};console.warn(s.name+': '+e.message);}}
    });
   }catch(e){stats.errors+=group.length;for(const s of group)if(!s.x)health[s.name]={at:Date.now(),count:0,status:'transport_failed'};console.warn('Falha de transporte no grupo '+(group[0].x?'X/FxEmbed':'portais'));if(group[0].x){group.forEach(s=>fxHealth_(s,'TRANSPORTE',0));}}
  }
  pr.setProperty('PORTAL_HEALTH',JSON.stringify(health));
  if(typeof xBackups_==='function'){try{items=items.concat(xBackups_());}catch(e){console.warn('Rotas X de reserva indisponíveis');}}
  anCycle_();
  const history=load_();
  stats.read=items.length;
  items=items.filter(n=>n.stamp>=Math.max(since,Date.now()-R.maxAgeMs)&&n.stamp<=Date.now()+5*60000).sort((a,b)=>a.stamp-b.stamp);
  stats.eligible=items.length;stats.state='processed';let attempted=0;
  for(const n of items){
   if(attempted>=R.maxPerRun){stats.state='batch_limit';break;}
   const c=classify_(n);if(!c){stats.filtered++;continue;}Object.assign(n,c,{id:key_(n.url)});
   if(duplicate_(n,history)){stats.duplicates++;continue;}
   try{attempted++;const delivered=telegram_(n);history.push(record_(n));save_(history);if(delivered)stats.sent++;else stats.duplicates++;}catch(e){stats.state='delivery_failed';stats.errors++;console.warn('Envio falhou: '+e.message);break;}
  }
 }catch(e){stats.state='cycle_failed';stats.errors++;throw e;}
 finally{
  stats.ms=Date.now()-started;console.log('RADAR_CYCLE '+JSON.stringify(stats));
  try{pr.setProperties({RUNTIME_MS:String(Number(pr.getProperty('RUNTIME_MS')||0)+stats.ms),RADAR_LAST_LOCAL:JSON.stringify(stats)});}finally{lock.releaseLock();}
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
 const pr=p_(),cursor=pr.getProperty('CURSOR');try{
  for(let i=0;i<4;i++){sources_().forEach(s=>{try{
   if(s.x&&fxPaused_()){console.log(s.name+' — FxEmbed em pausa de segurança');return;}
   const opts=fxRequest_(s);delete opts.url;
   const res=UrlFetchApp.fetch(s.url,opts);
   if(s.x){const o=fxResult_(s,res);console.log(s.name+' '+o.label+'; itens: '+o.items.length);}
   else console.log(s.name+' HTTP '+res.getResponseCode()+' itens: '+(res.getResponseCode()===200?parse_(res.getContentText(),s).length:0));
  }catch(e){console.warn(s.name+': falha de transporte ou leitura');if(s.x)fxHealth_(s,'TRANSPORTE',0);}});}
 }finally{pr.setProperty('CURSOR',cursor||'0');}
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


/**
 * Optional Android bridge. Deploy as Web App only if wanted.
 * Configure X_PUSH_SECRET (random 32+ characters), X_HANDLES (verified list).
 * POST JSON {secret,handle,text,url?,published_at?} from a trusted device.
 * No URL from Android: link to the author's profile, explicitly not a post.
 * Do not log payloads or credentials. Apps Script web apps return HTTP 200
 * for these JSON responses; callers must check ok.
 */
function pushResponse_(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function doPost(e){
 const pr=p_(),secret=pr.getProperty('X_PUSH_SECRET');
 try{
  if(e&&e.postData&&e.postData.contents.length<=900000){const input=JSON.parse(e.postData.contents);if(input.platform==='portal-relay')return portalRelay_(input);if(input.platform==='direct-rss')return directRelay_(input);if(e.postData.contents.length<=12000&&input.platform==='instagram')return igPost_(input);}
  if(!secret||secret.length<32||!e||!e.postData||e.postData.contents.length>12000)return pushResponse_({ok:false,error:'disabled_or_invalid'});
  const v=JSON.parse(e.postData.contents);
  if(pr.getProperty('RADAR_PAUSE_PUBLICATION')==='true'||pr.getProperty('RADAR_PAUSE_COLLECTION')==='true'||pr.getProperty('ENABLE_X_PUSH')!=='true'||v.secret!==secret)return pushResponse_({ok:false,error:'unauthorized'});
  if(v.public!==true||!['post','repost'].includes(v.kind))return pushResponse_({ok:false,error:'public_posts_only'});
  const handle=String(v.handle||'').replace(/^@/,'').toLowerCase();
  const allowed=(pr.getProperty('X_HANDLES')||'').toLowerCase().split(',').map(x=>x.trim().replace(/^@/,''));
  if(!/^[a-z0-9_]{1,15}$/.test(handle)||!allowed.includes(handle))return pushResponse_({ok:false,error:'unknown_handle'});
  const title=plain_(v.text).slice(0,700);if(!title)return pushResponse_({ok:false,error:'empty'});
  const link=canonical_(url_(v.url)||'');
  const match=link.match(/^https:\/\/x\.com\/([a-z0-9_]+)\/status\/(\d+)(?:[?].*)?$/i);
  const permalink=!!match&&match[1].toLowerCase()===handle;
  const stamp=v.published_at?Date.parse(v.published_at):Date.now();
  if(!Number.isFinite(stamp)||stamp<Date.now()-R.maxAgeMs||stamp>Date.now()+5*60000)return pushResponse_({ok:false,error:'invalid_date'});
  const n={title:permalink?title:title+' [notificação sem link da postagem]',desc:'',publisher:'X / @'+handle+' (notificação Android)',url:permalink?'https://x.com/'+handle+'/status/'+match[2]:'https://x.com/'+handle,stamp,dedicated:false,x:permalink,official:false,indexed:false,profileOnly:!permalink,receivedOnly:!v.published_at};
  const c=classify_(n);if(!c)return pushResponse_({ok:true,ignored:'irrelevant'});
  Object.assign(n,c,{id:key_(permalink?n.url:handle+'|'+norm_(title))});
  const lock=LockService.getScriptLock();if(!lock.tryLock(1500))return pushResponse_({ok:false,error:'busy_retry'});
  try{
   const day=Utilities.formatDate(new Date(),'UTC','yyyy-MM-dd');
   if(pr.getProperty('PUSH_DAY')!==day)pr.setProperties({PUSH_DAY:day,PUSH_COUNT:'0'});
   if(Number(pr.getProperty('PUSH_COUNT')||0)>=150)return pushResponse_({ok:false,error:'daily_cap'});
   const h=load_();if(duplicate_(n,h))return pushResponse_({ok:true,ignored:'duplicate'});
   const delivered=telegram_(n);h.push(record_(n));save_(h);if(delivered)pr.setProperty('PUSH_COUNT',String(Number(pr.getProperty('PUSH_COUNT')||0)+1));
   return pushResponse_({ok:true,sent:delivered});
  }finally{lock.releaseLock();}
 }catch(err){return pushResponse_({ok:false,error:'processing_failed'});}
}


/**
 * Optional X redundancy: Google Alerts RSS + IFTTT -> Google Sheets.
 * Read only the feeds and sheet explicitly configured by the operator.
 * No scraping of X, no paid API calls. Both integrations default OFF.
 */
function xHandles_(){
 return [...new Set((p_().getProperty('X_HANDLES')||'').toLowerCase().split(',').map(x=>x.trim().replace(/^@/,'')).filter(x=>/^[a-z0-9_]{1,15}$/.test(x)))];
}
function xPost_(raw,allowed){
 let u=String(raw||'').replace(/&amp;/g,'&').trim();
 if(/^https:\/\/(?:www\.)?google\.com\/url\?/i.test(u)){
  const q=u.match(/[?&](?:url|q)=([^&]+)/i);
  if(!q)return null;
  try{u=decodeURIComponent(q[1].replace(/\+/g,'%20'));}catch(e){return null;}
 }
 const m=u.match(/^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([a-z0-9_]{1,15})\/status\/(\d{15,20})(?:[/?#].*)?$/i);
 if(!m||!allowed.includes(m[1].toLowerCase()))return null;
 // Snowflake creation timestamp; division is safe at millisecond precision.
 const stamp=Math.floor(Number(m[2])/4194304)+1288834974657;
 if(!Number.isFinite(stamp)||stamp<1288834974657||stamp>Date.now()+300000)return null;
 return {handle:m[1].toLowerCase(),id:m[2],url:'https://x.com/'+m[1].toLowerCase()+'/status/'+m[2],stamp};
}
function xBackupItem_(post,title,desc,via){
 title=plain_(title).slice(0,700);desc=plain_(desc).slice(0,500);
 if(!title)return null;
 return {title,desc,url:post.url,stamp:post.stamp,publisher:'X / @'+post.handle+' (via '+via+')',dedicated:false,x:true,official:false,indexed:false};
}
function xAlertsItems_(xml,allowed){
 const root=XmlService.parse(xml).getRootElement(),channel=root.getChildren().find(e=>e.getName()==='channel')||root;
 return channel.getChildren().filter(e=>['entry','item'].includes(e.getName())).slice(0,35).map(e=>{
  const link=e.getChildren().find(x=>x.getName()==='link'&&(!attr_(x,'rel')||attr_(x,'rel')==='alternate'));
  const post=xPost_(link?(attr_(link,'href')||link.getText()):'',allowed);
  if(!post)return null;
  return xBackupItem_(post,child_(e,'title'),child_(e,'content')||child_(e,'summary')||child_(e,'description'),'Google Alerts — trecho indexado');
 }).filter(Boolean);
}
function xSheetItems_(rows,allowed){
 return rows.map(r=>{
  const post=xPost_(r[1],allowed);
  return post?xBackupItem_(post,r[0],'','IFTTT'):null;
 }).filter(Boolean);
}
function xBackups_(){
 const pr=p_(),allowed=xHandles_(),out=[];
 if(!allowed.length)return out;
 if(pr.getProperty('ENABLE_X_GOOGLE_ALERTS')==='true'){
  try{
   const feeds=(pr.getProperty('X_GOOGLE_ALERT_FEEDS')||'').split(/[\n,]+/).map(x=>x.trim()).filter(x=>/^https:\/\/(?:www\.)?google\.com\/alerts\/feeds\/[0-9]+\/[0-9]+\/?$/i.test(x));
   if(feeds.length){
    const ix=Number(pr.getProperty('X_ALERT_CURSOR')||0)%feeds.length;
    pr.setProperty('X_ALERT_CURSOR',String((ix+1)%feeds.length));
    const res=UrlFetchApp.fetch(feeds[ix],{muteHttpExceptions:true});
    if(res.getResponseCode()===200)out.push(...xAlertsItems_(res.getContentText(),allowed));
    else console.warn('Google Alerts HTTP '+res.getResponseCode());
   }
  }catch(e){console.warn('Google Alerts: falha na coleta');}
 }
 if(pr.getProperty('ENABLE_X_IFTTT')==='true'){
  try{
   const now=Date.now(),last=Number(pr.getProperty('X_IFTTT_LAST')||0);
   if(now-last>=5*60000){
    const id=pr.getProperty('X_IFTTT_SHEET_ID'),tab=pr.getProperty('X_IFTTT_TAB')||'RadarX';
    if(id&&/^[a-zA-Z0-9_-]+$/.test(id)){
     const sh=SpreadsheetApp.openById(id).getSheetByName(tab);
     if(!sh)throw Error('missing tab');
     const end=sh.getLastRow();
     if(end>1){const start=Math.max(2,end-149);out.push(...xSheetItems_(sh.getRange(start,1,end-start+1,2).getDisplayValues(),allowed));}
     pr.setProperty('X_IFTTT_LAST',String(now));
    }
   }
  }catch(e){console.warn('IFTTT: falha na leitura da planilha configurada');}
 }
 return out;
}
function testarRedundanciaX(){
 function ok(v,m){if(!v)throw Error(m);}
 const id=String(Math.floor((Date.now()-60000-1288834974657)*4194304));
 const u='https://x.com/Setorista/status/'+id;
 const a=xPost_(u,['setorista']),b=xPost_('https://www.google.com/url?q='+encodeURIComponent(u),['setorista']);
 ok(a&&b&&a.url===b.url&&a.id===b.id,'Normalizacao');
 ok(!xPost_(u,['outro']),'Lista autorizada');
 ok(!xPost_('https://evil.example/x.com/setorista/status/'+id,['setorista']),'Dominio falso');
 ok(!xPost_('https://x.com/setorista',['setorista']),'Perfil sem post');
 ok(xSheetItems_([['Vasco negocia atacante',u],['Vasco negocia atacante','https://x.com/outro/status/'+id]],['setorista']).length===1,'Filtro planilha');
 console.log('5 verificações adicionais concluídas.');
}

/** Preparação local; não instala acionadores, não envia mensagens, não ativa serviços externos. */
function prepararRadar(){
 const pr=p_();
 if(!pr.getProperty('X_HANDLES'))pr.setProperty('X_HANDLES',"Vascanellas,advsemgravata,sergiostn_,Ranking_CBF,SudamericanaBR,Sudamericana,GabVieira07,FelipeBMSa,alan_belaciano,AmadeuVasco,caueg_rodrigues,plantaovascain0,leolacerdantv,eubsousaoficial,pabloramadas,raphazarko,Colina_1927,brazbruno,AndreSilvagom3s,brunomurito,GerGarciaGrova,Danteskoo,biddovasco,MaccaVasco,CLMerlo,leorezendeadv,gustavotutinha,AroucheV,JAmerico1969,fabioazevedotv,midiavascaina,sportv,lancenet,CifutBR,sociogigante,crvasco_br,saojanuario,emerson_rocha,forcajovem70,gdavg_,BlogDoGarone,rodsilverio_,ge_vasco,are_cruzmaltina,JoelSilva90,sdmlinks,NewsAlmirantee,EstagiarioVasco,vascobase,CopaDoBrasilCBF,Brasileirao,forte_uniao,GoalBR,PodCruzmaltino,lance_vasco,VascodaGama,nicookjkh,MagodaColina777,JAmerico1898,ONOSSOVASCO1,JoaoAlmirante2,PapoNaColina,VascoBmg,pedrocobalea_,Colina_Informa,VascoTVOficial,gabrielfrigini,analisevasco,teapertaneguere,Giuberti10Mr,newscolina,pedrosa,Pieronigabriel_,Casimiro,Alexsandercrvg,wellingcampos,alinenastari,cahemota,juninho_mdg,diogodantas,andrehernan,gilmarferreira,AVascainos,rodrigocapelo,joannadeassis,gatomestre,rjufo,brunoandrd,datafutebol,vasco_stats,transmissoestv_,r10score");
 if(!pr.getProperty('X_FEEDS_PER_RUN'))pr.setProperty('X_FEEDS_PER_RUN','3');
 if(!pr.getProperty('IG_HANDLES'))pr.setProperty('IG_HANDLES',IG_DEFAULTS.join(','));
 // One-time migration preserves previously edited lists and permits later removal.
 if(pr.getProperty('MIGRATION_CAPELO_V1')!=='done'){
  for(const key of ['X_HANDLES','IG_HANDLES']){
   const list=(pr.getProperty(key)||'').split(',').map(x=>x.trim()).filter(Boolean);
   if(!list.some(x=>x.replace(/^@/,'').toLowerCase()==='rodrigocapelo'))list.push('rodrigocapelo');
   pr.setProperty(key,list.join(','));
  }
  pr.setProperty('MIGRATION_CAPELO_V1','done');
 }
 if(pr.getProperty('MIGRATION_FONTES_X_V1')!=='done'){
  const list=(pr.getProperty('X_HANDLES')||'').split(',').map(x=>x.trim()).filter(Boolean);
  const known=new Set(list.map(x=>x.replace(/^@/,'').toLowerCase()));
  for(const handle of ['joannadeassis','gatomestre','rjufo','brunoandrd'])if(!known.has(handle))list.push(handle);
  pr.setProperty('X_HANDLES',list.join(','));
  pr.setProperty('MIGRATION_FONTES_X_V1','done');
 }
 if(pr.getProperty('MIGRATION_FONTES_ESPORTIVAS_V1')!=='done'){
  const additions={X:['datafutebol','vasco_stats','transmissoestv_','r10score'],Instagram:['datafutebol_','brasileirao','sudamericana','forteuniao','transmissoestv_','r10score']};
  for(const [key,handles] of [['X_HANDLES',additions.X],['IG_HANDLES',additions.Instagram]]){
   const list=(pr.getProperty(key)||'').split(',').map(x=>x.trim()).filter(Boolean),known=new Set(list.map(x=>x.replace(/^@/,'').toLowerCase()));
   for(const handle of handles)if(!known.has(handle))list.push(handle);
   pr.setProperty(key,list.join(','));
  }
  pr.setProperty('MIGRATION_FONTES_ESPORTIVAS_V1','done');
 }
 console.log('Instagram: '+igHandles_().length+' perfis (coletor opcional).');
 console.log('Perfis configurados: '+xHandles_().length+'; coletores opcionais continuam desativados até configuração.');
}
/** Publique manualmente uma mensagem de teste no canal após adicionar o bot.
 * Executar apenas no bot novo, sem outro consumidor de getUpdates. Não confirma/descarta updates.
 * Grava o ID somente quando há exatamente um canal de título correspondente.
 */
function identificarCanal(){
 const pr=p_(),token=pr.getProperty('TELEGRAM_BOT_TOKEN');
 if(!token)throw Error('Configure TELEGRAM_BOT_TOKEN nas propriedades do script.');
 let res;
 try{res=UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/getUpdates',{method:'post',contentType:'application/json',payload:JSON.stringify({allowed_updates:['channel_post','my_chat_member'],limit:100,timeout:0}),muteHttpExceptions:true});}catch(e){throw Error('Falha de conexão com Telegram.');}
 if(res.getResponseCode()!==200)throw Error('Telegram HTTP '+res.getResponseCode()+'; confira token e ausência de webhook.');
 const out=JSON.parse(res.getContentText());if(!out.ok)throw Error('Telegram não retornou atualizações.');
 const found={};for(const u of out.result){const chat=(u.channel_post||u.my_chat_member||{}).chat;if(chat&&chat.type==='channel'&&norm_(chat.title).includes('radar vascaino 1898'))found[String(chat.id)]=chat.title;}
 const ids=Object.keys(found);
 if(ids.length!==1){console.log('Canal não identificado de forma única. Publique uma mensagem manual no canal e execute novamente. Se necessário configure TELEGRAM_CHAT_ID manualmente.');return;}
 pr.setProperty('TELEGRAM_CHAT_ID',ids[0]);console.log('Canal identificado: '+found[ids[0]]+'. ID salvo nas propriedades.');
}


/** Institutional sources: public ANRESF pages and optional Instagram notification bridge. */
const IG_DEFAULTS=["vascodagama","sociogigante","crvasco_br","anresf_oficial","rodrigocapelo","canaldopedrosa","lucaspedrosa94","ge.globo","bruno_murito","cazetv","datafutebol_","brasileirao","sudamericana","forteuniao","transmissoestv_","r10score"];
const IG_INSTITUTIONAL=['vascodagama','sociogigante','crvasco_br','anresf_oficial'];
const AN_PAGES=[
 {key:'COM',name:'Comunicados e notas oficiais',url:'https://www.anresf.org.br/comunicacao-e-educacao/comunicacao'},
 {key:'DEC',name:'Decisões administrativas',url:'https://www.anresf.org.br/regulacao-e-jurisprudencia/decisoes-recentes'},
 {key:'NOR',name:'Regulamentos e normas',url:'https://www.anresf.org.br/regulacao-e-jurisprudencia/regulamentos-e-normas'}
];
function igHandles_(){
 return [...new Set(((p_().getProperty('IG_HANDLES')===null?IG_DEFAULTS.join(','):p_().getProperty('IG_HANDLES'))).toLowerCase().split(',').map(x=>x.trim().replace(/^@/,'')).filter(x=>/^[a-z0-9_.]{1,30}$/.test(x)))];
}
function igLink_(s){
 const m=String(s||'').match(/^https:\/\/(?:www\.)?instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]{1,80})(?:\/)?(?:[?#].*)?$/i);
 return m?'https://www.instagram.com/'+m[1].toLowerCase()+'/'+m[2]+'/':'';
}
function igNotification_(v,allowed,now){
 const handle=String(v.handle||'').toLowerCase().replace(/^@/,'');
 if(!allowed.includes(handle))return null;
 const kind=String(v.kind||'').toLowerCase();
 // Accept only explicitly identified public posts/reels from configured trusted bridge.
 if(!['post','reel'].includes(kind)||v.public!==true)return null;
 const title=plain_(v.text).slice(0,650);
 if(!title)return null;
 if(!IG_INSTITUTIONAL.includes(handle)&&!/\b(vasco|vascaino[s]?|cruz[- ]maltino[s]?|gigante da colina|sao januario)\b/.test(norm_(title)))return null;
 const link=igLink_(v.url),stamp=v.published_at?Date.parse(v.published_at):now;
 if(!Number.isFinite(stamp)||stamp<now-R.maxAgeMs||stamp>now+300000)return null;
 const category=['anresf_oficial','rodrigocapelo'].includes(handle)?'SAF e questões jurídicas':(R.topics.find(x=>x[1].test(norm_(title)))||[])[0]||'Comunicados institucionais';
 return {title:title+(link?'':' [aviso sem link direto]'),desc:'',url:link||'https://www.instagram.com/'+handle+'/',publisher:'Instagram / @'+handle+' (notificação Android)',stamp,category,status:IG_INSTITUTIONAL.includes(handle)?'Aviso de perfil institucional — conferir publicação':'Informação ou análise jornalística — conferir publicação',indexed:false,x:false,ig:true,profileOnly:!link,receivedOnly:!v.published_at,idSeed:link||'ig|'+handle+'|'+kind+'|'+norm_(title)+'|'+Math.floor(stamp/300000)};
}
function igPost_(v){
 const pr=p_(),secret=pr.getProperty('IG_PUSH_SECRET');
 if(pr.getProperty('RADAR_PAUSE_PUBLICATION')==='true'||pr.getProperty('RADAR_PAUSE_COLLECTION')==='true'||pr.getProperty('ENABLE_IG_PUSH')!=='true'||!secret||secret.length<32||v.secret!==secret)return pushResponse_({ok:false,error:'disabled_or_unauthorized'});
 const n=igNotification_(v,igHandles_(),Date.now());
 if(!n)return pushResponse_({ok:false,error:'not_allowed_or_invalid'});
 n.id=key_(n.idSeed);
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(1500))return pushResponse_({ok:false,error:'busy_retry'});
 try{
  const day=Utilities.formatDate(new Date(),'UTC','yyyy-MM-dd');
  if(pr.getProperty('IG_PUSH_DAY')!==day)pr.setProperties({IG_PUSH_DAY:day,IG_PUSH_COUNT:'0'});
  if(Number(pr.getProperty('IG_PUSH_COUNT')||0)>=50)return pushResponse_({ok:false,error:'daily_cap'});
  const h=load_();
  if(duplicate_(n,h))return pushResponse_({ok:true,ignored:'duplicate'});
  const delivered=telegram_(n);h.push(record_(n));save_(h);
  if(delivered)pr.setProperty('IG_PUSH_COUNT',String(Number(pr.getProperty('IG_PUSH_COUNT')||0)+1));
  return pushResponse_({ok:true,sent:delivered});
 }finally{lock.releaseLock();}
}
// Extract only document identifiers from public HTML; no PDF reading and no claims about the merits.
function anExtract_(html,key){
 const t=norm_(plain_(String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/&(?:ordm|deg|nbsp|#186|#176);/gi,' ')));
 let matches=[];
 if(key==='DEC')matches=t.match(/\bextrato de decisao\s*n\s*\d+\s+\d{4}\b/g)||[];
 if(key==='COM')matches=t.match(/\b(?:comunicado\s*n\s*\d+|instrucao normativa\s*n\s*\d+\s+\d{4}|oficio\s+\d+\s+\d{4}\s*-?\s*anresf)\b/g)||[];
 if(key==='NOR')matches=t.match(/\b(?:regulamento geral do sistema de sustentabilidade|regimento interno|instrucao normativa\s*n\s*\d+\s+\d{4})\b/g)||[];
 return [...new Set(matches)].slice(0,100);
}
function anCheck_(page,send){
 const pr=p_(),r=UrlFetchApp.fetch(page.url,{muteHttpExceptions:true,followRedirects:true});
 if(r.getResponseCode()!==200){console.warn('ANRESF '+page.key+' HTTP '+r.getResponseCode());return;}
 const ids=anExtract_(r.getContentText(),page.key);
 console.log('ANRESF '+page.key+': '+ids.length+' identificadores reconhecidos');
 if(!ids.length||!send)return;
 const prop='AN_SEEN_'+page.key,old=pr.getProperty(prop);
 if(!old){pr.setProperty(prop,JSON.stringify(ids));return;}
 const prior=JSON.parse(old),fresh=ids.filter(x=>!prior.includes(x));
 if(!fresh.length)return;
 const title='ANRESF: novos identificadores na seção '+page.name+' — '+fresh.slice(0,4).join('; ')+(fresh.length>4?' e outros':'');
 const n={title,url:page.url,publisher:'ANRESF — site institucional',category:'SAF e questões jurídicas',status:'Alteração detectada — conteúdo e relação com o Vasco a verificar',stamp:Date.now(),receivedOnly:true,indexed:false,x:false};
 n.id=key_('anresf|'+page.key+'|'+fresh.slice().sort().join('|'));
 const h=load_();if(!duplicate_(n,h)){telegram_(n);h.push(record_(n));save_(h);}
 pr.setProperty(prop,JSON.stringify([...new Set(ids.concat(prior))].slice(0,120)));
}
function anCycle_(){
 if(p_().getProperty('ENABLE_ANRESF_SITE')==='false')return;
 const ix=Number(p_().getProperty('AN_CURSOR')||0)%AN_PAGES.length;
 p_().setProperty('AN_CURSOR',String((ix+1)%AN_PAGES.length));
 try{anCheck_(AN_PAGES[ix],true);}catch(e){console.warn('ANRESF: falha na consulta '+AN_PAGES[ix].key);}
}
function testarAnresf(){
 AN_PAGES.forEach(page=>{try{anCheck_(page,false);}catch(e){console.warn('ANRESF '+page.key+': falha no teste');}});
}
function testarInstitucionais(){
 function ok(v,m){if(!v)throw Error(m);}
 const now=Date.now(),a=IG_DEFAULTS,v={handle:'anresf_oficial',kind:'post',public:true,text:'Novo comunicado',url:'https://www.instagram.com/p/ABC123/?igsh=xyz'};
 ok(igNotification_(v,a,now).category==='SAF e questões jurídicas','ANRESF Instagram');
 ok(!igNotification_(Object.assign({},v,{kind:'dm'}),a,now),'DM rejeitada');
 ok(!igNotification_(Object.assign({},v,{handle:'outro'}),a,now),'Conta rejeitada');
 ok(igNotification_(Object.assign({},v,{url:'https://evil.example/p/ABC'}),a,now).profileOnly,'Link não autorizado não encaminhado');
 ok(anExtract_('<h2>Extrato de Decisão nº 104/2026</h2>','DEC').length===1,'Extrato');
 ok(anExtract_('<h2>Comunicado Nº 030</h2>','COM').length===1,'Comunicado');
 ok(!igNotification_(Object.assign({},v,{handle:'rodrigocapelo',text:'Finanças de outro clube'}),a,now),'Capelo: filtro Vasco');
 ok(igNotification_(Object.assign({},v,{handle:'rodrigocapelo',text:'Finanças da SAF do Vasco'}),a,now).status.includes('jornalística'),'Capelo: classificação jornalística');
 console.log('8 verificações institucionais concluídas.');
}


/** FxEmbed: diagnóstico de serviço, nunca de existência de conta. */
function fxSource_(handle){
 const h=String(handle).trim().replace(/^@/,'').toLowerCase();
 if(!/^[a-z0-9_]{1,15}$/.test(h))throw Error('Handle inválido');
 return {name:'X / @'+h,url:'https://fxtwitter.com/'+h+'/feed.xml?count=15&safe=1',x:true,handle:h};
}
function fxRequest_(s){
 return {url:s.url,muteHttpExceptions:true,followRedirects:true,headers:{Accept:'application/rss+xml, application/atom+xml, application/xml, text/xml'}};
}
function fxLabel_(code,n){
 if(code===200)return n?'HTTP 200 — feed com publicações':'HTTP 200 — sem itens reconhecidos';
 if(code===404)return 'HTTP 404 — timeline indisponível no FxEmbed (não comprova conta inexistente)';
 if(code===429)return 'HTTP 429 — limite do serviço; pausa';
 if(code===403)return 'HTTP 403 — acesso recusado; pausa';
 return 'HTTP '+code+' — falha do coletor';
}
function fxPaused_(){return Number(p_().getProperty('FX_PAUSE_UNTIL')||0)>Date.now();}
function fxHealth_(s,label,n){
 const pr=p_(),k=fxBucket_(s.handle),all=fxReadBucket_(pr,k),h=s.handle.toLowerCase(),old=all[h]||{};
 all[h]={status:label,count:n,checkedAt:Date.now(),lastSuccess:label==='OK'?Date.now():old.lastSuccess||null};
 pr.setProperty(k,JSON.stringify(all));
}
function fxResult_(s,res){
 const code=res.getResponseCode();let items=[],status=String(code),label;
 if(code===200){
  try{items=parse_(res.getContentText(),s);status=items.length?'OK':'VAZIO';label=fxLabel_(code,items.length);}
  catch(e){status='XML_INVALIDO';label='HTTP 200 — XML inválido ou não reconhecido';}
 }else{label=fxLabel_(code,0);}
 if(code===403||code===429){
  const headers=res.getAllHeaders();const h=Object.keys(headers).find(k=>k.toLowerCase()==='retry-after');
  const val=h?String(headers[h]):'',seconds=/^\d+$/.test(val)?Number(val):0;
  const dateMs=val&&!seconds?Date.parse(val):0;
  const until=Math.max(Date.now()+30*60000,Date.now()+seconds*1000,Number.isFinite(dateMs)?dateMs:0,Number(p_().getProperty('FX_PAUSE_UNTIL')||0));
  p_().setProperty('FX_PAUSE_UNTIL',String(until));
 }
 fxHealth_(s,status,items.length);
 return {items,status,label};
}
/**
 * Teste manual, sem publicar, em lotes de 3 com pausa entre lotes.
 * Continua da posição salva quando o tempo máximo voluntário é atingido.
 * 403/429 suspendem o teste; 404 não exclui conta nem dispara repetição imediata.
 */
function diagnosticarTodosX(){
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000)){console.log('Outro ciclo em andamento.');return;}
 try{
  const pr=p_(),handles=xHandles_(),started=Date.now();
  if(!handles.length){console.log('Execute prepararRadar primeiro.');return;}
  if(pr.getProperty('ENABLE_X_FEEDS')!=='true'){console.log('Ative ENABLE_X_FEEDS somente se o uso for permitido.');return;}
  if(fxPaused_()){console.log('FxEmbed em pausa de segurança. Tente depois de '+new Date(Number(pr.getProperty('FX_PAUSE_UNTIL'))).toISOString());return;}
  const signature=handles.join(',');
  if(pr.getProperty('FX_DIAG_LIST')!==signature){pr.setProperty('FX_DIAG_LIST',signature);pr.setProperty('FX_DIAG_CURSOR','0');}
  let at=Number(pr.getProperty('FX_DIAG_CURSOR')||0);
  if(!Number.isInteger(at)||at<0||at>=handles.length)at=0;
  while(at<handles.length&&Date.now()-started<210000&&!fxPaused_()){
   const batch=handles.slice(at,at+3).map(fxSource_);
   try{
    const results=UrlFetchApp.fetchAll(batch.map(fxRequest_));
    results.forEach((res,i)=>{const o=fxResult_(batch[i],res);console.log(batch[i].name+' | '+o.label+' | '+o.items.length+' itens');});
   }catch(e){batch.forEach(s=>{fxHealth_(s,'TRANSPORTE',0);console.log(s.name+' | falha de transporte');});}
   at+=batch.length;
   pr.setProperty('FX_DIAG_CURSOR',String(at));
   if(at<handles.length&&!fxPaused_())Utilities.sleep(2500);
  }
  console.log('Perfis examinados nesta sequência: '+at+'/'+handles.length+'.');
  if(at===handles.length){pr.setProperty('FX_DIAG_CURSOR','0');console.log('Diagnóstico completo.');}
  else console.log('Diagnóstico parcial; execute novamente após a pausa, se houver.');
  resumoDiagnosticoX();
 }finally{lock.releaseLock();}
}
function resumoDiagnosticoX(){
 const pr=p_(),all=pr.getProperties(),counts={};
 xHandles_().forEach(h=>{let a={};try{a=JSON.parse(all[fxBucket_(h)]||'{}')[h]||{};}catch(e){}const k=a.status||'PENDENTE';counts[k]=(counts[k]||0)+1;});
 console.log('Último resultado conhecido por perfil: '+JSON.stringify(counts));
 console.log('404 = falha do FxEmbed, não exclusão do cadastro. Não há garantia de coleta integral.');
}
function testarCorrecaoX(){
 function ok(v,m){if(!v)throw Error(m);}
 ok(fxSource_('@Ranking_CBF').handle==='ranking_cbf','Normalização');
 ok(fxSource_('SudamericanaBR').url==='https://fxtwitter.com/sudamericanabr/feed.xml?count=15&safe=1','URL documentada');
 ok(fxLabel_(404,0).includes('não comprova'),'404 não é conta inexistente');
 ok(fxLabel_(429,0).includes('pausa'),'limite');
 ok(fxLabel_(200,15).includes('publicações'),'sucesso');
 console.log('5 verificações da correção X concluídas.');
}


// V2: compact health registry, explicit migration and authenticated cloud relay.
function fxBucket_(handle){
 let x=0;for(const ch of String(handle).toLowerCase())x=(Math.imul(31,x)+ch.charCodeAt(0))>>>0;
 return 'FX_REGISTRY_'+(x%8);
}
function fxReadBucket_(pr,key){try{return JSON.parse(pr.getProperty(key)||'{}');}catch(e){return {};}}
function migrarRadarV2(){
 const pr=p_(),all=pr.getProperties(),buckets={};let moved=0;
 for(const k of Object.keys(all)){
  if(!k.startsWith('FX_HEALTH_'))continue;
  const h=k.slice('FX_HEALTH_'.length).toLowerCase(),b=fxBucket_(h);
  if(!buckets[b])buckets[b]=fxReadBucket_(pr,b);
  try{const row=JSON.parse(all[k]);if(!buckets[b][h]||Number(row.checkedAt)>Number(buckets[b][h].checkedAt))buckets[b][h]=row;}catch(e){}
  moved++;
 }
 // Write compact copy before deleting individual properties. Never remove other keys.
 for(const b of Object.keys(buckets))pr.setProperty(b,JSON.stringify(buckets[b]));
 for(const k of Object.keys(all))if(k.startsWith('FX_HEALTH_'))pr.deleteProperty(k);
 // Tested FxEmbed failed all 84 profiles. Disable until operator explicitly re-enables.
 if(pr.getProperty('RADAR_V2_MIGRATED')!=='yes'){
  pr.setProperty('ENABLE_X_FEEDS','false');
  pr.setProperty('RADAR_V2_MIGRATED','yes');
 }
 for(const key of ['CF_RELAY_SECRET','X_PUSH_SECRET','IG_PUSH_SECRET']){
  if(!pr.getProperty(key))pr.setProperty(key,Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''));
 }
 prepararRadar();
 console.log('Diagnósticos individuais compactados: '+moved+'; token, canal e listas preservados.');
 console.log('Propriedades existentes: '+Object.keys(pr.getProperties()).length+'.');
 console.log('FxEmbed: '+(pr.getProperty('ENABLE_X_FEEDS')==='true'?'habilitado':'desativado')+'; não apague o cadastro.');
}
function ativarRadarV2(){
 const pr=p_();if(!pr.getProperty('TELEGRAM_BOT_TOKEN')||!pr.getProperty('TELEGRAM_CHAT_ID'))throw Error('Canal ou bot ainda não configurado.');
 migrarRadarV2();instalarRadar();
 console.log('Acionador nominal de 1 minuto instalado. Portais e ANRESF iniciados; redes sociais exigem configuração separada.');
}
const CF_GROUPS={
 geral:['Google Notícias',[]],
 esportes:['ge, ESPN, UOL e grandes mídias esportivas',['ge.globo.com','espn.com.br','uol.com.br','itatiaia.com.br','cnnbrasil.com.br','gazetaesportiva.com','terra.com.br','band.com.br','r7.com','odia.ig.com.br','tupi.fm']],
 especializados:['Vasco oficial',['vasco.com.br']],
 imprensa:['Lance!, Estadão e O Globo',['lance.com.br','estadao.com.br','oglobo.globo.com']]
};
function cfAccepted_(n,group){
 return isHost_(n.url,'news.google.com')&&(!group[1].length||group[1].some(d=>isHost_(n.site,d)));
}
function portalRelay_(v){
 const pr=p_(),secret=pr.getProperty('CF_RELAY_SECRET');
 if(pr.getProperty('ENABLE_CF_RELAY')!=='true'||!secret||secret.length<32||v.secret!==secret||pr.getProperty('RADAR_PAUSE_COLLECTION')==='true')return pushResponse_({ok:false,error:'disabled_or_unauthorized'});
 if(!Array.isArray(v.feeds)||v.feeds.length<1||v.feeds.length>4)return pushResponse_({ok:false,error:'invalid_feeds'});
 const now=Date.now(),since=Number(pr.getProperty('START_AT')||now);
 const lock=LockService.getScriptLock();if(!lock.tryLock(4000))return pushResponse_({ok:false,error:'busy_retry'});
 try{
  const history=load_(),items=[],errors=[],seen=new Set(),success=new Set();
  for(const f of v.feeds){
   const group=Object.prototype.hasOwnProperty.call(CF_GROUPS,f.key)?CF_GROUPS[f.key]:null;
   if(!group||seen.has(f.key)||typeof f.xml!=='string'||f.xml.length>350000){errors.push('invalid_feed');continue;}
   seen.add(f.key);
   try{items.push(...parse_(f.xml,{name:group[0],google:true}).filter(n=>cfAccepted_(n,group)));success.add(f.key);}catch(e){errors.push(f.key);}
  }
  if(!success.size)return pushResponse_({ok:false,error:'no_valid_feeds'});
  // A heartbeat is accepted only when all four groups respond and parse.
  if(success.size===Object.keys(CF_GROUPS).length&&!errors.length)pr.setProperty('CF_LAST_OK',String(now));
  let sent=0;
  for(const n of items.filter(n=>n.stamp>=Math.max(since,now-R.maxAgeMs)&&n.stamp<=now+300000).sort((a,b)=>a.stamp-b.stamp)){
   if(sent>=R.maxPerRun)break;
   const cl=classify_(n);if(!cl)continue;Object.assign(n,cl,{id:key_(n.url)});
   if(duplicate_(n,history))continue;
   const delivered=telegram_(n);history.push(record_(n));save_(history);if(delivered)sent++;
  }
  return pushResponse_({ok:true,groups:success.size,sent,errors});
 }catch(e){return pushResponse_({ok:false,error:'relay_processing_failed'});}
 finally{lock.releaseLock();}
}
function statusRadarV2(){
 const pr=p_(),active=ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='collect_');
 console.log(JSON.stringify({acionador:active,x:xHandles_().length,instagram:igHandles_().length,fx:pr.getProperty('ENABLE_X_FEEDS')==='true',androidX:pr.getProperty('ENABLE_X_PUSH')==='true',androidIG:pr.getProperty('ENABLE_IG_PUSH')==='true',cloudflare:pr.getProperty('ENABLE_CF_RELAY')==='true',ultimoRelay:pr.getProperty('CF_LAST_OK')?new Date(Number(pr.getProperty('CF_LAST_OK'))).toISOString():null,propriedades:Object.keys(pr.getProperties()).length}));
}
function testarV2(){
 function ok(v,m){if(!v)throw Error(m);}
 ok(fxBucket_('ABC')===fxBucket_('abc'),'bucket case');
 ok(/^FX_REGISTRY_[0-7]$/.test(fxBucket_('vascodagama')),'bucket range');
 ok(cfAccepted_({url:'https://news.google.com/rss/articles/abc',site:'https://ge.globo.com'},CF_GROUPS.esportes),'source allow');
 ok(!cfAccepted_({url:'https://evil.example/a',site:'https://ge.globo.com'},CF_GROUPS.esportes),'url deny');
 ok(!cfAccepted_({url:'https://news.google.com/rss/articles/abc',site:'https://evil.example'},CF_GROUPS.esportes),'publisher deny');
 console.log('5 verificações V2 concluídas.');
}


// V3: separate direct RSS routes and a private owner-operated control sheet.
const DIRECT_RSS_V3={
 ge:{name:'ge Vasco',domains:['ge.globo.com','globoesporte.globo.com'],dedicated:true},
 uol:{name:'UOL Vasco',domains:['uol.com.br'],dedicated:true},
 gazeta:{name:'Gazeta Esportiva — Vasco',domains:['gazetaesportiva.com'],dedicated:true}
};
function directAccepted_(n,s){return !!n&&/^https:\/\//i.test(n.url)&&s.domains.some(d=>isHost_(n.url,d));}
function directDiagnostics_(rows){
 const out={};
 if(!Array.isArray(rows)||rows.length>3)return out;
 for(const d of rows){
  if(!d||!Object.prototype.hasOwnProperty.call(DIRECT_RSS_V3,d.key))continue;
  const reason=String(d.reason||'');
  if(d.ok!==false||! /^(HTTP_[1-5]\d\d|NOT_RSS_XML|RESPONSE_TOO_LARGE|OVERSIZE_NO_ITEMS|OVERSIZE_FIRST_ITEM|TIMEOUT|TRANSPORT_OR_RUNTIME)$/.test(reason))continue;
  out[d.key]={status:'failed',reason,count:0};
 }
 return out;
}
function directRelay_(v){
 const pr=p_(),secret=pr.getProperty('CF_RELAY_SECRET');
 if(pr.getProperty('ENABLE_CF_RELAY')!=='true'||!secret||secret.length<32||v.secret!==secret||pr.getProperty('RADAR_PAUSE_COLLECTION')==='true')return pushResponse_({ok:false,error:'disabled_or_unauthorized'});
 const failures=directDiagnostics_(v.diagnostics);
 if(!Array.isArray(v.feeds)||v.feeds.length>3||(!v.feeds.length&&!Object.keys(failures).length))return pushResponse_({ok:false,error:'invalid_feeds'});
 const now=Date.now(),since=Number(pr.getProperty('START_AT')||now);
 const lock=LockService.getScriptLock();if(!lock.tryLock(4000))return pushResponse_({ok:false,error:'busy_retry'});
 try{
  const items=[],health={},seen=new Set(),history=load_();let sent=0,groups=0;
  try{Object.assign(health,JSON.parse(pr.getProperty('DIRECT_RSS_STATUS')||'{}'));}catch(e){}
  for(const k of Object.keys(failures))health[k]={...failures[k],checkedAt:now,latest:health[k]?.latest||null};
  for(const f of v.feeds){
   const s=Object.prototype.hasOwnProperty.call(DIRECT_RSS_V3,f.key)?DIRECT_RSS_V3[f.key]:null;
   if(!s||seen.has(f.key)||typeof f.xml!=='string'||f.xml.length>200000)continue;
   seen.add(f.key);
   try{
    const root=XmlService.parse(f.xml).getRootElement();
    if(!['rss','feed'].includes(root.getName()))throw Error('invalid_root');
    const parsed=parse_(f.xml,{name:s.name,dedicated:s.dedicated}).filter(n=>directAccepted_(n,s));
    const latest=parsed.reduce((a,n)=>Math.max(a,n.stamp),0);
    health[f.key]={checkedAt:now,count:parsed.length,latest:latest||null,status:parsed.length?'ok':'empty'};
    if(parsed.length){items.push(...parsed);groups++;}
   }catch(e){health[f.key]={checkedAt:now,status:'invalid',count:0};}
  }
  pr.setProperty('DIRECT_RSS_STATUS',JSON.stringify(health));
  if(groups)pr.setProperty('CF_DIRECT_LAST_OK',String(now));
  if(!groups)return pushResponse_({ok:true,groups:0,sent:0,degraded:true});
  if(pr.getProperty('RADAR_PAUSE_PUBLICATION')==='true')return pushResponse_({ok:true,groups,sent,paused:true});
  for(const n of items.filter(n=>n.stamp>=Math.max(since,now-R.maxAgeMs)&&n.stamp<=now+300000).sort((a,b)=>a.stamp-b.stamp)){
   if(sent>=R.maxPerRun)break;
   const cl=classify_(n);if(!cl)continue;Object.assign(n,cl,{id:key_(n.url)});
   if(duplicate_(n,history))continue;
   const delivered=telegram_(n);history.push(record_(n));save_(history);if(delivered)sent++;
  }
  return pushResponse_({ok:true,groups,sent});
 }catch(e){return pushResponse_({ok:false,error:'direct_relay_processing_failed'});}
 finally{lock.releaseLock();}
}
function criarPainelRadar(){
 const pr=p_();let book;
 const id=pr.getProperty('RADAR_ADMIN_SHEET');
 if(id){book=SpreadsheetApp.openById(id);console.log('Painel existente: '+book.getUrl());return;}
 book=SpreadsheetApp.create('Radar Vascaíno 1898 — Administração privada');
 const s=book.getSheets()[0];s.setName('Perfis');
 const data=[['Plataforma','Perfil','Ativo','Intervalo desejado (s)']];
 for(const h of xHandles_())data.push(['X',h,true,60]);
 for(const h of igHandles_())data.push(['Instagram',h,true,60]);
 s.getRange(1,1,data.length,4).setValues(data);
 if(data.length>1){s.getRange(2,3,data.length-1,1).insertCheckboxes();s.getRange(2,3,data.length-1,1).setValues(data.slice(1).map(r=>[r[2]]));}
 s.setFrozenRows(1);s.autoResizeColumns(1,4);
 s.getRange('A1:D1').setBackground('#20242a').setFontColor('#ffffff').setFontWeight('bold');
 const c=book.insertSheet('Controle');
 c.getRange(1,1,4,2).setValues([['Configuração','Valor'],['Pausar coleta',false],['Pausar publicações (sem fila)',false],['Serviços pagos permitidos','NÃO']]);
 c.getRange('B2:B3').insertCheckboxes();c.getRange('B2:B3').setValues([[false],[false]]);
 c.setFrozenRows(1);c.autoResizeColumns(1,2);
 const st=book.insertSheet('Status');st.getRange(1,1,1,2).setValues([['Indicador','Valor']]);st.setFrozenRows(1);
 pr.setProperty('RADAR_ADMIN_SHEET',book.getId());
 atualizarPainelRadar();
 console.log('Painel privado criado: '+book.getUrl()+'. Não compartilhe com pessoas não autorizadas.');
}
function aplicarPainelRadar(){
 const pr=p_(),id=pr.getProperty('RADAR_ADMIN_SHEET');if(!id)throw Error('Execute criarPainelRadar primeiro');
 const book=SpreadsheetApp.openById(id),s=book.getSheetByName('Perfis'),c=book.getSheetByName('Controle');
 const rows=s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,4).getValues():[];
 const x=new Set(),ig=new Set();let bad=0;
 for(const row of rows){
  if(row[2]!==true)continue;
  const h=String(row[1]).trim().replace(/^@/,'').toLowerCase();
  if(row[0]==='X'&&/^[a-z0-9_]{1,15}$/.test(h))x.add(h);
  else if(row[0]==='Instagram'&&/^[a-z0-9_.]{1,30}$/.test(h))ig.add(h);
  else bad++;
 }
 if(bad)throw Error('Perfis inválidos na planilha: '+bad+'; nenhuma alteração aplicada.');
 if(x.size>200||ig.size>50)throw Error('Limite local de cadastro excedido');
 const ctrl=c.getRange('B2:B3').getValues();
 if(centralActive_())centralRequest_('control',{pauseCollection:ctrl[0][0]===true,pausePublication:ctrl[1][0]===true});
 pr.setProperties({X_HANDLES:[...x].join(','),IG_HANDLES:[...ig].join(','),RADAR_PAUSE_COLLECTION:String(ctrl[0][0]===true),RADAR_PAUSE_PUBLICATION:String(ctrl[1][0]===true)});
 console.log('Configurações aplicadas: X '+x.size+'; Instagram '+ig.size+'. Intervalo de 60 segundos permanece meta.');
 atualizarPainelRadar();
}
function atualizarPainelRadar(){
 const pr=p_(),id=pr.getProperty('RADAR_ADMIN_SHEET');if(!id)return;
 const s=SpreadsheetApp.openById(id).getSheetByName('Status');
 let h={};try{h=JSON.parse(pr.getProperty('DIRECT_RSS_STATUS')||'{}');}catch(e){}
 const data=[['Indicador','Valor'],['Atualizado em',new Date()],['Portais excluídos','NetVasco e SuperVasco (buscas indexadas e RSS direto)'],['Domínios jornalísticos monitorados',R.domains.join(', ')],['Perfis X — cadastro Apps Script',xHandles_().length],['Perfis Instagram — cadastro Apps Script',igHandles_().length],['Gatilho Apps Script',ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='collect_')?'Ativo':'Inativo'],['Cloudflare habilitado',pr.getProperty('ENABLE_CF_RELAY')==='true'?'Sim':'Não'],['Último RSS direto válido',pr.getProperty('CF_DIRECT_LAST_OK')?new Date(Number(pr.getProperty('CF_DIRECT_LAST_OK'))):'Não confirmado'],['X Android — rota Apps Script',pr.getProperty('ENABLE_X_PUSH')==='true'?'Habilitado (entrega não garantida)':'Inativo'],['Instagram Android — rota Apps Script',pr.getProperty('ENABLE_IG_PUSH')==='true'?'Habilitado (entrega não garantida)':'Inativo'],['Tempo de gatilhos hoje (min)',Number(pr.getProperty('RUNTIME_MS')||0)/60000]];
 let local={},delivery={};try{local=JSON.parse(pr.getProperty('RADAR_LAST_LOCAL')||'{}');delivery=JSON.parse(pr.getProperty('RADAR_LAST_DELIVERY')||'{}');}catch(e){}
 const label={local_budget:'Proteção local de 70 min atingida',paused:'Pausado',processed:'Processado',batch_limit:'Limite de notícias por rodada',delivery_failed:'Falha de entrega',cycle_failed:'Falha de execução'};
 data.push(['Dia do orçamento local (UTC)',pr.getProperty('BUDGET_DAY')||'Não registrado'],['Último ciclo local',local.at?new Date(local.at):'Não registrado'],['Resultado do último ciclo local',label[local.state]||'Não registrado'],['Itens lidos / elegíveis por data',(local.read??'—')+' / '+(local.eligible??'—')],['Filtrados / repetidos',(local.filtered??'—')+' / '+(local.duplicates??'—')],['Envios locais / erros no ciclo',(local.sent??'—')+' / '+(local.errors??'—')],['Última entrega Telegram registrada',delivery.at?new Date(delivery.at):'Ainda não registrada pela V3.6'],['Tipo da última entrega',delivery.kind||'—']);
 data.push(['Publicador ativo',centralActive_()?'Cloudflare central':'Google Apps Script']);
 if(centralActive_()){try{const z=centralRequest_('status',{});data.push(['Modo do coordenador',z.mode],['Última entrega central',z.lastDelivery?.at?new Date(z.lastDelivery.at):'Não registrada'],['Entregas incertas (revisar)',z.uncertain||0]);for(const k of Object.keys(z.health||{})){const v=z.health[k];data.push([k+' — RSS independente',v.error||('ok: '+v.count+' itens')],[k+' — consulta independente',new Date(v.at)]);if(v.nextAttempt>Date.now())data.push([k+' — próxima tentativa',new Date(v.nextAttempt)]);}
 const socialLabels={sent:'Enviado',duplicate:'Repetido — não reenviado',paused_or_inactive:'Pausado ou inativo',not_allowed_or_invalid:'Perfil não autorizado ou evento inválido',daily_cap:'Limite diário atingido',delivery_uncertain:'Entrega incerta — conferir Telegram',delivery_rejected:'Telegram recusou o envio',invalid_event:'Evento inválido'};
 for(const platform of ['x','instagram']){const e=z.socialEvents?.[platform];data.push([platform+' — último evento recebido',e?.at?new Date(e.at):'Não registrado'],[platform+' — resultado',e?socialLabels[e.outcome]||e.outcome:'Aguardando evento']);}
 if(z.lastCycle)data.push(['Último ciclo independente',new Date(z.lastCycle.at)],['Independente — lidos / enviados / repetidos',z.lastCycle.read+' / '+z.lastCycle.sent+' / '+z.lastCycle.duplicates]);}catch(e){data.push(['Coordenador','Indisponível']);}}
 let portalHealth={};try{portalHealth=JSON.parse(pr.getProperty('PORTAL_HEALTH')||'{}');}catch(e){}
 for(const k of Object.keys(portalHealth)){const a=portalHealth[k];data.push([k+' — coleta indexada',a.status+' ('+a.count+' itens)']);data.push([k+' — última consulta',new Date(a.at)]);}
 for(const k of Object.keys(DIRECT_RSS_V3)){const a=h[k]||{},stale=a.checkedAt&&Date.now()-a.checkedAt>5*60000;data.push([DIRECT_RSS_V3[k].name+' — RSS direto',(a.status||'A testar')+(a.reason?' / '+a.reason:'')+(stale?' / desatualizado':'')]);data.push([DIRECT_RSS_V3[k].name+' — última consulta',a.checkedAt?new Date(a.checkedAt):'Não confirmada']);data.push([DIRECT_RSS_V3[k].name+' — publicação mais recente',a.latest?new Date(a.latest):'Não confirmada']);}
 s.clearContents();s.getRange(1,1,data.length,2).setNumberFormat('@');
 s.getRange(1,2,data.length,1).setNumberFormats(data.map(row=>[row[1] instanceof Date?'dd/MM/yyyy HH:mm:ss':typeof row[1]==='number'?'0.##':'@']));
 s.getRange(1,1,data.length,2).setValues(data);s.getRange('A1:B1').setBackground('#20242a').setFontColor('#ffffff').setFontWeight('bold');s.autoResizeColumns(1,2);
}
function testarV3(){
 function ok(v,m){if(!v)throw Error(m);}
 ok(directAccepted_({url:'https://ge.globo.com/futebol/a'},DIRECT_RSS_V3.ge),'ge permitido');
 ok(!directAccepted_({url:'https://ge.globo.com.evil.example/a'},DIRECT_RSS_V3.ge),'host falso');
 ok(directAccepted_({url:'https://www.uol.com.br/esporte/a'},DIRECT_RSS_V3.uol),'UOL permitido');
 ok(!directAccepted_({url:'http://www.uol.com.br/esporte/a'},DIRECT_RSS_V3.uol),'HTTP recusado');
 ok(!directAccepted_({url:'https://news.google.com/rss/a'},DIRECT_RSS_V3.uol),'origem de terceiro recusada');
 console.log('5 verificações V3 concluídas.');
}

function testarV31(){
 function ok(v,m){if(!v)throw Error(m);}
 const n={id:'abc',title:'Vasco negocia atacante por 10 milhões',status:'Em apuração / negociação',category:'Mercado da bola',stamp:Date.now()};
 const h=[record_(n)];
 ok(duplicate_(n,h),'mesmo item');
 ok(!duplicate_({...n,title:'Vasco anuncia atacante por 10 milhões',status:'Fonte oficial do clube'},h),'confirmação na mesma URL');
 ok(!duplicate_({...n,title:'Vasco negocia atacante por 20 milhões'},h),'valor novo na mesma URL');
 ok(duplicate_({...n,title:'Vasco negocia atacante por 10 milhões hoje'},h),'mudança cosmética');
 const b={id:'x',title:'Vasco anuncia renovação contrato atacante Pedro',status:'Informação divulgada pela fonte',category:'Contratos e renovações',stamp:Date.now()};
 ok(duplicate_({...b,id:'y',status:'Fonte oficial do clube'},[record_(b)]),'mesma manchete direta e indexada');
 ok(!duplicate_({...b,id:'z',status:'Desmentido ou negativa — conferir fonte'},[record_(b)]),'negativa separada');
 console.log('6 verificações V3.1 concluídas.');
}

function instalarAtualizacaoPainel(){
 if(!p_().getProperty('RADAR_ADMIN_SHEET'))throw Error('Painel ainda não criado');
 atualizarPainelRadar();
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='atualizarPainelRadar').forEach(t=>ScriptApp.deleteTrigger(t));
 ScriptApp.newTrigger('atualizarPainelRadar').timeBased().everyMinutes(15).create();
 console.log('Painel atualizado e agendado a cada 15 minutos. Coleta de notícias inalterada.');
}
function testarV32(){
 const x=directDiagnostics_([{key:'ge',ok:false,reason:'HTTP_526'},{key:'fake',ok:false,reason:'HTTP_526'},{key:'uol',ok:false,reason:'https://example.com/secret'}]);
 if(Object.keys(x).length!==1||x.ge.reason!=='HTTP_526')throw Error('diagnostic validation');
 if(Object.keys(directDiagnostics_(Array(4).fill({key:'ge',ok:false,reason:'HTTP_526'}))).length)throw Error('size validation');
 if(Object.keys(directDiagnostics_([{key:'netvasco',ok:true,reason:'HTTP_526'}])).length)throw Error('success diagnostic validation');
 console.log('3 verificações V3.2 concluídas.');
}

function testarV33(){
 function ok(v,m){if(!v)throw Error(m);}
 ok(portalExcluded_('NETVASCO','','https://news.google.com/rss/articles/a'),'nome');
 ok(portalExcluded_('Super Vasco','','https://news.google.com/rss/articles/b'),'nome com espaço');
 ok(portalExcluded_('Outro','https://www.netvasco.com.br/','https://news.google.com/rss/articles/c'),'domínio fonte');
 ok(portalExcluded_('Outro','supervasco.com.br','https://news.google.com/rss/articles/d'),'domínio sem protocolo');
 ok(portalExcluded_('Outro','','https://www.supervasco.com/noticias/a'),'link direto');
 ok(!portalExcluded_('ge','https://ge.globo.com/','https://news.google.com/rss/articles/e'),'ge preservado');
 ok(!portalExcluded_('Outro','https://netvasco.com.br.example.org','https://news.google.com/rss/articles/f'),'limite de domínio');
 ok(!portalExcluded_('Jornal local','https://example.org','https://example.org/noticias/netvasco'),'menção não bloqueada');
 const q=decodeURIComponent(google_('Vasco'));
 ok(EXCLUDED_PORTALS.every(d=>q.includes('-site:'+d)),'negativas na busca');
 ok(!Object.keys(DIRECT_RSS_V3).includes('netvasco')&&R.domains.every(d=>!EXCLUDED_PORTALS.includes(d)),'sem rota dedicada');
 console.log('10 verificações V3.3 concluídas.');
}

function testarV34(){
 function ok(v,m){if(!v)throw Error(m);}
 const base={id:'ge-a',title:'Vasco negocia contratação do atacante Pedro',publisher:'ge',category:'Mercado da bola',status:'Em apuração / negociação',stamp:Date.now()};
 const h=[record_(base)];
 const same={...base,id:'espn-a',publisher:'ESPN',title:'Vasco negocia contratação do atacante Pedro: veja detalhes'};
 ok(duplicate_(same,h),'Republicação cosmética');
 const rich={...same,title:'Vasco negocia contratação do atacante Pedro por R$ 20 milhões'};
 ok(!duplicate_(rich,h)&&!!rich.updateReason,'Nova informação financeira');
 h.push(record_(rich));
 const echo={...rich,id:'uol-a',publisher:'UOL'};
 ok(duplicate_(echo,h),'Terceira fonte sem novidade');
 const detail={...rich,id:'espn-b',evidence:'A proposta prevê opção de compra.'};
 ok(!duplicate_(detail,h)&&!!detail.updateReason,'Novo termo no RSS direto');
 h.push(record_(detail));
 ok(duplicate_({...rich,id:'lance-a'},h),'Versão menos completa após atualização');
 const other={...base,id:'ge-b',title:'Vasco negocia contratação do atacante João'};
 ok(!duplicate_(other,h),'Jogadores diferentes não devem ser fundidos');
 const deny={...base,id:'ge-c',title:'Vasco nega negociação para contratar o atacante Pedro',status:'Desmentido ou negativa — conferir fonte'};
 ok(!duplicate_(deny,h)&&!!deny.updateReason,'Desmentido separado');
 const cosmetic={...rich,id:'cosmetic',title:'Vasco negocia contratação do atacante Pedro por R$ 20 milhões: veja 5 detalhes'};
 ok(duplicate_(cosmetic,h),'Número de lista não é novidade');
 ok(duplicate_({...base,id:'old'},h),'Repetição da primeira notícia');
 const previous={...record_(base)};delete previous.facts;
 ok(duplicate_({...same},[previous]),'Compatível com histórico anterior');
 const data=Array.from({length:180},(_,i)=>({...record_(rich),id:'x'+i,title:'á'.repeat(180),facts:Array(9).fill('x'.repeat(50))}));
 const chunks=historyChunks_(data);
 ok(chunks.length===9&&chunks.every(x=>utf8Size_(x)<=8000),'Limite de propriedades');
 const flat=chunks.flatMap(JSON.parse);
 ok(flat.length>0&&flat.at(-1).id==='x179'&&flat.every((v,i)=>i===0||Number(v.id.slice(1))>Number(flat[i-1].id.slice(1))),'Histórico recente em ordem');
 console.log('12 verificações V3.4 concluídas.');
}

function testarV35(){
 function ok(v,m){if(!v)throw Error(m);}
 const photo='https://s2-ge.glbimg.com/a/foto.jpg',page='https://ge.globo.com/futebol/noticia/teste.ghtml';
 ok(photoUrl_(photo)===photo,'imagem CDN válida');
 ok(!photoUrl_('http://s2-ge.glbimg.com/a/foto.jpg'),'HTTP rejeitado');
 ok(!photoUrl_('https://glbimg.com.example.org/a.jpg'),'domínio falso');
 ok(!photoUrl_('https://s2-ge.glbimg.com/logo.svg'),'logo vetorial');
 ok(ogPhoto_('<head><meta content="'+photo+'" property="og:image"></head>',page)===photo,'Open Graph');
 ok(ogPhoto_("<head><meta name='twitter:image' content='//s2-ge.glbimg.com/a/foto.jpg'></head>",page)===photo,'Twitter card público');
 ok(ogPhoto_('<head><meta property="og:image" content="/a.jpg"></head>',page)==='https://ge.globo.com/a.jpg','URL relativa');
 ok(!ogPhoto_('<head><meta property="og:image" content="https://evil.example/a.jpg"></head>',page),'metadado não autorizado');
 ok(articleUrl_(page)===page&&!articleUrl_('https://ge.globo.com/'),'artigo, não homepage');
 const node=(name,uri,attrs,children=[])=>({getName:()=>name,getNamespace:()=>({getURI:()=>uri}),getAttribute:k=>k in attrs?{getValue:()=>attrs[k]}:null,getChildren:()=>children});
 const image=node('thumbnail','http://search.yahoo.com/mrss/',{url:photo});
 ok(rssPhoto_(node('item','',{},[image]))===photo,'imagem no RSS');
 ok(!rssPhoto_(node('item','',{},[node('enclosure','',{type:'audio/mp3',url:photo})])),'áudio não é foto');
 ok(photoRejected_(400,{ok:false})&&!photoRejected_(500,{ok:false})&&!photoRejected_(429,{ok:false})&&!photoRejected_(400,null),'fallback sem reenvio ambíguo');
 console.log('12 verificações V3.5 concluídas.');
}

function testarV37(){
 const added=['itatiaia.com.br','cnnbrasil.com.br','gazetaesportiva.com','terra.com.br','band.com.br','r7.com','odia.ig.com.br','tupi.fm'];
 if(!added.every(d=>R.domains.includes(d)&&CF_GROUPS.esportes[1].includes(d)))throw Error('Cadastro das grandes mídias');
 if(!added.every(d=>articleUrl_('https://www.'+d+'/esportes/noticia')!==''))throw Error('Metadados das novas fontes');
 if(!directAccepted_({url:'https://www.gazetaesportiva.com/times/vasco/noticia/'},DIRECT_RSS_V3.gazeta))throw Error('Gazeta RSS direto');
 if(directAccepted_({url:'https://gazetaesportiva.com.example.org/noticia'},DIRECT_RSS_V3.gazeta))throw Error('Domínio falso');
 if(!directDiagnostics_([{key:'gazeta',ok:false,reason:'HTTP_503'}]).gazeta)throw Error('Diagnóstico Gazeta');
 if(!portalExcluded_('NetVasco','','')||!portalExcluded_('SuperVasco','',''))throw Error('Exclusões anteriores');
 console.log('6 verificações V3.7 concluídas.');
}

function testarNovosPerfisInstagram(){
 const now=Date.now(),v={kind:'post',public:true,text:'Vasco negocia atacante'};
 for(const handle of ["canaldopedrosa","lucaspedrosa94","ge.globo","bruno_murito","cazetv"]){
  if(!igNotification_({...v,handle},IG_DEFAULTS,now)||igNotification_({...v,handle,text:'Flamengo contrata atacante'},IG_DEFAULTS,now)||!igNotification_({...v,handle,kind:'reel'},IG_DEFAULTS,now))throw Error('Filtro Instagram: '+handle);
 }
 console.log('15 verificações dos novos perfis Instagram concluídas.');
}
