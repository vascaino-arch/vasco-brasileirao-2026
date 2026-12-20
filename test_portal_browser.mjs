import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {chromium} from 'playwright';

// Reconstitui um estado de teste anterior à R38 sem alterar a base histórica publicada.
const fixture=JSON.parse(readFileSync('data.json','utf8'));
const lastComplete=fixture.rounds?.[37],finalRound=fixture.rounds?.[38];
if(!lastComplete||lastComplete.status!=='complete'||lastComplete.table?.length!==20||!finalRound||finalRound.matches?.length!==10)throw new Error('Base 2026 não contém R37 consolidada e os dez jogos da R38.');
fixture.latestComplete=37;
fixture.updated='2026-12-02T20:00:00Z';
fixture.checked='2026-12-02T20:00:00Z';
fixture.rounds[38]={
 ...finalRound,
 status:'future',
 table:[],
 matches:finalRound.matches.map(m=>{
  const {h,a,minute,lastSeenAt,sources,consensus,sourceUrls,tableValidated,...scheduled}=m;
  return {...scheduled,status:'scheduled',conflict:false,consensus:0,unconfirmed:false};
 })
};
const origin='http://127.0.0.1:8765';
const now=new Date('2026-12-02T20:01:00Z');
const browser=await chromium.launch({headless:true});
const results=[];
async function check(name,fn){try{await fn();results.push({name,ok:true});console.log('PASS '+name);}catch(e){results.push({name,ok:false,error:String(e.message||e)});console.error('FAIL '+name+' '+e.message);}}
const url=origin+'/?ano=2026';
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const label=viewport.width<500?'mobile':'desktop',context=await browser.newContext({viewport,locale:'pt-BR',timezoneId:'America/Sao_Paulo',serviceWorkers:'block',isMobile:viewport.width<500,hasTouch:viewport.width<500});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(now);
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin&&u.pathname.endsWith('/data.json'))return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(fixture)});
  if(u.origin===origin||u.hostname==='cdn.jsdelivr.net')return route.continue();
  const crest=u.hostname==='images.fotmob.com'&&u.pathname.match(/^\/image_resources\/logo\/teamlogo\/(\d+)\.png$/);
  if(crest){return route.fulfill({status:200,contentType:'image/png',body:readFileSync('export-assets/fotmob/'+crest[1]+'.png')});}
  return route.abort();
 });
 try{
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#app').waitFor({state:'visible',timeout:45000});
  await page.waitForFunction(()=>document.querySelectorAll('#simTable tr').length===20,{},{timeout:45000});
  await page.locator('#preMatch .pm-calendar-difficulty').waitFor({state:'visible',timeout:15000});
  await check(label+' five-game difficulty card and venue icon',async()=>{
   const card=page.locator('#preMatch .pm-calendar-difficulty');
   assert.match(await card.innerText(),/Dificuldade do calendário/);
   assert.match(await card.innerText(),/Último jogo da temporada/);
   assert.equal(await card.locator('.pm-calendar-difficulty__fixture').count(),1);
   assert.match(await card.locator('.pm-calendar-difficulty__tile').getAttribute('aria-label'),/Vasco em casa/);
   assert.match(await card.innerText(),/02\/12/);
  });
  await check(label+' initial real standings and simulator',async()=>{
   assert.equal(await page.locator('#standings tbody tr').count(),20);
   assert.equal(await page.locator('#simTable tr').count(),20);
   assert.match(await page.locator('#headline').innerText(),/50 pontos/);
   assert.match(await page.locator('#simStatus').innerText(),/R37/);
   assert.equal(await page.locator('#simMatches input:not(:disabled)').count(),20);
   assert.match(await page.locator('#matches').innerText(),/quarta(-feira)?/);
  });
  await check(label+' simulator layout uses available width',async()=>{
   const g=await page.evaluate(()=>{
    const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    return {matches:box(document.querySelector('#simMatches')),table:box(document.querySelector('#simulador .sim-table-panel')),viewport:innerWidth};
   });
   if(label==='desktop'){
    assert.ok(g.matches.left<g.table.left,'matches must be on the left: '+JSON.stringify(g));
    assert.ok(Math.abs(g.matches.top-g.table.top)<4,'both columns must start together: '+JSON.stringify(g));
    assert.ok(g.matches.width>350&&g.table.width>540,'both columns must use the available width: '+JSON.stringify(g));
   }else{
    assert.ok(g.table.top>=g.matches.bottom-2,'mobile layout must stack the table below the fixtures: '+JSON.stringify(g));
    assert.ok(g.matches.width>300&&g.table.width>300,'mobile blocks must use the available width: '+JSON.stringify(g));
   }
  });
  await page.locator('#torcida .image-export-actions').waitFor({state:'visible',timeout:15000});
  await check(label+' image export preserves page styling and credits',async()=>{
   const result=await page.evaluate(async()=>{
    const c=await exportPortalCanvas(['torcida','Para quem devo torcer',['#supportList'],['simGoal']]);
    const ctx=c.getContext('2d'),step=Math.max(1,Math.floor(c.width/250));let red=false;
    for(let y=0;y<Math.min(180,c.height)&&!red;y+=3)for(let x=0;x<c.width;x+=step){const p=ctx.getImageData(x,y,1,1).data;if(p[0]>170&&p[1]<100&&p[2]<130){red=true;break;}}
    const preview=document.createElement('img');preview.id='portalExportPreview';preview.src=c.toDataURL('image/png');preview.style.cssText='position:fixed;z-index:999999;left:6px;top:6px;width:min(620px,95vw);max-height:85vh;object-fit:contain;background:#111317;border:2px solid #e13245;';document.body.appendChild(preview);
    return {width:c.width,height:c.height,red};
   });
   assert.ok(result.width>viewport.width*1.5,'PNG must be rendered in high resolution: '+JSON.stringify(result));
   assert.ok(result.height>400,'PNG must include the full section: '+JSON.stringify(result));
   assert.ok(result.red,'top red brand stripe missing: '+JSON.stringify(result));
   const simBars=page.locator('#simulador .image-export-actions');
   assert.ok(await simBars.count()>=3,'simulator must offer unified and individual image exports');
   for(const bar of await simBars.all()){assert.equal(await bar.locator('[data-portal-pdf="hd"]').count(),1);assert.equal(await bar.locator('[data-portal-pdf="vector"]').count(),1);}
   await page.locator('#portalExportPreview').screenshot({path:'portal-'+label+'-export.png'});
  });
  await check(label+' club crests and individual pre-match export controls',async()=>{
   await page.waitForFunction(()=>document.querySelectorAll('#standings tbody .portal-club-crest').length===20);
   assert.equal(await page.locator('#simTable .portal-club-crest').count(),20);
   assert.ok(await page.locator('#matches .portal-club-crest').count()>=20);
   const counts=await page.locator('#preMatch .pm-card').evaluateAll(cards=>cards.map(c=>!!c.querySelector('.image-export-actions')));
   assert.ok(counts.length>=8&&counts.every(Boolean),'every pre-match card must offer export: '+JSON.stringify(counts));
  });
  await check(label+' 480 DPI PDF downloads with local crests despite denied external CORS',async()=>{
   const bar=page.locator('[data-image-export="Forma recente por mando"]');
   assert.equal(await bar.count(),1);
   const expected=await page.locator('#preMatch .pm-scoreline .portal-club-crest').count();
   assert.ok(expected>=2,'both crest elements expected');
   const local=await page.evaluate(async()=>{
    const u='./export-assets/fotmob/10276.png';
    const res=await fetch(u);return {ok:res.ok,type:res.headers.get('content-type'),size:(await res.arrayBuffer()).byteLength};
   });
   assert.ok(local.ok&&local.type.includes('image/png')&&local.size>100,'same-origin mirror must contain a real PNG');
   // Verify badges and crest assets are present in the shared capture, not just on the live page.
   const original=await page.evaluate(async()=>{
    const source=document.querySelector('#preMatch .pm-scoreline');
    const c=await exportPortalCanvas(['preMatch','Forma recente por mando',[],['pmFixtureSelect'],source]);
    const ctx=c.getContext('2d'),p=ctx.getImageData(0,0,c.width,c.height).data;let green=0,yellow=0;
    for(let i=0;i<p.length;i+=16){const r=p[i],g=p[i+1],b=p[i+2];if(g>r+40&&g>b+25)green++;if(r>220&&g>150&&b<150)yellow++;}
    return {green,yellow,width:c.width,height:c.height};
   });
   assert.ok(original.green>20&&original.yellow>20,'green and yellow form badges must survive PNG capture');
   for(const mode of ['hd','vector']){
    const start=performance.now();
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),bar.locator('[data-portal-pdf="'+mode+'"]').click()]);
    const path='portal-'+label+'-'+mode+'.pdf';await download.saveAs(path);
    const bytes=readFileSync(path),raw=bytes.toString('latin1');
    assert.ok(raw.startsWith('%PDF-')&&bytes.length>1000,'valid nonempty PDF required');
    assert.match(raw,/\/Subtype\s*\/Image/,'PDF must include image objects');
    if(mode==='hd'){
     assert.match(download.suggestedFilename(),/480dpi\.pdf$/);
     const pages=(raw.match(/\/Type\s*\/Page\b/g)||[]).length,images=(raw.match(/\/Subtype\s*\/Image\b/g)||[]).length;
     assert.equal(images,pages,'HD PDF must use a single JPEG image per page');
     assert.match(raw,/\/DCTDecode/);
    }else{assert.match(raw,/\/Type\s*\/Font\b/,'vector PDF must include text fonts');}
    console.log(label+' '+mode+' PDF: '+bytes.length+' bytes, '+Math.round(performance.now()-start)+' ms');
   }
  });
  await check(label+' Vasco fixture stays white in scheduled, live and completed rounds',async()=>{
   const result=await page.evaluate(()=>{
    const matches=document.querySelector('#matches');
    const original=data.rounds[38];const select=document.querySelector('#tableRound'),previous=select.value;
    const states=[];
    try{
     select.value='38';
     for(const status of ['scheduled','live','complete']){
      const fixtures=original.matches.map(m=>portalIsVascoFixture(m)?{...m,status,h:status==='scheduled'?null:1,a:status==='scheduled'?null:0,minute:status==='live'?'24':null}:m);
      data.rounds[38]={...original,status:status==='complete'?'complete':status==='live'?'partial':'future',matches:fixtures};
      showTable();
      const row=matches.querySelector('.portal-vasco-match'),other=[...matches.querySelectorAll('.match')].find(n=>!n.classList.contains('portal-vasco-match'));
      states.push({status,count:matches.querySelectorAll('.portal-vasco-match').length,bg:getComputedStyle(row).backgroundColor,fg:getComputedStyle(row.querySelector('b')).color,other:getComputedStyle(other).backgroundColor,live:!!row.querySelector('.live-status')});
     }
    }finally{data.rounds[38]=original;select.value=previous;showTable();}
    return states;
   });
   for(const row of result){assert.equal(row.count,1);assert.equal(row.bg,'rgb(243, 243, 243)');assert.equal(row.fg,'rgb(9, 10, 12)');assert.notEqual(row.other,row.bg);assert.equal(row.live,row.status==='live');}
  });
  await check(label+' Vasco white table rows with readable dark text',async()=>{
   const colors=await page.evaluate(()=>{
    applyPortalVascoRows();
    return ['#standings','#simTable','#splitTable','#rankingCbfRows'].map(id=>{
     const table=document.querySelector(id),row=table?.querySelector('tr.vasco,tr.ranking-vasco,tr.portal-vasco-row');
     return {id,present:!!row,bg:row?getComputedStyle(row).backgroundColor:null,cell:row?getComputedStyle(row.cells[1]).backgroundColor:null,fg:row?getComputedStyle(row.cells[1]).color:null};
    });
   });
   for(const c of colors){assert.ok(c.present,'missing Vasco row '+c.id);assert.equal(c.bg,'rgb(243, 243, 243)',c.id);assert.equal(c.cell,'rgb(243, 243, 243)',c.id);assert.equal(c.fg,'rgb(9, 10, 12)',c.id);}
  });
  await check(label+' full standings PNG includes scrollable rows',async()=>{
   const result=await page.evaluate(async()=>{
    const table=document.querySelector('#standings'),wrap=table.closest('.scroll');
    const total=table.scrollHeight,visible=wrap.clientHeight,fullWidth=table.scrollWidth;
    const c=await exportPortalCanvas(['classificacao','Classificação completa',['#standings'],['tableRound','standingsStatus']]);
    return {height:c.height,width:c.width,total,visible,fullWidth,rows:table.rows.length};
   });
   assert.equal(result.rows,21);
   assert.ok(result.height>result.total*1.5,'entire table height required: '+JSON.stringify(result));
   assert.ok(result.width>result.fullWidth*1.5,'entire table width required: '+JSON.stringify(result));
  });
  await page.locator('#simulador').scrollIntoViewIfNeeded();
  await page.screenshot({path:'portal-'+label+'-simulator.png'});
  const h=page.locator('#simMatches input[data-key="38-Vasco"][data-side="0"]'),a=page.locator('#simMatches input[data-key="38-Vasco"][data-side="1"]');
  await check(label+' partial prediction changes table',async()=>{
   await h.fill('2');await a.fill('0');
   assert.match(await page.locator('#simKpi').innerText(),/53/);
   assert.equal(await page.locator('#simTable tr').count(),20);
   assert.match(await page.locator('#simTableNote').innerText(),/1\/10/);
   assert.match(await page.locator('#headline').innerText(),/50 pontos/);
  });
  await page.locator('#tableRound').selectOption('35');
  await page.locator('#start').selectOption('30');
  await page.locator('#end').selectOption('36');
  await page.locator('#mode').selectOption('custom');
  const selectedBefore=(await page.locator('#clubs input:checked').evaluateAll(xs=>xs.map(x=>x.dataset.team))).sort();
  await check(label+' live ten fixtures, goal, preferences preserved',async()=>{
   await page.evaluate(()=>{
    const fresh=JSON.parse(JSON.stringify(data));
    fresh.rounds[38].status='partial';
    for(const m of fresh.rounds[38].matches)Object.assign(m,{status:'live',h:0,a:0,conflict:false,consensus:1,lastSeenAt:new Date().toISOString(),minute:'12'});
    fresh.rounds[38].matches.find(m=>m.home==='Vasco').h=1;
    fresh.updated=new Date().toISOString();applyLiveSnapshot(fresh);
   });
   assert.match(await page.locator('#headline').innerText(),/53 pontos/);
   assert.equal(await page.locator('#tableRound').inputValue(),'35');
   assert.equal(await page.locator('#start').inputValue(),'30');
   assert.equal(await page.locator('#end').inputValue(),'36');
   assert.deepEqual((await page.locator('#clubs input:checked').evaluateAll(xs=>xs.map(x=>x.dataset.team))).sort(),selectedBefore);
   assert.equal(await h.inputValue(),'2');assert.equal(await a.inputValue(),'0');
   assert.equal(await page.locator('#liveBanner .live-banner__item').count(),10);
   assert.match(await page.locator('#simKpi').innerText(),/53/);
  });
  await page.locator('#tableRound').selectOption('38');
  await check(label+' VAR rollback and interval',async()=>{
   await page.evaluate(()=>{
    const fresh=JSON.parse(JSON.stringify(data)),m=fresh.rounds[38].matches.find(m=>m.home==='Vasco');
    m.h=0;m.status='paused';m.minute='INTERVALO';m.lastSeenAt=new Date().toISOString();applyLiveSnapshot(fresh);
   });
   assert.match(await page.locator('#headline').innerText(),/51 pontos/);
   assert.match(await page.locator('#liveBanner').innerText(),/INTERVALO/);
   assert.equal(await h.inputValue(),'2');assert.equal(await a.inputValue(),'0');
   assert.equal(await page.locator('#standings tbody tr').count(),20);
  });
  await check(label+' local midnight and scrollable tables',async()=>{
   const dates=await page.evaluate(()=>[portalDateLabel('02/12/2026 21:30',Date.parse('2026-12-02T02:59:00Z')),portalDateLabel('02/12/2026 21:30',Date.parse('2026-12-02T03:00:00Z'))]);
   assert.match(dates[0],/Em 1 dia$/);assert.match(dates[1],/Hoje$/);
   const sizes=await page.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:innerWidth,table:document.querySelector('.sim-table-scroll').scrollWidth,container:document.querySelector('.sim-table-scroll').clientWidth}));
   console.log(label+' geometry '+JSON.stringify(sizes));
   assert.ok(sizes.table>=sizes.container);
   assert.ok(sizes.document<=sizes.viewport+3,'global horizontal overflow: '+JSON.stringify(sizes));
  });
  await check(label+' final ten results, no double counting',async()=>{
   await page.evaluate(()=>{
    const fresh=JSON.parse(JSON.stringify(data));
    for(const m of fresh.rounds[38].matches)Object.assign(m,{status:'complete',h:m.home==='Vasco'?2:0,a:0,conflict:false,consensus:2,minute:'ENCERRADO'});
    applyLiveSnapshot(fresh);
   });
   assert.match(await page.locator('#headline').innerText(),/53 pontos/);
   assert.equal(await page.locator('#simMatches input:not(:disabled)').count(),0);
   assert.equal(await page.locator('#simTable tr').count(),20);
   assert.match(await page.locator('#simStatus').innerText(),/Campeonato encerrado/);
   assert.equal(await page.locator('#liveBanner').isVisible(),false);
  });
  await check(label+' no uncaught JavaScript errors',async()=>assert.deepEqual(errors,[]));
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.locator('#seasonIntro').waitFor({state:'visible',timeout:30000});
  await page.locator('#seasonIntro .pm-calendar-difficulty').waitFor({state:'visible',timeout:15000});
  await check(label+' 2027 default season and direct 2026 link',async()=>{
   assert.match(await page.locator('#seasonNav a[aria-current="page"]').innerText(),/2027.*Atual/);
   assert.match(await page.locator('#seasonNav a[href="?ano=2026"]').innerText(),/2026/);
   assert.equal(await page.locator('#calendar2027Open').count(),0,'CBF calendar button must remain unpublished before 24/01/2027');
   const inlineCalendar=page.locator('#calendar2027');
   assert.equal(await inlineCalendar.isVisible(),true,'calendar artwork must remain visible in the 2027 panel until release');
   await page.waitForFunction(()=>{const el=document.querySelector('#calendar2027 .calendar-visual img');return !!el&&el.complete&&el.naturalWidth>0;},{},{timeout:15000});
   assert.equal(await inlineCalendar.locator('.calendar-visual img').evaluate(el=>el.naturalWidth),1280,'inline calendar artwork must load in full resolution');
   assert.equal(await inlineCalendar.locator('.calendar-actions a').count(),2,'inline calendar must retain official PDF and CBF links');
   assert.equal((await inlineCalendar.locator('.calendar-brand--top').innerText()).replace(/\s+/g,' ').trim(),'✠ VASCAÍNO 1898','top-right panel watermark must be visible');
   assert.equal((await inlineCalendar.locator('.calendar-brand--bottom').innerText()).replace(/\s+/g,' ').trim(),'✠ VASCAÍNO 1898 · CENTRAL DE ESTATÍSTICAS','bottom panel watermark must be visible');
   assert.ok(await inlineCalendar.locator('.calendar-brand--top').evaluate(el=>getComputedStyle(el).opacity)>0,'top watermark must remain visible');
   await inlineCalendar.locator('.image-export-actions').waitFor({state:'visible',timeout:15000});
   assert.equal(await inlineCalendar.locator('.image-export-actions button').count(),4,'inline calendar must include HD copy, PNG and both PDF controls');
   assert.equal(await inlineCalendar.locator('[data-portal-pdf]').count(),2);
   assert.match(await inlineCalendar.locator('.image-export-actions').innerText(),/Copiar imagem HD/);
   assert.match(await inlineCalendar.locator('.image-export-actions').innerText(),/PNG/);
   assert.equal(await page.locator('#calendar2027Dialog').isVisible(),false,'calendar modal must remain closed before release');
  });
  await check(label+' CBF ranking panel and Vasco highlight',async()=>{
   const toggle=page.locator('#rankingCbfToggle');
   assert.equal(await toggle.count(),1,'Ranking CBF shortcut must appear in the global controls');
   assert.equal(await toggle.evaluate(el=>el.nextElementSibling?.className),'season-note','Ranking CBF must be the last navigation button');
   const panel=page.locator('#rankingCbfPanel');
   assert.equal(await panel.count(),1);
   assert.equal(await panel.isVisible(),true);
   await toggle.click();
   assert.equal(new URL(page.url()).search,'','the home shortcut stays on the home ranking');
   assert.equal(await page.locator('#seasonIntro').isVisible(),true);
   await page.goto(origin+'/?aba=ranking',{waitUntil:'domcontentloaded'});
   await panel.waitFor({state:'visible'});
   for(const id of ['calendar2027','calendar2027Dialog','seasonIntro','app','artes','transferWindow2027','quicknav'])assert.equal(await page.locator('#'+id).isVisible(),false,id+' must not appear in the exclusive ranking page');
   assert.equal(await page.locator('#rankingCbfToggle').getAttribute('aria-current'),'page');
   await page.locator('#rankingCbfRows tr').first().waitFor({state:'visible',timeout:15000});
   assert.equal(await page.locator('#rankingCbfRows tr').count(),40,'the first 40 clubs must render immediately');
   assert.match(await page.locator('#rankingCbfRows tr').last().innerText(),/40º/);
   assert.match(await page.locator('#rankingCbfShown').innerText(),/40 primeiros clubes/);
   assert.equal(await page.locator('#rankingCbfBadge').innerText(),'RNC OFICIAL CBF','official CBF release must be clearly identified');
   for(const url of ["https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNC_2027_Masculino_Ranking_Nacional_dos_Clubes_4f2949c72a.pdf","https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNF_2027_Masculino_Ranking_Nacional_das_Federacoes_702d3fdde7.pdf","https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/Convencao_de_Pontos_RNC_Masculino_assinado_4a2c13e6b7.pdf","https://www.cbf.com.br/futebol-brasileiro/noticias/noticias/a/cbf-divulga-o-ranking-nacional-de-clubes-e-federacoes-de-2027-confira-a-posicao-do-seu-clube"]) assert.equal(await panel.locator('a').evaluateAll((links,u)=>links.filter(a=>a.href===u).length,url),1,'official source must appear exactly once: '+url);
   assert.match(await page.locator('#rankingCbfStatus').innerText(),/246 clubes/);
   const vasco=page.locator('#rankingCbfRows tr.ranking-vasco');
   assert.equal(await vasco.count(),1,'Vasco/RJ must receive a dedicated highlighted row');
   assert.match(await vasco.innerText(),/5º/);
   assert.match(await vasco.innerText(),/10º/);
   assert.match(await vasco.innerText(),/▲ 5/);
   assert.match(await vasco.innerText(),/11\.330/);
   assert.match(await vasco.innerText(),/12\.950/);
   assert.match(await vasco.innerText(),/\+1\.620/);
   assert.match(await vasco.innerText(),/740/,'Vasco must show the points gap to the club above');
   assert.match(await page.locator('#rankingVascoRank').innerText(),/5º/);
   assert.match(await page.locator('#rankingVascoPointsGain').innerText(),/\+1\.620/);
   assert.match(await page.locator('#rankingVascoGap').innerText(),/740 pts para o 4º colocado/);
   await page.evaluate(()=>decoratePortalCrests());
   const expectedCrest=await page.evaluate(()=>window.VERIFIED_CRESTS.Vasco);
   assert.equal(await page.locator('#rankingVascoCrest').getAttribute('src'),expectedCrest,'ranking header must use the current portal crest');
   assert.equal(await vasco.locator('img.ranking-row-crest').getAttribute('src'),expectedCrest,'ranking row must use the same crest');
   assert.equal(await page.locator('#rankingCbfRows tr:not(.ranking-vasco) img,#rankingCbfRows tr:not(.ranking-vasco) svg').count(),0,'no other club crest may appear in ranking');
   await page.locator('#rankingCbfSearch').fill('Vasco da Gama RJ');
   assert.equal(await page.locator('#rankingCbfRows tr').count(),1,'club search must filter the ranking by full club name');
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   await page.locator('#rankingCbfSearch').blur();
   await page.keyboard.press('Escape');
   await page.waitForURL(origin+'/');
   await page.locator('#seasonIntro').waitFor({state:'visible',timeout:30000});
   assert.equal(await panel.isVisible(),true,'returning to the home page shows the global ranking');
   assert.equal(await page.locator('#calendar2027').isVisible(),true,'calendar stays on the season home until 24/01');
  });
  await check(label+' 2027 table and ranking filters',async()=>{
   assert.match(await page.locator('#seasonIntro').innerText(),/Tabela básica da CBF: 38 jogos do Vasco/);
   assert.match(await page.locator('#seasonIntro .pm-calendar-difficulty').innerText(),/Dificuldade do calendário/);
   const ranking=page.locator('#rankingTabelaBasica2027');
   assert.equal(await ranking.isVisible(),true);
   await page.waitForFunction(()=>document.querySelectorAll('#rankingBasicRows tr').length===20);
   assert.match(await ranking.locator('#rankingBasicRows tr').first().innerText(),/Fluminense/);
   await ranking.locator('#rankingBasicSort').selectOption('pause');
   await ranking.locator('#rankingBasicDirection').selectOption('desc');
   assert.match(await ranking.locator('#rankingBasicRows tr').first().innerText(),/Fortaleza/);
   assert.equal(await ranking.locator('#rankingBasicRows tr.ranking-basic-top').count(),4);
   assert.equal(await ranking.locator('#rankingBasicRows tr.ranking-basic-bottom').count(),5);
   assert.match(await ranking.locator('#rankingBasicRows tr.ranking-basic-top').first().innerText(),/Fortaleza/);
   const vascoRow=ranking.locator('#rankingBasicRows tr.ranking-basic-vasco');
   assert.equal(await vascoRow.count(),1);
   assert.equal(await vascoRow.locator('img.ranking-basic-crest').count(),1);
   assert.equal(await vascoRow.evaluate(row=>getComputedStyle(row).backgroundColor),'rgb(247, 247, 248)');
   await page.waitForFunction(()=>document.querySelector('#rankingBasicPreviewImage')?.src.startsWith('blob:')&&document.querySelector('#rankingBasicImageStatus')?.textContent.startsWith('Imagem HD atualizada: Volta da pausa'));
   assert.match(await ranking.locator('#rankingBasicPreviewImage').getAttribute('alt'),/Volta da pausa, Maior primeiro/);
   assert.match(await ranking.locator('#rankingBasicPng').getAttribute('download'),/pause_desc\.png$/);
   assert.equal(await ranking.locator('.ranking-basic-table thead .ranking-basic-sorted').innerText(),'Volta');
   assert.equal(await ranking.locator('#rankingBasicRows td.ranking-basic-sorted').count(),20);
   assert.equal(await ranking.locator('.ranking-basic-table thead .ranking-basic-sorted').getAttribute('aria-sort'),'descending');
   assert.equal(await ranking.locator('#rankingBasicPreviewImage').evaluate(async img=>{await img.decode();return img.naturalHeight;}),3700);
   assert.equal(await ranking.locator('.image-export-actions').count(),0,'the bare table must not get duplicate PNG controls');
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
   const [download]=await Promise.all([page.waitForEvent('download'),ranking.locator('#rankingBasicPng').click()]);
   assert.match(download.suggestedFilename(),/pause_desc\.png$/);
   const downloaded=readFileSync(await download.path()).toString('base64');
   await ranking.locator('#rankingBasicCopy').click();
   await page.waitForFunction(()=>document.getElementById('rankingBasicCopyStatus').textContent.startsWith('Imagem com legenda copiada'));
   const pngChecks=await page.evaluate(async base64=>{
    const copiedItems=await navigator.clipboard.read();
    const clipboard=copiedItems.find(item=>item.types.includes('image/png'));
    if(!clipboard)throw Error('O botão não gravou um PNG na área de transferência.');
    const downloaded=await (await fetch('data:image/png;base64,'+base64)).blob();
    async function inspect(blob){
     const bitmap=await createImageBitmap(blob),canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
     const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
     function hasInk(x,y,w,h){
      const pixels=ctx.getImageData(x,y,w,h).data;let count=0;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>190&&pixels[i+1]>185&&pixels[i+2]>185)count++;
      return count>180;
     }
     const definitions=[130,1430].flatMap(x=>Array.from({length:6},(_,i)=>hasInk(x,2412+i*122,1220,42)));
     return {size:[canvas.width,canvas.height],definitions,disclaimer:hasInk(120,3408,2530,82)};
    }
    return await Promise.all([inspect(downloaded),inspect(await clipboard.getType('image/png'))]);
   },downloaded);
   for(const result of pngChecks){
    assert.deepEqual(result.size,[2800,3700]);
    assert.equal(result.definitions.length,12);
    assert.ok(result.definitions.every(Boolean),'all twelve definition lines must be visible in both actual exports');
    assert.equal(result.disclaimer,true);
   }
   // A late canvas failure must not leave the preceding selection available to copy or download.
   await page.evaluate(()=>{
    window.previousRankingToBlob=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(callback,...args){
     if(this.width===2800&&this.height===3700){queueMicrotask(()=>callback(null));return;}
     return window.previousRankingToBlob.call(this,callback,...args);
    };
   });
   await ranking.locator('#rankingBasicSort').selectOption('annual');
   await page.waitForFunction(()=>document.getElementById('rankingBasicImageStatus').textContent.includes('Não foi possível gerar o PNG.'));
   assert.equal(await ranking.locator('#rankingBasicPng').getAttribute('href'),null);
   assert.equal(await ranking.locator('#rankingBasicPreview').getAttribute('href'),null);
   assert.equal(await ranking.locator('#rankingBasicCopy').isDisabled(),true);
   await page.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=window.previousRankingToBlob;delete window.previousRankingToBlob;});
   await ranking.locator('#rankingBasicSort').selectOption('index');
   await page.waitForFunction(()=>document.querySelector('#rankingBasicImageStatus')?.textContent.startsWith('Imagem HD atualizada: Índice principal'));
   assert.equal(await ranking.locator('#rankingBasicRows tr.ranking-basic-top').count(),5);
   assert.equal(await ranking.locator('#rankingBasicRows tr.ranking-basic-bottom').count(),5);
   assert.match(await ranking.locator('#rankingBasicRows tr').first().innerText(),/Fortaleza/);
   assert.match(await ranking.locator('#rankingBasicRows tr').last().innerText(),/Fluminense/);
   assert.equal(await ranking.locator('.ranking-basic-table thead .ranking-basic-sorted').innerText(),'Índice');
   await ranking.locator('#rankingBasicSort').selectOption('pause');
   await ranking.locator('#rankingBasicGroup').selectOption('top');
   assert.equal(await ranking.locator('#rankingBasicRows tr').count(),5);
   await ranking.locator('#rankingBasicSearch').fill('Vasco');
   assert.equal(await ranking.locator('#rankingBasicRows tr').count(),1);
   assert.equal(await ranking.locator('#rankingBasicRows tr.ranking-basic-vasco').count(),1);
   await ranking.locator('#rankingBasicGroup').selectOption('all');
   assert.equal(await ranking.locator('#rankingBasicRows tr').count(),1);
   assert.match(await ranking.locator('#rankingBasicRows tr').first().innerText(),/Vasco/);
  });
  await check(label+' no JavaScript errors after 2027 view',async()=>assert.deepEqual(errors,[]));
  await page.clock.setFixedTime(new Date('2027-01-24T03:00:00Z'));
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.locator('#seasonIntro').waitFor({state:'visible',timeout:30000});
  await check(label+' CBF calendar releases on 24/01/2027',async()=>{
   const button=page.locator('#calendar2027Open'),calendar=page.locator('#calendar2027');
   assert.equal(await button.count(),1,'calendar button must appear on the scheduled date');
   assert.equal(await calendar.isVisible(),false,'calendar artwork must leave the main panel on 24/01/2027');
   assert.equal(await button.evaluate(el=>el.previousElementSibling?.textContent.trim()),'Ranking CBF','calendar button follows the global ranking shortcut');
   await button.click();
   await page.waitForURL(/aba=calendario/);
   await calendar.waitFor({state:'visible'});
   for(const id of ['rankingCbfPanel','seasonIntro','app','artes','transferWindow2027','quicknav','calendar2027Dialog'])assert.equal(await page.locator('#'+id).isVisible(),false,id+' must not appear on the exclusive calendar page');
   assert.equal(await button.getAttribute('aria-current'),'page');
   const image=calendar.locator('.calendar-visual img');
   await page.waitForFunction(()=>{const el=document.querySelector('#calendar2027 .calendar-visual img');return !!el&&el.complete&&el.naturalWidth>0;},{},{timeout:15000});
   assert.equal(await image.evaluate(el=>el.naturalWidth),1280,'calendar artwork must load in full resolution');
   assert.equal(await calendar.locator('.calendar-actions a').count(),2,'official PDF and CBF publication links must remain available');
   assert.equal(await calendar.locator('.image-export-actions button').count(),4,'calendar HD, PNG and both PDF controls remain available');
   assert.equal(await calendar.locator('[data-portal-pdf]').count(),2);
   assert.equal((await calendar.locator('.calendar-brand--top').innerText()).replace(/\s+/g,' ').trim(),'✠ VASCAÍNO 1898');
   assert.equal((await calendar.locator('.calendar-brand--bottom').innerText()).replace(/\s+/g,' ').trim(),'✠ VASCAÍNO 1898 · CENTRAL DE ESTATÍSTICAS');
   await page.locator('#rankingCbfToggle').click();
   await page.waitForURL(/aba=ranking/);
   await page.locator('#rankingCbfPanel').waitFor({state:'visible'});
   assert.equal(await calendar.isVisible(),false,'calendar must not follow the ranking view after release');
   await page.keyboard.press('Escape');
   await page.waitForURL(origin+'/');
   await page.locator('#seasonIntro').waitFor({state:'visible',timeout:30000});
  });
 }catch(e){results.push({name:label+' boot or interaction',ok:false,error:String(e.message||e)});console.error(e);}
 finally{await page.screenshot({path:'portal-'+label+'.png',fullPage:false}).catch(()=>{});await context.close();}
}
await browser.close();
console.log(JSON.stringify({passed:results.filter(x=>x.ok).length,total:results.length,results},null,2));
if(results.some(x=>!x.ok))process.exitCode=1;
