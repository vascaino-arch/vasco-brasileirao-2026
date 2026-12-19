import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin=process.env.PORTAL_TEST_ORIGIN||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.PORTAL_TEST_CHROME});
try{
 for(const width of [1440,390]){
  const context=await browser.newContext({
   viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,
   serviceWorkers:'block',acceptDownloads:true
  });
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===new URL(origin).origin||url.hostname==='cdn.jsdelivr.net'?route.continue():route.abort();
   });
   const nav=page.getByRole('navigation',{name:/^(Temporadas e histórico|Navegação do portal)$/});
   async function verifyNavigation(){
    const ranking=nav.getByText('Ranking CBF',{exact:true});
    await ranking.waitFor();
    const items=await nav.locator('a, button').allTextContents();
    const start=items.indexOf('Contratos');
    assert.ok(start>=0);
    assert.deepEqual(items.slice(start,start+4),['Contratos','Contratações Vasco SAF','Radar de Viagens','Ranking CBF']);
    for(const label of ['Contratos','Contratações Vasco SAF','Radar de Viagens','Ranking CBF'])assert.equal(items.filter(x=>x===label).length,1);
    assert.ok(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   }
   const ranking=page.locator('#rankingCbfPanel');
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await verifyNavigation();
   await ranking.waitFor({state:'visible'});
   assert.equal(await ranking.count(),1);
   assert.equal(await ranking.locator('.ranking-vasco').count(),1);
   assert.match(await nav.locator('[aria-current="page"]').innerText(),/2027.*Atual/);
   await page.locator('#seasonIntro').waitFor({state:'visible'});
   await page.locator('#seasonPick option[value="2025"]').waitFor({state:'attached'});
   await page.locator('#seasonPick').selectOption('2025');
   await page.waitForURL(/ano=2025/);
   await verifyNavigation();
   await nav.getByText('Ranking CBF',{exact:true}).click();
   await page.waitForURL(/aba=ranking/);
   await verifyNavigation();
   await ranking.waitFor({state:'visible'});
   assert.equal(await ranking.count(),1);
   for(const view of ['historico','comparativos','ano=2026','ano=2027']){
    await page.goto(origin+'/?'+(view.includes('=')?view:'aba='+view),{waitUntil:'domcontentloaded'});
    await verifyNavigation();
   }
   await nav.getByRole('link',{name:'Contratos',exact:true}).click();
   await page.waitForURL(/contratos\.html$/);
   await verifyNavigation();
   await nav.getByRole('link',{name:'Contratações Vasco SAF',exact:true}).click();
   await page.waitForURL(/aba=contratacoes$/);
   await verifyNavigation();
   const art=page.locator('#safTransferArt svg');
   await art.waitFor({state:'visible'});
   assert.equal(await art.getByText('VASCAÍNO 1898',{exact:true}).count(),2);
   assert.equal(await art.getByText('ADMAR LOPES',{exact:true}).count(),1);
   const geometry=await art.evaluate(svg=>{
    const texts=[...svg.querySelectorAll('text')];
    const marks=texts.filter(node=>node.textContent==='VASCAÍNO 1898');
    const boxes=marks.map(node=>node.getBBox());
    const viewport=svg.closest('.saf-art-scroll').getBoundingClientRect();
    const overlaps=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
    return {
     corners:boxes[0].x>svg.viewBox.baseVal.width*.75&&boxes[0].y<50&&boxes[1].x<70&&boxes[1].y>svg.viewBox.baseVal.height-65,
     overlap:texts.some(node=>!marks.includes(node)&&boxes.some(box=>overlaps(box,node.getBBox()))),
     fit:viewport.left>=0&&viewport.right<=innerWidth+1
    };
   });
   assert.deepEqual(geometry,{corners:true,overlap:false,fit:true});
   for(const [id,ext,validate] of [
    ['safTransferPng','png',bytes=>{assert.equal(bytes.toString('ascii',1,4),'PNG');assert.equal(bytes.readUInt32BE(16),5400);}],
    ['safTransferPdf','pdf',bytes=>assert.equal(bytes.toString('ascii',0,5),'%PDF-')],
    ['safTransferXlsx','xlsx',bytes=>{
     assert.equal(bytes.readUInt32LE(0),0x04034b50);
     for(const field of ['xl/worksheets/sheet1.xml','Admar Lopes','Valor em R$', 'Carlos Cuesta'])
      assert.ok(bytes.includes(field),field);
    }]
   ]){
    const [file]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#'+id).click()]);
    assert.match(file.suggestedFilename(),new RegExp('\\.'+ext+'$'));
    validate(await readFile(await file.path()));
   }
   assert.deepEqual(errors,[]);
   console.log('PASS navegação, ranking, marcas e downloads PNG/PDF/XLSX a '+width+' px');
  }finally{await context.close();}
 }
}finally{await browser.close();}
