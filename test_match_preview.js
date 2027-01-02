const assert = require('node:assert/strict');
const {analysisCutoffs,headToHead,formFor,venueRecord,modelProbabilities,chooseFixture,flatSeason,upcomingVascoFixtures,calendarDifficultyForMatch,calendarDifficultyHTML}=require('./match-preview.js');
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

const difficultyData={
 season:2026,
 seasonRecords:{2026:{total:38}},
 rounds:{
  '1':{status:'complete',table:[{team:'Vasco',position:10},{team:'Vitória',position:13}],matches:[
   {home:'Vasco',away:'Vitória',h:2,a:0,date:'01/11/2026 18:00',status:'complete'},
   {home:'Flamengo',away:'Vasco',h:1,a:1,date:'05/11/2026 18:00',status:'complete'},
   {home:'Vasco',away:'Bahia',h:1,a:0,date:'09/11/2026 18:00',status:'complete'},
   {home:'Vitória',away:'Fluminense',h:2,a:0,date:'11/11/2026 18:00',status:'complete'},
   {home:'Botafogo',away:'Vasco',h:0,a:1,date:'15/11/2026 18:00',status:'complete'},
   {home:'Vitória',away:'Santos',h:2,a:3,date:'29/11/2026 18:00',status:'complete'}
  ]},
  '38':{status:'future',matches:[
   {home:'Vasco',away:'Vitória',h:null,a:null,date:'02/12/2026 21:30',status:'scheduled'},
   {home:'Flamengo',away:'Vasco',h:null,a:null,date:'05/12/2026 19:00',status:'scheduled'},
   {home:'Vasco',away:'Santos',h:null,a:null,date:'08/12/2026 19:00',status:'scheduled'},
   {home:'Fluminense',away:'Vasco',h:null,a:null,date:'11/12/2026 19:00',status:'scheduled'},
   {home:'Vasco',away:'Bahia',h:null,a:null,date:'14/12/2026 19:00',status:'scheduled'},
   {home:'Cruzeiro',away:'Vasco',h:null,a:null,date:'17/12/2026 19:00',status:'scheduled'}
  ]}
 }
};
const difficultyMatches=flatSeason(difficultyData,2026);
const difficultyNow=new Date('2026-12-01T12:00:00-03:00');
const nextFive=upcomingVascoFixtures(difficultyMatches,difficultyNow);
assert.equal(nextFive.length,5);
assert.equal(nextFive[0].away,'Vitória');
assert.equal(nextFive[4].away,'Bahia');
const rating=calendarDifficultyForMatch(nextFive[0],difficultyData,difficultyMatches);
assert.equal(rating.vascoHome,true);
assert.equal(rating.tableRound,1);
assert.ok(Number.isFinite(rating.score)&&rating.score>=0&&rating.score<=100);
assert.ok(['Difícil','Mais ou menos','Tranquilo'].includes(rating.level));
const difficultyHtml=calendarDifficultyHTML(difficultyData,2026,difficultyMatches,difficultyNow);
assert.match(difficultyHtml,/Dificuldade do calendário/);
assert.match(difficultyHtml,/Próximos 5/);
assert.match(difficultyHtml,/VIT/);
assert.match(difficultyHtml,/Jogo em casa/);
assert.match(difficultyHtml,/02\/12/);
const lastGameData={season:2026,seasonRecords:{2026:{total:38}},rounds:{
 '36':{status:'complete',table:[{team:'Vasco',position:10},{team:'Vitória',position:13}],matches:[]},
 '38':{status:'future',matches:[{home:'Vasco',away:'Vitória',h:null,a:null,date:'02/12/2026 21:30',status:'scheduled'}]}
}};
const lastGameHtml=calendarDifficultyHTML(lastGameData,2026,flatSeason(lastGameData,2026),difficultyNow);
assert.match(lastGameHtml,/Último jogo da temporada/);
const preseason2027={season:2027,status:'preseason',rounds:{}};
assert.match(calendarDifficultyHTML(preseason2027,2027),/Calendário de jogos ainda não publicado para 2027/);
const scheduled2027={season:2027,status:'preseason',rounds:{
 '1':{status:'future',matches:[{home:'Vasco',away:'Flamengo',h:null,a:null,date:'27/01/2027 19:00',status:'scheduled'}]}
}};
const html2027=calendarDifficultyHTML(scheduled2027,2027,flatSeason(scheduled2027,2027),new Date('2026-12-01T12:00:00-03:00'));
assert.match(html2027,/Próximo jogo/);
assert.match(html2027,/Flamengo|FLA/);
assert.match(html2027,/<strong class="is-hard">Difícil<\/strong>|<strong class="is-medium">Mais ou menos<\/strong>|<strong class="is-easy">Tranquilo<\/strong>/);

console.log('match-preview tests passed');

// Latest final includes the match in statistics, never in pre-match probabilities.
const final38={season:2026,round:38,home:'Vasco',away:'Vitória',h:3,a:0,date:'02/12/2026 21:30',status:'complete'};
const final37={season:2026,round:37,home:'Vasco',away:'Vitória',h:0,a:1,date:'28/11/2026 19:30',status:'complete'};
const finals=[final37,final38];
const cuts=analysisCutoffs(final38,finals);
assert.deepEqual(cuts,{pre:'2026-12-02',stats:'2026-12-03',post:true});
assert.equal(headToHead('Vasco','Vitória',finals,cuts.stats).wins.Vasco,1);
assert.equal(headToHead('Vasco','Vitória',finals,cuts.pre).wins.Vasco,0);
assert.equal(formFor('Vasco',finals,cuts.stats,'home').at(-1).score,'3 × 0');
assert.equal(formFor('Vitória',finals,cuts.stats,'away').at(-1).code,'D');
assert.equal(venueRecord('Vasco','home',finals,cuts.stats).j,2);
assert.equal(analysisCutoffs(final37,finals).post,false);
assert.equal(analysisCutoffs({...final38,status:'scheduled',h:null,a:null},finals).post,false);
console.log('Post-match boundaries passed');
