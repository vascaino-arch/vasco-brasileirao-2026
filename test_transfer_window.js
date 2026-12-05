// Boundary checks for the transfer window logic embedded in index.html.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const code=html.split('/* TRANSFER_WINDOW_2027_START */')[1]?.split('/* TRANSFER_WINDOW_2027_END */')[0];
assert.ok(code,'Missing embedded transfer-window code');
const ctx=vm.createContext({Intl,Date});
vm.runInContext(code,ctx);
const cases=[["2026-12-05T22:00:00Z",false,30],["2027-01-04T02:59:59Z",false,1],["2027-01-04T03:00:00Z",true,58],["2027-03-03T02:59:59Z",true,1],["2027-03-03T03:00:00Z",false,138],["2027-07-19T02:59:59Z",false,1],["2027-07-19T03:00:00Z",true,54],["2027-09-11T02:59:59Z",true,1],["2027-09-11T03:00:00Z",false,null],["2028-01-01T03:00:00Z",false,null]];
for(const [date,open,days] of cases){const s=ctx.transferWindowState(new Date(date));assert.equal(s.open,open,date);assert.equal(s.days,days,date);}
const svg=fs.readFileSync('calendario-2027.svg','utf8');
for(const [start,end] of vm.runInContext('TRANSFER_WINDOWS_2027',ctx)){const short=d=>d.slice(8)+'/'+d.slice(5,7);assert.ok(svg.includes(short(start)+'–'+short(end)),'Calendar dates differ');}
assert.ok(html.includes('id="transferWindow2027"'));
assert.ok(html.includes("el.hidden=!(portalView==='temporada'&&selectedSeason===2027)"));
console.log('Transfer windows: '+cases.length+' boundary cases passed.');
