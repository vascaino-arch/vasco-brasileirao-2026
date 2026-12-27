import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const expected=JSON.parse(readFileSync('contratos-2027.json','utf8'));
const expectedForeigners=expected.rows.filter(r=>r.nationalityCode&&r.nationalityCode!=='BR'&&r.end&&r.end>'2026-12-31'&&!r.exitAfter2026&&!r.projectedOut2027).sort((a,b)=>a.end.localeCompare(b.end)||a.name.localeCompare(b.name,'pt-BR'));
const browser=await chromium.launch({headless:true});
try{
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
  const context=await browser.newContext({viewport,acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['?ano=2026','?ano=2027','?aba=historico','?aba=comparativos']){
   await page.goto('http://127.0.0.1:8765/'+path,{waitUntil:'domcontentloaded'});
   const link=page.locator('#seasonNav a').filter({hasText:/^Contratos$/});
   await link.waitFor();assert.equal(await link.getAttribute('href'),'./contratos.html');
   assert.deepEqual(await page.locator('#seasonNav a').allTextContents().then(a=>a.slice(-3)),['Contratos','Contratações Vasco SAF','Radar de Viagens']);
  }
  await page.goto('http://127.0.0.1:8765/?ano=2027#contratos',{waitUntil:'domcontentloaded'});
  await page.waitForURL('**/contratos.html');
  await page.goto('http://127.0.0.1:8765/contratos.html?ano=2028');
  await page.waitForFunction(()=>!document.getElementById('xlsx').disabled);
  assert.equal(await page.locator('.player').count(),expected.rows.length);
  const info=page.locator('#contracts-info');assert.equal(await info.evaluate(el=>el.open),false,'descrição da base começa recolhida');
  assert.match(await page.locator('.contracts-birth-note').innerText(),/D.N. = data de nascimento/);
  await info.locator('summary').click();assert.equal(await info.evaluate(el=>el.open),true,'seta abre descrição da base');
  assert.match(await page.locator('#coverage').innerText(),/registros de contrato/);
  await info.locator('summary').click();assert.equal(await info.evaluate(el=>el.open),false,'seta recolhe descrição da base');

  assert.equal(await page.locator('#foreigners-list .foreigner-card').count(),expectedForeigners.length);
  assert.equal(await page.locator('#foreigners-summary .foreigner-stat').nth(1).locator('strong').textContent(),String(expectedForeigners.length));
  assert.match(await page.locator('#foreigners-exits').innerText(),/Nuno Moreira|Nuno Gonçalo/);
  assert.match(await page.locator('#foreigners-exits').innerText(),/Spinelli/);
  assert.match(await page.locator('#foreigners-exits').innerText(),/Mirassol/);
  assert.match(await page.locator('#foreigners-exits').innerText(),/Santos Laguna/);
  const foreignerGroups=await page.locator('#foreigners-list .foreigner-year').evaluateAll(nodes=>nodes.map(node=>({year:node.dataset.year,players:[...node.querySelectorAll('.foreigner-card')].map(card=>card.dataset.playerName),dates:[...node.querySelectorAll('.foreigner-contract-end')].map(el=>el.dataset.end)})));
  const expectedYears=[...new Set(expectedForeigners.map(r=>r.end.slice(0,4)))].sort();
  assert.deepEqual(foreignerGroups.map(g=>g.year),expectedYears,'estrangeiros agrupados por ano de vencimento');
  for(const group of foreignerGroups){const rows=expectedForeigners.filter(r=>r.end.startsWith(group.year));assert.deepEqual(group.dates,rows.map(r=>r.end),'vencimentos em ordem crescente em '+group.year);assert.deepEqual(group.players,rows.map(r=>r.name),'jogadores em ordem de vencimento em '+group.year);}
  for(const r of expectedForeigners){const card=page.locator('.foreigner-card').filter({hasText:r.fullName||r.name});assert.equal(await card.count(),1,'cartão único para '+r.name);assert.equal(await card.locator('.player-birth').textContent(),'D.N.: '+r.birthDate.split('-').reverse().join('/'));assert.equal(await card.locator('.foreigner-contract-end').textContent(),'Venc.: '+r.end.split('-').reverse().join('/'));}
  const statColors=await page.evaluate(()=>Object.fromEntries(['returns','limit','over'].map(k=>[k,getComputedStyle(document.querySelector('.foreigner-stat--'+k+' strong')).color])));
  assert.deepEqual(statColors,{returns:'rgb(104, 211, 145)',limit:'rgb(143, 211, 255)',over:'rgb(255, 113, 128)'});
  assert.equal(await page.locator('.foreigner-contract-end').first().evaluate(el=>getComputedStyle(el).color),'rgb(255, 209, 122)');
  assert.equal(await page.locator('.foreigner-return').first().evaluate(el=>getComputedStyle(el).color),'rgb(104, 211, 145)','retorno de empréstimo usa verde');
  assert.deepEqual(await page.locator('.foreigner-return').evaluateAll(nodes=>[...new Set(nodes.map(el=>getComputedStyle(el).color))]),['rgb(104, 211, 145)'],'todos os retornos usam verde');
  const sourcesPanel=page.locator('.sources-panel'),sourcesToggle=page.locator('.sources-toggle');
  assert.equal(await sourcesPanel.evaluate(el=>el.open),false,'fontes começam recolhidas');
  assert.match(await sourcesToggle.innerText(),/Fontes e histórico/);
  await sourcesToggle.click();assert.equal(await sourcesPanel.evaluate(el=>el.open),true,'seta expande fontes');
  assert.equal(await page.locator('#sources').isVisible(),true,'conteúdo das fontes visível ao expandir');
  await sourcesToggle.click();assert.equal(await sourcesPanel.evaluate(el=>el.open),false,'seta recolhe fontes');

  await page.goto('http://127.0.0.1:8765/contratos.html');
  await page.waitForFunction(()=>!document.getElementById('xlsx').disabled);
  assert.equal(await page.locator('.player').count(),expected.rows.length);
  assert.equal(await page.locator('.player .player-age').count(),expected.rows.length);
  for(const width of [320,360,390,1440]){await page.setViewportSize({width,height:844});await page.evaluate(()=>document.fonts.ready);const failures=await page.locator('.player .player-age').evaluateAll(nodes=>nodes.filter(el=>{const r=document.createRange();r.selectNodeContents(el);const rects=[...r.getClientRects()].filter(x=>x.width>0);const box=el.getBoundingClientRect(),card=el.closest('.player').getBoundingClientRect();return getComputedStyle(el).whiteSpace!=='nowrap'||rects.some(x=>Math.abs(x.top-rects[0].top)>2)||box.right>card.right+1||box.left<card.left-1}).map(el=>el.textContent));assert.deepEqual(failures,[], 'idade e D.N. na mesma linha a '+width+'px');}
  for(const width of [320,360,390,1440]){await page.setViewportSize({width,height:844});await page.evaluate(()=>document.fonts.ready);const failures=await page.locator('#foreigners-list .player-age').evaluateAll(nodes=>nodes.filter(el=>{const range=document.createRange();range.selectNodeContents(el);const rects=[...range.getClientRects()].filter(x=>x.width>0);const box=el.getBoundingClientRect(),card=el.closest('.foreigner-card').getBoundingClientRect();return getComputedStyle(el).whiteSpace!=='nowrap'||rects.some(x=>Math.abs(x.top-rects[0].top)>2)||box.right>card.right+1||box.left<card.left-1}).map(el=>el.textContent));assert.deepEqual(failures,[], 'idade e D.N. dos estrangeiros sem quebra/overflow a '+width+'px');}await page.setViewportSize(viewport);
  assert.equal(await page.locator('.player .player-names').count(),expected.rows.length);
  const displayed=await page.locator('.player .player-names').allTextContents();
  for(const r of expected.rows){const full=r.fullName||r.name;assert.ok(displayed.includes(full+(r.preferredAlias?' ('+r.preferredAlias+')':'')));}
  assert.ok(displayed.every(t=>!t.includes(' / ')));
  for(const [name,alias] of [['Cuiabano','Cuiabano'],['Johan Rojas','Rojas'],['Puma Rodríguez','Puma'],['JV Fonseca','Mutano'],['Paulo Henrique','PH']]){const r=expected.rows.find(x=>x.name===name);assert.ok(r);assert.equal(r.preferredAlias,alias);assert.ok(displayed.includes(r.fullName+' ('+alias+')'));}
  await page.locator('#search').fill('Bebanz');assert.equal(await page.locator('.player').count(),1);assert.match(await page.locator('.player .player-names').textContent(),/Puma/);await page.locator('#search').fill('');
  assert.equal(await page.locator('.player .player-birth').count(),expected.rows.length);
  assert.equal(await page.locator('.player .player-age .player-birth').count(),expected.rows.length);
  assert.equal(expected.rows.filter(r=>!r.birthDate).length,0);
  assert.ok(await page.locator('.player .player-age').allTextContents().then(a=>a.every(t=>/^\(\d+ anos – D\.N\.: \d{2}\/\d{2}\/\d{4}\)$/.test(t))));
  assert.equal(await page.locator('.player .contract-end').count(),expected.rows.length);
  for(const r of expected.rows){const card=page.locator('.player').filter({has:page.locator('b').filter({hasText:r.fullName||r.name})});if(await card.count()!==1)continue;assert.equal(await card.locator('.player-birth').textContent(),'D.N.: '+(r.birthDate?r.birthDate.split('-').reverse().join('/'):'A confirmar'));assert.equal(await card.locator('.contract-end').textContent(),'Venc.: '+(r.end?r.end.split('-').reverse().join('/'):'A confirmar'));}
  assert.equal(await page.locator('#returns .player-birth').count(),expected.returns.length);
  assert.equal(await page.locator('#loans .player-birth').count(),expected.loans.length);
  assert.deepEqual(await page.evaluate(()=>[ageAt('2003-02-11','2026-02-10'),ageAt('2003-02-11','2026-02-11'),ageAt('2008-02-29','2026-03-01'),ageAt('2008-02-30','2026-12-05')]),[22,23,18,null]);
  assert.deepEqual(await page.locator('nav a').allTextContents().then(a=>a.slice(-4)),['Contratos','Contratações Vasco SAF','Radar de Viagens','Ranking CBF']);
  await page.locator('#search').fill('Pablo');assert.ok(await page.locator('.player').count()>=1);
  assert.ok(await page.locator('.player').count()<expected.rows.length);
  const size=await page.locator('#art').evaluate(c=>[c.width,c.height]);if(name==='desktop')assert.ok(size[0]>=3000&&size[1]>=3000);else assert.ok(size[0]<3000,'Mobile must not allocate high-resolution preview on opening');
  const [png]=await Promise.all([page.waitForEvent('download'),page.locator('#png').click()]);
  assert.equal(png.suggestedFilename(),'vascaino-1898-contratos.png');
  await png.saveAs('portal-contratos-'+name+'.png');
  const pngBytes=readFileSync('portal-contratos-'+name+'.png');assert.ok(pngBytes.readUInt32BE(16)>=3000&&pngBytes.readUInt32BE(20)>=3000,'High resolution export retained');
  const [xls]=await Promise.all([page.waitForEvent('download'),page.locator('#xlsx').click()]);
  assert.equal(xls.suggestedFilename(),'vascaino-1898-contratos.xlsx');
  await xls.saveAs('/tmp/contratos-'+name+'.xlsx');
  execFileSync('python3',['-c','import sys,zipfile,xml.etree.ElementTree as E; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; ns={"s":"http://schemas.openxmlformats.org/spreadsheetml/2006/main"}; w=E.fromstring(z.read("xl/workbook.xml")); assert len(w.findall(".//s:sheet",ns))==6; s=E.fromstring(z.read("xl/worksheets/sheet1.xml")); assert len(s.findall(".//s:row",ns))==int(sys.argv[2])+1','/tmp/contratos-'+name+'.xlsx',String(expected.rows.length)]);
  await page.locator('#copytext').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('copiados'));
  const copied=await page.evaluate(()=>navigator.clipboard.readText());assert.ok(copied.includes(expected.rows[0].fullName)&&copied.includes(expected.rows.at(-1).fullName)&&copied.includes('Nome esportivo / apelido')&&copied.includes('Idade')&&copied.includes('Data de nascimento (D.N.)')&&copied.includes('Vencimento do contrato / vínculo'));
  await page.locator('#copy').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('Imagem integral copiada'));
  assert.deepEqual(errors,[]); console.log(name+': filtros, PNG '+size.join('x')+', XLSX seis abas, cópia integral e ausência de erros: OK');
  await context.close();
 }
}finally{await browser.close()}
await import('./test_transfers_browser.mjs');
