export const ALLOCATION_STATUS = Object.freeze({
  current: 'vigente',
  ended: 'encerrada',
  future: 'futura',
});

function instantValue(value) {
  return typeof value === 'number' ? value : new Date(value).getTime();
}

export function classifyAllocation(allocation, now = Date.now()) {
  const nowValue = instantValue(now);
  const startValue = instantValue(allocation.inicio);
  const endValue = allocation.fim === null ? null : instantValue(allocation.fim);

  if (startValue > nowValue) return ALLOCATION_STATUS.future;
  if (endValue !== null && endValue <= nowValue) return ALLOCATION_STATUS.ended;
  return ALLOCATION_STATUS.current;
}

export function findCurrentAllocation(allocations, colmeiaId, now = Date.now()) {
  return (
    allocations.find(
      (allocation) =>
        allocation.colmeia_id === colmeiaId &&
        classifyAllocation(allocation, now) === ALLOCATION_STATUS.current,
    ) ?? null
  );
}

export function findFutureAllocation(allocations, colmeiaId, now = Date.now()) {
  return (
    allocations.find(
      (allocation) =>
        allocation.colmeia_id === colmeiaId &&
        classifyAllocation(allocation, now) === ALLOCATION_STATUS.future,
    ) ?? null
  );
}

export function allocationHistoryForHive(allocations, colmeiaId) {
  return [...allocations]
    .filter((allocation) => allocation.colmeia_id === colmeiaId)
    .sort((left, right) => instantValue(right.inicio) - instantValue(left.inicio));
}

export function getAvailableProperties(properties, currentPropertyId = '') {
  return properties.filter(
    (property) => property.ativo && property.id !== currentPropertyId,
  );
}

export function filterHiveLocations(
  hiveLocations,
  { query = '', status = '', allocation = '' } = {},
) {
  const normalizedQuery = query.trim().toLocaleLowerCase('pt-BR');

  return hiveLocations.filter((item) => {
    const matchesQuery =
      !normalizedQuery ||
      [item.identificador, item.empresa_nome, item.propriedade_nome]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase('pt-BR').includes(normalizedQuery));
    const matchesStatus = !status || item.status === status;
    const matchesAllocation =
      !allocation ||
      (allocation === 'current' && Boolean(item.currentAllocation)) ||
      (allocation === 'unallocated' && !item.currentAllocation) ||
      (allocation === 'future' && Boolean(item.futureAllocation));

    return matchesQuery && matchesStatus && matchesAllocation;
  });
}

export function getAllocationErrorMessage(
  error,
  fallback = 'Não foi possível concluir a operação. Tente novamente.',
) {
  if (error?.code === 'PT409') {
    return 'O estado da alocação mudou. Revise os dados atualizados e confirme novamente.';
  }
  if (error?.code === 'PT404') {
    return 'A entidade selecionada não está mais disponível. Os dados foram atualizados.';
  }
  if (error?.code === '42501') {
    return 'Você não tem permissão para esta operação ou sua sessão administrativa não é mais válida.';
  }
  if (error?.code === '22023') {
    return 'A operação solicitada é inválida. Revise as seleções e tente novamente.';
  }
  if (error?.code === '23P01') {
    return 'Foi detectado um conflito temporal inesperado. Os dados foram atualizados.';
  }

  return fallback;
}

export function getMissingAllocationEntity(error) {
  if (error?.code !== 'PT404') return null;

  const message = String(error?.message ?? '').toLocaleLowerCase('pt-BR');
  if (message.includes('propriedade')) return 'property';
  if (message.includes('colmeia')) return 'hive';
  return 'unknown';
}

export async function recoverAmbiguousMutation({ invalidateSnapshot, reloadSnapshot }) {
  invalidateSnapshot();
  return reloadSnapshot();
}
