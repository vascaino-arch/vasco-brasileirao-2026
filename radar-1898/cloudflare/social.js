// Explicit, public post notifications only. No general notification forwarding.
import {R,norm_,plain_,canonical_,classify_} from './editorial.js';
const DEFAULT_X=new Set(["vascanellas","advsemgravata","sergiostn_","ranking_cbf","sudamericanabr","sudamericana","gabvieira07","felipebmsa","alan_belaciano","amadeuvasco","caueg_rodrigues","plantaovascain0","leolacerdantv","eubsousaoficial","pabloramadas","raphazarko","colina_1927","brazbruno","andresilvagom3s","brunomurito","gergarciagrova","danteskoo","biddovasco","maccavasco","clmerlo","leorezendeadv","gustavotutinha","arouchev","jamerico1969","fabioazevedotv","midiavascaina","sportv","lancenet","cifutbr","sociogigante","crvasco_br","saojanuario","emerson_rocha","forcajovem70","gdavg_","blogdogarone","rodsilverio_","ge_vasco","are_cruzmaltina","joelsilva90","sdmlinks","newsalmirantee","estagiariovasco","vascobase","copadobrasilcbf","brasileirao","forte_uniao","goalbr","podcruzmaltino","lance_vasco","vascodagama","nicookjkh","magodacolina777","jamerico1898","onossovasco1","joaoalmirante2","paponacolina","vascobmg","pedrocobalea_","colina_informa","vascotvoficial","gabrielfrigini","analisevasco","teapertaneguere","giuberti10mr","newscolina","pedrosa","pieronigabriel_","casimiro","alexsandercrvg","wellingcampos","alinenastari","cahemota","juninho_mdg","diogodantas","andrehernan","gilmarferreira","avascainos","rodrigocapelo","joannadeassis","gatomestre","rjufo","brunoandrd","datafutebol","vasco_stats","transmissoestv_","r10score"]);
const DEFAULT_IG=new Set(["vascodagama","sociogigante","crvasco_br","anresf_oficial","rodrigocapelo","canaldopedrosa","lucaspedrosa94","ge.globo","bruno_murito","cazetv","datafutebol_","brasileirao","sudamericana","forteuniao","transmissoestv_","r10score"]);
const IG_INSTITUTIONAL=new Set(['vascodagama','sociogigante','crvasco_br','anresf_oficial']);
const X_DISPLAY_ALIASES=new Map([
 ['canal do pedrosa','pedrosa'],['canal do pedrosa repostou','pedrosa'],
 ['sergio santana','sergiostn_'],['sergio santana repostou','sergiostn_']
]);
export const SOCIAL_COUNTS={x:DEFAULT_X.size,instagram:DEFAULT_IG.size};

function canonicalHandle_(value,platform){
 const raw=String(value||'').trim(),direct=raw.replace(/^@/,'').toLowerCase();
 if((platform==='instagram'?/^[a-z0-9_.]{1,30}$/:/^[a-z0-9_]{1,15}$/).test(direct))return direct;
 return platform==='x'?X_DISPLAY_ALIASES.get(norm_(raw))||'':'';
}

export function decodeSocial(raw,contentType){
 if(typeof raw!=='string'||raw.length>12000)return null;
 if(contentType.startsWith('application/json')){try{return JSON.parse(raw);}catch{return null;}}
 if(!contentType.startsWith('text/plain'))return null;
 // Plain text avoids JSON escaping problems in the Android client.
 const m=raw.match(/^([^\r\n]{1,100})\r?\n(post|repost|reel)\r?\npublic\r?\n([\s\S]+)$/i);
 if(!m)return null;
 const direct=String(m[1]).trim().replace(/^@/,'').toLowerCase();
 const handle=/^[a-z0-9_.]{1,30}$/.test(direct)?direct:X_DISPLAY_ALIASES.get(norm_(m[1]))||'';
 return handle?{handle,kind:m[2].toLowerCase(),public:true,text:m[3]}:null;
}
export function socialCandidate(platform,v,now){
 if(!v||v.public!==true||typeof v.text!=='string')return null;
 const handle=canonicalHandle_(v.handle,platform);
 const x=platform==='x',ig=platform==='instagram';
 if(!x&&!ig||!(x?DEFAULT_X:DEFAULT_IG).has(handle))return null;
 if(!(x?['post','repost']:['post','reel']).includes(v.kind))return null;
 const full=plain_(v.text).trim();
 if(!full)return null;
 const title=full.slice(0,650).replace(/[\uD800-\uDBFF]$/,'');
 const body=full.slice(0,4096).replace(/[\uD800-\uDBFF]$/,'');
 if(/\b(mensagem direta|mensagem privada|enviou uma mensagem|enviou-lhe uma mensagem|sent you a message|direct message|reagiu a sua mensagem|solicitacao de mensagem|message request)\b/.test(norm_(full)))return null;
 const stamp=v.published_at?Date.parse(v.published_at):now;
 if(!Number.isFinite(stamp)||stamp<now-R.maxAgeMs||stamp>now+300000)return null;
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
 if(x){const cl=classify_(n);if(!cl)return null;Object.assign(n,cl);}
 else{
  if(!IG_INSTITUTIONAL.has(handle)&&!/\b(vasco|vascaino[s]?|cruz[- ]maltino[s]?|gigante da colina|sao januario)\b/.test(norm_(body)))return null;
  n.category=['rodrigocapelo','anresf_oficial'].includes(handle)?'SAF e questões jurídicas':(R.topics.find(x=>x[1].test(norm_(title)))||[])[0]||'Comunicados institucionais';
  n.status=IG_INSTITUTIONAL.has(handle)?'Aviso de publicação institucional — conferir perfil ou postagem':'Informação divulgada pela fonte — conferir publicação';
 }
 if(!url)n.title+=' [sem link direto]';
 n.idSeed=url||platform+'|'+handle+'|'+norm_(title);
 return n;
}
