import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Download, QrCode } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import 'leaflet/dist/leaflet.css';
import ManejoMapa from '../../components/ManejoMapa';
import QrCodeModal from '../../components/QrCodeModal';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import EmptyState from '../../components/EmptyState';
import PublicRastreioButton from '../../components/PublicRastreioButton';

const ACTION_BTN_CLASS =
  'flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';

function exportToCSV(manejos, nomeArquivo) {
  if (!manejos || !manejos.length) return;
  const headers = [
    'Data do Manejo',
    'Produtor Responsável',
    'Status de Saúde',
    'Nível de Alimento',
    'Padrão de Postura',
    'Observações',
    'Latitude',
    'Longitude',
  ];
  const rows = manejos.map((manejo) => {
    const data = new Date(manejo.created_at).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const produtor = manejo.profiles?.nome || 'N/A';
    const saude = manejo.saude || 'N/A';
    const alimento = manejo.alimento || 'N/A';
    const postura = manejo.postura || 'N/A';
    const obs = `"${(manejo.observacoes || '').replace(/"/g, '""')}"`;
    const latitude = manejo.latitude ?? 'N/A';
    const longitude = manejo.longitude ?? 'N/A';
    return [data, produtor, saude, alimento, postura, obs, latitude, longitude].join(',');
  });
  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo.endsWith('.csv') ? nomeArquivo : `${nomeArquivo}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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

  return (
    <div className="min-w-0 max-w-full p-4 sm:p-6">
      <div className="mb-8">
        <button
          type="button"
          onClick={handleVoltar}
          className="mb-4 flex items-center gap-2 text-sm text-slate-500 transition-colors hover:text-slate-900"
        >
          <ChevronLeft size={16} />
          Voltar para Colmeias
        </button>

        <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Detalhes da Colmeia</h1>
            <p className="text-sm text-slate-500">Visualização somente leitura — timeline de manejos e rastreabilidade.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              className={`${ACTION_BTN_CLASS} cursor-pointer border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 focus:ring-emerald-500`}
            />
            <button
              type="button"
              onClick={() => colmeia && setQrCodeColmeia(colmeia)}
              disabled={!colmeia}
              className={`${ACTION_BTN_CLASS} cursor-pointer bg-slate-800 text-white hover:bg-slate-900 focus:ring-slate-600`}
            >
              <QrCode className="h-4 w-4" />
              Ver QR Code
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  manejos,
                  `relatorio_colmeia_${colmeia?.identificador || colmeia?.id || 'colmeia'}.csv`
                )
              }
              disabled={!manejos || manejos.length === 0}
              className={`${ACTION_BTN_CLASS} cursor-pointer bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500`}
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-100 bg-rose-50 p-4 text-rose-700">{error}</div>
      )}

      {manejosError && (
        <div className="mb-6 rounded-xl border border-amber-100 bg-amber-50 p-4 text-amber-800">
          Colmeia carregada, mas os manejos não puderam ser exibidos: {manejosError}
        </div>
      )}

      {loading ? (
        <div className="h-80 animate-pulse rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" />
      ) : !colmeia ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm">
          Colmeia não encontrada.
        </div>
      ) : (
        <div className="space-y-8">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <p className="text-sm text-slate-500">Identificador</p>
                <p className="mt-2 text-xl font-semibold text-slate-900">{colmeia.identificador}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Status</p>
                <p
                  className={`mt-2 text-sm font-semibold ${
                    colmeia.status === 'ativa'
                      ? 'text-emerald-600'
                      : colmeia.status === 'manutencao'
                        ? 'text-amber-500'
                        : 'text-slate-400'
                  }`}
                >
                  {colmeia.status === 'ativa'
                    ? 'Ativa'
                    : colmeia.status === 'manutencao'
                      ? 'Em Manutenção'
                      : colmeia.status === 'inativa'
                        ? 'Inativa'
                        : 'Sem status'}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Criada em</p>
                <p className="mt-2 text-slate-900">
                  {new Date(colmeia.created_at).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </div>
          </section>

          <ManejoMapa manejos={manejos} />

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Timeline de Manejos</h2>
                <p className="text-sm text-slate-500">Registros mais recentes feitos em campo.</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-600">
                {manejos.length} registro(s)
              </span>
            </div>

            {manejos.length === 0 ? (
              <EmptyState subtitle="Quando um produtor registrar um manejo, ele aparecerá nesta timeline." />
            ) : (
              <div className="space-y-4">
                {manejos.map((manejo) => (
                  <article
                    key={manejo.id}
                    className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm text-slate-500">Data do Manejo</p>
                        <p className="text-lg font-semibold text-slate-900">
                          {new Date(manejo.created_at).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">
                          Saúde: {manejo.saude || 'N/A'}
                        </span>
                        <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
                          Alimento: {manejo.alimento || 'N/A'}
                        </span>
                        <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-700">
                          Postura: {manejo.postura || 'N/A'}
                        </span>
                      </div>
                    </div>

                    {manejo.observacoes && (
                      <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
                        <p className="mb-2 text-sm font-medium text-slate-600">Observações</p>
                        <p className="text-slate-700">{manejo.observacoes}</p>
                      </div>
                    )}

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-3xl border border-slate-200 bg-white p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Latitude</p>
                        <p className="mt-2 text-slate-900">{manejo.latitude ?? 'N/A'}</p>
                      </div>
                      <div className="rounded-3xl border border-slate-200 bg-white p-4">
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Longitude</p>
                        <p className="mt-2 text-slate-900">{manejo.longitude ?? 'N/A'}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <QrCodeModal colmeia={qrCodeColmeia} onClose={() => setQrCodeColmeia(null)} />
    </div>
  );
}
