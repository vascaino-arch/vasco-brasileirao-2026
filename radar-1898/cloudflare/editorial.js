// V4 pilot: generated from Apps Script V3.7 editorial rules. Keep synchronized.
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
function norm_(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim();}
function plain_(s){return String(s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();}
function esc_(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function url_(s){return /^https?:\/\/[^\s<>"']+$/i.test(String(s||''))?String(s):'';}
function host_(s){const m=String(s||'').match(/^https?:\/\/([^/?#]+)/i);return m?m[1].toLowerCase().replace(/^www\./,''):'';}
function isHost_(s,d){const h=host_(s);return h===d||h.endsWith('.'+d);}
function canonical_(s){return String(s).replace(/^https?:\/\/(?:www\.)?(?:fxtwitter\.com|fixupx\.com|twitter\.com)\//i,'https://x.com/').replace(/#.*$/,'').replace(/([?&])(?:utm_[^=&]+|fbclid|gclid)=[^&]*/g,'$1').replace(/\?&/,'?').replace(/[?&]+$/,'');}
// Editorial exclusion chosen by the operator. Portal routes only, not social profiles.
const EXCLUDED_PORTALS=['netvasco.com.br','supervasco.com','supervasco.com.br'];
function portalExcluded_(publisher,site,url){
 const name=norm_(publisher);
 // Admit YouTube only when the channel name itself is on the editorial allowlist.
 const video=/\b(?:youtube|youtu be)\b/.test(name)||[site,url].some(v=>/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(String(v||'')));
 if(video){
  const approved=['pedrosa','canal do pedrosa','colina 1927','colina em foco','oh vida oh vasco','fabio azevedo','fanatico vascaino','cazetv','caze tv','danteskoo','atencao vascainos','av mais','prof jose humberto'];
  const channel=name.replace(/\s*[-|]\s*youtube\s*$/,'').trim();
  if(!approved.includes(channel))return true;
 }
 const address=v=>/^https?:\/\//i.test(String(v||''))?String(v):'https://'+String(v||'');
 return /^(?:net\s*vasco|super\s*vasco)\b/.test(name)||EXCLUDED_PORTALS.some(d=>isHost_(address(site),d)||isHost_(address(url),d));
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
 const marketStory=market.includes(n.category)&&market.includes(x.category);
 const sharedSpecific=shared.filter(w=>!STORY_GENERIC.has(w));
 return (shared.length>=3&&shared.length/min>=.75&&shared.length/union>=.42)||
        (shared.length>=2&&shared.length===min&&shared.length/union>=.5&&shared.some(w=>['negoci','contrat','renov','assin','acerto','proposta'].includes(w)))||
        (marketStory&&shared.length>=4&&shared.length/min>=.5&&sharedSpecific.length>=2&&shared.some(w=>['negoci','contrat','renov','assin','acerto','proposta'].includes(w)));
}
function editorialStage_(s){return /Desmentido|negativa/.test(s||'')?'denial':/apuração|negociação/.test(s||'')?'rumor':'report';}
function majorSource_(n){
 if(n.official)return true;
 const values=[n.publisher,n.site,n.url].map(v=>norm_(v)).join(' ');
 return R.domains.some(d=>values.includes(norm_(d)))||/\b(?:ge|sportv|espn brasil|uol|lance|estadao|o globo|itatiaia|cnn brasil|gazeta esportiva|terra|band|r7|o dia|radio tupi|cazetv)\b/.test(values);
}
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
 const sourceKey=norm_(n.site||n.publisher||'');
 const newMajorSource=majorSource_(n)&&!matches.some(x=>sourceKey&&sourceKey===norm_(x.site||x.publisher||''));
 if(novel.length&&newMajorSource){n.updateReason='Fonte relevante trouxe novos detalhes';return false;}
 if(newMajorSource&&!exactPrior&&!alreadyStage&&(stage==='denial'||(stage==='report'&&oldStage==='rumor'))){
  n.updateReason=stage==='denial'?'Negativa ou desmentido':'Evolução da apuração';return false;
 }
 // Existing same-URL records without evidence remain compatible; preserve new
 // institutional identifiers rather than collapsing two distinct documents.
 if(n.receivedOnly&&/ANRESF — site institucional/.test(n.publisher||'')&&matches.some(x=>x.id===n.id&&x.detail!==detail_(n.title).slice(0,100)))return false;
 return true;
}
function record_(n){return {id:n.id,title:n.title.slice(0,700),publisher:String(n.publisher||'').slice(0,140),site:String(n.site||'').slice(0,300),official:n.official===true,status:n.status,category:n.category,detail:detail_(n.title).slice(0,100),facts:editorialFacts_(n),stamp:n.stamp};}
// V3.5: public publisher thumbnails, no paywall bypass or invented images.
const ARTICLE_HOSTS=[...R.domains,'globoesporte.globo.com','espn.com'];
const IMAGE_HOSTS=[...ARTICLE_HOSTS,'glbimg.com','espncdn.com','uolcdn.com','globo.com','ytimg.com'];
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

export {R,norm_,plain_,esc_,host_,isHost_,canonical_,portalExcluded_,classify_,duplicate_,record_,photoUrl_,httpsKnown_,articleUrl_,ogPhoto_};
