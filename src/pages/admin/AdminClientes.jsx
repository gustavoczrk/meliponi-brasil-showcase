import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Building2, Plus, Users, X } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import { supabase } from '../../lib/supabase';
import { notifySuccess } from '../../utils/toastHandler';

function sortByName(clientes) {
  return clientes.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }));
}

export default function AdminClientes() {
  const [clientes, setClientes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [nome, setNome] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadClientes = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);

    try {
      const { data, error } = await supabase
        .from('clientes')
        .select('id, nome, ativo')
        .order('nome', { ascending: true });

      if (error) throw error;
      setClientes(data ?? []);
    } catch (error) {
      console.error('Erro ao carregar organizações cliente:', error);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClientes();
  }, [loadClientes]);

  const formDialogRef = useRef(null);
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isFormOpen) return undefined;
    const dialog = formDialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    nameInputRef.current?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, [isFormOpen]);

  function openForm() {
    setNome('');
    setSubmitError('');
    setIsFormOpen(true);
  }

  function closeForm() {
    if (isSubmitting) return;
    setIsFormOpen(false);
    setNome('');
    setSubmitError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = nome.trim();
    if (!trimmedName) {
      setSubmitError('Informe o nome da organização.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const { data: cliente, error } = await supabase
        .from('clientes')
        .insert({ nome: trimmedName })
        .select('id, nome, ativo')
        .single();

      if (error) throw error;

      setClientes((current) => sortByName([...current, cliente]));
      setIsFormOpen(false);
      setNome('');
      notifySuccess('Organização cliente criada com sucesso!');
    } catch (error) {
      console.error('Erro ao criar organização cliente:', error);
      setSubmitError('Não foi possível criar a organização. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="client-page operation-page operation-page--catalog mx-auto min-w-0">
      <PageHeader
        eyebrow="Meliponi Brasil / Relações comerciais"
        title="Organizações cliente"
        description="Cadastre e consulte as organizações que adotam colmeias."
      >
        <p className="client-header-count" role="status">
          {isLoading
            ? 'Carregando organizações…'
            : loadError
              ? 'Catálogo indisponível'
              : `${clientes.length} ${clientes.length === 1 ? 'organização cadastrada' : 'organizações cadastradas'}`}
        </p>
        <Button type="button" variant="secondary" onClick={openForm} className="client-header-action w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nova organização
        </Button>
      </PageHeader>

      <section className="client-catalog-section" aria-labelledby="client-catalog-title">
        <div className="mb-5">
          <h2 id="client-catalog-title" className="text-lg font-semibold tracking-tight text-text">Organizações cadastradas</h2>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            Consulte a situação e gerencie os usuários de cada organização.
          </p>
        </div>

        {isLoading ? (
          <Card className="client-catalog divide-y divide-border/20" role="status" aria-label="Carregando organizações cliente">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex h-20 items-center gap-4 px-5 motion-safe:animate-pulse" aria-hidden="true">
                <div className="h-9 w-9 shrink-0 rounded-lg bg-surface-soft" />
                <div className="h-3 w-1/2 rounded bg-surface-soft" />
              </div>
            ))}
          </Card>
        ) : loadError ? (
          <Card className="client-catalog p-5 text-danger-foreground" role="alert">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Não foi possível carregar as organizações</p>
                <p className="mt-1 text-sm">Tente novamente em instantes.</p>
                <Button type="button" variant="ghost" onClick={loadClientes} className="mt-2 min-h-11 px-0 py-1 underline underline-offset-2">
                  Tentar novamente
                </Button>
              </div>
            </div>
          </Card>
        ) : clientes.length === 0 ? (
          <Card className="client-catalog">
            <EmptyState
              icon={Building2}
              title="Nenhuma organização cliente"
              subtitle='Clique em "Nova organização" para fazer o primeiro cadastro.'
            />
          </Card>
        ) : (
          <Card className="client-catalog">
            <div className="client-columns text-xs font-medium uppercase tracking-wide text-text-muted" aria-hidden="true">
              <span>Organização</span>
              <span>Situação</span>
              <span className="text-right">Gestão</span>
            </div>
            {clientes.map((cliente) => (
              <article key={cliente.id} className="client-row" aria-labelledby={`client-name-${cliente.id}`}>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-soft">
                    <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  </div>
                  <h3 id={`client-name-${cliente.id}`} className="min-w-0 break-words text-sm font-semibold text-text">{cliente.nome}</h3>
                </div>
                <div>
                  <span className="sr-only">Situação: </span>
                  <Badge variant={cliente.ativo ? 'success' : 'neutral'}>{cliente.ativo ? 'Ativa' : 'Inativa'}</Badge>
                </div>
                <div className="client-user-link flex flex-col items-start gap-1 md:items-end">
                <Link to={`/admin/clientes/${cliente.id}/indicadores`}
                  aria-label={`Indicadores de ${cliente.nome}`}
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  Indicadores e relatório
                </Link>
                <Link
                  to={`/admin/clientes/${cliente.id}/usuarios`}
                  aria-label={`Gerenciar usuários de ${cliente.nome}`}
                  className="client-user-link inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Gerenciar usuários
                </Link>
                </div>
              </article>
            ))}
          </Card>
        )}
      </section>

      {isFormOpen && (
        <dialog
          ref={formDialogRef}
          className="client-form-dialog"
          aria-labelledby="client-form-title"
          aria-describedby="client-form-description"
          aria-busy={isSubmitting || undefined}
          onCancel={(event) => {
            event.preventDefault();
            closeForm();
          }}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeForm();
          }}
        >
          <Card className="client-form-panel relative w-full overflow-hidden">
            <div className="flex items-start justify-between gap-2 bg-surface-inset px-5 py-4 sm:px-6">
              <div>
                <h2 id="client-form-title" className="text-lg font-semibold text-text">Nova organização cliente</h2>
                <p id="client-form-description" className="mt-1 text-sm text-text-muted">Informe o nome da organização.</p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={isSubmitting}
                className="min-h-11 min-w-11 shrink-0 cursor-pointer p-2 text-text-muted transition-colors hover:bg-surface-soft hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Fechar formulário"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="px-5 py-5 sm:px-6">
              <Field
                id="cliente-nome"
                type="text"
                value={nome}
                onChange={(event) => {
                  setNome(event.target.value);
                  setSubmitError('');
                }}
                ref={nameInputRef}
                required
                disabled={isSubmitting}
                placeholder="Ex: Instituto Abelhas do Brasil"
                label="Nome da organização"
                error={submitError}
              />
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                <Button type="button" variant="secondary" onClick={closeForm} disabled={isSubmitting} className="flex-1">
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting || !nome.trim()} loading={isSubmitting} className="flex-1">
                  {isSubmitting ? 'Cadastrando...' : 'Cadastrar'}
                </Button>
              </div>
            </form>
          </Card>
        </dialog>
      )}
    </div>
  );
}
