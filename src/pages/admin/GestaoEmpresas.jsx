import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Box,
  Building,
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
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';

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
      notifyError(err?.code === '23503'
        ? 'Não é possível excluir esta empresa porque há colmeias ou outros registros vinculados. O cadastro e seus históricos foram preservados.'
        : 'Não foi possível excluir a empresa. Verifique sua conexão e permissão de acesso antes de tentar novamente.');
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

  const formPanelRef = useRef(null);
  const deleteScopeRef = useRef(null);
  const deleteTriggerRef = useRef(null);
  const createActionRef = useRef(null);

  useEffect(() => {
    const panel = showFormPanel
      ? formPanelRef.current
      : isDeleteModalOpen
        ? deleteScopeRef.current?.querySelector('[role="dialog"]')
        : null;
    if (!panel) return undefined;

    const trigger = showFormPanel ? document.activeElement : deleteTriggerRef.current;
    const fallback = createActionRef.current;
    const controls = () => [...panel.querySelectorAll('input:not([disabled]), button:not([disabled]):not([tabindex="-1"]), a[href]')];
    panel.tabIndex = -1;
    (panel.querySelector('#partner-name') || controls()[0] || panel).focus();

    const containFocus = (event) => {
      if (event.key !== 'Tab') return;
      const enabled = controls();
      if (!enabled.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = enabled[0];
      const last = enabled[enabled.length - 1];
      const outside = !panel.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', containFocus);
    return () => {
      document.removeEventListener('keydown', containFocus);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
      else fallback?.focus();
    };
  }, [showFormPanel, isDeleteModalOpen]);

  useEffect(() => {
    if (showFormPanel && isSubmitting) formPanelRef.current?.focus();
    if (isDeleteModalOpen && isDeleting) {
      deleteScopeRef.current?.querySelector('[role="dialog"]')?.focus();
    }
  }, [showFormPanel, isSubmitting, isDeleteModalOpen, isDeleting]);

  const handleFormSubmit = formMode === 'edit' ? handleUpdateEmpresa : handleCreateEmpresa;

  return (
    <div className="partner-page operation-page operation-page--catalog mx-auto min-w-0">
      <PageHeader
        eyebrow="Ecossistema parceiro"
        title="Empresas parceiras"
        description="Cadastre e acompanhe as organizações que expandem a rede Meliponi Brasil."
      >
        <p className="partner-header-context">Painel de Gestão B2B</p>
        <Button type="button" variant="secondary" onClick={openCreatePanel} ref={createActionRef} className="partner-header-action w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nova Empresa
        </Button>
      </PageHeader>

      <section className="partner-catalog-section" aria-labelledby="partner-catalog-title">
        <h2 id="partner-catalog-title" className="mb-5 text-lg font-semibold tracking-tight text-text">Empresas cadastradas</h2>
        {isLoading ? (
          <Card className="partner-surface" role="status" aria-label="Carregando empresas">
            <span className="sr-only">Carregando empresas…</span>
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="partner-skeleton motion-safe:animate-pulse" aria-hidden="true">
                <div className="h-3 w-1/2 rounded bg-surface-soft" />
              </div>
            ))}
          </Card>
        ) : empresas.length === 0 ? (
          <Card className="partner-surface">
            <EmptyState icon={Building} subtitle='Clique em "Nova Empresa" para cadastrar a primeira parceira na plataforma.' />
            <div className="flex justify-center px-5 pb-8">
              <Button type="button" onClick={openCreatePanel} className="mt-2">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Cadastrar Empresa
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="partner-surface" aria-label="Empresas parceiras cadastradas">
            <div className="partner-columns text-xs font-medium text-text-muted" aria-hidden="true">
              <span>Empresa / e-mail</span><span>Cadastro</span><span>Ações</span>
            </div>
            {empresas.map((empresa) => (
              <article key={empresa.id} className="partner-row">
                <div className="flex min-w-0 items-start gap-3">
                  <Building className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="sr-only">Empresa parceira</span>
                    <h3 className="font-semibold text-text">{empresa.nome}</h3>
                    <p className="mt-1 text-sm text-text-muted">{empresa.email}</p>
                  </div>
                </div>
                <p className="partner-date text-sm leading-6 text-text-muted">
                  <span className="partner-date-label">Cadastro</span>
                  {new Date(empresa.created_at).toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
                <div className="partner-actions" role="group" aria-label={`Ações para ${empresa.nome}`}>
                  <Link to={`/admin/empresas/${empresa.id}/colmeias`} className="partner-hive-link" title="Ver colmeias" aria-label={`Ver colmeias de ${empresa.nome}`}>
                    <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Ver colmeias
                  </Link>
                  <button type="button" onClick={() => openEditPanel(empresa)} className="partner-edit" title="Editar empresa" aria-label={`Editar ${empresa.nome}`}>
                    <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      deleteTriggerRef.current = event.currentTarget;
                      setItemToDelete(empresa);
                      setIsDeleteModalOpen(true);
                    }}
                    className="partner-delete"
                    title="Excluir empresa"
                    aria-label={`Excluir ${empresa.nome}`}
                  >
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Excluir
                  </button>
                </div>
              </article>
            ))}
          </Card>
        )}
      </section>

      {showFormPanel && (
        <div className="partner-form-overlay fixed inset-0 z-50 flex justify-end">
          <button type="button" className="absolute inset-0 cursor-pointer bg-brand-deep/60" onClick={closeFormPanel} disabled={isSubmitting} tabIndex={-1} aria-label="Fechar painel" />
          <Card
            ref={formPanelRef}
            className="partner-form-panel relative flex w-full max-w-md flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby="partner-form-title"
            aria-describedby="partner-form-description"
            aria-busy={isSubmitting || undefined}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                closeFormPanel();
              }
            }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border/30 px-6 py-5">
              <div className="min-w-0">
                <h2 id="partner-form-title" className="font-display text-lg font-semibold text-text">{formMode === 'edit' ? 'Editar Empresa' : 'Nova Empresa'}</h2>
                <p id="partner-form-description" className="mt-2 text-sm leading-6 text-text-muted">
                  {formMode === 'edit' ? 'Atualize os dados da empresa parceira.' : 'Preencha os dados para criar o acesso B2B.'}
                </p>
              </div>
              <Button type="button" variant="ghost" onClick={closeFormPanel} disabled={isSubmitting} className="shrink-0 px-3" aria-label="Fechar">
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <form onSubmit={handleFormSubmit} className="partner-form-body flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
              <div className="space-y-5">
                <Field id="partner-name" label="Nome da Empresa" type="text" autoComplete="organization" value={nome} onChange={(e) => setNome(e.target.value)} required disabled={isSubmitting} placeholder="Ex: Meliponários do Norte" />
                <Field id="partner-email" label="E-mail corporativo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required={formMode === 'create'} disabled={isSubmitting || formMode === 'edit'} placeholder="contato@example.test" helpText={formMode === 'edit' ? 'O e-mail de acesso não pode ser alterado aqui.' : undefined} />
                {formMode === 'create' && (
                  <Field id="partner-password" label="Senha inicial" helpText="A troca de senha é voluntária. Para alterá-la quando quiser, use “Esqueci minha senha” na tela de login." type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} required disabled={isSubmitting} placeholder="••••••••" />
                )}
              </div>
              <div className="partner-form-footer mt-auto flex flex-wrap gap-3 border-t border-border/30 pt-5">
                <Button type="button" variant="secondary" onClick={closeFormPanel} disabled={isSubmitting} className="flex-1">Cancelar</Button>
                <Button type="submit" disabled={isSubmitting} loading={isSubmitting} className="flex-1">
                  {isSubmitting ? (formMode === 'edit' ? 'Salvando...' : 'Cadastrando...') : formMode === 'edit' ? 'Salvar Alterações' : 'Cadastrar Empresa'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <div ref={deleteScopeRef} className="partner-delete-scope">
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDeleteModal}
          onConfirm={handleDeleteEmpresa}
          title="Confirmar exclusão"
          message={itemToDelete ? `Tem certeza que deseja excluir a empresa ${itemToDelete.nome}? Esta ação não pode ser desfeita.` : ''}
          isLoading={isDeleting}
          confirmText="Confirmar exclusão"
        />
      </div>
    </div>
  );
}
