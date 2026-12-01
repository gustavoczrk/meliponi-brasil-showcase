const blockers = new Map();
const notify = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('meliponi-update-state')); };

export function setUpdateBlocker(key, reason) {
  if (reason) blockers.set(key, reason); else blockers.delete(key);
  notify();
}

export function updateBlockReasons(doc = document) {
  const reasons = [...new Set(blockers.values())];
  // Fail closed even for a pristine/hidden form: updates are done on a quiet screen.
  const controls = [...doc.querySelectorAll('form,input,textarea,select,[contenteditable="true"],dialog[open],[role="dialog"],[aria-busy="true"]')];
  if (controls.some(e => !e.closest('[data-pwa-controls]'))) reasons.push('Conclua as alterações e abra uma tela sem formulário, como o Guia, antes de atualizar.');
  return [...new Set(reasons)];
}

// Observe the existing result without changing payload, retries, storage or error classification.
export async function protectUpdateRequest(id, operation, isDefinitive) {
  const key = 'request:' + id;
  setUpdateBlocker(key, 'Há envio em andamento ou confirmação incerta. Resolva a mesma tentativa antes de atualizar.');
  const result = await operation();
  if (!result?.error || isDefinitive(result.error)) setUpdateBlocker(key, null);
  return result;
}
