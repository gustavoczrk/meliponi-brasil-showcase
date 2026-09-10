import { useEffect, useState } from 'react';
import { AlertCircle, Building2, Calendar, CircleCheck, Link2Off } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import EmptyState from '../../components/EmptyState';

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
      <div className="flex min-h-64 items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <StatusCard
        icon={<AlertCircle className="h-6 w-6" />}
        iconClasses="bg-red-100 text-red-700"
        title="Não foi possível carregar sua organização"
        description="Tente novamente mais tarde. Se o problema continuar, entre em contato com a Meliponi Brasil."
      />
    );
  }

  if (state.status === 'unlinked') {
    return (
      <StatusCard
        icon={<Link2Off className="h-6 w-6" />}
        iconClasses="bg-slate-100 text-slate-700"
        title="Vínculo indisponível"
        description="Sua conta está autenticada, mas ainda não está associada a uma organização cliente."
      />
    );
  }

  const { cliente } = state;
  const isActive = cliente.ativo;

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Organização cliente</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{cliente.nome}</h1>
          </div>
        </div>

        <div
          className={`mt-6 flex items-start gap-3 rounded-xl border p-4 ${
            isActive
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {isActive ? (
            <CircleCheck className="mt-0.5 h-5 w-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
          )}
          <div>
            <p className="font-semibold">{isActive ? 'Organização ativa' : 'Organização inativa'}</p>
            <p className="mt-1 text-sm">
              {isActive
                ? 'Seu acesso básico à organização está disponível.'
                : 'O acesso aos conteúdos da organização está suspenso. Entre em contato com a Meliponi Brasil.'}
            </p>
          </div>
        </div>

        {!isActive && (
          <p className="mt-6 text-sm text-slate-500">
            Esta área confirma somente seu vínculo organizacional. Dados de colmeias, manejos e
            relatórios ainda não estão disponíveis.
          </p>
        )}
      </div>

      {isActive && <AdoptionsSection state={adoptionsState} />}
    </section>
  );
}

function AdoptionsSection({ state }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div>
        <p className="text-sm font-medium text-slate-500">Adoções</p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">Suas adoções</h2>
      </div>

      {state.status === 'loading' && (
        <div className="flex min-h-40 flex-col items-center justify-center gap-3" role="status">
          <span className="h-7 w-7 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Carregando suas adoções...</p>
        </div>
      )}

      {state.status === 'error' && (
        <div
          className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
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
                    ? 'border-emerald-200 bg-emerald-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Calendar
                    className={`mt-0.5 h-5 w-5 flex-shrink-0 ${
                      isCurrent ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  />
                  <div>
                    <p
                      className={`font-semibold ${
                        isCurrent ? 'text-emerald-900' : 'text-slate-900'
                      }`}
                    >
                      {isCurrent ? 'Adoção vigente' : 'Adoção encerrada'}
                    </p>
                    <p className={`mt-1 text-sm ${isCurrent ? 'text-emerald-800' : 'text-slate-600'}`}>
                      {isCurrent
                        ? adocao.fim === null
                          ? `Desde ${formatDate(adocao.inicio)}`
                          : `Vigente até ${formatDate(adocao.fim)}`
                        : `${formatDate(adocao.inicio)} → ${formatDate(adocao.fim)}`}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function StatusCard({ icon, iconClasses, title, description }) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl ${iconClasses}`}>
        {icon}
      </div>
      <h1 className="mt-5 text-xl font-semibold text-slate-900">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
    </section>
  );
}
