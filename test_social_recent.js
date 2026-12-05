const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),extras=fs.readFileSync('extras.js','utf8');
const ctx=vm.createContext({Intl,Date});
const parser=html.slice(html.indexOf("const portalZone="),html.indexOf("function portalDateLabel"));
const raw=html.match(/function portalMatchRaw\(m\)\{[^\n]+\}/)[0];
vm.runInContext(parser+'\n'+raw+'\n'+extras.split('/* SOCIAL_RECENT_START */')[1].split('/* SOCIAL_RECENT_END */')[0],ctx);
const base=JSON.parse(fs.readFileSync('data.json'));
const five=ctx.socialRecentGames(base,2026,5),ten=ctx.socialRecentGames(base,2026,10);
assert.equal(five.length,5);assert.equal(ten.length,10);
assert.equal(five[0].opponent,'Chapecoense');assert.equal(five[0].r,21);assert.equal(five[0].gf,2);assert.equal(five[0].ga,0);
assert.equal(five.at(-1).r,38);assert.ok(ten.some(m=>m.r===21));assert.ok(ten.every((m,i)=>!i||m.sort>=ten[i-1].sort));
const next={season:2027,rounds:{1:{status:'partial',matches:[{home:'Vasco',away:'Bahia',status:'complete',h:2,a:0,date:'2027-02-10'},{home:'Vasco',away:'Santos',status:'live',h:1,a:0,date:'2027-02-11'}]},2:{status:'complete',matches:[{home:'Vasco',away:'Vitória',h:1,a:0,date:'2027-02-01'}]},3:{status:'complete',matches:[{home:'Vasco',away:'Remo',h:1,a:0,date:'',conflict:true}]}}};
assert.equal(ctx.socialRecentGames(next,2027,10).map(x=>x.r).join(','),'2,1');
assert.equal(ctx.socialRecentGames(next,2028,5).length,0);
assert.equal(ctx.socialRecentGames({season:2028,rounds:{}},2028,10).length,0);
console.log('Social art chronology: all assertions passed (R21 Chapecoense, R38, 5/10, partial round, future seasons).');

// Indicators use only the selected completed matches, even for an incomplete sample.
const a5=ctx.socialRecentStats(five),a10=ctx.socialRecentStats(ten);
assert.equal(a5.points,12);assert.equal(a5.rate,80);assert.equal(a5.gf,9);assert.equal(a5.ga,2);
assert.equal(a10.points,19);assert.ok(Math.abs(a10.rate-63.33333333333333)<1e-9);assert.equal(a10.gf,16);assert.equal(a10.ga,10);
assert.equal(ctx.socialRecentPercent(a10.rate),'63,3%');
const short=ctx.socialRecentStats([{gf:1,ga:1},{gf:2,ga:0}]);assert.equal(short.points,4);assert.equal(short.gf,3);assert.equal(short.ga,1);assert.equal(ctx.socialRecentPercent(short.rate),'66,7%');
const none=ctx.socialRecentStats([]);assert.equal(none.rate,null);assert.equal(none.gf,null);assert.equal(none.ga,null);assert.equal(ctx.socialRecentPercent(none.rate),'—');
console.log('Social art indicators: 5/10 real results, partial sample and empty season passed.');

// Campaign summary colors: capture the actual canvas text calls for both formats.
const summaryCode=extras.split("if(type==='summary'){")[1].split("else if(type==='distance')")[0];
assert.ok(summaryCode,'Campaign summary renderer exists');
for(const wide of [false,true]){
 const calls=[];
 const render=vm.runInNewContext('(function(){'+summaryCode.slice(0,summaryCode.lastIndexOf('}'))+'})',{wide,W:wide?1920:1080,H:wide?1080:1350,pad:65,v:{w:15,d:8,l:15,points:53},rankText:()=> '9º',pct:()=> '46,5%',txt:(s,x,y,size,color='#fff')=>calls.push({s,color})});
 render();
 for(const [label,value,color] of [['VITÓRIAS',15,'#70dca4'],['EMPATES',8,'#ffc876'],['DERROTAS',15,'#ff7888']]){
  const idx=calls.findIndex(x=>x.s===label);
  assert.ok(idx>=0);assert.equal(calls[idx].color,color);assert.equal(calls[idx+1].s,value);assert.equal(calls[idx+1].color,color);
 }
 assert.equal(calls.find(x=>x.s==='46,5%').color,'#fff');
}
console.log('Campaign summary: W/D/L label and value colors verified for portrait and landscape.');

// Keep coaches immediately before the final methodology section, followed only by footer.
const reorder=html.slice(html.indexOf('function reorganizePortal(){'),html.indexOf('function showDataOrigin(){'));
const order=JSON.parse(reorder.match(/const order=(\[[^\n]+\]);/)[1].replace(/'/g,'"'));
assert.equal(order.at(-2),'coachPerformance');assert.equal(order.at(-1),'dados');assert.ok(!reorder.includes('app.appendChild(coach)'));
console.log('Portal section order: coaches immediately before final data and methodology.');
