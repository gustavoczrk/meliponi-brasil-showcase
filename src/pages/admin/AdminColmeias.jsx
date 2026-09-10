import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Box, ChevronLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import ColmeiaStatusSelect from '../../components/ColmeiaStatusSelect';
import EmptyState from '../../components/EmptyState';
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
    <div className="min-w-0 max-w-full p-4 sm:p-6">
      <button
        type="button"
        onClick={() => navigate('/admin/gestao')}
        className="mb-4 flex items-center gap-2 text-sm text-slate-500 transition-colors hover:text-slate-900"
      >
        <ChevronLeft size={16} />
        Voltar para Gestão de Clientes
      </button>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Colmeias — {empresaNome}</h1>
        <p className="mt-1 text-sm text-slate-500">Visualização somente leitura das colmeias desta empresa.</p>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-100 bg-rose-50 p-4 text-rose-700">
          Erro ao carregar dados: {error}
        </div>
      )}

      {/* Visão Mobile — Cards */}
      <div className="grid gap-4 md:hidden">
        {loading ? (
          <div className="rounded-lg border bg-white p-6 text-center text-slate-500 shadow animate-pulse">
            Carregando...
          </div>
        ) : error ? null : colmeias.length === 0 ? (
          <div className="rounded-lg border bg-white shadow">
            <EmptyState
              icon={Box}
              subtitle="Esta empresa ainda não possui colmeias cadastradas."
            />
          </div>
        ) : (
          colmeias.map((colmeia) => (
            <article key={colmeia.id} className="rounded-lg border bg-white p-4 shadow">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-gray-900">{colmeia.identificador}</h3>
                <ColmeiaStatusSelect
                  value={colmeia.status}
                  onChange={() => {}}
                  disabled
                />
              </div>

              <div className="mt-4">
                <Link
                  to={`/admin/colmeias/${colmeia.id}`}
                  state={{ empresaId: empresa_id }}
                  className="block rounded border bg-slate-50 py-2 text-center text-sm font-medium text-blue-600 transition hover:bg-blue-50"
                >
                  Ver Detalhes
                </Link>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Visão Desktop — Tabela */}
      <div className="hidden min-w-0 max-w-full overflow-x-auto rounded-lg bg-white shadow md:block">
        <table className="min-w-[640px] w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Identificador
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan="3" className="px-6 py-4 text-center text-slate-500">
                  Carregando...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan="3" className="px-6 py-4 text-center text-rose-600">
                  Não foi possível carregar as colmeias. Tente recarregar a página.
                </td>
              </tr>
            ) : colmeias.length === 0 ? (
              <tr>
                <td colSpan="3" className="px-6 py-4">
                  <EmptyState
                    icon={Box}
                    subtitle="Esta empresa ainda não possui colmeias cadastradas."
                  />
                </td>
              </tr>
            ) : (
              colmeias.map((colmeia) => (
                <tr key={colmeia.id}>
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                    {colmeia.identificador}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                    <ColmeiaStatusSelect
                      value={colmeia.status}
                      onChange={() => {}}
                      disabled
                    />
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                    <Link
                      to={`/admin/colmeias/${colmeia.id}`}
                      state={{ empresaId: empresa_id }}
                      className="cursor-pointer rounded p-2 text-blue-600 transition hover:bg-blue-50 hover:text-blue-900"
                    >
                      Ver Detalhes
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
