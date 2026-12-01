import { useEffect, useRef, useSyncExternalStore } from 'react';
import Button from './ui/Button';
import { applyUpdate, deferUpdate, getUpdateState, showUpdate, subscribeUpdates } from '../pwa/updates';

export default function UpdateNotice() {
  const state = useSyncExternalStore(subscribeUpdates, getUpdateState);
  const applyButton = useRef(null), showButton = useRef(null), previousDeferred = useRef(state.deferred);
  useEffect(() => {
    if (previousDeferred.current !== state.deferred) {
      previousDeferred.current = state.deferred;
      (state.deferred ? showButton : applyButton).current?.focus();
    }
  }, [state.deferred]);
  if (!state.available && !state.updating) return null;
  return <aside aria-label="Atualização da plataforma" data-pwa-controls className="sticky top-0 z-[60] border-b border-border bg-surface px-4 py-3 text-sm text-text [overflow-wrap:anywhere]">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2">
      {state.available && state.deferred && <p role="status">Atualização disponível, adiada por você.</p>}
      {state.available && state.deferred && <Button ref={showButton} type="button" variant="ghost" onClick={showUpdate}>Ver atualização disponível</Button>}
      {state.available && !state.deferred && <>
        <p role="status">Atualização disponível. Nenhuma aba será recarregada automaticamente.</p>
        <Button ref={applyButton} type="button" disabled={state.updating} onClick={applyUpdate}>Atualizar após concluir</Button>
        <Button type="button" variant="secondary" disabled={state.updating} onClick={deferUpdate}>Adiar</Button>
      </>}
      {state.message && <p role="status" className="w-full">{state.message}</p>}
    </div>
  </aside>;
}
