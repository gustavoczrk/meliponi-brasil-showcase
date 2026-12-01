import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Download, MapPin, QrCode } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import 'leaflet/dist/leaflet.css';
import ManejoMapa from '../../components/ManejoMapa';
import QrCodeModal from '../../components/QrCodeModal';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import PublicRastreioButton from '../../components/PublicRastreioButton';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import PageHeader from '../../components/ui/PageHeader';
import ManejoTimeline from '../../components/ManejoTimeline';
import ColmeiaOrigem from '../../components/ColmeiaOrigem';
import { exportToCSV } from '../../utils/manejoCsv';

export default function AdminColmeiaDetalhes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const [colmeia, setColmeia] = useState(null);
  const [manejos, setManejos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [manejosError, setManejosError] = useState(null);
  const [qrCodeColmeia, setQrCodeColmeia] = useState(null);

  const empresaIdFromState = location.state?.empresaId;

  const fetchColmeiaDetalhes = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError(null);
      setManejosError(null);

      const { data: colmeiaData, error: colmeiaError } = await supabase
        .from('colmeias')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (colmeiaError) throw colmeiaError;
      if (!colmeiaData) {
        setColmeia(null);
        setManejos([]);
        return;
      }

      setColmeia(colmeiaData);

      const { data: manejosData, error: manejosFetchError } = await supabase
        .from('manejos')
        .select('*, profiles!manejos_produtor_id_fkey(nome)')
        .eq('colmeia_id', id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (manejosFetchError) {
        const { data: manejosFallback, error: fallbackError } = await supabase
          .from('manejos')
          .select('*')
          .eq('colmeia_id', id)
          .order('created_at', { ascending: false })
          .limit(20);

        if (fallbackError) {
          setManejosError(fallbackError.message);
          setManejos([]);
        } else {
          setManejos(manejosFallback || []);
        }
      } else {
        setManejos(manejosData || []);
      }
    } catch (err) {
      console.error('Erro ao carregar detalhes da colmeia:', err.message);
      setError(err.message || 'Erro inesperado');
      setColmeia(null);
      setManejos([]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !id) return;
    fetchColmeiaDetalhes();
  }, [authLoading, isAuthenticated, id, fetchColmeiaDetalhes]);

  const handleVoltar = () => {
    const empresaId = colmeia?.empresa_dona_id || empresaIdFromState;
    if (empresaId) {
      navigate(`/admin/empresas/${empresaId}/colmeias`);
      return;
    }
    navigate('/admin/gestao');
  };

  const qrScopeRef = useRef(null);

  useEffect(() => {
    if (!qrCodeColmeia) return;
    const trigger = document.activeElement;
    const dialog = qrScopeRef.current?.querySelector('[role="dialog"]');
    if (!dialog) return;
    const buttons = () => [...dialog.querySelectorAll('button:not(:disabled)')];
    buttons()[0]?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setQrCodeColmeia(null);
      }
      if (event.key !== 'Tab') return;
      const controls = buttons();
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (trigger?.isConnected) trigger.focus();
    };
  }, [qrCodeColmeia]);


  return (
    <div className="hive-detail-page operation-page mx-auto min-w-0">
      <div inert={qrCodeColmeia ? true : undefined}>
        <Button type="button" variant="ghost" onClick={handleVoltar} className="hive-detail-back mb-4 px-0 py-1 text-sm font-medium">
          <ChevronLeft size={16} aria-hidden="true" />
          Voltar para Colmeias
        </Button>

        <PageHeader
          eyebrow="Detalhes da Colmeia"
          title={!loading && colmeia ? <><span className="sr-only">Identificador: </span>{colmeia.identificador}</> : 'Detalhes da Colmeia'}
          description="Visualização somente leitura — timeline de manejos e rastreabilidade."
        >
          {!loading && colmeia && (
            <div className="hive-detail-context">
              <p className="text-xs font-medium text-brand-light">Status</p>
                              <Badge
                  variant={
                    colmeia.status === 'ativa'
                      ? 'success'
                      : colmeia.status === 'manutencao'
                        ? 'warning'
                        : 'neutral'
                  }
                  className="mt-2"
                >
                  {colmeia.status === 'ativa'
                    ? 'Ativa'
                    : colmeia.status === 'manutencao'
                      ? 'Em Manutenção'
                      : colmeia.status === 'inativa'
                        ? 'Inativa'
                        : 'Sem status'}
                </Badge>
              <p className="mt-5 text-xs font-medium text-brand-light">Criada em</p>
              <p className="mt-2 text-sm text-white">{new Date(colmeia.created_at).toLocaleDateString('pt-BR')}</p>
            </div>
          )}
        </PageHeader>

        <section className="hive-detail-tools" aria-labelledby="hive-detail-tools-title">
          <Card className="hive-detail-surface">
            <h2 id="hive-detail-tools-title" className="px-5 pt-5 text-sm font-semibold text-text">Consulta e exportação</h2>
            <div className="hive-detail-actions">
            <Link
              to={`/admin/propriedades?colmeia=${encodeURIComponent(id)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Ver alocação física
            </Link>
            {colmeia && (
              <ColmeiaStatusSelect
                value={colmeia.status}
                onChange={() => {}}
                disabled
              />
            )}
            <PublicRastreioButton
              colmeiaId={colmeia?.id}
              disabled={!colmeia}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface-soft px-4 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-brand-light/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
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
              onClick={() =>
                exportToCSV(
                  manejos,
                  `relatorio_colmeia_${colmeia?.identificador || colmeia?.id || 'colmeia'}.csv`
                )
              }
              disabled={!manejos || manejos.length === 0}
              variant="primary"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Exportar CSV ({manejos.length} registros, até 20 recentes)
            </Button>
            </div>
          </Card>
        </section>

        {error && <div className="hive-detail-feedback hive-detail-error" role="alert">{error}</div>}
        {manejosError && (
          <div className="hive-detail-feedback hive-detail-warning" role="alert">
            Colmeia carregada, mas os manejos não puderam ser exibidos: {manejosError}
          </div>
        )}

        {loading ? (
          <Card className="hive-detail-surface mt-6 p-6" role="status" aria-busy="true">
            <p className="text-sm text-text-muted">Carregando...</p>
            <div className="mt-5 h-64 bg-surface-soft motion-safe:animate-pulse" aria-hidden="true" />
          </Card>
        ) : !colmeia ? (
          <Card className="hive-detail-surface mt-6 p-6 text-text-muted" role="status">Colmeia não encontrada.</Card>
        ) : (
          <div className="hive-detail-content">
            <ColmeiaOrigem colmeia={colmeia} basePath="/admin/colmeias" />
            <div className="hive-detail-map"><ManejoMapa manejos={manejos} /></div>
          <ManejoTimeline manejos={manejos} />
          </div>
        )}
      </div>
      <div ref={qrScopeRef} className="hive-detail-qr">
        <QrCodeModal colmeia={qrCodeColmeia} onClose={() => setQrCodeColmeia(null)} />
      </div>
    </div>
  );
}
