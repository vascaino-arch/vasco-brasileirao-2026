import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
const cases=[
 ['2027-03-07T02:59:59Z',null,null],
 ['2027-03-07T03:00:00Z',['Data-FIFA 1/4','Início em 15 dias'],null],
 ['2027-03-22T03:00:00Z',['Data-FIFA 1/4','Restam 9 dias'],null],
 ['2027-03-31T02:59:59Z',['Data-FIFA 1/4','Resta 1 dia'],null],
 ['2027-03-31T03:00:00Z',null,null],
 ['2027-05-23T03:00:00Z',['Data-FIFA 2/4','Início em 15 dias'],null],
 ['2027-05-25T03:00:00Z',['Data-FIFA 2/4','Início em 13 dias'],['Copa do Mundo Feminina da FIFA 2027™','Início em 30 dias']],
 ['2027-06-07T03:00:00Z',['Data-FIFA 2/4','Restam 9 dias'],['Copa do Mundo Feminina da FIFA 2027™','Início em 17 dias']],
 ['2027-06-16T03:00:00Z',null,['Copa do Mundo Feminina da FIFA 2027™','Início em 8 dias']],
 ['2027-06-24T03:00:00Z',null,['Copa do Mundo Feminina da FIFA 2027™','Restam 32 dias']],
 ['2027-07-26T02:59:59Z',null,['Copa do Mundo Feminina da FIFA 2027™','Resta 1 dia']],
 ['2027-07-26T03:00:00Z',null,null],
 ['2027-09-05T03:00:00Z',['Data-FIFA 3/4','Início em 15 dias'],null],
 ['2027-10-06T03:00:00Z',null,null],
 ['2027-10-24T03:00:00Z',['Data-FIFA 4/4','Início em 15 dias'],null],
 ['2027-11-17T03:00:00Z',null,null]
];
let passed=0;
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const label=viewport.width<500?'mobile':'desktop';
  const ctx=await browser.newContext({viewport,timezoneId:'America/Sao_Paulo',serviceWorkers:'block',locale:'pt-BR'});
  const page=await ctx.newPage();
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(cases[0][0]));
  await page.goto(origin+'/?ano=2027',{waitUntil:'domcontentloaded'});
  await page.locator('#seasonIntro').waitFor({state:'visible',timeout:30000});
  async function check(id,expected,color){
   const el=page.locator('#'+id);
   assert.equal(await el.isVisible(),Boolean(expected),id+' visibility');
   if(expected){assert.equal(await page.locator('#'+id+'Title').innerText(),expected[0]);assert.ok((await page.locator('#'+id+'Countdown').innerText()).includes(expected[1]));assert.equal(await el.evaluate(e=>getComputedStyle(e).backgroundColor),color);assert.ok(await el.evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1));}
  }
  for(const [date,fifa,women] of cases){
   await page.clock.setFixedTime(new Date(date));
   await page.evaluate(()=>refreshCalendarNotices());
   await check('fifaDate2027',fifa,'rgb(20, 43, 73)');
   await check('womenWorldCup2027',women,'rgb(64, 32, 57)');
   if(fifa&&women)await page.screenshot({path:'portal-alerts-'+label+'.png'});
   passed++;console.log('PASS '+label+' '+date);
  }
  // Verify automatic timer transition at midnight, without invoking refresh manually.
  await page.clock.install({time:new Date('2027-03-07T02:59:59Z')});
  await page.evaluate(()=>scheduleCalendarNotices());
  assert.equal(await page.locator('#fifaDate2027').isVisible(),false);
  await page.clock.fastForward(1500);
  await check('fifaDate2027',['Data-FIFA 1/4','Início em 15 dias'],'rgb(20, 43, 73)');
  passed++;console.log('PASS '+label+' automatic midnight');
  await page.goto(origin+'/?ano=2026',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('#fifaDate2027').isVisible(),false);
  assert.equal(await page.locator('#womenWorldCup2027').isVisible(),false);
  assert.deepEqual(errors,[]);
  passed++;console.log('PASS '+label+' 2026 isolation');
  await ctx.close();
 }
}finally{await browser.close();}
console.log('FIFA_BROWSER_PASSED='+passed);
