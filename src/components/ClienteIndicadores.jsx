import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import Button from './ui/Button';
import Card from './ui/Card';
import { loadIndicadores } from '../lib/clienteIndicadores';
import { INDICADORES, downloadIndicadoresCsv, formatIndicator, formatReference } from '../utils/clienteIndicadores';

export default function ClienteIndicadores({ cliente }) {
  const [state, setState] = useState({ status: 'loading', record: null });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => {
    let cancelled = false;
    loadIndicadores(cliente.id).then(record => {
      if (!cancelled) setState({ status: 'ready', record });
    }).catch(() => {
      if (!cancelled) setState({ status: 'error', record: null });
    });
    return () => { cancelled = true; };
  }, [cliente.id, attempt]);
  return (
    <section className="client-indicators" aria-labelledby="indicadores-title">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div>
          <h2 id="indicadores-title" className="font-display text-xl font-semibold text-text">Indicadores da organização</h2>
          <p className="mt-2 text-sm text-text-muted">Dados informados pela Meliponi Brasil</p>
          {state.status === 'ready' && <p className="mt-1 text-sm text-text-muted">Data de referência: {formatReference(state.record?.data_referencia)}</p>}
        </div>
        <Button type="button" variant="secondary" disabled={state.status !== 'ready'} onClick={() => downloadIndicadoresCsv(cliente.nome, state.record)}>
          <Download className="h-4 w-4" aria-hidden="true" /> CSV de indicadores
        </Button>
      </div>
      {state.status === 'loading' && <p role="status" className="px-6 pb-6 sm:px-8">Carregando indicadores…</p>}
      {state.status === 'error' && <div role="alert" className="px-6 pb-6 sm:px-8">
        <p>Não foi possível carregar os indicadores.</p>
        <Button type="button" variant="ghost" onClick={retry}>Tentar novamente</Button>
      </div>}
      {state.status === 'ready' && <>
        <dl className="indicator-grid">
          {INDICADORES.map(({ key, label, money }) => <Card key={key} className="indicator-tile min-w-0 p-5 sm:p-6">
            <dt className="text-sm leading-6 text-text-muted">{label}</dt>
            <dd className="mt-2 break-words font-display text-3xl font-semibold tracking-tight text-text">{formatIndicator(state.record?.[key], money)}</dd>
          </Card>)}
        </dl>
        {state.record?.observacao && <div className="ui-inset mt-5 p-5 sm:p-6">
          <h3 className="text-sm font-medium text-text">Observação</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-text-muted">{state.record.observacao}</p>
        </div>}
      </>}
    </section>
  );
}
