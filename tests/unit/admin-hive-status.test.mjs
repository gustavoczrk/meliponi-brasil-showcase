import test from 'node:test';
import assert from 'node:assert/strict';
import { changeAdminHiveStatus } from '../../src/utils/adminHiveStatus.js';
const hive = {id:'h',empresa_dona_id:'o',status:'ativa'};
const snapshot = async () => ({contexto:{id:'c',owner_profile_id:'o'},colmeias:[hive]});
function client(result) {
  const filters={};
  return {filters,from(table){assert.equal(table,'colmeias');return {update(value){filters.update=value;return this;},eq(k,v){filters[k]=v;return this;},select(){return this;},async single(){return result;}};}};
}
test('confirmed row, owner and optimistic prior state are required',async()=>{
  const c=client({data:{...hive,status:'inativa'}});
  assert.equal((await changeAdminHiveStatus(c,snapshot,'c',hive,'inativa')).status,'inativa');
  assert.deepEqual(c.filters,{update:{status:'inativa'},id:'h',empresa_dona_id:'o',status:'ativa'});
});
for(const result of [{data:null},{data:[]},{data:{...hive,status:'ativa'}},{data:{...hive,id:'foreign',status:'inativa'}},{data:{...hive,empresa_dona_id:'foreign',status:'inativa'}},{error:{code:'42501'}},{error:{code:'PGRST116'}},{error:{message:'network'}}])test('never confirms invalid/empty/error response '+JSON.stringify(result),async()=>assert.rejects(changeAdminHiveStatus(client(result),snapshot,'c',hive,'inativa')));
test('stale status and foreign owner abort before PATCH',async()=>{
  for(const row of [{...hive,status:'manutencao'},{...hive,empresa_dona_id:'x'}])await assert.rejects(changeAdminHiveStatus(null,async()=>({contexto:{owner_profile_id:'o'},colmeias:[row]}),'c',hive,'inativa'));
});
