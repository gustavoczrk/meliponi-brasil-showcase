import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const INVITE_FLOW_STORAGE_KEY = 'meliponi-pending-invite';

function jwtSubject(accessToken) {
  try {
    const encodedPayload = accessToken.split('.')[1];
    if (!encodedPayload) return null;

    const base64 = encodedPayload.replaceAll('-', '+').replaceAll('_', '/');
    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(window.atob(paddedBase64));
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

if (typeof window !== 'undefined') {
  const authRedirect = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  if (authRedirect.get('type') === 'invite') {
    const invitedUserId = jwtSubject(authRedirect.get('access_token') ?? '');

    if (invitedUserId) {
      window.sessionStorage.setItem(INVITE_FLOW_STORAGE_KEY, invitedUserId);
    } else {
      window.sessionStorage.removeItem(INVITE_FLOW_STORAGE_KEY);
    }
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export function isPendingInviteSession(session) {
  return (
    typeof window !== 'undefined' &&
    Boolean(session?.user?.id) &&
    window.sessionStorage.getItem(INVITE_FLOW_STORAGE_KEY) === session.user.id
  );
}

export function clearPendingInviteFlow() {
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(INVITE_FLOW_STORAGE_KEY);
  }
}

async function functionErrorPayload(error) {
  const response = error?.context;
  if (!response || typeof response.clone !== 'function') return null;

  try {
    return await response.clone().json();
  } catch {
    return null;
  }
}

/**
 * @param {{ email: string, clienteId: string }} params
 */
export async function inviteClientUser({ email, clienteId }) {
  const { data, error } = await supabase.functions.invoke('invite-client-user', {
    body: {
      email,
      cliente_id: clienteId,
    },
  });

  if (error) {
    const payload = await functionErrorPayload(error);
    const inviteError = new Error(
      payload?.message || error.message || 'Não foi possível preparar o acesso cliente.'
    );
    inviteError.code = payload?.code || 'FUNCTION_REQUEST_FAILED';
    inviteError.retryable = Boolean(payload?.retryable);
    inviteError.partial = payload?.partial ?? null;
    throw inviteError;
  }

  return data;
}

/**
 * @param {string} profileId
 * @param {string} clienteId
 */
export async function prepareClientUser(profileId, clienteId) {
  const { error } = await supabase.rpc('preparar_usuario_cliente', {
    p_profile_id: profileId,
    p_cliente_id: clienteId,
  });

  if (error) throw error;
}

/**
 * @param {string} email
 */
export async function requestPasswordReset(email) {
  const redirectTo = `${window.location.origin}/redefinir-senha`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

/**
 * @param {string} newPassword
 */
export async function updatePassword(newPassword) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

/**
 * @param {string} colmeiaId
 * @returns {Promise<{ colmeia: object, empresa: object, ultimo_manejo: object|null, total_manejos: number }>}
 */
export async function fetchRastreioPublico(colmeiaId) {
  const { data, error } = await supabase.rpc('get_rastreio_publico', {
    p_colmeia_id: colmeiaId,
  });

  if (error) throw error;
  return data;
}

/**
 * @param {string} colmeiaId
 * @param {string} status
 * @param {string} empresaId
 */
export async function updateColmeiaStatus(colmeiaId, status, empresaId) {
  const { error } = await supabase
    .from('colmeias')
    .update({ status })
    .eq('id', colmeiaId)
    .eq('empresa_dona_id', empresaId);

  if (error) throw error;
}

/** Cliente isolado para signUp sem trocar a sessão da empresa logada. */
export function createIsolatedAuthClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'meliponi-isolated-signup',
    },
  });
}

/**
 * @param {string} empresaId
 * @returns {Promise<Array<{ id: string, nome: string, email: string, created_at: string }>>}
 */
export async function fetchEquipeCampo(empresaId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nome, email, created_at')
    .eq('role', 'produtor')
    .eq('empresa_id', empresaId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/**
 * Vincula o produtor à empresa logada (empresa_id definido via auth.uid() no RPC).
 * @param {{ nome: string, email: string, password: string }} params
 */
export async function createProdutor({ nome, email, password }) {
  const isolatedClient = createIsolatedAuthClient();

  const { data: authData, error: signUpError } = await isolatedClient.auth.signUp({
    email,
    password,
    options: {
      data: { nome },
    },
  });

  if (signUpError) throw signUpError;

  const userId = authData?.user?.id;
  if (!userId) {
    throw new Error('Não foi possível obter o ID do usuário após o cadastro.');
  }

  const { data: linkedRows, error: linkError } = await supabase.rpc('vincular_produtor_empresa', {
    p_user_id: userId,
    p_nome: nome,
    p_email: email,
  });

  if (linkError) throw linkError;

  const updatedProfile = Array.isArray(linkedRows) ? linkedRows[0] : linkedRows;
  if (!updatedProfile) {
    throw new Error(
      'Produtor criado no Auth, mas não foi possível vincular à equipe. Execute a migração 005_vincular_produtor_rpc.sql no Supabase.'
    );
  }

  return updatedProfile;
}

/**
 * @param {string} produtorId
 */
export async function desvincularProdutor(produtorId) {
  const { error } = await supabase.rpc('desvincular_produtor_empresa', {
    p_produtor_id: produtorId,
  });

  if (error) throw error;
}

/**
 * @param {{ nome: string, email: string, password: string }} params
 */
export async function createEmpresa({ nome, email, password }) {
  const isolatedClient = createIsolatedAuthClient();

  const { data: authData, error: signUpError } = await isolatedClient.auth.signUp({
    email,
    password,
    options: {
      data: { nome },
    },
  });

  if (signUpError) throw signUpError;

  const userId = authData?.user?.id;
  if (!userId) {
    throw new Error('Não foi possível obter o ID do usuário após o cadastro.');
  }

  const { data: promotedProfile, error: promoteError } = await supabase.rpc('admin_promover_empresa', {
    p_user_id: userId,
    p_nome: nome,
    p_email: email,
  });

  if (promoteError) throw promoteError;
  if (!promotedProfile) {
    throw new Error('Empresa criada no Auth, mas não foi possível promover o perfil.');
  }

  return promotedProfile;
}

/** @param {Error & { message?: string, code?: string, details?: string }} err */
export function getAuthSignupErrorMessage(err) {
  const code = err?.code ?? '';
  const msg = (err?.message ?? '').toLowerCase();
  const details = (err?.details ?? '').toLowerCase();

  if (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    code === '429'
  ) {
    return 'Limite de envio de e-mails atingido. Aguarde alguns minutos ou desative confirmação por e-mail no Supabase (Authentication → Providers → Email) em ambiente de desenvolvimento.';
  }

  if (
    msg.includes('already registered') ||
    msg.includes('already been registered') ||
    msg.includes('user already exists') ||
    msg.includes('duplicate')
  ) {
    return 'Este e-mail já está cadastrado no sistema.';
  }

  if (
    code === 'PGRST116' ||
    msg.includes('0 rows') ||
    msg.includes('406')
  ) {
    return 'Produtor criado no Auth, mas o banco bloqueou o vínculo. Execute supabase/migrations/005_vincular_produtor_rpc.sql no SQL Editor do Supabase.';
  }

  if (msg.includes('empresa_id') && (msg.includes('column') || msg.includes('does not exist'))) {
    return 'Coluna empresa_id ausente na tabela profiles. Execute a migração de Equipe de Campo no Supabase SQL Editor.';
  }

  if (code === '42501' || msg.includes('row-level security') || details.includes('policy')) {
    return 'Sem permissão (RLS) para vincular o produtor. Execute a migração de Equipe de Campo no Supabase.';
  }

  return err?.message || 'Erro ao cadastrar produtor.';
}

/** @param {Error & { message?: string, code?: string }} err */
export function getDesvincularProdutorErrorMessage(err) {
  const msg = (err?.message ?? '').toLowerCase();

  if (msg.includes('não encontrado') || msg.includes('nao encontrado') || msg.includes('não pertence')) {
    return 'Produtor não encontrado ou já foi removido da equipe.';
  }

  if (msg.includes('apenas contas empresa')) {
    return 'Sem permissão para remover produtores desta equipe.';
  }

  if (msg.includes('function') && msg.includes('does not exist')) {
    return 'Função de desvinculação ausente. Execute supabase/migrations/011_desvincular_produtor_rpc.sql no Supabase SQL Editor.';
  }

  return err?.message || 'Erro ao remover produtor da equipe.';
}
