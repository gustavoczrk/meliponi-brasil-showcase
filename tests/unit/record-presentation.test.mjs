import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRecordDate, manejoIndicatorVariant } from '../../src/utils/recordPresentation.js';
test('absent and malformed dates never become invented calendar dates',()=>{
  for(const value of [null,undefined,'','   ','invalid',0])assert.equal(formatRecordDate(value),null);
  assert.match(formatRecordDate('2026-11-22T12:00:00Z'),/22\/11\/2026/);
});
test('indicators use severity while unknown values stay neutral',()=>{
  assert.equal(manejoIndicatorVariant('saude','Crítica'),'danger');
  assert.equal(manejoIndicatorVariant('saude','Boa'),'success');
  assert.equal(manejoIndicatorVariant('saude','Regular'),'warning');
  assert.equal(manejoIndicatorVariant('postura','Ausente'),'danger');
  assert.equal(manejoIndicatorVariant('alimento','Baixo'),'warning');
  assert.equal(manejoIndicatorVariant('saude','Desconhecida'),'neutral');
  assert.equal(manejoIndicatorVariant('saude',null),'neutral');
});
