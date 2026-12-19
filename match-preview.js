(function(root){
'use strict';
const ALIASES={
 vascodagama:'vasco',crvascodagama:'vasco',vascodagamasaf:'vasco',
 atleticomineiro:'atleticomg',clubeatleticomineiro:'atleticomg',
 athleticoparanaense:'athleticopr',atleticopr:'athleticopr',
 redbullbragantino:'bragantino',rbbragantino:'bragantino',
 botafogorj:'botafogo',botafogofr:'botafogo',
 gremiofbpa:'gremio',gremioportoalegrense:'gremio',
 saopaulofc:'saopaulo',saopaulofutebolclube:'saopaulo',
 crflamengo:'flamengo',clubederegatasflamengo:'flamengo',
 sccorinthianspaulista:'corinthians',corinthianspaulista:'corinthians',
 ecbahia:'bahia',esporteclubebahia:'bahia',ecvitoria:'vitoria',
 santosfc:'santos',cruzeiroec:'cruzeiro',fluminensefc:'fluminense',
 coritibafc:'coritiba',coritibasaf:'coritiba',clubedoremo:'remo',
 mirassolfc:'mirassol',scinternacional:'internacional',
 novorizontino:'novorizontino',gremionovorizontino:'novorizontino',furianovorizontino:'novorizontino',
 vilanovafc:'vilanova',fortalezaec:'fortaleza'
};
const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const PLAYER_NATIONALITIES=Object.freeze({
 pumarodriguez:"UY",joseluisrodriguez:"UY",puma:"UY",pumita:"UY",alansaldivia:"UY",saldivia:"UY",
 santiagososa:"AR",sosa:"AR",alanlescano:"AR",lescano:"AR",facundocolidio:"AR",colidio:"AR",claudiospinelli:"AR",spinelli:"AR",
 marinohinestroza:"CO",hinestroza:"CO",marino:"CO",andresgomez:"CO",johanrojas:"CO",rojas:"CO",carloscuesta:"CO",cuesta:"CO",
 nunomoreira:"PT",nuno:"PT",benjamingarre:"AR",garre:"AR",juansforza:"AR",sforza:"AR",loideaugusto:"AO",loide:"AO",
 emanuelbritez:"AR",britez:"AR",emmanuelmartinez:"AR",martinez:"AR",diegotarzia:"AR",tarzia:"AR",rubenismael:"PT",ismael:"PT",alejandroalmaraz:"AR",alejandro:"AR",tomaspochettino:"AR",pochettino:"AR",kikesaverio:"EC",kike:"EC",ignaciolaquintana:"UY",laquintana:"UY",nacholaquintana:"UY",aitorcantalapiedra:"ES",aitor:"ES",renzolopez:"UY",renzo:"UY",nicolascelis:"CO",celis:"CO",lucaorellano:"AR",orellano:"AR"
});
const COUNTRY_NAMES={BR:"Brasil",AR:"Argentina",CO:"Colômbia",UY:"Uruguai",PT:"Portugal",AO:"Angola",IT:"Itália",HR:"Croácia",EC:"Equador",ES:"Espanha",PY:"Paraguai"};
function playerNationalityCode(name,item){
 const explicit=String(item?.nationalityCode||item?.countryCode||"").toUpperCase();
 if(/^[A-Z]{2}$/.test(explicit))return explicit;
 const country=norm(item?.nationality||item?.country||"");
 const countryCodes={brasil:"BR",brazil:"BR",argentina:"AR",colombia:"CO",uruguai:"UY",portugal:"PT",angola:"AO",italia:"IT",croacia:"HR",equador:"EC",espana:"ES",paraguai:"PY"};
 if(countryCodes[country])return countryCodes[country];
 const primary=String(name||"").split(/\s*\(/)[0].trim();
 return PLAYER_NATIONALITIES[norm(primary)]||PLAYER_NATIONALITIES[norm(name)]||"BR";
}
function playerFlagHTML(name,item){
 const code=playerNationalityCode(name,item),label=COUNTRY_NAMES[code]||code;
 return '<img class="pm-nationality-flag" src="https://flagcdn.com/w40/'+code.toLowerCase()+'.png" alt="'+esc(code)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" loading="lazy" decoding="async" style="width:20px;height:15px;object-fit:cover;vertical-align:-2px;border-radius:2px;margin-right:6px;box-shadow:0 0 0 1px rgba(255,255,255,.16)">';
}
function playerNameHTML(value,item){
 const raw=String(value??"Jogador não identificado");
 const match=raw.match(/^([^()]+?)(?:\s*\(([^)]+)\))?$/);
 const primary=match?match[1].trim():raw,secondary=match?.[2]?.trim();
 const captain=secondary&&norm(secondary)==="c";
 return '<span style="display:inline-flex;align-items:center;gap:2px;flex-wrap:wrap;vertical-align:middle">'+playerFlagHTML(primary,item)+'<span>'+esc(primary)+'</span>'+(secondary?' ('+(captain?esc(secondary):playerFlagHTML(secondary,item)+'<span>'+esc(secondary)+'</span>')+')':'')+'</span>';
}
function decoratePlayerMentions(value){
 let html=esc(value||"");
 const aliases=["Puma Rodríguez","Puma","Saldivia","Sosa","Lescano","Colidio","Spinelli","Marino Hinestroza","Andrés Gómez","Nuno Moreira","Loide Augusto","Garré","Sforza","Brítez","Martínez","Tarzia","Ismael","Alejandro","Pochettino","Kike Saverio","Laquintana","Aitor","Renzo López","Nicolás Celis","Orellano","Johan Rojas","Carlos Cuesta"].sort((a,b)=>b.length-a.length);
 for(const alias of aliases){
  const re=new RegExp("(^|[^A-Za-zÀ-ÿ0-9])("+alias+")(?=$|[^A-Za-zÀ-ÿ0-9])","gi");
  html=html.replace(re,(full,prefix,name)=>prefix+playerNameHTML(name));
 }
 return html;
}
const teamKey=s=>ALIASES[norm(s)]||norm(s);
const VERIFIED_CRESTS=Object.freeze({
 "Chapecoense":"https://images.fotmob.com/image_resources/logo/teamlogo/197693.png",
 "Palmeiras":"https://images.fotmob.com/image_resources/logo/teamlogo/10283.png",
 "São Paulo":"https://images.fotmob.com/image_resources/logo/teamlogo/10277.png",
 "Remo":"https://images.fotmob.com/image_resources/logo/teamlogo/1626.png",
 "Fluminense":"https://images.fotmob.com/image_resources/logo/teamlogo/9863.png",
 "Cruzeiro":"https://images.fotmob.com/image_resources/logo/teamlogo/9781.png",
 "Botafogo":"https://images.fotmob.com/image_resources/logo/teamlogo/8517.png",
 "Bahia":"https://images.fotmob.com/image_resources/logo/teamlogo/7877.png",
 "Coritiba":"https://images.fotmob.com/image_resources/logo/teamlogo/9767.png",
 "Flamengo":"https://images.fotmob.com/image_resources/logo/teamlogo/9770.png",
 "Vitória":"https://images.fotmob.com/image_resources/logo/teamlogo/7733.png",
 "Santos":"https://images.fotmob.com/image_resources/logo/teamlogo/8514.png",
 "Corinthians":"https://images.fotmob.com/image_resources/logo/teamlogo/9808.png",
 "Grêmio":"https://images.fotmob.com/image_resources/logo/teamlogo/9769.png",
 "Mirassol":"https://images.fotmob.com/image_resources/logo/teamlogo/163782.png",
 "Athletico-PR":"https://images.fotmob.com/image_resources/logo/teamlogo/10273.png",
 "Internacional":"https://images.fotmob.com/image_resources/logo/teamlogo/8702.png",
 "Bragantino":"https://images.fotmob.com/image_resources/logo/teamlogo/109705.png",
 "Atlético-MG":"https://images.fotmob.com/image_resources/logo/teamlogo/10272.png",
 "Vasco":"https://images.fotmob.com/image_resources/logo/teamlogo/10276.png",
 "Fortaleza":"https://images.fotmob.com/image_resources/logo/teamlogo/8287.png",
 "Juventude":"https://images.fotmob.com/image_resources/logo/teamlogo/10274.png",
 "Vila Nova":"https://images.fotmob.com/image_resources/logo/teamlogo/109706.png",
 "Novorizontino":"https://images.fotmob.com/image_resources/logo/teamlogo/581838.png"
});
const VERIFIED_CRESTS_BY_KEY=Object.freeze(Object.fromEntries(Object.entries(VERIFIED_CRESTS).map(([name,url])=>[teamKey(name),url])));
root.VERIFIED_CRESTS=VERIFIED_CRESTS;
root.VERIFIED_CRESTS_BY_KEY=VERIFIED_CRESTS_BY_KEY;
const isScore=m=>Number.isInteger(m?.h)&&Number.isInteger(m?.a);
const isFinal=m=>m?.status==='complete'&&isScore(m)&&!m.conflict;
const esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pmRaw(m){return typeof globalThis.portalMatchRaw==='function'?globalThis.portalMatchRaw(m):m?.kickoff||m?.dateTime||m?.utcDate||m?.date||'';}
function pmDate(value){return typeof globalThis.portalDateLabel==='function'?globalThis.portalDateLabel(value):String(value||'Data a confirmar');}
function pmDateHTML(value){return typeof globalThis.portalDateHTML==='function'?globalThis.portalDateHTML(value):esc(pmDate(value));}
function dateKey(m){
 if(typeof globalThis.portalDateParts==='function')return globalThis.portalDateParts(pmRaw(m))?.key||'';
 const raw=String(m?.kickoff||m?.utcDate||m?.date||'');
 let x=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);if(x)return x[1]+'-'+x[2]+'-'+x[3];
 x=raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(x)return x[3]+'-'+x[2].padStart(2,'0')+'-'+x[1].padStart(2,'0');
 return '';
}
function timeValue(m){if(typeof globalThis.portalDateParts==='function'){const p=globalThis.portalDateParts(pmRaw(m));if(p)return p.sort;}const k=dateKey(m);if(!k)return Number(m?.round||m?.r||0)*86400000;const raw=String(m?.kickoff||m?.utcDate||m?.date||'');const hm=raw.match(/(\d{1,2}):(\d{2})/);return Date.parse(k+'T'+(hm?hm[1].padStart(2,'0')+':'+hm[2]:'12:00')+':00-03:00')||Date.parse(k+'T12:00:00Z');}
function flatSeason(data,year){
 return Object.entries(data?.rounds||{}).flatMap(([r,rd])=>(rd.matches||[]).map(m=>{
  const status=m.status||(isScore(m)?(rd.status==='complete'?'complete':'partial'):'scheduled');
  return {...m,round:Number(r),season:year,status};
 })).filter(m=>m.home&&m.away);
}
function resultFor(team,m){const k=teamKey(team),home=teamKey(m.home)===k,away=teamKey(m.away)===k;if(!home&&!away)return null;const gf=home?m.h:m.a,ga=home?m.a:m.h;if(!Number.isInteger(gf)||!Number.isInteger(ga))return null;return {code:gf>ga?'V':gf===ga?'E':'D',gf,ga,opponent:home?m.away:m.home,home};}
function chooseFixture(matches,year,activeYear,now=new Date()){
 const vasco=matches.filter(m=>teamKey(m.home)==='vasco'||teamKey(m.away)==='vasco');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const live=vasco.filter(m=>['live','paused','suspended','interrupted'].includes(m.status));
 if(live.length)return live.sort((a,b)=>timeValue(a)-timeValue(b))[0];
 const future=vasco.filter(m=>{const end=dateKey(m)||m.dateWindow?.at(-1);return !isFinal(m)&&(!end||end>=today);}).sort((a,b)=>timeValue(a)-timeValue(b));
 if(year>=activeYear&&future.length)return future[0];
 const done=vasco.filter(isFinal).sort((a,b)=>timeValue(a)-timeValue(b));
 return done.at(-1)||future[0]||vasco.at(-1)||null;
}
function formFor(team,matches,cutoff,venue){
 const k=teamKey(team);
 return matches.filter(isFinal).filter(m=>teamKey(m.home)===k||teamKey(m.away)===k).filter(m=>(!venue||(venue==='home'?teamKey(m.home)===k:teamKey(m.away)===k))&&(!cutoff||!dateKey(m)||dateKey(m)<cutoff))
  .sort((a,b)=>timeValue(a)-timeValue(b)).slice(-10).map(m=>({...resultFor(team,m),date:pmRaw(m),round:m.round??m.r,score:teamKey(m.home)===k?m.h+' × '+m.a:m.a+' × '+m.h}));
}
function venueRecord(team,venue,matches,cutoff){
 const k=teamKey(team),rows=matches.filter(isFinal).filter(m=>(!cutoff||!dateKey(m)||dateKey(m)<cutoff)&&(venue==='home'?teamKey(m.home)===k:teamKey(m.away)===k));
 const s={j:rows.length,w:0,d:0,l:0,gf:0,ga:0,points:0};
 for(const m of rows){const r=resultFor(team,m);if(!r)continue;s.gf+=r.gf;s.ga+=r.ga;s.w+=r.code==='V';s.d+=r.code==='E';s.l+=r.code==='D';s.points+=r.code==='V'?3:r.code==='E'?1:0;}
 return s;
}
function headToHead(home,away,all,cutoff){
 const h=teamKey(home),a=teamKey(away);
 const rows=all.filter(m=>isFinal(m)&&((teamKey(m.home)===h&&teamKey(m.away)===a)||(teamKey(m.home)===a&&teamKey(m.away)===h))&&(!cutoff||!dateKey(m)||dateKey(m)<cutoff))
  .sort((x,y)=>timeValue(x)-timeValue(y)).slice(-20).reverse();
 const s={homeWins:{[home]:0,[away]:0},wins:{[home]:0,[away]:0},draws:0,goals:{[home]:0,[away]:0},goalsAtHome:{[home]:0,[away]:0},goalsAway:{[home]:0,[away]:0},totalGoals:0};
 for(const m of rows){const mh=teamKey(m.home)===h?home:away,ma=mh===home?away:home;s.goals[mh]+=m.h;s.goals[ma]+=m.a;s.goalsAtHome[mh]+=m.h;s.goalsAway[ma]+=m.a;s.totalGoals+=m.h+m.a;
  if(m.h===m.a)s.draws++;else{const winner=m.h>m.a?mh:ma;s.wins[winner]++;s.homeWins[winner]+=winner===mh?1:0;}
 }
 return {...s,rows};
}
function poisson(lambda,max=12){const out=[Math.exp(-lambda)];for(let i=1;i<=max;i++)out[i]=out[i-1]*lambda/i;return out;}
function modelProbabilities(home,away,seasonMatches,archiveMatches,year,cutoff){
 const current=seasonMatches.filter(m=>isFinal(m)&&(!cutoff||!dateKey(m)||dateKey(m)<cutoff));
 const previous=archiveMatches.filter(m=>Number(m.season)===year-1&&isFinal(m));
 const weighted=[...current.map(m=>({...m,_w:1})),...previous.map(m=>({...m,_w:.35}))];
 const weightTotal=weighted.reduce((s,m)=>s+m._w,0);
 const nHome=current.filter(m=>teamKey(m.home)===teamKey(home)).length,nAway=current.filter(m=>teamKey(m.away)===teamKey(away)).length;
 if(!weightTotal)return {home:null,draw:null,away:null,lambdaHome:null,lambdaAway:null,sampleHome:nHome,sampleAway:nAway,priorMatches:previous.length,method:'Dados insuficientes para uma estimativa responsável'};
 const leagueHome=weighted.reduce((s,m)=>s+m.h*m._w,0)/weightTotal;
 const leagueAway=weighted.reduce((s,m)=>s+m.a*m._w,0)/weightTotal;
 const avgH=leagueHome||1.35,avgA=leagueAway||1.05,prior=3;
 const venue=(team,side)=>{
  const k=teamKey(team),rows=weighted.filter(m=>side==='home'?teamKey(m.home)===k:teamKey(m.away)===k);
  const gf=rows.reduce((s,m)=>s+(side==='home'?m.h:m.a)*m._w,0),ga=rows.reduce((s,m)=>s+(side==='home'?m.a:m.h)*m._w,0),n=rows.reduce((s,m)=>s+m._w,0);
  return {gf,ga,n};
 };
 const ha=venue(home,'home'),ad=venue(away,'away'),aa=venue(away,'away'),hd=venue(home,'home');
 const homeAttack=(ha.gf+avgH*prior)/(ha.n+prior),awayDefence=(ad.ga+avgH*prior)/(ad.n+prior);
 const awayAttack=(aa.gf+avgA*prior)/(aa.n+prior),homeDefence=(hd.ga+avgA*prior)/(hd.n+prior);
 const lh=Math.max(.15,Math.min(4.5,homeAttack*awayDefence/avgH));
 const la=Math.max(.15,Math.min(4.5,awayAttack*homeDefence/avgA));
 const ph=poisson(lh),pa=poisson(la);let hw=0,dr=0,aw=0;
 for(let i=0;i<ph.length;i++)for(let j=0;j<pa.length;j++){const p=ph[i]*pa[j];if(i>j)hw+=p;else if(i===j)dr+=p;else aw+=p;}
 const total=hw+dr+aw;
 return {home:100*hw/total,draw:100*dr/total,away:100*aw/total,lambdaHome:lh,lambdaAway:la,sampleHome:nHome,sampleAway:nAway,priorMatches:previous.length,method:'Poisson independente com ataque/defesa por mando e suavização para amostras pequenas'};
}
function pct(v){return Number.isFinite(v)?v.toFixed(1).replace('.',',')+'%':'—';}
function formHTML(items,venue,team){
 if(!items.length)return '<span class="pm-muted">Sem jogos suficientes</span>';
 const points=items.reduce((sum,x)=>sum+(x.code==='V'?3:x.code==='E'?1:0),0);
 const possible=items.length*3;
 const period=items.length===10?'Últimos 10 jogos':'Últimos '+items.length+' jogos disponíveis';
 const side=venue==='home'?'como mandante':venue==='away'?'como visitante':'no geral (casa e fora)';
 return '<div class="pm-formline">'+items.map(x=>{
  const score=x.home?team+' '+x.gf+' × '+x.ga+' '+x.opponent:x.opponent+' '+x.ga+' × '+x.gf+' '+team;
  const date=pmDate(x.date);
  const detail=(x.round?'R'+x.round+' · ':'')+date+' · '+score+' · '+(x.home?'Em casa':'Fora');
  return '<button type="button" class="pm-form '+x.code.toLowerCase()+'" data-match-detail="'+esc(detail)+'" data-match-date="'+esc(x.date||'')+'" data-date-tooltip="1" data-date-prefix="'+esc(x.round?'R'+x.round+' · ':'')+'" data-date-suffix="'+esc(' · '+score+' · '+(x.home?'Em casa':'Fora'))+'" data-date-aria="'+esc((x.code==='V'?'Vitória':x.code==='E'?'Empate':'Derrota')+' · ')+'" aria-label="'+esc((x.code==='V'?'Vitória':x.code==='E'?'Empate':'Derrota')+' · '+detail)+'" aria-pressed="false">'+x.code+'</button>';
 }).join('')+'</div><div class="pm-form-detail" role="status" aria-live="polite">Toque ou passe o mouse em uma letra para ver o jogo.</div><div class="pm-form-meta"><b>Aproveitamento: '+pct(possible?100*points/possible:NaN)+'</b><span>'+points+'/'+possible+' pts · '+period+' '+side+'</span></div>';
}
function bindFormDetails(root){
 root.querySelectorAll('.pm-formline').forEach(line=>{
  const detail=line.nextElementSibling;
  const buttons=line.querySelectorAll('button[data-match-detail]');
  function show(button){
   buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
   detail.textContent=button.dataset.matchDetail;
  }
  buttons.forEach(button=>{
   button.addEventListener('click',()=>show(button));
   button.addEventListener('focus',()=>show(button));
   button.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')show(button);});
  });
 });
}
function statsText(s){return s.j+' J · '+s.w+' V · '+s.d+' E · '+s.l+' D · '+s.gf+' GP · '+s.ga+' GC · '+s.points+' pts · Aproveitamento: '+(s.j?(100*s.points/(3*s.j)).toFixed(2).replace('.',',')+'%':'—');}
function teamPanel(team,body){
 const k=teamKey(team), colors={vasco:'#f5f5f5',vitoria:'#8b101b',flamengo:'#a51220',fluminense:'#741e38',palmeiras:'#12643c',coritiba:'#17623c',gremio:'#187bb2',cruzeiro:'#1647a6',bahia:'#1753a2',internacional:'#a71926',remo:'#172c60',chapecoense:'#23733e',mirassol:'#e5c32c',santos:'#ededed',corinthians:'#ededed',botafogo:'#333333',atleticomg:'#333333',athleticopr:'#a71926',saopaulo:'#b21d28',bragantino:'#ededed',fortaleza:'#17469a',ceara:'#333333',sport:'#a71926',goias:'#17623c',juventude:'#17623c',novorizontino:'#e5c32c',vilanova:'#b21d28'};
 const bg=colors[k]||'#42464d',fg=['vasco','santos','corinthians','bragantino','mirassol','novorizontino'].includes(k)?'#111':'#fff';
 const cross=k==='vasco'?'<svg aria-hidden="true" viewBox="0 0 40 40" width="24" height="24" style="flex:none"><path fill="#c8102e" d="M8 2h24l-8 14 14-8v24l-14-8 8 14H8l8-14-14 8V8l14 8z"/></svg>':'';
 const crestSrc=(typeof crestImages!=='undefined'&&Object.entries(crestImages).find(([name,img])=>teamKey(name)===k&&img?.src)?.[1]?.src)||VERIFIED_CRESTS_BY_KEY[k]; const opponentCrest=k!=='vasco'&&crestSrc?'<img alt="" width="24" height="24" style="object-fit:contain;flex:none" src="'+esc(crestSrc)+'">':'';
 return '<section style="--team-header-bg:'+bg+';--team-header-fg:'+fg+';min-width:0;overflow:hidden;border:1px solid #41454b;border-radius:10px;margin:8px 0;background:repeating-linear-gradient(135deg,#191b1f 0px,#191b1f 12px,#1d2024 13px,#1d2024 24px);color:#f5f5f5"><header style="display:flex;align-items:center;gap:8px;padding:9px 12px;background:'+bg+';color:'+fg+';font-weight:750">'+cross+opponentCrest+esc(team)+'</header><div style="padding:10px 12px;overflow-wrap:anywhere">'+body+'</div></section>';
}
function coachHTML(label,coach,reason){
 if(!coach?.name)return '<div class="pm-person"><b>'+esc(label)+'</b><span class="pm-muted">'+esc(reason||'Técnico não confirmado pela fonte')+'</span></div>';
 const recent=coach.daysInCharge!=null&&Number(coach.daysInCharge)<=90;
 const start=coach.startDate?'Desde '+new Date(coach.startDate+'T12:00:00-03:00').toLocaleDateString('pt-BR'):'Início não informado';
 const source=coach.sourceUrl?'<a href="'+esc(coach.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(coach.sourceLabel||'Fonte')+'</a>':'';
 return '<div class="pm-person"><b>'+esc(label)+': '+esc(coach.name)+'</b><span>'+(recent?'<i class="pm-tag recent">Troca recente</i>':'<i class="pm-tag">Comando atual</i>')+'</span><small>'+esc(start)+(source?' · '+source:'')+'</small></div>';
}
function playerPositionHTML(item){return '<small class="pm-player-position" style="display:block;color:#b8c4d2;font-weight:650;margin:0 0 3px">'+esc(item?.position||'Posição não confirmada')+'</small>';}
function positionOrder(item){
 const p=norm(item?.position||'');
 if(!p)return 99;
 if(p.startsWith('goleiro'))return 0;
 if(p.startsWith('lateraldireito'))return 10;
 if(p.startsWith('zagueiro'))return 20;
 if(p.startsWith('lateralesquerdo'))return 30;
 if(p.startsWith('ala'))return 35;
 if(p.startsWith('volante')||p.startsWith('mediodefensivo'))return 40;
 if(p.startsWith('meia')||p.startsWith('meiocampista')||p.startsWith('armador')||p.startsWith('meioofensivo'))return 50;
 if(p.startsWith('pontadireita'))return 60;
 if(p.startsWith('pontaesquerda'))return 61;
 if(p.startsWith('segundoatacante'))return 70;
 if(p.startsWith('centroavante')||p.startsWith('atacante')||p.startsWith('referencia'))return 80;
 if(p.startsWith('defensor'))return 25;
 return 90;
}
function sortByPosition(rows){
 return rows.map((item,index)=>({item,index,rank:positionOrder(item)}))
  .sort((a,b)=>a.rank-b.rank||a.index-b.index)
  .map(x=>x.item);
}
function injuriesHTML(context,home,away,year,activeYear){
 if(year!==activeYear&&!context)return '<p class="pm-muted">Registros históricos confiáveis de suspensões e lesões não estão disponíveis para esta temporada. Não exibimos nomes sem comprovação contemporânea.</p>';
 if(!context?.injuries?.available)return '<p class="pm-muted">'+esc(context?.reason||context?.injuries?.error||'A fonte ainda não confirmou os desfalques deste confronto. Isso não significa que os elencos estejam completos.')+'</p>';
 const items=context.injuries.items||[];
 if(!items.length)return '<p class="pm-muted">A última consulta não listou ausências para esta partida. A fonte pode não cobrir todos os casos.</p>';
 const groups=[home,away].map(team=>{
  const rows=sortByPosition(items.filter(x=>teamKey(x.team)===teamKey(team)));
  return teamPanel(team,(rows.map(x=>{
   const tag=x.confidence==='disputed'?'<i class="pm-tag recent">Divergência entre fontes</i>':x.confidence==='confirmed'?'<i class="pm-tag">Coincidem nas fontes</i>':'<i class="pm-tag">Reportado</i>';
   return '<div class="pm-person pm-person-compact" style="padding:6px 0"><div style="line-height:1.45;overflow-wrap:anywhere"><b style="display:inline;font-weight:650">'+playerNameHTML(x.player||'Jogador não identificado',x)+'</b> <small style="display:inline;margin:0;color:#b8c4d2">('+esc([x.position||'Posição não confirmada',x.type||'Ausência',x.reason||'Motivo não detalhado'].join(' · '))+')</small></div><div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px 7px;margin-top:3px">'+tag+(x.sourceLabel?'<small style="display:inline;margin:0">'+esc(x.sourceLabel)+'</small>':'')+'</div></div>';
  }).join('')||'<small class="pm-muted">Nenhuma ausência listada nas fontes consultadas</small>'));
 }).join('');
 return '<div class="pm-absences">'+groups+'</div>'+(context.injuries.note?'<p class="pm-muted pm-note">'+esc(context.injuries.note)+'</p>':'');
}
function lineupDetail(item){
 const players=Array.isArray(item.players)?item.players:[];
 const positions=Array.isArray(item.positions)?item.positions:[];
 const formation=item.formation?'<p><b>Formação: '+esc(item.formation)+'</b></p>':'<p class="pm-muted">Formação ainda não confirmada.</p>';
 const links=[...(item.formationSources||[]),...(item.positionSources||[])].filter((x,i,a)=>x.url&&a.findIndex(y=>y.url===x.url)===i).map(x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.label)+'</a>').join(' · ');
 return formation+(players.length?players.map((name,i)=>'<div class="pm-person"><small>'+esc(positions[i]||'Posição não confirmada')+'</small>'+playerNameHTML(name)+'</div>').join(''):'<p>'+esc(item.players||'')+'</p>')+(item.formationNote?'<p class="pm-muted">'+decoratePlayerMentions(item.formationNote)+'</p>':'')+(links?'<small>'+links+'</small>':'');
}
function lineupCoachFooter(context,team,home){
 const coach=context?.coaches?.[teamKey(team)===teamKey(home)?'home':'away'];
 return '<div class="pm-lineup-coach" style="margin-top:14px"><div style="display:flex;align-items:center;padding:9px 12px;margin:0 -12px 8px;background:var(--team-header-bg,#42464d);color:var(--team-header-fg,#fff);font-weight:750;font-size:13px">Comissão técnica</div>'+coachHTML('Treinador',coach,context?.reason||context?.coaches?.error)+'</div>';
}
function lineupsHTML(context,home,away,year,activeYear){
 if(year!==activeYear&&!context)return '<p class="pm-muted">Escalações históricas não disponíveis nesta base.</p>';
 const lineups=context?.lineups;

 const cards=[home,away].map(team=>{
  const item=(lineups?.items||[]).find(x=>teamKey(x.team)===teamKey(team));
  if(!lineups?.available||!item)return teamPanel(team,'<span class="pm-muted">Sem provável escalação publicada.</span>'+lineupCoachFooter(context,team,home));
  const players=Array.isArray(item.players)?item.players.join(' · '):String(item.players||'');
  return teamPanel(team,'<span class="pm-tag next">PROVÁVEL · NÃO OFICIAL</span>'+lineupDetail(item)+lineupCoachFooter(context,team,home));
 }).join('');
 const source=lineups?.sourceUrl?'<a href="'+esc(lineups.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(lineups.sourceLabel||'Fonte da provável escalação')+'</a>':'';
 return '<div class="pm-lineups">'+cards+'</div><p class="pm-muted">'+esc(lineups?.note||'A escalação provável pode mudar até a divulgação oficial.')+(source?' · '+source:'')+'</p>';
}
function disciplineHTML(context,home,away){
 const d=context?.pendurados;
 return [home,away].map(team=>{const rows=sortByPosition((Array.isArray(d?.items)?d.items:[]).filter(x=>teamKey(x.team)===teamKey(team)));return teamPanel(team,rows.length?rows.map(x=>{const tag=x.confidence==='disputed'?'<i class="pm-tag recent">Divergência entre fontes</i>':x.confidence==='confirmed'?'<i class="pm-tag">Conferido</i>':'<i class="pm-tag">Preliminar</i>';return '<div class="pm-person pm-person-compact" style="padding:6px 0"><div style="line-height:1.45;overflow-wrap:anywhere"><span style="display:inline;color:#facc15;margin-right:5px" aria-label="Dois cartões amarelos">▮ ▮</span><b style="display:inline;font-weight:650">'+playerNameHTML(x.player||x.name,x)+'</b> <small style="display:inline;margin:0;color:#b8c4d2">('+esc(x.position||'Posição não confirmada')+')</small></div><small style="margin-top:2px">'+tag+' '+esc(x.sourceLabel||'Fonte registrada no acervo')+'</small></div>';}).join(''):'<p class="pm-muted">'+esc(d?.available&&d?.complete?'Nenhum pendurado registrado':'Pendurados ainda não confirmados nas fontes.')+'</p>');}).join('')+(d?.note?'<p class="pm-muted">'+esc(d.note)+'</p>':'');
}
function officialHTML(context,home,away){
 const d=context?.officialLineups||context?.lineupsOfficial;
 return [home,away].map(team=>{const x=(Array.isArray(d?.items)?d.items:[]).find(x=>teamKey(x.team)===teamKey(team));return teamPanel(team,x&&d.available?'<span class="pm-tag next">OFICIAL</span>'+lineupDetail(x)+lineupCoachFooter(context,team,home):'<p class="pm-muted">Escalação oficial ainda não confirmada.</p>');}).join('')+(d?.sourceUrl?'<a href="'+esc(d.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(d.sourceLabel||'Fonte oficial')+'</a>':'');
}
function contextSourcesHTML(context){
 const rows=(context?.sources||[]).filter(x=>x?.url&&x?.label);
 if(!rows.length)return '';
 return ' Fontes do pré-jogo: '+rows.map(x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.label)+'</a>').join(' · ')+'.';
}

function calendarClamp(value,min,max){return Math.max(min,Math.min(max,value));}
function calendarTrustedFinal(match){return isFinal(match)&&!match.unconfirmed&&!(Array.isArray(match.conflictingSources)&&match.conflictingSources.length>0);}
function latestValidatedCalendarTable(data){
 const rows=Object.entries(data?.rounds||{}).filter(([,round])=>round?.status==='complete'&&Array.isArray(round.table)&&round.table.length);
 rows.sort((a,b)=>Number(b[0])-Number(a[0]));
 return rows.length?{round:Number(rows[0][0]),table:rows[0][1].table}:{round:null,table:[]};
}
function calendarFormFor(team,matches,cutoff){
 const key=teamKey(team);
 return matches.filter(m=>calendarTrustedFinal(m)&&(teamKey(m.home)===key||teamKey(m.away)===key)&&(!cutoff||!dateKey(m)||dateKey(m)<cutoff))
  .sort((a,b)=>timeValue(a)-timeValue(b)).slice(-5).map(m=>resultFor(team,m)).filter(Boolean);
}
function calendarVenueRecord(team,venue,matches,cutoff){
 const key=teamKey(team),rows=matches.filter(m=>calendarTrustedFinal(m)&&(venue==='home'?teamKey(m.home)===key:teamKey(m.away)===key)&&(!cutoff||!dateKey(m)||dateKey(m)<cutoff));
 const record={j:0,w:0,d:0,l:0,points:0};
 for(const match of rows){const result=resultFor(team,match);if(!result)continue;record.j++;record.w+=result.code==='V'?1:0;record.d+=result.code==='E'?1:0;record.l+=result.code==='D'?1:0;record.points+=result.code==='V'?3:result.code==='E'?1:0;}
 return record;
}
function calendarPPG(record){return record?.j?record.points/record.j:null;}
function calendarBand(score){return score>=62?'hard':score>=42?'medium':'easy';}
// Pre-season reference: 2026 league results, FotMob's final Série A xG differential,
// and CBF RNC 2027. Local snapshot; no live calls to FotMob. Missing values are null.
const CALENDAR_BASE_2027={
 athleticopr:{"division":"A","position":6,"games":38,"points":58,"homePpg":1.895,"awayPpg":1.158,"rnc":12468,"xgd":5.4},
 atleticomg:{"division":"A","position":10,"games":38,"points":52,"homePpg":1.895,"awayPpg":0.842,"rnc":13690,"xgd":0.9},
 bahia:{"division":"A","position":5,"games":38,"points":60,"homePpg":1.737,"awayPpg":1.421,"rnc":12516,"xgd":0.3},
 bragantino:{"division":"A","position":8,"games":38,"points":53,"homePpg":1.895,"awayPpg":0.895,"rnc":10248,"xgd":7.9},
 corinthians:{"division":"A","position":12,"games":38,"points":47,"homePpg":1.474,"awayPpg":1,"rnc":14206,"xgd":1},
 coritiba:{"division":"A","position":13,"games":38,"points":47,"homePpg":1.263,"awayPpg":1.211,"rnc":7611,"xgd":-22.7},
 cruzeiro:{"division":"A","position":3,"games":38,"points":72,"homePpg":2.105,"awayPpg":1.684,"rnc":12795,"xgd":11.8},
 flamengo:{"division":"A","position":1,"games":38,"points":82,"homePpg":2.421,"awayPpg":1.895,"rnc":15832,"xgd":33.3},
 fluminense:{"division":"A","position":4,"games":38,"points":63,"homePpg":2.211,"awayPpg":1.105,"rnc":12894,"xgd":11.1},
 fortaleza:{"division":"B","position":4,"games":38,"points":65,"homePpg":null,"awayPpg":null,"rnc":9424,"xgd":null},
 gremio:{"division":"A","position":16,"games":38,"points":44,"homePpg":1.737,"awayPpg":0.579,"rnc":11765,"xgd":-19},
 juventude:{"division":"B","position":2,"games":38,"points":71,"homePpg":null,"awayPpg":null,"rnc":8798,"xgd":null},
 mirassol:{"division":"A","position":15,"games":38,"points":44,"homePpg":1.632,"awayPpg":0.684,"rnc":7854,"xgd":-5.7},
 novorizontino:{"division":"B","position":1,"games":38,"points":73,"homePpg":null,"awayPpg":null,"rnc":5609,"xgd":null},
 palmeiras:{"division":"A","position":2,"games":38,"points":75,"homePpg":2.316,"awayPpg":1.632,"rnc":15480,"xgd":17.3},
 santos:{"division":"A","position":7,"games":38,"points":56,"homePpg":1.474,"awayPpg":1.474,"rnc":10272,"xgd":4},
 saopaulo:{"division":"A","position":11,"games":38,"points":49,"homePpg":1.947,"awayPpg":0.632,"rnc":12442,"xgd":5.5},
 vasco:{"division":"A","position":9,"games":38,"points":53,"homePpg":1.737,"awayPpg":1.053,"rnc":12950,"xgd":17.3},
 vilanova:{"division":"B","position":3,"games":38,"points":66,"homePpg":null,"awayPpg":null,"rnc":5128,"xgd":null},
 vitoria:{"division":"A","position":14,"games":38,"points":44,"homePpg":1.842,"awayPpg":0.474,"rnc":9390,"xgd":-14.6}
};
const CALENDAR_MODEL_SOURCES=[
 ['CBF · Série A 2026','https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a/2026'],
 ['CBF · Série B 2026','https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-b/2026/2009'],
 ['CBF · Ranking 2027','https://www.cbf.com.br/futebol-brasileiro/noticias/noticias/a/cbf-divulga-o-ranking-nacional-de-clubes-e-federacoes-de-2027-confira-a-posicao-do-seu-clube'],
 ['FotMob · saldo de gols esperados 2026','https://www.fotmob.com/pt-BR/leagues/268/stats/season/1000000388/teams/_xg_diff_team/serie']
];
function calendarRatingForm(form){return form.length?form.reduce((n,m)=>n+(m.code==='V'?3:m.code==='E'?1:0),0)/form.length:null;}
// Secondary form uses only sourced, official first-team results from the fixture year.
let calendarOther2027=[], calendarOtherLoadedAt=0, calendarOtherRequest=null;
const OTHER_CALENDAR_COMPS=new Set(['estadual','copa-do-brasil','libertadores','sul-americana','supercopa','copa-regional','mundial-de-clubes','recopa']);
async function loadCalendarOtherResults(year){
 if(+year!==2027||Date.now()-calendarOtherLoadedAt<300000)return;
 if(calendarOtherRequest)return calendarOtherRequest;
 calendarOtherLoadedAt=Date.now();
 calendarOtherRequest=(async()=>{
  try{
   const r=await fetch('./temporadas/resultados-outras-competicoes-2027.json',{cache:'no-store',signal:AbortSignal.timeout(2200)});
   if(!r.ok)return;
   const d=await r.json();if(+d.season===2027&&Array.isArray(d.matches))calendarOther2027=d.matches;
  }catch(_e){/* Keep the last valid snapshot or the league-only model offline. */}
 })().finally(()=>{calendarOtherRequest=null;});
 return calendarOtherRequest;
}
function calendarOtherForm(team,rows,cutoff){
 const seen=new Map(),bad=new Set(),k=teamKey(team);
 for(const m of rows){
  if(!m||m.status!=='complete'||m.conflict||m.unconfirmed||+m.season!==2027||!OTHER_CALENDAR_COMPS.has(m.competition)||!/^https:\/\//i.test(m.sourceUrl||''))continue;
  if(!/^2027-\d{2}-\d{2}$/.test(m.date||'')||dateKey(m)!==m.date||!isScore(m)||m.h<0||m.a<0)continue;
  const day=Date.parse(m.date+'T00:00:00Z');
  if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==m.date||cutoff&&m.date>=cutoff)continue;
  const h=teamKey(m.home),a=teamKey(m.away);
  if(!h||!a||h===a||(h!==k&&a!==k))continue;
  const id=[m.date,m.competition,h,a].join('|'),old=seen.get(id);
  if(old&&(old.h!==m.h||old.a!==m.a))bad.add(id);
  seen.set(id,m);
 }
 return [...seen].filter(([id])=>!bad.has(id)).map(([,m])=>m).sort((a,b)=>a.date.localeCompare(b.date))
   .slice(-5).map(m=>resultFor(team,m)).filter(Boolean);
}
function calendarPrior2027(match,data,matches){
 const home=teamKey(match.home)==='vasco',opponent=home?match.away:match.home;
 const op=CALENDAR_BASE_2027[teamKey(opponent)],vas=CALENDAR_BASE_2027.vasco;
 if(!op)return null;
 const cutoff=dateKey(match)||match.dateWindow?.[0];
 // Only accept 2027 results before the fixture, also when the official date is still pending.
 const trusted=matches.filter(m=>calendarTrustedFinal(m)&&!m.conflict&&(!m.season||+m.season===2027)
  &&(!cutoff|| (dateKey(m)?dateKey(m)<cutoff:+(m.round||m.r)<+(match.round||match.r))));
 const profile=(team,prior,venue)=>{
  const sameTeam=m=>teamKey(m.home)===teamKey(team)||teamKey(m.away)===teamKey(team);
  const current=trusted.filter(sameTeam).map(m=>resultFor(team,m)).filter(Boolean), count=current.length;
  const priorPpg=prior.points/prior.games*(prior.division==='B'?.72:1);
  const ppg=(priorPpg*8+(calendarRatingForm(current)||0)*count)/(8+count);
  const v=calendarVenueRecord(team,venue,trusted,null),h=prior[venue+'Ppg'];
  const venuePpg=Number.isFinite(h)?(h*6+v.points)/(6+v.j):v.j>=3?v.points/v.j:null;
  const form=calendarFormFor(team,trusted,null);
  return {priorPpg,ppg,count,v,venuePpg,form};
 };
 const vp=profile('Vasco',vas,home?'home':'away'),opP=profile(opponent,op,home?'away':'home');
 const count=Math.min(vp.count,opP.count),recent=Math.min(vp.form.length,opP.form.length);
 const secondary=Array.isArray(data?.officialForm?.matches)?data.officialForm.matches:calendarOther2027;
 const ownOther=calendarOtherForm('Vasco',secondary,cutoff),oppOther=calendarOtherForm(opponent,secondary,cutoff);
 const recentOther=Math.min(ownOther.length,oppOther.length);
 const why=[home?'Vasco como mandante':'Vasco como visitante'];
 let score=50+(home?-12:12)+27*(opP.ppg-vp.ppg);
 // Extra weight for genuine title-tier pace; same continuous rule for all clubs.
 score+=calendarClamp((opP.ppg-1.82)*60,0,10);
 why.push('CBF 2026: adversário '+op.position+'º na Série '+op.division+(op.division==='B'?' (ajuste de divisão)':'')+'; Vasco '+vas.position+'º na Série A');
 if(vp.venuePpg!==null&&opP.venuePpg!==null){
  score+=6*(opP.venuePpg-vp.venuePpg);
  why.push('Mando: Vasco '+vp.venuePpg.toFixed(2)+' pts/j, adversário '+opP.venuePpg.toFixed(2)+' pts/j');
 }
 if(Number.isFinite(op.xgd)&&Number.isFinite(vas.xgd)){
  score+=calendarClamp(12*(op.xgd/op.games-vas.xgd/vas.games),-11,11)*(10/(10+count));
  why.push('FotMob 2026: saldo de xG do adversário '+op.xgd.toLocaleString('pt-BR')+', Vasco '+vas.xgd.toLocaleString('pt-BR'));
 }else why.push('Sem saldo de xG comparável na Série A de 2026');
 if(op.rnc>0&&vas.rnc>0){
  score+=calendarClamp(6*Math.log2(op.rnc/vas.rnc),-6,6);
  why.push('Ranking CBF 2027: '+op.rnc.toLocaleString('pt-BR')+' pontos contra '+vas.rnc.toLocaleString('pt-BR'));
 }
 // League also drives PPG and venue. Within short form, weigh it 75/25 when both samples exist.
 if(recent>0){
  score+=(calendarRatingForm(opP.form.slice(-recent))-calendarRatingForm(vp.form.slice(-recent)))*recent*(recentOther>0?.75:1);
  why.push('Forma no Brasileirão 2027: '+recent+' jogo(s) por time'+(recentOther>0?' (75% da forma recente)':''));
 }
 if(recentOther>0){
  score+=(calendarRatingForm(oppOther.slice(-recentOther))-calendarRatingForm(ownOther.slice(-recentOther)))*recentOther*.25;
  why.push('Outras competições oficiais de 2027: '+recentOther+' jogo(s) por time (peso menor)');
 }else why.push('Sem amostra comparável de outras competições oficiais de 2027');
 score=calendarClamp(score,0,100);
 const band=calendarBand(score);
 return {opponent,vascoHome:home,score,band,level:band==='hard'?'Difícil':band==='medium'?'Mais ou menos':'Tranquilo',
  vascoPosition:vas.position,opponentPosition:op.position,tableRound:latestValidatedCalendarTable(data).round,
  vascoForm:vp.form,opponentForm:opP.form,vascoVenue:vp.v,opponentVenue:opP.v,reasons:why,
  model2027:true,currentSample:count,otherSample:recentOther,sampleLimited:count<5||vp.venuePpg===null||opP.venuePpg===null||!Number.isFinite(op.xgd)};
}
function calendarDifficultyForMatch(match,data,matches){
 const prior=Number(data?.season??match.season)===2027?calendarPrior2027(match,data,matches):null;
 if(prior)return prior;
 const vascoHome=teamKey(match.home)==='vasco',opponent=vascoHome?match.away:match.home,cutoff=dateKey(match);
 const standings=latestValidatedCalendarTable(data);
 const vascoRow=standings.table.find(row=>teamKey(row.team)=== 'vasco');
 const opponentRow=standings.table.find(row=>teamKey(row.team)===teamKey(opponent));
 const vascoPosition=Number(vascoRow?.position)||null,opponentPosition=Number(opponentRow?.position)||null;
 const vascoForm=calendarFormFor('Vasco',matches,cutoff),opponentForm=calendarFormFor(opponent,matches,cutoff);
 const pointsPerGame=items=>items.length?items.reduce((sum,item)=>sum+(item.code==='V'?3:item.code==='E'?1:0),0)/items.length:null;
 const vascoFormPPG=pointsPerGame(vascoForm),opponentFormPPG=pointsPerGame(opponentForm);
 const vascoVenue=calendarVenueRecord('Vasco',vascoHome?'home':'away',matches,cutoff);
 const opponentVenue=calendarVenueRecord(opponent,vascoHome?'away':'home',matches,cutoff);
 const vascoVenuePPG=calendarPPG(vascoVenue),opponentVenuePPG=calendarPPG(opponentVenue);
 let score=50;const reasons=[];
 const hasPosition=!!(vascoPosition&&opponentPosition),hasForm=vascoFormPPG!==null&&opponentFormPPG!==null,hasVenue=vascoVenuePPG!==null&&opponentVenuePPG!==null;
 if(hasPosition||hasForm||hasVenue)score+=vascoHome?-10:10;
 reasons.push(vascoHome?'Vasco como mandante':'Vasco como visitante');
 if(vascoPosition&&opponentPosition){
  score+=calendarClamp((vascoPosition-opponentPosition)*1.5,-15,15);
  reasons.push('Tabela validada R'+standings.round+': Vasco '+vascoPosition+'º, '+opponent+' '+opponentPosition+'º');
 }
 if(vascoFormPPG!==null&&opponentFormPPG!==null){
  score+=calendarClamp((opponentFormPPG-vascoFormPPG)*7,-18,18);
  reasons.push('Últimos '+Math.min(vascoForm.length,opponentForm.length)+' jogos: Vasco '+vascoFormPPG.toFixed(2)+' pts/j, adversário '+opponentFormPPG.toFixed(2)+' pts/j');
 }
 if(vascoVenuePPG!==null&&opponentVenuePPG!==null){
  score+=calendarClamp((opponentVenuePPG-vascoVenuePPG)*4,-10,10);
  reasons.push('Rendimento no mando: Vasco '+vascoVenuePPG.toFixed(2)+' pts/j, adversário '+opponentVenuePPG.toFixed(2)+' pts/j');
 }
 score=calendarClamp(score,0,100);
 const band=calendarBand(score);
 return {opponent,vascoHome,score,band,level:band==='hard'?'Difícil':band==='medium'?'Mais ou menos':'Tranquilo',vascoPosition,opponentPosition,tableRound:standings.round,vascoForm,opponentForm,vascoVenue,opponentVenue,reasons,sampleLimited:!(vascoPosition&&opponentPosition)||vascoForm.length<3||opponentForm.length<3||!vascoVenue.j||!opponentVenue.j};
}
function upcomingVascoFixtures(matches,now=new Date()){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 return matches.filter(match=>{
  const hasVasco=teamKey(match.home)==='vasco'||teamKey(match.away)==='vasco';
  const live=['live','in_progress','paused','suspended','interrupted'].includes(match.status);
  const key=dateKey(match)||match.dateWindow?.at(-1);
  return hasVasco&&!isFinal(match)&&!isScore(match)&&!live&&(!key||key>=today);
 }).sort((a,b)=>timeValue(a)-timeValue(b)).slice(0,5);
}
function calendarTeamCode(name){
 const codes={athleticopr:'CAP',saopaulo:'SAO',bahia:'BAH',atleticomg:'CAM',bragantino:'RBB',fluminense:'FLU',cruzeiro:'CRU',internacional:'INT',flamengo:'FLA',chapecoense:'CHA',gremio:'GRE',mirassol:'MIR',palmeiras:'PAL',coritiba:'CFC',remo:'REM',corinthians:'COR',novorizontino:'NOV',vilanova:'VNO',juventude:'JUV',fortaleza:'FOR',santos:'SAN',botafogo:'BOT',vasco:'VAS',vitoria:'VIT'};
 return codes[teamKey(name)]||String(name||'').slice(0,3).toUpperCase();
}
function calendarVenueSvg(isHome){
 return isHome
 ?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 3.5l9 7M5.5 9.5V20h13V9.5M9.5 20v-6h5v6"/></svg>'
 :'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-7.2 18-3.2-7.6L3 10.2 21 3Z"/><path d="m10.6 13.4 4.2-4.2"/></svg>';
}
function calendarShortDate(match){
 const exact=match?.kickoff||match?.dateTime||match?.utcDate||match?.date;
 if(!exact&&Array.isArray(match?.dateWindow)&&match.dateWindow.length){const dates=match.dateWindow.map(s=>s.slice(8,10)+'/'+s.slice(5,7));return {date:dates.join(' ou '),weekday:'Data-base CBF',shortDay:'',time:'Horário a definir'};}
 const raw=String(pmRaw(match)||'').trim();
 let p=typeof globalThis.portalDateParts==='function'?globalThis.portalDateParts(raw):null;
 if(!p&&typeof globalThis.portalDateParts!=='function'){
  const key=dateKey(match),hm=raw.match(/(?:T|\s)(\d{1,2}):(\d{2})/);
  if(key){
   let localKey=key,time=hm&&+hm[1]<24&&+hm[2]<60?hm[1].padStart(2,'0')+':'+hm[2]:'';
   if(/T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)&&Number.isFinite(Date.parse(raw))){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(raw)).map(x=>[x.type,x.value]));
    localKey=parts.year+'-'+parts.month+'-'+parts.day;time=parts.hour+':'+parts.minute;
   }
   const day=Date.parse(localKey+'T00:00:00Z');
   if(Number.isFinite(day)&&new Date(day).toISOString().slice(0,10)===localKey)p={key:localKey,day,time};
  }
 }
 if(!p)return {date:'R'+(match.round||match.r||'—'),weekday:'Data a definir',shortDay:'',time:'Horário a definir'};
 const weekday=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'long'}).format(new Date(p.day));
 const shortDay=['dom.','seg.','ter.','qua.','qui.','sex.','sáb.'][new Date(p.day).getUTCDay()];
 return {date:p.key.slice(8,10)+'/'+p.key.slice(5,7),weekday,shortDay,time:p.time?p.time.replace(':','h'):'Horário a definir'};
}
function calendarDateHTML(match,single){
 const d=calendarShortDate(match);
 return '<small class="pm-calendar-difficulty__date" title="'+esc(d.date+' · '+d.weekday+' · '+d.time)+'"><span>'+esc(d.date+(d.shortDay?' · '+(single?d.weekday:d.shortDay):''))+'</span><span>'+esc(d.time)+'</span></small>';
}
function calendarDifficultyHTML(data,year,matches=null,now=new Date()){
 const seasonMatches=matches||flatSeason(data,year),upcoming=upcomingVascoFixtures(seasonMatches,now);
 const hasVascoSchedule=seasonMatches.some(match=>teamKey(match.home)==='vasco'||teamKey(match.away)==='vasco');
 if(!upcoming.length){
  const message=hasVascoSchedule?'Não há jogos futuros do Vasco nesta temporada.':'Calendário de jogos ainda não publicado para '+year+'.';
  const status=hasVascoSchedule?'Temporada sem partidas pendentes':'Aguardando calendário';
  return '<section class="pm-calendar-difficulty" aria-label="Dificuldade do calendário"><div class="pm-calendar-difficulty__head"><div><b>Dificuldade do calendário</b><span>'+esc(status)+'</span></div><span class="pm-calendar-difficulty__pending">—</span></div><p class="pm-calendar-difficulty__empty">'+esc(message)+'</p></section>';
 }
 const rated=upcoming.map(match=>({match,...calendarDifficultyForMatch(match,data,seasonMatches)}));
 const average=rated.reduce((sum,item)=>sum+item.score,0)/rated.length,band=calendarBand(average);
 const label=band==='hard'?'Difícil':band==='medium'?'Mais ou menos':'Tranquilo';
 const maxRound=Math.max(Number(data?.seasonRecords?.[year]?.total)||0,...Object.keys(data?.rounds||{}).map(Number),0);
 const lastGame=rated.length===1&&maxRound>=30&&Number(rated[0].match.round||rated[0].match.r)===maxRound;
 const period=lastGame?'Último jogo da temporada':rated.length===1?'Próximo jogo':'Próximos '+rated.length;
 const tiles=rated.map(item=>{
  const match=item.match,home=item.vascoHome,round=match.round||match.r||'—';
  const title='R'+round+' · '+item.opponent+' · '+(home?'Vasco em casa':'Vasco fora')+' · '+pmDate(pmRaw(match))+' · '+item.level+' ('+Math.round(item.score)+'/100) · '+item.reasons.join('; ');
  return '<div class="pm-calendar-difficulty__fixture"><div class="pm-calendar-difficulty__tile is-'+item.band+'" title="'+esc(title)+'" aria-label="'+esc(title)+'"><span class="pm-calendar-difficulty__crest">'+esc(calendarTeamCode(item.opponent))+'</span><span class="pm-calendar-difficulty__venue" aria-label="'+(home?'Jogo em casa':'Jogo fora')+'">'+calendarVenueSvg(home)+'</span></div>'+calendarDateHTML(match,rated.length===1)+'</div>';
 }).join('');
 const tableRound=latestValidatedCalendarTable(data).round;
 const limited=rated.some(item=>item.sampleLimited);
 const mixed=rated.every(item=>item.model2027);
 const breakdown=mixed?'<details class="pm-calendar-difficulty__model"><summary>Como calculamos</summary><p>Índice do painel, não é previsão de resultado. Cruza pontos e mando, saldo de gols esperados (xG) e Ranking CBF. Na forma recente de 2027, Brasileirão vale 75% e outras competições oficiais 25% quando há dados comparáveis. Estaduais, Copa do Brasil e torneios continentais entram só com placar final verificado; amistosos não entram. Sem dados disponíveis, a base anterior é preservada. A Série B tem ajuste de divisão; sem indicador comparável, o modelo omite esse fator.</p><p>'+CALENDAR_MODEL_SOURCES.map(([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join(' · ')+'</p><ul>'+rated.map(i=>'<li><b>'+esc(i.opponent)+' · '+esc(i.level)+' ('+Math.round(i.score)+'/100)</b> — '+esc(i.reasons.join('; '))+'</li>').join('')+'</ul></details>':'';
 const note=(tableRound?'Classificação validada até R'+tableRound+'. ':'Sem classificação validada disponível. ')+(limited?'Amostra ainda limitada; avaliação indicativa. ':'Forma pelos últimos cinco jogos, posição e desempenho no mando. ')+'Verde: tranquilo · amarelo: mais ou menos · vermelho: difícil.';
 return '<section class="pm-calendar-difficulty" aria-label="Dificuldade dos próximos jogos do Vasco"><div class="pm-calendar-difficulty__head"><div><b>Dificuldade do calendário</b><span>'+esc(period)+' <strong class="is-'+band+'">'+esc(label)+'</strong></span></div><span class="pm-calendar-difficulty__chevron" aria-hidden="true">›</span></div><div class="pm-calendar-difficulty__items '+(rated.length===1?'is-single':'')+'">'+tiles+'</div><p class="pm-calendar-difficulty__note" title="'+esc(note)+'">'+esc((mixed?(rated.some(i=>i.currentSample>0||i.otherSample>0)?'2026 + resultados oficiais de 2027':'Base: CBF e FotMob (2026)'):(tableRound?'Base R'+tableRound:'Sem tabela validada')+(limited?' · amostra limitada':''))+' · Verde: tranquilo · amarelo: médio · vermelho: difícil')+'</p>'+breakdown+'</section>';
}

function analysisCutoffs(fixture,seasonMatches){
 const pre=dateKey(fixture);
 const latest=seasonMatches.filter(m=>isFinal(m)&&(teamKey(m.home)==='vasco'||teamKey(m.away)==='vasco')).sort((a,b)=>timeValue(a)-timeValue(b)).at(-1);
 const post=Boolean(pre&&isFinal(fixture)&&latest&&latest.round===fixture.round&&teamKey(latest.home)===teamKey(fixture.home)&&teamKey(latest.away)===teamKey(fixture.away)&&dateKey(latest)===pre);
 const stats=post?new Date(Date.parse(pre+'T00:00:00Z')+86400000).toISOString().slice(0,10):pre;
 return {pre,stats,post};
}
function renderFixture(root,data,year,activeYear,seasonMatches,allMatches,fixture,context){
 const home=fixture.home,away=fixture.away,{pre:cutoff,stats:statsCutoff,post}=analysisCutoffs(fixture,seasonMatches),historical=year<activeYear,done=isFinal(fixture),live=['live','paused','suspended','interrupted'].includes(fixture.status);
 const h2h=headToHead(home,away,allMatches,statsCutoff);
 const homeForm=formFor(home,seasonMatches,statsCutoff,'home'),awayForm=formFor(away,seasonMatches,statsCutoff,'away');
 const homeOverall=formFor(home,seasonMatches,statsCutoff),awayOverall=formFor(away,seasonMatches,statsCutoff);
 const homeVenue=venueRecord(home,'home',seasonMatches,statsCutoff),homeAwayVenue=venueRecord(home,'away',seasonMatches,statsCutoff),awayHomeVenue=venueRecord(away,'home',seasonMatches,statsCutoff),awayVenue=venueRecord(away,'away',seasonMatches,statsCutoff);
 const probability=modelProbabilities(home,away,seasonMatches,allMatches,year,cutoff);
 const vKey=teamKey('Vasco'),vascoIsHome=teamKey(home)===vKey;
 const matchTitle=post?'Último jogo do Vasco':historical?'Jogo selecionado · temporada '+year:done?'Jogo encerrado do Vasco':'Próximo jogo do Vasco';
 root.dataset.analysisMode=post?'post':'pre';
 const difficultyHtml=calendarDifficultyHTML(data,year,seasonMatches);
 const status=live?'<span class="pm-tag live">AO VIVO</span>':done?'<span class="pm-tag">ENCERRADO</span>':'<span class="pm-tag next">PRÓXIMO JOGO</span>';
 const date=pmRaw(fixture);
 const h2hList=h2h.rows.length?h2h.rows.map(m=>{const vascoHome=teamKey(m.home)===vKey,vf=vascoHome?m.h:m.a,af=vascoHome?m.a:m.h,code=vf>af?'V':vf===af?'E':'D';return '<div class="pm-h2h-row"><small>'+(pmRaw(m)?pmDateHTML(pmRaw(m)):esc(m.season||'—'))+' · '+esc(m.season||'')+'</small><span>'+esc(m.home)+'</span><b>'+m.h+' × '+m.a+'</b><span>'+esc(m.away)+'</span><i class="pm-form '+code.toLowerCase()+'">'+code+'</i></div>';}).join(''):'<p class="pm-muted">Nenhum confronto anterior localizado na base histórica.</p>';
 const homeWins=h2h.wins[home]||0,awayWins=h2h.wins[away]||0;
 const homeVenueWins=h2h.homeWins[home]||0,awayVenueWins=h2h.homeWins[away]||0;
 const modelHtml=probability.home==null?'<p class="pm-muted">Ainda não há jogos anteriores suficientes nesta temporada ou na temporada anterior para calcular uma probabilidade própria sem inventar uma base.</p>':'<div class="pm-probline"><span>Vitória '+esc(home)+'</span><b>'+pct(probability.home)+'</b></div><div class="pm-bar"><i style="width:'+probability.home+'%"></i></div><div class="pm-probline"><span>Empate</span><b>'+pct(probability.draw)+'</b></div><div class="pm-bar draw"><i style="width:'+probability.draw+'%"></i></div><div class="pm-probline"><span>Vitória '+esc(away)+'</span><b>'+pct(probability.away)+'</b></div><div class="pm-bar away"><i style="width:'+probability.away+'%"></i></div><small>Gols esperados do modelo: '+probability.lambdaHome.toFixed(2).replace('.',',')+' × '+probability.lambdaAway.toFixed(2).replace('.',',')+' · amostra: '+probability.sampleHome+' jogos em casa / '+probability.sampleAway+' fora; '+probability.priorMatches+' jogos da temporada anterior ponderados.</small>';
 const apiPct=context?.predictions?.percent;
 const apiHtml=apiPct?'<div class="pm-api-prob"><b>Modelo API-Football</b><div class="pm-probline"><span>'+esc(home)+'</span><strong>'+esc(apiPct.home||'—')+'</strong></div><div class="pm-probline"><span>Empate</span><strong>'+esc(apiPct.draw||'—')+'</strong></div><div class="pm-probline"><span>'+esc(away)+'</span><strong>'+esc(apiPct.away||'—')+'</strong></div><small>Previsão própria da API; não são odds de casas de apostas.</small></div>' :'<p class="pm-muted">A previsão externa da API-Football não oferece cobertura confiável desta temporada. A estimativa própria acima usa os jogos disponíveis de 2026 e a amostra histórica; não representa odds.</p>';
 root.innerHTML='<div class="row pm-head"><div class="pm-head__intro"><div class="eyebrow">'+(post?'Análise pós-jogo':'Análise pré-jogo')+' · Campeonato Brasileiro</div><h2>'+esc(matchTitle)+'</h2><p>'+pmDateHTML(date)+' · '+esc(fixture.round?'Rodada '+fixture.round:'Brasileirão Série A')+' · '+status+'</p>'+(done?'<p><b>Placar final: '+esc(home)+' '+fixture.h+' × '+fixture.a+' '+esc(away)+'</b></p>':'')+(post?'<p class="pm-muted">Estatísticas atualizadas até o apito final; previsões preservadas no recorte pré-jogo.</p>':'')+'</div>'+difficultyHtml+'<label class="control">Selecionar jogo do Vasco<select id="pmFixtureSelect"></select></label></div>'+
 '<div class="pm-scoreline"><div class="pm-side"><b>'+esc(home)+'</b><small>MANDANTE</small>'+formHTML(homeForm,'home',home)+'</div><div class="pm-vs">×</div><div class="pm-side"><b>'+esc(away)+'</b><small>VISITANTE</small>'+formHTML(awayForm,'away',away)+'</div></div>'+
 '<div class="pm-grid">'+
 '<article class="pm-card pm-h2h"><h3>Confrontos diretos · últimos '+h2h.rows.length+'</h3><p class="pm-muted">'+(h2h.rows.length===20?'Últimos 20 encontros pelo Brasileirão':h2h.rows.length+' confrontos localizados; exibindo todos os disponíveis')+'</p><div class="pm-three"><div><strong>'+homeWins+'</strong><small>Vitórias '+esc(home)+'</small></div><div><strong>'+h2h.draws+'</strong><small>Empates</small></div><div><strong>'+awayWins+'</strong><small>Vitórias '+esc(away)+'</small></div></div><div class="pm-h2h-stats"><div><b>'+esc(home)+'</b><span>'+homeVenueWins+' vitórias em casa · '+(homeWins-homeVenueWins)+' fora</span><span>'+h2h.goals[home]+' gols · casa '+h2h.goalsAtHome[home]+' · fora '+h2h.goalsAway[home]+'</span></div><div><b>'+esc(away)+'</b><span>'+awayVenueWins+' vitórias em casa · '+(awayWins-awayVenueWins)+' fora</span><span>'+h2h.goals[away]+' gols · casa '+h2h.goalsAtHome[away]+' · fora '+h2h.goalsAway[away]+'</span></div></div><p class="pm-total-goals">Gols nos confrontos: <b>'+h2h.totalGoals+'</b></p><details open><summary>Ver os '+h2h.rows.length+' confrontos</summary>'+h2hList+'</details></article>'+
 '<article class="pm-card"><h3>Forma recente geral · Brasileirão</h3><div class="pm-form-team"><b>'+esc(home)+' · geral</b>'+formHTML(homeOverall,undefined,home)+'</div><div class="pm-form-team"><b>'+esc(away)+' · geral</b>'+formHTML(awayOverall,undefined,away)+'</div><p class="pm-muted">V = vitória · E = empate · D = derrota. Cada sequência considera os últimos 10 jogos pelo Brasileirão, somando partidas em casa e fora. Toque em uma letra no celular ou passe o mouse no computador para ver adversário, placar e data.</p></article>'+
 '<article class="pm-card"><h3>Campanha por mando · '+year+'</h3><div class="pm-venue"><b>'+esc(home)+' · em casa</b><strong>'+statsText(homeVenue)+'</strong><small>'+(homeVenue.j&&homeVenue.w===0?'Ainda não venceu como mandante.':homeVenue.j?'Desempenho como mandante.':'Sem jogos como mandante nesta temporada.')+'</small></div><div class="pm-venue"><b>'+esc(home)+' · fora</b><strong>'+statsText(homeAwayVenue)+'</strong><small>Desempenho do mandante como visitante.</small></div><div class="pm-venue"><b>'+esc(away)+' · em casa</b><strong>'+statsText(awayHomeVenue)+'</strong><small>Desempenho do visitante como mandante.</small></div><div class="pm-venue"><b>'+esc(away)+' · fora</b><strong>'+statsText(awayVenue)+'</strong><small>'+(awayVenue.j&&awayVenue.w===0?'Ainda não venceu fora de casa nesta amostra.':awayVenue.j?'Desempenho como visitante.':'Sem jogos como visitante nesta temporada.')+'</small></div></article>'+
 '<article class="pm-card"><h3>'+ (done?'Probabilidade antes do jogo':'Probabilidade de resultado') +'</h3><p class="pm-muted">Estimativa própria a partir dos gols pró/contra em casa e fora, com suavização para amostras pequenas.</p>'+modelHtml+apiHtml+'</article>'+
 '<article class="pm-card"><h3>Desfalques · lesionados e suspensos</h3>'+injuriesHTML(context,home,away,year,activeYear)+'</article>'+
 '<article class="pm-card"><h3>Pendurados · dois cartões amarelos</h3>'+disciplineHTML(context,home,away)+'</article>'+
 '<article class="pm-card"><h3>Escalações prováveis</h3>'+lineupsHTML(context,home,away,year,activeYear)+'</article>'+
 '<article class="pm-card"><h3>Escalações oficiais</h3>'+officialHTML(context,home,away)+'</article></div>'+
 '<p class="pm-method">Probabilidade própria: distribuição de Poisson com desempenho ofensivo/defensivo por mando e suavização para amostras pequenas; é uma estimativa, não garantia nem cotação. A <a href="https://www.probabilidadesfutebol.online/" target="_blank" rel="noopener">UFMG</a> publica probabilidades de campanha (título, Libertadores e rebaixamento), não a chance isolada de vitória nesta partida. O <a href="https://ge.globo.com/gato-mestre/" target="_blank" rel="noopener">Gato Mestre/GE</a> usa microdados de finalizações e xG, metodologia mais rica que não estamos replicando. Quando disponível, mostramos também o modelo da <a href="https://www.api-football.com/documentation-v3" target="_blank" rel="noopener">API-Football</a>. Histórico H2H: bases públicas <a href="https://github.com/adaoduque/Brasileirao_Dataset" target="_blank" rel="noopener">Adão Duque</a>, <a href="https://github.com/leeofernandes1980/brasileirao-dataset" target="_blank" rel="noopener">leeofernandes1980</a> e <a href="https://github.com/openfootball/football.json" target="_blank" rel="noopener">openfootball</a>. Técnicos: comunicados dos clubes; prováveis escalações e desfalques: GE/Flashscore, com divergências explicitadas. Dados ausentes são sinalizados, nunca inventados.'+contextSourcesHTML(context)+' '+(data.roundRepair?.note?'Nota de reconstrução histórica: '+esc(data.roundRepair.note)+'. ':'')+(context?.updatedAt?'Última consulta externa: '+esc(new Date(context.updatedAt).toLocaleString('pt-BR'))+'.':'')+'</p>';
 bindFormDetails(root);
 const select=root.querySelector('#pmFixtureSelect');
 const allVasco=seasonMatches.filter(m=>teamKey(m.home)==='vasco'||teamKey(m.away)==='vasco').sort((a,b)=>timeValue(a)-timeValue(b));
 select.innerHTML=allVasco.map((m,i)=>'<option value="'+i+'" '+(m===fixture?'selected':'')+' data-match-date="'+esc(pmRaw(m))+'" data-date-prefix="'+esc('R'+(m.round||'—')+' · '+m.home+' × '+m.away+' · ')+'">R'+(m.round||'—')+' · '+esc(m.home)+' × '+esc(m.away)+' · '+esc(pmDate(pmRaw(m)))+'</option>').join('');
 const selectedDetail=document.createElement('span');selectedDetail.className='pm-fixture-selected-detail';selectedDetail.dataset.matchDate=pmRaw(fixture);selectedDetail.dataset.datePrefix='R'+(fixture.round||'—')+' · '+fixture.home+' × '+fixture.away+' · ';selectedDetail.textContent=selectedDetail.dataset.datePrefix+pmDate(pmRaw(fixture));select.insertAdjacentElement('afterend',selectedDetail);
 select.title=selectedDetail.textContent;selectedDetail.setAttribute('aria-live','polite');
 select.onchange=async()=>{const next=allVasco[Number(select.value)];if(next){selectedDetail.dataset.matchDate=pmRaw(next);selectedDetail.dataset.datePrefix='R'+(next.round||'—')+' · '+next.home+' × '+next.away+' · ';selectedDetail.textContent=selectedDetail.dataset.datePrefix+pmDate(pmRaw(next));select.title=selectedDetail.textContent;}if(next){const nextContext=await loadContext(year,activeYear,next);renderFixture(root,data,year,activeYear,seasonMatches,allMatches,next,nextContext);}};
}
let archivePromise=null;
async function loadArchive(){
 if(!archivePromise)archivePromise=fetch('./historical-matches.json',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(r=>r.ok?r.json():null).catch(()=>null);
 return archivePromise;
}
async function loadContext(year,activeYear,fixture){
 
 const matchesFixture=d=>d?.ok&&Number(d.season)===year&&d.fixture&&teamKey(d.fixture.home)===teamKey(fixture.home)&&teamKey(d.fixture.away)===teamKey(fixture.away)&&d.fixture.date===dateKey(fixture);
 const read=async url=>{try{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(3500)});return r.ok?await r.json():null;}catch(e){return null;}};
 const archive=await read('./match-context-archive.json');
 const saved=(archive?.matches||[]).find(matchesFixture)||null;
 if(year!==activeYear||isFinal(fixture))return saved;
 const [api,fallback]=await Promise.all([read('./match-context.json?v='+Date.now()),read('./match-context-fallback.json?v=27')]);
 const a=matchesFixture(api)?api:null,f=saved||(matchesFixture(fallback)?fallback:null);
 if(!a&&!f)return null;
 const merged={...(f||{}),...(a||{})};
 merged.fixture=a?.fixture||f?.fixture;
 merged.coaches=(a?.coaches?.home||a?.coaches?.away)?a.coaches:f?.coaches||a?.coaches||null;
 merged.injuries=f?.injuries?.available?f.injuries:a?.injuries||f?.injuries||null;
 merged.lineups=f?.lineups?.available?f.lineups:a?.lineups||f?.lineups||null;
 merged.pendurados=[saved?.pendurados,f?.pendurados,a?.pendurados].find(x=>x?.available&&Array.isArray(x.items))||saved?.pendurados||f?.pendurados||a?.pendurados;
 merged.officialLineups=[a?.officialLineups,f?.officialLineups,saved?.officialLineups].find(x=>x?.available&&x.items?.length)||f?.officialLineups||a?.officialLineups;
 merged.sources=[...(f?.sources||[]),...(a?.sources||[])].filter((x,i,all)=>x?.url&&all.findIndex(y=>y.url===x.url)===i);
 merged.available=Boolean(a?.available||f?.available||merged.coaches||merged.injuries?.available||merged.lineups?.available);
 merged.reason=a?.reason||f?.reason||null;
 return merged;
}
let previewGeneration=0;
async function renderMatchPreview(data,year,activeYear,preferredRound=null){
 const generation=++previewGeneration;
 const root=document.getElementById('preMatch');if(!root)return;
 const seasonMatches=flatSeason(data,year);
 const [archive]=await Promise.all([loadArchive(),loadCalendarOtherResults(year)]);
 const archiveMatches=(archive?.matches||[]).map(m=>({...m,round:m.round??m.r}));
 const dedupe=new Map();
 for(const m of [...archiveMatches,...seasonMatches]){const k=[m.season||year,m.round||m.r,teamKey(m.home),teamKey(m.away),m.h,m.a].join('|');dedupe.set(k,m);}
 const allMatches=[...dedupe.values()];
 const fixture=(preferredRound&&seasonMatches.find(m=>m.round===preferredRound&&(teamKey(m.home)==='vasco'||teamKey(m.away)==='vasco')))||chooseFixture(seasonMatches,year,activeYear);
 if(!fixture){root.dataset.analysisMode='pre';root.innerHTML='<div class="row pm-head"><div class="pm-head__intro"><div class="eyebrow">Análise do confronto · Brasileirão Série A</div><h2>Próximo jogo do Vasco</h2><p class="pm-muted">Calendário desta temporada ainda não disponível. Assim que houver um adversário confirmado, o raio-X será preenchido automaticamente.</p></div>'+calendarDifficultyHTML(data,year,seasonMatches)+'</div>';return;}
 const context=await loadContext(year,activeYear,fixture);
 if(generation!==previewGeneration)return;
 renderFixture(root,data,year,activeYear,seasonMatches,allMatches,fixture,context);
}
const api={analysisCutoffs,teamKey,dateKey,formFor,venueRecord,headToHead,modelProbabilities,chooseFixture,flatSeason,upcomingVascoFixtures,calendarDifficultyForMatch,calendarDifficultyHTML,latestValidatedCalendarTable,loadCalendarOtherResults};
root.VascoMatchPreview=api;
root.renderMatchPreview=renderMatchPreview;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
