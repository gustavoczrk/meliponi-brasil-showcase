import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, AlertCircle } from 'lucide-react';
import { supabase, updatePassword } from '../lib/supabase';
import { notifyError, notifySuccess } from '../utils/toastHandler';
import AuthShell from '../components/AuthShell';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isRecoverySession, setIsRecoverySession] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let mounted = true;

    const checkRecovery = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!mounted) return;

        if (session) {
          setIsRecoverySession(true);
        }
      } catch (err) {
        console.error('Erro ao validar sessão de recuperação:', err);
      } finally {
        if (mounted) setCheckingSession(false);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || session) {
        setIsRecoverySession(true);
        setCheckingSession(false);
      }
    });

    checkRecovery();

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      await updatePassword(password);
      await supabase.auth.signOut();
      notifySuccess('Senha atualizada com sucesso! Faça login com a nova senha.');
      navigate('/login', { replace: true });
    } catch (err) {
      const msg = err.message || 'Não foi possível atualizar a senha.';
      setError(msg);
      notifyError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <AuthShell>
        <div className="flex min-h-40 flex-col items-center justify-center gap-4 text-text-muted" role="status" aria-live="polite">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
          <span className="text-sm font-medium">Validando link...</span>
        </div>
      </AuthShell>
    );
  }

  if (!isRecoverySession) {
    return (
      <AuthShell>
        <div className="text-center" role="alert">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-red-600" aria-hidden="true" />
          <h1 className="font-display text-xl font-semibold text-text sm:text-2xl">
            Link inválido ou expirado
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Solicite um novo link de recuperação de senha.
          </p>
          <Link
            to="/esqueci-senha"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Recuperar senha
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
        Nova senha
      </h1>
      <p className="mt-2 text-sm leading-6 text-text-muted">
        Defina uma nova senha para sua conta.
      </p>

      {error && (
        <div
          className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
          role="alert"
          aria-live="assertive"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-text">
            Nova senha
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              autoComplete="new-password"
              className="min-h-12 w-full rounded-xl border border-border/50 bg-surface py-3 pl-11 pr-4 text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/60 focus:border-primary focus:ring-2 focus:ring-focus/20 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-muted disabled:opacity-70"
              placeholder="••••••••"
              minLength={6}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-semibold text-text">
            Confirmar senha
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={loading}
              autoComplete="new-password"
              className="min-h-12 w-full rounded-xl border border-border/50 bg-surface py-3 pl-11 pr-4 text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/60 focus:border-primary focus:ring-2 focus:ring-focus/20 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-muted disabled:opacity-70"
              placeholder="••••••••"
              minLength={6}
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
              Salvando...
            </>
          ) : (
            'Salvar nova senha'
          )}
        </button>
      </form>
    </AuthShell>
  );
}
