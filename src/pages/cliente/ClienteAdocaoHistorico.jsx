import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, AlertCircle, ArrowLeft, Calendar, HeartPulse } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import EmptyState from '../../components/EmptyState';
import Card from '../../components/ui/Card';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatDateTime(value) {
  return DATE_TIME_FORMATTER.format(new Date(value));
}

function formatPeriod(adocao) {
  const start = formatDateTime(adocao.inicio);
  return adocao.fim ? `${start} até ${formatDateTime(adocao.fim)}` : `Desde ${start}`;
}

export default function ClienteAdocaoHistorico() {
  const { adocaoId } = useParams();
  const [state, setState] = useState({ status: 'loading', adocao: null, manejos: [] });

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      if (!UUID_PATTERN.test(adocaoId ?? '')) {
        setState({ status: 'unavailable', adocao: null, manejos: [] });
        return;
      }

      try {
        const { data: adocao, error: adocaoError } = await supabase
          .from('adocoes')
          .select('id, inicio, fim, colmeia_id')
          .eq('id', adocaoId)
          .maybeSingle();

        if (adocaoError) throw adocaoError;
        if (!adocao) {
          if (!cancelled) {
            setState({ status: 'unavailable', adocao: null, manejos: [] });
          }
          return;
        }

        const { data: manejos, error: historicoError } = await supabase.rpc(
          'get_historico_adocao',
          { p_adocao_id: adocao.id }
        );

        if (historicoError) throw historicoError;
        if (!cancelled) {
          setState({ status: 'ready', adocao, manejos: manejos ?? [] });
        }
      } catch (error) {
        console.error('Erro ao carregar histórico da adoção:', error);
        if (!cancelled) {
          setState({ status: 'error', adocao: null, manejos: [] });
        }
      }
    }

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [adocaoId]);

  if (state.status === 'loading') {
    return (
      <div
        className="flex min-h-64 items-center justify-center"
        role="status"
        aria-label="Carregando histórico da adoção"
      >
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
      </div>
    );
  }

  if (state.status === 'unavailable') {
    return (
      <StatusCard
        title="Histórico indisponível"
        description="Esta adoção não está disponível para sua organização."
      />
    );
  }

  if (state.status === 'error') {
    return (
      <StatusCard
        title="Não foi possível carregar o histórico"
        description="Tente novamente mais tarde."
        isError
      />
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/cliente"
        className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-text-muted outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        Voltar para adoções
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-surface-soft p-3 text-primary">
            <Calendar className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-medium text-text-muted">Período patrocinado</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-text">
              Histórico da adoção
            </h1>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              {formatPeriod(state.adocao)}
            </p>
          </div>
        </div>
      </Card>

      <Card className="p-6 sm:p-8">
        <div>
          <p className="text-sm font-medium text-text-muted">Manejos</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-text">
            Registros do período
          </h2>
        </div>

        {state.manejos.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Nenhum manejo disponível para esta adoção"
            subtitle="Quando houver registros permitidos dentro deste período, eles aparecerão aqui."
            className="min-h-48 py-8"
          />
        ) : (
          <ul className="mt-5 space-y-3">
            {state.manejos.map((manejo) => (
              <li key={manejo.id}>
                <Card className="border-border/30 bg-surface-soft p-4">
                  <div className="flex items-start gap-3">
                    <HeartPulse className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <time className="text-sm font-semibold text-text" dateTime={manejo.ocorrido_em}>
                        {formatDateTime(manejo.ocorrido_em)}
                      </time>
                      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                        <div>
                          <dt className="text-text-muted">Saúde</dt>
                          <dd className="mt-1 break-words font-medium text-text">{manejo.saude}</dd>
                        </div>
                        <div>
                          <dt className="text-text-muted">Alimento</dt>
                          <dd className="mt-1 break-words font-medium text-text">{manejo.alimento}</dd>
                        </div>
                        <div>
                          <dt className="text-text-muted">Postura</dt>
                          <dd className="mt-1 break-words font-medium text-text">{manejo.postura}</dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

function StatusCard({ title, description, isError = false }) {
  return (
    <section className="mx-auto max-w-xl">
      <Card className="p-8 text-center">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl ${
            isError ? 'bg-red-100 text-red-700' : 'bg-surface-soft text-text-muted'
          }`}
        >
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-xl font-semibold text-text">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-text-muted">{description}</p>
        <Link
          to="/cliente"
          className="mt-6 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para adoções
        </Link>
      </Card>
    </section>
  );
}
