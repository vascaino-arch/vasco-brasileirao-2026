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
  if(!secret||secret.length<32||!e||!e.postData||e.postData.contents.length>12000)return pushResponse_({ok:false,error:'disabled_or_invalid'});
  const v=JSON.parse(e.postData.contents);
  if(v.secret!==secret)return pushResponse_({ok:false,error:'unauthorized'});
  const handle=String(v.handle||'').replace(/^@/,'').toLowerCase();
  const allowed=(pr.getProperty('X_HANDLES')||'').toLowerCase().split(',').map(x=>x.trim().replace(/^@/,''));
  if(!/^[a-z0-9_]{1,15}$/.test(handle)||!allowed.includes(handle))return pushResponse_({ok:false,error:'unknown_handle'});
  const title=plain_(v.text).slice(0,700);if(!title)return pushResponse_({ok:false,error:'empty'});
  const link=canonical_(url_(v.url)||'');
  const match=link.match(/^https:\/\/x\.com\/([a-z0-9_]+)\/status\/(\d+)(?:[?].*)?$/i);
  const permalink=!!match&&match[1].toLowerCase()===handle;
  const stamp=v.published_at?Date.parse(v.published_at):Date.now();
  if(!Number.isFinite(stamp)||stamp<Date.now()-R.maxAgeMs||stamp>Date.now()+5*60000)return pushResponse_({ok:false,error:'invalid_date'});
  const n={title:permalink?title:title+' [notificação sem link da postagem]',desc:'',publisher:'X / @'+handle+' (notificação Android)',url:permalink?'https://x.com/'+handle+'/status/'+match[2]:'https://x.com/'+handle,stamp,dedicated:false,x:permalink,official:false,indexed:false};
  const c=classify_(n);if(!c)return pushResponse_({ok:true,ignored:'irrelevant'});
  Object.assign(n,c,{id:key_(permalink?n.url:handle+'|'+norm_(title))});
  const lock=LockService.getScriptLock();if(!lock.tryLock(1500))return pushResponse_({ok:false,error:'busy_retry'});
  try{
   const day=Utilities.formatDate(new Date(),'UTC','yyyy-MM-dd');
   if(pr.getProperty('PUSH_DAY')!==day)pr.setProperties({PUSH_DAY:day,PUSH_COUNT:'0'});
   if(Number(pr.getProperty('PUSH_COUNT')||0)>=150)return pushResponse_({ok:false,error:'daily_cap'});
   const h=load_();if(duplicate_(n,h))return pushResponse_({ok:true,ignored:'duplicate'});
   telegram_(n);h.push(record_(n));save_(h);pr.setProperty('PUSH_COUNT',String(Number(pr.getProperty('PUSH_COUNT')||0)+1));
   return pushResponse_({ok:true,sent:true});
  }finally{lock.releaseLock();}
 }catch(err){return pushResponse_({ok:false,error:'processing_failed'});}
}
