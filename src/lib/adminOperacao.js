import { supabase, createIsolatedAuthClient } from './supabase';
import { changeAdminHiveStatus } from '../utils/adminHiveStatus';

export const alterarEstadoAdmin = (contexto, hive, status) => changeAdminHiveStatus(supabase, fetchOperacao, contexto, hive, status);

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}
export async function fetchContextosOperacionais() {
  const { data, error } = await supabase.from('contextos_operacionais')
    .select('id,nome').eq('ativo', true).order('nome');
  if (error) throw error;
  return data ?? [];
}
export async function fetchOperacao(contexto) {
  const data = await rpc('admin_operacao_snapshot', { p_contexto: contexto });
  if (data?.contexto?.id !== contexto || !data.contexto.owner_profile_id ||
    !['colmeias', 'equipe', 'disponiveis'].every(key => Array.isArray(data[key]))) {
    throw new Error('Não foi possível validar o contexto retornado.');
  }
  return data;
}
export async function cadastrarColmeiaAdmin(contexto, id, identificador, tipoCaixa) {
  const data = await rpc('admin_cadastrar_colmeia', {
    p_contexto: contexto, p_id: id, p_identificador: identificador, p_tipo_caixa: tipoCaixa,
  });
  const row = Array.isArray(data) && data.length === 1 ? data[0] : data;
  if (row?.id !== id || row.identificador !== identificador.trim() || !row.empresa_dona_id || row.tipo_caixa !== tipoCaixa) {
    throw new Error('O cadastro ainda não foi confirmado. Preserve os dados para tentar novamente.');
  }
  return row;
}
export async function definirTipoCaixaAdmin(contexto, colmeia, tipoCaixa) {
  const data = await rpc('admin_definir_tipo_caixa', { p_contexto: contexto, p_colmeia: colmeia, p_tipo_caixa: tipoCaixa });
  if (data?.id !== colmeia || data.tipo_caixa !== tipoCaixa) throw new Error('O tipo da caixa ainda não foi confirmado.');
  return data;
}
export const vincularProdutorAdmin = (contexto, produtor) => rpc('admin_vincular_produtor', {
  p_contexto: contexto, p_produtor: produtor,
});
export const desvincularProdutorAdmin = (contexto, produtor) => rpc('admin_desvincular_produtor', {
  p_contexto: contexto, p_produtor: produtor,
});

// Isolated public signup never replaces the caller's admin session. A failed
// linking operation returns the new ID for retry; never deletes an Auth account.
export async function criarAcessoProdutorAdmin(contexto, { nome, email, password }) {
  const isolated = createIsolatedAuthClient();
  const { data, error } = await isolated.auth.signUp({ email, password, options: { data: { nome } } });
  if (error) throw error;
  const user = data?.user;
  if (!user?.id || (Array.isArray(user.identities) && user.identities.length === 0)) {
    throw new Error('Não foi possível criar um novo acesso. Confira se o e-mail já possui cadastro.');
  }
  try { await vincularProdutorAdmin(contexto, user.id); }
  catch (cause) {
    const partial = new Error('Acesso criado, mas o vínculo não foi confirmado. Retome o vínculo sem cadastrar novamente.');
    partial.profileId = user.id;
    partial.cause = cause;
    throw partial;
  }
  return user.id;
}
export function operacaoError(error) {
  if (error?.profileId) return error.message;
  if (error?.code === '23505') return 'Este identificador já está em uso. Informe outro identificador.';
  if (error?.code === 'PT409') return 'Os dados ou vínculos mudaram. Atualize e confira a equipe antes de continuar.';
  if (error?.code === 'PT404') return 'Contexto operacional indisponível. Confira a seleção com a administração.';
  if (error?.code === '42501') return 'Seu acesso não permite esta operação.';
  return 'Não foi possível confirmar a operação. Confira a conexão e tente novamente com os mesmos dados.';
}
