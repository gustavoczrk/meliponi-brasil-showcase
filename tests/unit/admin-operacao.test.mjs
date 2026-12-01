import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
const source=fs.readFileSync(new URL('../../src/lib/adminOperacao.js',import.meta.url),'utf8').replace("'../utils/adminHiveStatus'", JSON.stringify(new URL('../../src/utils/adminHiveStatus.js', import.meta.url).href));
async function fixture({linkError,signupError,identities=[{id:'synthetic'}],malformed=false}={}) {
 const calls=[];const key='__p1_'+Math.random().toString(36).slice(2);
 globalThis[key]={supabase:{async rpc(name,args){calls.push({name,args});return {data:!malformed&&name==='admin_cadastrar_colmeia'?{id:args.p_id,identificador:args.p_identificador,tipo_caixa:args.p_tipo_caixa,empresa_dona_id:'synthetic-owner'}:null,error:linkError};}},createIsolatedAuthClient(){calls.push({isolated:true});return {auth:{async signUp(input){calls.push({signup:input});return {data:{user:{id:'synthetic-new',identities}},error:signupError};}}};}};
 const module=await import('data:text/javascript;base64,'+Buffer.from(source.replace(/import[^;]+;/,`const {supabase,createIsolatedAuthClient}=globalThis['${key}'];`)).toString('base64'));
 delete globalThis[key];return {module,calls};
}
test('hive payload sends context, stable attempt ID and identifier, never owner/admin identity',async()=>{
 const {module,calls}=await fixture();await module.cadastrarColmeiaAdmin('context','attempt','HIVE','baú');
 assert.deepEqual(calls,[{name:'admin_cadastrar_colmeia',args:{p_contexto:'context',p_id:'attempt',p_identificador:'HIVE',p_tipo_caixa:'baú'}}]);
});
test('signup uses isolated client and links returned ID through explicit context',async()=>{
 const {module,calls}=await fixture();assert.equal(await module.criarAcessoProdutorAdmin('context',{nome:'Synthetic',email:'p1@example.invalid',password:'synthetic-only'}),'synthetic-new');
 assert.equal(calls[0].isolated,true);assert.equal(calls[1].signup.options.data.nome,'Synthetic');
 assert.deepEqual(calls[2],{name:'admin_vincular_produtor',args:{p_contexto:'context',p_produtor:'synthetic-new'}});
});
test('link rejection exposes recoverable ID without compensating deletion',async()=>{
 const {module,calls}=await fixture({linkError:{code:'PT409'}});
 await assert.rejects(module.criarAcessoProdutorAdmin('context',{}),e=>e.profileId==='synthetic-new'&&e.cause.code==='PT409');
 assert.equal(calls.length,3);assert.ok(!calls.some(c=>c.name?.includes('delete')));
});
test('existing/obfuscated signup does not bind an account',async()=>{
 const {module,calls}=await fixture({identities:[]});await assert.rejects(module.criarAcessoProdutorAdmin('context',{}));
 assert.equal(calls.length,2);
});
test('signup rejection does not call team RPC',async()=>{
 const {module,calls}=await fixture({signupError:Error('signup failed')});await assert.rejects(module.criarAcessoProdutorAdmin('context',{}),/signup failed/);assert.equal(calls.length,2);
});
test('team writes include explicit context and do not alter roles or names',async()=>{
 const {module,calls}=await fixture();await module.vincularProdutorAdmin('ctx','prod');await module.desvincularProdutorAdmin('ctx','prod');
 assert.deepEqual(calls.map(c=>c.args),[{p_contexto:'ctx',p_produtor:'prod'},{p_contexto:'ctx',p_produtor:'prod'}]);
});
test('malformed registration response cannot produce a confirmed QR',async()=>{
 const {module}=await fixture({malformed:true});
 await assert.rejects(module.cadastrarColmeiaAdmin('ctx','attempt','HIVE'));
});
test('missing snapshot cannot open mutation forms',async()=>{
 const {module}=await fixture({malformed:true});
 await assert.rejects(module.fetchOperacao('ctx'));
});
