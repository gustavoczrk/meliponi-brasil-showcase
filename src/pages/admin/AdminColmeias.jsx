import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowUpRight, Box, ChevronLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import EmptyState from '../../components/EmptyState';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import PageHeader from '../../components/ui/PageHeader';
import { notifyError } from '../../utils/toastHandler';

export default function AdminColmeias() {
  const { empresa_id } = useParams();
  const navigate = useNavigate();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const [colmeias, setColmeias] = useState([]);
  const [empresaNome, setEmpresaNome] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !empresa_id) return;
    fetchDados(empresa_id);
  }, [authLoading, isAuthenticated, empresa_id]);

  const fetchDados = async (empresaId) => {
    try {
      setLoading(true);
      setError(null);

      const { data: colmeiasData, error: colmeiasError } = await supabase
        .from('colmeias')
        .select('*')
        .eq('empresa_dona_id', empresaId)
        .order('created_at', { ascending: false });

      if (colmeiasError) throw colmeiasError;

      const { data: empresaData, error: empresaError } = await supabase
        .from('profiles')
        .select('nome')
        .eq('id', empresaId)
        .eq('role', 'empresa')
        .maybeSingle();

      if (empresaError) throw empresaError;

      setColmeias(colmeiasData || []);
      setEmpresaNome(empresaData?.nome || 'Empresa');
    } catch (err) {
      console.error('Erro ao buscar colmeias:', err.message);
      setError(err.message || 'Erro inesperado');
      notifyError('Erro ao carregar colmeias: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="company-hives-page operation-page operation-page--catalog mx-auto min-w-0">
      <Button type="button" variant="ghost" onClick={() => navigate('/admin/gestao')} className="company-hives-back mb-4 px-0 py-1 text-sm font-medium">
        <ChevronLeft size={16} aria-hidden="true" />
        Voltar para Empresas parceiras
      </Button>

      <PageHeader eyebrow="Gestão de colmeias" title="Colmeias da empresa" description="Visualização somente leitura das colmeias desta empresa.">
        <div className="company-hives-context">
          <p className="text-xs font-medium text-brand-light">Empresa</p>
          <p className="mt-2 text-base font-semibold leading-7">{empresaNome}</p>
        </div>
      </PageHeader>

      <section className="company-hives-section" aria-labelledby="company-hives-title">
        <h2 id="company-hives-title" className="mb-5 text-base font-semibold text-text">Colmeias cadastradas</h2>
        {loading ? (
          <Card className="company-hives-surface p-6" role="status" aria-busy="true">
            <p className="text-sm text-text-muted">Carregando...</p>
            <div className="mt-5 space-y-4 motion-safe:animate-pulse" aria-hidden="true">
              <div className="h-6 w-2/3 bg-surface-soft" />
              <div className="h-6 w-1/2 bg-surface-soft" />
              <div className="h-6 w-3/4 bg-surface-soft" />
            </div>
          </Card>
        ) : error ? (
          <Card className="company-hives-surface company-hives-error p-5" role="alert">
            <p className="font-medium text-danger">Erro ao carregar dados: {error}</p>
            <p className="mt-2 text-sm leading-6 text-text-muted">Não foi possível carregar as colmeias. Tente recarregar a página.</p>
          </Card>
        ) : colmeias.length === 0 ? (
          <Card className="company-hives-surface">
            <EmptyState icon={Box} subtitle="Esta empresa ainda não possui colmeias cadastradas." />
          </Card>
        ) : (
          <Card className="company-hives-surface">
            <div className="company-hives-columns text-xs font-medium uppercase tracking-wide text-text-muted" aria-hidden="true">
              <span>Identificador</span><span>Status</span><span className="text-right">Ações</span>
            </div>
            {colmeias.map((colmeia) => (
              <article key={colmeia.id} className="company-hives-row" aria-labelledby={'company-hive-' + colmeia.id}>
                <div className="company-hives-identity flex min-w-0 items-start gap-3">
                  <Box className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <h3 id={'company-hive-' + colmeia.id} className="min-w-0 text-sm font-semibold leading-6 text-text">{colmeia.identificador}</h3>
                </div>
                <div className="company-hives-status min-w-0">
                  <ColmeiaStatusSelect value={colmeia.status} onChange={() => {}} disabled />
                </div>
                <Link to={'/admin/colmeias/' + colmeia.id} state={{ empresaId: empresa_id }} aria-label={'Ver Detalhes de ' + colmeia.identificador} className="company-hives-detail inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  Ver Detalhes
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
