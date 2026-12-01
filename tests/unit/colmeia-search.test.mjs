import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colmeiaSearch } from '../../src/utils/colmeiaSearch.js';

const rows = [{ id: 'AAAA-1234', identificador: 'Gustavo Local', tipo_caixa: 'baú' }, { id: 'BBBB-9876', identificador: 'Outra', tipo_caixa: null }];
test('partial identifier and UUID ignore case and surrounding whitespace; blank restores full input', () => {
  for (const term of ['  GUSTAVO  ', '  aaaa-12 ', 'LOCAL']) assert.deepEqual([...colmeiaSearch(rows, term).matches], ['AAAA-1234']);
  assert.equal(colmeiaSearch(rows, '   ').matches.size, 2);
  assert.equal(colmeiaSearch(rows, 'absent').matches.size, 0);
});
test('edits outside search are retained separately, including closed dirty/blank drafts; no mutation', () => {
  const copy = structuredClone(rows);
  assert.deepEqual([...colmeiaSearch(rows, 'Outra', { 'AAAA-1234': true }).retained], ['AAAA-1234']);
  for (const draft of ['INPA 12x12', '']) assert.equal(colmeiaSearch(rows, 'absent', {}, { 'AAAA-1234': draft }).retained.size, 1);
  assert.equal(colmeiaSearch(rows, 'absent', {}, { 'AAAA-1234': 'baú', 'BBBB-9876': '' }).retained.size, 0);
  assert.deepEqual(rows, copy);
});
test('search has no client-side cap and cannot introduce a hive outside supplied context', () => {
  const many = Array.from({ length: 1501 }, (_, n) => ({ id: 'id-' + n, identificador: 'Hive ' + n }));
  assert.equal(colmeiaSearch(many, '').matches.size, 1501);
  assert.deepEqual([...colmeiaSearch(many, 'Hive 1500').matches], ['id-1500']);
  assert.equal(colmeiaSearch(rows, 'Hive 1500').matches.size, 0);
});
