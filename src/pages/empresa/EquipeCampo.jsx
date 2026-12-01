import { useEffect, useState } from 'react';
import { Plus, Trash, Users, X } from 'lucide-react';
import {
  createProdutor,
  desvincularProdutor,
  fetchEquipeCampo,
  getAuthSignupErrorMessage,
  getDesvincularProdutorErrorMessage,
} from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { dismissToast, notifyError, notifyLoading, notifySuccess } from '../../utils/toastHandler';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';

export default function EquipeCampo() {
  const { profile } = useAuth();
  const [equipe, setEquipe] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showProdutorModal, setShowProdutorModal] = useState(false);
  const [produtorNome, setProdutorNome] = useState('');
  const [produtorEmail, setProdutorEmail] = useState('');
  const [produtorSenha, setProdutorSenha] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!profile?.id) return;
    fetchEquipe(profile.id);
  }, [profile?.id]);

  const fetchEquipe = async (empresaId) => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await fetchEquipeCampo(empresaId);
      setEquipe(data);
    } catch (err) {
      console.error('Erro ao buscar equipe de campo:', err);
      setError(err.message || 'Erro ao carregar equipe');
    } finally {
      setIsLoading(false);
    }
  };

  const resetProdutorForm = () => {
    setProdutorNome('');
    setProdutorEmail('');
    setProdutorSenha('');
  };

  const closeProdutorModal = () => {
    if (isSubmitting) return;
    setShowProdutorModal(false);
    resetProdutorForm();
  };

  const handleCreateProdutor = async (e) => {
    e.preventDefault();
    if (!profile?.id) return;

    setIsSubmitting(true);

    try {
      const novoProdutor = await createProdutor({
        nome: produtorNome,
        email: produtorEmail,
        password: produtorSenha,
      });

      setEquipe((prev) => [novoProdutor, ...prev]);
      notifySuccess('Produtor cadastrado com sucesso!');
      setShowProdutorModal(false);
      resetProdutorForm();
    } catch (err) {
      console.error('Erro ao cadastrar produtor:', err);
      notifyError(getAuthSignupErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDeleteModal = (produtor) => {
    setItemToDelete(produtor);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setIsDeleteModalOpen(false);
    setItemToDelete(null);
  };

  const handleConfirmRemoveProdutor = async () => {
    if (!itemToDelete?.id) return;

    let loadingToastId = null;

    try {
      setIsDeleting(true);
      loadingToastId = notifyLoading('Removendo produtor...');

      await desvincularProdutor(itemToDelete.id);

      setEquipe((prev) => prev.filter((p) => p.id !== itemToDelete.id));

      dismissToast(loadingToastId);
      notifySuccess('Produtor removido da equipe com sucesso.');
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (err) {
      console.error('Erro ao remover produtor:', err);
      dismissToast(loadingToastId);
      notifyError(getDesvincularProdutorErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-w-0 max-w-full">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-text">Equipe de Campo</h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Cadastre e gerencie os produtores vinculados à sua operação.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setShowProdutorModal(true)}
          className="w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Produtor
        </Button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-100 bg-rose-50 p-4 text-rose-700">
          Erro ao carregar equipe: {error}
        </div>
      )}

      <Card className="p-5 sm:p-6">
        {isLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-10 rounded bg-surface-soft" />
            <div className="h-10 rounded bg-surface-soft" />
            <div className="h-10 rounded bg-surface-soft" />
          </div>
        ) : equipe.length === 0 ? (
          <EmptyState
            icon={Users}
            subtitle="Adicione membros da equipe de campo para registrar manejos."
          />
        ) : (
          <div className="min-w-0 max-w-full overflow-x-auto">
            <table className="min-w-[480px] w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="pb-3 pr-4 font-medium">Nome</th>
                  <th className="pb-3 pr-4 font-medium">E-mail</th>
                  <th className="pb-3 pr-4 font-medium">Cadastrado em</th>
                  <th className="pb-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {equipe.map((produtor) => (
                  <tr key={produtor.id} className="border-b border-border/30 last:border-0">
                    <td className="break-words py-3 pr-4 font-medium text-text">{produtor.nome}</td>
                    <td className="break-all py-3 pr-4 text-text-muted">{produtor.email}</td>
                    <td className="py-3 pr-4 text-text-muted">
                      {new Date(produtor.created_at).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenDeleteModal(produtor)}
                        className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg text-red-700 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                        aria-label={`Remover ${produtor.nome} da equipe`}
                      >
                        <Trash className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {showProdutorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-deep/60 p-4">
          <Card className="relative w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between bg-surface-inset px-6 py-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-text">Novo Produtor</h2>
                <p className="text-sm text-text-muted">Cadastre um membro da equipe de campo.</p>
              </div>
              <button
                type="button"
                onClick={closeProdutorModal}
                disabled={isSubmitting}
                className="min-h-11 min-w-11 cursor-pointer rounded-lg p-2 text-text-muted transition-colors hover:bg-surface-soft hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateProdutor} className="space-y-4 px-6 py-5">
              <Field
                id="produtor-nome"
                type="text"
                label="Nome"
                value={produtorNome}
                onChange={(e) => setProdutorNome(e.target.value)}
                required
                disabled={isSubmitting}
                placeholder="Ex: João Silva"
                autoComplete="name"
              />
              <Field
                id="produtor-email"
                type="email"
                label="E-mail"
                value={produtorEmail}
                onChange={(e) => setProdutorEmail(e.target.value)}
                required
                disabled={isSubmitting}
                placeholder="produtor@example.test"
                autoComplete="email"
              />
              <Field
                id="produtor-senha"
                type="password"
                label="Senha"
                value={produtorSenha}
                onChange={(e) => setProdutorSenha(e.target.value)}
                required
                minLength={6}
                disabled={isSubmitting}
                placeholder="••••••••"
                autoComplete="new-password"
              />

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  onClick={closeProdutorModal}
                  disabled={isSubmitting}
                  variant="secondary"
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  className="flex-1"
                >
                  {isSubmitting ? 'Cadastrando...' : 'Cadastrar Produtor'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmRemoveProdutor}
        title="Remover produtor da equipe"
        message={
          itemToDelete
            ? `Tem certeza que deseja remover ${itemToDelete.nome} da sua equipe? O acesso ao scanner será revogado. O histórico de manejos será preservado.`
            : ''
        }
        isLoading={isDeleting}
        confirmText="Remover"
      />
    </div>
  );
}
