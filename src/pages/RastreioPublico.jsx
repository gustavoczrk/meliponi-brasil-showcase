import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Leaf, Calendar, Activity, AlertCircle } from 'lucide-react';
import { fetchRastreioPublico } from '../lib/supabase';
import logoDeep from '../assets/logos/MELIPONI-LOGO-HORIZONTAL-DEEP-GREEN-CENTRALIZADA@4x-8.png';
import heroBackground from '../assets/backgrounds/background-dark-01.webp';
import Badge from '../components/ui/Badge';

const STATUS_LABELS = {
  ativa: { label: 'Ativa', variant: 'success' },
  manutencao: { label: 'Em manutenção', variant: 'warning' },
  inativa: { label: 'Inativa', variant: 'neutral' },
};

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function TrackingHeader() {
  return (
    <header className="bg-surface-soft text-text">
      <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex h-12 min-w-0 items-center overflow-hidden">
          <img
            src={logoDeep}
            alt="Meliponi Brasil"
            className="w-36 max-w-none sm:w-40"
          />
        </div>
        <span className="shrink-0 text-right text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-muted">
          Rastreabilidade pública
        </span>
      </div>
    </header>
  );
}

export default function RastreioPublico() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await fetchRastreioPublico(id);
        setData(result);
      } catch (err) {
        console.error('Erro ao carregar rastreio:', err);
        setError(err.message || 'Colmeia não encontrada.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-soft">
        <TrackingHeader />
        <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12" role="status" aria-live="polite">
          <div className="flex flex-col items-center gap-4 text-text-muted">
            <span className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
            <span className="text-sm font-medium">Carregando rastreio...</span>
          </div>
        </main>
      </div>
    );
  }

  if (error || !data?.colmeia) {
    return (
      <div className="min-h-screen bg-surface-soft">
        <TrackingHeader />
        <main className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-12 text-center" role="alert">
          <div className="w-full max-w-md rounded-2xl border border-border/30 bg-surface p-6 shadow-sm sm:p-8">
            <AlertCircle className="mx-auto mb-4 h-12 w-12 text-amber-600" aria-hidden="true" />
            <h1 className="font-display text-xl font-semibold text-text sm:text-2xl">
              Colmeia não encontrada
            </h1>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              O código escaneado não corresponde a uma colmeia cadastrada no Meliponi Brasil.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Acessar o sistema
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const statusInfo = STATUS_LABELS[data.colmeia.status] || STATUS_LABELS.ativa;

  return (
    <div className="min-h-screen bg-surface-soft">
      <TrackingHeader />

      <main className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 sm:py-6">
        <section
          className="relative isolate overflow-hidden rounded-xl bg-brand-deep bg-cover bg-center text-white"
          style={{ backgroundImage: `url(${heroBackground})` }}
          aria-labelledby="rastreio-title"
        >
          <div
            className="absolute inset-0 bg-gradient-to-r from-brand-deep via-brand-deep/90 to-brand-deep/45"
            aria-hidden="true"
          />

          <div className="relative flex flex-col gap-6 px-5 py-6 sm:px-8 sm:py-7 min-[900px]:flex-row min-[900px]:items-end min-[900px]:justify-between min-[900px]:px-10 min-[900px]:py-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-light">
                Certificado de origem
              </p>
              <h1 id="rastreio-title" className="mt-2 break-words font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Colmeia {data.colmeia.identificador}
              </h1>
              <p className="mt-2 break-words text-sm leading-6 text-white/80">
                Operada por <strong className="text-white">{data.empresa?.nome || 'Meliponicultor parceiro'}</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2 min-[900px]:justify-end">
              <Badge variant={statusInfo.variant}>
                {statusInfo.label}
              </Badge>
              <Badge variant="neutral">
                {data.total_manejos} manejo{data.total_manejos !== 1 ? 's' : ''} registrado
                {data.total_manejos !== 1 ? 's' : ''}
              </Badge>
            </div>
          </div>
        </section>

        {data.ultimo_manejo ? (
          <section className="mt-8 rounded-xl border border-border/40 bg-surface p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3 text-text">
              <Activity className="h-5 w-5 shrink-0 text-brand-medium" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Última inspeção em campo</h2>
            </div>

            <div className="flex items-start gap-2 text-sm text-text-muted">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="break-words">{formatDate(data.ultimo_manejo.created_at)}</span>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
              <div className="border-t border-border/60 pt-3">
                <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">Saúde</dt>
                <dd className="mt-1 font-semibold text-text">{data.ultimo_manejo.saude}</dd>
              </div>
              <div className="border-t border-border/60 pt-3">
                <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">Alimento</dt>
                <dd className="mt-1 font-semibold text-text">{data.ultimo_manejo.alimento}</dd>
              </div>
              <div className="border-t border-border/60 pt-3">
                <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">Postura</dt>
                <dd className="mt-1 font-semibold text-text">{data.ultimo_manejo.postura}</dd>
              </div>
            </dl>
          </section>
        ) : (
          <div className="mt-8 rounded-xl border border-dashed border-border bg-surface p-6 text-center text-sm text-text-muted">
            Nenhuma inspeção registrada ainda para esta colmeia.
          </div>
        )}

        <footer className="mt-12 border-t border-border/60 py-8 text-center" aria-label="Informações institucionais">
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-sm leading-6 text-text-muted">
            <Leaf className="h-5 w-5 text-brand-medium" aria-hidden="true" />
            <p>
              Esta colmeia faz parte de uma rede monitorada de meliponicultura com registro digital de
              manejos em campo, garantindo transparência na cadeia de produção.
            </p>
          </div>
          <p className="mt-4 text-xs font-semibold text-text">
            Meliponi Brasil — Gestão e rastreabilidade de colmeias nativas
          </p>
        </footer>
      </main>
    </div>
  );
}
