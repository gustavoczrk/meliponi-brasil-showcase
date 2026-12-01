export function adminHiveStatusConfirmation(hive, nextStatus) {
  if (nextStatus === 'inativa') return `Inativar ${hive.identificador}? Colmeias inativas não aceitam novos manejos ou divisões. O histórico será preservado.`;
  if (nextStatus === 'ativa') return `Ativar ${hive.identificador}? A colmeia ficará ativa para os manejos e divisões permitidos à equipe.`;
  if (nextStatus === 'manutencao') return `Alterar ${hive.identificador} para manutenção? O vínculo e as permissões da equipe serão mantidos.`;
  throw new Error('Estado inválido.');
}

export async function changeAdminHiveStatus(client, snapshot, contexto, hive, nextStatus) {
  if (!['ativa', 'inativa', 'manutencao'].includes(nextStatus)) throw new Error('Estado inválido.');
  const current = await snapshot(contexto);
  const owner = current.contexto.owner_profile_id;
  const actual = current.colmeias.find(row => row.id === hive.id);
  if (!owner || actual?.empresa_dona_id !== owner || actual.status !== hive.status) {
    throw new Error('A colmeia ou o estado mudou. Atualize os dados antes de continuar.');
  }
  const { data, error } = await client.from('colmeias').update({ status: nextStatus })
    .eq('id', hive.id).eq('empresa_dona_id', owner).eq('status', hive.status)
    .select('id,empresa_dona_id,status').single();
  if (error) throw error;
  if (data?.id !== hive.id || data.empresa_dona_id !== owner || data.status !== nextStatus) {
    throw new Error('A alteração de estado não foi confirmada. Atualize os dados.');
  }
  return data;
}
