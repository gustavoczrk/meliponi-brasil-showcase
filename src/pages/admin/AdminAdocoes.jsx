import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRightLeft, CalendarDays, Handshake, RefreshCw } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import { supabase } from '../../lib/supabase';
import {
  ADOPTION_STATUS,
  classifyAdoption,
  filterAdoptions,
  findCurrentAdoption,
  getAdoptionErrorMessage,
} from '../../utils/adminAdoptions';
import { notifySuccess } from '../../utils/toastHandler';

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
});

const STATUS_META = {
  [ADOPTION_STATUS.current]: { label: 'Vigente', variant: 'success' },
  [ADOPTION_STATUS.ended]: { label: 'Encerrada', variant: 'neutral' },
  [ADOPTION_STATUS.future]: { label: 'Futura', variant: 'warning' },
};

const HIVE_STATUS_LABELS = {
  ativa: 'Ativa',
  inativa: 'Inativa',
  manutencao: 'Em manutenção',
};

function formatInstant(value) {
  return DATE_FORMATTER.format(new Date(value));
}

export default function AdminAdocoes() {
  const [adoptions, setAdoptions] = useState([]);
  const [clients, setClients] = useState([]);
  const [hives, setHives] = useState([]);
  const [loadedAt, setLoadedAt] = useState(Date.now());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [clientFilter, setClientFilter] = useState('');
  const [hiveFilter, setHiveFilter] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedHiveId, setSelectedHiveId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [adoptionToClose, setAdoptionToClose] = useState(null);
  const [isClosing, setIsClosing] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);

    try {
      const [adoptionsResult, clientsResult, hivesResult, companiesResult] = await Promise.all([
        supabase
          .from('adocoes')
          .select('id, colmeia_id, cliente_id, inicio, fim, created_at')
          .order('inicio', { ascending: false }),
        supabase.from('clientes').select('id, nome, ativo').order('nome'),
        supabase
          .from('colmeias')
          .select('id, identificador, status, empresa_dona_id')
          .order('identificador'),
        supabase.from('profiles').select('id, nome').eq('role', 'empresa').order('nome'),
      ]);

      for (const result of [adoptionsResult, clientsResult, hivesResult, companiesResult]) {
        if (result.error) throw result.error;
      }

      const companyNames = new Map(
        (companiesResult.data ?? []).map((company) => [company.id, company.nome]),
      );

      setAdoptions(adoptionsResult.data ?? []);
      setClients(clientsResult.data ?? []);
      setHives(
        (hivesResult.data ?? []).map((hive) => ({
          ...hive,
          empresa_nome: companyNames.get(hive.empresa_dona_id) ?? null,
        })),
      );
      setLoadedAt(Date.now());
    } catch (error) {
      console.error('Erro ao carregar adoções:', error);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const clientsById = useMemo(
    () => new Map(clients.map((client) => [client.id, client])),
    [clients],
  );
  const hivesById = useMemo(() => new Map(hives.map((hive) => [hive.id, hive])), [hives]);

  const filteredAdoptions = useMemo(
    () => filterAdoptions(adoptions, { clienteId: clientFilter, colmeiaId: hiveFilter }),
    [adoptions, clientFilter, hiveFilter],
  );

  const selectedClient = clientsById.get(selectedClientId) ?? null;
  const selectedCurrentAdoption = useMemo(
    () => findCurrentAdoption(adoptions, selectedHiveId, loadedAt),
    [adoptions, loadedAt, selectedHiveId],
  );
  const selectedFutureAdoption = useMemo(
    () =>
      adoptions.find(
        (adoption) =>
          adoption.colmeia_id === selectedHiveId &&
          classifyAdoption(adoption, loadedAt) === ADOPTION_STATUS.future,
      ) ?? null,
    [adoptions, loadedAt, selectedHiveId],
  );
  const sameCurrentClient = selectedCurrentAdoption?.cliente_id === selectedClientId;

  const actionDescription = useMemo(() => {
    if (!selectedHiveId) return 'Selecione uma colmeia para identificar a operação.';
    if (selectedFutureAdoption) {
      return 'Esta colmeia possui período futuro. Ele é somente leitura e impede uma nova adoção aberta agora.';
    }
    if (!selectedCurrentAdoption) return 'A primeira adoção desta colmeia será iniciada agora.';

    const currentClient = clientsById.get(selectedCurrentAdoption.cliente_id);
    if (!selectedClientId) {
      return `Adoção vigente: ${currentClient?.nome ?? 'cliente não identificado'}.`;
    }
    if (sameCurrentClient) return 'A adoção vigente já pertence ao cliente selecionado.';
    return `A adoção será transferida de ${currentClient?.nome ?? 'outro cliente'} para o destino selecionado.`;
  }, [
    clientsById,
    sameCurrentClient,
    selectedClientId,
    selectedCurrentAdoption,
    selectedFutureAdoption,
    selectedHiveId,
  ]);

  async function readCurrentAdoption(colmeiaId) {
    const { data, error } = await supabase
      .from('adocoes')
      .select('id, colmeia_id, cliente_id, inicio, fim')
      .eq('colmeia_id', colmeiaId);

    if (error) throw error;
    return findCurrentAdoption(data ?? [], colmeiaId, Date.now());
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    if (isLoading || loadError) {
      setActionMessage('Atualize os dados antes de iniciar ou transferir uma adoção.');
      return;
    }
    if (!selectedHiveId || !selectedClient) {
      setActionMessage('Selecione uma colmeia e um cliente.');
      return;
    }
    if (!selectedClient.ativo) {
      setActionMessage('O cliente selecionado está inativo e não pode receber uma adoção.');
      return;
    }
    if (selectedFutureAdoption) {
      setActionMessage('A colmeia possui período futuro somente leitura. Nenhuma alteração foi feita.');
      return;
    }
    if (sameCurrentClient) {
      setActionMessage('A adoção vigente já pertence ao cliente selecionado.');
      return;
    }

    setIsSubmitting(true);
    setActionMessage('');

    try {
      const freshCurrent = await readCurrentAdoption(selectedHiveId);
      if (freshCurrent?.id !== selectedCurrentAdoption?.id) {
        setActionMessage('O estado da colmeia mudou durante a operação. Revise os dados atualizados.');
        await loadData();
        return;
      }

      if (freshCurrent?.cliente_id === selectedClientId) {
        setActionMessage('A adoção vigente já pertence ao cliente selecionado.');
        await loadData();
        return;
      }

      if (freshCurrent) {
        const { error } = await supabase.rpc('transferir_adocao_confirmada', {
          p_adocao_id: selectedCurrentAdoption.id,
          p_novo_cliente_id: selectedClientId,
        });
        if (error) throw error;
        notifySuccess('Transferência concluída.');
      } else {
        const { error } = await supabase.rpc('iniciar_adocao', {
          p_colmeia_id: selectedHiveId,
          p_cliente_id: selectedClientId,
        });
        if (error) throw error;
        notifySuccess('Primeira adoção criada.');
      }

      await loadData();
    } catch (error) {
      console.error('Erro ao iniciar ou transferir adoção:', error);
      setActionMessage(getAdoptionErrorMessage(error));
      await loadData();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCloseAdoption() {
    if (!adoptionToClose || isClosing) return;

    setIsClosing(true);
    setActionMessage('');

    try {
      const { error } = await supabase.rpc('encerrar_adocao', {
        p_adocao_id: adoptionToClose.id,
      });
      if (error) throw error;

      setAdoptionToClose(null);
      notifySuccess('Adoção encerrada.');
      await loadData();
    } catch (error) {
      console.error('Erro ao encerrar adoção:', error);
      setAdoptionToClose(null);
      setActionMessage(getAdoptionErrorMessage(error, 'Não foi possível encerrar a adoção.'));
      await loadData();
    } finally {
      setIsClosing(false);
    }
  }

  const confirmScopeRef = useRef(null);
  const refreshButtonRef = useRef(null);
  const returnFocusRef = useRef(null);
  const closeTriggerRef = useRef(null);
  const isConfirmOpen = Boolean(adoptionToClose);

  useEffect(() => {
    if (!isConfirmOpen) return undefined;
    const trigger = closeTriggerRef.current || document.activeElement;
    const dialog = confirmScopeRef.current?.querySelector('[role="dialog"]');
    if (!dialog) return undefined;
    dialog.tabIndex = -1;
    const controls = () => [...dialog.querySelectorAll('button:not([disabled])')].filter((button) => button.tabIndex >= 0);
    controls()[0]?.focus();
    const containFocus = (event) => {
      if (event.key !== 'Tab') return;
      const buttons = controls();
      const first = buttons[0];
      const last = buttons.at(-1);
      if (!first) {
        event.preventDefault();
        dialog.focus();
      } else if (event.shiftKey && (document.activeElement === first || !buttons.includes(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !buttons.includes(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', containFocus);
    return () => {
      document.removeEventListener('keydown', containFocus);
      returnFocusRef.current = trigger;
    };
  }, [isConfirmOpen]);

  useEffect(() => {
    if (isConfirmOpen && isClosing) {
      confirmScopeRef.current?.querySelector('[role="dialog"]')?.focus();
    } else if (!isConfirmOpen && !isClosing && returnFocusRef.current) {
      const trigger = returnFocusRef.current;
      const target = trigger.isConnected && !trigger.disabled ? trigger : refreshButtonRef.current;
      target?.focus();
      returnFocusRef.current = null;
    }
  }, [isClosing, isConfirmOpen]);

  return (
    <div className="adoptions-page operation-page mx-auto min-w-0">
      <div inert={isConfirmOpen ? true : undefined}>
        <PageHeader
          eyebrow="Relações comerciais"
          title="Adoções"
          description="Consulte o histórico e administre vínculos vigentes sem alterar períodos passados ou futuros."
        >
        <Button
          type="button"
          variant="secondary"
          onClick={loadData}
          disabled={isSubmitting || isClosing}
          ref={refreshButtonRef}
          className="adoption-header-refresh w-full sm:w-auto"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar dados
        </Button>
        </PageHeader>

        <Card className="adoption-operation adoption-surface">
          <div className="adoption-operation-heading">
            <ArrowRightLeft className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-text">Iniciar ou transferir adoção</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                A operação começa agora pelo relógio do banco. Períodos futuros não são alterados.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="adoption-form" aria-describedby="adoption-operation-description">
          <Field
            as="select"
            id="adoption-hive"
            label="Colmeia"
            value={selectedHiveId}
            onChange={(event) => {
              setSelectedHiveId(event.target.value);
              setActionMessage('');
            }}
            disabled={isLoading || loadError || isSubmitting || isClosing}
            required
          >
            <option value="">Selecione uma colmeia</option>
            {hives.map((hive) => (
              <option key={hive.id} value={hive.id}>
                {hive.identificador} — {HIVE_STATUS_LABELS[hive.status] ?? hive.status}
                {hive.empresa_nome ? ` — ${hive.empresa_nome}` : ''}
              </option>
            ))}
          </Field>

          <Field
            as="select"
            id="adoption-client"
            label="Cliente destino"
            value={selectedClientId}
            onChange={(event) => {
              setSelectedClientId(event.target.value);
              setActionMessage('');
            }}
            disabled={isLoading || loadError || isSubmitting || isClosing}
            required
            helpText="Clientes inativos permanecem visíveis, mas não podem receber adoções."
          >
            <option value="">Selecione um cliente</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id} disabled={!client.ativo}>
                {client.nome}{client.ativo ? '' : ' — Inativo'}
              </option>
            ))}
          </Field>


            <div className="adoption-form-footer">
              <div id="adoption-operation-description" className="adoption-operation-description" aria-live="polite">
                {actionDescription}
              </div>
          <Button
            type="submit"
            loading={isSubmitting}
            disabled={
              isClosing ||
              isLoading ||
              loadError ||
              !selectedHiveId ||
              !selectedClientId ||
              !selectedClient?.ativo ||
              Boolean(selectedFutureAdoption) ||
              sameCurrentClient
            }
            className="adoption-submit w-full sm:w-auto"
          >
            {selectedCurrentAdoption ? 'Transferir agora' : 'Iniciar agora'}
          </Button>
            </div>
          </form>
          {actionMessage && (
            <div className="adoption-feedback" role="alert">
              {actionMessage}
            </div>
          )}
        </Card>

      <section
        className="adoption-history adoption-surface"
        aria-labelledby="adoption-history-title"
        onClickCapture={(event) => {
          const trigger = event.target.closest('.adoption-row-action button');
          if (trigger) closeTriggerRef.current = trigger;
        }}
      >
        <div className="adoption-history-header">
          <div>
            <h2 id="adoption-history-title" className="font-display text-xl font-semibold text-text">
              Histórico de adoções
            </h2>
            <p className="mt-1 text-sm text-text-muted">Ordenado pelo início mais recente.</p>
          </div>
          <div className="adoption-filters">
            <Field
              as="select"
              id="adoption-client-filter"
              label="Filtrar por cliente"
              value={clientFilter}
              onChange={(event) => setClientFilter(event.target.value)}
            >
              <option value="">Todos os clientes</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.nome}{client.ativo ? '' : ' — Inativo'}
                </option>
              ))}
            </Field>
            <Field
              as="select"
              id="adoption-hive-filter"
              label="Filtrar por colmeia"
              value={hiveFilter}
              onChange={(event) => setHiveFilter(event.target.value)}
            >
              <option value="">Todas as colmeias</option>
              {hives.map((hive) => (
                <option key={hive.id} value={hive.id}>
                  {hive.identificador}
                </option>
              ))}
            </Field>
          </div>
        </div>

        {isLoading ? (
          <div className="adoption-loading" role="status" aria-label="Carregando adoções" aria-busy="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="adoption-skeleton motion-safe:animate-pulse" />
            ))}
          </div>
        ) : loadError ? (
          <div className="adoption-history-state text-center" role="alert">
            <p className="font-semibold text-text">Não foi possível carregar as adoções.</p>
            <Button type="button" variant="ghost" onClick={loadData} className="mt-3">
              Tentar novamente
            </Button>
          </div>
        ) : filteredAdoptions.length === 0 ? (
          <div className="adoption-history-state">
            <EmptyState
              icon={Handshake}
              title="Nenhuma adoção encontrada"
              subtitle="Não há períodos que correspondam aos filtros selecionados."
            />
          </div>
        ) : (
          <div className="adoption-rows">
            {filteredAdoptions.map((adoption) => {
              const client = clientsById.get(adoption.cliente_id);
              const hive = hivesById.get(adoption.colmeia_id);
              const status = classifyAdoption(adoption, loadedAt);
              const statusMeta = STATUS_META[status];

              return (
                <article key={adoption.id} className="adoption-row">
                  <div className="adoption-row-body">
                    <div className="adoption-row-header">
                      <div className="adoption-identity min-w-0">
                        <p className="break-words font-semibold text-text">
                          {hive?.identificador ?? 'Colmeia não identificada'}
                        </p>
                        <p className="mt-1 break-words text-sm text-text-muted">
                          {client?.nome ?? 'Cliente não identificado'}
                        </p>
                      </div>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </div>

                    <dl className="adoption-period-details">
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">Início</dt>
                        <dd className="mt-1 text-sm text-text">{formatInstant(adoption.inicio)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">Fim</dt>
                        <dd className="mt-1 text-sm text-text">
                          {adoption.fim ? formatInstant(adoption.fim) : 'Em aberto'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">Cliente</dt>
                        <dd className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text">
                          {client?.nome ?? 'Não identificado'}
                          {client && !client.ativo && <Badge variant="neutral">Inativo</Badge>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium uppercase tracking-wide text-text-muted">Colmeia</dt>
                        <dd className="mt-1 text-sm text-text">
                          {HIVE_STATUS_LABELS[hive?.status] ?? hive?.status ?? 'Status desconhecido'}
                          {hive?.empresa_nome ? ` — ${hive.empresa_nome}` : ''}
                        </dd>
                      </div>
                    </dl>

                    {status === ADOPTION_STATUS.current && (
                      <div className="adoption-row-action">
                        <Button
                          type="button"
                          variant="destructive"
                          onClick={() => setAdoptionToClose(adoption)}
                          disabled={isSubmitting || isClosing}
                          className="w-full sm:w-auto"
                        >
                          <CalendarDays className="h-4 w-4" aria-hidden="true" />
                          Encerrar adoção
                        </Button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      </div>
      <div ref={confirmScopeRef} className="adoption-confirm">
      <ConfirmModal
        isOpen={Boolean(adoptionToClose)}
        onClose={() => {
          if (!isClosing) setAdoptionToClose(null);
        }}
        onConfirm={handleCloseAdoption}
        title="Encerrar adoção"
        message={
          adoptionToClose
            ? `Encerrar agora a adoção da colmeia ${
                hivesById.get(adoptionToClose.colmeia_id)?.identificador ?? 'selecionada'
              } por ${clientsById.get(adoptionToClose.cliente_id)?.nome ?? 'este cliente'}? O histórico será preservado.`
            : ''
        }
        isLoading={isClosing}
        confirmText="Encerrar adoção"
      />
      </div>
    </div>
  );
}
