// Build a self-contained, server-rendered contracts page from the canonical data.
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=readFileSync('contratos.html','utf8');
const js=readFileSync('contratos.js','utf8');
const db=JSON.parse(readFileSync('contratos-2027.json','utf8'));
assert.ok(Array.isArray(db.rows)&&db.rows.length>0);
const ids=new Map();
const document={getElementById(id){if(!ids.has(id))ids.set(id,{value:'',innerHTML:''});return ids.get(id)}};
const sandbox=vm.createContext({document,Intl,Date,console,db});
vm.runInContext(js.replace(/if\(typeof document!==['"]undefined['"]\)init\(\);\s*$/,''),sandbox);
vm.runInContext("data=db;render();renderForeigners();$('moves').innerHTML=table([...data.movements,...data.rows.filter(r=>r.proposedEnd||r.note&&/saída|compra|liberad/i.test(r.note))]);$('returns').innerHTML=table(data.returns);$('loans').innerHTML=table(data.loans);$('sources').innerHTML=Object.entries(data.sources).map(([k,s])=>'<p>'+refs({sources:[k]})+' '+esc(s.status||'')+'</p>').join('');$('changes').innerHTML=data.changes.map(r=>'<p>'+esc(fmt(r.date))+' · '+esc(r.note)+'</p>').join('');",sandbox);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let out=html;
for(const id of ['years','moves','returns','loans','sources','changes','foreigners-summary','foreigners-list','foreigners-exits','foreigners-rules']){
 const re=new RegExp('(<div id="'+id+'"[^>]*>)</div>');
 assert.ok(re.test(out),'Missing static container '+id);
 out=out.replace(re,(_,start)=>start+document.getElementById(id).innerHTML+'</div>');
}
out=out.replace('<p id="coverage" role="status">Carregando…</p>','<p id="coverage" role="status">'+esc(db.coverage)+'</p>');
out=out.replace('<p id="checked"></p>','<p id="checked">Base publicada: '+esc(db.checked)+' · '+db.rows.length+' registros de contrato.</p>');
const embedded=JSON.stringify(db).replace(/</g,'\\u003c');
const inline=js.replace(/<\/script/gi,'<\\/script');
const scriptTag=/<script src="\.\/contratos\.js\?v=\d+"><\/script>/;
assert.ok(scriptTag.test(out),'Missing script');
out=out.replace(scriptTag,()=>'<script id="contracts-embedded" type="application/json">'+embedded+'</script><script>'+inline+'</script>');
out=out.replace('</head>','<noscript><style>.tools{display:none}</style></noscript></head>');
assert.equal((document.getElementById("years").innerHTML.match(/class="player">/g)||[]).length,db.rows.length);
writeFileSync(process.argv[2]||'public/contratos.html',out);
console.log('Contratos autossuficiente: '+db.rows.length+' registros, '+Buffer.byteLength(out)+' bytes.');
