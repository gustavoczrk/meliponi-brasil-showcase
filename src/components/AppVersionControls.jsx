import { useState, useSyncExternalStore } from 'react';
import Button from './ui/Button';
import { release } from '../pwa/release';
import { checkUpdate, getUpdateState, subscribeUpdates } from '../pwa/updates';

export default function AppVersionControls({ expanded = false }) {
  const state = useSyncExternalStore(subscribeUpdates, getUpdateState);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState('');
  const content = <div className="space-y-3 py-3 text-sm [overflow-wrap:anywhere]">
    <p data-loaded-version title={release.revision}>Versão: {release.label}</p>
    <Button type="button" variant="secondary" loading={checking} onClick={async () => {
      setChecking(true);
      try { await checkUpdate(); setFeedback('Verificação solicitada. Se houver atualização disponível, o aviso aparecerá na plataforma.'); }
      finally { setChecking(false); }
    }}>Verificar atualização</Button>
    {state.available && <p role="status">Atualização disponível. Use o aviso da plataforma quando concluir as operações.</p>}
    {(state.message || feedback) && <p role="status">{state.message || feedback}</p>}
  </div>;
  return expanded ? <section data-pwa-controls aria-label="Versão e atualização">{content}</section>
    : <details data-pwa-controls className="text-white/85"><summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Versão e atualização</summary>{content}</details>;
}
