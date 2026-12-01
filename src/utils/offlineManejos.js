import { normalizeManejoPayloadForInsert } from './manejoPayload.js';

export const MANEJO_QUEUE_STATUS = Object.freeze({
  pending: 'pending',
  terminal: 'terminal',
});

export const MANEJO_TEMPORAL_ERROR = Object.freeze({
  tooOld: 'MEL01',
  tooFuture: 'MEL02',
  missing: 'MEL03',
});

const TEMPORAL_ERROR_CODES = new Set(Object.values(MANEJO_TEMPORAL_ERROR));
const OPERATIONAL_ERROR_CODES = new Set(['MEL04', 'MEL05', 'MEL06', '42501', 'PT409', '23505', '23514', '22023', '22P02']);
const QUEUE_VERSION = 1;

export function isTemporalManejoError(error) {
  return TEMPORAL_ERROR_CODES.has(error?.code);
}

export function isPermanentManejoError(error) {
  return isTemporalManejoError(error) || OPERATIONAL_ERROR_CODES.has(error?.code);
}

export function getManejoErrorMessage(error) {
  if (isTemporalManejoError(error)) return getTemporalManejoErrorMessage(error);
  if (error?.code === 'MEL04') {
    return 'Esta colmeia está inativa e não aceita novos manejos, mesmo registrados antes da inativação. Procure a empresa responsável.';
  }
  if (error?.code === 'MEL05') {
    return 'Seu vínculo com a empresa não está disponível. Procure a empresa responsável antes de enviar novos manejos.';
  }
  if (error?.code === '42501') {
    return 'Você não tem permissão para enviar este manejo. Procure a empresa responsável.';
  }
  if (error?.code === 'MEL06') return 'A divisão ainda não foi disponibilizada. Nenhuma filha foi confirmada; o registro local foi preservado.';
  if (['PT409', '23505'].includes(error?.code)) return 'Esta identidade de operação já possui outros dados. O registro local foi preservado para conferência pela administração.';
  if (['23514', '22023', '22P02'].includes(error?.code)) return 'Os dados do manejo precisam de conferência. O registro local foi preservado; procure a administração.';
  return 'O timestamp deste manejo é inválido e exige ação antes de sincronizar.';
}

export function getTemporalManejoErrorMessage(error) {
  if (error?.code === MANEJO_TEMPORAL_ERROR.tooOld) {
    return 'Este manejo ocorreu há mais de 24 horas e exige ação antes de sincronizar.';
  }

  if (error?.code === MANEJO_TEMPORAL_ERROR.tooFuture) {
    return 'O horário deste manejo está adiantado além do limite permitido e exige ação.';
  }

  return 'Este manejo está fora da janela permitida de sincronização.';
}

export function createQueuedManejo(payload) {
  return {
    queue_version: QUEUE_VERSION,
    sync_status: MANEJO_QUEUE_STATUS.pending,
    terminal_error: null,
    payload: { ...payload },
  };
}

export function normalizeQueuedManejo(value) {
  if (
    value?.queue_version === QUEUE_VERSION &&
    value?.payload &&
    typeof value.payload === 'object' &&
    !Array.isArray(value.payload)
  ) {
    return {
      queue_version: QUEUE_VERSION,
      sync_status:
        value.sync_status === MANEJO_QUEUE_STATUS.terminal
          ? MANEJO_QUEUE_STATUS.terminal
          : MANEJO_QUEUE_STATUS.pending,
      terminal_error: value.terminal_error ?? null,
      payload: { ...value.payload },
    };
  }

  return createQueuedManejo(value);
}

export function terminalQueueItem(item, error) {
  return {
    ...item,
    sync_status: MANEJO_QUEUE_STATUS.terminal,
    terminal_error: {
      code: error?.code || 'LOCAL_TIMESTAMP_INVALID',
      message: getManejoErrorMessage(error),
    },
  };
}

export async function listQueuedManejos(storage) {
  const items = [];
  const keys = await storage.keys();

  for (const key of keys) {
    const stored = await storage.getItem(key);
    if (!stored) continue;

    const item = normalizeQueuedManejo(stored);
    items.push({ key, ...item });
  }

  return items;
}

export async function listTerminalManejos(storage) {
  return (await listQueuedManejos(storage)).filter(item => item.sync_status === MANEJO_QUEUE_STATUS.terminal);
}

export async function syncManejoQueue({ storage, insertManejo, onConfirmed, produtorId }) {
  const result = { synced: 0, retryable: 0, terminal: 0 };
  const keys = await storage.keys();

  for (const key of keys) {
    const stored = await storage.getItem(key);
    if (!stored) continue;

    let item = normalizeQueuedManejo(stored);
    if (produtorId && item.payload?.produtor_id !== produtorId) continue;
    if (item.sync_status === MANEJO_QUEUE_STATUS.terminal) {
      result.terminal += 1;
      continue;
    }

    try {
      item = createQueuedManejo(normalizeManejoPayloadForInsert(item.payload));
      await storage.setItem(key, item);
    } catch (error) {
      await storage.setItem(key, terminalQueueItem(item, error));
      result.terminal += 1;
      continue;
    }

    let response;
    try {
      response = await insertManejo(item.payload);
    } catch (error) {
      response = { error };
    }

    if (!response?.error) {
      if (onConfirmed) await onConfirmed(item.payload, response.data);
      await storage.removeItem(key);
      result.synced += 1;
      continue;
    }

    if (isPermanentManejoError(response.error)) {
      await storage.setItem(key, terminalQueueItem(item, response.error));
      result.terminal += 1;
      continue;
    }

    result.retryable += 1;
  }

  return result;
}
