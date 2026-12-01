import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  CalendarX2,
  ChevronDown,
  MapPin,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import { supabase } from '../../lib/supabase';
import {
  ALLOCATION_STATUS,
  allocationHistoryForHive,
  classifyAllocation,
  filterHiveLocations,
  findCurrentAllocation,
  findFutureAllocation,
  getAllocationErrorMessage,
  getAvailableProperties,
  getMissingAllocationEntity,
  recoverAmbiguousMutation,
} from '../../utils/adminAllocations';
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
  [ALLOCATION_STATUS.current]: { label: 'Vigente', variant: 'success' },
  [ALLOCATION_STATUS.ended]: { label: 'Encerrada', variant: 'neutral' },
  [ALLOCATION_STATUS.future]: { label: 'Futura', variant: 'warning' },
};

const HIVE_STATUS_LABELS = {
  ativa: 'Ativa',
  inativa: 'Inativa',
  manutencao: 'Em manutenção',
};

function formatInstant(value) {
  return DATE_FORMATTER.format(new Date(value));
}

export default function AdminPropriedades() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedHiveId = searchParams.get('colmeia') ?? '';
  const loadRequestRef = useRef(0);
  const [properties, setProperties] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [hives, setHives] = useState([]);
  const [loadedAt, setLoadedAt] = useState(Date.now());
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [propertyName, setPropertyName] = useState('');
  const [isPropertyFormOpen, setIsPropertyFormOpen] = useState(false);
  const propertyNameInputRef = useRef(null);
  const [destinationPropertyId, setDestinationPropertyId] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [allocationFilter, setAllocationFilter] = useState('');
  const operationsBlocked = isMutating || isLoading || loadError;

  useEffect(() => {
    if (isPropertyFormOpen) propertyNameInputRef.current?.focus();
  }, [isPropertyFormOpen]);

  const loadData = useCallback(async () => {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    setIsLoading(true);
    setLoadError(false);

    try {
      const [propertiesResult, allocationsResult, hivesResult, companiesResult] =
        await Promise.all([
          supabase
            .from('propriedades')
            .select('id, nome, ativo, created_at')
            .order('nome'),
          supabase
            .from('alocacoes')
            .select('id, colmeia_id, propriedade_id, inicio, fim, created_at')
            .order('inicio', { ascending: false }),
          supabase
            .from('colmeias')
            .select('id, identificador, status, empresa_dona_id')
            .order('identificador'),
          supabase.from('profiles').select('id, nome').eq('role', 'empresa').order('nome'),
        ]);

      for (const result of [
        propertiesResult,
        allocationsResult,
        hivesResult,
        companiesResult,
      ]) {
        if (result.error) throw result.error;
      }

      if (requestId !== loadRequestRef.current) return false;

      const companyNames = new Map(
        (companiesResult.data ?? []).map((company) => [company.id, company.nome]),
      );

      setProperties(propertiesResult.data ?? []);
      setAllocations(allocationsResult.data ?? []);
      setHives(
        (hivesResult.data ?? []).map((hive) => ({
          ...hive,
          empresa_nome: companyNames.get(hive.empresa_dona_id) ?? null,
        })),
      );
      setLoadedAt(Date.now());
      return true;
    } catch (error) {
      if (requestId !== loadRequestRef.current) return false;
      console.error('Erro ao carregar propriedades e alocações:', error);
      setLoadError(true);
      return false;
    } finally {
      if (requestId === loadRequestRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      loadRequestRef.current += 1;
    };
  }, [loadData]);

  useEffect(() => {
    if (isLoading || loadError || !selectedHiveId) return;
    if (hives.some((hive) => hive.id === selectedHiveId)) return;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('colmeia');
    setSearchParams(nextParams, { replace: true });
  }, [hives, isLoading, loadError, searchParams, selectedHiveId, setSearchParams]);

  const propertiesById = useMemo(
    () => new Map(properties.map((property) => [property.id, property])),
    [properties],
  );
  const hiveLocations = useMemo(
    () =>
      hives.map((hive) => {
        const currentAllocation = findCurrentAllocation(allocations, hive.id, loadedAt);
        const futureAllocation = findFutureAllocation(allocations, hive.id, loadedAt);
        const currentProperty = currentAllocation
          ? propertiesById.get(currentAllocation.propriedade_id) ?? null
          : null;

        return {
          ...hive,
          currentAllocation,
          futureAllocation,
          currentProperty,
          propriedade_nome: currentProperty?.nome ?? null,
        };
      }),
    [allocations, hives, loadedAt, propertiesById],
  );

  const filteredHiveLocations = useMemo(
    () =>
      filterHiveLocations(hiveLocations, {
        query,
        status: statusFilter,
        allocation: allocationFilter,
      }),
    [allocationFilter, hiveLocations, query, statusFilter],
  );

  const selectedHiveLocation =
    hiveLocations.find((hive) => hive.id === selectedHiveId) ?? null;
  const selectedCurrentAllocation = selectedHiveLocation?.currentAllocation ?? null;
  const selectedCurrentProperty = selectedHiveLocation?.currentProperty ?? null;
  const selectedFutureAllocation = selectedHiveLocation?.futureAllocation ?? null;
  const selectedHistory = useMemo(
    () => allocationHistoryForHive(allocations, selectedHiveId),
    [allocations, selectedHiveId],
  );
  const availableProperties = useMemo(
    () => getAvailableProperties(properties, selectedCurrentProperty?.id),
    [properties, selectedCurrentProperty?.id],
  );
  const selectedDestination =
    availableProperties.find((property) => property.id === destinationPropertyId) ?? null;

  function updateSelectedHive(nextHiveId) {
    const nextParams = new URLSearchParams(searchParams);
    if (nextHiveId) nextParams.set('colmeia', nextHiveId);
    else nextParams.delete('colmeia');
    setSearchParams(nextParams, { replace: true });
    setDestinationPropertyId('');
    setActionMessage('');
    setConfirmation(null);
  }

  async function reloadAfterMutationError(
    error,
    context,
    { clearPropertyDraft = false } = {},
  ) {
    console.error(context, error);
    const missingEntity = getMissingAllocationEntity(error);
    const errorMessage = getAllocationErrorMessage(error);

    await recoverAmbiguousMutation({
      invalidateSnapshot: () => {
        loadRequestRef.current += 1;
        setConfirmation(null);
        setProperties([]);
        setAllocations([]);
        setHives([]);
        setDestinationPropertyId('');
        if (clearPropertyDraft) setPropertyName('');

        if (error?.code === 'PT404' && missingEntity !== 'property') {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('colmeia');
          setSearchParams(nextParams, { replace: true });
        }

        setActionMessage(errorMessage);
        setLoadError(false);
        setIsLoading(true);
      },
      reloadSnapshot: loadData,
    });
  }

  async function handleCreateProperty(event) {
    event.preventDefault();
    if (operationsBlocked) return;

    const name = propertyName.trim();
    if (!name) {
      setActionMessage('Informe o nome da propriedade.');
      return;
    }

    setIsMutating(true);
    setActionMessage('');

    try {
      const { error } = await supabase.from('propriedades').insert({ nome: name, ativo: true });
      if (error) throw error;

      setPropertyName('');
      notifySuccess('Propriedade cadastrada.');
      await loadData();
    } catch (error) {
      await reloadAfterMutationError(error, 'Erro ao cadastrar propriedade:', {
        clearPropertyDraft: true,
      });
    } finally {
      setIsMutating(false);
    }
  }

  async function setPropertyActive(property, ativo) {
    if (!property || operationsBlocked) return;

    setIsMutating(true);
    setActionMessage('');

    try {
      const { data, error } = await supabase
        .from('propriedades')
        .update({ ativo })
        .eq('id', property.id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        throw Object.assign(new Error('Propriedade inexistente.'), { code: 'PT404' });
      }

      setConfirmation(null);
      notifySuccess(ativo ? 'Propriedade ativada.' : 'Propriedade desativada.');
      await loadData();
    } catch (error) {
      await reloadAfterMutationError(error, 'Erro ao alterar estado da propriedade:');
    } finally {
      setIsMutating(false);
    }
  }

  async function executeAllocationOperation(operation) {
    if (!operation || operationsBlocked) return;

    setIsMutating(true);
    setActionMessage('');

    try {
      let result;
      if (operation.type === 'start') {
        result = await supabase.rpc('iniciar_alocacao', {
          p_colmeia_id: operation.hiveId,
          p_propriedade_id: operation.destinationId,
        });
      } else if (operation.type === 'transfer') {
        result = await supabase.rpc('transferir_alocacao_confirmada', {
          p_alocacao_id: operation.allocationId,
          p_nova_propriedade_id: operation.destinationId,
        });
      } else {
        result = await supabase.rpc('encerrar_alocacao_confirmada', {
          p_alocacao_id: operation.allocationId,
        });
      }

      if (result.error) throw result.error;

      setConfirmation(null);
      setDestinationPropertyId('');
      notifySuccess(
        operation.type === 'start'
          ? 'Alocação iniciada.'
          : operation.type === 'transfer'
            ? 'Alocação transferida.'
            : 'Alocação encerrada.',
      );
      await loadData();
    } catch (error) {
      await reloadAfterMutationError(error, 'Erro ao administrar alocação:');
    } finally {
      setIsMutating(false);
    }
  }

  function handleAllocationSubmit(event) {
    event.preventDefault();
    if (operationsBlocked) return;

    if (isLoading || loadError) {
      setActionMessage('Atualize os dados antes de administrar uma alocação.');
      return;
    }
    if (!selectedHiveLocation || !selectedDestination) {
      setActionMessage('Selecione uma colmeia e uma propriedade de destino.');
      return;
    }
    if (!selectedCurrentAllocation && selectedFutureAllocation) {
      setActionMessage(
        'Esta colmeia possui um intervalo futuro. Não é possível iniciar uma alocação agora.',
      );
      return;
    }

    const operation = {
      type: selectedCurrentAllocation ? 'transfer' : 'start',
      hiveId: selectedHiveLocation.id,
      hiveName: selectedHiveLocation.identificador,
      destinationId: selectedDestination.id,
      destinationName: selectedDestination.nome,
      allocationId: selectedCurrentAllocation?.id,
      currentPropertyName: selectedCurrentProperty?.nome,
    };

    if (operation.type === 'transfer') {
      setConfirmation(operation);
      return;
    }

    void executeAllocationOperation(operation);
  }

  function requestCloseAllocation() {
    if (!selectedCurrentAllocation || !selectedHiveLocation || operationsBlocked) return;
    setConfirmation({
      type: 'close',
      allocationId: selectedCurrentAllocation.id,
      hiveName: selectedHiveLocation.identificador,
      currentPropertyName: selectedCurrentProperty?.nome,
    });
  }

  function confirmAction() {
    if (!confirmation || operationsBlocked) return;
    if (confirmation.type === 'deactivate') {
      void setPropertyActive(confirmation.property, false);
      return;
    }
    void executeAllocationOperation(confirmation);
  }

  const confirmationContent = useMemo(() => {
    if (!confirmation) return { title: '', message: '', confirmText: 'Confirmar' };
    if (confirmation.type === 'deactivate') {
      return {
        title: 'Desativar propriedade',
        message: `Desativar ${confirmation.property.nome}? Ela deixará de receber novas alocações. As colmeias atualmente alocadas não serão encerradas nem transferidas automaticamente.`,
        confirmText: 'Desativar propriedade',
      };
    }
    if (confirmation.type === 'transfer') {
      return {
        title: 'Transferir alocação',
        message: `Transferir agora a colmeia ${confirmation.hiveName} de ${confirmation.currentPropertyName ?? 'sua propriedade atual'} para ${confirmation.destinationName}? O período anterior será preservado no histórico.`,
        confirmText: 'Confirmar transferência',
      };
    }
    return {
      title: 'Encerrar alocação',
      message: `Encerrar agora a alocação da colmeia ${confirmation.hiveName} em ${confirmation.currentPropertyName ?? 'sua propriedade atual'}? O período será preservado no histórico.`,
      confirmText: 'Encerrar alocação',
    };
  }, [confirmation]);

  const activePropertyCount = properties.filter((property) => property.ativo).length;
  const currentAllocationCount = hiveLocations.filter((hive) => hive.currentAllocation).length;
  const endedAllocationCount = allocations.filter(
    (allocation) => classifyAllocation(allocation, loadedAt) === ALLOCATION_STATUS.ended,
  ).length;
  const hasConfirmedSnapshot = !isLoading && !loadError;

  return (
    <div className="f5c-page operation-page operation-page--wide mx-auto min-w-0">
      <PageHeader
        eyebrow="Meliponi Brasil / Operação física"
        title="Propriedades e alocações"
        description="Administre o catálogo, a localização atual das colmeias e todo o histórico físico."
      >
          <dl className="f5c-masthead-metrics">
            <div>
              <dt>Propriedades</dt>
              <dd>{hasConfirmedSnapshot ? properties.length : '—'}</dd>
            </div>
            <div>
              <dt>Colmeias</dt>
              <dd>{hasConfirmedSnapshot ? hives.length : '—'}</dd>
            </div>
          </dl>
          <p className="f5c-snapshot-time">
            {isLoading ? 'Atualizando dados…' : loadError ? 'Dados indisponíveis' : `Atualizado em ${formatInstant(loadedAt)}`}
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={loadData}
            loading={isLoading}
            disabled={isMutating}
            className="f5c-refresh w-full sm:w-auto"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Atualizar dados
          </Button>
      </PageHeader>

      {actionMessage && (
        <div
          className="mt-5 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-text"
          role="alert"
        >
          {actionMessage}
        </div>
      )}

      {isLoading && properties.length === 0 && hives.length === 0 ? (
        <div className="mt-6 grid gap-5 lg:grid-cols-2" role="status" aria-label="Carregando propriedades e alocações">
          <Card className="h-72 animate-pulse" />
          <Card className="h-72 animate-pulse" />
        </div>
      ) : loadError ? (
        <Card className="mt-6 p-6 text-center">
          <p className="font-semibold text-text">Não foi possível carregar propriedades e alocações.</p>
          <p className="mt-2 text-sm text-text-muted">Nenhuma operação está disponível até que os dados sejam atualizados.</p>
          <Button type="button" variant="ghost" onClick={loadData} className="mt-3">
            Tentar novamente
          </Button>
        </Card>
      ) : (
        <>
          {hasConfirmedSnapshot && (
            <div className="f5c-status-strip" role="region" aria-label="Resumo da operação física">
              <dl>
                <div><dt>Propriedades ativas</dt><dd>{activePropertyCount}</dd></div>
                <div><dt>Colmeias cadastradas</dt><dd>{hives.length}</dd></div>
                <div><dt>Com alocação vigente</dt><dd>{currentAllocationCount}</dd></div>
                <div><dt>Alocações encerradas</dt><dd>{endedAllocationCount}</dd></div>
              </dl>
            </div>
          )}

          <section className="f5c-properties" aria-labelledby="properties-title">
            <div>
              <div className="f5c-section-heading">
                <div>
                  <h2 id="properties-title" className="f5c-section-title text-xl font-semibold text-text">
                    Propriedades
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-text-muted">
                    Propriedades inativas continuam no histórico e podem manter alocações vigentes.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsPropertyFormOpen((open) => !open)}
                  disabled={operationsBlocked}
                  aria-expanded={isPropertyFormOpen}
                  aria-controls="property-create-form"
                  className="shrink-0"
                >
                  <Plus className={`h-4 w-4 transition-transform ${isPropertyFormOpen ? 'rotate-45' : ''}`} aria-hidden="true" />
                  {isPropertyFormOpen ? 'Fechar cadastro' : 'Nova propriedade'}
                </Button>
              </div>

              {isPropertyFormOpen && (
                <form id="property-create-form" onSubmit={handleCreateProperty} className="f5c-property-form mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <Field
                    ref={propertyNameInputRef}
                    id="property-name"
                    label="Nome da nova propriedade"
                    value={propertyName}
                    onChange={(event) => {
                      setPropertyName(event.target.value);
                      setActionMessage('');
                    }}
                    disabled={operationsBlocked}
                    maxLength={160}
                    required
                    className="flex-1"
                    placeholder="Ex.: Sítio das Abelhas"
                  />
                  <Button type="submit" loading={isMutating} disabled={operationsBlocked || !propertyName.trim()} className="w-full sm:w-auto">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Cadastrar
                  </Button>
                </form>
              )}

              {properties.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="Nenhuma propriedade cadastrada"
                  subtitle="Cadastre a primeira propriedade para disponibilizá-la como destino."
                  className="mt-4"
                />
              ) : (
                <div className="mt-5 divide-y divide-border/30">
                  {properties.map((property) => (
                    <article key={property.id} className="f5c-property-row grid min-w-0 gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                      <div className="flex min-w-0 items-center justify-between gap-3">
                        <p className="min-w-0 break-words text-sm font-semibold text-text">{property.nome}</p>
                        <Badge variant={property.ativo ? 'success' : 'neutral'}>
                          {property.ativo ? 'Ativa' : 'Inativa'}
                        </Badge>
                      </div>
                      <Button
                        type="button"
                        variant={property.ativo ? 'ghost' : 'secondary'}
                        onClick={() => {
                          if (property.ativo) {
                            setConfirmation({ type: 'deactivate', property });
                          } else {
                            void setPropertyActive(property, true);
                          }
                        }}
                        disabled={operationsBlocked}
                        className="w-full sm:w-auto"
                      >
                        {property.ativo ? 'Desativar' : 'Ativar'}
                      </Button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="f5c-locations" aria-labelledby="locations-title">
            <div className="f5c-hives">
              <div className="mb-5 flex flex-col gap-5">
                <div className="f5c-section-heading">
                  <div>
                  <h2 id="locations-title" className="f5c-section-title text-xl font-semibold text-text">
                    Colmeias e alocações
                  </h2>
                  <p className="mt-1 text-sm text-text-muted">
                    Expanda uma colmeia para administrar sua localização e consultar o histórico.
                  </p>
                  </div>
                  <p className="f5c-record-count" aria-live="polite">{filteredHiveLocations.length} de {hives.length} colmeias</p>
                </div>
                <div className="ui-inset grid gap-3 p-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <Field
                    id="hive-location-query"
                    label="Buscar"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Colmeia, empresa ou propriedade"
                  />
                  <Field
                    as="select"
                    id="hive-status-filter"
                    label="Status da colmeia"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="">Todos</option>
                    <option value="ativa">Ativa</option>
                    <option value="manutencao">Em manutenção</option>
                    <option value="inativa">Inativa</option>
                  </Field>
                  <Field
                    as="select"
                    id="hive-allocation-filter"
                    label="Situação física"
                    value={allocationFilter}
                    onChange={(event) => setAllocationFilter(event.target.value)}
                  >
                    <option value="">Todas</option>
                    <option value="current">Com alocação vigente</option>
                    <option value="unallocated">Sem alocação vigente</option>
                    <option value="future">Com intervalo futuro</option>
                  </Field>
                </div>
              </div>

              {filteredHiveLocations.length === 0 ? (
                <div>
                  <EmptyState
                    icon={Search}
                    title={hives.length === 0 ? 'Nenhuma colmeia cadastrada' : 'Nenhuma colmeia encontrada'}
                    subtitle={hives.length === 0 ? 'O catálogo de colmeias está vazio.' : 'Ajuste os filtros para visualizar outros resultados.'}
                  />
                </div>
              ) : (
                <div className="border-t border-border/30">
                  <div
                    className="f5c-hive-columns gap-4 border-b border-border/30 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-text-muted"
                    aria-hidden="true"
                  >
                    <span>Colmeia</span>
                    <span>Empresa</span>
                    <span>Status</span>
                    <span>Localização</span>
                    <span />
                  </div>

                  {filteredHiveLocations.map((hive, index) => {
                    const isExpanded = hive.id === selectedHiveId;
                    const panelId = `hive-allocation-panel-${hive.id}`;
                    const summaryId = `hive-allocation-summary-${hive.id}`;

                    return (
                      <article
                        key={hive.id}
                        className={`f5c-hive-row relative ${index > 0 ? 'border-t border-border/30' : ''} ${isExpanded ? 'bg-surface-soft/45' : 'bg-surface'}`}
                      >
                        {isExpanded && (
                          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1 bg-primary" />
                        )}
                        <h3>
                          <button
                            type="button"
                            id={summaryId}
                            aria-expanded={isExpanded}
                            aria-controls={panelId}
                            onClick={() => updateSelectedHive(isExpanded ? '' : hive.id)}
                            disabled={operationsBlocked}
                            className={`f5c-hive-summary relative grid w-full cursor-pointer gap-4 py-4 pr-12 pl-4 text-left transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60 ${
                              isExpanded ? 'bg-transparent' : 'bg-surface'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="f5c-mobile-label text-xs font-medium uppercase tracking-wide text-text-muted">
                                Colmeia
                              </span>
                              <span className="block break-words font-semibold text-text">
                                {hive.identificador}
                              </span>
                            </span>
                            <span className="min-w-0">
                              <span className="f5c-mobile-label text-xs font-medium uppercase tracking-wide text-text-muted">
                                Empresa
                              </span>
                              <span className="block break-words text-sm text-text-muted sm:text-text">
                                {hive.empresa_nome ?? 'Empresa operacional não informada'}
                              </span>
                            </span>
                            <span className="min-w-0">
                              <span className="f5c-mobile-label text-xs font-medium uppercase tracking-wide text-text-muted">
                                Status
                              </span>
                              <span className="mt-1 block sm:mt-0">
                                <Badge variant={hive.status === 'ativa' ? 'success' : hive.status === 'manutencao' ? 'warning' : 'neutral'}>
                                  {HIVE_STATUS_LABELS[hive.status] ?? hive.status ?? 'Sem status'}
                                </Badge>
                              </span>
                            </span>
                            <span className="min-w-0">
                              <span className="f5c-mobile-label text-xs font-medium uppercase tracking-wide text-text-muted">
                                Localização
                              </span>
                              <span className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium text-text">
                                <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                <span className="break-words">
                                  {hive.currentProperty?.nome ?? 'Sem alocação atual'}
                                </span>
                                {!hive.currentAllocation && hive.futureAllocation && (
                                  <Badge variant="warning">Intervalo futuro</Badge>
                                )}
                              </span>
                            </span>
                            <ChevronDown
                              className={`f5c-expansion-icon absolute top-4 right-4 h-5 w-5 text-text-muted transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        </h3>

                        {isExpanded && (
                          <div
                            id={panelId}
                            role="region"
                            aria-labelledby={summaryId}
                            className="f5c-expanded-panel px-4 py-6 sm:px-5 lg:px-6"
                          >
                            <section className="f5c-current-operation" aria-labelledby={`${panelId}-operation`}>
                              <h4 id={`${panelId}-operation`} className="text-lg font-semibold text-text">Operação atual</h4>
                            <div className="f5c-operation-grid mt-4 grid gap-6">
                              <section aria-labelledby={`${panelId}-location`}>
                                <div className="flex items-center gap-2">
                                  <h5 id={`${panelId}-location`} className="text-sm font-medium text-text-muted">
                                    Localização atual
                                  </h5>
                                </div>
                                <div className="mt-3 min-w-0">
                                  <p className="break-words text-base font-semibold text-text">
                                    {selectedCurrentProperty?.nome ?? 'Sem alocação atual'}
                                  </p>
                                  {selectedCurrentAllocation && (
                                    <p className="mt-1 text-sm text-text-muted">
                                      Desde {formatInstant(selectedCurrentAllocation.inicio)}
                                    </p>
                                  )}
                                  {selectedCurrentProperty && !selectedCurrentProperty.ativo && (
                                    <Badge variant="neutral" className="mt-3">
                                      Propriedade inativa
                                    </Badge>
                                  )}
                                  {!selectedCurrentAllocation && selectedFutureAllocation && (
                                    <p className="mt-2 text-sm leading-6 text-warning-foreground">
                                      Há um intervalo futuro a partir de {formatInstant(selectedFutureAllocation.inicio)}.
                                    </p>
                                  )}
                                </div>
                              </section>

                              <section className="f5c-operation-actions" aria-labelledby={`${panelId}-actions`}>
                                  <h5 id={`${panelId}-actions`} className="sr-only">
                                    Ações administrativas
                                  </h5>
                                <form
                                  onSubmit={handleAllocationSubmit}
                                  className="f5c-allocation-form grid gap-3"
                                >
                                  <Field
                                    as="select"
                                    id={`allocation-property-${hive.id}`}
                                    label="Propriedade de destino"
                                    value={destinationPropertyId}
                                    onChange={(event) => {
                                      setDestinationPropertyId(event.target.value);
                                      setActionMessage('');
                                    }}
                                    disabled={operationsBlocked || Boolean(!selectedCurrentAllocation && selectedFutureAllocation)}
                                    required
                                    helpText="Somente propriedades ativas diferentes da localização atual."
                                  >
                                    <option value="">Selecione uma propriedade</option>
                                    {availableProperties.map((property) => (
                                      <option key={property.id} value={property.id}>
                                        {property.nome}
                                      </option>
                                    ))}
                                  </Field>
                                  <Button
                                    type="submit"
                                    loading={isMutating}
                                    disabled={
                                      operationsBlocked ||
                                      !selectedDestination ||
                                      Boolean(!selectedCurrentAllocation && selectedFutureAllocation)
                                    }
                                    className="w-full sm:w-auto"
                                  >
                                    {selectedCurrentAllocation ? 'Transferir' : 'Iniciar alocação'}
                                  </Button>
                                </form>
                                {selectedCurrentAllocation && (
                                  <div className="mt-3 flex justify-start sm:justify-end">
                                    <Button
                                      type="button"
                                      variant="destructive"
                                      onClick={requestCloseAllocation}
                                      disabled={operationsBlocked}
                                      className="w-full sm:w-auto"
                                    >
                                      <CalendarX2 className="h-4 w-4" aria-hidden="true" />
                                      Encerrar alocação
                                    </Button>
                                  </div>
                                )}
                              </section>
                            </div>
                            </section>

                            <section
                              aria-labelledby={`${panelId}-history`}
                              className="f5c-history mt-8"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 id={`${panelId}-history`} className="text-base font-medium text-text">
                                  Histórico físico
                                </h4>
                                <p className="text-xs text-text-muted">{selectedHistory.length} {selectedHistory.length === 1 ? 'registro' : 'registros'}</p>
                              </div>

                              {selectedHistory.length === 0 ? (
                                <p className="mt-3 text-sm text-text-muted">
                                  Nenhuma alocação registrada para esta colmeia.
                                </p>
                              ) : (
                                <ol className="f5c-history-list mt-4">
                                  {selectedHistory.map((allocation) => {
                                    const property = propertiesById.get(allocation.propriedade_id);
                                    const status = classifyAllocation(allocation, loadedAt);
                                    const statusMeta = STATUS_META[status];

                                    return (
                                      <li
                                        key={allocation.id}
                                        className="f5c-history-row grid gap-3 py-3"
                                      >
                                        <div className="min-w-0">
                                          <p className="break-words text-sm font-medium text-text">
                                            {property?.nome ?? 'Propriedade não identificada'}
                                          </p>
                                          {property && !property.ativo && (
                                            <Badge variant="neutral" className="mt-1">
                                              Propriedade inativa
                                            </Badge>
                                          )}
                                        </div>
                                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                                        <dl>
                                          <dt className="text-xs font-medium text-text-muted">Início</dt>
                                          <dd className="mt-0.5 text-xs leading-5 text-text">
                                            {formatInstant(allocation.inicio)}
                                          </dd>
                                        </dl>
                                        <dl>
                                          <dt className="text-xs font-medium text-text-muted">Fim</dt>
                                          <dd className="mt-0.5 text-xs leading-5 text-text">
                                            {allocation.fim ? formatInstant(allocation.fim) : 'Em aberto'}
                                          </dd>
                                        </dl>
                                      </li>
                                    );
                                  })}
                                </ol>
                              )}
                            </section>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmation)}
        onClose={() => {
          if (!operationsBlocked) setConfirmation(null);
        }}
        onConfirm={confirmAction}
        title={confirmationContent.title}
        message={confirmationContent.message}
        isLoading={isMutating}
        confirmText={confirmationContent.confirmText}
        confirmVariant={confirmation?.type === 'transfer' ? 'primary' : 'destructive'}
      />
    </div>
  );
}
