'use strict';
const $=id=>document.getElementById(id);
const CONTRACTS_DATA='./contratos-2027.json'; // Caminho legado estável da base única, independente de temporada.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('/'):/^\d{4}-\d{2}$/.test(s||'')?s.slice(5)+'/'+s.slice(0,4):s||'A confirmar';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let data;
// Age is calculated from the civil date in Brasília; reported ages retain their evidence date.
function ageDay(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=t=>p.find(x=>x.type===t).value;return get('year')+'-'+get('month')+'-'+get('day')}
function ageAt(birth,day){if(!/^\d{4}-\d{2}-\d{2}$/.test(birth||'')||birth>day)return null;const date=new Date(birth+'T00:00:00Z');if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==birth)return null;const age=+day.slice(0,4)-+birth.slice(0,4)-(day.slice(5)<birth.slice(5)?1:0);return age>=0&&age<=100?age:null}
function ageLabel(r,day=ageDay()){const a=ageAt(r.birthDate,day);return a!==null?a+' anos':Number.isInteger(r.reportedAge)&&r.ageAsOf?r.reportedAge+' anos*':'idade a confirmar'}
function ageEvidence(r){return r.birthDate?'Nascimento: '+fmt(r.birthDate):r.ageAsOf?'Idade informada em '+fmt(r.ageAsOf)+'; nascimento a confirmar':'Idade não confirmada'}
function birthLabel(r){return ageAt(r.birthDate,ageDay())!==null?fmt(r.birthDate):'A confirmar'}
function preferredAlias(r){const full=r.fullName||r.registeredName||r.name;const raw=Object.prototype.hasOwnProperty.call(r,'preferredAlias')?r.preferredAlias:(r.aliases||[]).find(a=>a&&norm(a)!==norm(full))||r.name;const alias=String(raw||'').split(/\s*[\/;|]\s*/)[0].trim();return alias&&norm(alias)!==norm(full)?alias:''}
function nameLabel(r){const full=r.fullName||r.registeredName||r.name;const alias=preferredAlias(r);return full+(alias?' ('+alias+')':'')}
function playerLabel(r){return nameLabel(r)+' ('+ageLabel(r)+' – D.N.: '+birthLabel(r)+')'}
function ageHTML(r){return '<span class="player-age" title="'+esc(ageEvidence(r))+'">('+esc(ageLabel(r))+' – <span class="player-birth">D.N.: '+esc(birthLabel(r))+'</span>)</span>'}
function flagHTML(code,label){const c=/^[A-Z]{2}$/.test(String(code||'').toUpperCase())?String(code).toLowerCase():'br';return '<img class="nationality-flag" src="https://flagcdn.com/w40/'+c+'.png" alt="'+esc(c.toUpperCase())+'" title="'+esc(label||'Nacionalidade')+'" loading="lazy" decoding="async">'}
function playerHTML(r){return flagHTML(r.nationalityCode||'BR',r.nationality||'Brasil')+' <span class="player-names">'+esc(nameLabel(r))+'</span> '+ageHTML(r)}
function refs(r){return (r.sources||[]).map(k=>{const s=data.sources[k];return s?(s.url&&/^https:\/\//.test(s.url)?'<a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.label)+'</a>':esc(s.label)):''}).filter(Boolean).join(' · ')}
function groups(rows){const g={};for(const r of rows)(g[r.end?.slice(0,4)||'Sem data']??=[]).push(r);for(const rs of Object.values(g))rs.sort((a,b)=>(a.end||'').localeCompare(b.end||'')||a.name.localeCompare(b.name,'pt-BR'));return g}
const FOREIGNER_CUTOFF="2026-12-31";
function isForeign(r){return Boolean(r.nationalityCode&&r.nationalityCode!=="BR");}
function renderForeigners(){

 const active=data.rows.filter(r=>isForeign(r)&&r.end&&r.end>FOREIGNER_CUTOFF&&!r.exitAfter2026).sort((a,b)=>(a.end||"9999-12-31").localeCompare(b.end||"9999-12-31")||a.name.localeCompare(b.name,"pt-BR"));
 const exits=data.rows.filter(r=>isForeign(r)&&r.exitAfter2026).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 const returning=active.filter(r=>r.returnFromLoan2027);
 const projected=active.filter(r=>!r.projectedOut2027);
 const pending=active.filter(r=>r.projectedOut2027);
 const over=Math.max(0,projected.length-8);
 $("foreigners-summary").innerHTML='<div class="foreigner-stat"><strong>'+active.length+'</strong><span>Vínculos com prazo em 2027 ou depois</span></div><div class="foreigner-stat"><strong>'+projected.length+'</strong><span>Estrangeiros projetados no elenco para 2027</span></div><div class="foreigner-stat foreigner-stat--returns"><strong>'+returning.length+'</strong><span>Retornos de empréstimo ao Vasco</span></div><div class="foreigner-stat foreigner-stat--limit"><strong>8</strong><span>Limite CBF por súmula em 2027</span></div><div class="foreigner-stat foreigner-stat--over"><strong>'+over+'</strong><span>Acima do limite por jogo na projeção</span></div>';
 const grouped=groups(projected);
 $("foreigners-list").innerHTML=Object.entries(grouped).map(([year,rows])=>'<div class="foreigner-year" data-year="'+esc(year)+'"><h3><span>'+esc(year)+'</span><small>'+rows.length+' contrato(s)</small></h3><div class="foreigners-grid">'+rows.map(r=>'<div class="foreigner-card" data-player-name="'+esc(r.name)+'" data-contract-end="'+esc(r.end)+'"><div><b>'+playerHTML(r)+'</b><small>'+esc(r.nationality)+' · <time class="contract-end foreigner-contract-end" data-end="'+esc(r.end)+'">Venc.: '+esc(fmt(r.end))+'</time></small>'+(r.returnFromLoan2027?'<small class="foreigner-return">↩ Retorno de empréstimo para 2027</small>':'')+(r.contractSituation2027?'<small>'+esc(r.contractSituation2027)+'</small>':'')+'</div></div>').join('')+'</div></div>').join('');
 $("foreigners-exits").innerHTML=(pending.length?'<div class="foreigner-exits"><b>Saídas para 2027 — pendentes de formalização</b>'+pending.map(r=>'<div>'+flagHTML(r.nationalityCode,r.nationality)+' <b>'+esc(nameLabel(r))+'</b> · '+esc(r.contractSituation2027||'Saída em apuração')+'</div>').join('')+'</div>':'')+(exits.length?'<div class="foreigner-exits"><b>Saídas confirmadas ao fim de 2026 — fora do contador de 2027</b>'+exits.map(r=>'<div>'+flagHTML(r.nationalityCode,r.nationality)+' <b>'+esc(nameLabel(r))+'</b> · '+esc(r.nationality)+' · '+esc(r.contractSituation2027||'Vínculo encerrado ao fim de 2026')+'</div>').join('')+'</div>':'');
 $("foreigners-rules").innerHTML='<b>CBF 2027:</b> até 8 estrangeiros relacionados na súmula de cada partida. <b>CONMEBOL:</b> sem limite de estrangeiros. <span class="muted">A projeção exclui Nuno (venda acordada) e Spinelli (empréstimo encaminhado), ambos pendentes de formalização. Os vínculos até 2027 ou depois ainda incluem os dois. Garré e Sforza entram na projeção como retornos. O retorno ao clube não significa permanência definitiva no elenco: ambos podem ser negociados. O teto da CBF é por jogo, não limita a quantidade de atletas sob contrato.</span> <a href="https://ge.globo.com/futebol/times/vasco/noticia/2026/11/28/vasco-avalia-futuro-de-quatro-atletas-que-retornam-de-emprestimo-entenda-cada-situacao.ghtml" target="_blank" rel="noopener">GE — retornos de empréstimo, 28/11/2026</a> · <a href="https://www.cbf.com.br/a-cbf/noticias/a-cbf-noticias/por-dentro-cbf-noticias/cbf-e-clubes-aprovam-reducao-do-numero-de-jogadores-estrangeiros-e-novos-horarios-de-transmissao-no-futebol-brasileiro" target="_blank" rel="noopener">Comunicado CBF</a> · <a href="https://www.lance.com.br/futebol-nacional/campeoes-brasileiros-da-libertadores-ja-cumpriam-novo-limite-de-estrangeiros-da-cbf.html" target="_blank" rel="noopener">Regra continental</a>';
}
function render(){const rows=data.rows.filter(r=>norm([r.name,r.registeredName,r.fullName,r.preferredAlias,...(r.aliases||[])].filter(Boolean).join(' ')).includes(norm($('search').value))&&(!$('year').value||r.end?.startsWith($('year').value))&&(!$('position').value||(r.position||'A confirmar')===$('position').value));$('years').innerHTML=Object.entries(groups(rows)).map(([y,rs])=>'<div class="year">'+scopeActions('year',y)+'<h3><span>'+esc(y)+'</span><small>'+rs.length+' contrato(s)</small></h3>'+rs.map(r=>'<div class="player"><div class="player-identity"><time class="contract-end">Venc.: '+esc(fmt(r.end))+'</time><b>'+playerHTML(r)+'</b></div><small>'+esc(r.position||'Posição a confirmar')+' · <span class="'+(r.status==='cruzamento parcial'?'status-partial':'pending')+'">'+esc(r.status)+'</span></small><details><summary>'+esc(r.type)+'</summary><p>'+esc((r.registeredName?'Nome na relação: '+r.registeredName+'. ':'')+(r.note||'Sem observação adicional.'))+(r.proposedEnd?' Proposta: '+esc(fmt(r.proposedEnd)):'')+'</p><p>Identificação: '+refs({sources:r.nameSources||[]})+'</p><p>'+esc(ageEvidence(r))+' · '+refs({sources:r.ageSources||[]})+'</p><p>Nacionalidade: '+esc(r.nationality||'Brasil')+' · '+refs({sources:r.nationalitySources||[]})+'</p><p>'+refs(r)+'</p></details></div>').join('')+'</div>').join('')||'<p>Nenhum registro.</p>'}
function table(rs){
 return '<div class="contract-table"><table><thead><tr><th>Jogador / posição</th><th>Vínculo / situação</th><th>Vencimento / período do vínculo</th><th>Observação / fontes</th></tr></thead><tbody>'+rs.map(r=>{
  const note=esc((r.destination?r.destination+' · ':'')+(r.note||'Sem observação adicional.'))+'<br>'+refs(r)+'<br>Nacionalidade: '+esc(r.nationality||'Brasil')+' · '+refs({sources:r.nationalitySources||[]})+'<br>'+esc(ageEvidence(r))+' · '+refs({sources:r.ageSources||[]});
  return '<tr><td><b>'+playerHTML(r)+'</b><div class="movement-position">'+esc(r.position||'A confirmar')+'</div></td><td><span class="movement-type">'+esc(r.type)+'</span><br><span class="pending">'+esc(r.status)+'</span></td><td class="movement-date">'+(r.start?esc(fmt(r.start))+' a ':'Venc.: ')+esc(fmt(r.end))+(r.proposedEnd?'<br>Proposta: '+esc(fmt(r.proposedEnd)):'')+'</td><td><div class="movement-note">'+note+'</div><details class="movement-details"><summary>Observação e fontes</summary>'+note+'</details></td></tr>';
 }).join('')+'</tbody></table></div>';
}
function cross(c,x,y,size,color,inner='#fff'){c.save();c.translate(x,y);c.scale(size/100,size/100);c.translate(-50,-50);c.fillStyle=color;c.beginPath();const p=[[25,0],[75,0],[63,12],[63,37],[88,37],[100,25],[100,75],[88,63],[63,63],[63,88],[75,100],[25,100],[37,88],[37,63],[12,63],[0,75],[0,25],[12,37],[37,37],[37,12]];p.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.fill();c.fillStyle=inner;c.fillRect(43.5,12.5,13,75);c.fillRect(12.5,43.5,75,13);c.restore()}
function drawNationalityFlag(c,code,x,y,w=20,h=14){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
 const k=String(code||"BR").toUpperCase();
 if(k==="BR"){
  c.fillStyle="#159447";c.fillRect(x,y,w,h);c.fillStyle="#ffdf00";c.beginPath();c.moveTo(x+w/2,y+1.5);c.lineTo(x+w-2,y+h/2);c.lineTo(x+w/2,y+h-1.5);c.lineTo(x+2,y+h/2);c.closePath();c.fill();c.fillStyle="#002776";c.beginPath();c.arc(x+w/2,y+h/2,w*.19,0,Math.PI*2);c.fill();
 }else if(k==="AR"){
  c.fillStyle="#74acdf";c.fillRect(x,y,w,h/3);c.fillStyle="#fff";c.fillRect(x,y+h/3,w,h/3);c.fillStyle="#74acdf";c.fillRect(x,y+2*h/3,w,h/3);c.fillStyle="#f6b40e";c.beginPath();c.arc(x+w/2,y+h/2,w*.09,0,Math.PI*2);c.fill();
 }else if(k==="CO"){
  c.fillStyle="#fcd116";c.fillRect(x,y,w,h/2);c.fillStyle="#003893";c.fillRect(x,y+h/2,w,h/4);c.fillStyle="#ce1126";c.fillRect(x,y+3*h/4,w,h/4);
 }else if(k==="UY"){
  c.fillStyle="#fff";c.fillRect(x,y,w,h);c.fillStyle="#0038a8";for(let i=1;i<7;i+=2)c.fillRect(x,y+i*h/7,w,h/7);c.fillStyle="#fcd116";c.beginPath();c.arc(x+w*.23,y+h*.22,w*.09,0,Math.PI*2);c.fill();
 }else if(k==="PT"){
  c.fillStyle="#046a38";c.fillRect(x,y,w*.4,h);c.fillStyle="#da291c";c.fillRect(x+w*.4,y,w*.6,h);c.fillStyle="#ffdf00";c.beginPath();c.arc(x+w*.4,y+h/2,h*.25,0,Math.PI*2);c.fill();
 }else if(k==="AO"){
  c.fillStyle="#cc092f";c.fillRect(x,y,w,h/2);c.fillStyle="#000";c.fillRect(x,y+h/2,w,h/2);c.fillStyle="#ffcb00";c.beginPath();c.arc(x+w/2,y+h/2,w*.2,0,Math.PI*2);c.fill();c.fillStyle="#000";c.beginPath();c.arc(x+w/2,y+h/2,w*.09,0,Math.PI*2);c.fill();
 }else{c.fillStyle="#315b83";c.fillRect(x,y,w,h);c.fillStyle="#fff";c.fillRect(x+w*.42,y+h*.18,w*.16,h*.64);}
 c.restore();c.save();c.strokeStyle="rgba(255,255,255,.35)";c.lineWidth=.7;c.strokeRect(x,y,w,h);c.restore();
}
function draw(scale=2,canvas=$('art')){const g=groups(data.rows),ys=Object.keys(g),cols=[[],[],[],[]];if(ys.join(',')==='2026,2027,2028,2029,2030,2031'){cols[0]=['2026','2030','2031'];cols[1]=['2027'];cols[2]=['2028'];cols[3]=['2029']}else ys.forEach(y=>cols[cols.map(a=>a.reduce((n,k)=>n+g[k].length+2,0)).indexOf(Math.min(...cols.map(a=>a.reduce((n,k)=>n+g[k].length+2,0))))].push(y));
const W=1800,pad=38,gap=15,cw=(W-pad*2-gap*3)/4,row=96,top=322;const heights=cols.map(a=>a.reduce((n,k)=>n+44+g[k].length*row+15,0));const specials=[['MOVIMENTAÇÕES E RENOVAÇÕES',[...data.movements,...data.rows.filter(r=>r.proposedEnd||r.note&&/saída|compra|liberad/i.test(r.note))]],['OBSERVAÇÕES DE RETORNO',data.returns],['EMPRÉSTIMOS INDICADOS',data.loans]];const lower=top+Math.max(...heights)+24;const H=lower+Math.max(...specials.map(a=>a[1].length))*124+150;canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);const c=canvas.getContext('2d');if(!c)throw Error('Imagem indisponível neste navegador');c.scale(scale,scale);c.fillStyle='#111317';c.fillRect(0,0,W,H);c.fillStyle='#d32940';c.fillRect(0,0,W,9);
const txt=(s,x,y,size=18,color='#fff',weight=600,align='left',max)=>{c.fillStyle=color;c.font=weight+' '+size+'px system-ui,sans-serif';c.textAlign=align;if(max)c.fillText(String(s),x,y,max);else c.fillText(String(s),x,y)};
const stamp=(x,y)=>{c.fillStyle='#fff';c.fillRect(x,y,44,44);cross(c,x+22,y+22,33,'#d32940');txt('VASCAÍNO 1898',x+55,y+20,23,'#fff',800);txt('Central de estatísticas',x+55,y+39,15,'#b7bec8')};

c.globalAlpha=.32;cross(c,W/2,H/2,Math.min(W*.76,H*.7),'#e12639','#ffffff');c.globalAlpha=1;
txt('Contratos',pad,61,45,'#fff',850);txt('Gestão de elenco · '+data.rows.length+' registros de referência · '+fmt(data.checked),pad,99,22,'#b7bec8');txt('Idades em '+fmt(ageDay())+' · D.N. = nascimento · Venc. = contrato/vínculo · * idade publicada',pad,129,18,'#ffc876');paintPanelBrand(c,W-pad-230,32);
paintForeignMetrics(c,pad,154,W-2*pad);
cols.forEach((a,i)=>{let y=top;const x=pad+i*(cw+gap);a.forEach(year=>{c.fillStyle='#a91f31';c.fillRect(x,y,cw,44);txt(year,x+12,y+30,25,'#fff',800);c.save();c.textAlign='right';c.font='600 17px system-ui,sans-serif';c.fillStyle='#fff';c.fillText(g[year].length+' contrato(s)',x+cw-43,y+28);c.restore();paintYearCross(c,x+cw-21,y+22,14);y+=44;g[year].forEach((r,j)=>{c.fillStyle=j%2?'rgba(35,38,44,.61)':'rgba(22,24,29,.61)';c.fillRect(x,y,cw,row);drawNationalityFlag(c,r.nationalityCode||'BR',x+10,y+7,20,14);txt(r.fullName||r.name,x+38,y+20,18,'#fff',750,'left',cw-48);txt(preferredAlias(r)?'('+preferredAlias(r)+')':'',x+38,y+40,15,'#fff',600,'left',cw-48);txt('('+ageLabel(r)+' – D.N.: '+birthLabel(r)+')',x+38,y+60,15,'#c4cbd4',500,'left',cw-48);txt((r.position||'Posição a confirmar')+' · Venc.: '+fmt(r.end),x+38,y+82,15,r.status==='referência não verificada'?'#ffc876':'#c4cbd4',500,'left',cw-48);y+=row});y+=15})});
const sw=(W-pad*2-2*gap)/3;specials.forEach(([title,rs],i)=>{const x=pad+i*(sw+gap);let y=lower;c.fillStyle='#a91f31';c.fillRect(x,y,sw,44);txt(title,x+10,y+29,18,'#fff',800,'left',sw-20);y+=44;rs.forEach((r,j)=>{c.fillStyle=j%2?'rgba(35,38,44,.83)':'rgba(22,24,29,.83)';c.fillRect(x,y,sw,124);drawNationalityFlag(c,r.nationalityCode||'BR',x+10,y+7,20,14);txt(r.fullName||r.name,x+38,y+21,19,'#fff',750,'left',sw-48);txt(preferredAlias(r)?'('+preferredAlias(r)+')':'',x+38,y+42,16,'#fff',600,'left',sw-48);txt('('+ageLabel(r)+' – D.N.: '+birthLabel(r)+')',x+38,y+64,16,'#c4cbd4',500,'left',sw-48);txt((r.position||'Posição a confirmar')+' · Venc.: '+fmt(r.end),x+38,y+86,16,'#c4cbd4',500,'left',sw-48);txt(r.proposedEnd?'Previsão: '+fmt(r.proposedEnd)+' · '+r.changeStatus:r.destination||r.status,x+10,y+108,15,'#ffc876',500,'left',sw-20);y+=124})});
paintPanelBrand(c,pad,H-54);txt('Referências: BIRA/FERJ, GE, Vasco, ESPN, Transfermarkt e fontes secundárias.',W-pad,H-67,17,'#b7bec8',500,'right');txt('Consulte as evidências e divergências na aba CONTRATOS.',W-pad,H-40,17,'#b7bec8',500,'right');}
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
let previewReady=false;
const isMobile=()=>window.matchMedia('(max-width: 700px)').matches;
function preview(){if(previewReady)return;try{draw(isMobile()?0.65:2);previewReady=true;}catch(e){$('message').textContent='Prévia da imagem indisponível neste navegador. Os dados e o Excel continuam disponíveis.';}}
function schedulePreview(){if(isMobile()&&'IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();preview();}},{rootMargin:'200px'});observer.observe($('art'));}else preview();}
const canvasBlob=canvas=>new Promise((resolve,reject)=>{try{canvas.toBlob(b=>b?resolve(b):reject(Error('PNG indisponível')),'image/png')}catch(e){reject(e)}});
async function png(){if(!isMobile()){preview();if(previewReady)return canvasBlob($('art'))}for(const scale of [2,1,0.65]){const canvas=document.createElement('canvas');try{draw(scale,canvas);return await canvasBlob(canvas)}catch(e){if(scale===0.65)throw e}finally{canvas.width=1;canvas.height=1}}}
async function loadContracts(){const embedded=document.getElementById('contracts-embedded');if(embedded){const d=JSON.parse(embedded.textContent);if(Array.isArray(d.rows)&&d.rows.length)return d;}let last;for(const url of [CONTRACTS_DATA,CONTRACTS_DATA+'?reload='+Date.now()]){try{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(!Array.isArray(d.rows)||!d.rows.length||!Array.isArray(d.returns)||!Array.isArray(d.loans)||!Array.isArray(d.movements)||!d.sources||!Array.isArray(d.changes))throw Error('Base de contratos inválida');return d}catch(e){last=e}}throw last||Error('Base indisponível')}
function sheets(){const columns=['Jogador','Nacionalidade','Idade','Data de nascimento (D.N.)','Data de referência da idade','Fontes da idade','Posição','Vencimento do contrato / vínculo','Tipo','Situação','Início','Destino','Previsão de renovação','Observação','Fontes','Nome completo','Nome esportivo / apelido','Fontes de identificação'];const row=r=>[nameLabel(r),r.nationality||'Brasil',ageLabel(r),birthLabel(r),ageAt(r.birthDate,ageDay())!==null?ageDay():r.ageAsOf||'',(r.ageSources||[]).map(k=>[data.sources[k]?.label,data.sources[k]?.url].filter(Boolean).join(' ')).join(' | '),r.position||'A confirmar',fmt(r.end),r.type,r.status,r.start||'',r.destination||'',r.proposedEnd||'',r.note||'',(r.sources||[]).map(k=>[data.sources[k]?.label,data.sources[k]?.url].filter(Boolean).join(' ')).join(' | '),r.fullName||r.name,preferredAlias(r),(r.nameSources||[]).map(k=>[data.sources[k]?.label,data.sources[k]?.url].filter(Boolean).join(' ')).join(' | ')];return [['Contratos',[columns,...data.rows.map(row)]],['Movimentações',[columns,...data.movements.map(row)]],['Retornos',[columns,...data.returns.map(row)]],['Empréstimos',[columns,...data.loans.map(row)]],['Fontes',[['Fonte','URL','Situação'],...Object.values(data.sources).map(s=>[s.label,s.url||'',s.status||''])]],['Histórico',[['Data','Observação'],...data.changes.map(r=>[r.date,r.note]),[data.checked,data.coverage]]]]}
function xml(s){return esc(String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,''))}
function xlsx(){const sh=sheets(),files={};const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';files['[Content_Types].xml']=decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sh.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';files['_rels/.rels']=decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';files['xl/workbook.xml']=decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sh.map(([name],i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';files['xl/_rels/workbook.xml.rels']=decl+'<Relationships xmlns="'+pkg+'">'+sh.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>';sh.forEach(([name,rs],i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']=decl+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="14" width="25" customWidth="1"/></cols><sheetData>'+rs.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>'<c r="'+String.fromCharCode(65+k)+(j+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'});return zip(files)}
function zip(files){const enc=new TextEncoder(),parts=[],central=[];let offset=0;const crc=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};for(const [name,value] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(value),sum=crc(b),h=new Uint8Array(30),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,sum,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);parts.push(h,n,b);const d=new Uint8Array(46),w=new DataView(d.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint32(16,sum,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);central.push(d,n);offset+=h.length+n.length+b.length}const end=new Uint8Array(22),z=new DataView(end.buffer);z.setUint32(0,0x06054b50,true);z.setUint16(8,Object.keys(files).length,true);z.setUint16(10,Object.keys(files).length,true);z.setUint32(12,central.reduce((a,b)=>a+b.length,0),true);z.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
async function init(){try{data=await loadContracts();$('coverage').textContent=data.coverage;$('checked').textContent='Base consultada: '+fmt(data.checked)+' · '+data.rows.length+' registros de contrato · Idades em '+fmt(ageDay())+' (Venc. = vencimento do vínculo; * idade publicada, nascimento a confirmar).';renderForeigners();for(const y of Object.keys(groups(data.rows)))$('year').add(new Option(y,y));for(const p of [...new Set(data.rows.map(r=>r.position||'A confirmar'))].sort())$('position').add(new Option(p,p));for(const id of ['search','year','position'])$(id).addEventListener('input',render);render();$('moves').innerHTML=table([...data.movements,...data.rows.filter(r=>r.proposedEnd||r.note&&/saída|compra|liberad/i.test(r.note))]);$('returns').innerHTML=table(data.returns);$('loans').innerHTML=table(data.loans);$('sources').innerHTML=Object.entries(data.sources).map(([k,s])=>'<p>'+refs({sources:[k]})+' '+esc(s.status||'')+'</p>').join('');$('changes').innerHTML=data.changes.map(r=>'<p>'+esc(fmt(r.date))+' · '+esc(r.note)+'</p>').join('');for(const id of ['copy','png','xlsx','copytext'])$(id).disabled=false;
$('png').onclick=async()=>{try{save(await png(),'vascaino-1898-contratos.png')}catch(e){$('message').textContent=e.message}};
$('xlsx').onclick=()=>{try{save(xlsx(),'vascaino-1898-contratos.xlsx')}catch(e){$('message').textContent=e.message}};
$('copy').onclick=async()=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':png()})]);$('message').textContent='Imagem integral copiada.'}catch(e){$('message').textContent='Seu navegador não permite copiar imagem. Use Baixar PNG.'}};
$('copytext').onclick=async()=>{try{await navigator.clipboard.writeText(sheets().map(([n,rs])=>n+'\n'+rs.map(r=>r.map(v=>String(v??'').replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n')).join('\n\n'));$('message').textContent='Dados integrais copiados.'}catch(e){$('message').textContent='Cópia bloqueada pelo navegador; use Excel.'}};
try{schedulePreview()}catch(e){console.warn('Prévia indisponível',e)};}catch(e){$('contracts-info').open=true;$('coverage').textContent='Não foi possível carregar a base de contratos: '+e.message;const retry=document.createElement('button');retry.textContent='Tentar novamente';retry.onclick=()=>location.reload();$('coverage').append(' ',retry)}}

// Exportações independentes de imagens dos contratos.
function scopeActions(kind,year=''){
 const label=kind==='foreign'?'todos os contratos de estrangeiros':'contratos de '+year;
 return '<div class="scope-actions" data-scope="'+kind+'" data-year="'+esc(year)+'"><button type="button" data-scope-action="copy" aria-label="Copiar imagem de '+esc(label)+'">Copiar imagem</button><button type="button" data-scope-action="download" aria-label="Baixar PNG de '+esc(label)+'">Baixar PNG HD</button></div>';
}
function scopeRows(kind,year){
 return kind==='foreign'?data.rows.filter(isForeign):data.rows.filter(r=>(r.end?.slice(0,4)||'Sem data')===year);
}



function paintYearCross(c,cx,cy,r=15){
 c.save();c.fillStyle='#ffffff';c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.fill();
 c.translate(cx-r*.68,cy-r*.68);c.scale(r*1.36/100,r*1.36/100);
 c.fillStyle='#cc0030';c.beginPath();c.moveTo(18,0);c.lineTo(82,0);c.lineTo(63,38);c.lineTo(100,22);c.lineTo(100,78);c.lineTo(63,62);c.lineTo(82,100);c.lineTo(18,100);c.lineTo(37,62);c.lineTo(0,78);c.lineTo(0,22);c.lineTo(37,38);c.closePath();c.fill();c.restore();
}

function paintPanelBrand(c,x,y){
 c.save();c.globalAlpha=.85;c.textAlign='left';c.textBaseline='alphabetic';
 c.fillStyle='#f5f5f5';c.fillRect(x,y,32,32);
 c.save();c.translate(x+2,y+2);c.scale(.7,.7);c.fillStyle='#c82036';c.beginPath();
 [[8,2],[32,2],[24,16],[38,8],[38,32],[24,24],[32,38],[8,38],[16,24],[2,32],[2,8],[16,16]].forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));
 c.closePath();c.fill();c.restore();
 c.fillStyle='#ffffff';c.font='800 19px system-ui,sans-serif';c.fillText('VASCAÍNO 1898',x+41,y+15);
 c.fillStyle='#b7bec8';c.font='600 11px system-ui,sans-serif';c.fillText('CENTRAL DE ESTATÍSTICAS',x+41,y+30);
 c.restore();
}

function foreignMetrics(){
 const active=data.rows.filter(r=>isForeign(r)&&r.end&&r.end>FOREIGNER_CUTOFF&&!r.exitAfter2026);
 const projected=active.filter(r=>!r.projectedOut2027);
 return [
  [active.length,'Vínculos com prazo em 2027 ou depois','#ffffff','#24272d'],
  [projected.length,'Estrangeiros projetados no elenco para 2027','#ffffff','#24272d'],
  [active.filter(r=>r.returnFromLoan2027).length,'Retornos de empréstimo ao Vasco','#68d391','#1d2b23'],
  [8,'Limite CBF por súmula em 2027','#8fd3ff','#1c2933'],
  [Math.max(0,projected.length-8),'Acima do limite por jogo na projeção','#ff7180','#2c1d22']
 ];
}
function paintForeignMetrics(c,x,y,width){
 c.textAlign='left';c.fillStyle='#ffffff';c.font='750 25px system-ui,sans-serif';
 c.fillText('Estrangeiros com vínculo para 2027',x,y+25);
 const gap=12,w=(width-4*gap)/5,top=y+40,h=100;
 foreignMetrics().forEach(([value,label,color,bg],i)=>{
  const left=x+i*(w+gap);
  c.fillStyle=bg;c.beginPath();c.roundRect(left,top,w,h,10);c.fill();
  c.strokeStyle=color;c.globalAlpha=.45;c.stroke();c.globalAlpha=1;
  c.font='800 30px system-ui,sans-serif';c.fillStyle=color;c.fillText(String(value),left+12,top+33);
  c.font='500 15px system-ui,sans-serif';c.fillStyle='#c4cbd4';
  let line='',yy=top+56;
  for(const word of label.split(' ')){
   if(line&&c.measureText(line+' '+word).width>w-24){c.fillText(line,left+12,yy);yy+=18;line='';}
   line=line?line+' '+word:word;
  }
  if(line)c.fillText(line,left+12,yy);
 });
}

function scopeImage(kind,year,scale){
 const rows=scopeRows(kind,year);
 if(!rows.length)throw Error('Nenhum contrato neste grupo.');
 const grouped=groups(rows), years=Object.keys(grouped);
 const W=1600,P=34,G=16,cols=rows.length<=4?1:rows.length<=12?2:rows.length<=30?3:4;
 const cw=(W-2*P-(cols-1)*G)/cols;
 const probe=document.createElement('canvas').getContext('2d');
 if(!probe)throw Error('Canvas indisponível.');
 function wrap(value,size,weight,width){
  probe.font=weight+' '+size+'px system-ui,sans-serif';
  const lines=[];let line='';
  for(const word of String(value||'').split(/\s+/)){
   if(line&&probe.measureText(line+' '+word).width>width){lines.push(line);line='';}
   if(probe.measureText(word).width>width){
    if(line){lines.push(line);line='';}
    let part='';for(const ch of word){if(part&&probe.measureText(part+ch).width>width){lines.push(part);part='';}part+=ch;}line=part;
   }else line=line?line+' '+word:word;
  }
  if(line)lines.push(line);return lines;
 }
 const blocks=[];
 for(const y of years){
  blocks.push({header:y,count:grouped[y].length});
  for(const r of grouped[y]){
   const width=cw-30;
   const title=wrap(nameLabel(r),23,750,width-36);
   const meta=wrap('('+ageLabel(r)+' – D.N.: '+birthLabel(r)+')',18,500,width);
   const info=wrap((r.position||'Posição a confirmar')+' · Venc.: '+fmt(r.end),18,550,width);
   const status=wrap(r.type+' · '+r.status,17,500,width);
   blocks.push({r,title,meta,info,status,h:26+title.length*28+meta.length*23+info.length*23+status.length*22});
  }
 }
 const columns=Array.from({length:cols},()=>[]),heights=Array(cols).fill(0);
 // Preserve a reading order from top to bottom in each column.
 const total=blocks.reduce((n,b)=>n+(b.h||46)+10,0), target=total/cols;
 let col=0;
 for(let i=0;i<blocks.length;i++){
  const b=blocks[i],h=(b.h||46)+10;
  if(col<cols-1&&heights[col]>0&&heights[col]+h>target&& !b.header){col++;}
  columns[col].push(b);heights[col]+=h;
 }
 const startY=kind==='foreign'?308:148;
 const H=startY+Math.max(...heights)+42;
 if(W*scale>8192||H*scale>8192||W*H*scale*scale>32000000)throw Error('Imagem grande demais para este dispositivo.');
 const canvas=document.createElement('canvas');canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
 const c=canvas.getContext('2d');if(!c)throw Error('Canvas indisponível.');c.scale(scale,scale);
 const txt=(t,x,y,size,color,weight=600)=>{c.font=weight+' '+size+'px system-ui,sans-serif';c.fillStyle=color;c.textAlign='left';c.fillText(String(t),x,y);};
 const box=(x,y,w,h,rad,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,rad);c.fill();};
 c.fillStyle='#111317';c.fillRect(0,0,W,H);c.fillStyle='#d32940';c.fillRect(0,0,W,8);
 txt(kind==='foreign'?'Contratos de estrangeiros':'Contratos · '+year,P,57,40,'#fff',800);
 txt(rows.length+' contrato(s) · Base consultada: '+fmt(data.checked),P,92,23,'#b7bec8');
 txt('D.N. = nascimento · Venc. = vencimento do vínculo · Idades em '+fmt(ageDay()),P,123,18,'#ffc876');
 paintPanelBrand(c,W-P-230,26);
 if(kind==='foreign')paintForeignMetrics(c,P,145,W-2*P);
 columns.forEach((items,i)=>{
  const x=P+i*(cw+G);let y=startY;
  for(const b of items){
   if(b.header){
    box(x,y,cw,44,9,'#a91f31');txt(b.header,x+12,y+30,23,'#fff',800);
    c.save();c.textAlign='right';c.font='600 17px system-ui,sans-serif';c.fillStyle='#fff';c.fillText(b.count+' contrato(s)',x+cw-45,y+29);c.restore();paintYearCross(c,x+cw-23,y+22,15);y+=54;continue;
   }
   box(x,y,cw,b.h,9,'#202329');
   drawNationalityFlag(c,b.r.nationalityCode||'BR',x+12,y+12,24,16);
   let yy=y+28;
   b.title.forEach(t=>{txt(t,x+44,yy,23,'#fff',750);yy+=28;});
   b.meta.forEach(t=>{txt(t,x+12,yy,18,'#c4cbd4',500);yy+=23;});
   b.info.forEach(t=>{txt(t,x+12,yy,18,'#ffc876',550);yy+=23;});
   b.status.forEach(t=>{txt(t,x+12,yy,17,'#aeb5c0',500);yy+=22;});
   y+=b.h+10;
  }
 });
 paintPanelBrand(c,P,H-34);
 return canvas;
}
async function scopePng(kind,year){
 let last;
 for(const scale of [2,1.5,1]){
  let canvas;
  try{canvas=scopeImage(kind,year,scale);return await canvasBlob(canvas);}
  catch(e){last=e;}finally{if(canvas){canvas.width=1;canvas.height=1;}}
 }
 throw last||Error('Não foi possível gerar a imagem.');
}
let scopeToastTimer;
function scopeNotice(msg){
 let n=document.getElementById('scope-notice');
 if(!n){n=document.createElement('div');n.id='scope-notice';n.setAttribute('role','status');n.className='scope-notice';document.body.append(n);}
 n.textContent=msg;n.hidden=false;clearTimeout(scopeToastTimer);scopeToastTimer=setTimeout(()=>n.hidden=true,4500);
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-scope-action]');if(!button||!data)return;
 const bar=button.closest('[data-scope]'),kind=bar.dataset.scope,year=bar.dataset.year,action=button.dataset.scopeAction;
 button.disabled=true;
 try{
  if(action==='copy'){
   if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error('Cópia de imagem indisponível. Use Baixar PNG.');
   await navigator.clipboard.write([new ClipboardItem({'image/png':scopePng(kind,year)})]);
   scopeNotice('Imagem copiada.');
  }else{
   const blob=await scopePng(kind,year);save(blob,'vascaino-1898-contratos-'+(kind==='foreign'?'estrangeiros':year)+'.png');scopeNotice('PNG gerado.');
  }
 }catch(err){scopeNotice(action==='copy'?'Não foi possível copiar. Use Baixar PNG.':err.message||'Falha ao gerar PNG.');}
 finally{button.disabled=false;}
});

if(typeof document!=='undefined')init();
