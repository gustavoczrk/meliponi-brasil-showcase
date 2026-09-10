import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash, Users, X } from 'lucide-react';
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

const INPUT_CLASS =
  'block w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-50 disabled:opacity-50';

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
    <div className="min-w-0 max-w-full p-4 sm:p-6">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Equipe de Campo</h1>
          <p className="mt-1 text-sm text-slate-500">
            Cadastre e gerencie os produtores vinculados à sua operação.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowProdutorModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Novo Produtor
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-100 bg-rose-50 p-4 text-rose-700">
          Erro ao carregar equipe: {error}
        </div>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        {isLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-10 rounded bg-slate-200" />
            <div className="h-10 rounded bg-slate-200" />
            <div className="h-10 rounded bg-slate-200" />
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
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-3 pr-4 font-medium">Nome</th>
                  <th className="pb-3 pr-4 font-medium">E-mail</th>
                  <th className="pb-3 pr-4 font-medium">Cadastrado em</th>
                  <th className="pb-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {equipe.map((produtor) => (
                  <tr key={produtor.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 pr-4 font-medium text-slate-900">{produtor.nome}</td>
                    <td className="py-3 pr-4 text-slate-600">{produtor.email}</td>
                    <td className="py-3 pr-4 text-slate-500">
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
                        className="cursor-pointer rounded-md p-2 text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                        aria-label={`Remover ${produtor.nome} da equipe`}
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showProdutorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Novo Produtor</h2>
                <p className="text-sm text-slate-500">Cadastre um membro da equipe de campo.</p>
              </div>
              <button
                type="button"
                onClick={closeProdutorModal}
                disabled={isSubmitting}
                className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProdutor} className="space-y-4 px-6 py-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Nome</label>
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={produtorNome}
                  onChange={(e) => setProdutorNome(e.target.value)}
                  required
                  disabled={isSubmitting}
                  placeholder="Ex: João Silva"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">E-mail</label>
                <input
                  type="email"
                  className={INPUT_CLASS}
                  value={produtorEmail}
                  onChange={(e) => setProdutorEmail(e.target.value)}
                  required
                  disabled={isSubmitting}
                  placeholder="produtor@empresa.com.br"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Senha</label>
                <input
                  type="password"
                  className={INPUT_CLASS}
                  value={produtorSenha}
                  onChange={(e) => setProdutorSenha(e.target.value)}
                  required
                  minLength={6}
                  disabled={isSubmitting}
                  placeholder="••••••••"
                />
              </div>

              <div className="flex gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={closeProdutorModal}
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
                      Cadastrando...
                    </>
                  ) : (
                    'Cadastrar Produtor'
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
