/* Vascaíno 1898 — módulos de análise. Não altera resultados oficiais. */
let simGames=[], simBase=[], simInputs={}, crestImages={};
const code=n=>({"Vasco":"VAS","Atlético-MG":"CAM","Athletico-PR":"CAP","Bragantino":"RBB","Corinthians":"COR","Coritiba":"CFC","Fluminense":"FLU","Flamengo":"FLA","Cruzeiro":"CRU","Chapecoense":"CHA","Botafogo":"BOT","Bahia":"BAH","Grêmio":"GRE","Internacional":"INT","Mirassol":"MIR","Palmeiras":"PAL","Remo":"REM","Santos":"SAN","São Paulo":"SAO","Vitória":"VIT"}[n]||n.slice(0,3).toUpperCase());
function extrasTotalRounds(){return Math.max(...Object.keys(data.rounds||{}).map(Number));}
function extrasRelegationStart(){const rec=data.seasonRecords?.[dashboardYear]||{};return teams.length-(Number(rec.relegated)||4)+1;}

/* Base compartilhada de jogos encerrados; não altera a validação oficial. */
function extrasClosedRounds(){return Object.keys(data.rounds||{}).map(Number).sort((a,b)=>a-b).filter(r=>roundDisplayStatus(r)==='complete');}
function extrasBaseRound(){let r=latest;const closed=new Set(extrasClosedRounds());while(closed.has(r+1))r++;return r;}
function extrasBaseProjection(){return chartProjection(extrasBaseRound());}
function extrasBaseTable(){return extrasBaseProjection().table;}
function extrasBaseVasco(){return extrasBaseTable().find(t=>t.team==='Vasco');}
function extrasBaseNote(){return extrasBaseProjection().official?'':' · classificação provisória';}
function extrasBasePosition(p){return extrasBaseTable().find(t=>t.position===p&&!(t.positionEnd>t.position));}
function extrasFinalMatch(m,r){return Number.isInteger(m.h)&&Number.isInteger(m.a)&&m.h>=0&&m.a>=0&&!m.conflict&&(Number(data.season)===2026?m.status==='complete'||rnd(r)?.status==='complete':!['live','in_progress','paused','suspended','interrupted','conflict','stale'].includes(m.status));}

function initExtras(){
 const nav=$('quicknav');nav.hidden=false;
 $('simGoal').onchange=renderSimulation;
 $('simReset').onclick=()=>{simInputs={};$('simAssumeCards').checked=false;renderSimulation()};
 $('simAssumeCards').onchange=renderSimulation;
 $('simDraw').onclick=()=>{simGames.filter(m=>!m.final).forEach(m=>simInputs[m.key]=[0,0]);renderSimulation()};
 $('simWin').onclick=()=>{simGames.filter(m=>!m.final&&(m.home==='Vasco'||m.away==='Vasco')).forEach(m=>simInputs[m.key]=m.home==='Vasco'?[1,0]:[0,1]);renderSimulation()};
 $('splitMode').onchange=renderSplits;
 $('histYear').onchange=renderHistorical;
 $('histRound').onchange=()=>{if($('histRound').value!=='final')$('histView').value='round';renderHistorical();};
 $('histMetric').onchange=renderHistorical;
 $('histView').onchange=()=>{if($('histView').value==='round'&&$('histRound').value==='final')$('histRound').value='30';renderHistorical();};
 $('seasonFilter').onchange=()=>{const r=seasonRecords();renderSeasonSummary(r,historicalSeries(r));};
 $('histPng').onclick=()=>dl($('historicalChart').toDataURL('image/png'),'vascaino1898-historico.png');
 $('crestToggle').onchange=()=>draw($('chart'),1920,1080);
 const crestSources={...(window.VERIFIED_CRESTS||{}),...(data.crests||{})};
 for(const [name,src] of Object.entries(crestSources)){
  const dataImage=/^data:image\/(png|webp|jpeg);base64,/.test(src);
  const fotmobImage=/^https:\/\/images\.fotmob\.com\/image_resources\/logo\/teamlogo\/\d+\.png$/.test(src);
  if(!dataImage&&!fotmobImage)continue;
  const img=new Image();
  if(fotmobImage)img.crossOrigin='anonymous';
  img.onload=()=>{crestImages[name]=img;if($('crestToggle').checked)draw($('chart'),1920,1080)};
  img.onerror=()=>{};
  img.src=src;
 }
 initSimulation();renderSplits();renderHistorical();initNewFeatures();
 renderHealthStats();
 $('install').onclick=()=>{if(installPrompt){installPrompt.prompt();}else $('installHint').hidden=false;};
}

function renderHealthStats(){
 $('health').innerHTML=stat('Última atualização com dados novos',localDate(data.checked),'Consulta periódica da base')+stat('Último dado validado',localDate(data.lastVerified),'Fonte e consistência')+stat('Rodada encerrada',extrasBaseRound()+'/'+extrasTotalRounds(),extrasBaseProjection().official?'Histórico preservado':'Jogos encerrados · classificação provisória')+stat('Fontes ativas',(data.providers?.activeCount||0)+'/4','Feeds automáticos disponíveis')+stat('Validação cruzada',data.crossVerifiedThrough?'R'+data.crossVerifiedThrough:'Pendente',data.crossVerifiedThrough?'Rodada com 10 placares cruzados':'Não confirmada');
 renderProviders();
 $('healthDetail').textContent=data.sync||'Sem tentativa registrada.';
}

function renderProviders(){
 const labels=[['archive','Rodada a Rodada'],['espn','ESPN Scoreboard'],['football_data','football-data.org'],['api_football','API-Football'],['cbf','CBF · referência oficial']];
 $('providers').innerHTML=labels.map(([key,label])=>{
  const p=data.providers?.[key]||{};
  const state=key==='cbf'?'REFERÊNCIA MANUAL':p.configured===false?'CHAVE PENDENTE':p.ok===true?'ATIVA':p.ok===null?'AGUARDANDO JOGOS':'INDISPONÍVEL';
  const cls=p.ok===true?'up':p.ok===null||key==='cbf'?'warning':'down';
  const detail=p.message||'Sem informação desta fonte.';
  return '<div class="stat"><span>'+esc(label)+'</span><strong class="'+cls+'">'+state+'</strong><small>'+esc(detail)+'</small></div>';
 }).join('');
}

function localDate(v){if(!v)return 'Pendente';if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v.split('-').reverse().join('/');const d=new Date(v);return isNaN(d)?v:d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});}
function initSimulation(){
 simBase=extrasBaseTable().map(t=>({...t}));
 simGames=Object.keys(data.rounds).map(Number).filter(r=>r>extrasBaseRound()).sort((a,b)=>a-b).flatMap(r=>rnd(r).matches.map(m=>({...m,r,key:r+'-'+m.home,final:extrasFinalMatch(m,r)})));
 renderSimulation();
}
function outcome(t,h,a){t.j++;t.w+=+(h>a);t.d+=+(h===a);t.l+=+(h<a);t.points+=h>a?3:h===a?1:0;if(t.gd!=null)t.gd+=h-a;if(t.gf!=null)t.gf+=h;}
function simulate(overrides={},assume=false,until=extrasTotalRounds()){
 const table=simBase.map(t=>({...t})),lookup=Object.fromEntries(table.map(t=>[t.team,t]));let missing=0,done=0;
 const played=cbfRankingMatches(data,extrasBaseRound()),zero=!!$('simAssumeCards')?.checked;
 for(const m of simGames.filter(m=>m.r<=until)){const s=m.final?[m.h,m.a]:overrides[m.key]||simInputs[m.key]||(assume?[0,0]:null);if(!s||s.length!==2||!s.every(n=>Number.isInteger(n)&&n>=0)){missing++;continue;}if(!lookup[m.home]||!lookup[m.away])continue;outcome(lookup[m.home],s[0],s[1]);outcome(lookup[m.away],s[1],s[0]);cbfAddCards(lookup[m.home],m,'home',zero&&!m.final);cbfAddCards(lookup[m.away],m,'away',zero&&!m.final);played.push({...m,h:s[0],a:s[1],conflict:false});done++;}
 const ranked=cbfRank(table,played),result=ranked.table.map(t=>({...t,low:t.position,high:t.positionEnd,display:t.position===t.positionEnd?String(t.position):t.position+'–'+t.positionEnd}));
 return {table:result,v:result.find(t=>t.team==='Vasco'),missing,done,eight:result[7],z:result[extrasRelegationStart()-1],ties:ranked.ties};
}
function renderSimulation(){
 const baseRound=extrasBaseRound(),remain=simGames.filter(m=>!m.final), perRound=teams.length/2, expected=(extrasTotalRounds()-baseRound)*perRound, full=simGames.length===expected&&Array.from({length:extrasTotalRounds()-baseRound},(_,i)=>baseRound+i+1).every(r=>{const g=simGames.filter(m=>m.r===r);return g.length===perRound&&new Set(g.flatMap(m=>[m.home,m.away])).size===teams.length;});
 $('simStatus').textContent='Base R'+baseRound+extrasBaseNote()+'. '+(baseRound===extrasTotalRounds()?'Campeonato encerrado.':full?'Agenda completa: '+remain.length+' partidas ainda sem resultado confirmado.':'Agenda incompleta: não é possível garantir classificação final.');
 $('simMatches').innerHTML=simGames.map(m=>{const s=m.final?[m.h,m.a]:simInputs[m.key]||['',''];return '<div class="simMatch"><span class="sub">R'+m.r+'</span><b>'+esc(m.home)+'</b><div class="scoreInputs"><input type="number" min="0" max="99" step="1" inputmode="numeric" aria-label="Gols '+esc(m.home)+'" data-key="'+esc(m.key)+'" data-side="0" value="'+s[0]+'" '+(m.final?'disabled':'')+'><span>×</span><input type="number" min="0" max="99" step="1" inputmode="numeric" aria-label="Gols '+esc(m.away)+'" data-key="'+esc(m.key)+'" data-side="1" value="'+s[1]+'" '+(m.final?'disabled':'')+'></div><b>'+esc(m.away)+'</b><span class="sub">'+(m.final?(Number(data.season)===2026&&m.consensus<2?'Encerrado · em validação':'Encerrado'):portalDateHTML(portalMatchRaw(m)))+'</span></div>'}).join('')||'<p>Não há partidas pendentes.</p>';
 $('simMatches').querySelectorAll('input:not(:disabled)').forEach(el=>el.addEventListener('input',()=>{const pair=[...$('simMatches').querySelectorAll('input')].filter(e=>e.dataset.key===el.dataset.key);const vals=pair.map(e=>e.value===''?null:Number(e.value));if(vals.every(v=>Number.isInteger(v)&&v>=0&&v<=99))simInputs[el.dataset.key]=vals;else delete simInputs[el.dataset.key];renderSimResults(full);}));
 renderSimResults(full);
}
function renderSimResults(full){
 const x=simulate(),v=x.v,finished=full&&x.missing===0,baseByTeam=new Map(simBase.map(t=>[t.team,t]));
 const label=finished?'Projeção completa':'Simulação parcial';
 const z=x.table[extrasRelegationStart()-1],eight=x.table[7];
 $('simKpi').innerHTML=stat('Pontos do Vasco',v.points,'Com placares preenchidos')+stat('Posição simulada',v.display+'º',finished?'Projeção com todos os jogos':'Somente os placares preenchidos')+stat('Aproveitamento',pct(v),v.j+' jogos considerados')+stat('Distância G-8 / Z-4',eight&&z?delta(v.points-eight.points)+' / '+delta(v.points-z.points):'—','Pontos sobre 8º / '+extrasRelegationStart()+'º');
 const total=simGames.length;
 $('simTableNote').textContent=label+' · '+x.done+'/'+total+' jogos considerados'+(x.missing?' · '+x.missing+' sem placar, não contabilizados':'')+(!full?' · agenda incompleta':'')+(x.ties?.length?' · '+x.ties.map(t=>t.teams.join(' / ')+': '+t.reason).join('; '):'')+($('simAssumeCards')?.checked?' · hipótese de zero cartões novos':'')+' · não é a classificação oficial.';
 $('simTable').innerHTML=x.table.map(t=>{
  const base=baseByTeam.get(t.team),gain=base?t.points-base.points:0,move=base&&!(base.positionEnd>base.position)&&t.low===t.high?base.position-t.low:null;
  const movement=move==null?'—':move===0?'0':move>0?'▲ '+move:'▼ '+Math.abs(move);
  return '<tr class="'+(t.team==='Vasco'?'vasco ':'')+(t.high<=8?'top8':t.low>=extrasRelegationStart()?'z4':'')+'"><td>'+t.display+'º</td><td class="team">'+esc(t.team)+'</td><td class="'+(move>0?'up':move<0?'down':'')+'">'+movement+'</td><td><b>'+t.points+'</b>'+(gain>0?'<span class="sim-gain">+'+gain+'</span>':'')+'</td><td>'+t.j+'</td><td>'+t.w+'</td><td>'+t.d+'</td><td>'+t.l+'</td><td>'+delta(t.gd)+'</td><td>'+fmt(t.gf)+'</td><td>'+cbfCardDisplay(t,'ca')+'</td><td>'+cbfCardDisplay(t,'cv')+'</td><td>'+pct(t)+'</td></tr>';
 }).join('');
 const vascoRemaining=simGames.filter(m=>!m.final&&!simInputs[m.key]&&(m.home==='Vasco'||m.away==='Vasco')).length;
 $('simRange').textContent='Pontuação final possível nos jogos do Vasco ainda sem escolha: '+v.points+' a '+(v.points+3*vascoRemaining)+' pontos. '+(finished?'Projeção hipotética, não classificação oficial.':'Classificação parcial: os jogos sem placar não foram contabilizados.');
 renderSupport(full);
}
function supportMatrix(base,games,goal,inputs={}){
 const pending=games.filter(m=>!m.final),round=Math.min(...pending.map(m=>m.r)),scope=pending.length<=10?games:games.filter(m=>m.r<=round);
 const open=scope.filter(m=>!m.final);if(!open.length||open.length>10)return null;
 const names=base.map(t=>t.team),idx=new Map(names.map((n,i)=>[n,i])),v=idx.get('Vasco'),cutoff=goal==='z4'?names.length-4:({g4:4,g6:6,g8:8}[goal]||8);
 if(v==null||base.some(t=>!Number.isFinite(t.points)||!Number.isFinite(t.w))||scope.some(m=>!idx.has(m.home)||!idx.has(m.away)))return null;
 const pts=base.map(t=>t.points),wins=base.map(t=>t.w),picks=Array(open.length).fill(0);
 const apply=(m,o,sign)=>{const a=idx.get(m.home),b=idx.get(m.away);if(o===0){pts[a]+=3*sign;wins[a]+=sign;}else if(o===2){pts[b]+=3*sign;wins[b]+=sign;}else{pts[a]+=sign;pts[b]+=sign;}};
 for(const m of scope.filter(m=>m.final))apply(m,m.h>m.a?0:m.h===m.a?1:2,1);
 const own=open.map((m,i)=>({m,i})).filter(x=>x.m.home==='Vasco'||x.m.away==='Vasco').map(({m,i})=>{const s=inputs[m.key];return {i,wanted:Array.isArray(s)&&s.length===2&&s.every(Number.isInteger)?(s[0]>s[1]?0:s[0]===s[1]?1:2):m.home==='Vasco'?0:2};});
 const stats=open.map(()=>Array.from({length:3},()=>({n:0,sure:0,possible:0})));
 const effects=open.map(()=>[new Map(),new Map(),new Map()]);
 function visit(k){
  if(k<open.length){for(let o=0;o<3;o++){picks[k]=o;apply(open[k],o,1);visit(k+1);apply(open[k],o,-1);}return;}
  let better=0,tied=0;for(let i=0;i<names.length;i++){if(i===v)continue;if(pts[i]>pts[v]||pts[i]===pts[v]&&wins[i]>wins[v])better++;else if(pts[i]===pts[v]&&wins[i]===wins[v])tied++;}
  const sure=better+tied+1<=cutoff,possible=better+1<=cutoff,level=sure?2:possible?1:0;
  for(let i=0;i<open.length;i++){if(!own.every(o=>o.i===i||picks[o.i]===o.wanted))continue;const s=stats[i][picks[i]];s.n++;s.sure+=+sure;s.possible+=+possible;const key=picks.slice(0,i).join('')+picks.slice(i+1).join('');effects[i][picks[i]].set(key,level);}
 }
 visit(0);
 const result=open.map((m,i)=>{const s=stats[i],e=effects[i],dom=(a,b)=>{let strict=false;for(const [key,val] of e[a]){const other=e[b].get(key);if(other===undefined||val<other)return false;if(val>other)strict=true;}return strict;};const best=[0,1,2].filter(a=>![0,1,2].some(b=>b!==a&&dom(b,a)));const neutral=[1,2].every(a=>e[0].size===e[a].size&&[...e[0]].every(([key,val])=>e[a].get(key)===val));return {m,stats:s,best,neutral};});
 return {result,scopeRound:scope.at(-1)?.r,seasonComplete:scope.length===games.length,own,cutoff,combinations:3**open.length};
}

let supportMatrixCache=null;
function renderSupport(full){
 const root=$('supportList');if(!full){root.innerHTML='<p>Agenda incompleta; recomendações suspensas.</p>';return;}
 if(!simGames.some(m=>!m.final)){root.innerHTML='<p>Não há mais jogos pendentes.</p>';return;}
 const goal=$('simGoal').value,ownInputs=Object.fromEntries(simGames.filter(m=>m.home==='Vasco'||m.away==='Vasco').map(m=>[m.key,simInputs[m.key]]));
 const key=JSON.stringify([goal,simBase.map(t=>[t.team,t.points,t.w]),simGames.map(m=>[m.key,m.final,m.h,m.a]),ownInputs]);
 if(supportMatrixCache?.key===key&&root.innerHTML===supportMatrixCache.html)return;
 const matrix=supportMatrix(simBase,simGames,goal,ownInputs);if(!matrix){root.innerHTML='<p>Dados insuficientes para testar todos os cenários do recorte. Recomendações suspensas.</p>';return;}
 const target=goal==='z4'?'evitar Z-4':'G-'+matrix.cutoff;
 const note='<p class="sub">Teste exaustivo: '+matrix.combinations.toLocaleString('pt-BR')+' combinações de vitória, empate e derrota '+(matrix.seasonComplete?'até o fim do campeonato':'até a próxima rodada (R'+matrix.scopeRound+'); não é projeção final')+'. Objetivo: '+esc(target)+'. '+(matrix.own.length?'Outros jogos avaliados considerando o resultado escolhido para o Vasco; sem escolha, vitória do Vasco.':'Resultados encerrados preservados.')+' Empates em pontos e vitórias dependem dos demais critérios da CBF; mostramos possibilidade, não garantia. Contagens não são probabilidades.</p>';
 const html=note+matrix.result.map(({m,stats,best,neutral})=>{
 const labels=['Vitória de '+m.home,'Empate','Vitória de '+m.away],isOwn=m.home==='Vasco'||m.away==='Vasco';
 const impossible=stats.every(s=>s.possible===0),already=stats.every(s=>s.sure===s.n);
 const tone=neutral?'neutral':best.length>1?'multiple':best[0]===1?'draw':'win';
 const rec=neutral?(impossible?'Indiferente — objetivo impossível neste recorte':already?'Indiferente — objetivo garantido':'Indiferente para '+target):best.map(i=>labels[i]).join(' ou ');
 const detail=stats.map((s,i)=>labels[i]+': '+s.sure.toLocaleString('pt-BR')+'/'+s.n.toLocaleString('pt-BR')+' garantidos'+(s.possible>s.sure?' · '+(s.possible-s.sure).toLocaleString('pt-BR')+' dependem de desempate':'')).join(' | ');
 return '<div class="supportItem support-'+tone+'"><div><span class="sub">R'+m.r+' · '+esc(m.home)+' × '+esc(m.away)+'</span><strong class="supportRecommendation support-'+tone+'"><span class="supportSymbol" aria-hidden="true">'+({win:'✓',draw:'=',multiple:'↔',neutral:'–'})[tone]+'</span> '+esc(rec)+'</strong><small class="sub" style="display:block;margin-top:4px">'+esc(isOwn?'Resultado do próprio Vasco':neutral?'Nenhuma diferença no objetivo entre os três resultados':'Resultados favoráveis na comparação dos demais cenários')+'</small><details class="sub" style="margin-top:5px"><summary>Combinações verificadas</summary><p>'+esc(detail)+'</p></details></div></div>';
 }).join('');
 root.innerHTML=html;supportMatrixCache={key,html};
}

function renderSplits(){
 const mode=$('splitMode').value;

 const closed=extrasClosedRounds();
 const rounds=
  mode==='last5'?closed.slice(-5):
  mode==='last10'?closed.slice(-10):
  mode==='first'?closed.filter(r=>r<=extrasTotalRounds()/2):
  mode==='second'?closed.filter(r=>r>extrasTotalRounds()/2):
  closed;

 const rows=teams.map(team=>({
  team,j:0,points:0,w:0,d:0,l:0,
  gf:0,ga:0,gd:0
 }));

 const byTeam=new Map(rows.map(t=>[t.team,t]));
 let full=rounds.length>0,valid=0;

 const add=(t,gf,ga)=>{
  outcome(t,gf,ga);
  t.ga+=ga;
 };

 for(const r of rounds){
  const seen=new Set();
  const matches=rnd(r)?.matches||[];

  if(matches.length!==teams.length/2)full=false;

  for(const m of matches){
   if(!byTeam.has(m.home)||
      !byTeam.has(m.away)||
      m.home===m.away||
      seen.has(m.home)||
      seen.has(m.away)||
      !Number.isInteger(m.h)||
      !Number.isInteger(m.a)||
      m.h<0||m.a<0||m.conflict||!extrasFinalMatch(m,r)){
    full=false;
    continue;
   }

   seen.add(m.home);
   seen.add(m.away);
   valid++;

   if(mode!=='away')add(byTeam.get(m.home),m.h,m.a);
   if(mode!=='home')add(byTeam.get(m.away),m.a,m.h);
  }

  if(seen.size!==teams.length)full=false;
 }

 rows.sort((a,b)=>
  b.points-a.points||
  b.w-a.w||
  b.gd-a.gd||
  b.gf-a.gf||
  a.team.localeCompare(b.team,'pt-BR')
 );

 const header=$('splitTable').closest('table').tHead.rows[0];

 if(!Array.from(header.cells).some(c=>c.textContent.trim()==='GP')){
  const sg=Array.from(header.cells).find(c=>c.textContent.trim()==='SG');

  if(sg){
   for(const name of ['GP','GC']){
    const th=document.createElement('th');
    th.textContent=name;
    header.insertBefore(th,sg);
   }
  }
 }

 const period=rounds.length?
  'R'+rounds[0]+' a R'+rounds.at(-1):
  'Recorte ainda não disputado';

 $('splitNote').textContent=period+
  ' — Estatísticas calculadas jogo a jogo. '+
  (full?'Todos os placares disponíveis.':
   'ATENÇÃO: cobertura parcial de placares.')+
  ' Partidas computadas: '+valid+
  (rounds.some(r=>!chartProjection(r).official)?'. Inclui rodadas encerradas com classificação ainda em validação':'')+
  '. Desempates: pontos, vitórias, SG e GP.';

 $('splitTable').innerHTML=rows.map((t,i)=>
  '<tr class="'+(t.team==='Vasco'?'vasco':'')+'">'+
  '<td>'+(full?i+1:'—')+'</td>'+
  '<td class="team">'+esc(t.team)+'</td>'+
  '<td>'+t.j+'</td>'+
  '<td>'+t.points+'</td>'+
  '<td>'+t.w+'</td>'+
  '<td>'+t.d+'</td>'+
  '<td>'+t.l+'</td>'+
  '<td>'+t.gf+'</td>'+
  '<td>'+t.ga+'</td>'+
  '<td>'+delta(t.gd)+'</td>'+
  '<td>'+pct(t)+'</td></tr>'
 ).join('');
}

function seasonRecords(){
 const v=extrasBaseVasco(),ms=seasonGames(dashboardYear),goals=ms.length===v.j?{gf:ms.reduce((s,m)=>s+m.gf,0),ga:ms.reduce((s,m)=>s+m.ga,0)}:{};
 const meta=data.seasonRecords?.[dashboardYear]||{};return {...(data.seasonRecords||{}),[dashboardYear]:{...meta,...v,...goals,position:Number(data.season)===2026?v.position:(meta.position||v.position),clubs:meta.clubs||teams.length,relegated:meta.relegated||4,total:extrasTotalRounds(),provisional:!extrasBaseProjection().official,status:extrasBaseRound()===extrasTotalRounds()&&extrasBaseProjection().official?(Number(data.season)===2026?(v.position>=extrasRelegationStart()?'relegated':'complete'):(meta.status||'complete')):'partial'}};
}
function historicalSeries(records){
 const hist=Object.fromEntries(Object.entries(data.historical||{}).map(([y,rows])=>[y,{...rows}]));
 hist[dashboardYear]=Object.fromEntries(extrasClosedRounds().filter(r=>r<=extrasBaseRound()).flatMap(r=>{const t=chartClub(r,'Vasco');return t?[[r,[chartPositionValue(t),t.points]]]:[];}));
 for(const [year,t] of Object.entries(records)){(hist[year]??={})[t.j]=[t.positionEnd>t.position?null:t.position,t.points];}
 return hist;
}
function historicalYears(records){
 const value=$('histYear').value;
 const all=Object.keys(records).map(Number).sort((a,b)=>a-b);
 if(value==='all')return all;
 if(value==='recent')return all.filter(y=>y>=2023);
 if(value==='relegations')return all.filter(y=>records[y].status==='relegated'||y===dashboardYear);
 if(value==='custom'){
  let a=Number($('histYearA').value),b=Number($('histYearB').value);
  if(!records[a])a=all.at(-2);if(!records[b]||b===a)b=all.find(y=>y!==a)??a;
  return [...new Set([a,b])].filter(y=>records[y]).sort((x,y)=>x-y);
 }
 return [Number(value),dashboardYear].filter((y,i,a)=>a.indexOf(y)===i&&records[y]);
}
function historyPercent(pts,j){return pts==null||!j?'—':(100*pts/(3*j)).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';}
function renderSeasonSummary(records,hist){
 const seasons=Object.entries(records).sort((a,b)=>Number(b[0])-Number(a[0]));
 const closed=seasons.filter(([y,t])=>t.status!=='partial');
 const totalJ=seasons.reduce((s,[y,t])=>s+t.j,0),totalP=seasons.reduce((s,[y,t])=>s+t.points,0);
 const best=[...closed].sort((a,b)=>b[1].points/b[1].j-a[1].points/a[1].j)[0],worst=[...closed].sort((a,b)=>a[1].points/a[1].j-b[1].points/b[1].j)[0];
 $('historyOverview').innerHTML=stat('Participações',seasons.length,'Série A desde 2003')+stat('Jogos disputados',totalJ,totalP+' pontos somados')+stat('Aproveitamento geral',historyPercent(totalP,totalJ),'Ponderado pelo número de jogos')+stat('Rebaixamentos',closed.filter(([y,t])=>t.status==='relegated').length,'Temporadas encerradas')+stat('Melhor campanha',best[0]+' · '+best[1].position+'º',historyPercent(best[1].points,best[1].j),'up')+stat('Pior campanha',worst[0]+' · '+worst[1].position+'º',historyPercent(worst[1].points,worst[1].j),'down');
 const filter=$('seasonFilter').value;
 const items=filter==='relegated'?seasons.filter(([y,t])=>t.status==='relegated'):filter==='top10'?seasons.filter(([y,t])=>t.position<=10&&t.status!=='partial'):seasons;
 $('seasonTable').innerHTML=items.map(([y,t])=>'<tr class="'+(Number(y)===dashboardYear?'vasco':t.status==='relegated'?'historicalRelegated':'')+'"><td><b>'+y+'</b></td><td>'+t.clubs+'</td><td>'+t.j+'/'+t.total+'</td><td>'+t.relegated+' (Z-'+t.relegated+')</td><td>'+rankText(t)+'</td><td><b>'+t.points+'</b></td><td>'+t.w+'</td><td>'+t.d+'</td><td>'+t.l+'</td><td>'+fmt(t.gf)+'</td><td>'+fmt(t.ga)+'</td><td>'+delta(t.gd)+'</td><td>'+historyPercent(t.points,t.j)+'</td><td class="'+(t.status==='relegated'?'down':t.status==='partial'?'warning':'up')+'">'+(t.status==='relegated'?'Rebaixado':t.status==='partial'?(t.provisional?'Em validação':'Em andamento'):t.position===2?'Vice-campeão':t.position===1?'Campeão':'Permaneceu')+'</td><td>'+Object.keys(hist[y]||{}).filter(r=>hist[y][r]?.[1]!=null).length+'/'+t.j+'</td></tr>').join('');
}
function drawHistoricalAnnual(records,years,metric){
 const c=$('historicalChart'),ctx=c.getContext('2d');c.width=1600;c.height=850;ctx.fillStyle='#111317';ctx.fillRect(0,0,1600,850);
 const values=years.map(yr=>{const t=records[yr];return metric==='position'?t.position:metric==='aprov'?100*t.points/(3*t.j):t.points;});
 const limit=metric==='position'?Math.max(...years.map(y=>records[y].clubs)):metric==='aprov'?100:Math.max(80,Math.ceil(Math.max(...values)/10)*10);
 const step=1440/years.length,x=i=>90+step*(i+.5),y=v=>metric==='position'?135+(v-1)/(limit-1)*525:660-v/limit*525;
 const txt=(s,a,b,size=20,color='#b9c0ca',align='left')=>{ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillText(s,a,b);};
 txt('VASCAÍNO 1898 / HISTÓRICO',90,45,22,'#f05a68');txt(metric==='position'?'Classificação de cada temporada':metric==='aprov'?'Aproveitamento por temporada':'Pontuação por temporada',90,95,37,'#fff');
 const ticks=metric==='position'?Array.from({length:limit},(_,i)=>i+1):[0,1,2,3,4,5].map(i=>i*limit/5);
 for(const t of ticks){ctx.strokeStyle='#343740';ctx.beginPath();ctx.moveTo(85,y(t));ctx.lineTo(1530,y(t));ctx.stroke();txt(String(Math.round(t))+(metric==='aprov'?'%':''),30,y(t)+6,18);}
 years.forEach((yr,i)=>{const t=records[yr],v=values[i],xx=x(i),yy=y(v),color=t.status==='partial'?'#ffc876':t.status==='relegated'?'#f07887':yr===dashboardYear?'#fff':'#77c6a4';
 ctx.fillStyle=color;if(metric==='position'){ctx.beginPath();ctx.arc(xx,yy,10,0,Math.PI*2);ctx.fill();}else{const w=Math.min(95,step*.66);ctx.fillRect(xx-w/2,yy,w,660-yy);}
 txt(metric==='position'?v+'º':metric==='aprov'?v.toFixed(1).replace('.',',')+'%':String(v),xx,yy-13,years.length>12?15:21,color,'center');txt(String(yr),xx,702,years.length>12?17:21,'#ddd','center');txt(t.j+'/'+t.total,xx,729,15,'#aeb7c5','center');});
 txt('Verde: permaneceu · Vermelho: rebaixado · Amarelo: em andamento',90,778,21,'#d2d7e0');
 txt('J / total abaixo de cada ano. Pontos e posição finais; temporada selecionada conforme a última rodada encerrada.',90,820,18);
}
function renderHistorical(){
 const records=seasonRecords(),allYears=Object.keys(records).map(Number).sort((a,b)=>a-b);
 const custom=$('histYear').value==='custom',labelA=$('histYearALabel'),labelB=$('histYearBLabel'),selectA=$('histYearA'),selectB=$('histYearB');
 const oldA=Number(selectA.value)||2025,oldB=Number(selectB.value)||dashboardYear;
 const yearOptions=allYears.map(y=>'<option value="'+y+'">'+y+'</option>').join('');
 selectA.innerHTML=yearOptions;selectB.innerHTML=yearOptions;
 selectA.value=String(records[oldA]?oldA:(allYears.at(-2)??allYears[0]));
 selectB.value=String(records[oldB]&&oldB!==Number(selectA.value)?oldB:(allYears.filter(y=>y!==Number(selectA.value)).at(-1)??Number(selectA.value)));
 labelA.hidden=!custom;labelB.hidden=!custom;
 const hist=historicalSeries(records),years=historicalYears(records);
 if(!years.length)return;
 const maxRound=Math.max(...years.map(y=>records[y].total)),maxClubs=Math.max(...years.map(y=>records[y].clubs));
 const roundSelect=$('histRound'),old=roundSelect.value||'final';
 roundSelect.innerHTML='<option value="final">Última disponível</option>'+Array.from({length:maxRound},(_,i)=>'<option value="'+(i+1)+'">R'+(i+1)+'</option>').join('');
 roundSelect.value=old==='final'?'final':String(Math.min(maxRound,Number(old)||30));
 const annualMode=$('histView').value==='annual',finalMode=annualMode||roundSelect.value==='final',rs=Number(roundSelect.value);roundSelect.disabled=false;
 const metric=$('histMetric').value;
 $('histTable').innerHTML=years.map(y=>{const a=records[y],r=finalMode?a.j:rs,t=hist[y]?.[r];return '<tr class="'+(y===dashboardYear?'vasco':a.status==='relegated'?'historicalRelegated':'')+'"><td>'+y+'</td><td>'+a.clubs+'</td><td>'+r+'/'+a.total+'</td><td>'+a.relegated+'</td><td>'+(t?.[0]==null?'—':t[0]+'º')+'</td><td>'+fmt(t?.[1])+'</td><td>'+historyPercent(t?.[1],r)+'</td><td>'+(!t||t[1]==null?'Sem registro':t[0]==null?'Pontos disponíveis':'Pontos e posição')+'</td></tr>'}).join('');
 if(annualMode){drawHistoricalAnnual(records,years,metric);$('histCoverage').textContent='Resumo de todas as campanhas selecionadas, sem depender da cobertura por rodada.';renderSeasonSummary(records,hist);return;}
 const value=(t,r)=>metric==='position'?t?.[0]:metric==='aprov'?(t?.[1]==null?null:t[1]*100/(3*r)):t?.[1];
 const series=years.map((yr,i)=>({yr,rows:Object.entries(hist[yr]||{}).map(([r,t])=>[+r,value(t,+r)]).filter(([r,v])=>v!=null&&Number.isFinite(v)).sort((a,b)=>a[0]-b[0]),color:yr===dashboardYear?'#ffffff':({2023:'#e2ae5e',2024:'#69bde5',2025:'#70dca4'}[yr]||'hsl('+((i*137.508+25)%360)+' 72% 70%)')}));
 const maxValue=metric==='position'?maxClubs:metric==='aprov'?100:Math.max(75,Math.ceil(Math.max(0,...series.flatMap(s=>s.rows.map(t=>t[1])))/10)*10);
 const c=$('historicalChart'),ctx=c.getContext('2d'),legendRows=Math.ceil(years.length/8),H=810+legendRows*33;c.width=1600;c.height=H;ctx.fillStyle='#111317';ctx.fillRect(0,0,1600,H);
 const x=r=>90+(r-1)/(maxRound-1)*1440,y=v=>metric==='position'?130+(v-1)/(maxClubs-1)*550:680-v/maxValue*550;
 const txt=(s,a,b,size=20,color='#aaa')=>{ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.fillText(s,a,b)};
 txt('VASCAÍNO 1898 / HISTÓRICO',90,45,22,'#f05a68');txt(metric==='position'?'Comparação por posição':metric==='aprov'?'Comparação por aproveitamento (%)':'Comparação por pontos',90,93,38,'#fff');
 const ticks=metric==='position'?Array.from({length:maxClubs},(_,i)=>i+1):metric==='aprov'?[0,20,40,60,80,100]:Array.from({length:6},(_,i)=>maxValue*i/5);
 for(const v of ticks){ctx.strokeStyle='#343740';ctx.beginPath();ctx.moveTo(85,y(v));ctx.lineTo(1530,y(v));ctx.stroke();txt(String(Math.round(v))+(metric==='aprov'?'%':''),20,y(v)+6,18);}
 for(const r of new Set([1,5,10,15,20,25,30,35,...(maxRound>38?[40]:[]),maxRound]))txt('R'+r,x(r)-15,715,18);
 if(!finalMode){ctx.strokeStyle='#e13245';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(x(rs),130);ctx.lineTo(x(rs),680);ctx.stroke();ctx.setLineDash([]);}
 for(const s of series){ctx.strokeStyle=s.color;ctx.lineWidth=s.yr===dashboardYear?5:2.5;ctx.beginPath();let prev=null;for(const [r,v] of s.rows){if(prev===r-1)ctx.lineTo(x(r),y(v));else ctx.moveTo(x(r),y(v));prev=r;}ctx.stroke();for(const [r,v] of s.rows){ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(x(r),y(v),years.length>8?3.5:5,0,Math.PI*2);ctx.fill();}}
 series.forEach((s,i)=>txt(String(s.yr),90+(i%8)*182,765+Math.floor(i/8)*33,23,s.color));
 txt('Rodada nominal. Pontos isolados = registros disponíveis; sem interpolação. Temporadas encerradas: posição final com decisões oficiais.',90,H-22,17);
 $('histCoverage').textContent=years.map(yr=>{const t=records[yr],h=hist[yr]||{},n=Object.values(h).filter(v=>v?.[1]!=null).length,p=Object.values(h).filter(v=>v?.[0]!=null).length;return yr+': '+n+'/'+t.j+' pontos · '+p+'/'+t.j+' posições';}).join(' | ');
 renderSeasonSummary(records,hist);
}
let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));


/* Projeções independentes do simulador manual. */
const projectionTargets=[['G4',4],['G6',6],['G8',8],['Z4',17]];
function pendingModel(){
 const baseRound=extrasBaseRound(),base=extrasBaseTable(), remaining=simGames.filter(m=>!m.final), names=new Set(base.map(t=>t.team));
 const perRound=names.size/2,total=extrasTotalRounds();const valid=names.size>=20&&names.size%2===0&&base.every(t=>t.j===baseRound&&Number.isFinite(t.points)&&Number.isFinite(t.w)&&Number.isFinite(t.gd))&&simGames.length===(total-baseRound)*perRound&&Array.from({length:total-baseRound},(_,i)=>baseRound+i+1).every(r=>{const g=simGames.filter(m=>m.r===r);return g.length===perRound&&new Set(g.flatMap(m=>[m.home,m.away])).size===names.size&&g.every(m=>names.has(m.home)&&names.has(m.away)&&m.home!==m.away);});
 if(!valid)return null;
 const table=base.map(t=>({...t})), lookup=Object.fromEntries(table.map((t,i)=>[t.team,i]));
 for(const m of simGames.filter(m=>m.final)){outcome(table[lookup[m.home]],m.h,m.a);outcome(table[lookup[m.away]],m.a,m.h);}
 const fixtures=remaining.map(m=>{const h=lookup[m.home],a=lookup[m.away],diff=base[h].points/base[h].j-base[a].points/base[a].j;return {...m,hi:h,ai:a,lh:1.35*Math.exp(.30*diff),la:1.05*Math.exp(-.30*diff)}});
 return {table,fixtures,vi:lookup.Vasco,played:cbfRankingMatches(data,baseRound).concat(simGames.filter(m=>m.final))};
}
function seededRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function poisson(lambda,random){const lim=Math.exp(-lambda);let p=1,k=0;do{k++;p*=random();}while(p>lim);return k-1;}
function rankBounds(table,vi,played=[]){const v=table[vi];let better=0;const tied=[v];for(let i=0;i<table.length;i++){if(i===vi)continue;const t=table[i],c=t.points-v.points||t.w-v.w||t.gd-v.gd||(Number.isFinite(t.gf)&&Number.isFinite(v.gf)?t.gf-v.gf:0);if(c>0)better++;else if(c===0)tied.push(t);}if(tied.length===1)return [better+1,better+1];const ranking=cbfRank(tied,played,false),r=ranking.table.find(t=>t.team===v.team);return [better+r.position,better+r.positionEnd];}
function pointBounds(model,ownChoices){
 const {table,fixtures,vi}=model,lo=table.map(t=>t.points),hi=[...lo];let ix=0;
 for(const m of fixtures){const own=m.hi===vi||m.ai===vi;if(own&&ownChoices){const n=ownChoices[ix++],hr=m.hi===vi?n:n===3?0:n===0?3:1;const ar=hr===3?0:hr===0?3:1;lo[m.hi]+=hr;hi[m.hi]+=hr;lo[m.ai]+=ar;hi[m.ai]+=ar;}else{hi[m.hi]+=3;hi[m.ai]+=3;}}
 let best=1,worst=1;for(let i=0;i<lo.length;i++)if(i!==vi){if(lo[i]>hi[vi])best++;if(hi[i]>=lo[vi])worst++;}
 return {best,worst,min:lo[vi],max:hi[vi]};
}
function ownPointCases(model){
 const n=model.fixtures.filter(m=>m.hi===model.vi||m.ai===model.vi).length;
 if(n>6)return [];const all={};
 function rec(a){if(a.length<n){for(const v of [0,1,3])rec([...a,v]);return}const p=a.reduce((x,y)=>x+y,0),b=pointBounds(model,a);if(!all[p])all[p]={gain:p,final:b.min,best:b.best,worst:b.worst};else{all[p].best=Math.min(all[p].best,b.best);all[p].worst=Math.max(all[p].worst,b.worst);}}
 rec([]);return Object.values(all).sort((a,b)=>a.gain-b.gain);
}
function calculateProjection(model,n=20000,seed=1898){
 const rng=seededRandom(seed),{table,fixtures,vi}=model,counts=projectionTargets.map(()=>[0,0]),groups={},rankCounts=Array(table.length).fill(0);let avg=0;
 for(let i=0;i<n;i++){
 const rows=table.map(t=>({team:t.team,points:t.points,w:t.w,gd:t.gd,gf:t.gf})),hypothetical=[];
 for(const m of fixtures){const h=poisson(m.lh,rng),a=poisson(m.la,rng),x=rows[m.hi],y=rows[m.ai];x.points+=h>a?3:h===a?1:0;y.points+=a>h?3:a===h?1:0;x.w+=+(h>a);y.w+=+(a>h);x.gd+=h-a;y.gd+=a-h;if(Number.isFinite(x.gf))x.gf+=h;if(Number.isFinite(y.gf))y.gf+=a;hypothetical.push({home:m.home,away:m.away,h,a});}
 const [lo,hi]=fixtures.length===0?[table[vi].position,table[vi].positionEnd||table[vi].position]:rankBounds(rows,vi,(model.played||[]).concat(hypothetical)),pts=rows[vi].points,gain=pts-table[vi].points;avg+=pts;rankCounts[lo-1]++;const g=groups[gain]??={n:0,counts:projectionTargets.map(()=>[0,0])};g.n++;
 projectionTargets.forEach(([label,k],j)=>{const certain=label==='Z4'?lo>=k:hi<=k,possible=label==='Z4'?hi>=k:lo<=k;counts[j][0]+=+certain;counts[j][1]+=+possible;g.counts[j][0]+=+certain;g.counts[j][1]+=+possible;});
 }
 return {n,counts,groups,avg:avg/n,rankCounts};
}
function estimateText(c,n){if(!n)return '—';const p=x=>x===0?'0% (na amostra)':x===n?'100% (na amostra)':x/n<.001?'<0,1%':(100*x/n).toFixed(1).replace('.',',')+'%';return c[0]===c[1]?p(c[0]):p(c[0])+' – '+p(c[1]);}
function renderProjection(){
 const model=pendingModel();
 if(!model){$('probStatus').textContent='Agenda ou classificação incompleta. Estimativas suspensas até a validação.';$('probCards').innerHTML='';$('probMinimum').innerHTML='';$('probCases').innerHTML='<tr><td colspan="7">Dados insuficientes.</td></tr>';return;}
 const b=pointBounds(model),cases=ownPointCases(model),r=calculateProjection(model);
 if(extrasBaseRound()===extrasTotalRounds()){const v=extrasBaseVasco();b.best=v.position;b.worst=v.positionEnd||v.position;for(const c of cases){c.best=b.best;c.worst=b.worst;}}
 $('probStatus').textContent='Base R'+extrasBaseRound()+extrasBaseNote()+' · '+(extrasBaseRound()===extrasTotalRounds()?'Temporada encerrada: placares observados.':model.fixtures.length+' jogos a simular · '+r.n.toLocaleString('pt-BR')+' cenários independentes. Placares encerrados preservados.');
 $('probCards').innerHTML=projectionTargets.map(([label,k],i)=>{const impossible=label==='Z4'?b.worst<k:b.best>k,guaranteed=label==='Z4'?b.best>=k:b.worst<=k;return stat(label==='Z4'?'Risco de Z4':'Chance de '+label,impossible?'0%':guaranteed?'100%':estimateText(r.counts[i],r.n),impossible?'Impossível pelos pontos':guaranteed?'Garantido pelos pontos':extrasBaseRound()===extrasTotalRounds()?'Resultado observado':'Estimativa do modelo',label==='Z4'?(impossible?'up':'warning'):impossible?'':'up')}).join('')+stat('Pontos finais possíveis',b.min+'–'+b.max,'Mínimo e máximo pelos jogos restantes')+stat('Pontos finais médios',fmt(r.avg),'Média dos cenários simulados');
 $('probMinimum').innerHTML=projectionTargets.map(([label,k],i)=>{const possible=cases.find(c=>label==='Z4'?c.best<k:c.best<=k),guaranteed=cases.find(c=>label==='Z4'?c.worst<k:c.worst<=k),sample=cases.find(c=>r.groups[c.gain]&&(label==='Z4'?r.groups[c.gain].counts[i][0]<r.groups[c.gain].n:r.groups[c.gain].counts[i][1]>0));return '<div class="stat"><span>'+esc(label==='Z4'?'Evitar Z4':'Buscar '+label)+'</span><strong>'+(!cases.length?'—':!possible?'Impossível':sample?sample.gain+' pts':'Sem cenário na amostra')+'</strong><small>'+(!cases.length?'Detalhamento indisponível':!possible?'Nem o limite otimista permite':('Menor ganho observado na amostra. '+(guaranteed?'Garantia por pontos: '+guaranteed.gain+' pts.':'Sem garantia demonstrada pelos limites de pontos.')) )+'</small></div>'}).join('');
 $('probCases').innerHTML=cases.map(c=>{const sample=r.groups[c.gain];return '<tr><td>'+c.gain+'</td><td><b>'+c.final+'</b></td><td>'+c.best+'º–'+c.worst+'º</td>'+projectionTargets.map(([label,k],j)=>{const impossible=label==='Z4'?c.worst<k:c.best>k,guaranteed=label==='Z4'?c.best>=k:c.worst<=k;return '<td class="'+(impossible?'':'up')+'">'+(impossible?'0%':guaranteed?'100%':sample?estimateText(sample.counts[j],sample.n):'—')+'</td>'}).join('')+'</tr>';}).join('')||'<tr><td colspan="7">Detalhamento por pontos disponível quando faltarem até seis jogos do Vasco.</td></tr>';
}
function seasonGames(year){
 if(+year!==dashboardYear)return data.historicalMatches?.[year]||[];
 return extrasClosedRounds().filter(r=>r<=extrasBaseRound()).flatMap(r=>{const m=rnd(r).matches.find(m=>m.home==='Vasco'||m.away==='Vasco');if(!m||!extrasFinalMatch(m,r))return [];const home=m.home==='Vasco';return [{r,opponent:home?m.away:m.home,home,gf:home?m.h:m.a,ga:home?m.a:m.h,date:portalMatchRaw(m)}];});
}
function matchPoints(m){return m.gf>m.ga?3:m.gf===m.ga?1:0;}
function calculateRecords(records){
 const valid=Object.entries(records).filter(([y,t])=>t.status!=='partial'), best=(score,min=false)=>valid.filter(([y,t])=>Number.isFinite(score(t))).sort((a,b)=>(min?1:-1)*(score(a[1])-score(b[1])))[0];
 const metrics=[['Melhor aproveitamento',best(t=>t.points/t.j),t=>historyPercent(t.points,t.j)],['Mais pontos',best(t=>t.points),t=>t.points+' pts'],['Melhor ataque (média)',best(t=>t.gf/t.j),t=>fmt(t.gf/t.j)+' gols/jogo'],['Melhor defesa (média)',best(t=>t.ga/t.j,true),t=>fmt(t.ga/t.j)+' gols sofridos/jogo'],['Mais vitórias',best(t=>t.w),t=>t.w+' vitórias']];
 const streaks={invicta:{n:0},vitórias:{n:0},semVencer:{n:0}},turns={first:{rate:-1},second:{rate:-1}};
 for(const [y,t] of Object.entries(records)){
 const ms=seasonGames(y);if(ms.length!==t.j)continue;let cur={invicta:0,vitórias:0,semVencer:0};
 for(const m of ms){const p=matchPoints(m);for(const [k,cond] of Object.entries({invicta:p>0,vitórias:p===3,semVencer:p<3})){cur[k]=cond?cur[k]+1:0;if(cur[k]>streaks[k].n)streaks[k]={n:cur[k],year:y,from:m.r-cur[k]+1,to:m.r};}}
 const half=t.total/2;
 for(const [key,a,b] of [['first',1,half],['second',half+1,t.total]]){const games=ms.filter(m=>m.r>=a&&m.r<=b);if(games.length!==half)continue;const pts=games.reduce((s,m)=>s+matchPoints(m),0),rate=pts/(3*half);if(rate>turns[key].rate)turns[key]={year:y,pts,j:half,rate};}
 }
 return {metrics,streaks,turns};
}
function renderRecords(){
 const r=calculateRecords(seasonRecords());
 $('recordCards').innerHTML=r.metrics.map(([label,[y,t],format])=>stat(label,format(t),'Temporada '+y)).join('')+Object.entries(r.streaks).map(([k,t])=>stat(({invicta:'Maior invencibilidade',vitórias:'Maior série de vitórias',semVencer:'Maior série sem vencer'})[k],t.n+' jogos',t.year+' · R'+t.from+' a R'+t.to,k==='semVencer'?'down':'up')).join('')+Object.entries(r.turns).filter(([k,t])=>t.year).map(([k,t])=>stat(k==='first'?'Melhor primeiro turno':'Melhor segundo turno',historyPercent(t.pts,t.j),t.year+' · '+t.pts+' pontos')).join('');
}
function formatArchiveDate(value){
 if(!value)return '—';
 const raw=String(value).trim();
 const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
 if(iso)return iso[3]+'/'+iso[2]+'/'+iso[1]+(iso[4]?' '+iso[4]:'');
 return raw;
}
function renderSeasonCenter(){
 const y=+$('archiveYear').value,records=seasonRecords(),t=records[y],games=seasonGames(y);
 if(!t){$('archiveCards').innerHTML=stat('Temporada '+y,'Aguardando','Calendário e resultados oficiais');$('archiveMatches').innerHTML='<tr><td colspan="7">Temporada ainda não iniciada nesta base. Nenhum resultado fictício.</td></tr>';$('archiveStatus').textContent='Temporada reservada. Aguardando fonte e calendário confirmados.';return;}
 $('archiveCards').innerHTML=stat('Posição',rankText(t),t.provisional?'Classificação provisória':t.status==='partial'?'Parcial':'Classificação final')+stat('Pontos',t.points,t.j+'/'+t.total+' jogos')+stat('Aproveitamento',historyPercent(t.points,t.j),t.clubs+' clubes · '+t.relegated+' rebaixados')+stat('V / E / D',t.w+' / '+t.d+' / '+t.l,'Campanha')+stat('Gols',fmt(t.gf)+' / '+fmt(t.ga),'Marcados / sofridos');
 let pts=0;$('archiveMatches').innerHTML=games.map(m=>{const p=matchPoints(m);pts+=p;return '<tr><td>'+m.r+'</td><td class="team">'+esc(m.opponent)+'</td><td>'+portalDateHTML(m.date)+'</td><td>'+(m.home?'Casa':'Fora')+'</td><td>'+m.gf+' × '+m.ga+'</td><td class="'+(p===3?'up':p===0?'down':'')+'">'+(p===3?'V':p===1?'E':'D')+'</td><td>'+pts+'</td></tr>';}).join('')||'<tr><td colspan="7">Placares não disponíveis.</td></tr>';
 $('archiveStatus').textContent=games.length+'/'+t.j+' placares carregados. '+(y===dashboardYear?'Base de rodadas encerradas'+extrasBaseNote()+'.':y===2025?'Fonte: NETVASCO; rodadas nominais.':'Fonte: Brasileirão Dataset; rodadas nominais, não ordem cronológica.')+(games.length!==t.j?' Pontos acumulados da tabela podem estar incompletos.':'');
}
/* SOCIAL_RECENT_START */
function socialRecentGames(base,year,limit){
 if(Number(base?.season)!==Number(year))return [];
 const unique=new Map();
 for(const [r,round] of Object.entries(base.rounds||{})){
  for(const m of round.matches||[]){
   const home=m.home==='Vasco',away=m.away==='Vasco';
   if(!home&&!away||m.conflict||!Number.isInteger(m.h)||!Number.isInteger(m.a)||m.h<0||m.a<0)continue;
   if(!(m.status==='complete'||(!m.status&&round.status==='complete')))continue;
   const date=portalMatchRaw(m),p=portalDateParts(date);
   if(!p)continue;
   const key=[r,m.home,m.away].join('|');
   unique.set(key,{r:Number(r),opponent:home?m.away:m.home,home,gf:home?m.h:m.a,ga:home?m.a:m.h,date:p.date,sort:p.sort});
  }
 }
 return [...unique.values()].sort((a,b)=>a.sort-b.sort||a.r-b.r).slice(-limit);
}
function socialRecentStats(rows){
 const games=rows.length,points=rows.reduce((s,m)=>s+(m.gf>m.ga?3:m.gf===m.ga?1:0),0),gf=rows.reduce((s,m)=>s+m.gf,0),ga=rows.reduce((s,m)=>s+m.ga,0);
 return {games,points,gf:games?gf:null,ga:games?ga:null,rate:games?100*points/(3*games):null};
}
function socialRecentPercent(rate){return rate===null?'—':rate.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';}
/* SOCIAL_RECENT_END */
function drawSocial(){
 const c=$('socialCanvas'),ctx=c.getContext('2d'),wide=$('socialFormat').value==='wide',type=$('socialType').value,isForm=type==='form'||type==='form10',limit=type==='form10'?10:5,rows=isForm?socialRecentGames(data,dashboardYear,limit):[],recent=isForm?socialRecentStats(rows):null,v=isForm?null:extrasBaseVasco();const W=wide?1920:1080,H=wide?1080:1350;c.width=W;c.height=H;
 const img=socialPhoto;ctx.fillStyle='#111317';ctx.fillRect(0,0,W,H);if(img?.complete&&img.naturalWidth){const scale=Math.max(W/img.naturalWidth,H*.46/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;ctx.save();ctx.beginPath();ctx.rect(0,0,W,H*.46);ctx.clip();ctx.filter="none";ctx.drawImage(img,(W-w)/2,(H*.46-h)*.78,w,h);ctx.filter="none";ctx.restore();}
 const gradient=ctx.createLinearGradient(0,0,0,H*.55);gradient.addColorStop(0,'rgba(8,9,11,.12)');gradient.addColorStop(.7,'rgba(8,9,11,.64)');gradient.addColorStop(1,'#111317');ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H*.55);
 const pad=wide?110:65;const txt=(s,x,y,size,color='#fff',weight=700)=>{ctx.font=weight+' '+size+'px system-ui';ctx.fillStyle=color;ctx.fillText(String(s),x,y);};
 txt('✠  VASCAÍNO 1898',pad,92,wide?44:37,'#fff',800);ctx.fillStyle='#e13245';ctx.fillRect(pad,118,130,7);
 txt('BRASILEIRÃO '+dashboardYear+(isForm?'  /  FORMA RECENTE':'  /  R'+extrasBaseRound()),pad,185,wide?42:29,'#ff929e');
 $('socialSample').textContent=isForm?(rows.length?rows.length+' de '+limit+' jogos · ordem cronológica: '+rows.map(m=>'R'+m.r+' '+m.opponent).join(' · ')+' | Aproveitamento: '+socialRecentPercent(recent.rate)+' · Gols pró: '+recent.gf+' · Gols contra: '+recent.ga:'Nenhum jogo encerrado com data confirmada nesta temporada.'):'';
 if(type==='summary'){txt(rankText(v)+' LUGAR',pad,H*.36,wide?112:90);txt(v.points+' PONTOS',pad,H*.47,wide?100:82);const vals=[['VITÓRIAS',v.w,'#70dca4'],['EMPATES',v.d,'#ffc876'],['DERROTAS',v.l,'#ff7888'],['APROVEITAMENTO',pct(v),null]];vals.forEach(([a,b,color],i)=>{const x=pad+(i%2)*(W-2*pad)/2,y=H*.59+Math.floor(i/2)*H*.125;txt(a,x,y,wide?30:24,color||'#b9c0ca',600);txt(b,x,y+H*.06,wide?62:55,color||'#fff');});}
 else if(type==='distance'){txt('A DISTÂNCIA DOS GRUPOS',pad,H*.32,wide?82:45);[[4,'G4'],[6,'G6'],[8,'G8'],[extrasRelegationStart(),'Z'+relegatedCount()]].forEach(([p,label],i)=>{const x=extrasBasePosition(p),d=x?v.points-x.points:null,px=pad+(i%2)*(W-pad*2)/2,py=H*.48+Math.floor(i/2)*H*.20;txt(label,px,py,wide?42:36,'#b9c0ca');txt(d==null?'—':delta(d)+' pts',px,py+H*.075,wide?75:62,d==null?'#b9c0ca':d>=0?'#70dca4':'#ffc876');txt(x?x.team+' · '+x.points+' pts':'Posição em validação',px,py+H*.11,wide?27:22,'#b9c0ca',500);});}
 else{const dense=limit===10;txt('ÚLTIMOS '+limit+' JOGOS',pad,H*.27,wide?72:54);txt(rows.length+' de '+limit+' jogos encerrados · ordem por data real',pad,H*.32,wide?28:24,'#b9c0ca',500);if(!rows.length)txt('Aguardando jogos encerrados',pad,H*.49,wide?52:39,'#b9c0ca');rows.forEach((m,i)=>{const y=H*(dense?.365:.38)+i*H*(dense?.035:.069),color=m.gf>m.ga?'#70dca4':m.gf<m.ga?'#ff7888':'#ffc876';txt(m.date.slice(0,5)+' · R'+m.r+' · '+m.opponent,pad,y,dense?(wide?29:26):(wide?38:32),'#e2e5ea',600);txt(m.gf+' × '+m.ga,W*.72,y,dense?(wide?34:30):(wide?50:42),color);txt(m.home?'C':'F',W*.88,y,dense?23:28,'#b9c0ca',600);});
 const metrics=[['APROVEITAMENTO',socialRecentPercent(recent.rate),'#70dca4'],['GOLS PRÓ',recent.gf??'—','#e2e5ea'],['GOLS CONTRA',recent.ga??'—','#e2e5ea']];
 const col=(W-2*pad)/3,top=H*.715,bottom=H*.875;ctx.fillStyle='#1c2027';ctx.fillRect(pad,top,W-2*pad,bottom-top);ctx.fillStyle='#e13245';ctx.fillRect(pad,top,W-2*pad,4);
 metrics.forEach(([label,value,color],idx)=>{const x=pad+col*idx+col/2;ctx.textAlign='center';txt(label,x,H*.755,wide?27:22,'#b9c0ca',700);txt(value,x,H*.812,wide?55:43,recent.games?color:'#b9c0ca',800);if(idx===0&&recent.games)txt(recent.points+' / '+(recent.games*3)+' pts',x,H*.85,wide?23:20,'#b9c0ca',500);ctx.textAlign='left';});}
 txt(isForm?'Placar: Vasco × adversário · C = casa / F = fora':'Rodadas encerradas'+extrasBaseNote(),pad,H-102,wide?29:22,'#afb6c2',500);txt('Base '+(data.updated||'—'),pad,H-72,wide?29:22,'#afb6c2',500);txt('vascaino-arch.github.io/vasco-brasileirao-2026',pad,H-32,wide?24:19,'#afb6c2',500);
}
let socialPhoto=null;
function initNewFeatures(){
 $('projectionRun').onclick=renderProjection;renderProjection();renderRecords();
 $('archiveYear').innerHTML=[...new Set([...Object.keys(seasonRecords()),String(activeSeason),String(activeSeason+1)])].sort((a,b)=>+b-+a).map(y=>'<option value="'+y+'">'+y+(!seasonRecords()[y]?' (aguardando)':'')+'</option>').join('');$('archiveYear').value=String(dashboardYear);
 const historyOptions=[['all','Todas as participações'],['recent','Desde 2023'],['relegations','Rebaixamentos × '+dashboardYear],['custom','Escolha livre · comparar dois anos'],...Object.keys(seasonRecords()).sort((a,b)=>+b-+a).map(y=>[y,y==dashboardYear?y:y+' × '+dashboardYear])];opts($('histYear'),historyOptions);$('archiveYear').onchange=renderSeasonCenter;$('histYearA').onchange=renderHistorical;$('histYearB').onchange=renderHistorical;renderSeasonCenter();renderHistorical();
 initSocialArts(false);
}

function initSocialArts(preseason=false){
 const type=$('socialType');
 for(const opt of type.options)if(opt.value==='summary'||opt.value==='distance')opt.disabled=preseason;
 if(preseason&&type.selectedOptions[0]?.disabled)type.value='form';
 if(!socialPhoto){socialPhoto=new Image();socialPhoto.onload=drawSocial;socialPhoto.src="./sao-januario-aerea.jpg";}
 type.onchange=drawSocial;$('socialFormat').onchange=drawSocial;
 $('socialDownload').onclick=()=>{drawSocial();dl($('socialCanvas').toDataURL('image/png'),'vascaino1898-'+dashboardYear+'-'+type.value+'.png');};
 drawSocial();
}
