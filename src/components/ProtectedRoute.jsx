import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { notifyError } from '../utils/toastHandler';

export default function ProtectedRoute({ allowedRoles = [] }) {
  const { isLoading, isAuthenticated, role, isProdutorVinculado, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isProdutorRoute = allowedRoles.length === 1 && allowedRoles[0] === 'produtor';

  const handleSignOut = async () => {
    try {
      setIsSigningOut(true);
      await signOut();
    } catch (err) {
      console.error('Erro ao sair:', err);
      notifyError('Não foi possível sair. Tente novamente.');
      setIsSigningOut(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></span>
      </div>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to="/login" replace />;
  }

  if (isProdutorRoute && role === 'produtor' && !isProdutorVinculado) {
    if (!isSigningOut) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-semibold text-slate-900">Acesso revogado</h1>
            <p className="mt-3 text-sm text-slate-600">
              Sua conta não está vinculada a nenhuma operação. Entre em contato com a empresa
              responsável ou saia do sistema.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-6 inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-900"
            >
              <LogOut className="h-4 w-4" />
              Sair do sistema
            </button>
          </div>
        </div>
      );
    }

    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}