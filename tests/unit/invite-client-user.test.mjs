import assert from 'node:assert/strict'
import test from 'node:test'

import { createInviteClientUserHandler } from '../../supabase/functions/invite-client-user/handler.js'

const ADMIN_ID = '10000000-0000-4000-8000-000000000001'
const CLIENTE_ID = '20000000-0000-4000-8000-000000000001'
const OTHER_CLIENTE_ID = '20000000-0000-4000-8000-000000000002'
const PROFILE_ID = '30000000-0000-4000-8000-000000000001'
const INVITED_ID = '40000000-0000-4000-8000-000000000001'
const EMAIL = 'cliente@example.test'

function queryResult(state, table, filters) {
  if (table === 'profiles' && filters.id === ADMIN_ID) {
    return state.callerProfileResult
  }

  if (table === 'profiles' && filters.email) {
    const next = state.profileResults.length > 1
      ? state.profileResults.shift()
      : state.profileResults[0]
    return next ?? { data: null, error: null }
  }

  if (table === 'clientes') return state.clienteResult
  if (table === 'cliente_usuarios') return state.membershipResult

  throw new Error(`Unexpected query: ${table} ${JSON.stringify(filters)}`)
}

function createQuery(state, table) {
  const filters = {}

  return {
    select() {
      return this
    },
    eq(column, value) {
      filters[column] = value
      return this
    },
    async maybeSingle() {
      state.events.push(`query:${table}`)
      return queryResult(state, table, filters)
    },
  }
}

function createHarness(overrides = {}) {
  const state = {
    events: [],
    privilegedFactoryCalls: 0,
    inviteCalls: [],
    rpcCalls: [],
    authResult: { data: { user: { id: ADMIN_ID } }, error: null },
    callerProfileResult: { data: { role: 'admin' }, error: null },
    clienteResult: { data: { id: CLIENTE_ID, ativo: true }, error: null },
    profileResults: [{ data: null, error: null }],
    membershipResult: { data: null, error: null },
    rpcResults: [{ data: null, error: null }],
    inviteResult: { data: { user: { id: INVITED_ID } }, error: null },
    ...overrides,
  }

  const callerClient = {
    auth: {
      async getUser(token) {
        state.events.push(`getUser:${token}`)
        return state.authResult
      },
    },
    from(table) {
      return createQuery(state, table)
    },
    async rpc(name, params) {
      state.events.push(`rpc:${name}`)
      state.rpcCalls.push({ name, params })
      return state.rpcResults.length > 1 ? state.rpcResults.shift() : state.rpcResults[0]
    },
  }

  const privilegedClient = {
    auth: {
      admin: {
        async inviteUserByEmail(email, options) {
          state.events.push('auth-admin:invite')
          state.inviteCalls.push({ email, options })
          return state.inviteResult
        },
      },
    },
  }

  const handler = createInviteClientUserHandler({
    appOrigin: 'http://127.0.0.1:5173',
    createCallerClient(authorization) {
      state.events.push(`caller-client:${authorization}`)
      return callerClient
    },
    createPrivilegedClient() {
      state.events.push('privileged-client')
      state.privilegedFactoryCalls += 1
      return privilegedClient
    },
  })

  return { handler, state }
}

function request(body = { email: EMAIL, cliente_id: CLIENTE_ID }, token = 'admin-jwt') {
  return new Request('http://127.0.0.1:54321/functions/v1/invite-client-user', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
}

async function body(response) {
  return response.json()
}

test('F2 Edge Function — onboarding administrativo de usuário cliente', async (t) => {
  await t.test('responde ao preflight CORS sem criar clients', async () => {
    const { handler, state } = createHarness()
    const response = await handler(new Request('http://local.test', { method: 'OPTIONS' }))

    assert.equal(response.status, 204)
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173')
    assert.deepEqual(state.events, [])
  })

  await t.test('rejeita métodos diferentes de POST e OPTIONS', async () => {
    const { handler, state } = createHarness()
    const response = await handler(new Request('http://local.test', { method: 'GET' }))

    assert.equal(response.status, 405)
    assert.equal((await body(response)).code, 'METHOD_NOT_ALLOWED')
    assert.deepEqual(state.events, [])
  })

  await t.test('rejeita ausência de JWT antes de criar qualquer client', async () => {
    const { handler, state } = createHarness()
    const response = await handler(new Request('http://local.test', { method: 'POST' }))

    assert.equal(response.status, 401)
    assert.equal((await body(response)).code, 'UNAUTHENTICATED')
    assert.equal(state.privilegedFactoryCalls, 0)
    assert.deepEqual(state.events, [])
  })

  await t.test('rejeita JWT inválido sem alcançar Auth Admin', async () => {
    const { handler, state } = createHarness({
      authResult: { data: { user: null }, error: { message: 'invalid jwt' } },
    })
    const response = await handler(request())

    assert.equal(response.status, 401)
    assert.equal(state.privilegedFactoryCalls, 0)
    assert.ok(!state.events.includes('auth-admin:invite'))
  })

  await t.test('rejeita não-admin antes de validar payload ou criar Auth Admin client', async () => {
    const { handler, state } = createHarness({
      callerProfileResult: { data: { role: 'produtor' }, error: null },
    })
    const response = await handler(request({ role: 'admin' }))

    assert.equal(response.status, 403)
    assert.equal((await body(response)).code, 'NOT_ADMIN')
    assert.equal(state.privilegedFactoryCalls, 0)
    assert.ok(!state.events.includes('auth-admin:invite'))
  })

  await t.test('rejeita campos extras, email inválido e UUID inválido', async () => {
    for (const invalidBody of [
      { email: EMAIL, cliente_id: CLIENTE_ID, role: 'cliente' },
      { email: 'email-invalido', cliente_id: CLIENTE_ID },
      { email: EMAIL, cliente_id: 'nao-e-uuid' },
    ]) {
      const { handler, state } = createHarness()
      const response = await handler(request(invalidBody))

      assert.equal(response.status, 400)
      assert.equal((await body(response)).code, 'INVALID_REQUEST')
      assert.equal(state.privilegedFactoryCalls, 0)
    }
  })

  await t.test('rejeita corpo que não seja JSON válido', async () => {
    const { handler, state } = createHarness()
    const response = await handler(
      new Request('http://127.0.0.1:54321/functions/v1/invite-client-user', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer admin-jwt',
          'Content-Type': 'application/json',
        },
        body: '{',
      }),
    )

    assert.equal(response.status, 400)
    assert.equal((await body(response)).code, 'INVALID_REQUEST')
    assert.equal(state.privilegedFactoryCalls, 0)
  })

  await t.test('valida organização antes de criar Auth Admin client', async () => {
    const { handler, state } = createHarness({
      clienteResult: { data: null, error: null },
    })
    const response = await handler(request())

    assert.equal(response.status, 404)
    assert.equal((await body(response)).code, 'CLIENTE_NOT_FOUND')
    assert.equal(state.privilegedFactoryCalls, 0)
  })

  await t.test('permite organização inativa', async () => {
    const { handler, state } = createHarness({
      clienteResult: { data: { id: CLIENTE_ID, ativo: false }, error: null },
      profileResults: [{ data: { id: PROFILE_ID }, error: null }],
    })
    const response = await handler(request())

    assert.equal(response.status, 200)
    assert.equal((await body(response)).outcome, 'existing_prepared')
    assert.equal(state.privilegedFactoryCalls, 0)
    assert.equal(state.rpcCalls.length, 1)
  })

  await t.test('prepara profile existente sem enviar convite', async () => {
    const { handler, state } = createHarness({
      profileResults: [{ data: { id: PROFILE_ID }, error: null }],
    })
    const response = await handler(request({ email: ' Cliente@Example.Test ', cliente_id: CLIENTE_ID }))
    const payload = await body(response)

    assert.equal(response.status, 200)
    assert.equal(payload.outcome, 'existing_prepared')
    assert.equal(payload.invited, false)
    assert.equal(state.privilegedFactoryCalls, 0)
    assert.deepEqual(state.rpcCalls[0].params, {
      p_profile_id: PROFILE_ID,
      p_cliente_id: CLIENTE_ID,
    })
  })

  await t.test('mantém membership correta como retry idempotente', async () => {
    const { handler, state } = createHarness({
      profileResults: [{ data: { id: PROFILE_ID }, error: null }],
      membershipResult: { data: { cliente_id: CLIENTE_ID }, error: null },
    })
    const response = await handler(request())
    const payload = await body(response)

    assert.equal(response.status, 200)
    assert.equal(payload.outcome, 'already_member')
    assert.equal(payload.invited, false)
    assert.equal(state.rpcCalls.length, 1)
    assert.equal(state.privilegedFactoryCalls, 0)
  })

  await t.test('mapeia conflito da F1 sem enviar convite', async () => {
    const { handler, state } = createHarness({
      profileResults: [{ data: { id: PROFILE_ID }, error: null }],
      membershipResult: { data: { cliente_id: OTHER_CLIENTE_ID }, error: null },
      rpcResults: [{ data: null, error: { code: 'PT409' } }],
    })
    const response = await handler(request())

    assert.equal(response.status, 409)
    assert.equal((await body(response)).code, 'PROFILE_CONFLICT')
    assert.equal(state.privilegedFactoryCalls, 0)
  })

  await t.test('convida usuário novo e chama F1 com o caller client', async () => {
    const { handler, state } = createHarness()
    const response = await handler(request())
    const payload = await body(response)

    assert.equal(response.status, 200)
    assert.deepEqual(payload, {
      ok: true,
      outcome: 'invited_and_prepared',
      invited: true,
    })
    assert.deepEqual(state.inviteCalls, [
      {
        email: EMAIL,
        options: { redirectTo: 'http://127.0.0.1:5173/auth/invite' },
      },
    ])
    assert.deepEqual(state.rpcCalls[0].params, {
      p_profile_id: INVITED_ID,
      p_cliente_id: CLIENTE_ID,
    })
    assert.ok(state.events.indexOf('query:clientes') < state.events.indexOf('privileged-client'))
    assert.ok(state.events.indexOf('privileged-client') < state.events.indexOf('auth-admin:invite'))
    assert.ok(state.events.indexOf('auth-admin:invite') < state.events.indexOf('rpc:preparar_usuario_cliente'))
  })

  await t.test('mapeia falha do Auth sem chamar F1', async () => {
    const { handler, state } = createHarness({
      inviteResult: { data: { user: null }, error: { message: 'smtp unavailable' } },
    })
    const response = await handler(request())

    assert.equal(response.status, 502)
    assert.equal((await body(response)).code, 'AUTH_INVITE_FAILED')
    assert.equal(state.rpcCalls.length, 0)
  })

  await t.test('expõe falha parcial recuperável quando F1 falha após o convite', async () => {
    const { handler } = createHarness({
      rpcResults: [{ data: null, error: { code: 'PT404' } }],
    })
    const response = await handler(request())
    const payload = await body(response)

    assert.equal(response.status, 500)
    assert.equal(payload.code, 'PROFILE_PREPARATION_FAILED')
    assert.equal(payload.retryable, true)
    assert.deepEqual(payload.partial, {
      auth_user_created: true,
      invite_requested: true,
    })
  })

  await t.test('retry encontra profile e não envia outro convite', async () => {
    const { handler, state } = createHarness({
      profileResults: [{ data: { id: INVITED_ID }, error: null }],
    })
    const response = await handler(request())

    assert.equal(response.status, 200)
    assert.equal((await body(response)).outcome, 'existing_prepared')
    assert.equal(state.inviteCalls.length, 0)
    assert.equal(state.privilegedFactoryCalls, 0)
  })

  await t.test('corrida por duplicidade consulta novamente e converge em F1', async () => {
    const { handler, state } = createHarness({
      profileResults: [
        { data: null, error: null },
        { data: { id: PROFILE_ID }, error: null },
      ],
      inviteResult: {
        data: { user: null },
        error: { code: 'email_exists', message: 'User already exists' },
      },
    })
    const response = await handler(request())

    assert.equal(response.status, 200)
    assert.equal((await body(response)).outcome, 'existing_prepared')
    assert.equal(state.inviteCalls.length, 1)
    assert.equal(state.rpcCalls.length, 1)
  })

  await t.test('retorna erro estável quando Auth user não pode ser resolvido', async () => {
    const { handler, state } = createHarness({
      profileResults: [
        { data: null, error: null },
        { data: null, error: null },
      ],
      inviteResult: {
        data: { user: null },
        error: { code: 'email_exists', message: 'User already exists' },
      },
    })
    const response = await handler(request())
    const payload = await body(response)

    assert.equal(response.status, 409)
    assert.equal(payload.code, 'AUTH_USER_UNRESOLVED')
    assert.equal(payload.retryable, true)
    assert.equal(state.rpcCalls.length, 0)
  })
})
