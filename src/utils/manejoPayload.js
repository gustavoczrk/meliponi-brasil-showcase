function isValidTimestamp(value) {
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Date.parse(value));
}

export function normalizeManejoPayloadForInsert(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Payload inválido para sincronização');
  }

  const normalized = { ...payload };

  if (normalized.ocorrido_em === undefined) {
    if (!isValidTimestamp(normalized.created_at)) {
      throw new Error('Manejo pendente sem timestamp de ocorrência válido');
    }

    normalized.ocorrido_em = normalized.created_at;
  } else if (!isValidTimestamp(normalized.ocorrido_em)) {
    throw new Error('Manejo pendente com timestamp de ocorrência inválido');
  }

  delete normalized.created_at;
  return normalized;
}
