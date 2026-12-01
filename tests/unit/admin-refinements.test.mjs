import test from 'node:test';
import assert from 'node:assert/strict';
import { adminHiveStatusConfirmation } from '../../src/utils/adminHiveStatus.js';
import { loadAdminContextPreference, saveAdminContextPreference } from '../../src/utils/adminContextPreference.js';

test('state confirmation warns of inactive blocking only for the inactive destination', () => {
  const hive={identificador:'UUID1'};
  assert.match(adminHiveStatusConfirmation(hive,'inativa'),/não aceitam novos manejos/);
  assert.match(adminHiveStatusConfirmation(hive,'ativa'),/^Ativar UUID1/);
  assert.doesNotMatch(adminHiveStatusConfirmation(hive,'ativa'),/inativa|não aceitam/);
  assert.match(adminHiveStatusConfirmation(hive,'manutencao'),/manutenção/);
  assert.doesNotMatch(adminHiveStatusConfirmation(hive,'manutencao'),/inativa|não aceitam/);
});
test('context preference is isolated and restoration is limited to freshly authorized ids', () => {
  const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
  assert.equal(saveAdminContextPreference('A','one',[{id:'one'}],storage),true);
  assert.equal(loadAdminContextPreference('A',[{id:'one'}],storage).selected,'one');
  assert.equal(loadAdminContextPreference('B',[{id:'one'}],storage).selected,'');
  assert.deepEqual(loadAdminContextPreference('A',[{id:'two'}],storage),{selected:'',unavailable:true});
  assert.equal(saveAdminContextPreference('A','forged',[{id:'one'}],storage),false);
  assert.equal(data.get('meliponi-admin-context:A'),'one');
});
test('unavailable storage and missing identity never authorize a context',()=>{
  const storage={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
  assert.equal(loadAdminContextPreference('A',[{id:'one'}],storage).storageUnavailable,true);
  assert.equal(saveAdminContextPreference('A','one',[{id:'one'}],storage),false);
  assert.equal(loadAdminContextPreference(null,[{id:'one'}],storage).selected,'');
});
