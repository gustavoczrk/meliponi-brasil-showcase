import fs from 'node:fs';import assert from 'node:assert/strict';import {serve} from './demo-server.mjs';import {browser} from './browser.mjs';import {uid} from '../fixtures/dataset.mjs';
const s=await serve(0),origin='http://127.0.0.1:'+s.address().port,b=await browser(origin),checks=[];
async function check(name,fn){await fn();checks.push({name,status:'PASS'});console.log('PASS '+name);}
const rpc=(name,body)=>b.evaluate('fetch("http://127.0.0.1:57321/rest/v1/rpc/'+name+'",{method:"POST",body:JSON.stringify('+JSON.stringify(body)+')}).then(r=>r.json())');
try{
 await b.cmd('Page.navigate',{url:origin+'/cliente'});await b.wait('window.__demo');
 await check('Simulated mother adoption has3 managements and restricted DTO',async()=>{const rows=await rpc('get_historico_adocao',{p_adocao_id:uid(70)});assert.equal(rows.length,3);assert.deepEqual(Object.keys(rows[0]).sort(),['id','ocorrido_em','saude','alimento','postura'].sort());});
 await check('Simulated daughter adoption has no mother managements',async()=>assert.deepEqual(await rpc('get_historico_adocao',{p_adocao_id:uid(71)}),[]));
 await check('Simulated public trace exposes only public projection',async()=>{const result=await rpc('get_rastreio_publico',{p_colmeia_id:uid(30)});assert.deepEqual(Object.keys(result).sort(),['colmeia','empresa','ultimo_manejo','total_manejos'].sort());assert.equal(result.total_manejos,3);assert.ok(!JSON.stringify(result).includes('@'));});
 await check('Actual daughter history page renders empty, without invented records',async()=>{await b.cmd('Page.navigate',{url:origin+'/cliente/adocoes/'+uid(71)});await b.wait('document.body.textContent.includes("Nenhum manejo disponível para esta adoção")');assert.equal(await b.evaluate('document.body.textContent.includes("Divisão demonstrativa confirmada")'),false);});
 await check('Actual public trace page renders synthetic mother',async()=>{await b.cmd('Page.navigate',{url:origin+'/rastreio/'+uid(30)});await b.wait('document.body.textContent.includes("HZ-001")');});
 assert.deepEqual(b.errors,[]);assert.deepEqual(b.blocked,[]);fs.writeFileSync('docs/review/demo-contracts.json',JSON.stringify({status:'PASS',at:new Date().toISOString(),checks,limits:'Synthetic demo responses/page rendering only. Not Auth/RLS evidence; backend tests are separate.'},null,2));
}finally{await b.close();await new Promise(r=>s.close(r));}