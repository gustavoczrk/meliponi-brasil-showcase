import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

// Execute the page's actual handler, replacing every external boundary.
// No Supabase import, network, account creation or real deletion.
const source = readFileSync(new URL('../../src/pages/admin/GestaoEmpresas.jsx', import.meta.url), 'utf8');
const handler = source.match(/const handleDeleteEmpresa = async \(\) => \{([\s\S]*?)\n {2}\};/)[1];
function scenario(response, item = { id: 'mock-company' }) {
  const state = { companies: [item], modal: true, item, busy: false, errors: [], successes: [], calls: [], dismissed: [] };
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const query = {
    delete() { state.calls.push(['delete']); return this; },
    eq(...args) { state.calls.push(['eq', ...args]); return this; },
    select() { return pending; },
  };
  const run = vm.runInNewContext(`(async () => { ${handler} })`, {
    itemToDelete: item,
    supabase: { from(table) { state.calls.push(['from', table]); return query; } },
    setIsDeleting(value) { state.busy = value; },
    setEmpresas(update) { state.companies = update(state.companies); },
    setIsDeleteModalOpen(value) { state.modal = value; },
    setItemToDelete(value) { state.item = value; },
    notifyLoading() { return 'loading'; },
    dismissToast(id) { state.dismissed.push(id); },
    notifyError(message) { state.errors.push(message); },
    notifySuccess(message) { state.successes.push(message); },
  });
  return { state, run, finish: () => finish(response) };
}
for (const [name, response] of [
  ['FK including a dependency introduced concurrently', { error: { code: '23503', message: 'raw constraint colmeias_empresa_dona_id_fkey SQL' } }],
  ['permission', { error: { code: '42501', message: 'raw RLS SQL' } }],
  ['network', { error: { message: 'Failed to fetch' } }],
  ['empty deletion result', { data: [], error: null }],
]) {
  test(`delete failure preserves company and dialog: ${name}`, async () => {
    const s = scenario(response);
    const running = s.run();
    assert.equal(s.state.busy, true);
    assert.equal(s.state.companies.length, 1);
    s.finish();
    await running;
    assert.equal(s.state.busy, false);
    assert.equal(s.state.modal, true);
    assert.equal(s.state.item.id, 'mock-company');
    assert.equal(s.state.companies.length, 1);
    assert.equal(s.state.successes.length, 0);
    assert.equal(s.state.errors.length, 1);
    assert.doesNotMatch(s.state.errors[0], /SQL|RLS|constraint|Failed to fetch/);
    if (response.error?.code === '23503') assert.match(s.state.errors[0], /colmeias.*vinculados.*preservados/);
    assert.deepEqual(s.state.dismissed, ['loading']);
    assert.deepEqual(s.state.calls, [['from', 'profiles'], ['delete'], ['eq', 'id', 'mock-company'], ['eq', 'role', 'empresa']]);
  });
}
test('confirmed mocked success updates list only after response', async () => {
  const s = scenario({ data: [{ id: 'mock-company' }], error: null });
  const running = s.run();
  assert.equal(s.state.companies.length, 1);
  s.finish();
  await running;
  assert.equal(s.state.companies.length, 0);
  assert.equal(s.state.modal, false);
  assert.equal(s.state.item, null);
  assert.equal(s.state.busy, false);
  assert.equal(s.state.successes.length, 1);
  assert.equal(s.state.errors.length, 0);
});
test('missing selection does not request a deletion', async () => {
  const s = scenario({}, null);
  await s.run();
  assert.deepEqual(s.state.calls, []);
  assert.equal(s.state.busy, false);
});
test('initial password copy is voluntary with unchanged input semantics', () => {
  const field = source.match(/<Field id="partner-password"[^\n]+\/>/)[0];
  assert.match(field, /label="Senha inicial"/);
  assert.match(field, /troca de senha é voluntária/);
  assert.match(field, /Esqueci minha senha/);
  assert.match(field, /type="password" autoComplete="new-password"/);
  assert.match(field, /required disabled=\{isSubmitting\}/);
  const guide = readFileSync(new URL('../../src/pages/GuiaDeUso.jsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source + guide, /senha provisória/i);
});
