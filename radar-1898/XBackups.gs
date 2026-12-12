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
