/* Vascaíno 1898 — módulos de análise. Não altera resultados oficiais. */
let simGames=[], simBase=[], simInputs={}, crestImages={};
const code=n=>({"Vasco":"VAS","Atlético-MG":"CAM","Athletico-PR":"CAP","Bragantino":"RBB","Corinthians":"COR","Coritiba":"CFC","Fluminense":"FLU","Flamengo":"FLA","Cruzeiro":"CRU","Chapecoense":"CHA","Botafogo":"BOT","Bahia":"BAH","Grêmio":"GRE","Internacional":"INT","Mirassol":"MIR","Palmeiras":"PAL","Remo":"REM","Santos":"SAN","São Paulo":"SAO","Vitória":"VIT"}[n]||n.slice(0,3).toUpperCase());
function initExtras(){
 const nav=$('quicknav');nav.hidden=false;
 $('simGoal').onchange=renderSimulation;
 $('simReset').onclick=()=>{simInputs={};renderSimulation()};
 $('simDraw').onclick=()=>{simGames.filter(m=>!m.final).forEach(m=>simInputs[m.key]=[0,0]);renderSimulation()};
 $('simWin').onclick=()=>{simGames.filter(m=>!m.final&&(m.home==='Vasco'||m.away==='Vasco')).forEach(m=>simInputs[m.key]=m.home==='Vasco'?[1,0]:[0,1]);renderSimulation()};
 $('splitMode').onchange=renderSplits;
 $('histYear').onchange=renderHistorical;
 $('histRound').onchange=renderHistorical;
 $('histMetric').onchange=renderHistorical;
 $('histView').onchange=renderHistorical;
 $('seasonFilter').onchange=()=>{const r=seasonRecords();renderSeasonSummary(r,historicalSeries(r));};
 $('histPng').onclick=()=>dl($('historicalChart').toDataURL('image/png'),'vascaino1898-historico.png');
 $('crestToggle').onchange=()=>draw($('chart'),1920,1080);
 for(const [name,src] of Object.entries(data.crests||{})){if(!/^data:image\/(png|webp|jpeg);base64,/.test(src))continue; const img=new Image(); img.onload=()=>{crestImages[name]=img;if($('crestToggle').checked)draw($('chart'),1920,1080)};img.src=src;}
 initSimulation();renderSplits();renderHistorical();
 $('health').innerHTML=stat('Última tentativa',localDate(data.checked),'Checagem agendada a cada 10 min')+stat('Último dado validado',localDate(data.lastVerified),'Fonte e consistência')+stat('Rodada encerrada',latest+'/38','Histórico preservado')+stat('Validação cruzada',data.crossVerifiedThrough?'R'+data.crossVerifiedThrough:'Pendente',data.crossVerifiedThrough?'Rodada com 10 placares cruzados':'Não confirmada');
 $('healthDetail').textContent=data.sync||'Sem tentativa registrada.';
 $('install').onclick=()=>{if(installPrompt){installPrompt.prompt();}else $('installHint').hidden=false;};
}
function localDate(v){if(!v)return 'Pendente';if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v.split('-').reverse().join('/');const d=new Date(v);return isNaN(d)?v:d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});}
function initSimulation(){
 simBase=rnd(latest).table.map(t=>({...t}));
 simGames=Object.keys(data.rounds).map(Number).filter(r=>r>latest).sort((a,b)=>a-b).flatMap(r=>rnd(r).matches.map(m=>({...m,r,key:r+'-'+m.home,final:Number.isInteger(m.h)&&Number.isInteger(m.a)})));
 renderSimulation();
}
function outcome(t,h,a){t.j++;t.w+=+(h>a);t.d+=+(h===a);t.l+=+(h<a);t.points+=h>a?3:h===a?1:0;if(t.gd!=null)t.gd+=h-a;if(t.gf!=null)t.gf+=h;}
function simulate(overrides={},assume=false,until=38){
 const table=simBase.map(t=>({...t})), lookup=Object.fromEntries(table.map(t=>[t.team,t]));let missing=0,done=0;
 for(const m of simGames.filter(m=>m.r<=until)){const s=m.final?[m.h,m.a]:overrides[m.key]||simInputs[m.key]||(assume?[0,0]:null);if(!s||!s.every(Number.isInteger)){missing++;continue;}if(!lookup[m.home]||!lookup[m.away])continue;outcome(lookup[m.home],s[0],s[1]);outcome(lookup[m.away],s[1],s[0]);done++;}
 table.sort((a,b)=>b.points-a.points||b.w-a.w||(b.gd??0)-(a.gd??0)||a.team.localeCompare(b.team,'pt-BR'));
 const tie=(a,b)=>a.points===b.points&&a.w===b.w&&(a.gd==null||b.gd==null||a.gd===b.gd);
 table.forEach((t,i)=>{let lo=i,hi=i;while(lo>0&&tie(t,table[lo-1]))lo--;while(hi<table.length-1&&tie(t,table[hi+1]))hi++;t.low=lo+1;t.high=hi+1;t.display=lo===hi?String(lo+1):String(lo+1)+'–'+String(hi+1);});
 return {table,v:lookup.Vasco,missing,done,eight:table[7],z:table[16]};
}
function renderSimulation(){
 const remain=simGames.filter(m=>!m.final), expected=(38-latest)*10, full=simGames.length===expected&&Array.from(new Set(simGames.map(m=>m.r))).every(r=>{const g=simGames.filter(m=>m.r===r);return g.length===10&&new Set(g.flatMap(m=>[m.home,m.away])).size===20;});
 $('simStatus').textContent=latest===38?'Campeonato encerrado.':full?'Agenda completa: '+remain.length+' partidas ainda sem resultado confirmado.':'Agenda incompleta: não é possível garantir classificação final.';
 $('simMatches').innerHTML=simGames.map(m=>{const s=m.final?[m.h,m.a]:simInputs[m.key]||['',''];return '<div class="simMatch"><span class="sub">R'+m.r+'</span><b>'+esc(m.home)+'</b><div class="scoreInputs"><input type="number" min="0" max="99" step="1" inputmode="numeric" aria-label="Gols '+esc(m.home)+'" data-key="'+esc(m.key)+'" data-side="0" value="'+s[0]+'" '+(m.final?'disabled':'')+'><span>×</span><input type="number" min="0" max="99" step="1" inputmode="numeric" aria-label="Gols '+esc(m.away)+'" data-key="'+esc(m.key)+'" data-side="1" value="'+s[1]+'" '+(m.final?'disabled':'')+'></div><b>'+esc(m.away)+'</b><span class="sub">'+(m.final?'Confirmado':esc(m.date||'Simular'))+'</span></div>'}).join('')||'<p>Não há partidas pendentes.</p>';
 $('simMatches').querySelectorAll('input:not(:disabled)').forEach(el=>el.addEventListener('input',()=>{const pair=[...$('simMatches').querySelectorAll('input')].filter(e=>e.dataset.key===el.dataset.key);const vals=pair.map(e=>e.value===''?null:Number(e.value));if(vals.every(v=>Number.isInteger(v)&&v>=0&&v<=99))simInputs[el.dataset.key]=vals;else delete simInputs[el.dataset.key];renderSimResults(full);}));
 renderSimResults(full);
}
function renderSimResults(full){
 const x=simulate(),v=x.v,finished=full&&x.missing===0;
 $('simKpi').innerHTML=stat('Pontos do Vasco',v.points,'Com placares preenchidos')+stat('Posição projetada',finished?v.display+'º':'—',finished?'Faixa se desempate desconhecido':'Preencha todos os jogos')+stat('Aproveitamento',pct(v),v.j+' jogos considerados')+stat('Distância G-8 / Z-4',finished?delta(v.points-x.eight.points)+' / '+delta(v.points-x.z.points):'—','Pontos sobre 8º / 17º');
 $('simTable').innerHTML=finished?x.table.map(t=>'<tr class="'+(t.team==='Vasco'?'vasco ':'')+(t.high<=8?'top8':t.low>=17?'z4':'')+'"><td>'+t.display+'º</td><td class="team">'+esc(t.team)+'</td><td>'+t.points+'</td><td>'+t.w+'</td><td>'+delta(t.gd)+'</td><td>'+t.j+'</td></tr>').join(''):'<tr><td colspan="6">Faltam '+x.missing+' placares da agenda disponível. Use os atalhos ou preencha cada jogo.</td></tr>';
 const vascoRemaining=simGames.filter(m=>!m.final&&!simInputs[m.key]&&(m.home==='Vasco'||m.away==='Vasco')).length;
 $('simRange').textContent='Pontuação final possível nos jogos do Vasco ainda sem escolha: '+v.points+' a '+(v.points+3*vascoRemaining)+' pontos. '+(finished?'Projeção hipotética, não classificação oficial.':'');
 renderSupport(full);
}
function renderSupport(full){
 if(!full){$('supportList').innerHTML='<p>Agenda incompleta; recomendações suspensas.</p>';return;}
 const goal=$('simGoal').value, target=({g4:4,g6:6,g8:8,z4:17})[goal]||8, cutoff=goal==='z4'?16:target, label=goal==='z4'?'Z-4':'G-'+target;
 const margin=x=>x.v.points-x.table[target-1].points;
 const metric=x=>[x.v.high<=cutoff?1:0,margin(x),-x.v.high];
 const cmp=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return b[i]-a[i];return 0;};
 const pending=simGames.filter(m=>!m.final);
 $('supportList').innerHTML=pending.map(m=>{const scenarios=[[1,0],[0,0],[0,1]].map((s,i)=>{const x=simulate({[m.key]:s},true);return {s,x,label:i===0?'Vitória de '+m.home:i===1?'Empate':'Vitória de '+m.away,k:metric(x)}}).sort((a,b)=>cmp(a.k,b.k));const best=scenarios[0],same=scenarios.filter(s=>cmp(best.k,s.k)===0);
 const tone=same.length===3?'neutral':same.length===2?'multiple':same[0].s[0]===same[0].s[1]?'draw':'win';
 return '<div class="supportItem support-'+tone+'"><div><span class="sub">R'+m.r+' · '+esc(m.home)+' × '+esc(m.away)+'</span><strong class="supportRecommendation support-'+tone+'"><span class="supportSymbol" aria-hidden="true">'+({win:'✓',draw:'=',multiple:'↔',neutral:'–'})[tone]+'</span> '+esc(same.length===3?'Indiferente neste cenário':same.map(s=>s.label).join(' ou '))+'</strong></div><span class="sub">Vasco: '+best.x.v.display+'º, '+best.x.v.points+' pts · '+esc('dif. '+label)+' '+delta(margin(best.x))+'</span></div>'}).join('')||'<p>Não há mais jogos pendentes.</p>';
}
function renderSplits(){
 const mode=$('splitMode').value;
 let a=1,b=latest;if(mode==='last5')a=Math.max(1,b-4);if(mode==='last10')a=Math.max(1,b-9);if(mode==='first')b=Math.min(19,latest);if(mode==='second')a=20;
 let rows=[];const matchMode=mode==='home'||mode==='away';
 if(matchMode){
  rows=teams.map(n=>{const t={team:n,j:0,points:0,w:0,d:0,l:0,gf:0,gd:0};for(const r of complete){for(const m of rnd(r).matches){if(!Number.isInteger(m.h)||!Number.isInteger(m.a))continue;if(mode==='home'&&m.home===n)outcome(t,m.h,m.a);if(mode==='away'&&m.away===n)outcome(t,m.a,m.h);}}return t});
 }else if(a<=b){rows=rnd(b).table.map(t=>{const prev=rnd(a-1)?.table.find(u=>u.team===t.team)||{points:0,j:0,w:0,d:0,l:0,gd:0};return {team:t.team,points:t.points-prev.points,j:t.j-prev.j,w:t.w-prev.w,d:t.d-prev.d,l:t.l-prev.l,gd:t.gd!=null&&prev.gd!=null?t.gd-prev.gd:null}});}
 const allScores=complete.every(r=>rnd(r).matches.filter(m=>Number.isInteger(m.h)&&Number.isInteger(m.a)).length===10);
 rows.sort((a,b)=>b.points-a.points||b.w-a.w||(b.gd??0)-(a.gd??0)||a.team.localeCompare(b.team,'pt-BR'));
 $('splitNote').textContent=matchMode?(allScores?'Todos os placares da base disponíveis.':'Vasco: campanha disponível. Outros clubes: cobertura parcial; ordem não representa ranking oficial por mando.'):a<=b?'R'+a+' a R'+b+' — pontos e V/E/D pela diferença de snapshots. Desempates podem estar incompletos.':'Recorte ainda não disputado.';
 $('splitTable').innerHTML=rows.map((t,i)=>'<tr class="'+(t.team==='Vasco'?'vasco':'')+'"><td>'+(matchMode&&!allScores?'—':i+1)+'</td><td class="team">'+esc(t.team)+'</td><td>'+t.j+'</td><td>'+t.points+'</td><td>'+t.w+'</td><td>'+t.d+'</td><td>'+t.l+'</td><td>'+delta(t.gd)+'</td><td>'+pct(t)+'</td></tr>').join('');
}
function seasonRecords(){
 const v=vas(latest);
 return {...(data.seasonRecords||{}),2026:{...v,clubs:20,relegated:4,total:38,status:latest===38?(v.position>=17?'relegated':'complete'):'partial'}};
}
function historicalSeries(records){
 const hist=Object.fromEntries(Object.entries(data.historical||{}).map(([y,rows])=>[y,{...rows}]));
 hist[2026]=Object.fromEntries(complete.map(r=>[r,[vas(r).position,vas(r).points]]));
 for(const [year,t] of Object.entries(records)){(hist[year]??={})[t.j]=[t.position,t.points];}
 return hist;
}
function historicalYears(records){
 const value=$('histYear').value;
 const all=Object.keys(records).map(Number).sort((a,b)=>a-b);
 if(value==='all')return all;
 if(value==='recent')return all.filter(y=>y>=2023);
 if(value==='relegations')return all.filter(y=>records[y].status==='relegated'||y===2026);
 return [Number(value),2026].filter((y,i,a)=>a.indexOf(y)===i&&records[y]);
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
 $('seasonTable').innerHTML=items.map(([y,t])=>'<tr class="'+(y==='2026'?'vasco':t.status==='relegated'?'historicalRelegated':'')+'"><td><b>'+y+'</b></td><td>'+t.clubs+'</td><td>'+t.j+'/'+t.total+'</td><td>'+t.relegated+' (Z-'+t.relegated+')</td><td>'+t.position+'º</td><td><b>'+t.points+'</b></td><td>'+t.w+'</td><td>'+t.d+'</td><td>'+t.l+'</td><td>'+fmt(t.gf)+'</td><td>'+fmt(t.ga)+'</td><td>'+delta(t.gd)+'</td><td>'+historyPercent(t.points,t.j)+'</td><td class="'+(t.status==='relegated'?'down':t.status==='partial'?'warning':'up')+'">'+(t.status==='relegated'?'Rebaixado':t.status==='partial'?'Em andamento':t.position===2?'Vice-campeão':t.position===1?'Campeão':'Permaneceu')+'</td><td>'+Object.keys(hist[y]||{}).filter(r=>hist[y][r]?.[1]!=null).length+'/'+t.j+'</td></tr>').join('');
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
 years.forEach((yr,i)=>{const t=records[yr],v=values[i],xx=x(i),yy=y(v),color=t.status==='partial'?'#ffc876':t.status==='relegated'?'#f07887':yr===2026?'#fff':'#77c6a4';
 ctx.fillStyle=color;if(metric==='position'){ctx.beginPath();ctx.arc(xx,yy,10,0,Math.PI*2);ctx.fill();}else{const w=Math.min(95,step*.66);ctx.fillRect(xx-w/2,yy,w,660-yy);}
 txt(metric==='position'?v+'º':metric==='aprov'?v.toFixed(1).replace('.',',')+'%':String(v),xx,yy-13,years.length>12?15:21,color,'center');txt(String(yr),xx,702,years.length>12?17:21,'#ddd','center');txt(t.j+'/'+t.total,xx,729,15,'#aeb7c5','center');});
 txt('Verde: permaneceu · Vermelho: rebaixado · Amarelo: em andamento',90,778,21,'#d2d7e0');
 txt('J / total abaixo de cada ano. Pontos e posição finais; 2026 conforme a última rodada encerrada.',90,820,18);
}
function renderHistorical(){
 const records=seasonRecords(),hist=historicalSeries(records),years=historicalYears(records);
 if(!years.length)return;
 const maxRound=Math.max(...years.map(y=>records[y].total)),maxClubs=Math.max(...years.map(y=>records[y].clubs));
 const roundSelect=$('histRound'),old=roundSelect.value||'30';
 roundSelect.innerHTML='<option value="final">Última disponível</option>'+Array.from({length:maxRound},(_,i)=>'<option value="'+(i+1)+'">R'+(i+1)+'</option>').join('');
 roundSelect.value=old==='final'?'final':String(Math.min(maxRound,Number(old)||30));const annualMode=$('histView').value==='annual',finalMode=annualMode||roundSelect.value==='final',rs=Number(roundSelect.value);roundSelect.disabled=annualMode;
 const metric=$('histMetric').value;
 $('histTable').innerHTML=years.map(y=>{const a=records[y],r=finalMode?a.j:rs,t=hist[y]?.[r];return '<tr class="'+(y===2026?'vasco':a.status==='relegated'?'historicalRelegated':'')+'"><td>'+y+'</td><td>'+a.clubs+'</td><td>'+r+'/'+a.total+'</td><td>'+a.relegated+'</td><td>'+(t?.[0]==null?'—':t[0]+'º')+'</td><td>'+fmt(t?.[1])+'</td><td>'+historyPercent(t?.[1],r)+'</td><td>'+(!t||t[1]==null?'Sem registro':t[0]==null?'Pontos disponíveis':'Pontos e posição')+'</td></tr>'}).join('');
 if(annualMode){drawHistoricalAnnual(records,years,metric);$('histCoverage').textContent='Resumo de todas as campanhas selecionadas, sem depender da cobertura por rodada.';renderSeasonSummary(records,hist);return;}
 const value=(t,r)=>metric==='position'?t?.[0]:metric==='aprov'?(t?.[1]==null?null:t[1]*100/(3*r)):t?.[1];
 const series=years.map((yr,i)=>({yr,rows:Object.entries(hist[yr]||{}).map(([r,t])=>[+r,value(t,+r)]).filter(([r,v])=>v!=null&&Number.isFinite(v)).sort((a,b)=>a[0]-b[0]),color:yr===2026?'#ffffff':({2023:'#e2ae5e',2024:'#69bde5',2025:'#70dca4'}[yr]||'hsl('+((i*137.508+25)%360)+' 72% 70%)')}));
 const maxValue=metric==='position'?maxClubs:metric==='aprov'?100:Math.max(75,Math.ceil(Math.max(0,...series.flatMap(s=>s.rows.map(t=>t[1])))/10)*10);
 const c=$('historicalChart'),ctx=c.getContext('2d'),legendRows=Math.ceil(years.length/8),H=810+legendRows*33;c.width=1600;c.height=H;ctx.fillStyle='#111317';ctx.fillRect(0,0,1600,H);
 const x=r=>90+(r-1)/(maxRound-1)*1440,y=v=>metric==='position'?130+(v-1)/(maxClubs-1)*550:680-v/maxValue*550;
 const txt=(s,a,b,size=20,color='#aaa')=>{ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.fillText(s,a,b)};
 txt('VASCAÍNO 1898 / HISTÓRICO',90,45,22,'#f05a68');txt(metric==='position'?'Comparação por posição':metric==='aprov'?'Comparação por aproveitamento (%)':'Comparação por pontos',90,93,38,'#fff');
 const ticks=metric==='position'?Array.from({length:maxClubs},(_,i)=>i+1):metric==='aprov'?[0,20,40,60,80,100]:Array.from({length:6},(_,i)=>maxValue*i/5);
 for(const v of ticks){ctx.strokeStyle='#343740';ctx.beginPath();ctx.moveTo(85,y(v));ctx.lineTo(1530,y(v));ctx.stroke();txt(String(Math.round(v))+(metric==='aprov'?'%':''),20,y(v)+6,18);}
 for(const r of new Set([1,5,10,15,20,25,30,35,...(maxRound>38?[40]:[]),maxRound]))txt('R'+r,x(r)-15,715,18);
 if(!finalMode){ctx.strokeStyle='#e13245';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(x(rs),130);ctx.lineTo(x(rs),680);ctx.stroke();ctx.setLineDash([]);}
 for(const s of series){ctx.strokeStyle=s.color;ctx.lineWidth=s.yr===2026?5:2.5;ctx.beginPath();let prev=null;for(const [r,v] of s.rows){if(prev===r-1)ctx.lineTo(x(r),y(v));else ctx.moveTo(x(r),y(v));prev=r;}ctx.stroke();for(const [r,v] of s.rows){ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(x(r),y(v),years.length>8?3.5:5,0,Math.PI*2);ctx.fill();}}
 series.forEach((s,i)=>txt(String(s.yr),90+(i%8)*182,765+Math.floor(i/8)*33,23,s.color));
 txt('Rodada nominal. Pontos isolados = registros disponíveis; sem interpolação. Temporadas encerradas: posição final com decisões oficiais.',90,H-22,17);
 $('histCoverage').textContent=years.map(yr=>{const t=records[yr],h=hist[yr]||{},n=Object.values(h).filter(v=>v?.[1]!=null).length,p=Object.values(h).filter(v=>v?.[0]!=null).length;return yr+': '+n+'/'+t.j+' pontos · '+p+'/'+t.j+' posições';}).join(' | ');
 renderSeasonSummary(records,hist);
}
let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
