import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Mail,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import Field from '../../components/ui/Field';
import PageHeader from '../../components/ui/PageHeader';
import { inviteClientUser, prepareClientUser, supabase } from '../../lib/supabase';
import { notifySuccess } from '../../utils/toastHandler';

const ONBOARDING_SUCCESS_MESSAGES = {
  invited_and_prepared: 'Convite enviado e acesso cliente preparado.',
  existing_prepared: 'Acesso cliente preparado para o usuário existente.',
  already_member: 'O usuário já estava associado corretamente a esta organização.',
};

function onboardingErrorMessage(error) {
  if (error?.code === 'PROFILE_CONFLICT') {
    return 'Este usuário possui um perfil ou vínculo incompatível com esta organização.';
  }

  if (error?.code === 'PROFILE_PREPARATION_FAILED' && error?.partial) {
    return 'A conta ou convite pode ter sido criado, mas o acesso cliente não foi concluído. Tente novamente para concluir sem reenviar o convite.';
  }

  if (error?.code === 'AUTH_USER_UNRESOLVED') {
    return 'A conta Auth existe, mas o profile correspondente não foi localizado. A operação não enviou outro convite.';
  }

  if (error?.code === 'INVITE_RATE_LIMITED') {
    return 'O limite temporário de envio de convites foi atingido. Tente novamente mais tarde.';
  }

  return error?.message || 'Não foi possível convidar ou preparar o usuário cliente.';
}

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
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [isInviting, setIsInviting] = useState(false);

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
    if (isSubmitting || isInviting || !selectedProfileId || !clienteId) return;

    const selectedProfile = eligibleProfiles.find((profile) => profile.id === selectedProfileId);
    if (!selectedProfile) {
      setAssociationError('Selecione um usuário disponível.');
      return;
    }

    setIsSubmitting(true);
    setAssociationError('');

    try {
      await prepareClientUser(selectedProfile.id, clienteId);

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
        error?.code === 'PT409'
          ? 'Este usuário possui um perfil ou vínculo incompatível com esta organização.'
          : 'Não foi possível associar o usuário. Atualize os dados e tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleInvite(event) {
    event.preventDefault();
    if (isInviting || isSubmitting || !inviteEmail.trim() || !clienteId) return;

    setIsInviting(true);
    setInviteError('');
    setInviteSuccess('');

    try {
      const result = await inviteClientUser({ email: inviteEmail, clienteId });
      const message =
        ONBOARDING_SUCCESS_MESSAGES[result?.outcome] || 'Acesso cliente preparado com sucesso.';

      setInviteEmail('');
      setInviteSuccess(message);
      notifySuccess(message);
      await loadData();
    } catch (error) {
      console.error('Erro no onboarding de usuário cliente:', error);
      setInviteError(onboardingErrorMessage(error));
    } finally {
      setIsInviting(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="operation-page operation-page--catalog client-users-page mx-auto flex min-h-64 min-w-0 items-center justify-center" role="status">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" aria-hidden="true" />
        <span className="sr-only">Carregando usuários da organização…</span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="operation-page operation-page--catalog client-users-page mx-auto min-w-0">
        <Link to="/admin/clientes" className="client-users-back">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para organizações
        </Link>
        <div className="client-users-load-error" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="font-semibold">Não foi possível carregar os usuários</h1>
            <p className="mt-1 text-sm">Confira os dados da organização e tente novamente.</p>
            <Button type="button" variant="ghost" onClick={loadData} className="mt-2 min-h-11 px-0 py-1 underline underline-offset-2">
              Tentar novamente
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="operation-page operation-page--catalog client-users-page mx-auto min-w-0">
      <Link to="/admin/clientes" className="client-users-back">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Voltar para organizações
      </Link>

      <PageHeader
        eyebrow="Organização cliente"
        title="Usuários da organização"
        description={
          <span className="client-users-organization">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{cliente.nome}</span>
          </span>
        }
      >
        <Badge variant={cliente.ativo ? 'success' : 'neutral'}>
          {cliente.ativo ? 'Ativa' : 'Inativa'}
        </Badge>
        <Button
          type="button"
          variant="secondary"
          onClick={loadData}
          disabled={isSubmitting || isInviting}
          className="client-users-refresh mt-4 w-full"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar dados
        </Button>
      </PageHeader>

      <Card className="client-users-surface client-users-access">
        <section className="client-users-workflow" aria-labelledby="invite-user-title">
          <div className="client-users-section-heading">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="invite-user-title" className="font-semibold text-text">Convidar ou preparar por e-mail</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Novos usuários recebem um convite. Contas existentes elegíveis são preparadas sem novo envio de e-mail.
              </p>
            </div>
          </div>
          <form onSubmit={handleInvite} className="client-users-form">
            <Field
              id="client-user-email"
              type="email"
              label="E-mail do usuário"
              className="min-w-0"
              value={inviteEmail}
              onChange={(event) => {
                setInviteEmail(event.target.value);
                setInviteError('');
                setInviteSuccess('');
              }}
              disabled={isInviting || isSubmitting}
              aria-invalid={inviteError ? 'true' : undefined}
              aria-describedby={inviteError ? 'client-user-invite-error' : undefined}
              autoComplete="email"
              placeholder="usuario@example.test"
              required
            />
            <Button type="submit" disabled={isInviting || isSubmitting || !inviteEmail.trim()} loading={isInviting}>
              {isInviting ? 'Preparando...' : 'Convidar ou preparar'}
            </Button>
          </form>
          {inviteSuccess && (
            <div className="client-users-feedback client-users-success" role="status" aria-live="polite">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span>{inviteSuccess}</span>
            </div>
          )}
          {inviteError && (
            <div id="client-user-invite-error" className="client-users-feedback client-users-error" role="alert">
              {inviteError}
            </div>
          )}
        </section>

        <section className="client-users-workflow" aria-labelledby="associate-user-title">
          <div className="client-users-section-heading">
            <UserPlus className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="associate-user-title" className="font-semibold text-text">Associar usuário existente</h2>
              <p className="mt-1 text-sm leading-6 text-text-muted">
                Apenas profiles cliente ainda não associados aparecem nesta lista.
              </p>
            </div>
          </div>
          {eligibleProfiles.length === 0 ? (
            <p className="client-users-no-eligible">Nenhum usuário cliente está disponível para associação.</p>
          ) : (
            <form onSubmit={handleAssociate} className="client-users-form">
              <Field
                as="select"
                id="eligible-profile"
                label="Usuário cliente"
                className="min-w-0"
                value={selectedProfileId}
                onChange={(event) => {
                  setSelectedProfileId(event.target.value);
                  setAssociationError('');
                }}
                disabled={isSubmitting || isInviting}
                aria-invalid={associationError ? 'true' : undefined}
                aria-describedby={associationError ? 'client-user-association-error' : undefined}
                required
              >
                <option value="">Selecione um usuário</option>
                {eligibleProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.nome} — {profile.email}</option>
                ))}
              </Field>
              <Button type="submit" disabled={isSubmitting || isInviting || !selectedProfileId} loading={isSubmitting}>
                {isSubmitting ? 'Associando...' : 'Associar usuário'}
              </Button>
            </form>
          )}
          {associationError && (
            <div id="client-user-association-error" className="client-users-feedback client-users-error" role="alert">
              {associationError}
            </div>
          )}
        </section>
      </Card>

      <section className="client-users-members" aria-labelledby="organization-users-title">
        <div className="client-users-list-heading">
          <div className="min-w-0">
            <h2 id="organization-users-title" className="text-lg font-semibold text-text">Usuários associados</h2>
            <p className="mt-1 text-sm leading-6 text-text-muted">Profiles que pertencem atualmente a esta organização.</p>
          </div>
          <span className="text-xs text-text-muted">{memberships.length} {memberships.length === 1 ? 'usuário' : 'usuários'}</span>
        </div>
        <Card className="client-users-surface">
          {memberships.length === 0 ? (
            <EmptyState icon={Users} title="Nenhum usuário associado" subtitle="Associe um profile cliente existente para liberar o vínculo organizacional." className="py-10" />
          ) : (
            <>
              <div className="client-users-columns text-xs font-medium text-text-muted" aria-hidden="true">
                <span>Usuário</span><span>E-mail</span>
              </div>
              <ul aria-labelledby="organization-users-title">
                {memberships.map((membership) => (
                  <li key={membership.profile_id} className="client-users-row">
                    <div className="flex min-w-0 items-start gap-3">
                      <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <p className="min-w-0 font-medium text-text">{membership.profile.nome}</p>
                    </div>
                    <p className="client-users-email text-sm text-text-muted">{membership.profile.email}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </section>
    </div>
  );
}
