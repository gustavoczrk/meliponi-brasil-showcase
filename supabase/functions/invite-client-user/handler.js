const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ALLOWED_BODY_FIELDS = new Set(['email', 'cliente_id'])

function jsonResponse(status, body, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}
function errorResponse(status, code, message, corsHeaders, extra = {}) {
  return jsonResponse(
    status,
    {
      ok: false,
      code,
      message,
      ...extra,
    },
    corsHeaders,
  )
}

function normalizeAppOrigin(value) {
  const parsed = new URL(value)

  if (parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/') {
    throw new Error('APP_ORIGIN deve conter somente protocolo, host e porta.')
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('APP_ORIGIN deve usar HTTP ou HTTPS.')
  }

  return parsed.origin
}

function bearerToken(request) {
  const authorization = request.headers.get('Authorization') ?? ''
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

function normalizePayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null

  const keys = Object.keys(value)
  if (keys.some((key) => !ALLOWED_BODY_FIELDS.has(key))) return null

  const email = typeof value.email === 'string' ? value.email.trim().toLowerCase() : ''
  const clienteId = typeof value.cliente_id === 'string' ? value.cliente_id.trim() : ''

  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) return null
  if (!UUID_PATTERN.test(clienteId)) return null

  return { email, clienteId }
}

function isExistingUserError(error) {
  const code = String(error?.code ?? '').toLowerCase()
  const message = String(error?.message ?? '').toLowerCase()

  return (
    ['email_exists', 'user_already_exists', 'email_address_exists'].includes(code) ||
    message.includes('already registered') ||
    message.includes('already been registered') ||
    message.includes('already exists')
  )
}

function isRateLimitError(error) {
  const code = String(error?.code ?? '').toLowerCase()
  const message = String(error?.message ?? '').toLowerCase()
  return error?.status === 429 || code === '429' || message.includes('rate limit')
}

async function findProfile(callerClient, email) {
  const { data, error } = await callerClient
    .from('profiles')
    .select('id')
    .eq('email', email)
    .maybeSingle()

  return { profile: data ?? null, error }
}

async function findMembership(callerClient, profileId) {
  const { data, error } = await callerClient
    .from('cliente_usuarios')
    .select('cliente_id')
    .eq('profile_id', profileId)
    .maybeSingle()

  return { membership: data ?? null, error }
}

function preparationError(error, corsHeaders, partial) {
  if (!partial && error?.code === 'PT409') {
    return errorResponse(
      409,
      'PROFILE_CONFLICT',
      'O usuário possui um perfil ou vínculo incompatível com esta organização.',
      corsHeaders,
      { retryable: false },
    )
  }

  if (!partial && error?.code === 'PT404') {
    return errorResponse(
      404,
      'PROFILE_NOT_FOUND',
      'O profile não foi encontrado.',
      corsHeaders,
      { retryable: true },
    )
  }

  if (!partial && error?.code === '42501') {
    return errorResponse(
      403,
      'AUTHORIZATION_CHANGED',
      'A autorização administrativa não está mais disponível.',
      corsHeaders,
      { retryable: true },
    )
  }

  return errorResponse(
    500,
    'PROFILE_PREPARATION_FAILED',
    partial
      ? 'A conta ou convite pode ter sido criado, mas o acesso cliente não foi concluído. Tente novamente.'
      : 'Não foi possível preparar o acesso cliente. Tente novamente.',
    corsHeaders,
    {
      retryable: true,
      ...(partial ? { partial } : {}),
    },
  )
}

async function prepareExistingProfile(callerClient, profile, clienteId, corsHeaders) {
  const { membership, error: membershipError } = await findMembership(callerClient, profile.id)

  if (membershipError) {
    return errorResponse(
      500,
      'PROFILE_LOOKUP_FAILED',
      'Não foi possível verificar o vínculo atual do usuário.',
      corsHeaders,
      { retryable: true },
    )
  }

  const { error } = await callerClient.rpc('preparar_usuario_cliente', {
    p_profile_id: profile.id,
    p_cliente_id: clienteId,
  })

  if (error) return preparationError(error, corsHeaders)

  return jsonResponse(
    200,
    {
      ok: true,
      outcome: membership?.cliente_id === clienteId ? 'already_member' : 'existing_prepared',
      invited: false,
    },
    corsHeaders,
  )
}

export function createInviteClientUserHandler({
  createCallerClient,
  createPrivilegedClient,
  appOrigin,
}) {
  const trustedAppOrigin = normalizeAppOrigin(appOrigin)
  const corsHeaders = {
    'Access-Control-Allow-Origin': trustedAppOrigin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }

  return async function inviteClientUser(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    if (request.method !== 'POST') {
      return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use o método POST.', corsHeaders)
    }

    const token = bearerToken(request)
    if (!token) {
      return errorResponse(401, 'UNAUTHENTICATED', 'Sessão ausente ou inválida.', corsHeaders)
    }

    let callerClient
    try {
      callerClient = createCallerClient(request.headers.get('Authorization'))
    } catch {
      return errorResponse(
        500,
        'FUNCTION_CONFIGURATION_ERROR',
        'A função não está configurada corretamente.',
        corsHeaders,
      )
    }

    const { data: userData, error: userError } = await callerClient.auth.getUser(token)
    const user = userData?.user
    if (userError || !user?.id) {
      return errorResponse(401, 'UNAUTHENTICATED', 'Sessão ausente, inválida ou expirada.', corsHeaders)
    }

    const { data: callerProfile, error: callerProfileError } = await callerClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (callerProfileError) {
      return errorResponse(
        500,
        'AUTHORIZATION_CHECK_FAILED',
        'Não foi possível validar a autorização administrativa.',
        corsHeaders,
      )
    }

    if (callerProfile?.role !== 'admin') {
      return errorResponse(
        403,
        'NOT_ADMIN',
        'Apenas administradores podem convidar usuários cliente.',
        corsHeaders,
      )
    }

    let rawPayload
    try {
      rawPayload = await request.json()
    } catch {
      return errorResponse(400, 'INVALID_REQUEST', 'Envie um JSON válido.', corsHeaders)
    }

    const payload = normalizePayload(rawPayload)
    if (!payload) {
      return errorResponse(
        400,
        'INVALID_REQUEST',
        'Informe somente um e-mail válido e uma organização cliente válida.',
        corsHeaders,
      )
    }

    const { data: cliente, error: clienteError } = await callerClient
      .from('clientes')
      .select('id, ativo')
      .eq('id', payload.clienteId)
      .maybeSingle()

    if (clienteError) {
      return errorResponse(
        500,
        'CLIENTE_LOOKUP_FAILED',
        'Não foi possível verificar a organização cliente.',
        corsHeaders,
        { retryable: true },
      )
    }

    if (!cliente) {
      return errorResponse(
        404,
        'CLIENTE_NOT_FOUND',
        'Organização cliente não encontrada.',
        corsHeaders,
      )
    }

    const initialLookup = await findProfile(callerClient, payload.email)
    if (initialLookup.error) {
      return errorResponse(
        500,
        'PROFILE_LOOKUP_FAILED',
        'Não foi possível procurar o usuário informado.',
        corsHeaders,
        { retryable: true },
      )
    }

    if (initialLookup.profile) {
      return prepareExistingProfile(
        callerClient,
        initialLookup.profile,
        payload.clienteId,
        corsHeaders,
      )
    }

    let privilegedClient
    try {
      privilegedClient = createPrivilegedClient()
    } catch {
      return errorResponse(
        500,
        'FUNCTION_CONFIGURATION_ERROR',
        'A função não está configurada corretamente.',
        corsHeaders,
      )
    }

    const redirectTo = `${trustedAppOrigin}/auth/invite`
    const { data: inviteData, error: inviteError } =
      await privilegedClient.auth.admin.inviteUserByEmail(payload.email, { redirectTo })

    if (inviteError) {
      if (isExistingUserError(inviteError)) {
        const retryLookup = await findProfile(callerClient, payload.email)

        if (retryLookup.error) {
          return errorResponse(
            500,
            'PROFILE_LOOKUP_FAILED',
            'Não foi possível confirmar o profile após detectar uma conta existente.',
            corsHeaders,
            { retryable: true },
          )
        }

        if (!retryLookup.profile) {
          return errorResponse(
            409,
            'AUTH_USER_UNRESOLVED',
            'A conta Auth existe, mas o profile correspondente não pôde ser localizado.',
            corsHeaders,
            { retryable: true },
          )
        }

        return prepareExistingProfile(
          callerClient,
          retryLookup.profile,
          payload.clienteId,
          corsHeaders,
        )
      }

      if (isRateLimitError(inviteError)) {
        return errorResponse(
          429,
          'INVITE_RATE_LIMITED',
          'O limite temporário de envio de convites foi atingido. Tente novamente mais tarde.',
          corsHeaders,
          { retryable: true },
        )
      }

      return errorResponse(
        502,
        'AUTH_INVITE_FAILED',
        'Não foi possível solicitar o convite no serviço de autenticação.',
        corsHeaders,
        { retryable: true },
      )
    }

    const invitedUserId = inviteData?.user?.id
    if (!invitedUserId) {
      return errorResponse(
        502,
        'AUTH_INVITE_FAILED',
        'O serviço de autenticação não retornou uma conta válida.',
        corsHeaders,
        { retryable: true },
      )
    }

    const { error: preparationFailure } = await callerClient.rpc('preparar_usuario_cliente', {
      p_profile_id: invitedUserId,
      p_cliente_id: payload.clienteId,
    })

    if (preparationFailure) {
      return preparationError(preparationFailure, corsHeaders, {
        auth_user_created: true,
        invite_requested: true,
      })
    }

    return jsonResponse(
      200,
      {
        ok: true,
        outcome: 'invited_and_prepared',
        invited: true,
      },
      corsHeaders,
    )
  }
}
