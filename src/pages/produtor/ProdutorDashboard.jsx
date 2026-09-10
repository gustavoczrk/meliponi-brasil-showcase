import { useNavigate } from 'react-router-dom';
import { QrCode, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { notifyError } from '../../utils/toastHandler';

export default function ProdutorDashboard() {
  const { profile, signOut, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Erro ao sair:', err);
      notifyError('Não foi possível sair. Tente novamente.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] min-w-0 max-w-md flex-col px-4 py-6 sm:py-8">
      <header className="mb-auto pt-2 sm:pt-4">
        <p className="text-sm font-medium uppercase tracking-wider text-slate-500">Bem-vindo</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
          Olá, {profile?.nome || 'Produtor'}
        </h1>
      </header>

      <div className="my-auto flex flex-col gap-4 py-10 sm:py-12">
        <button
          type="button"
          onClick={() => navigate('/produtor/scanner')}
          aria-label="Iniciar novo manejo"
          className="flex w-full min-h-[56px] items-center justify-center gap-3 rounded-xl bg-emerald-600 px-6 py-5 text-lg font-semibold text-white shadow-lg transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 cursor-pointer"
        >
          <QrCode className="h-6 w-6 flex-shrink-0" />
          Iniciar Novo Manejo
        </button>
      </div>

      <footer className="mt-auto pb-2 sm:pb-4">
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sair do sistema"
          className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sair do Sistema
        </button>
      </footer>
    </div>
  );
}
