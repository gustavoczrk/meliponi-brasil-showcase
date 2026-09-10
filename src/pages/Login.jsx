import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Mail, Lock, LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { notifyError, notifyLoading, dismissToast } from '../utils/toastHandler';

const ROLE_ROUTES = {
  admin: '/admin',
  empresa: '/empresa/painel',
  produtor: '/produtor',
  cliente: '/cliente',
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { signIn, isAuthenticated, role, isLoading: authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></span>
      </div>
    );
  }

  if (isAuthenticated && role) {
    return <Navigate to={ROLE_ROUTES[role] || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    let toastId = notifyLoading('Autenticando...');

    try {
      const profile = await signIn(email, password);
      dismissToast(toastId);
      navigate(ROLE_ROUTES[profile.role] || '/', { replace: true });
    } catch (err) {
      dismissToast(toastId);
      setLoading(false);
      const msg = err.message || 'Falha no login. Verifique suas credenciais.';
      setError(msg);
      notifyError(msg);
    }
  };

  return (
    <div className="flex min-h-screen w-full">
      {/* Lado esquerdo — branding (oculto no mobile) */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-950 to-slate-950 lg:flex lg:w-1/2">
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-12 text-center text-white">
          <h1 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
            Meliponi Brasil
          </h1>
          <p className="max-w-md text-lg text-emerald-100/90">
            Gestão inteligente para Meliponicultura — rastreabilidade, métricas ESG e impacto ambiental em um só lugar.
          </p>
        </div>
      </div>

      {/* Lado direito — formulário */}
      <div className="flex w-full items-center justify-center bg-white px-8 sm:px-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <h1 className="text-3xl font-bold text-slate-900">Meliponi Brasil</h1>
            <p className="mt-2 text-sm text-slate-600">Gestão inteligente para Meliponicultura</p>
          </div>

          <div className="mb-8 hidden lg:block">
            <h2 className="text-2xl font-bold text-slate-900">Bem-vindo de volta</h2>
            <p className="mt-2 text-sm text-slate-600">Entre com suas credenciais corporativas</p>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <span className="text-sm font-medium">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                E-mail corporativo
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                  <Mail className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-300 py-3 pl-11 pr-4 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:opacity-50"
                  placeholder="usuario@empresa.com.br"
                  required
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-semibold text-slate-700">
                  Senha
                </label>
                <Link
                  to="/esqueci-senha"
                  className="text-sm font-medium text-emerald-600 transition-colors hover:text-emerald-700"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-300 py-3 pl-11 pr-4 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:opacity-50"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
              ) : (
                <>
                  <LogIn className="h-5 w-5" />
                  Acessar Painel
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
