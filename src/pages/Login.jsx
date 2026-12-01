import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Mail, Lock, LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { notifyError, notifyLoading, dismissToast } from '../utils/toastHandler';
import AuthShell from '../components/AuthShell';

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
      <AuthShell>
        <div className="flex min-h-40 flex-col items-center justify-center gap-4 text-text-muted" role="status" aria-live="polite">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
          <span className="text-sm font-medium">Preparando acesso...</span>
        </div>
      </AuthShell>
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
    <AuthShell>
      <div className="mb-7">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Acesso seguro
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          Bem-vindo de volta
        </h1>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          Entre com suas credenciais corporativas.
        </p>
      </div>

      {error && (
        <div
          className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
          role="alert"
          aria-live="assertive"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-text">
            E-mail corporativo
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              autoComplete="email"
              className="min-h-12 w-full rounded-xl border border-border/50 bg-surface py-3 pl-11 pr-4 text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/60 focus:border-primary focus:ring-2 focus:ring-focus/20 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-muted disabled:opacity-70"
              placeholder="usuario@example.test"
              required
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <label htmlFor="password" className="text-sm font-semibold text-text">
              Senha
            </label>
            <Link
              to="/esqueci-senha"
              className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Esqueci minha senha
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              autoComplete="current-password"
              className="min-h-12 w-full rounded-xl border border-border/50 bg-surface py-3 pl-11 pr-4 text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/60 focus:border-primary focus:ring-2 focus:ring-focus/20 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-muted disabled:opacity-70"
              placeholder="••••••••"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
              Autenticando...
            </>
          ) : (
            <>
              <LogIn className="h-5 w-5" aria-hidden="true" />
              Acessar painel
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
