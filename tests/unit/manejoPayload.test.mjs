import assert from 'node:assert/strict'
import test from 'node:test'

import { normalizeManejoPayloadForInsert } from '../../src/utils/manejoPayload.js'

test('preserva o payload atual e converte o payload offline legado sem mutação', () => {
  const currentPayload = {
    id: 'manejo-atual',
    ocorrido_em: '2026-05-10T09:30:00.000Z',
    saude: 'saudavel',
  }

  const normalizedCurrent = normalizeManejoPayloadForInsert(currentPayload)
  assert.deepEqual(normalizedCurrent, currentPayload)
  assert.ok(!Object.hasOwn(normalizedCurrent, 'created_at'))

  const legacyPayload = {
    id: 'manejo-offline-legado',
    created_at: '2026-05-09T14:20:00.000Z',
    saude: 'saudavel',
  }

  const normalizedLegacy = normalizeManejoPayloadForInsert(legacyPayload)
  assert.equal(normalizedLegacy.ocorrido_em, legacyPayload.created_at)
  assert.ok(!Object.hasOwn(normalizedLegacy, 'created_at'))
  assert.equal(legacyPayload.created_at, '2026-05-09T14:20:00.000Z')
})

test('rejeita payload offline sem timestamp de ocorrência válido', () => {
  assert.throws(
    () => normalizeManejoPayloadForInsert({ id: 'manejo-sem-data' }),
    /sem timestamp de ocorrência válido/,
  )
  assert.throws(
    () => normalizeManejoPayloadForInsert({ id: 'manejo-data-invalida', ocorrido_em: 'inválido' }),
    /timestamp de ocorrência inválido/,
  )
})
