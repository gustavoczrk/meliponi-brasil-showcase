import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { registerEditorExit } from '../lib/editorExit';
import { useUpdateBlocker } from '../pwa/useUpdateBlocker';

export function useEditorExit(dirty, busy, uncertain, options = {}) {
  const busyMessage = options.busyMessage || 'Há gravação em andamento ou confirmação incerta. Permaneça no editor e confirme a mesma tentativa antes de sair.';
  const discardMessage = options.discardMessage || 'Descartar as alterações não salvas e sair do editor?';
  const updateMessage = options.updateMessage || 'Confirme a gravação dos indicadores antes de atualizar.';
  const [exiting, setExiting] = useState(false);
  const blocked = dirty || busy || uncertain || exiting;
  const leaving = useRef(false);
  const confirmExit = useCallback(() => {
    if (busy || uncertain || exiting) {
      window.alert(busyMessage);
      return false;
    }
    return !dirty || window.confirm(discardMessage);
  }, [dirty, busy, uncertain, exiting, busyMessage, discardMessage]);
  useLayoutEffect(() => registerEditorExit({ confirm: confirmExit,
    allow: () => { leaving.current = true; }, reset: () => { leaving.current = false; },
    lock: () => setExiting(true), unlock: () => setExiting(false),
  }), [confirmExit]);
  const shouldBlock = useCallback(() => blocked && !leaving.current, [blocked]);
  const blocker = useBlocker(shouldBlock);
  const handled = useRef(null);
  useEffect(() => {
    if (blocker.state === 'blocked' && handled.current !== blocker) {
      handled.current = blocker;
      if (confirmExit()) blocker.proceed(); else blocker.reset();
    }
  }, [blocker, confirmExit]);
  useEffect(() => {
    if (!blocked) return;
    const guard = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [blocked]);
  useUpdateBlocker(busy || uncertain ? updateMessage : null);
  return exiting;
}
