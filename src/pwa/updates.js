import { updateBlockReasons } from './protection';

const lockName = 'meliponi-pwa-document-v2';
let registration, releaseShared, sharedTask, frozen = false;
let state = { available: false, deferred: false, updating: false, message: '' };
const listeners = new Set();
export const getUpdateState = () => state;
export const subscribeUpdates = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function publish(change) { state = { ...state, ...change }; for (const fn of listeners) fn(); }
function shared() {
  return new Promise(resolve => {
    sharedTask = navigator.locks.request(lockName, { mode: 'shared' }, () => new Promise(release => {
      releaseShared = release; resolve();
    })).catch(() => { releaseShared = null; resolve(); });
  });
}
function notice() {
  if (registration?.waiting) publish({ available: true });
}
export async function startUpdates(render) {
  if (navigator.locks) await shared();
  render();
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  try {
    registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    notice();
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', notice);
    });
    // No controllerchange/activated reload handler: availability never discards a page.
  } catch { publish({ message: 'Não foi possível verificar a atualização. A versão atual foi mantida.' }); }
}
export function deferUpdate() { publish({ deferred: true, message: 'Atualização adiada. Continue nesta versão; seus dados não foram alterados.' }); }
export function showUpdate() { publish({ deferred: false }); }
export async function checkUpdate() {
  try { await registration?.update(); notice(); }
  catch { publish({ message: 'Não foi possível verificar a atualização. Tente novamente com conexão.' }); }
}
function ask(worker) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(Error('timeout')); }, 8000);
    channel.port1.onmessage = event => { clearTimeout(timer); channel.port1.close(); resolve(event.data); };
    worker.postMessage({ type: 'MELIPONI_ACTIVATE_SINGLE_CLIENT' }, [channel.port2]);
  });
}
export async function applyUpdate() {
  if (state.updating || frozen) return;
  if (!navigator.locks) {
    publish({ message: 'Este navegador exige atualização manual: conclua as operações em todas as abas/PWAs, feche todas e reabra a mesma origem. Não limpe dados.' }); return;
  }
  const reasons = updateBlockReasons();
  if (reasons.length) { publish({ message: reasons.join(' ') }); return; }
  if (!registration?.waiting) { publish({ available: false, message: 'Nenhuma atualização aguardando ativação.' }); return; }
  publish({ updating: true, message: 'Verificando outras abas…' });
  releaseShared?.(); releaseShared = null;
  await sharedTask;
  try {
    await navigator.locks.request(lockName, { mode: 'exclusive', ifAvailable: true }, async lock => {
      if (!lock) { publish({ message: 'Outra aba ou PWA está aberta. Conclua as operações nela e feche-a antes de atualizar esta aba.' }); return; }
      const again = updateBlockReasons();
      if (again.length) { publish({ message: again.join(' ') }); return; }
      const app = document.getElementById('meliponi-application');
      frozen = true; if (app) app.inert = true;
      try {
        const worker = registration.waiting;
        if (!worker) throw Error('worker-not-waiting');
        const response = await ask(worker);
        if (!response.ok) { publish({ message: 'Há outra aba, inclusive antiga, nesta origem. Conclua e feche todas as outras abas/PWAs antes de atualizar.' }); return; }
        await new Promise((resolve, reject) => {
          if (worker.state === 'activated') { resolve(); return; }
          const timer = setTimeout(() => reject(Error('activation-timeout')), 10000);
          worker.addEventListener('statechange', () => { if (worker.state === 'activated') { clearTimeout(timer); resolve(); } });
        });
        // This is the sole remaining, quiet page and the user explicitly requested it.
        window.location.reload();
        await new Promise(resolve => setTimeout(resolve, 1000));
      } finally { frozen = false; if (app) app.inert = false; }
    });
  } catch { publish({ message: 'Não foi possível concluir a atualização. Nenhuma limpeza foi feita; confira a versão antes de continuar.' }); }
  finally { await shared(); publish({ updating: false }); }
}
