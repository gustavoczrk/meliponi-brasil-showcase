import { useEffect, useState } from 'react';
import localforage from 'localforage';
import { supabase } from '../lib/supabase';
import { normalizeManejoPayloadForInsert } from '../utils/manejoPayload';

// Configuração do localforage para armazenar manejos pendentes
const manejoCache = localforage.createInstance({
  name: 'manejosPendentes',
});

export function useOfflineManejos() {
  const [isOnline, setIsOnline] = useState(window.navigator.onLine);

  useEffect(() => {
    const updateOnlineStatus = () => setIsOnline(window.navigator.onLine);

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
    };
  }, []);

  const syncManejosPendentes = async () => {
    const keys = await manejoCache.keys();

    for (const key of keys) {
      const payload = await manejoCache.getItem(key);

      if (payload) {
        let normalizedPayload;

        try {
          normalizedPayload = normalizeManejoPayloadForInsert(payload);

          if ('created_at' in payload || payload.ocorrido_em !== normalizedPayload.ocorrido_em) {
            await manejoCache.setItem(key, normalizedPayload);
          }
        } catch (error) {
          console.error(`Erro ao preparar manejo ${key} para sincronização:`, error);
          continue;
        }

        const { error } = await supabase.from('manejos').insert(normalizedPayload);

        if (!error) {
          await manejoCache.removeItem(key); // Remove do cache após sucesso
        } else {
          console.error(`Erro ao sincronizar manejo ${key}:`, error);
        }
      }
    }
  };

  useEffect(() => {
    if (isOnline) {
      syncManejosPendentes();
    }
  }, [isOnline]);

  const saveManejoOffline = async (payload) => {
    try {
      // Valida serialização antes de gravar
      if (!payload || typeof payload !== 'object') {
        throw new Error('Payload inválido para armazenamento local');
      }

      // Garante que o ID existe (polyfill para crypto.randomUUID)
      const tempId = payload.id || `manejo_pendente_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Tenta gravar com timeout de segurança
      const savePromise = manejoCache.setItem(tempId, payload);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout ao salvar offline')), 5000)
      );

      await Promise.race([savePromise, timeoutPromise]);
    } catch (err) {
      console.error('Erro ao salvar manejo offline:', err.message);
      throw new Error(`Falha ao guardar dados localmente: ${err.message}`);
    }
  };

  return { isOnline, saveManejoOffline, syncManejosPendentes };
}
