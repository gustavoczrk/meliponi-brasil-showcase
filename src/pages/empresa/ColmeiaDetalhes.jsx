import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Download, QrCode } from 'lucide-react';
import { supabase, updateColmeiaStatus } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import 'leaflet/dist/leaflet.css';
import ManejoMapa from '../../components/ManejoMapa';
import QrCodeModal from '../../components/QrCodeModal';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import PublicRastreioButton from '../../components/PublicRastreioButton';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import heroBackground from '../../assets/backgrounds/background-dark-01.webp';
import { notifyError, notifySuccess } from '../../utils/toastHandler';
import ManejoTimeline from '../../components/ManejoTimeline';
import ColmeiaOrigem from '../../components/ColmeiaOrigem';
import { exportToCSV } from '../../utils/manejoCsv';

export default function ColmeiaDetalhes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [colmeia, setColmeia] = useState(null);
  const [manejos, setManejos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [qrCodeColmeia, setQrCodeColmeia] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const fetchColmeiaDetalhes = useCallback(async (empresaId) => {
    if (!id) return;

    try {
      setLoading(true);
      setError(null);

      const [{ data: colmeiaData, error: colmeiaError }, { data: manejosData, error: manejosError }] =
        await Promise.all([
          supabase.from('colmeias').select('*').eq('id', id).eq('empresa_dona_id', empresaId).single(),
          supabase.from('manejos').select('*, profiles(nome)').eq('colmeia_id', id).order('created_at', { ascending: false }).limit(20),
        ]);

      if (colmeiaError) throw colmeiaError;
      if (manejosError) throw manejosError;

      setColmeia(colmeiaData);
      setManejos(manejosData || []);
    } catch (err) {
      console.error('Erro ao carregar detalhes da colmeia:', err.message);
      setError(err.message || 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id || !profile?.id) return;
    fetchColmeiaDetalhes(profile.id);
  }, [id, profile?.id, fetchColmeiaDetalhes]);

  const handleStatusChange = async (newStatus) => {
    if (!profile?.id || !colmeia || colmeia.status === newStatus) return;

    try {
      setIsUpdatingStatus(true);
      await updateColmeiaStatus(colmeia.id, newStatus, profile.id);

      setColmeia((prev) => ({ ...prev, status: newStatus }));
      notifySuccess('Status atualizado com sucesso!');
    } catch (err) {
      console.error('Erro ao atualizar status:', err.message);
      notifyError('Erro ao atualizar status: ' + err.message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="min-w-0 max-w-full">
      <button
        type="button"
        onClick={() => navigate('/empresa/colmeias')}
        className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-0 py-1 text-sm font-medium text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Voltar para Colmeias
      </button>

      <section
        className="app-masthead relative isolate overflow-hidden rounded-xl bg-brand-deep bg-cover bg-center bg-no-repeat text-white"
        style={{ backgroundImage: `url(${heroBackground})` }}
        aria-labelledby="hive-details-title"
      >
        <div className="absolute inset-0 bg-linear-to-r from-brand-deep via-brand-deep/90 to-brand-deep/35" aria-hidden="true" />
        <div className="relative px-5 py-6 sm:px-8 sm:py-7 min-[1200px]:px-10 min-[1200px]:py-8">
          <div className="flex flex-col gap-6 min-[1200px]:flex-row min-[1200px]:items-end min-[1200px]:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">Operação de campo</p>
              <h1 id="hive-details-title" className="mt-3 font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                Detalhes da Colmeia
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/85">
                Timeline de manejos e informações de rastreabilidade.
              </p>
            </div>

            <div className="min-w-0 border-t border-white/25 pt-4 min-[1200px]:max-w-xs min-[1200px]:border-l min-[1200px]:border-t-0 min-[1200px]:pl-6 min-[1200px]:pt-0">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-light">Colmeia</p>
              <p className="mt-2 break-all font-display text-xl font-semibold tracking-tight text-white">
                {colmeia?.identificador || id || '—'}
              </p>
              {colmeia && (
                <div className="mt-3">
                  <ColmeiaStatusSelect
                    value={colmeia.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    disabled={isUpdatingStatus}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-white/20 pt-5">
            <PublicRastreioButton
              colmeiaId={colmeia?.id}
              disabled={!colmeia}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-light disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Button
              type="button"
              onClick={() => colmeia && setQrCodeColmeia(colmeia)}
              disabled={!colmeia}
              variant="secondary"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              Ver QR Code
            </Button>
            <Button
              type="button"
              onClick={() => exportToCSV(manejos, `relatorio_colmeia_${colmeia?.identificador || colmeia?.id || 'colmeia'}.csv`)}
              disabled={!manejos || manejos.length === 0}
              variant="primary"
              className="ring-1 ring-brand-light/70"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Exportar CSV ({manejos.length} registros, até 20 recentes)
            </Button>
          </div>
        </div>
      </section>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-100 bg-rose-50 p-4 text-rose-700">{error}</div>
      )}

      {loading ? (
        <Card className="mt-8 h-80 animate-pulse p-6" />
      ) : !colmeia ? (
        <Card className="mt-8 p-6 text-text-muted">
          Colmeia não encontrada.
        </Card>
      ) : (
        <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
          <section className="rounded-xl border border-border/40 bg-surface px-5 py-5 sm:px-6 sm:py-6">
            <div className="grid gap-5 sm:grid-cols-3 sm:gap-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Identificador</p>
                <p className="mt-3 break-all text-xl font-semibold tracking-tight text-text">{colmeia.identificador}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Status</p>
                <Badge
                  variant={
                    colmeia.status === 'ativa'
                      ? 'success'
                      : colmeia.status === 'manutencao'
                        ? 'warning'
                        : 'neutral'
                  }
                  className="mt-3"
                >
                  {colmeia.status === 'ativa' ? 'Ativa' : colmeia.status === 'manutencao' ? 'Em Manutenção' : colmeia.status === 'inativa' ? 'Inativa' : 'Sem status'}
                </Badge>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Criada em</p>
                <p className="mt-3 text-lg font-semibold text-text">{new Date(colmeia.created_at).toLocaleDateString('pt-BR')}</p>
              </div>
            </div>
          </section>

          <ColmeiaOrigem colmeia={colmeia} basePath="/empresa/colmeias" />
          <ManejoMapa manejos={manejos} />

          <ManejoTimeline manejos={manejos} />
        </div>
      )}

      <QrCodeModal colmeia={qrCodeColmeia} onClose={() => setQrCodeColmeia(null)} />
    </div>
  );
}
