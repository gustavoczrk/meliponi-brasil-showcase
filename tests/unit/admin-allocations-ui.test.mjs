import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  ALLOCATION_STATUS,
  allocationHistoryForHive,
  classifyAllocation,
  filterHiveLocations,
  findCurrentAllocation,
  findFutureAllocation,
  getAllocationErrorMessage,
  getAvailableProperties,
  getMissingAllocationEntity,
  recoverAmbiguousMutation,
} from '../../src/utils/adminAllocations.js'

const ADMIN_PAGE_SOURCE = readFileSync(
  new URL('../../src/pages/admin/AdminPropriedades.jsx', import.meta.url),
  'utf8',
)
const BUTTON_SOURCE = readFileSync(
  new URL('../../src/components/ui/Button.jsx', import.meta.url),
  'utf8',
)

const NOW = Date.parse('2026-09-24T12:00:00.000Z')
const ALLOCATIONS = [
  {
    id: 'ended',
    colmeia_id: 'hive-a',
    propriedade_id: 'property-old',
    inicio: '2026-01-01T12:00:00.000Z',
    fim: '2026-03-01T12:00:00.000Z',
  },
  {
    id: 'current',
    colmeia_id: 'hive-a',
    propriedade_id: 'property-current',
    inicio: '2026-03-01T12:00:00.000Z',
    fim: null,
  },
  {
    id: 'future-open',
    colmeia_id: 'hive-b',
    propriedade_id: 'property-future',
    inicio: '2027-01-01T12:00:00.000Z',
    fim: null,
  },
]

test('classifica alocações com semântica temporal [inicio, fim)', () => {
  assert.equal(classifyAllocation(ALLOCATIONS[0], NOW), ALLOCATION_STATUS.ended)
  assert.equal(classifyAllocation(ALLOCATIONS[1], NOW), ALLOCATION_STATUS.current)
  assert.equal(classifyAllocation(ALLOCATIONS[2], NOW), ALLOCATION_STATUS.future)

  const bounded = {
    inicio: '2026-09-24T12:00:00.000Z',
    fim: '2026-09-24T13:00:00.000Z',
  }
  assert.equal(classifyAllocation(bounded, NOW), ALLOCATION_STATUS.current)
  assert.equal(
    classifyAllocation(bounded, Date.parse('2026-09-24T13:00:00.000Z')),
    ALLOCATION_STATUS.ended,
  )
})

test('seleciona somente a alocação vigente e preserva o intervalo futuro aberto', () => {
  assert.equal(findCurrentAllocation(ALLOCATIONS, 'hive-a', NOW)?.id, 'current')
  assert.equal(findCurrentAllocation(ALLOCATIONS, 'hive-b', NOW), null)
  assert.equal(findFutureAllocation(ALLOCATIONS, 'hive-b', NOW)?.id, 'future-open')
})

test('ordena o histórico por inicio DESC sem depender de created_at', () => {
  const unordered = [
    { ...ALLOCATIONS[0], created_at: '2028-01-01T00:00:00.000Z' },
    { ...ALLOCATIONS[1], created_at: '2025-01-01T00:00:00.000Z' },
  ]

  assert.deepEqual(
    allocationHistoryForHive(unordered, 'hive-a').map((allocation) => allocation.id),
    ['current', 'ended'],
  )
})

test('destinos disponíveis são ativos e excluem a propriedade atual', () => {
  const properties = [
    { id: 'property-current', nome: 'Atual', ativo: true },
    { id: 'property-active', nome: 'Ativa', ativo: true },
    { id: 'property-inactive', nome: 'Inativa', ativo: false },
  ]

  assert.deepEqual(
    getAvailableProperties(properties, 'property-current').map((property) => property.id),
    ['property-active'],
  )
})

test('filtra localizações por texto, status e situação física', () => {
  const locations = [
    {
      id: 'hive-a',
      identificador: 'MB-001',
      empresa_nome: 'Operadora Verde',
      propriedade_nome: 'Sítio Norte',
      status: 'ativa',
      currentAllocation: { id: 'current' },
      futureAllocation: null,
    },
    {
      id: 'hive-b',
      identificador: 'MB-002',
      empresa_nome: 'Operadora Sul',
      propriedade_nome: null,
      status: 'manutencao',
      currentAllocation: null,
      futureAllocation: { id: 'future' },
    },
  ]

  assert.deepEqual(filterHiveLocations(locations, { query: 'norte' }).map((item) => item.id), ['hive-a'])
  assert.deepEqual(filterHiveLocations(locations, { status: 'manutencao' }).map((item) => item.id), ['hive-b'])
  assert.deepEqual(filterHiveLocations(locations, { allocation: 'current' }).map((item) => item.id), ['hive-a'])
  assert.deepEqual(filterHiveLocations(locations, { allocation: 'future' }).map((item) => item.id), ['hive-b'])
  assert.deepEqual(filterHiveLocations(locations, { allocation: 'unallocated' }).map((item) => item.id), ['hive-b'])
})

test('traduz erros esperados sem expor detalhes internos', () => {
  assert.match(getAllocationErrorMessage({ code: 'PT409' }), /confirme novamente/i)
  assert.match(getAllocationErrorMessage({ code: 'PT404' }), /não está mais disponível/i)
  assert.match(getAllocationErrorMessage({ code: '42501' }), /permissão|sessão/i)
  assert.match(getAllocationErrorMessage({ code: '22023' }), /operação solicitada é inválida/i)
  assert.match(getAllocationErrorMessage({ code: '23P01' }), /conflito temporal inesperado/i)
  assert.equal(
    getAllocationErrorMessage({ message: 'sensitive database detail' }),
    'Não foi possível concluir a operação. Tente novamente.',
  )
  assert.equal(
    getMissingAllocationEntity({ code: 'PT404', message: 'Propriedade inexistente.' }),
    'property',
  )
  assert.equal(
    getMissingAllocationEntity({ code: 'PT404', message: 'Colmeia inexistente.' }),
    'hive',
  )
})

test('recuperação ambígua invalida o snapshot antes da recarga sem repetir a mutação', async () => {
  let releaseReload
  const reloadGate = new Promise((resolve) => {
    releaseReload = resolve
  })
  const state = {
    confirmation: { type: 'transfer', allocationId: 'old-allocation' },
    snapshot: { allocationId: 'old-allocation' },
    isLoading: false,
    loadError: false,
  }
  let mutationCalls = 0
  let reloadCalls = 0

  async function mutationRequestWithLostResponse() {
    mutationCalls += 1
    throw new Error('Resposta HTTP perdida')
  }

  const operation = (async () => {
    try {
      await mutationRequestWithLostResponse()
    } catch {
      return recoverAmbiguousMutation({
        invalidateSnapshot: () => {
          state.confirmation = null
          state.snapshot = null
          state.isLoading = true
        },
        reloadSnapshot: async () => {
          reloadCalls += 1
          await reloadGate
          state.snapshot = { allocationId: 'database-allocation' }
          state.isLoading = false
          return true
        },
      })
    }
  })()

  await Promise.resolve()

  assert.equal(state.confirmation, null)
  assert.equal(state.snapshot, null)
  assert.equal(state.isLoading, true)
  assert.equal(reloadCalls, 1)
  assert.equal(mutationCalls, 1)

  releaseReload()
  assert.equal(await operation, true)
  assert.deepEqual(state.snapshot, { allocationId: 'database-allocation' })
  assert.equal(state.isLoading, false)
  assert.equal(mutationCalls, 1)
})

test('falha da recarga mantém o estado operacional bloqueado', async () => {
  const state = {
    confirmation: { type: 'close', allocationId: 'old-allocation' },
    snapshot: { allocationId: 'old-allocation' },
    isLoading: false,
    loadError: false,
  }

  const reloaded = await recoverAmbiguousMutation({
    invalidateSnapshot: () => {
      state.confirmation = null
      state.snapshot = null
      state.isLoading = true
    },
    reloadSnapshot: async () => {
      state.isLoading = false
      state.loadError = true
      return false
    },
  })

  const operationsBlocked = state.isLoading || state.loadError
  assert.equal(reloaded, false)
  assert.equal(state.confirmation, null)
  assert.equal(state.snapshot, null)
  assert.equal(operationsBlocked, true)
})

test('lista expansível associa resumo, operações e histórico à mesma colmeia', () => {
  assert.match(ADMIN_PAGE_SOURCE, /aria-expanded=\{isExpanded\}/)
  assert.match(ADMIN_PAGE_SOURCE, /aria-controls=\{panelId\}/)
  assert.match(ADMIN_PAGE_SOURCE, /role="region"/)
  assert.match(ADMIN_PAGE_SOURCE, /aria-labelledby=\{summaryId\}/)
  assert.match(ADMIN_PAGE_SOURCE, /Localização atual/)
  assert.match(ADMIN_PAGE_SOURCE, /Ações administrativas/)
  assert.match(ADMIN_PAGE_SOURCE, /Histórico físico/)
  assert.doesNotMatch(ADMIN_PAGE_SOURCE, /Histórico físico por colmeia/)
  assert.doesNotMatch(ADMIN_PAGE_SOURCE, /Fim exclusivo/)
})

test('painel oferece ações coerentes com a alocação vigente', () => {
  assert.match(
    ADMIN_PAGE_SOURCE,
    /selectedCurrentAllocation \? 'Transferir' : 'Iniciar alocação'/,
  )
  assert.match(ADMIN_PAGE_SOURCE, /selectedCurrentAllocation && \(/)
  assert.match(ADMIN_PAGE_SOURCE, /Encerrar alocação/)
  assert.match(ADMIN_PAGE_SOURCE, /Sem alocação atual/)
})

test('parâmetro colmeia controla a expansão e permite recolher a linha', () => {
  assert.match(ADMIN_PAGE_SOURCE, /searchParams\.get\('colmeia'\)/)
  assert.match(ADMIN_PAGE_SOURCE, /const isExpanded = hive\.id === selectedHiveId/)
  assert.match(
    ADMIN_PAGE_SOURCE,
    /updateSelectedHive\(isExpanded \? '' : hive\.id\)/,
  )
  assert.match(ADMIN_PAGE_SOURCE, /nextParams\.set\('colmeia', nextHiveId\)/)
})

test('normaliza colmeia inexistente somente após validar o snapshot completo', () => {
  const normalizationEffect = ADMIN_PAGE_SOURCE.match(
    /useEffect\(\(\) => \{\s*if \(isLoading \|\| loadError \|\| !selectedHiveId\) return;[\s\S]*?\}, \[hives, isLoading, loadError, searchParams, selectedHiveId, setSearchParams\]\);/,
  )?.[0]

  assert.ok(normalizationEffect, 'a normalização deve aguardar uma carga bem-sucedida')
  assert.match(
    normalizationEffect,
    /if \(hives\.some\(\(hive\) => hive\.id === selectedHiveId\)\) return;/,
    'uma seleção existente no snapshot completo deve ser preservada',
  )
  assert.doesNotMatch(
    normalizationEffect,
    /filteredHiveLocations/,
    'filtros não devem determinar a validade da seleção',
  )
  assert.match(normalizationEffect, /nextParams\.delete\('colmeia'\)/)
  assert.match(
    normalizationEffect,
    /setSearchParams\(nextParams, \{ replace: true \}\)/,
    'a normalização não deve criar uma nova entrada no histórico',
  )
})

test('rendering preserva RPCs, bloqueio operacional e recuperação do snapshot', () => {
  const rpcNames = [...ADMIN_PAGE_SOURCE.matchAll(/supabase\.rpc\('([^']+)'/g)]
    .map((match) => match[1])
    .sort()

  assert.deepEqual(rpcNames, [
    'encerrar_alocacao_confirmada',
    'iniciar_alocacao',
    'transferir_alocacao_confirmada',
  ])
  assert.match(
    ADMIN_PAGE_SOURCE,
    /operationsBlocked = isMutating \|\| isLoading \|\| loadError/,
  )
  assert.match(ADMIN_PAGE_SOURCE, /setProperties\(\[\]\)/)
  assert.match(ADMIN_PAGE_SOURCE, /setAllocations\(\[\]\)/)
  assert.match(ADMIN_PAGE_SOURCE, /setHives\(\[\]\)/)
  assert.match(ADMIN_PAGE_SOURCE, /reloadSnapshot: loadData/)
  assert.doesNotMatch(
    ADMIN_PAGE_SOURCE,
    /from\('alocacoes'\)\s*\.(?:insert|update|delete)/,
  )
})

test('transferência usa confirmação normal e botões indicam cursor interativo', () => {
  assert.match(
    ADMIN_PAGE_SOURCE,
    /confirmVariant=\{confirmation\?\.type === 'transfer' \? 'primary' : 'destructive'\}/,
  )
  assert.match(BUTTON_SOURCE, /cursor-pointer/)
  assert.match(BUTTON_SOURCE, /disabled:cursor-not-allowed/)
})
