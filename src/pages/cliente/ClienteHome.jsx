import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Calendar, CircleCheck, Link2Off } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import EmptyState from '../../components/EmptyState';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import ClienteIndicadores from '../../components/ClienteIndicadores';

const INITIAL_STATE = {
  status: 'loading',
  cliente: null,
};

const INITIAL_ADOPTIONS_STATE = {
  status: 'loading',
  items: [],
  loadedAt: null,
};

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function formatDate(value) {
  return DATE_FORMATTER.format(new Date(value));
}

export default function ClienteHome() {
  const [state, setState] = useState(INITIAL_STATE);
  const [adoptionsState, setAdoptionsState] = useState(INITIAL_ADOPTIONS_STATE);

  useEffect(() => {
    let cancelled = false;

    async function loadCliente() {
      let cliente;

      try {
        const { data: membership, error: membershipError } = await supabase
          .from('cliente_usuarios')
          .select('cliente_id')
          .maybeSingle();

        if (membershipError) throw membershipError;
        if (!membership) {
          if (!cancelled) setState({ status: 'unlinked', cliente: null });
          return;
        }

        const { data: clienteData, error: clienteError } = await supabase
          .from('clientes')
          .select('id, nome, ativo')
          .eq('id', membership.cliente_id)
          .maybeSingle();

        if (clienteError) throw clienteError;
        if (!clienteData) throw new Error('A organização vinculada não está disponível.');

        cliente = clienteData;
        if (!cancelled) setState({ status: 'ready', cliente });
      } catch (error) {
        console.error('Erro ao carregar organização do cliente:', error);
        if (!cancelled) setState({ status: 'error', cliente: null });
        return;
      }

      if (!cliente.ativo || cancelled) return;

      setAdoptionsState({ status: 'loading', items: [], loadedAt: null });

      try {
        const { data: adocoes, error: adocoesError } = await supabase
          .from('adocoes')
          .select('id, inicio, fim')
          .order('inicio', { ascending: false });

        if (adocoesError) throw adocoesError;

        if (!cancelled) {
          setAdoptionsState({ status: 'ready', items: adocoes ?? [], loadedAt: Date.now() });
        }
      } catch (error) {
        console.error('Erro ao carregar adoções do cliente:', error);
        if (!cancelled) setAdoptionsState({ status: 'error', items: [], loadedAt: null });
      }
    }

    loadCliente();

    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'loading') {
    return (
      <div
        className="flex min-h-64 items-center justify-center"
        role="status"
        aria-label="Carregando organização"
      >
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <StatusCard
        icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
        iconClasses="bg-red-100 text-red-700"
        title="Não foi possível carregar sua organização"
        description="Tente novamente mais tarde. Se o problema continuar, entre em contato com a Meliponi Brasil."
      />
    );
  }

  if (state.status === 'unlinked') {
    return (
      <StatusCard
        icon={<Link2Off className="h-6 w-6" aria-hidden="true" />}
        iconClasses="bg-surface-soft text-text-muted"
        title="Vínculo indisponível"
        description="Sua conta está autenticada, mas ainda não está associada a uma organização cliente."
      />
    );
  }

  const { cliente } = state;
  const isActive = cliente.ativo;

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-surface-accent p-3 text-primary">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-text-muted">Organização cliente</p>
            <h1 className="mt-1 break-words font-display text-2xl font-semibold tracking-tight text-text">
              {cliente.nome}
            </h1>
          </div>
        </div>

        <div
          className={`mt-6 flex items-start gap-3 rounded-xl border p-4 ${
            isActive
              ? 'border-success/30 bg-success-soft text-success-foreground'
              : 'border-warning/30 bg-warning-soft text-warning-foreground'
          }`}
        >
          {isActive ? (
            <CircleCheck className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
          )}
          <div>
            <Badge variant={isActive ? 'success' : 'warning'}>
              {isActive ? 'Organização ativa' : 'Organização inativa'}
            </Badge>
            <p className="mt-1 text-sm">
              {isActive
                ? 'Seu acesso básico à organização está disponível.'
                : 'O acesso aos conteúdos da organização está suspenso. Entre em contato com a Meliponi Brasil.'}
            </p>
          </div>
        </div>

        {!isActive && (
          <p className="mt-6 text-sm leading-6 text-text-muted">
            Esta área confirma somente seu vínculo organizacional. Dados de colmeias, manejos e
            relatórios ainda não estão disponíveis.
          </p>
        )}
      </Card>

      {isActive && <ClienteIndicadores key={cliente.id} cliente={cliente} />}
      {isActive && <AdoptionsSection state={adoptionsState} />}
    </section>
  );
}

function AdoptionsSection({ state }) {
  return (
    <section>
      <Card className="p-6 sm:p-8">
        <div>
          <p className="text-sm font-medium text-text-muted">Adoções</p>
          <h2 className="mt-1 font-display text-xl font-semibold text-text">Suas adoções</h2>
        </div>

      {state.status === 'loading' && (
        <div className="flex min-h-40 flex-col items-center justify-center gap-3" role="status">
          <span className="h-7 w-7 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
          <p className="text-sm text-text-muted">Carregando suas adoções...</p>
        </div>
      )}

      {state.status === 'error' && (
        <div
          className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Não foi possível carregar suas adoções</p>
            <p className="mt-1 text-sm">Tente novamente mais tarde.</p>
          </div>
        </div>
      )}

      {state.status === 'ready' && state.items.length === 0 && (
        <EmptyState
          icon={Calendar}
          title="Nenhuma adoção disponível"
          subtitle="Não há adoções disponíveis para sua organização no momento."
          className="min-h-40 py-6"
        />
      )}

      {state.status === 'ready' && state.items.length > 0 && (
        <ul className="mt-5 space-y-3">
          {state.items.map((adocao) => {
            const isCurrent =
              adocao.fim === null || new Date(adocao.fim).getTime() > state.loadedAt;

            return (
              <li
                key={adocao.id}
                className={`rounded-xl border p-4 ${
                  isCurrent
                    ? 'border-success/30 bg-success-soft'
                    : 'border-border/30 bg-surface-soft'
                }`}
              >
                <Link
                  to={`/cliente/adocoes/${adocao.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="flex items-start gap-3">
                    <Calendar
                      className={`mt-0.5 h-5 w-5 flex-shrink-0 ${
                        isCurrent ? 'text-success-foreground' : 'text-text-muted'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <Badge variant={isCurrent ? 'success' : 'neutral'}>
                        {isCurrent ? 'Adoção vigente' : 'Adoção encerrada'}
                      </Badge>
                      <p className={`mt-1 break-words text-sm ${isCurrent ? 'text-success-foreground' : 'text-text-muted'}`}>
                        {isCurrent
                          ? adocao.fim === null
                            ? `Desde ${formatDate(adocao.inicio)}`
                            : `Vigente até ${formatDate(adocao.fim)}`
                          : `${formatDate(adocao.inicio)} → ${formatDate(adocao.fim)}`}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 flex-shrink-0 text-text-muted" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      </Card>
    </section>
  );
}

function StatusCard({ icon, iconClasses, title, description }) {
  return (
    <section className="mx-auto max-w-xl">
      <Card className="p-8 text-center">
        <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl ${iconClasses}`}>
          {icon}
        </div>
        <h1 className="mt-5 font-display text-xl font-semibold text-text">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-text-muted">{description}</p>
      </Card>
    </section>
  );
}
