import assert from 'node:assert/strict'
import test from 'node:test'

import {
  ADOPTION_STATUS,
  classifyAdoption,
  filterAdoptions,
  findCurrentAdoption,
  getAdoptionErrorMessage,
} from '../../src/utils/adminAdoptions.js'

const NOW = Date.parse('2026-09-11T12:00:00.000Z')
const ADOPTIONS = [
  {
    id: 'ended',
    colmeia_id: 'hive-a',
    cliente_id: 'client-a',
    inicio: '2026-01-01T12:00:00.000Z',
    fim: '2026-02-01T12:00:00.000Z',
  },
  {
    id: 'current',
    colmeia_id: 'hive-a',
    cliente_id: 'client-b',
    inicio: '2026-02-01T12:00:00.000Z',
    fim: null,
  },
  {
    id: 'future',
    colmeia_id: 'hive-b',
    cliente_id: 'client-a',
    inicio: '2027-01-01T12:00:00.000Z',
    fim: null,
  },
]

test('classifica adoções com semântica temporal [inicio, fim)', () => {
  assert.equal(classifyAdoption(ADOPTIONS[0], NOW), ADOPTION_STATUS.ended)
  assert.equal(classifyAdoption(ADOPTIONS[1], NOW), ADOPTION_STATUS.current)
  assert.equal(classifyAdoption(ADOPTIONS[2], NOW), ADOPTION_STATUS.future)

  const bounded = {
    inicio: '2026-09-11T12:00:00.000Z',
    fim: '2026-09-11T13:00:00.000Z',
  }
  assert.equal(classifyAdoption(bounded, NOW), ADOPTION_STATUS.current)
  assert.equal(
    classifyAdoption(bounded, Date.parse('2026-09-11T13:00:00.000Z')),
    ADOPTION_STATUS.ended,
  )
})

test('filtra histórico por cliente e colmeia sem alterar a ordem recebida', () => {
  assert.deepEqual(
    filterAdoptions(ADOPTIONS, { clienteId: 'client-a' }).map((item) => item.id),
    ['ended', 'future'],
  )
  assert.deepEqual(
    filterAdoptions(ADOPTIONS, { colmeiaId: 'hive-a' }).map((item) => item.id),
    ['ended', 'current'],
  )
  assert.deepEqual(
    filterAdoptions(ADOPTIONS, { clienteId: 'client-b', colmeiaId: 'hive-a' }).map(
      (item) => item.id,
    ),
    ['current'],
  )
})

test('estado vigente define com segurança primeira adoção ou transferência', () => {
  assert.equal(findCurrentAdoption(ADOPTIONS, 'hive-a', NOW)?.id, 'current')
  assert.equal(findCurrentAdoption(ADOPTIONS, 'hive-b', NOW), null)
  assert.equal(findCurrentAdoption(ADOPTIONS, 'hive-c', NOW), null)
})

test('erros temporais e de domínio são apresentados sem detalhes SQL brutos', () => {
  assert.match(getAdoptionErrorMessage({ code: 'PT409' }), /confirme novamente/i)
  assert.match(getAdoptionErrorMessage({ code: '23P01' }), /período conflitante/i)
  assert.match(
    getAdoptionErrorMessage({ message: 'Cliente destino deve estar ativo.' }),
    /cliente está inativo/i,
  )
  assert.match(
    getAdoptionErrorMessage({ message: 'Nao existe adocao vigente no instante informado.' }),
    /mudou ou foi encerrada/i,
  )
  assert.match(
    getAdoptionErrorMessage({ message: 'Adocao futura nao pode ser encerrada.' }),
    /somente leitura/i,
  )
  assert.equal(
    getAdoptionErrorMessage({ message: 'sensitive database detail' }),
    'Não foi possível concluir a operação. Tente novamente.',
  )
})
