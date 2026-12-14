// Run with Node.js 22+: node radar-1898/testes.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'INSTALACAO.gs'),'utf8');
const context=vm.createContext({console});
vm.runInContext(code+'\n'+'testarRegras();testarRedundanciaX();testarInstitucionais();testarCorrecaoX();testarV2();testarV3();testarV31();testarV32();testarV33();testarV34();testarV35();testarV37();',context);
const worker=fs.readFileSync(path.join(__dirname,'cloudflare','worker.js'),'utf8').replace(/^import .*$/gm,'').replace(/^export \{RadarCoordinator\};$/m,'').replace('export default {','const worker={');
const sandbox=vm.createContext({console,Response,TextDecoder,Uint8Array,AbortSignal});
vm.runInContext(worker+'\n'+'globalThis.t={groups,compactRSS,readBounded,worker};',sandbox);
(async()=>{
 const t=sandbox.t;
 assert.equal(Object.keys(t.groups).length,2);
 const rss='<rss><channel><item><title>Vasco</title></item></channel></rss>';
 assert.equal(t.compactRSS(rss),rss);
 assert.throws(()=>t.compactRSS('<html>erro</html>'),/NOT_RSS_XML/);
 assert.equal(await t.readBounded(new Response(rss),1000),rss);
 await assert.rejects(t.readBounded(new Response('x'.repeat(200)),100),/RESPONSE_TOO_LARGE/);
 const response=await t.worker.fetch();
 assert.ok(response.headers.get('X-Radar-Version'));
 assert.ok((await response.text()).includes('v'+response.headers.get('X-Radar-Version')));
 console.log('6 verificações Worker concluídas; 88 verificações previstas no conjunto.');
})().catch(e=>{console.error(e);process.exitCode=1;});
