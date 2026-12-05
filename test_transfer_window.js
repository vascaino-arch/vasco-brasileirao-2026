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

// FIFA notices: all five event boundaries, in Brasília time, plus overlapping alerts.
const fifaCode=html.split('/* FIFA_EVENTS_2027_START */')[1]?.split('/* FIFA_EVENTS_2027_END */')[0];
assert.ok(fifaCode);vm.runInContext(fifaCode,ctx);
const events=vm.runInContext('FIFA_EVENTS_2027',ctx);
assert.equal(events.filter(e=>e.type==='fifa').length,4);
assert.ok(events.filter(e=>e.type==='fifa').every(e=>e.lead===15));
assert.equal(events.find(e=>e.type==='women').lead,30);
const day=86400000;
for(const e of events){const start=Date.parse(e.start+'T03:00:00Z'),end=Date.parse(e.end+'T03:00:00Z');const find=n=>ctx.fifaEventStates(new Date(n)).find(s=>s.title===e.title);
 assert.equal(find(start-e.lead*day-1),undefined,e.title+' before notice');
 assert.equal(find(start-e.lead*day).days,e.lead);
 assert.equal(find(start-1).days,1);
 assert.equal(find(start).active,true);
 assert.equal(find(start).days,(end-start)/day+1);
 assert.equal(find(end+day-1).days,1);
 assert.equal(find(end+day),undefined,e.title+' after end');
}
assert.equal(ctx.fifaEventStates(new Date('2027-06-07T15:00:00Z')).length,2);
assert.equal(ctx.fifaEventStates(new Date('2026-12-05T22:00:00Z')).length,0);
assert.ok(html.includes('id="fifaDate2027"')&&html.includes('id="womenWorldCup2027"'));
console.log('FIFA events: 35 boundary assertions and overlap/visibility checks passed.');
