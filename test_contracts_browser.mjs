import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const expected=JSON.parse(readFileSync('contratos-2027.json','utf8'));
const browser=await chromium.launch({headless:true});
try{
 for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
  const context=await browser.newContext({viewport,acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/contratos.html');
  await page.waitForFunction(()=>!document.getElementById('xlsx').disabled);
  assert.equal(await page.locator('.player').count(),expected.rows.length);
  await page.locator('#search').fill('Pablo');assert.ok(await page.locator('.player').count()>=1);
  assert.ok(await page.locator('.player').count()<expected.rows.length);
  const size=await page.locator('#art').evaluate(c=>[c.width,c.height]);assert.ok(size[0]>=3000&&size[1]>=3000);
  const [png]=await Promise.all([page.waitForEvent('download'),page.locator('#png').click()]);
  await png.saveAs('portal-contratos-'+name+'.png');
  const [xls]=await Promise.all([page.waitForEvent('download'),page.locator('#xlsx').click()]);
  await xls.saveAs('/tmp/contratos-'+name+'.xlsx');
  execFileSync('python3',['-c','import sys,zipfile,xml.etree.ElementTree as E; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; ns={"s":"http://schemas.openxmlformats.org/spreadsheetml/2006/main"}; w=E.fromstring(z.read("xl/workbook.xml")); assert len(w.findall(".//s:sheet",ns))==6; s=E.fromstring(z.read("xl/worksheets/sheet1.xml")); assert len(s.findall(".//s:row",ns))==int(sys.argv[2])+1','/tmp/contratos-'+name+'.xlsx',String(expected.rows.length)]);
  await page.locator('#copytext').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('copiados'));
  const copied=await page.evaluate(()=>navigator.clipboard.readText());assert.ok(copied.includes(expected.rows[0].name)&&copied.includes(expected.rows.at(-1).name));
  await page.locator('#copy').click();await page.waitForFunction(()=>document.getElementById('message').textContent.includes('Imagem integral copiada'));
  assert.deepEqual(errors,[]); console.log(name+': filtros, PNG '+size.join('x')+', XLSX seis abas, cópia integral e ausência de erros: OK');
  await context.close();
 }
}finally{await browser.close()}