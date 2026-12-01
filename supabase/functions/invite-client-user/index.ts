import { createClient } from 'npm:@supabase/supabase-js@2.101.1'

import { createInviteClientUserHandler } from './handler.js'

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
const publicKey =
  Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? ''

function runtimeAppOrigin() {
  const configuredOrigin = Deno.env.get('APP_ORIGIN')
  if (configuredOrigin) return configuredOrigin

  try {
    const hostname = new URL(supabaseUrl).hostname
    if (['127.0.0.1', 'localhost', '::1', 'kong', 'host.docker.internal'].includes(hostname)) {
      return 'http://127.0.0.1:5173'
    }
  } catch {
    // A configuracao invalida sera rejeitada ao criar o handler.
  }

  return ''
}

function authOptions() {
  return {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  }
}

const handler = createInviteClientUserHandler({
  appOrigin: runtimeAppOrigin(),
  createCallerClient(authorization: string | null) {
    if (!supabaseUrl || !publicKey || !authorization) {
      throw new Error('Caller client configuration is incomplete.')
    }

    return createClient(supabaseUrl, publicKey, {
      auth: authOptions(),
      global: {
        headers: { Authorization: authorization },
      },
    })
  },
  createPrivilegedClient() {
    const privilegedKey =
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY') ?? ''

    if (!supabaseUrl || !privilegedKey) {
      throw new Error('Privileged Auth client configuration is incomplete.')
    }

    return createClient(supabaseUrl, privilegedKey, {
      auth: authOptions(),
    })
  },
})

Deno.serve(handler)
