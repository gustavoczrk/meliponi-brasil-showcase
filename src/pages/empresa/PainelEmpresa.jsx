import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { loadCompanyDashboard } from '../../lib/dashboardData';
import { useAuth } from '../../hooks/useAuth';
import EmptyState from '../../components/EmptyState';
import Card from '../../components/ui/Card';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const CHART_AXIS_TICK = {
  fill: 'var(--color-chart-axis)',
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
};

const CHART_AXIS_LINE = { stroke: 'var(--color-chart-grid)' };

const CHART_TOOLTIP_STYLE = {
  border: '1px solid var(--color-border)',
  borderRadius: '0.75rem',
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  boxShadow: 'var(--shadow-md)',
  fontFamily: 'var(--font-sans)',
  fontSize: '0.875rem',
};

const STATUS_CHART_COLORS = {
  Ativas: 'var(--color-success)',
  Manutenção: 'var(--color-warning)',
  Inativas: 'var(--color-neutral)',
};

export default function PainelEmpresa() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [metricas, setMetricas] = useState({ total: 0, ativas: 0, manutencao: 0, inativas: 0 });
  const [trendData, setTrendData] = useState([]);
  const [manejos, setManejos] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!profile?.id) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await loadCompanyDashboard(supabase, profile.id);
        if (!active) return;
        setMetricas(data.metricas);
        setTrendData(data.trendData);
        setManejos(data.manejos);
      } catch (err) {
        if (active) setError(err.message || 'Erro inesperado');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [profile?.id]);

  const statusData = useMemo(
    () => [
      { name: 'Ativas', value: metricas.ativas },
      { name: 'Manutenção', value: metricas.manutencao },
      { name: 'Inativas', value: metricas.inativas },
    ],
    [metricas]
  );

  const novidades = useMemo(() => manejos.slice(0, 5), [manejos]);

  return (
    <div className="min-w-0 max-w-full">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title font-display text-3xl font-semibold tracking-tight text-text">Painel da Empresa</h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">Métricas de operação e saúde das colmeias.</p>
        </div>
        <div className="rounded-2xl bg-brand-deep px-5 py-4 text-brand-light shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-brand-light">Atualização</p>
          <p className="mt-2 text-xl font-semibold">{loading ? 'Carregando...' : error ? 'Dados indisponíveis' : 'Dados carregados'}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-100 p-4 text-rose-700 mb-6">Erro ao carregar dados: {error}</div>
      )}

      <div className="mb-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5 sm:p-6">
          <p className="text-sm font-medium text-text-muted">Total de Colmeias</p>
          <p className="mt-4 text-3xl font-semibold text-text">{loading ? '...' : error ? '—' : metricas.total}</p>
        </Card>
        <Card className="p-5 sm:p-6">
          <p className="text-sm font-medium text-text-muted">Colmeias Ativas</p>
          <p className="mt-4 text-3xl font-bold text-success">{loading ? '...' : error ? '—' : metricas.ativas}</p>
        </Card>
        <Card className="p-5 sm:p-6">
          <p className="text-sm font-medium text-text-muted">Em Manutenção</p>
          <p className="mt-4 text-3xl font-bold text-warning">{loading ? '...' : error ? '—' : metricas.manutencao}</p>
        </Card>
        <Card className="p-5 sm:p-6">
          <p className="text-sm font-medium text-text-muted">Inativas</p>
          <p className="mt-4 text-3xl font-semibold text-neutral-foreground">{loading ? '...' : error ? '—' : metricas.inativas}</p>
        </Card>
      </div>

      {!loading && !error && <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-text">Status das Colmeias</h2>
              <p className="text-sm text-text-muted">Distribuição por status operacional.</p>
            </div>
          </div>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-chart-grid)" />
                <XAxis
                  dataKey="name"
                  tick={CHART_AXIS_TICK}
                  axisLine={CHART_AXIS_LINE}
                  tickLine={CHART_AXIS_LINE}
                />
                <YAxis
                  tick={CHART_AXIS_TICK}
                  axisLine={CHART_AXIS_LINE}
                  tickLine={CHART_AXIS_LINE}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={{ color: 'var(--color-text)', fontWeight: 600 }}
                  itemStyle={{ color: 'var(--color-text)' }}
                  cursor={{ fill: 'var(--color-surface-soft)' }}
                />
                <Legend wrapperStyle={{ color: 'var(--color-chart-axis)', fontSize: 12 }} />
                <Bar dataKey="value" name="Colmeias" fill="var(--color-chart-1)" radius={[10, 10, 0, 0]}>
                  {statusData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={STATUS_CHART_COLORS[entry.name] || 'var(--color-chart-1)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-text">Manejos nos Últimos 7 dias</h2>
              <p className="text-sm text-text-muted">Registros recebidos por dia, no fuso deste navegador. Hoje e seis dias anteriores.</p>
            </div>
          </div>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-chart-grid)" />
                <XAxis
                  dataKey="label"
                  tick={CHART_AXIS_TICK}
                  axisLine={CHART_AXIS_LINE}
                  tickLine={CHART_AXIS_LINE}
                />
                <YAxis
                  tick={CHART_AXIS_TICK}
                  axisLine={CHART_AXIS_LINE}
                  tickLine={CHART_AXIS_LINE}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelStyle={{ color: 'var(--color-text)', fontWeight: 600 }}
                  itemStyle={{ color: 'var(--color-text)' }}
                  cursor={{ stroke: 'var(--color-chart-grid)' }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name="Manejos"
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorTrend)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>}

      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-text">Últimos Manejos</h2>
            <p className="text-sm text-text-muted">Registros de campo mais recentes para o seu negócio.</p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 rounded bg-surface-soft"></div>
            <div className="h-4 rounded bg-surface-soft"></div>
            <div className="h-4 rounded bg-surface-soft"></div>
          </div>
        ) : error ? (
          <p role="status">Manejos indisponíveis. Recarregue a página para tentar novamente.</p>
        ) : novidades.length === 0 ? (
          <EmptyState
            icon={Inbox}
            subtitle="Os registros de campo aparecerão aqui quando forem feitos."
          />
        ) : (
          <div className="grid gap-4">
            {novidades.map((manejo) => (
              <div key={manejo.id} className="rounded-2xl border border-border/30 bg-surface-soft p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-text-muted">Colmeia</p>
                    <Link
                      to={`/empresa/colmeias/${manejo.colmeia_id}`}
                      className="font-semibold text-primary transition hover:underline hover:text-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {manejo.colmeias?.identificador || manejo.colmeia_id.split('-')[0]}
                    </Link>
                  </div>
                  <p className="text-sm text-text-muted">
                    {new Date(manejo.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-border/30 bg-surface p-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-text-muted">Saúde</p>
                    <p className="mt-2 font-semibold text-text">{manejo.saude || 'N/A'}</p>
                  </div>
                  <div className="rounded-2xl border border-border/30 bg-surface p-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-text-muted">Alimento</p>
                    <p className="mt-2 font-semibold text-text">{manejo.alimento || 'N/A'}</p>
                  </div>
                  <div className="rounded-2xl border border-border/30 bg-surface p-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-text-muted">Postura</p>
                    <p className="mt-2 font-semibold text-text">{manejo.postura || 'N/A'}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
