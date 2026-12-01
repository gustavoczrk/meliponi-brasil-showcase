// This boundary also accepts normalized legacy queue payloads. The database
// verifies author/tenant/time and compares the complete persisted request on retry.
export async function enviarManejo(client, payload) {
  const { data, error } = await client.rpc('registrar_manejo', { p_payload: payload });
  if (error) return { error };
  const child = data?.filha;
  const childConfirmed = payload.dividiu === true
    ? Boolean(child && payload.filha_id && child.id === payload.filha_id && child.mae_colmeia_id === payload.colmeia_id && child.divisao_manejo_id === payload.id && child.tipo_caixa_nascimento === payload.filha_tipo_caixa && child.empresa_dona_id && child.identificador)
    : child === null;
  if (!data || data.manejo_id !== payload.id || !childConfirmed) {
    return { error: { code: 'CONFIRMATION_PENDING', message: 'Ainda não foi possível confirmar o manejo. Preserve a mesma tentativa.' } };
  }
  return { data, error: null };
}
