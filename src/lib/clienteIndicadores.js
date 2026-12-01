import { supabase } from './supabase';

export async function loadIndicadores(clienteId) {
  const { data, error } = await supabase.rpc('ler_indicadores_cliente', { p_cliente_id: clienteId }).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveIndicadores(clienteId, values, previousTimestamp) {
  const { data, error } = await supabase.rpc('admin_salvar_indicadores_cliente', {
    p_cliente_id: clienteId, p_valores: values, p_atualizado_em: previousTimestamp ?? null,
  });
  if (error) throw error;
  return data;
}
