import assert from 'node:assert/strict'
import test from 'node:test'

import {
  MANEJO_QUEUE_STATUS,
  MANEJO_TEMPORAL_ERROR,
  createQueuedManejo,
  isTemporalManejoError,
  isPermanentManejoError,
  getManejoErrorMessage,
  listTerminalManejos,
  syncManejoQueue,
} from '../../src/utils/offlineManejos.js'

function createStorage(entries = []) {
  const values = new Map(entries)
  return {
    async keys() {
      return [...values.keys()]
    },
    async getItem(key) {
      return values.get(key) ?? null
    },
    async setItem(key, value) {
      values.set(key, value)
      return value
    },
    async removeItem(key) {
      values.delete(key)
    },
  }
}

function payload(id, ocorridoEm = '2026-09-15T12:00:00.000Z') {
  return {
    id,
    colmeia_id: '10000000-0000-4000-8000-000000000001',
    produtor_id: '20000000-0000-4000-8000-000000000001',
    saude: 'Boa',
    alimento: 'Alto',
    postura: 'Excelente',
    ocorrido_em: ocorridoEm,
  }
}

test('falha transitória preserva payload e continua elegível para retry automático', async () => {
  const original = payload('30000000-0000-4000-8000-000000000001')
  const storage = createStorage([[original.id, createQueuedManejo(original)]])
  let attempts = 0

  const result = await syncManejoQueue({
    storage,
    insertManejo: async (sent) => {
      attempts += 1
      assert.deepEqual(sent, original)
      throw new TypeError('Failed to fetch')
    },
  })

  assert.deepEqual(result, { synced: 0, retryable: 1, terminal: 0 })
  assert.equal(attempts, 1)
  const stored = await storage.getItem(original.id)
  assert.equal(stored.sync_status, MANEJO_QUEUE_STATUS.pending)
  assert.equal(stored.payload.id, original.id)
  assert.equal(stored.payload.ocorrido_em, original.ocorrido_em)
})

for (const [label, code] of [
  ['antigo demais', MANEJO_TEMPORAL_ERROR.tooOld],
  ['futuro demais', MANEJO_TEMPORAL_ERROR.tooFuture],
]) {
  test(`erro temporal ${label} vira terminal, persiste e sai do retry automático`, async () => {
    const original = payload(`30000000-0000-4000-8000-00000000000${code.at(-1)}`)
    const storage = createStorage([[original.id, createQueuedManejo(original)]])
    let attempts = 0
    const insertManejo = async () => {
      attempts += 1
      return { error: { code, message: 'detalhe do banco não deve orientar a fila' } }
    }

    const first = await syncManejoQueue({ storage, insertManejo })
    assert.deepEqual(first, { synced: 0, retryable: 0, terminal: 1 })

    const terminal = await listTerminalManejos(storage)
    assert.equal(terminal.length, 1)
    assert.equal(terminal[0].sync_status, MANEJO_QUEUE_STATUS.terminal)
    assert.equal(terminal[0].terminal_error.code, code)
    assert.equal(terminal[0].payload.id, original.id)
    assert.equal(terminal[0].payload.ocorrido_em, original.ocorrido_em)

    const second = await syncManejoQueue({ storage, insertManejo })
    assert.deepEqual(second, { synced: 0, retryable: 0, terminal: 1 })
    assert.equal(attempts, 1, 'Item terminal não pode voltar ao retry automático.')
  })
}

test('payload offline legado mantém UUID e instante original após normalização', async () => {
  const original = {
    ...payload('30000000-0000-4000-8000-000000000004'),
    created_at: '2026-09-15T09:00:00.000Z',
  }
  delete original.ocorrido_em
  const storage = createStorage([[original.id, original]])
  let sent

  const result = await syncManejoQueue({
    storage,
    insertManejo: async (value) => {
      sent = value
      return { error: { code: 'PGRST000', message: 'transient' } }
    },
  })

  assert.deepEqual(result, { synced: 0, retryable: 1, terminal: 0 })
  assert.equal(sent.id, original.id)
  assert.equal(sent.ocorrido_em, original.created_at)
  assert.equal(Object.hasOwn(sent, 'created_at'), false)
  assert.equal((await storage.getItem(original.id)).payload.ocorrido_em, original.created_at)
})

test('classificação temporal depende somente dos códigos estáveis do backend', () => {
  assert.equal(isTemporalManejoError({ code: 'MEL01' }), true)
  assert.equal(isTemporalManejoError({ code: 'MEL02' }), true)
  assert.equal(isTemporalManejoError({ code: 'MEL03' }), true)
  assert.equal(isTemporalManejoError({ code: '42501' }), false)
  assert.equal(isTemporalManejoError({ message: 'MEL01' }), false)
})

for (const [code, message] of [
  ['MEL04', 'inativa'], ['MEL05', 'vínculo'], ['42501', 'permissão'],
]) {
  for (const thrown of [false, true]) test(`${code} ${thrown ? 'lançado' : 'retornado'} preserva registro e não repete automaticamente`, async () => {
    const original = { ...payload('30000000-0000-4000-8000-000000000006'), observacoes: 'Não descartar', latitude: 0, longitude: 0 }
    const storage = createStorage([[original.id, createQueuedManejo(original)]])
    let attempts = 0
    const insertManejo = async () => {
      attempts += 1
      const error = { code, message: 'untrusted server detail' }
      if (thrown) throw error
      return { error }
    }
    assert.deepEqual(await syncManejoQueue({ storage, insertManejo }), { synced: 0, retryable: 0, terminal: 1 })
    const stored = await storage.getItem(original.id)
    assert.deepEqual(stored.payload, original)
    assert.equal(stored.terminal_error.code, code)
    assert.ok(stored.terminal_error.message.includes(message))
    assert.ok(stored.terminal_error.message.includes('empresa responsável'))
    await syncManejoQueue({ storage, insertManejo })
    assert.equal(attempts, 1)
    assert.deepEqual((await storage.getItem(original.id)).payload, original)
  })
}

test('erro transitório retornado continua pendente e depois sincroniza a mesma identidade', async () => {
  const original = payload('30000000-0000-4000-8000-000000000007')
  const storage = createStorage([[original.id, createQueuedManejo(original)]])
  await syncManejoQueue({ storage, insertManejo: async () => ({ error: { code: 'PGRST000' } }) })
  assert.equal((await storage.getItem(original.id)).sync_status, 'pending')
  const synced = await syncManejoQueue({ storage, insertManejo: async sent => { assert.deepEqual(sent, original); return { error: null } } })
  assert.deepEqual(synced, { synced: 1, retryable: 0, terminal: 0 })
  assert.equal(await storage.getItem(original.id), null)
})

test('falha ao marcar terminal preserva dado anterior e não confirma sucesso', async () => {
  const original = payload('30000000-0000-4000-8000-000000000008')
  const storage = createStorage([[original.id, createQueuedManejo(original)]])
  const setItem = storage.setItem
  storage.setItem = async (key, value) => {
    if (value.sync_status === 'terminal') throw new Error('Storage full')
    return setItem(key, value)
  }
  await assert.rejects(syncManejoQueue({ storage, insertManejo: async () => ({ error: { code: 'MEL04' } }) }), /Storage full/)
  assert.deepEqual((await storage.getItem(original.id)).payload, original)
})

test('classificação permanente usa códigos e mantém erros temporais distintos', () => {
  for (const code of ['MEL01', 'MEL02', 'MEL03', 'MEL04', 'MEL05', '42501']) assert.equal(isPermanentManejoError({ code }), true)
  for (const code of ['NETWORK_ERROR', 'PGRST000', 'PGRST301', '500']) assert.equal(isPermanentManejoError({ code }), false)
  assert.equal(isPermanentManejoError({ message: 'MEL04' }), false)
  assert.ok(getManejoErrorMessage({ code: 'MEL01' }).includes('24 horas'))
})
