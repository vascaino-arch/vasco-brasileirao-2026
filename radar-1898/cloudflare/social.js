// Explicit, public post notifications only. No general notification forwarding.
import {R,norm_,plain_,canonical_,classify_} from './editorial.js';
const DEFAULT_X=new Set(["vascanellas","advsemgravata","sergiostn_","ranking_cbf","sudamericanabr","sudamericana","gabvieira07","felipebmsa","alan_belaciano","amadeuvasco","caueg_rodrigues","plantaovascain0","leolacerdantv","eubsousaoficial","pabloramadas","raphazarko","colina_1927","brazbruno","andresilvagom3s","brunomurito","gergarciagrova","danteskoo","biddovasco","maccavasco","clmerlo","leorezendeadv","gustavotutinha","arouchev","jamerico1969","fabioazevedotv","midiavascaina","sportv","lancenet","cifutbr","sociogigante","crvasco_br","saojanuario","emerson_rocha","forcajovem70","gdavg_","blogdogarone","rodsilverio_","ge_vasco","are_cruzmaltina","joelsilva90","sdmlinks","newsalmirantee","estagiariovasco","vascobase","copadobrasilcbf","brasileirao","forte_uniao","goalbr","podcruzmaltino","lance_vasco","vascodagama","nicookjkh","magodacolina777","jamerico1898","onossovasco1","joaoalmirante2","paponacolina","vascobmg","pedrocobalea_","colina_informa","vascotvoficial","gabrielfrigini","analisevasco","teapertaneguere","giuberti10mr","newscolina","pedrosa","pieronigabriel_","casimiro","alexsandercrvg","wellingcampos","alinenastari","cahemota","juninho_mdg","diogodantas","andrehernan","gilmarferreira","avascainos","rodrigocapelo","joannadeassis","gatomestre","rjufo","brunoandrd","datafutebol","vasco_stats","transmissoestv_","r10score","espnbrasil","venecasagrande"]);
const DEFAULT_IG=new Set(["vascodagama","sociogigante","crvasco_br","anresf_oficial","rodrigocapelo","canaldopedrosa","lucaspedrosa94","ge.globo","bruno_murito","cazetv","datafutebol_","brasileirao","sudamericana","forteuniao","transmissoestv_","r10score"]);
const IG_INSTITUTIONAL=new Set(['vascodagama','sociogigante','crvasco_br','anresf_oficial']);
const X_DISPLAY_ALIASES=new Map([
 ['canal do pedrosa','pedrosa'],['canal do pedrosa repostou','pedrosa'],
 ['sergio santana','sergiostn_'],['sergio santana repostou','sergiostn_'],
 ['diogo dantas','diogodantas'],['diogo dantas repostou','diogodantas'],
 ['joanna de assis','joannadeassis'],['joanna de assis repostou','joannadeassis'],
 ['andre hernan','andrehernan'],['andre hernan repostou','andrehernan'],
 ['rodrigo capelo','rodrigocapelo'],['rodrigo capelo repostou','rodrigocapelo'],
 ['bruno andrade','brunoandrd'],['bruno andrade repostou','brunoandrd']
 ,['ge','ge_vasco'],['ge repostou','ge_vasco'],
 ['bruno murito','brunomurito'],['bruno murito repostou','brunomurito'],
 ['colina 1927','colina_1927'],['colina 1927 repostou','colina_1927'],
 ['tutinha','gustavotutinha'],['tutinha repostou','gustavotutinha'],
 ['gustavo tutinha','gustavotutinha'],['gustavo tutinha repostou','gustavotutinha'],
 ['espn','espnbrasil'],['espn repostou','espnbrasil'],['espn brasil','espnbrasil'],['espn brasil repostou','espnbrasil'],
 ['vene casagrande','venecasagrande'],['vene casagrande repostou','venecasagrande']
]);
export const SOCIAL_COUNTS={x:DEFAULT_X.size,instagram:DEFAULT_IG.size};

function canonicalHandle_(value,platform){
 const raw=String(value||'').trim(),direct=raw.replace(/^@/,'').toLowerCase();
 if(platform==='x'&&X_DISPLAY_ALIASES.has(norm_(raw)))return X_DISPLAY_ALIASES.get(norm_(raw));
 if((platform==='instagram'?/^[a-z0-9_.]{1,30}$/:/^[a-z0-9_]{1,15}$/).test(direct))return direct;
 return platform==='x'?X_DISPLAY_ALIASES.get(norm_(raw))||'':'';
}

export function decodeSocial(raw,contentType){
 return decodeSocialPayload(raw,contentType).event||null;
}

export function decodeSocialPayload(raw,contentType){
 if(typeof raw!=='string')return {error:'invalid_event'};
 if(raw.length>12000)return {error:'payload_too_large'};
 const mediaType=contentType.split(';',1)[0].trim().toLowerCase();
 if(mediaType==='application/json'){
  try{
   const event=JSON.parse(raw);
   if(event&&typeof event==='object'&&!Array.isArray(event))return {event};
  }catch{}
  return {error:'invalid_event'};
 }
 if(mediaType!=='text/plain')return {error:'unsupported_content_type'};
 // Plain text avoids JSON escaping problems in the Android client.
 const m=raw.match(/^([^\r\n]{1,100})\r?\n(post|repost|reel)\r?\npublic\r?\n([\s\S]+)$/i);
 if(!m)return {error:'invalid_event'};
 if(/^novas notificacoes do post para\b/.test(norm_(m[1])))return {error:'grouped_notification'};
 const direct=String(m[1]).trim().replace(/^@/,'').toLowerCase();
 const handle=X_DISPLAY_ALIASES.get(norm_(m[1]))||(/^[a-z0-9_.]{1,30}$/.test(direct)?direct:'');
 return handle?{event:{handle,kind:m[2].toLowerCase(),public:true,text:m[3]}}:{error:'source_not_allowed'};
}

export function socialCandidate(platform,v,now){
 return inspectSocialCandidate(platform,v,now).candidate||null;
}

export function inspectSocialCandidate(platform,v,now){
 if(!v||typeof v.text!=='string')return {error:'invalid_event'};
 if(v.public!==true)return {error:'non_public_notification'};
 const handle=canonicalHandle_(v.handle,platform);
 const x=platform==='x',ig=platform==='instagram';
 if(!x&&!ig)return {error:'invalid_platform'};
 if(!(x?DEFAULT_X:DEFAULT_IG).has(handle))return {error:'source_not_allowed'};
 if(!(x?['post','repost']:['post','reel']).includes(v.kind))return {error:'invalid_post_kind'};
 const full=plain_(v.text).trim();
 if(!full)return {error:'empty_post'};
 const title=full.slice(0,650).replace(/[\uD800-\uDBFF]$/,'');
 const body=full.slice(0,4096).replace(/[\uD800-\uDBFF]$/,'');
 if(/\b(mensagem direta|mensagem privada|enviou uma mensagem|enviou-lhe uma mensagem|sent you a message|direct message|reagiu a sua mensagem|solicitacao de mensagem|message request)\b/.test(norm_(full)))return {error:'non_public_notification'};
 const stamp=v.published_at?Date.parse(v.published_at):now;
 if(!Number.isFinite(stamp))return {error:'invalid_published_at'};
 if(stamp<now-R.maxAgeMs||stamp>now+300000)return {error:'post_outside_window'};
 let url='',profile;
 if(x){
  profile='https://x.com/'+handle;
  const embedded=full.match(/https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|fxtwitter\.com|fixupx\.com)\/[a-z0-9_]+\/status\/\d+(?:\?[^\s]*)?/i)?.[0]||'';
  const m=canonical_(String(v.url||embedded)).match(/^https:\/\/x\.com\/([a-z0-9_]+)\/status\/(\d+)(?:\?.*)?$/i);
  if(m&&m[1].toLowerCase()===handle)url=profile+'/status/'+m[2];
 }else{
  profile='https://www.instagram.com/'+handle+'/';
  const embedded=full.match(/https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[a-zA-Z0-9_-]+\/?(?:\?[^\s]*)?/i)?.[0]||'';
  const m=String(v.url||embedded).match(/^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([a-zA-Z0-9_-]+)\/?(?:\?.*)?$/);
  if(m)url='https://www.instagram.com/'+m[1]+'/'+m[2]+'/';
 }
 const n={title,body,desc:body.length>title.length?body:'',url:url||profile,publisher:(x?'X':'Instagram')+' / @'+handle+' (aviso Android)',stamp,dedicated:false,indexed:false,x,ig,profileOnly:!url,receivedOnly:!v.published_at};
 if(x){const cl=classify_(n);if(!cl)return {error:'not_relevant'};Object.assign(n,cl);}
 else{
  if(!IG_INSTITUTIONAL.has(handle)&&!/\b(vasco|vascaino[s]?|cruz[- ]maltino[s]?|gigante da colina|sao januario)\b/.test(norm_(body)))return {error:'not_relevant'};
  n.category=['rodrigocapelo','anresf_oficial'].includes(handle)?'SAF e questões jurídicas':(R.topics.find(x=>x[1].test(norm_(title)))||[])[0]||'Comunicados institucionais';
  n.status=IG_INSTITUTIONAL.has(handle)?'Aviso de publicação institucional — conferir perfil ou postagem':'Informação divulgada pela fonte — conferir publicação';
 }
 if(!url)n.title+=' [sem link direto]';
 n.idSeed=url||platform+'|'+handle+'|'+norm_(title);
 return {candidate:n};
}
