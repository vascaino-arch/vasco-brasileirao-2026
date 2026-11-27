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
const historicalMilestones={
 2023:{19:[18,16],28:[17,30],30:[18,31],38:[15,45]},
 2024:{19:[11,26],28:[9,36],30:[10,40],38:[10,50]},
 2025:{19:[16,19],28:[9,36],30:[8,42],38:[14,45]},
 2011:{19:[4,35],30:[2,54],38:[2,69]},
 2017:{19:[12,24],28:[8,39],30:[8,43],38:[7,56]},
 2019:{19:[12,23],28:[11,38],30:[11,39],38:[12,49]},
 2020:{30:[14,33],38:[17,41]}
};
function renderHistorical(){
 const year=$('histYear').value, rs=+($('histRound').value),metric=$('histMetric').value;
 const current=Object.fromEntries(complete.map(r=>[r,[vas(r).position,vas(r).points]]));
 const hist={...historicalMilestones,2026:current};for(const [y,rows] of Object.entries(data.historical||{})){hist[y]={...hist[y],...rows};}
 const years=year==='all'?[2023,2024,2025,2026]:[Number(year),2026].filter((y,i,a)=>a.indexOf(y)===i);
 $('histTable').innerHTML=years.map(y=>{const t=hist[y]?.[rs];return '<tr class="'+(y===2026?'vasco':'')+'"><td>'+y+'</td><td>'+(t?.[0]==null?'—':t[0]+'º')+'</td><td>'+fmt(t?.[1])+'</td><td>'+(t?.[1]==null?'—':fmt(t[1]/(3*rs)*100)+'%')+'</td></tr>'}).join('');
 const c=$('historicalChart'),ctx=c.getContext('2d');c.width=1600;c.height=820;ctx.fillStyle='#111317';ctx.fillRect(0,0,1600,820);const x=r=>90+(r-1)/37*1440,y=v=>metric==='position'?130+(v-1)/19*550:680-v/75*550;const palette={2023:'#e2ae5e',2024:'#69bde5',2025:'#70dca4',2026:'#fff',2011:'#bba5e8',2017:'#f38642',2019:'#bba5e8',2020:'#f38642'};
 const txt=(s,a,b,size=20,color='#aaa')=>{ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.fillText(s,a,b)};
 txt('VASCAÍNO 1898 / HISTÓRICO',90,45,22,'#f05a68');txt(metric==='position'?'Comparação por posição':'Comparação por pontos',90,93,38,'#fff');
 for(let v of metric==='position'?Array.from({length:20},(_,i)=>i+1):[0,15,30,45,60,75]){ctx.strokeStyle='#343740';ctx.beginPath();ctx.moveTo(85,y(v));ctx.lineTo(1530,y(v));ctx.stroke();txt(String(v),30,y(v)+6,18);}
 for(const r of [1,5,10,15,19,25,28,30,35,38])txt('R'+r,x(r)-15,715,18);
 ctx.strokeStyle='#e13245';ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(x(rs),130);ctx.lineTo(x(rs),680);ctx.stroke();ctx.setLineDash([]);
 years.forEach((yr,i)=>{const color=palette[yr]||'#f0a749',arr=Object.entries(hist[yr]||{}).map(([r,t])=>[+r,t[metric==='position'?0:1]]).filter(t=>t[1]!=null).sort((a,b)=>a[0]-b[0]);ctx.strokeStyle=color;ctx.lineWidth=yr===2026?5:2.5;ctx.beginPath();let prev=null;for(const [r,v] of arr){if(prev===r-1)ctx.lineTo(x(r),y(v));else ctx.moveTo(x(r),y(v));prev=r;}ctx.stroke();for(const [r,v] of arr){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(r),y(v),5,0,Math.PI*2);ctx.fill();}txt(String(yr),90+i*160,760,24,color);});txt('Pontos isolados = dados disponíveis; sem interpolação. Fontes: NETVASCO, ge/Gato Mestre, Extra, dataset (se importado) e base 2026.',90,800,18);
}
let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
