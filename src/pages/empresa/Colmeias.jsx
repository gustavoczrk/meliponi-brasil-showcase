import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Box, Loader2 } from 'lucide-react';
import { supabase, updateColmeiaStatus } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import QrCodeModal from '../../components/QrCodeModal';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import { notifyError, notifySuccess } from '../../utils/toastHandler';

const INPUT_CLASS =
  'block w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-50 disabled:opacity-50';

export default function Colmeias() {
  const { profile } = useAuth();
  const [colmeias, setColmeias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [identificador, setIdentificador] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [qrCodeData, setQrCodeData] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!profile?.id) return;
    fetchColmeias(profile.id);
  }, [profile?.id]);

  const fetchColmeias = async (empresaId) => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('colmeias')
        .select('*')
        .eq('empresa_dona_id', empresaId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setColmeias(data || []);
    } catch (err) {
      console.error('Erro ao buscar colmeias:', err.message);
      notifyError('Erro ao carregar colmeias: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateColmeia = async (e) => {
    e.preventDefault();
    if (!profile?.id) return;

    setIsSubmitting(true);

    try {
      const { error } = await supabase.from('colmeias').insert([
        {
          identificador: identificador,
          empresa_dona_id: profile.id,
        },
      ]);

      if (error) throw error;

      setIdentificador('');
      setIsModalOpen(false);
      notifySuccess('Colmeia registrada com sucesso!');
      fetchColmeias(profile.id);
    } catch (err) {
      console.error('Erro ao criar colmeia:', err.message);

      if (err.message.includes('duplicate key value')) {
        notifyError('Já existe uma colmeia com este identificador. Digite um código único.');
      } else {
        notifyError('Erro ao registrar colmeia: ' + err.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (colmeiaId, newStatus) => {
    if (!profile?.id) return;

    const colmeiaAtual = colmeias.find((c) => c.id === colmeiaId);
    if (!colmeiaAtual || colmeiaAtual.status === newStatus) return;

    try {
      setUpdatingStatusId(colmeiaId);
      await updateColmeiaStatus(colmeiaId, newStatus, profile.id);

      setColmeias((prev) =>
        prev.map((c) => (c.id === colmeiaId ? { ...c, status: newStatus } : c))
      );
      notifySuccess('Status atualizado com sucesso!');
    } catch (err) {
      console.error('Erro ao atualizar status:', err.message);
      notifyError('Erro ao atualizar status: ' + err.message);
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleOpenDeleteModal = (colmeia) => {
    setItemToDelete(colmeia);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setIsDeleteModalOpen(false);
    setItemToDelete(null);
  };

  const handleConfirmDeleteColmeia = async () => {
    if (!profile?.id || !itemToDelete?.id) return;

    try {
      setIsDeleting(true);

      const { error } = await supabase
        .from('colmeias')
        .delete()
        .eq('id', itemToDelete.id)
        .eq('empresa_dona_id', profile.id);

      if (error) throw error;

      setColmeias((prev) => prev.filter((c) => c.id !== itemToDelete.id));
      notifySuccess('Colmeia removida com sucesso.');
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (err) {
      console.error('Erro ao remover colmeia:', err.message);
      notifyError('Erro ao remover: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
    setIdentificador('');
  };

  return (
    <div className="min-w-0 max-w-full p-4 sm:p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Gestão de Colmeias</h1>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="cursor-pointer rounded-md bg-emerald-600 px-4 py-2 text-white transition hover:bg-emerald-700"
        >
          + Nova Colmeia
        </button>
      </div>

      {/* Visão Mobile — Cards */}
      <div className="grid gap-4 md:hidden">
        {loading ? (
          <div className="rounded-lg border bg-white p-6 text-center text-slate-500 shadow animate-pulse">
            Carregando...
          </div>
        ) : colmeias.length === 0 ? (
          <div className="rounded-lg border bg-white shadow">
            <EmptyState
              icon={Box}
              subtitle="Cadastre uma nova colmeia para começar a rastrear sua operação."
            />
          </div>
        ) : (
          colmeias.map((colmeia) => (
            <article key={colmeia.id} className="rounded-lg border bg-white p-4 shadow">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-gray-900">{colmeia.identificador}</h3>
                <ColmeiaStatusSelect
                  value={colmeia.status}
                  onChange={(e) => handleStatusChange(colmeia.id, e.target.value)}
                  disabled={updatingStatusId === colmeia.id}
                />
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <Link
                  to={`/empresa/colmeias/${colmeia.id}`}
                  className="rounded border bg-slate-50 py-2 text-center text-sm font-medium text-blue-600 transition hover:bg-blue-50"
                >
                  Ver Detalhes
                </Link>
                <button
                  type="button"
                  onClick={() => setQrCodeData(colmeia)}
                  className="cursor-pointer rounded border bg-slate-50 py-2 text-center text-sm font-medium text-blue-600 transition hover:bg-blue-50"
                >
                  Ver QR Code
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenDeleteModal(colmeia)}
                  className="cursor-pointer rounded border border-red-100 bg-red-50 py-2 text-center text-sm font-medium text-red-600 transition hover:bg-red-100"
                >
                  Remover
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Visão Desktop — Tabela */}
      <div className="hidden min-w-0 max-w-full overflow-x-auto rounded-lg bg-white shadow md:block">
        <table className="min-w-[640px] w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Identificador
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan="3" className="px-6 py-4 text-center text-slate-500">
                  Carregando...
                </td>
              </tr>
            ) : colmeias.length === 0 ? (
              <tr>
                <td colSpan="3" className="px-6 py-4">
                  <EmptyState
                    icon={Box}
                    subtitle="Cadastre uma nova colmeia para começar a rastrear sua operação."
                  />
                </td>
              </tr>
            ) : (
              colmeias.map((colmeia) => (
                <tr key={colmeia.id}>
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                    {colmeia.identificador}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                    <ColmeiaStatusSelect
                      value={colmeia.status}
                      onChange={(e) => handleStatusChange(colmeia.id, e.target.value)}
                      disabled={updatingStatusId === colmeia.id}
                    />
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                    <div className="flex flex-wrap gap-3">
                      <Link
                        to={`/empresa/colmeias/${colmeia.id}`}
                        className="cursor-pointer rounded p-2 text-blue-600 transition hover:bg-blue-50 hover:text-blue-900"
                      >
                        Ver Detalhes
                      </Link>
                      <button
                        type="button"
                        onClick={() => setQrCodeData(colmeia)}
                        className="cursor-pointer rounded p-2 text-blue-600 transition hover:bg-blue-50 hover:text-blue-900"
                      >
                        Ver QR Code
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDeleteModal(colmeia)}
                        className="cursor-pointer rounded p-2 text-red-600 transition hover:bg-red-50 hover:text-red-900"
                      >
                        Remover
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6">
            <h2 className="mb-4 text-xl font-bold">Registrar Nova Colmeia</h2>
            <form onSubmit={handleCreateColmeia}>
              <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Identificador (Ex: COL-001)
                </label>
                <input
                  type="text"
                  required
                  value={identificador}
                  onChange={(e) => setIdentificador(e.target.value)}
                  disabled={isSubmitting}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSubmitting}
                  className="cursor-pointer rounded-md px-4 py-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    'Salvar'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal colmeia={qrCodeData} onClose={() => setQrCodeData(null)} />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDeleteColmeia}
        title="Remover colmeia"
        message={
          itemToDelete
            ? `Tem certeza que deseja remover a colmeia ${itemToDelete.identificador}? Esta ação não pode ser desfeita.`
            : ''
        }
        isLoading={isDeleting}
        confirmText="Remover"
      />
    </div>
  );
}
