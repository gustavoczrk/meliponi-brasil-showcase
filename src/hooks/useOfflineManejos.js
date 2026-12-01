import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import localforage from 'localforage';
import { supabase } from '../lib/supabase';
import { enviarManejo } from '../lib/manejos';
import { useAuth } from './useAuth';
import { protectUpdateRequest, setUpdateBlocker } from '../pwa/protection';
import {
  createQueuedManejo,
  listQueuedManejos,
  normalizeQueuedManejo,
  terminalQueueItem,
  syncManejoQueue,
  isPermanentManejoError,
} from '../utils/offlineManejos';

const manejoCache = localforage.createInstance({
  name: 'manejosPendentes',
});
const confirmedCache = localforage.createInstance({ name: 'manejosConfirmados' });
let syncTail = Promise.resolve();

export function useOfflineManejos() {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(window.navigator.onLine);
  const [terminalManejos, setTerminalManejos] = useState([]);
  const [pendingManejos, setPendingManejos] = useState([]);
  const [confirmedManejos, setConfirmedManejos] = useState([]);
  const localSavesRef = useRef(new Map());
  const activeUser = useRef(user?.id);
  const readSequence = useRef(0);
  const [recordsState, setRecordsState] = useState({ userId: null, status: 'loading' });
  useLayoutEffect(() => {
    activeUser.current = user?.id;
    readSequence.current += 1;
    return () => { activeUser.current = null; readSequence.current += 1; };
  }, [user?.id]);

  useEffect(() => {
    const updateOnlineStatus = () => setIsOnline(window.navigator.onLine);

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, []);

  const refreshTerminalManejos = useCallback(async () => {
    const reader = user?.id;
    if (reader !== activeUser.current) return;
    const sequence = ++readSequence.current;
    const current = () => activeUser.current === reader && readSequence.current === sequence;
    setRecordsState({ userId: reader, status: 'loading' });
    try {
      const queued = reader ? (await listQueuedManejos(manejoCache)).filter(item => item.payload?.produtor_id === reader) : [];
      const confirmed = [];
      if (reader) for (const key of await confirmedCache.keys()) {
        const value = await confirmedCache.getItem(key);
        if (value?.produtor_id === reader) confirmed.push(value);
      }
      if (!current()) return;
      setTerminalManejos(queued.filter(item => item.sync_status === 'terminal'));
      setPendingManejos(queued.filter(item => item.sync_status === 'pending'));
      setConfirmedManejos(confirmed);
      setRecordsState({ userId: reader, status: 'ready' });
    } catch {
      if (current()) setRecordsState({ userId: reader, status: 'error' });
    }
  }, [user?.id]);

  const saveReceipt = useCallback(async (payload, result) => {
    if (result?.manejo_id !== payload.id) throw new Error('Confirmação remota indisponível. A pendência foi mantida.');
    await confirmedCache.setItem(payload.id, { ...result, produtor_id: payload.produtor_id });
  }, []);

  const syncManejosPendentes = useCallback(async () => {
    if (!user?.id) return;
    const updateToken = Symbol('queue-sync');
    setUpdateBlocker(updateToken, 'Há sincronização em andamento. Aguarde sua conclusão antes de atualizar.');
    try {
      const run = () => syncManejoQueue({
        storage: manejoCache,
        insertManejo: async payload => {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user.id !== payload.produtor_id) return { error: { code: 'SESSION_CHANGED' } };
          return protectUpdateRequest(payload.id, () => enviarManejo(supabase, payload), isPermanentManejoError);
        },
        onConfirmed: saveReceipt,
        produtorId: user.id,
      });
      const work = syncTail.catch(() => {}).then(run);
      syncTail = work.catch(() => {});
      await work;
    } catch (error) {
      console.error('Erro ao sincronizar manejos pendentes:', error);
    } finally {
      setUpdateBlocker(updateToken, null);
      await refreshTerminalManejos();
    }
  }, [refreshTerminalManejos, saveReceipt, user?.id]);

  useEffect(() => {
    if (isOnline) {
      syncManejosPendentes();
    }
  }, [isOnline, syncManejosPendentes]);

  useEffect(() => {
    refreshTerminalManejos();
  }, [refreshTerminalManejos]);

  const saveManejoOffline = useCallback(async (payload) => {
    let timeoutId;
    let tempId;
    try {
      if (!payload || typeof payload !== 'object') {
        throw new Error('Payload inválido para armazenamento local');
      }

      tempId =
        payload.id ||
        `manejo_pendente_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

      // A timeout does not cancel setItem. Explicit retries follow that same
      // write, including a late confirmation, rather than enqueueing it twice.
      let savePromise = localSavesRef.current.get(tempId);
      if (!savePromise) {
        savePromise = manejoCache.setItem(tempId, createQueuedManejo(payload));
        localSavesRef.current.set(tempId, savePromise);
      }
      const timeoutPromise = new Promise((_, reject) =>
        timeoutId = setTimeout(() => {
          const error = new Error(
            'Ainda não foi possível confirmar o armazenamento local. Os campos foram mantidos; tente novamente para verificar a mesma gravação.'
          );
          error.code = 'LOCAL_SAVE_PENDING';
          reject(error);
        }, 5000)
      );

      await Promise.race([savePromise, timeoutPromise]);
    } catch (error) {
      if (error.code !== 'LOCAL_SAVE_PENDING') localSavesRef.current.delete(tempId);
      console.error('Erro ao salvar manejo offline:', error.message);
      const localError = new Error(
        error.code === 'LOCAL_SAVE_PENDING'
          ? error.message
          : `Não foi possível salvar localmente: ${error.message}. Os campos foram mantidos; tente novamente.`
      );
      localError.code = error.code;
      throw localError;
    } finally {
      clearTimeout(timeoutId);
    }

    // Reading queue metadata cannot turn a confirmed write into a failed save.
    try {
      await refreshTerminalManejos();
    } catch (error) {
      console.error('Erro ao atualizar pendências locais:', error.message);
    }
  }, [refreshTerminalManejos]);

  const confirmManejoSynced = useCallback(async (payload, result) => {
    await saveReceipt(payload, result);
    await manejoCache.removeItem(payload.id);
    localSavesRef.current.delete(payload.id);
    await refreshTerminalManejos();
  }, [refreshTerminalManejos, saveReceipt]);

  const rejectManejo = useCallback(async (payload, error) => {
    const item = await manejoCache.getItem(payload.id);
    if (item) await manejoCache.setItem(payload.id, terminalQueueItem(normalizeQueuedManejo(item), error));
    await refreshTerminalManejos();
  }, [refreshTerminalManejos]);

  return { isOnline, saveManejoOffline, confirmManejoSynced, rejectManejo, syncManejosPendentes,
    recordsStatus: recordsState.userId === user?.id ? recordsState.status : 'loading',
    refreshRecords: refreshTerminalManejos,
    terminalManejos: terminalManejos.filter(item => item.payload?.produtor_id === user?.id),
    pendingManejos: pendingManejos.filter(item => item.payload?.produtor_id === user?.id),
    confirmedManejos: confirmedManejos.filter(item => item.produtor_id === user?.id),
  };
}
