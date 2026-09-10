import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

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
function createIsolatedAuthClient() {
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
      'Produtor criado no Auth, mas não foi possível vincular à equipe. Verifique se as migrations atuais foram aplicadas ao ambiente.'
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
    return 'Produtor criado no Auth, mas o banco bloqueou o vínculo. Verifique se as migrations atuais foram aplicadas e se a conta possui permissão.';
  }

  if (msg.includes('empresa_id') && (msg.includes('column') || msg.includes('does not exist'))) {
    return 'Estrutura de vínculo de equipe indisponível. Verifique se as migrations atuais foram aplicadas ao ambiente.';
  }

  if (code === '42501' || msg.includes('row-level security') || details.includes('policy')) {
    return 'Sem permissão para vincular o produtor. Verifique a configuração de acesso e as migrations do ambiente.';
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
    return 'Função de desvinculação indisponível. Verifique se as migrations atuais foram aplicadas ao ambiente.';
  }

  return err?.message || 'Erro ao remover produtor da equipe.';
}
