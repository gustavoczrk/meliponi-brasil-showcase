import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, AlertCircle, CheckCircle } from 'lucide-react';
import { requestPasswordReset } from '../lib/supabase';
import { notifyError } from '../utils/toastHandler';
import AuthShell from '../components/AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      const msg = err.message || 'Não foi possível enviar o e-mail de recuperação.';
      setError(msg);
      notifyError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <Link
        to="/login"
        className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar ao login
      </Link>

      <h1 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
        Recuperar senha
      </h1>
      <p className="mt-2 text-sm leading-6 text-text-muted">
        Informe seu e-mail corporativo. Enviaremos um link para redefinir sua senha.
      </p>

      {sent ? (
        <div
          className="mt-6 flex items-start gap-3 rounded-xl border border-brand-medium/40 bg-surface-soft p-4 text-primary"
          role="status"
          aria-live="polite"
        >
          <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand-medium" aria-hidden="true" />
          <p className="text-sm leading-6">
            Se o e-mail <strong>{email}</strong> estiver cadastrado, você receberá as instruções em
            instantes. Verifique também a caixa de spam.
          </p>
        </div>
      ) : (
        <>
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

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
                  Enviando...
                </>
              ) : (
                'Enviar link de recuperação'
              )}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
