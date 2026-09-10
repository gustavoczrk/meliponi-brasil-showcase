import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  Loader2,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import { supabase } from '../../lib/supabase';
import { notifySuccess } from '../../utils/toastHandler';

const SELECT_CLASS =
  'block w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-50 disabled:opacity-50';

function sortMemberships(memberships) {
  return memberships.sort((a, b) =>
    (a.profile?.nome ?? '').localeCompare(b.profile?.nome ?? '', 'pt-BR', {
      sensitivity: 'base',
    })
  );
}

export default function AdminClienteUsuarios() {
  const { clienteId } = useParams();
  const [status, setStatus] = useState('loading');
  const [cliente, setCliente] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [eligibleProfiles, setEligibleProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [associationError, setAssociationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!clienteId) {
      setStatus('error');
      return;
    }

    setStatus('loading');
    setAssociationError('');

    try {
      const [clienteResult, membershipsResult, profilesResult, allMembershipsResult] =
        await Promise.all([
          supabase
            .from('clientes')
            .select('id, nome, ativo')
            .eq('id', clienteId)
            .maybeSingle(),
          supabase
            .from('cliente_usuarios')
            .select(
              'profile_id, profile:profiles!cliente_usuarios_profile_id_fkey(nome, email)'
            )
            .eq('cliente_id', clienteId),
          supabase
            .from('profiles')
            .select('id, nome, email')
            .eq('role', 'cliente')
            .order('nome', { ascending: true }),
          supabase.from('cliente_usuarios').select('profile_id'),
        ]);

      if (clienteResult.error) throw clienteResult.error;
      if (membershipsResult.error) throw membershipsResult.error;
      if (profilesResult.error) throw profilesResult.error;
      if (allMembershipsResult.error) throw allMembershipsResult.error;
      if (!clienteResult.data) throw new Error('Organização cliente não encontrada.');

      const associatedProfileIds = new Set(
        (allMembershipsResult.data ?? []).map((membership) => membership.profile_id)
      );

      setCliente(clienteResult.data);
      setMemberships(sortMemberships([...(membershipsResult.data ?? [])]));
      setEligibleProfiles(
        (profilesResult.data ?? []).filter((profile) => !associatedProfileIds.has(profile.id))
      );
      setSelectedProfileId('');
      setStatus('ready');
    } catch (error) {
      console.error('Erro ao carregar usuários da organização cliente:', error);
      setStatus('error');
    }
  }, [clienteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAssociate(event) {
    event.preventDefault();
    if (isSubmitting || !selectedProfileId || !clienteId) return;

    const selectedProfile = eligibleProfiles.find((profile) => profile.id === selectedProfileId);
    if (!selectedProfile) {
      setAssociationError('Selecione um usuário disponível.');
      return;
    }

    setIsSubmitting(true);
    setAssociationError('');

    try {
      const { error } = await supabase.from('cliente_usuarios').insert({
        cliente_id: clienteId,
        profile_id: selectedProfile.id,
      });

      if (error) throw error;

      setMemberships((current) =>
        sortMemberships([
          ...current,
          {
            profile_id: selectedProfile.id,
            profile: {
              nome: selectedProfile.nome,
              email: selectedProfile.email,
            },
          },
        ])
      );
      setEligibleProfiles((current) =>
        current.filter((profile) => profile.id !== selectedProfile.id)
      );
      setSelectedProfileId('');
      notifySuccess('Usuário associado à organização com sucesso!');
    } catch (error) {
      console.error('Erro ao associar usuário à organização cliente:', error);
      setAssociationError(
        error?.code === '23505'
          ? 'Este usuário já foi associado a uma organização. Atualize os dados e tente novamente.'
          : 'Não foi possível associar o usuário. Atualize os dados e tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-64 items-center justify-center" role="status">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Link
          to="/admin/clientes"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ChevronLeft className="h-4 w-4" />
          Voltar para organizações
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
            <div>
              <p className="font-semibold">Não foi possível carregar os usuários</p>
              <p className="mt-1 text-sm">Confira os dados da organização e tente novamente.</p>
              <button
                type="button"
                onClick={loadData}
                className="mt-3 text-sm font-semibold underline underline-offset-2"
              >
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-w-0 max-w-5xl px-4 py-8">
      <Link
        to="/admin/clientes"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ChevronLeft className="h-4 w-4" />
        Voltar para organizações
      </Link>

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-100">
            <Building2 className="h-5 w-5 text-emerald-700" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">Organização cliente</p>
            <h1 className="break-words text-2xl font-bold text-slate-900">{cliente.nome}</h1>
            <span
              className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                cliente.ativo
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {cliente.ativo ? 'Ativa' : 'Inativa'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Atualizar dados
        </button>
      </div>

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">Associar usuário existente</h2>
            <p className="mt-1 text-sm text-slate-500">
              Apenas profiles cliente ainda não associados aparecem nesta lista.
            </p>
          </div>
        </div>

        {eligibleProfiles.length === 0 ? (
          <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            Nenhum usuário cliente está disponível para associação.
          </p>
        ) : (
          <form onSubmit={handleAssociate} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="eligible-profile" className="mb-1.5 block text-sm font-medium text-slate-700">
                Usuário cliente
              </label>
              <select
                id="eligible-profile"
                className={SELECT_CLASS}
                value={selectedProfileId}
                onChange={(event) => {
                  setSelectedProfileId(event.target.value);
                  setAssociationError('');
                }}
                disabled={isSubmitting}
                required
              >
                <option value="">Selecione um usuário</option>
                {eligibleProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.nome} — {profile.email}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={isSubmitting || !selectedProfileId}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Associando...
                </>
              ) : (
                'Associar usuário'
              )}
            </button>
          </form>
        )}

        {associationError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            {associationError}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Usuários associados</h2>
          <p className="mt-1 text-sm text-slate-500">
            Profiles que pertencem atualmente a esta organização.
          </p>
        </div>

        {memberships.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Nenhum usuário associado"
            subtitle="Associe um profile cliente existente para liberar o vínculo organizacional."
            className="py-10"
          />
        ) : (
          <ul className="mt-5 divide-y divide-slate-100">
            {memberships.map((membership) => (
              <li key={membership.profile_id} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <Users className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="break-words font-medium text-slate-900">{membership.profile.nome}</p>
                  <p className="break-all text-sm text-slate-500">{membership.profile.email}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
