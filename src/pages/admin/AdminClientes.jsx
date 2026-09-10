import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Building2, Loader2, Plus, Users, X } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import { supabase } from '../../lib/supabase';
import { notifySuccess } from '../../utils/toastHandler';

const INPUT_CLASS =
  'block w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-50 disabled:opacity-50';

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
    <div className="mx-auto min-w-0 max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Organizações cliente</h1>
          <p className="mt-1 text-sm text-slate-500">
            Cadastre e consulte as organizações que adotam colmeias.
          </p>
        </div>
        <button
          type="button"
          onClick={openForm}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova organização
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" role="status">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white shadow-sm"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
            <div>
              <p className="font-semibold">Não foi possível carregar as organizações</p>
              <p className="mt-1 text-sm">Tente novamente em instantes.</p>
              <button
                type="button"
                onClick={loadClientes}
                className="mt-3 text-sm font-semibold underline underline-offset-2"
              >
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      ) : clientes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white shadow-sm">
          <EmptyState
            icon={Building2}
            title="Nenhuma organização cliente"
            subtitle='Clique em "Nova organização" para fazer o primeiro cadastro.'
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {clientes.map((cliente) => (
            <article
              key={cliente.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-50">
                  <Building2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-semibold text-slate-900">{cliente.nome}</h2>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      cliente.ativo
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {cliente.ativo ? 'Ativa' : 'Inativa'}
                  </span>
                </div>
              </div>
              <Link
                to={`/admin/clientes/${cliente.id}/usuarios`}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
              >
                <Users className="h-4 w-4" />
                Gerenciar usuários
              </Link>
            </article>
          ))}
        </div>
      )}

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40 cursor-pointer"
            onClick={closeForm}
            aria-label="Fechar formulário"
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Nova organização cliente</h2>
                <p className="mt-1 text-sm text-slate-500">Informe o nome da organização.</p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={isSubmitting}
                className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="px-6 py-5">
              <label htmlFor="cliente-nome" className="mb-1.5 block text-sm font-medium text-slate-700">
                Nome da organização
              </label>
              <input
                id="cliente-nome"
                type="text"
                className={INPUT_CLASS}
                value={nome}
                onChange={(event) => {
                  setNome(event.target.value);
                  setSubmitError('');
                }}
                required
                disabled={isSubmitting}
                placeholder="Ex: Instituto Abelhas do Brasil"
                aria-describedby={submitError ? 'cliente-form-error' : undefined}
              />

              {submitError && (
                <p id="cliente-form-error" className="mt-2 text-sm text-red-700" role="alert">
                  {submitError}
                </p>
              )}

              <div className="mt-6 flex gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={isSubmitting}
                  className="flex-1 rounded-md border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !nome.trim()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Cadastrando...
                    </>
                  ) : (
                    'Cadastrar'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
