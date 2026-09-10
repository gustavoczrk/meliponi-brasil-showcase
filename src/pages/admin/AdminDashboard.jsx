import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Building } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import EmptyState from '../../components/EmptyState';
import MapaGlobal from '../../components/MapaGlobal';
import heroBackground from '../../assets/backgrounds/background-dark-01.webp';

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [empresas, setEmpresas] = useState([]);
  const [colmeias, setColmeias] = useState([]);

  useEffect(() => {
    fetchDados();
  }, []);

  const fetchDados = async () => {
    try {
      setLoading(true);
      setError(null);

      const [{ data: empresasData, error: empresasError }, { data: colmeiasData, error: colmeiasError }] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('id, nome, email, created_at')
            .eq('role', 'empresa')
            .order('nome', { ascending: true }),
          supabase
            .from('colmeias')
            .select('id, empresa_dona_id, status'),
        ]);

      if (empresasError) throw empresasError;
      if (colmeiasError) throw colmeiasError;

      setEmpresas(empresasData || []);
      setColmeias(colmeiasData || []);
    } catch (err) {
      console.error('Erro ao buscar dados do Dashboard Admin:', err.message);
      setError(err.message || 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  };

  const metricas = useMemo(() => {
    const totalEmpresas = empresas.length;
    const totalColmeias = colmeias.length;
    const colmeiasAtivas = colmeias.filter((col) => col.status === 'ativa').length;

    return { totalEmpresas, totalColmeias, colmeiasAtivas };
  }, [empresas, colmeias]);

  const colmeiasPorEmpresa = useMemo(() => {
    const map = {};
    colmeias.forEach((col) => {
      if (!col.empresa_dona_id) return;
      map[col.empresa_dona_id] = (map[col.empresa_dona_id] || 0) + 1;
    });
    return map;
  }, [colmeias]);

  return (
    <div className="atlas-container min-w-0 space-y-10 sm:space-y-12">
      <div className="space-y-6 sm:space-y-8">
        <section
          className="relative isolate overflow-hidden rounded-xl bg-brand-deep bg-cover bg-center bg-no-repeat text-white min-[1200px]:min-h-[240px]"
          style={{ backgroundImage: `url(${heroBackground})` }}
          aria-labelledby="admin-dashboard-title"
        >
          <div className="absolute inset-0 bg-linear-to-r from-brand-deep via-brand-deep/90 to-brand-deep/35" aria-hidden="true" />
          <div className="relative flex h-full flex-col justify-between gap-8 px-5 py-6 sm:px-8 sm:py-8 min-[1200px]:min-h-[240px] min-[1200px]:flex-row min-[1200px]:items-end min-[1200px]:px-10 min-[1200px]:py-9">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">Visão de rede</p>
              <h1 id="admin-dashboard-title" className="mt-4 font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                Dashboard do Super Admin
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/85">
                Panorama das empresas parceiras, colmeias e registros de campo em toda a operação.
              </p>
            </div>

            <div className="shrink-0 border-t border-white/25 pt-4 min-[1200px]:border-l min-[1200px]:border-t-0 min-[1200px]:pl-6 min-[1200px]:pt-0" aria-live="polite">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-light">
                <span className="h-2 w-2 shrink-0 rounded-full bg-brand-amber" aria-hidden="true" />
                Atualização
              </div>
              <p className="mt-2 text-sm font-semibold leading-6">
                {loading ? 'Carregando dados...' : 'Dados em tempo real'}
              </p>
            </div>
          </div>
        </section>

        {error && (
          <div className="border-l-4 border-danger bg-danger-soft px-4 py-3 text-sm text-danger-foreground [overflow-wrap:anywhere]" role="alert">
            Erro ao carregar dados: {error}
          </div>
        )}

        <dl className="grid gap-3 sm:grid-cols-3 sm:gap-4 lg:gap-6">
          <div className="rounded-xl border border-border/50 bg-surface px-5 py-5 sm:px-6 sm:py-6">
            <span className="mb-5 block h-0.5 w-8 bg-brand-amber" aria-hidden="true" />
            <dt className="text-sm font-medium leading-5 text-text-muted">Empresas parceiras</dt>
            <dd className="mt-3 text-4xl font-semibold tabular-nums tracking-tight text-text">
              {loading ? '...' : metricas.totalEmpresas}
            </dd>
          </div>
          <div className="rounded-xl border border-border/50 bg-surface px-5 py-5 sm:px-6 sm:py-6">
            <span className="mb-5 block h-0.5 w-8 bg-brand-amber" aria-hidden="true" />
            <dt className="text-sm font-medium leading-5 text-text-muted">Colmeias no sistema</dt>
            <dd className="mt-3 text-4xl font-semibold tabular-nums tracking-tight text-text">
              {loading ? '...' : metricas.totalColmeias}
            </dd>
          </div>
          <div className="rounded-xl border border-border/50 bg-surface px-5 py-5 sm:px-6 sm:py-6">
            <span className="mb-5 block h-0.5 w-8 bg-brand-amber" aria-hidden="true" />
            <dt className="text-sm font-medium leading-5 text-text-muted">Colmeias ativas</dt>
            <dd className="mt-3 text-4xl font-semibold tabular-nums tracking-tight text-success">
              {loading ? '...' : metricas.colmeiasAtivas}
            </dd>
          </div>
        </dl>
      </div>

      <div className="min-w-0">
        <MapaGlobal />
      </div>

      <section className="atlas-grid items-start" aria-labelledby="admin-partners-title">
        <div className="atlas-context min-w-0 border-t border-border/60 pt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Rede parceira</p>
          <h2 id="admin-partners-title" className="mt-3 font-display text-lg font-semibold text-text">Empresas cadastradas</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Instituições na plataforma e o volume atual de colmeias sob gestão.
          </p>
        </div>

        <div className="atlas-operation min-w-0 overflow-hidden rounded-xl border border-border/60 bg-surface px-5 sm:px-6">
          {loading ? (
            <div className="animate-pulse space-y-3 py-6">
              <div className="h-10 bg-surface-soft" />
              <div className="h-10 bg-surface-soft" />
              <div className="h-10 bg-surface-soft" />
            </div>
          ) : empresas.length === 0 ? (
            <EmptyState icon={Building} title="Nenhuma empresa cadastrada" />
          ) : (
            <table className="block w-full text-left text-sm sm:table sm:table-fixed" role="table">
              <caption className="sr-only">Empresas parceiras e quantidade de colmeias</caption>
              <thead className="sr-only sm:not-sr-only sm:table-header-group" role="rowgroup">
                <tr className="border-b border-border/40 text-text-muted" role="row">
                  <th scope="col" className="w-[30%] py-4 pr-4 font-medium">Nome da Instituição</th>
                  <th scope="col" className="w-[32%] py-4 pr-4 font-medium">E-mail</th>
                  <th scope="col" className="w-[18%] py-4 pr-4 font-medium">Cadastro</th>
                  <th scope="col" className="w-[20%] py-4 font-medium">Qtd. de Colmeias</th>
                </tr>
              </thead>
              <tbody className="block sm:table-row-group" role="rowgroup">
                {empresas.map((empresa) => (
                  <tr key={empresa.id} className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-border/30 py-4 last:border-b-0 sm:table-row sm:py-0" role="row">
                    <td className="col-span-2 min-w-0 font-semibold text-text [overflow-wrap:anywhere] sm:py-4 sm:pr-4" role="cell">{empresa.nome}</td>
                    <td className="col-span-2 min-w-0 text-text-muted [overflow-wrap:anywhere] sm:py-4 sm:pr-4" role="cell">
                      <span className="mb-1 block text-xs font-medium sm:hidden" aria-hidden="true">E-mail</span>
                      {empresa.email}
                    </td>
                    <td className="min-w-0 text-text-muted sm:py-4 sm:pr-4" role="cell">
                      <span className="mb-1 block text-xs font-medium sm:hidden" aria-hidden="true">Cadastro</span>
                      {empresa.created_at
                        ? new Date(empresa.created_at).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="min-w-0 sm:py-4" role="cell">
                      <span className="mb-1 block text-xs font-medium text-text-muted sm:hidden" aria-hidden="true">Qtd. de colmeias</span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text">
                          {colmeiasPorEmpresa[empresa.id] ?? 0}
                        </span>
                        <Link
                          to={`/admin/empresas/${empresa.id}/colmeias`}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-primary transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                          title="Ver colmeias"
                          aria-label={`Ver colmeias de ${empresa.nome}`}
                        >
                          <Box className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
