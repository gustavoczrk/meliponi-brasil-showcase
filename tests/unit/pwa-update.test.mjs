import test from 'node:test';
import assert from 'node:assert/strict';
import { soleUpdateClient } from '../../src/pwa/updatePolicy.js';
import { protectUpdateRequest, setUpdateBlocker, updateBlockReasons } from '../../src/pwa/protection.js';

test('activation requires the sole real window to be the requesting client, including old clients', () => {
  assert.equal(soleUpdateClient([{ id: 'requester' }], 'requester'), true);
  for (const [clients, id] of [[[], 'requester'], [[{ id: 'other' }], 'requester'], [[{ id: 'requester' }, { id: 'historical' }], 'requester'], [[{ id: 'requester' }], null]]) {
    assert.equal(soleUpdateClient(clients, id), false);
  }
});

test('an unconfirmed response stays blocked until the same operation is really confirmed or definitively refused', async () => {
  const doc = { querySelectorAll: () => [] }, payload = { id: 'uncertain' };
  const permanent = error => error.code === 'MEL01';
  const retryable = { error: { code: 'NETWORK' } };
  assert.equal(await protectUpdateRequest(payload.id, async () => retryable, permanent), retryable);
  assert.equal(updateBlockReasons(doc).length, 1);
  await assert.rejects(protectUpdateRequest('thrown', async () => { throw Error('lost'); }, permanent));
  assert.equal(updateBlockReasons(doc).length, 1);
  const confirmed = { data: { manejo_id: 'uncertain' }, error: null };
  assert.equal(await protectUpdateRequest(payload.id, async () => confirmed, permanent), confirmed);
  assert.equal(updateBlockReasons(doc).length, 1); // the other uncertain request is still unresolved
  await protectUpdateRequest('thrown', async () => ({ error: { code: 'MEL01' } }), permanent);
  assert.deepEqual(updateBlockReasons(doc), []);
  assert.deepEqual(payload, { id: 'uncertain' });
});

test('mounted forms, including hidden ones, block activation; update controls do not', () => {
  const control = own => ({ closest: () => own ? {} : null });
  assert.equal(updateBlockReasons({ querySelectorAll: () => [control(false)] }).length, 1);
  assert.deepEqual(updateBlockReasons({ querySelectorAll: () => [control(true)] }), []);
  setUpdateBlocker('pending-local', 'local storage uncertain');
  assert.deepEqual(updateBlockReasons({ querySelectorAll: () => [] }), ['local storage uncertain']);
  setUpdateBlocker('pending-local', null);
});
