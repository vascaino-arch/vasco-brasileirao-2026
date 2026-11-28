const assert = require('node:assert/strict');
const {headToHead,formFor,venueRecord,modelProbabilities,chooseFixture,flatSeason}=require('./match-preview.js');
const games=[
 {season:2026,round:1,home:'Atlético-MG',away:'Vasco',h:2,a:1,date:'01/02/2026',status:'complete'},
 {season:2026,round:2,home:'Vasco',away:'Atlético-MG',h:3,a:0,date:'08/02/2026',status:'complete'},
 {season:2026,round:3,home:'Atlético-MG',away:'Vasco',h:1,a:1,date:'15/02/2026',status:'complete'},
 {season:2026,round:4,home:'Vasco',away:'Flamengo',h:1,a:0,date:'20/02/2026',status:'complete'},
 {season:2026,round:5,home:'Flamengo',away:'Atlético-MG',h:0,a:2,date:'25/02/2026',status:'complete'}
];
const h=headToHead('Atlético-MG','Vasco',games,'2026-02-16');
assert.equal(h.rows.length,3);
assert.equal(h.wins['Atlético-MG'],1);
assert.equal(h.wins.Vasco,1);
assert.equal(h.draws,1);
assert.equal(h.totalGoals,8);
assert.equal(h.goalsAtHome.Vasco,3);
assert.equal(h.goalsAway.Vasco,2);
assert.equal(formFor('Vasco',games,'2026-02-16').map(x=>x.code).join(''),'DVE');
assert.equal(formFor('Atlético-MG',games,'2026-02-26','home').map(x=>x.code).join(''),'VE');
assert.equal(formFor('Vasco',games,'2026-02-16','away').map(x=>x.code).join(''),'DE');
const home=venueRecord('Atlético-MG','home',games,'2026-02-26');
assert.equal(home.j,2);
assert.equal(home.w,1);
const away=venueRecord('Vasco','away',games,'2026-02-16');
assert.equal(away.j,2);
const empty=modelProbabilities('Atlético-MG','Vasco',[],[],2026,null);
assert.equal(empty.home,null);
const p=modelProbabilities('Atlético-MG','Vasco',games,games,2026,'2026-02-26');
assert.ok(Math.abs(p.home+p.draw+p.away-100)<1e-8);
assert.ok(p.home>0&&p.draw>0&&p.away>0);
const derived=flatSeason({rounds:{
 '1':{status:'complete',matches:[{home:'Atlético-MG',away:'Vasco',h:2,a:1,date:'29/01/2026'}]},
 '2':{status:'partial',matches:[{home:'Vasco',away:'Atlético-MG',h:null,a:null,date:'05/02/2026 20:00'}]}
}},2026);
assert.equal(derived[0].status,'complete');
assert.equal(derived[1].status,'scheduled');
assert.equal(formFor('Vasco',derived,'2026-02-06').length,1);
const next=chooseFixture([...games,{season:2026,round:6,home:'Atlético-MG',away:'Vasco',h:null,a:null,date:'01/03/2026 18:00',status:'scheduled'}],2026,2026,new Date('2026-02-27T12:00:00-03:00'));
assert.equal(next.round,6);
console.log('match-preview tests passed');
