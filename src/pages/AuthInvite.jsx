import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import {
  clearPendingInviteFlow,
  isPendingInviteSession,
  supabase,
  updatePassword,
} from '../lib/supabase';
import { notifyError, notifySuccess } from '../utils/toastHandler';

export default function AuthInvite() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState('checking');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;

    const applySession = (session) => {
      if (!mounted) return;
      setStatus(isPendingInviteSession(session) ? 'ready' : 'invalid');
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    supabase.auth
      .getSession()
      .then(({ data: { session }, error: sessionError }) => {
        if (sessionError) throw sessionError;
        applySession(session);
      })
      .catch((sessionError) => {
        console.error('Erro ao validar sessão de convite:', sessionError);
        if (mounted) setStatus('invalid');
      });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setIsSubmitting(true);

    try {
      await updatePassword(password);
      clearPendingInviteFlow();
      setStatus('success');
      notifySuccess('Senha definida com sucesso!');
      navigate('/cliente', { replace: true });
    } catch (submitError) {
      const message = submitError?.message || 'Não foi possível definir sua senha.';
      setError(message);
      notifyError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === 'checking') {
    return (
      <AuthShell>
        <div
          className="flex min-h-40 flex-col items-center justify-center gap-4 text-text-muted"
          role="status"
          aria-live="polite"
        >
          <span
            className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"
            aria-hidden="true"
          />
          <span className="text-sm font-medium">Validando convite...</span>
        </div>
      </AuthShell>
    );
  }

  if (status === 'invalid') {
    return (
      <AuthShell>
        <div className="text-center" role="alert">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-red-600" aria-hidden="true" />
          <h1 className="font-display text-xl font-semibold text-text sm:text-2xl">
            Convite inválido ou expirado
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Solicite ao administrador um novo convite para acessar o sistema.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Ir para o login
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (status === 'success') {
    return (
      <AuthShell>
        <div className="text-center" role="status">
          <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-brand-medium" aria-hidden="true" />
          <h1 className="font-display text-xl font-semibold text-text sm:text-2xl">
            Acesso preparado
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Sua senha foi definida. Estamos abrindo sua área cliente.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="mb-7">
        <p className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Primeiro acesso
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          Defina sua senha
        </h1>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          Conclua o convite para acessar sua organização cliente.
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
          <label htmlFor="invite-password" className="mb-1.5 block text-sm font-semibold text-text">
            Nova senha
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              id="invite-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              autoComplete="new-password"
              className="min-h-12 w-full rounded-xl border border-border/50 bg-surface py-3 pl-11 pr-4 text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/60 focus:border-primary focus:ring-2 focus:ring-focus/20 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-muted disabled:opacity-70"
              placeholder="••••••••"
              minLength={6}
              required
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="invite-confirm-password"
            className="mb-1.5 block text-sm font-semibold text-text"
          >
            Confirmar senha
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              id="invite-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={isSubmitting}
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
          disabled={isSubmitting}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <span
                className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"
                aria-hidden="true"
              />
              Salvando...
            </>
          ) : (
            'Definir senha e continuar'
          )}
        </button>
      </form>
    </AuthShell>
  );
}
