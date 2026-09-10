import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import EmptyState from '../../components/EmptyState';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function PainelEmpresa() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [colmeias, setColmeias] = useState([]);
  const [manejos, setManejos] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!profile?.id) return;
    fetchDados(profile.id);
  }, [profile?.id]);

  const fetchDados = async (empresaId) => {
    try {
      setLoading(true);
      setError(null);

      const [{ data: colmeiasData, error: colmeiasError }, { data: manejosData, error: manejosError }] =
        await Promise.all([
          supabase
            .from('colmeias')
            .select('id,identificador,status,created_at')
            .eq('empresa_dona_id', empresaId),
          supabase
            .from('manejos')
            .select('id,colmeia_id,saude,alimento,postura,latitude,longitude,observacoes,created_at,colmeias!inner(identificador,empresa_dona_id)')
            .eq('colmeias.empresa_dona_id', empresaId)
            .order('created_at', { ascending: false })
            .limit(15),
        ]);

      if (colmeiasError) throw colmeiasError;
      if (manejosError) throw manejosError;

      setColmeias(colmeiasData || []);
      setManejos(manejosData || []);
    } catch (err) {
      console.error('Erro ao buscar dados do Painel da Empresa:', err.message);
      setError(err.message || 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  };

  const metricas = useMemo(() => {
    const total = colmeias.length;
    const ativas = colmeias.filter((col) => col.status === 'ativa').length;
    const manutencao = colmeias.filter((col) => col.status === 'manutencao').length;
    const inativas = colmeias.filter((col) => col.status === 'inativa').length;

    return { total, ativas, manutencao, inativas };
  }, [colmeias]);

  const statusData = useMemo(
    () => [
      { name: 'Ativas', value: metricas.ativas },
      { name: 'Manutenção', value: metricas.manutencao },
      { name: 'Inativas', value: metricas.inativas },
    ],
    [metricas]
  );

  const trendData = useMemo(() => {
    const today = new Date();
    const last7 = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      return { label: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), value: 0 };
    });

    manejos.forEach((manejo) => {
      const created = new Date(manejo.created_at);
      const label = created.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      const target = last7.find((item) => item.label === label);
      if (target) target.value += 1;
    });

    return last7;
  }, [manejos]);

  const novidades = useMemo(() => manejos.slice(0, 5), [manejos]);

  return (
    <div className="min-w-0 max-w-full p-4 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Painel da Empresa</h1>
          <p className="text-sm text-slate-500 mt-1">Métricas de operação e saúde das colmeias.</p>
        </div>
        <div className="rounded-2xl bg-slate-900 px-5 py-4 text-white shadow-lg">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Atualização</p>
          <p className="mt-2 text-xl font-semibold">{loading ? 'Carregando...' : 'Dados em tempo real'}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-100 p-4 text-rose-700 mb-6">Erro ao carregar dados: {error}</div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4 mb-8">
        <div className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Total de Colmeias</p>
          <p className="mt-4 text-3xl font-bold text-slate-900">{loading ? '...' : metricas.total}</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Colmeias Ativas</p>
          <p className="mt-4 text-3xl font-bold text-emerald-600">{loading ? '...' : metricas.ativas}</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Em Manutenção</p>
          <p className="mt-4 text-3xl font-bold text-amber-600">{loading ? '...' : metricas.manutencao}</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-sm font-medium text-slate-500">Inativas</p>
          <p className="mt-4 text-3xl font-bold text-slate-900">{loading ? '...' : metricas.inativas}</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2 mb-8">
        <section className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Status das Colmeias</h2>
              <p className="text-sm text-slate-500">Distribuição por status operacional.</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} />
                <YAxis tick={{ fill: '#475569', fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="value" name="Colmeias" fill="#2563EB" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Manejos nos Últimos 7 dias</h2>
              <p className="text-sm text-slate-500">Volume de registros de campo por dia.</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 12 }} />
                <YAxis tick={{ fill: '#475569', fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="value" name="Manejos" stroke="#047857" fillOpacity={1} fill="url(#colorTrend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Últimos Manejos</h2>
            <p className="text-sm text-slate-500">Registros de campo mais recentes para o seu negócio.</p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-slate-200 rounded"></div>
            <div className="h-4 bg-slate-200 rounded"></div>
            <div className="h-4 bg-slate-200 rounded"></div>
          </div>
        ) : novidades.length === 0 ? (
          <EmptyState
            icon={Inbox}
            subtitle="Os registros de campo aparecerão aqui quando forem feitos."
          />
        ) : (
          <div className="grid gap-4">
            {novidades.map((manejo) => (
              <div key={manejo.id} className="rounded-3xl border border-slate-200 p-4 bg-slate-50">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Colmeia</p>
                    <Link
                      to={`/empresa/colmeias/${manejo.colmeia_id}`}
                      className="font-semibold text-blue-600 hover:underline hover:text-blue-800 cursor-pointer transition"
                    >
                      {manejo.colmeias?.identificador || manejo.colmeia_id.split('-')[0]}
                    </Link>
                  </div>
                  <p className="text-sm text-slate-500">
                    {new Date(manejo.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white p-3 shadow-sm border border-slate-200">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Saúde</p>
                    <p className="mt-2 font-semibold text-slate-900">{manejo.saude || 'N/A'}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-3 shadow-sm border border-slate-200">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Alimento</p>
                    <p className="mt-2 font-semibold text-slate-900">{manejo.alimento || 'N/A'}</p>
                  </div>
                  <div className="rounded-2xl bg-white p-3 shadow-sm border border-slate-200">
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Postura</p>
                    <p className="mt-2 font-semibold text-slate-900">{manejo.postura || 'N/A'}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
