import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Box } from 'lucide-react';
import { supabase, updateColmeiaStatus } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import QrCodeModal from '../../components/QrCodeModal';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { notifyError, notifySuccess } from '../../utils/toastHandler';

export default function Colmeias() {
  const { profile } = useAuth();
  const [colmeias, setColmeias] = useState([]);
  const [loading, setLoading] = useState(true);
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

  return (
    <div className="min-w-0 max-w-full">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-text">Gestão de Colmeias</h1>

      </div>

      {/* Visão Mobile — Cards */}
      <div className="grid gap-4 md:hidden">
        {loading ? (
          <Card className="animate-pulse p-6 text-center text-text-muted">
            Carregando...
          </Card>
        ) : colmeias.length === 0 ? (
          <Card>
            <EmptyState
              icon={Box}
              title="Nenhuma colmeia cadastrada" subtitle="O cadastro inicial de colmeias é feito pela administração."
            />
          </Card>
        ) : (
          colmeias.map((colmeia) => (
            <article key={colmeia.id}>
              <Card className="p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="break-words text-base font-semibold text-text">{colmeia.identificador}</h3>
                <ColmeiaStatusSelect
                  value={colmeia.status}
                  onChange={(e) => handleStatusChange(colmeia.id, e.target.value)}
                  disabled={updatingStatusId === colmeia.id}
                />
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <Link
                  to={`/empresa/colmeias/${colmeia.id}`}
                  className="flex min-h-11 items-center justify-center rounded-lg bg-surface-soft px-3 py-2 text-center text-sm font-semibold text-primary transition hover:bg-brand-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Ver Detalhes
                </Link>
                <button
                  type="button"
                  onClick={() => setQrCodeData(colmeia)}
                  className="min-h-11 cursor-pointer rounded-lg border border-border bg-surface px-3 py-2 text-center text-sm font-semibold text-primary transition hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Ver QR Code
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenDeleteModal(colmeia)}
                  className="min-h-11 cursor-pointer rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-700 transition hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                >
                  Remover
                </button>
              </div>
              </Card>
            </article>
          ))
        )}
      </div>

      {/* Visão Desktop — Tabela */}
      <Card className="hidden min-w-0 max-w-full overflow-x-auto p-0 md:block">
        <table className="min-w-[640px] w-full divide-y divide-border/30">
          <thead className="bg-surface-soft">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
                Identificador
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30 bg-surface">
            {loading ? (
              <tr>
                <td colSpan="3" className="px-6 py-4 text-center text-text-muted">
                  Carregando...
                </td>
              </tr>
            ) : colmeias.length === 0 ? (
              <tr>
                <td colSpan="3" className="px-6 py-4">
                  <EmptyState
                    icon={Box}
                    title="Nenhuma colmeia cadastrada" subtitle="O cadastro inicial de colmeias é feito pela administração."
                  />
                </td>
              </tr>
            ) : (
              colmeias.map((colmeia) => (
                <tr key={colmeia.id}>
                  <td className="break-words px-6 py-4 text-sm font-medium text-text">
                    {colmeia.identificador}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-text-muted">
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
                        className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-primary transition hover:bg-surface-soft hover:text-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        Ver Detalhes
                      </Link>
                      <button
                        type="button"
                        onClick={() => setQrCodeData(colmeia)}
                        className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-primary transition hover:bg-surface-soft hover:text-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        Ver QR Code
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDeleteModal(colmeia)}
                        className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-red-700 transition hover:bg-red-50 hover:text-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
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
      </Card>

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
