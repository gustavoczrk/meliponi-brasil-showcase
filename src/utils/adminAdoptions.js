export const ADOPTION_STATUS = Object.freeze({
  current: 'vigente',
  ended: 'encerrada',
  future: 'futura',
});

function instantValue(value) {
  return typeof value === 'number' ? value : new Date(value).getTime();
}

export function classifyAdoption(adoption, now = Date.now()) {
  const nowValue = instantValue(now);
  const startValue = instantValue(adoption.inicio);
  const endValue = adoption.fim === null ? null : instantValue(adoption.fim);

  if (startValue > nowValue) return ADOPTION_STATUS.future;
  if (endValue !== null && endValue <= nowValue) return ADOPTION_STATUS.ended;
  return ADOPTION_STATUS.current;
}

export function findCurrentAdoption(adoptions, colmeiaId, now = Date.now()) {
  return (
    adoptions.find(
      (adoption) =>
        adoption.colmeia_id === colmeiaId &&
        classifyAdoption(adoption, now) === ADOPTION_STATUS.current,
    ) ?? null
  );
}

export function filterAdoptions(adoptions, { clienteId = '', colmeiaId = '' } = {}) {
  return adoptions.filter(
    (adoption) =>
      (!clienteId || adoption.cliente_id === clienteId) &&
      (!colmeiaId || adoption.colmeia_id === colmeiaId),
  );
}

export function getAdoptionErrorMessage(
  error,
  fallback = 'Não foi possível concluir a operação. Tente novamente.',
) {
  const message = String(error?.message ?? '').toLowerCase();

  if (error?.code === 'PT409') {
    return 'O estado da adoção foi alterado. Revise os dados atualizados e confirme novamente.';
  }
  if (error?.code === '23P01') {
    return 'Existe um período conflitante para esta colmeia. Os dados foram atualizados.';
  }
  if (message.includes('cliente deve estar ativo') || message.includes('cliente destino deve estar ativo')) {
    return 'O cliente está inativo e não pode receber uma adoção.';
  }
  if (message.includes('cliente') && message.includes('inexistente')) {
    return 'O cliente selecionado não existe mais. Os dados foram atualizados.';
  }
  if (message.includes('colmeia') && message.includes('inexistente')) {
    return 'A colmeia selecionada não existe mais. Os dados foram atualizados.';
  }
  if (message.includes('nao existe adocao vigente')) {
    return 'A adoção vigente mudou ou foi encerrada por outra operação. Os dados foram atualizados.';
  }
  if (message.includes('ja pertence ao cliente destino')) {
    return 'A adoção vigente já pertence ao cliente selecionado.';
  }
  if (message.includes('adocao ja esta encerrada')) {
    return 'A adoção já foi encerrada. Os dados foram atualizados.';
  }
  if (message.includes('adocao futura nao pode ser encerrada')) {
    return 'Períodos futuros são somente leitura e não podem ser encerrados nesta tela.';
  }
  if (message.includes('adocao inexistente')) {
    return 'A adoção não existe mais. Os dados foram atualizados.';
  }
  if (message.includes('somente admin')) {
    return 'Você não tem permissão para administrar adoções.';
  }

  return fallback;
}
