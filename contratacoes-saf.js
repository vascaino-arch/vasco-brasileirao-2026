/* Contratações SAF: visualização vetorial e downloads a partir da mesma base. */
(() => {
'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const fmt=n=>n==null?'N/D':Number(n).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const flat=d=>d.groups.flatMap(g=>g.rows), identified=r=>!['projeção','planejamento'].includes(r.status), sum=rs=>rs.filter(identified).reduce((s,r)=>s+(r.brlMillions??0),0), projection=rs=>rs.filter(r=>r.status==='projeção').reduce((s,r)=>s+(r.brlMillions??0),0);
const brand='vascaino-arch.github.io/vasco-brasileirao-2026/';
let state, art, pending=false;
function layout(data){
 const W=1800, colW=345, gap=9, margin=18, p=[]; let H=1040;
 const rect=(x,y,w,h,c,r=0)=>p.push({k:'rect',x,y,w,h,c,r});
 const txt=(x,y,t,size=13,c='#f7f7f8',bold=false,align='left')=>p.push({k:'text',x,y,t:String(t),size,c,bold,align});
 const cross=(x,y)=>{rect(x,y,28,28,'#f3f3f3',4);p.push({k:'cross',x:x+5,y:y+5,c:'#c82036'});};
 const logo=(x,y)=>{cross(x,y);txt(x+35,y+11,'VASCAÍNO 1898',15,'#f8f8f8',true);txt(x+35,y+25,brand,9,'#b7bec8');};
 const columns=[['Carlos Brazil'],['Paulo Bracks'],['Alexandre Mattos','Lúcio Barbosa (interino)','Pedro Martins'],['Marcelo Sant’Ana'],['Admar Lopes']];
 const seen=new Set(columns.flat());for(const d of data.directors)if(!seen.has(d.name))columns.push([d.name]);
 const maxW=Math.min(5,columns.length), all=data.directors.flatMap(flat);
 const director=(d,x,y)=>{
  const titleH=62;rect(x,y,colW,titleH,d.color||'#434b55',6);
  txt(x+9,y+18,d.name.toUpperCase(),d.name.length>24?15:18,'#fff',true);
  txt(x+9,y+35,d.period.length>50?d.period.slice(0,50)+'…':d.period,11,'#fff');
  txt(x+9,y+50,d.duration,11,'#fff',true);y+=titleH+4;
  rect(x,y,colW,17,'#222932',2);txt(x+5,y+12,'JOGADOR',10,'#cdd1d7',true);txt(x+158,y+12,'MOD.',10,'#cdd1d7');txt(x+225,y+12,'VALOR ORIGINAL',9,'#cdd1d7');txt(x+colW-5,y+12,'R$ MI',10,'#cdd1d7',true,'right');y+=20;
  for(const g of d.groups){
   rect(x,y,colW,19,d.color||'#434b55',3);txt(x+6,y+13,g.window.toUpperCase(),11,'#fff',true);y+=20;
   for(let i=0;i<g.rows.length;i++){const r=g.rows[i];rect(x,y,colW,17,i%2?'#171c23':'#20262e');txt(x+6,y+12,r.player+(r.status==='projeção'?' (estim.)':''),r.player.length>24?10:11);txt(x+158,y+12,r.mode,10);txt(x+225,y+12,r.original,10);txt(x+colW-5,y+12,fmt(r.brlMillions),11,'#f4f4f4',false,'right');y+=17;}
   const projected=projection(g.rows);rect(x,y,colW,18,'#303944');txt(x+6,y+12,projected?'SUBTOTAL COM PROJEÇÃO':'SUBTOTAL IDENTIFICADO',10,'#d4d8dd',true);txt(x+colW-5,y+13,'R$ '+fmt(sum(g.rows)+projected)+' mi',11,'#fff',true,'right');y+=23;
  }
  const rows=flat(d),amount=rows.some(r=>identified(r)&&r.brlMillions!=null)?'R$ '+fmt(sum(rows))+' mi':'N/D';
  rect(x,y,colW,21,'#f4c85e',3);txt(x+6,y+14,'TOTAL IDENTIFICADO',12,'#151515',true);txt(x+colW-5,y+14,amount,12,'#151515',true,'right');y+=25;
  if(projection(rows)){rect(x,y,colW,21,'#f4c85e',3);txt(x+6,y+14,'TOTAL COM PROJEÇÃO',11,'#151515',true);txt(x+colW-5,y+14,'R$ '+fmt(sum(rows)+projection(rows))+' mi',12,'#151515',true,'right');y+=25;}
  return y+9;
 };
 rect(0,0,W,5000,'#101114');
 rect(18,18,6,44,'#c82036',2);txt(35,37,'VASCO SAF  ·  CONTRATAÇÕES POR DIRETOR DE FUTEBOL',28,'#fff',true);txt(35,62,'Data-base: '+data.asOf.split('-').reverse().join('/')+'  •  Valores aproximados na moeda original e em reais da época',13,'#b7bec8');logo(W-340,17);
 const eras=[['TRANSIÇÃO PRÉ-SAF',1,'#454d57'],['ERA 777 PARTNERS / TRANSIÇÃO',2,'#323b46'],['ERA PEDRINHO',2,'#9c192d']];let ex=margin;for(const [label,n,c] of eras){const width=n*colW+(n-1)*gap;rect(ex,82,width,32,c,4);txt(ex+9,102,label,14,'#fff',true);ex+=width+gap;}
 let rowTop=125,rowBottom=rowTop;for(let i=0;i<columns.length;i++){if(i&&i%maxW===0){rowTop=rowBottom+15;rowBottom=rowTop;}let y=rowTop;const x=margin+(i%maxW)*(colW+gap);for(const name of columns[i]){const d=data.directors.find(q=>q.name===name);if(d)y=director(d,x,y);}rowBottom=Math.max(rowBottom,y);}
 let y=rowBottom+8;rect(margin,y,560,50,'#252b36',5);txt(margin+12,y+18,'TOTAL GERAL IDENTIFICADO',13,'#cdd1d7',true);txt(margin+12,y+40,'R$ '+fmt(sum(all))+' milhões',22,'#fff',true);
 rect(591,y,620,50,'#971d2e',5);txt(603,y+18,'TOTAL PROJETADO',13,'#fff',true);txt(603,y+40,'R$ '+fmt(sum(all)+projection(all))+' milhões',22,'#fff',true);
 rect(1222,y,560,50,'#252b36',5);txt(1234,y+20,''+data.directors.length+' diretores / gestores',14,'#fff',true);txt(1234,y+39,all.length+' registros · atualização histórica contínua',12,'#cdd1d7');y+=60;
 const noteLines=data.notes.flatMap(note=>wrap(note,200));const noteH=54+noteLines.length*14;rect(margin,y,W-2*margin,noteH,'#191f27',5);txt(margin+10,y+17,'LEGENDA E OBSERVAÇÕES',13,'#f4c85e',true);
 txt(margin+10,y+34,'C compra definitiva · E empréstimo · L livre · E+O opção de compra · OC obrigação · E+OC empréstimo com obrigação · D direitos adicionais · E renov. renovação · Pré pré-contrato',11,'#d4d8dd');
 for(let i=0;i<noteLines.length;i++)txt(margin+10,y+50+i*14,noteLines[i],10,'#d4d8dd');
 y+=noteH+9;
 const references=['ge','ESPN','UOL','Lance!','O Dia','Record','comunicados oficiais dos clubes'];
 const sourceHosts=[...new Set(all.flatMap(r=>{try{return r.sourceUrl?[new URL(r.sourceUrl).hostname.replace(/^www\./,'')]:[];}catch(e){return [];}}))];
 const sourceLines=['Referências citadas no levantamento original: '+references.join(' · ')+'.', 'Origem: arte do administrador atualizada em '+data.asOf.split('-').reverse().join('/')+'; valores aproximados. Mosquera: contratação informada pelo administrador; anúncio oficial não confirmado nesta base; valor em reais estimado.', ...(sourceHosts.length?['Domínios com links individuais na base: '+sourceHosts.join(' · ')+'.']:[])].flatMap(s=>wrap(s,180));
 const sourceH=38+sourceLines.length*17;rect(margin,y,W-2*margin,sourceH,'#191f27',5);txt(margin+10,y+20,'FONTES DOS VALORES E PESQUISAS',15,'#f4c85e',true);
 sourceLines.forEach((line,i)=>txt(margin+10,y+39+i*17,line,12,'#e0e4e8'));
 y+=sourceH+12;logo(margin,y);txt(W-margin,y+18,'Levantamento do administrador · transcrição ainda sem auditoria individual',11,'#b7bec8',false,'right');H=y+40;
 p[0].h=H;return {W,H,p};
}
function wrap(s,n){const out=[];let line='';for(const w of s.split(' ')){if((line+' '+w).trim().length>n){out.push(line);line=w;}else line=(line+' '+w).trim();}if(line)out.push(line);return out;}
function svg(a){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+a.W+' '+a.H+'" width="'+a.W+'" height="'+a.H+'" font-family="Arial,sans-serif" role="img" aria-label="Contratações Vasco SAF por diretor">'+a.p.map(o=>o.k==='rect'?'<rect x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" rx="'+o.r+'" fill="'+o.c+'"/>':o.k==='cross'?'<path fill="'+o.c+'" transform="translate('+o.x+' '+o.y+') scale(.45)" d="M8 2H32L24 16 38 8V32L24 24 32 38H8L16 24 2 32V8L16 16Z"/>':'<text x="'+o.x+'" y="'+o.y+'" font-size="'+o.size+'" font-weight="'+(o.bold?'700':'400')+'" fill="'+o.c+'" text-anchor="'+(o.align==='right'?'end':'start')+'">'+esc(o.t)+'</text>').join('')+'</svg>';}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function canvas(scale){const u=URL.createObjectURL(new Blob([svg(art)],{type:'image/svg+xml;charset=utf-8'}));try{const img=new Image();img.src=u;await img.decode();const c=document.createElement('canvas');c.width=art.W*scale;c.height=art.H*scale;const ctx=c.getContext('2d');if(!ctx)throw Error('Memória insuficiente para esta resolução');ctx.drawImage(img,0,0,c.width,c.height);return c;}finally{URL.revokeObjectURL(u);}}
function load(src,ready){if(ready())return Promise.resolve();return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=()=>ready()?resolve():reject(Error('Biblioteca não inicializou'));s.onerror=()=>{s.remove();reject(Error('Não foi possível carregar a biblioteca de exportação.'));};document.head.append(s);});}
const jsPdf=()=>load('https://cdn.jsdelivr.net/npm/jspdf@4.2.0/dist/jspdf.umd.min.js',()=>window.jspdf?.jsPDF);
function rgb(color){
 const hex=color.slice(1);
 const full=hex.length===3?[...hex].map(channel=>channel.repeat(2)).join(''):hex;
 return [0,2,4].map(i=>parseInt(full.slice(i,i+2),16));
}
async function vectorPdf(){
 await jsPdf();const {W,H,p}=art, S=.75;const pdf=new window.jspdf.jsPDF({orientation:W>=H?'landscape':'portrait',unit:'pt',format:[W*S,H*S],compress:true});
 for(const o of p){if(o.k==='rect'){pdf.setFillColor(...rgb(o.c));pdf.rect(o.x*S,o.y*S,o.w*S,o.h*S,'F');}
 else if(o.k==='cross'){pdf.setFillColor(...rgb(o.c));const pts=[[8,2],[32,2],[24,16],[38,8],[38,32],[24,24],[32,38],[8,38],[16,24],[2,32],[2,8],[16,16],[8,2]],d=[];for(let i=1;i<pts.length;i++)d.push([(pts[i][0]-pts[i-1][0])*.45*S,(pts[i][1]-pts[i-1][1])*.45*S]);pdf.lines(d,(o.x+pts[0][0]*.45)*S,(o.y+pts[0][1]*.45)*S,[1,1],'F',true);}
 else{pdf.setTextColor(...rgb(o.c));pdf.setFont('helvetica',o.bold?'bold':'normal');pdf.setFontSize(o.size*S);pdf.text(o.t.replace(/≈/g,'~').replace(/→/g,'-').replace(/…/g,'...'),o.x*S,o.y*S,{align:o.align});}}
 pdf.save('vascaino-1898-contratacoes-saf.pdf');
}
async function hdPdf(){
 await jsPdf();const scale=5,W=art.W,H=art.H;if((W*H*scale*scale>28000000||W*scale>8192||H*scale>8192)&&/Android|iPhone|iPad/i.test(navigator.userAgent))throw Error('O PDF 480 DPI integral excede o orçamento de memória móvel. Use PDF vetorial (sem perda de nitidez).');
 const c=await canvas(scale),pdf=new window.jspdf.jsPDF({orientation:W>=H?'landscape':'portrait',unit:'pt',format:[W*.75,H*.75],compress:true});pdf.addImage(c.toDataURL('image/jpeg',.96),'JPEG',0,0,W*.75,H*.75);pdf.save('vascaino-1898-contratacoes-saf-480dpi.pdf');c.width=c.height=1;
}
async function xlsx(){
 await load('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',()=>window.XLSX);
 const X=window.XLSX, wb=X.utils.book_new(), rows=state.directors.flatMap(d=>d.groups.flatMap(g=>g.rows.map(r=>[d.era,d.name,d.period,g.window,r.player,r.mode,r.original,r.brlMillions==null?null:r.brlMillions*1e6,r.status,state.asOf,r.sourceUrl||''])));
 const sheet=X.utils.aoa_to_sheet([['Era','Diretor','Período','Janela','Jogador','Modalidade','Valor original','Valor em R$','Status','Data-base','Fonte individual'],...rows]);sheet['!autofilter']={ref:sheet['!ref']};sheet['!cols']=[24,28,45,35,25,16,24,20,32,14,50].map(wch=>({wch}));for(let i=2;i<=rows.length+1;i++)if(sheet['H'+i])sheet['H'+i].z='"R$" #,##0.00';
 X.utils.book_append_sheet(wb,sheet,'Contratações');
 const totals=state.directors.map(d=>[d.name,flat(d).length,flat(d).some(r=>identified(r)&&r.brlMillions!=null)?sum(flat(d))*1e6:null,projection(flat(d))*1e6]);const totalSheet=X.utils.aoa_to_sheet([['Diretor','Registros','Identificado R$','Projetado adicional R$'],...totals,['TOTAL',rows.length,sum(state.directors.flatMap(flat))*1e6,projection(state.directors.flatMap(flat))*1e6]]);totalSheet['!cols']=[30,16,24,27].map(wch=>({wch}));X.utils.book_append_sheet(wb,totalSheet,'Resumo');
 X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet([['VASCAÍNO 1898',brand],['Data-base',state.asOf],['Origem',state.source],...state.notes.map(n=>['Observação',n])]),'Metodologia');
 X.writeFile(wb,'vascaino-1898-contratacoes-saf.xlsx');
}
async function init(){
 const status=$('safTransferStatus');
 try{const r=await fetch('./contratacoes-saf.json',{cache:'no-cache'});if(!r.ok)throw Error('Base indisponível');state=await r.json();if(!Array.isArray(state.directors)||!state.directors.length)throw Error('Base de contratações inválida');
 art=layout(state);$('safTransferArt').innerHTML=svg(art);status.textContent='Data-base '+state.asOf.split('-').reverse().join('/')+' · '+state.directors.flatMap(flat).length+' registros · transcrição da arte enviada.';
 const run=(id,fn)=>$(id).onclick=async()=>{if(pending)return;pending=true;status.textContent='Preparando arquivo…';try{await fn();status.textContent='Exportação concluída.';}catch(e){status.textContent=e.message||'Falha na exportação';}finally{pending=false;}};
 const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
 const png=async(scale)=>{const pixels=art.W*art.H*scale*scale;if(mobile&&(pixels>28000000||art.W*scale>8192||art.H*scale>8192))throw Error('Esta resolução excede o orçamento de memória móvel. Use PNG HD ou SVG vetorial.');const c=await canvas(scale);try{const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Falha ao gerar PNG');download(blob,'vascaino-1898-contratacoes-saf-'+c.width+'px.png');}finally{c.width=c.height=1;}};
 run('safTransferPng',()=>png(3));run('safTransferPngUltra',()=>png(4));
 const scroll=$('safTransferArt').closest('.saf-art-scroll'),zoom=$('safTransferZoom');if(zoom&&scroll)zoom.onclick=()=>{const expanded=scroll.classList.toggle('saf-art-expanded');zoom.setAttribute('aria-pressed',String(expanded));zoom.textContent=expanded?'Ajustar à tela':'Ampliar arte';};
 run('safTransferSvg',async()=>download(new Blob([svg(art)],{type:'image/svg+xml'}),'vascaino-1898-contratacoes-saf.svg'));
 run('safTransferPdf',vectorPdf);run('safTransferPdfHD',hdPdf);run('safTransferXlsx',xlsx);
 }catch(e){status.textContent='Não foi possível carregar as contratações: '+e.message;}
}
window.initSafTransfers=init;
})();
