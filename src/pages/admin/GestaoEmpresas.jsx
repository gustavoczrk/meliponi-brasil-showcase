import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Box,
  Building,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { supabase, createEmpresa, getAuthSignupErrorMessage } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { notifyLoading, notifySuccess, notifyError, dismissToast } from '../../utils/toastHandler';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';

const INPUT_CLASS =
  'block w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-50 disabled:opacity-50';

export default function GestaoEmpresas() {
  const [empresas, setEmpresas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showFormPanel, setShowFormPanel] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [editingEmpresa, setEditingEmpresa] = useState(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { profile } = useAuth();

  useEffect(() => {
    if (profile?.role !== 'admin') return;
    fetchEmpresas();
  }, [profile?.role]);

  const resetForm = () => {
    setNome('');
    setEmail('');
    setSenha('');
    setEditingEmpresa(null);
    setFormMode('create');
  };

  const openCreatePanel = () => {
    resetForm();
    setShowFormPanel(true);
  };

  const openEditPanel = (empresa) => {
    setFormMode('edit');
    setEditingEmpresa(empresa);
    setNome(empresa.nome || '');
    setEmail(empresa.email || '');
    setSenha('');
    setShowFormPanel(true);
  };

  const closeFormPanel = () => {
    if (isSubmitting) return;
    setShowFormPanel(false);
    resetForm();
  };

  async function fetchEmpresas() {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('id, nome, email, created_at')
        .eq('role', 'empresa')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setEmpresas(data || []);
    } catch (err) {
      console.error('Erro ao buscar empresas:', err);
      notifyError('Erro ao carregar empresas: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setIsDeleteModalOpen(false);
    setItemToDelete(null);
  };

  const handleDeleteEmpresa = async () => {
    if (!itemToDelete?.id) return;

    setIsDeleting(true);
    let loadingToastId = null;

    try {
      loadingToastId = notifyLoading('Excluindo empresa...');

      const { data: deletedRows, error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', itemToDelete.id)
        .eq('role', 'empresa')
        .select();

      if (error) throw error;
      if (!deletedRows?.length) {
        throw new Error('Sem permissão para excluir esta empresa. Verifique as políticas RLS.');
      }

      setEmpresas((prev) => prev.filter((e) => e.id !== itemToDelete.id));

      dismissToast(loadingToastId);
      notifySuccess('Empresa excluída com sucesso!');
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (err) {
      dismissToast(loadingToastId);
      notifyError(`Erro ao excluir: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  async function handleUpdateEmpresa(e) {
    e.preventDefault();
    if (!editingEmpresa?.id) return;

    setIsSubmitting(true);
    let loadingToastId = null;

    try {
      loadingToastId = notifyLoading('Salvando alterações...');

      const { data, error } = await supabase
        .from('profiles')
        .update({ nome })
        .eq('id', editingEmpresa.id)
        .eq('role', 'empresa')
        .select()
        .single();

      if (error) throw error;
      if (!data) {
        throw new Error('Sem permissão para atualizar esta empresa. Verifique as políticas RLS.');
      }

      setEmpresas((prev) =>
        prev.map((emp) => (emp.id === editingEmpresa.id ? { ...emp, ...data } : emp))
      );

      dismissToast(loadingToastId);
      notifySuccess('Empresa atualizada com sucesso!');
      setShowFormPanel(false);
      resetForm();
    } catch (err) {
      dismissToast(loadingToastId);
      notifyError('Erro ao atualizar empresa: ' + (err?.message || 'Erro desconhecido'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCreateEmpresa(e) {
    e.preventDefault();
    setIsSubmitting(true);
    let loadingToastId = null;

    try {
      loadingToastId = notifyLoading('Cadastrando empresa...');

      const newProfile = await createEmpresa({ nome, email, password: senha });

      setEmpresas((prev) => [newProfile, ...prev]);

      dismissToast(loadingToastId);
      notifySuccess('Empresa cadastrada com sucesso!');
      setShowFormPanel(false);
      resetForm();
    } catch (err) {
      dismissToast(loadingToastId);
      notifyError('Erro ao cadastrar empresa: ' + getAuthSignupErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleFormSubmit = formMode === 'edit' ? handleUpdateEmpresa : handleCreateEmpresa;

  return (
    <div className="mx-auto min-w-0 max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Painel de Gestão B2B</h1>
          <p className="mt-1 text-sm text-slate-500">
            Cadastre e gerencie empresas parceiras da plataforma.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreatePanel}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nova Empresa
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white shadow-sm"
            />
          ))}
        </div>
      ) : empresas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white shadow-sm">
          <EmptyState
            icon={Building}
            subtitle='Clique em "Nova Empresa" para cadastrar a primeira parceira na plataforma.'
          />
          <div className="flex justify-center pb-8">
            <button
              type="button"
              onClick={openCreatePanel}
              className="mt-2 inline-flex items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Cadastrar Empresa
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {empresas.map((empresa) => (
            <article
              key={empresa.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50">
                    <Building className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-slate-900">{empresa.nome}</h3>
                    <p className="truncate text-sm text-slate-500">{empresa.email}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    to={`/admin/empresas/${empresa.id}/colmeias`}
                    className="rounded-md p-2 text-blue-500 transition-colors hover:bg-blue-50 hover:text-blue-700"
                    title="Ver colmeias"
                    aria-label={`Ver colmeias de ${empresa.nome}`}
                  >
                    <Box className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => openEditPanel(empresa)}
                    className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    title="Editar empresa"
                    aria-label={`Editar ${empresa.nome}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setItemToDelete(empresa);
                      setIsDeleteModalOpen(true);
                    }}
                    className="rounded-md p-2 text-red-500 transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    title="Excluir empresa"
                    aria-label={`Excluir ${empresa.nome}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="mt-4 text-xs text-slate-400">
                Cadastrada em{' '}
                {new Date(empresa.created_at).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </article>
          ))}
        </div>
      )}

      {showFormPanel && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40 cursor-pointer"
            onClick={closeFormPanel}
            aria-label="Fechar painel"
          />
          <div className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {formMode === 'edit' ? 'Editar Empresa' : 'Nova Empresa'}
                </h2>
                <p className="text-sm text-slate-500">
                  {formMode === 'edit'
                    ? 'Atualize os dados da empresa parceira.'
                    : 'Preencha os dados para criar o acesso B2B.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeFormPanel}
                disabled={isSubmitting}
                className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="flex flex-1 flex-col overflow-y-auto px-6 py-5">
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Nome da Empresa
                  </label>
                  <input
                    type="text"
                    className={INPUT_CLASS}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    disabled={isSubmitting}
                    placeholder="Ex: Meliponários do Norte"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    E-mail corporativo
                  </label>
                  <input
                    type="email"
                    className={INPUT_CLASS}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required={formMode === 'create'}
                    disabled={isSubmitting || formMode === 'edit'}
                    placeholder="contato@empresa.com.br"
                  />
                  {formMode === 'edit' && (
                    <p className="mt-1 text-xs text-slate-400">
                      O e-mail de acesso não pode ser alterado aqui.
                    </p>
                  )}
                </div>

                {formMode === 'create' && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Senha Provisória
                    </label>
                    <input
                      type="password"
                      className={INPUT_CLASS}
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      required
                      disabled={isSubmitting}
                      placeholder="••••••••"
                    />
                  </div>
                )}
              </div>

              <div className="mt-auto flex gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={closeFormPanel}
                  disabled={isSubmitting}
                  className="flex-1 rounded-md border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex flex-1 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {formMode === 'edit' ? 'Salvando...' : 'Cadastrando...'}
                    </>
                  ) : formMode === 'edit' ? (
                    'Salvar Alterações'
                  ) : (
                    'Cadastrar Empresa'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleDeleteEmpresa}
        title="Confirmar exclusão"
        message={
          itemToDelete
            ? `Tem certeza que deseja excluir a empresa ${itemToDelete.nome}? Esta ação não pode ser desfeita.`
            : ''
        }
        isLoading={isDeleting}
        confirmText="Confirmar exclusão"
      />
    </div>
  );
}
