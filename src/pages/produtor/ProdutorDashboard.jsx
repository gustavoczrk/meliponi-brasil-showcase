import { useNavigate } from 'react-router-dom';
import { QrCode, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { notifyError } from '../../utils/toastHandler';
import Button from '../../components/ui/Button';
import { useOfflineManejos } from '../../hooks/useOfflineManejos';
import ProducerSendStatus from '../../components/ProducerSendStatus';
import { requestEditorExit } from '../../lib/editorExit';

export default function ProdutorDashboard() {
  const { profile, signOut, isLoading } = useAuth();
  const navigate = useNavigate();
  const records = useOfflineManejos();

  const handleLogout = async () => {
    try {
      await requestEditorExit(async commit => {
        const { error } = await signOut();
        if (error) throw error;
        commit(() => navigate('/login', { replace: true }));
      });
    } catch (err) {
      console.error('Erro ao sair:', err);
      notifyError('Não foi possível sair. Tente novamente.');
    }
  };

  if (isLoading) {
    return (
      <div
        className="flex min-h-[60vh] items-center justify-center"
        role="status"
        aria-label="Carregando painel do produtor"
      >
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] min-w-0 max-w-md flex-col py-6 sm:py-8">
      <header className="mb-auto pt-2 sm:pt-4">
        <h1 className="mt-1 break-words font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          Olá, {profile?.nome || 'Produtor'}
        </h1>
      </header>

      <div className="my-auto flex flex-col gap-4 py-10 sm:py-12">
        <Button
          type="button"
          onClick={() => navigate('/produtor/scanner')}
          aria-label="Registrar manejo"
          className="min-h-[56px] w-full gap-3 px-6 py-5 text-lg shadow-sm"
        >
          <QrCode className="h-6 w-6 flex-shrink-0" aria-hidden="true" />
          Registrar manejo
        </Button>
        <p className="text-sm text-text-muted">Leia o QR da colmeia, preencha o manejo e confira a confirmação do envio.</p>
        <ProducerSendStatus records={records} />
        <Button type="button" variant="secondary" className="min-h-[52px] w-full" onClick={() => navigate('/produtor/registros')}>Registros neste aparelho</Button>
      </div>

      <footer className="mt-auto pb-2 sm:pb-4">
        <Button
          type="button"
          variant="ghost"
          onClick={handleLogout}
          aria-label="Sair do sistema"
          className="w-full text-text-muted hover:text-text"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sair do Sistema
        </Button>
      </footer>
    </div>
  );
}
