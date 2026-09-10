/* global console, process, URL */

import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createClient } from '@supabase/supabase-js';

const PROJECT_ID = 'meliponi-brasil-showcase';
const API_PORT = '55321';
const DATABASE_PORT = '55322';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectDirectory = resolve(scriptDirectory, '..');
const configPath = resolve(projectDirectory, 'supabase', 'config.toml');
const packagePath = resolve(projectDirectory, 'package.json');
const supabaseCliEntrypoint = resolve(
  projectDirectory,
  'node_modules',
  'supabase',
  'dist',
  'supabase.js',
);

const ACTORS = Object.freeze([
  {
    key: 'admin',
    nome: 'Administração Showcase',
    email: 'admin@meliponi-showcase.test',
    role: 'admin',
    passwordVariable: 'SHOWCASE_ADMIN_PASSWORD',
  },
  {
    key: 'empresaSerra',
    nome: 'Meliponário Serra Clara',
    email: 'gestao@serraclara.test',
    role: 'empresa',
    passwordVariable: 'SHOWCASE_EMPRESA_PASSWORD',
  },
  {
    key: 'empresaFlora',
    nome: 'Instituto Flora Nativa',
    email: 'gestao@floranativa.test',
    role: 'empresa',
  },
  {
    key: 'empresaIpe',
    nome: 'Reserva Ipê Dourado',
    email: 'gestao@ipedourado.test',
    role: 'empresa',
  },
  {
    key: 'produtorSerra',
    nome: 'Equipe de Campo Serra Clara',
    email: 'campo@serraclara.test',
    role: 'produtor',
    empresaKey: 'empresaSerra',
  },
  {
    key: 'produtorFlora',
    nome: 'Equipe de Campo Flora Nativa',
    email: 'campo@floranativa.test',
    role: 'produtor',
    empresaKey: 'empresaFlora',
  },
  {
    key: 'produtorIpe',
    nome: 'Equipe de Campo Ipê Dourado',
    email: 'campo@ipedourado.test',
    role: 'produtor',
    empresaKey: 'empresaIpe',
  },
]);

const COLMEIAS = Object.freeze([
  {
    id: '73000000-0000-4000-8000-000000000001',
    identificador: 'SC-001',
    empresaKey: 'empresaSerra',
    status: 'ativa',
    created_at: '2026-08-10T09:00:00-03:00',
  },
  {
    id: '73000000-0000-4000-8000-000000000002',
    identificador: 'SC-002',
    empresaKey: 'empresaSerra',
    status: 'ativa',
    created_at: '2026-08-11T09:30:00-03:00',
  },
  {
    id: '73000000-0000-4000-8000-000000000003',
    identificador: 'SC-003',
    empresaKey: 'empresaSerra',
    status: 'manutencao',
    created_at: '2026-08-12T10:00:00-03:00',
  },
  {
    id: '73000000-0000-4000-8000-000000000004',
    identificador: 'FN-001',
    empresaKey: 'empresaFlora',
    status: 'ativa',
    created_at: '2026-08-13T09:00:00-03:00',
  },
  {
    id: '73000000-0000-4000-8000-000000000005',
    identificador: 'FN-002',
    empresaKey: 'empresaFlora',
    status: 'inativa',
    created_at: '2026-08-14T09:30:00-03:00',
  },
  {
    id: '73000000-0000-4000-8000-000000000006',
    identificador: 'IP-001',
    empresaKey: 'empresaIpe',
    status: 'ativa',
    created_at: '2026-08-15T10:00:00-03:00',
  },
]);

const MANEJOS = Object.freeze([
  {
    id: '74000000-0000-4000-8000-000000000001',
    colmeiaId: '73000000-0000-4000-8000-000000000001',
    produtorKey: 'produtorSerra',
    created_at: '2026-08-22T08:20:00-03:00',
    saude: 'Regular',
    alimento: 'Médio',
    postura: 'Falha',
    latitude: -14.1682,
    longitude: -47.6448,
    observacoes: 'Inspeção inicial da caixa; estrutura interna preservada.',
  },
  {
    id: '74000000-0000-4000-8000-000000000002',
    colmeiaId: '73000000-0000-4000-8000-000000000001',
    produtorKey: 'produtorSerra',
    created_at: '2026-08-26T09:10:00-03:00',
    saude: 'Boa',
    alimento: 'Médio',
    postura: 'Excelente',
    latitude: null,
    longitude: null,
    observacoes: 'Reservas em recuperação e atividade de entrada regular.',
  },
  {
    id: '74000000-0000-4000-8000-000000000003',
    colmeiaId: '73000000-0000-4000-8000-000000000001',
    produtorKey: 'produtorSerra',
    created_at: '2026-08-30T07:50:00-03:00',
    saude: 'Boa',
    alimento: 'Alto',
    postura: 'Excelente',
    latitude: -14.1679,
    longitude: -47.6445,
    observacoes: 'Colônia estável, sem sinais visuais de invasores.',
  },
  {
    id: '74000000-0000-4000-8000-000000000004',
    colmeiaId: '73000000-0000-4000-8000-000000000001',
    produtorKey: 'produtorSerra',
    created_at: '2026-09-02T08:30:00-03:00',
    saude: 'Regular',
    alimento: 'Baixo',
    postura: 'Ausente',
    latitude: -14.1676,
    longitude: -47.6442,
    observacoes:
      'Reserva de alimento reduzida; alimentação complementar registrada e postura não observada.',
  },
  {
    id: '74000000-0000-4000-8000-000000000005',
    colmeiaId: '73000000-0000-4000-8000-000000000001',
    produtorKey: 'produtorSerra',
    created_at: '2026-09-05T09:20:00-03:00',
    saude: 'Boa',
    alimento: 'Médio',
    postura: 'Excelente',
    latitude: null,
    longitude: null,
    observacoes: 'Atividade externa regular e postura uniforme.',
  },
  {
    id: '74000000-0000-4000-8000-000000000006',
    colmeiaId: '73000000-0000-4000-8000-000000000001',
    produtorKey: 'produtorSerra',
    created_at: '2026-09-07T08:40:00-03:00',
    saude: 'Boa',
    alimento: 'Alto',
    postura: 'Excelente',
    latitude: -14.1673,
    longitude: -47.6439,
    observacoes: 'Colônia ativa, alimento em bom nível e sem ocorrência crítica.',
  },
  {
    id: '74000000-0000-4000-8000-000000000007',
    colmeiaId: '73000000-0000-4000-8000-000000000002',
    produtorKey: 'produtorSerra',
    created_at: '2026-09-06T10:00:00-03:00',
    saude: 'Boa',
    alimento: 'Alto',
    postura: 'Excelente',
    latitude: -20.25,
    longitude: -46.45,
    observacoes: 'Rotina de campo concluída sem intercorrências.',
  },
  {
    id: '74000000-0000-4000-8000-000000000008',
    colmeiaId: '73000000-0000-4000-8000-000000000004',
    produtorKey: 'produtorFlora',
    created_at: '2026-09-04T09:15:00-03:00',
    saude: 'Regular',
    alimento: 'Médio',
    postura: 'Excelente',
    latitude: -12.565,
    longitude: -41.39,
    observacoes: 'Atividade regular; manter acompanhamento das reservas.',
  },
  {
    id: '74000000-0000-4000-8000-000000000009',
    colmeiaId: '73000000-0000-4000-8000-000000000006',
    produtorKey: 'produtorIpe',
    created_at: '2026-09-03T08:55:00-03:00',
    saude: 'Boa',
    alimento: 'Médio',
    postura: 'Excelente',
    latitude: -25.62,
    longitude: -54.48,
    observacoes: 'Postura uniforme e caixa em condição estável.',
  },
]);

const actorByKey = new Map(ACTORS.map((actor) => [actor.key, actor]));
const allowedEmails = new Set(ACTORS.map((actor) => actor.email));
const allowedColmeiaIds = new Set(COLMEIAS.map((colmeia) => colmeia.id));
const allowedManejoIds = new Set(MANEJOS.map((manejo) => manejo.id));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function parseConfigToml() {
  const source = readFileSync(configPath, 'utf8');
  let section = '';
  const values = new Map();

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;

    const sectionMatch = line.match(/^\[([^\]]+)]$/);
    if (sectionMatch) {
      section = sectionMatch[1];
      continue;
    }

    const valueMatch = line.match(/^([A-Za-z0-9_]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))$/);
    if (valueMatch) {
      values.set(
        `${section}.${valueMatch[1]}`,
        valueMatch[2] ?? valueMatch[3] ?? valueMatch[4],
      );
    }
  }

  return {
    projectId: values.get('.project_id'),
    apiPort: values.get('api.port'),
    databasePort: values.get('db.port'),
  };
}

function assertLoopbackHost(hostname, context) {
  const normalized = hostname.replace(/^\[|]$/g, '').toLowerCase();
  assert(LOOPBACK_HOSTS.has(normalized), `${context}: host não loopback rejeitado.`);
}

function parseUrl(value, context) {
  assert(typeof value === 'string' && value.length > 0, `${context}: URL ausente.`);
  assert(!/supabase\.co/i.test(value), `${context}: referência hospedada rejeitada.`);

  try {
    return new URL(value);
  } catch {
    throw new Error(`${context}: URL inválida.`);
  }
}

function assertLocalApiUrl(value) {
  const parsed = parseUrl(value, 'Guard API');
  assert(parsed.protocol === 'http:', 'Guard API: protocolo externo rejeitado.');
  assertLoopbackHost(parsed.hostname, 'Guard API');
  assert(parsed.port === API_PORT, `Guard API: porta deve ser ${API_PORT}.`);
  assert(!parsed.username && !parsed.password, 'Guard API: credenciais na URL rejeitadas.');
  return parsed;
}

function assertLocalDatabaseUrl(value) {
  const parsed = parseUrl(value, 'Guard banco');
  assert(
    parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:',
    'Guard banco: protocolo inesperado.',
  );
  assertLoopbackHost(parsed.hostname, 'Guard banco');
  assert(parsed.port === DATABASE_PORT, `Guard banco: porta deve ser ${DATABASE_PORT}.`);
  return parsed;
}

function assertEnvironmentIsLocal() {
  const apiUrlVariables = [
    'SUPABASE_URL',
    'VITE_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
  ];
  const databaseUrlVariables = [
    'SUPABASE_DB_URL',
    'DATABASE_URL',
    'POSTGRES_URL',
  ];

  for (const name of apiUrlVariables) {
    const value = process.env[name];
    if (!value) continue;
    assertLocalApiUrl(value);
  }

  for (const name of databaseUrlVariables) {
    const value = process.env[name];
    if (!value) continue;
    assertLocalDatabaseUrl(value);
  }

  for (const name of ['SUPABASE_PROJECT_REF', 'SUPABASE_PROJECT_ID']) {
    const value = process.env[name];
    if (!value) continue;
    assert(value === PROJECT_ID, `Guard ambiente (${name}): projeto divergente rejeitado.`);
  }
}

function readLocalStatus() {
  let stdout;
  try {
    stdout = execFileSync(process.execPath, [supabaseCliEntrypoint, 'status', '-o', 'json'], {
      cwd: projectDirectory,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    throw new Error('Não foi possível consultar o stack Supabase local. Execute `npx supabase start`.');
  }

  try {
    return JSON.parse(stdout);
  } catch {
    throw new Error('A CLI Supabase não retornou status local em JSON válido.');
  }
}

function loadGuardedLocalRuntime() {
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
  const config = parseConfigToml();

  assert(packageJson.name === PROJECT_ID, 'Guard projeto: package name divergente.');
  assert(config.projectId === PROJECT_ID, 'Guard projeto: project_id divergente.');
  assert(config.apiPort === API_PORT, `Guard projeto: porta API deve ser ${API_PORT}.`);
  assert(
    config.databasePort === DATABASE_PORT,
    `Guard projeto: porta do banco deve ser ${DATABASE_PORT}.`,
  );
  assertEnvironmentIsLocal();

  const status = readLocalStatus();
  assert(!/supabase\.co/i.test(JSON.stringify(status)), 'Guard runtime: referência remota rejeitada.');
  assertLocalApiUrl(status.API_URL);
  assertLocalDatabaseUrl(status.DB_URL);

  // As chaves são acessadas somente depois de todos os guards de alvo acima.
  const publicKey = status.ANON_KEY || status.PUBLISHABLE_KEY;
  const serviceRoleKey = status.SERVICE_ROLE_KEY || status.SECRET_KEY;
  assert(typeof publicKey === 'string' && publicKey.length > 0, 'Chave pública local ausente.');
  assert(
    typeof serviceRoleKey === 'string' && serviceRoleKey.length > 0,
    'Service role local ausente.',
  );

  return { apiUrl: status.API_URL, publicKey, serviceRoleKey };
}

function loadRuntimePasswords() {
  const missing = ACTORS.filter(
    (actor) => actor.passwordVariable && !process.env[actor.passwordVariable],
  ).map((actor) => actor.passwordVariable);

  assert(
    missing.length === 0,
    `Variáveis locais obrigatórias ausentes: ${missing.join(', ')}. Nenhuma escrita foi realizada.`,
  );

  const passwords = new Map();
  for (const actor of ACTORS) {
    const password = actor.passwordVariable
      ? process.env[actor.passwordVariable]
      : randomBytes(24).toString('base64url');
    assert(password.length >= 12, `A senha informada em ${actor.passwordVariable} deve ter ao menos 12 caracteres.`);
    passwords.set(actor.key, password);
  }

  assert(
    passwords.get('admin') !== passwords.get('empresaSerra'),
    'As senhas interativas de admin e empresa devem ser diferentes.',
  );
  return passwords;
}

function clientOptions() {
  return {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  };
}

function createRuntimeClients(runtime) {
  return {
    service: createClient(runtime.apiUrl, runtime.serviceRoleKey, clientOptions()),
    publicClient: () => createClient(runtime.apiUrl, runtime.publicKey, clientOptions()),
  };
}

async function listAuthUsers(service) {
  const { data, error } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
  assert(!error, `Falha ao inspecionar usuários Auth locais: ${error?.message || 'erro desconhecido'}.`);
  assert(data.users.length < 1000, 'Guard de escopo: volume Auth excede a inspeção segura.');
  return data.users;
}

async function assertTableIdsWithin(service, table, allowedIds) {
  const { data, error } = await service.from(table).select('id');
  assert(!error, `Falha ao inspecionar ${table}: ${error?.message || 'erro desconhecido'}.`);
  const unexpected = data.filter((row) => !allowedIds.has(row.id));
  assert(
    unexpected.length === 0,
    `Guard de escopo: ${table} contém ${unexpected.length} registro(s) fora do dataset showcase.`,
  );
}

async function assertCount(service, table, expected) {
  const { count, error } = await service.from(table).select('*', { count: 'exact', head: true });
  assert(!error, `Falha ao contar ${table}: ${error?.message || 'erro desconhecido'}.`);
  assert(count === expected, `${table}: esperado ${expected}, obtido ${count}.`);
}

async function assertSafeExistingScope(service) {
  const authUsers = await listAuthUsers(service);
  const unexpectedAuth = authUsers.filter((user) => !allowedEmails.has(user.email?.toLowerCase()));
  assert(
    unexpectedAuth.length === 0,
    `Guard de escopo: Auth contém ${unexpectedAuth.length} usuário(s) fora do dataset showcase.`,
  );

  const { data: profiles, error: profilesError } = await service
    .from('profiles')
    .select('id, email');
  assert(!profilesError, `Falha ao inspecionar profiles: ${profilesError?.message || 'erro desconhecido'}.`);
  const unexpectedProfiles = profiles.filter(
    (profile) => !allowedEmails.has(profile.email?.toLowerCase()),
  );
  assert(
    unexpectedProfiles.length === 0,
    `Guard de escopo: profiles contém ${unexpectedProfiles.length} registro(s) fora do dataset showcase.`,
  );

  await assertTableIdsWithin(service, 'colmeias', allowedColmeiaIds);
  await assertTableIdsWithin(service, 'manejos', allowedManejoIds);
  await assertCount(service, 'clientes', 0);
  await assertCount(service, 'cliente_usuarios', 0);
  await assertCount(service, 'adocoes', 0);
}

async function waitForInitialProfile(service, actorId, email) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await service
      .from('profiles')
      .select('id, role, nome, email, empresa_id, created_at')
      .eq('id', actorId)
      .maybeSingle();
    assert(!error, `Falha ao validar profile inicial de ${email}: ${error?.message || 'erro desconhecido'}.`);
    if (data) return data;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 50));
  }

  throw new Error(`O trigger não criou o profile inicial de ${email}.`);
}

async function ensureAuthActors(service, passwords) {
  const existingUsers = await listAuthUsers(service);
  const usersByKey = new Map();

  for (const actor of ACTORS) {
    const current = existingUsers.find(
      (candidate) => candidate.email?.toLowerCase() === actor.email,
    );
    let user;

    if (current) {
      const { data, error } = await service.auth.admin.updateUserById(current.id, {
        password: passwords.get(actor.key),
        email_confirm: true,
        user_metadata: { nome: actor.nome },
      });
      assert(!error, `Falha ao atualizar usuário local ${actor.email}: ${error?.message || 'erro desconhecido'}.`);
      user = data.user;
    } else {
      const { data, error } = await service.auth.admin.createUser({
        email: actor.email,
        password: passwords.get(actor.key),
        email_confirm: true,
        user_metadata: { nome: actor.nome },
      });
      assert(!error, `Falha ao criar usuário local ${actor.email}: ${error?.message || 'erro desconhecido'}.`);
      user = data.user;
    }

    assert(user?.id, `Auth não retornou ID para ${actor.email}.`);
    assert(user.email === actor.email, `Auth retornou e-mail divergente para ${actor.email}.`);
    await waitForInitialProfile(service, user.id, actor.email);
    usersByKey.set(actor.key, user);
  }

  return usersByKey;
}

async function bootstrapFirstAdmin(service, usersByKey) {
  const actor = actorByKey.get('admin');
  const user = usersByKey.get('admin');
  const initialProfile = await waitForInitialProfile(service, user.id, actor.email);

  if (initialProfile.role === 'admin' && initialProfile.empresa_id === null) {
    const { error } = await service
      .from('profiles')
      .update({ nome: actor.nome, email: actor.email })
      .eq('id', user.id);
    assert(!error, `Falha ao atualizar o profile admin local: ${error?.message || 'erro desconhecido'}.`);
    return;
  }

  assert(
    initialProfile.role === 'produtor' && initialProfile.empresa_id === null,
    'Bootstrap recusado: o primeiro admin não está no estado inicial criado pelo trigger.',
  );

  console.log('[S7B] Bootstrap privilegiado local do primeiro admin (mecanismo de testes do projeto).');
  const { data: deleted, error: deleteError } = await service
    .from('profiles')
    .delete()
    .eq('id', user.id)
    .select('id');
  assert(
    !deleteError && deleted.length === 1,
    `Falha ao remover exclusivamente o profile inicial do admin: ${deleteError?.message || 'erro desconhecido'}.`,
  );

  const { data: inserted, error: insertError } = await service
    .from('profiles')
    .insert({
      id: user.id,
      role: 'admin',
      nome: actor.nome,
      empresa_id: null,
      created_at: initialProfile.created_at,
      email: actor.email,
    })
    .select('id, role, empresa_id, created_at')
    .single();
  assert(!insertError, `Falha no bootstrap local do admin: ${insertError?.message || 'erro desconhecido'}.`);
  assert(inserted.id === user.id && inserted.role === 'admin', 'Profile admin final divergente.');
  assert(inserted.empresa_id === null, 'Profile admin recebeu empresa_id inesperado.');
  assert(
    Date.parse(inserted.created_at) === Date.parse(initialProfile.created_at),
    'O created_at gerado pelo trigger não foi preservado no bootstrap.',
  );
}

async function signIn(publicClientFactory, actor, password, expectedId) {
  const client = publicClientFactory();
  const { data, error } = await client.auth.signInWithPassword({
    email: actor.email,
    password,
  });
  assert(!error, `Login local falhou para ${actor.email}: ${error?.message || 'erro desconhecido'}.`);
  assert(data.user?.id === expectedId, `Sessão divergente para ${actor.email}.`);
  assert(data.session?.access_token, `Sessão ausente para ${actor.email}.`);
  return client;
}

async function promoteCompanies(adminClient, usersByKey) {
  for (const actor of ACTORS.filter((candidate) => candidate.role === 'empresa')) {
    const user = usersByKey.get(actor.key);
    const { data, error } = await adminClient.rpc('admin_promover_empresa', {
      p_user_id: user.id,
      p_nome: actor.nome,
      p_email: actor.email,
    });
    assert(!error, `Promoção de ${actor.email} falhou: ${error?.message || 'erro desconhecido'}.`);
    assert(data?.id === user.id && data?.role === 'empresa', `Promoção divergente para ${actor.email}.`);
  }
}

async function linkProducers(companyClients, usersByKey) {
  for (const actor of ACTORS.filter((candidate) => candidate.role === 'produtor')) {
    const user = usersByKey.get(actor.key);
    const companyClient = companyClients.get(actor.empresaKey);
    const { data, error } = await companyClient.rpc('vincular_produtor_empresa', {
      p_user_id: user.id,
      p_nome: actor.nome,
      p_email: actor.email,
    });
    assert(!error, `Vínculo de ${actor.email} falhou: ${error?.message || 'erro desconhecido'}.`);
    assert(Array.isArray(data) && data[0]?.id === user.id, `Vínculo divergente para ${actor.email}.`);
  }
}

async function upsertColmeias(companyClients, usersByKey) {
  for (const company of ACTORS.filter((actor) => actor.role === 'empresa')) {
    const rows = COLMEIAS.filter((colmeia) => colmeia.empresaKey === company.key).map(
      (colmeia) => ({
        id: colmeia.id,
        identificador: colmeia.identificador,
        empresa_dona_id: usersByKey.get(company.key).id,
        status: colmeia.status,
        created_at: colmeia.created_at,
      }),
    );

    const { data, error } = await companyClients
      .get(company.key)
      .from('colmeias')
      .upsert(rows, { onConflict: 'id' })
      .select('id, identificador, empresa_dona_id, status, created_at');
    assert(!error, `Upsert das colmeias de ${company.nome} falhou: ${error?.message || 'erro desconhecido'}.`);
    assert(data.length === rows.length, `Total de colmeias divergente para ${company.nome}.`);
  }
}

async function replaceKnownManejos(service, usersByKey) {
  const ids = MANEJOS.map((manejo) => manejo.id);
  const { error: deleteError } = await service.from('manejos').delete().in('id', ids);
  assert(!deleteError, `Falha ao limpar os manejos sintéticos conhecidos: ${deleteError?.message || 'erro desconhecido'}.`);

  const rows = MANEJOS.map((manejo) => ({
    id: manejo.id,
    colmeia_id: manejo.colmeiaId,
    produtor_id: usersByKey.get(manejo.produtorKey).id,
    saude: manejo.saude,
    alimento: manejo.alimento,
    postura: manejo.postura,
    observacoes: manejo.observacoes,
    latitude: manejo.latitude,
    longitude: manejo.longitude,
    created_at: manejo.created_at,
    ocorrido_em: manejo.created_at,
  }));

  // Operação de fixture local: created_at não integra o grant de INSERT do produtor.
  // A service role local é necessária para manter as datas aprovadas e nunca sai da memória.
  const { data, error } = await service
    .from('manejos')
    .insert(rows)
    .select('id, colmeia_id, produtor_id, created_at, ocorrido_em');
  assert(!error, `Inserção dos manejos sintéticos falhou: ${error?.message || 'erro desconhecido'}.`);
  assert(data.length === rows.length, 'Total de manejos inseridos divergente.');
}

function assertSameTimestamp(actual, expected, context) {
  assert(Date.parse(actual) === Date.parse(expected), `${context}: timestamp divergente.`);
}

async function validateServiceState(service, usersByKey) {
  const authUsers = await listAuthUsers(service);
  assert(authUsers.length === ACTORS.length, `Auth: esperado ${ACTORS.length}, obtido ${authUsers.length}.`);
  assert(
    ACTORS.every((actor) => authUsers.some((user) => user.email === actor.email)),
    'Auth final não contém exatamente os e-mails aprovados.',
  );

  const { data: profiles, error: profilesError } = await service
    .from('profiles')
    .select('id, role, nome, email, empresa_id, created_at');
  assert(!profilesError, `Falha ao validar profiles: ${profilesError?.message || 'erro desconhecido'}.`);
  assert(profiles.length === ACTORS.length, `Profiles: esperado ${ACTORS.length}, obtido ${profiles.length}.`);

  for (const actor of ACTORS) {
    const user = usersByKey.get(actor.key);
    const profile = profiles.find((candidate) => candidate.id === user.id);
    assert(profile?.role === actor.role, `Role final divergente para ${actor.email}.`);
    assert(profile?.nome === actor.nome, `Nome final divergente para ${actor.email}.`);
    assert(profile?.email === actor.email, `E-mail final divergente para ${actor.email}.`);
    const expectedCompanyId = actor.empresaKey ? usersByKey.get(actor.empresaKey).id : null;
    assert(profile?.empresa_id === expectedCompanyId, `empresa_id final divergente para ${actor.email}.`);
  }

  const { data: colmeias, error: colmeiasError } = await service
    .from('colmeias')
    .select('id, identificador, empresa_dona_id, status, created_at');
  assert(!colmeiasError, `Falha ao validar colmeias: ${colmeiasError?.message || 'erro desconhecido'}.`);
  assert(colmeias.length === COLMEIAS.length, `Colmeias: esperado ${COLMEIAS.length}, obtido ${colmeias.length}.`);

  for (const expected of COLMEIAS) {
    const actual = colmeias.find((candidate) => candidate.id === expected.id);
    assert(actual?.identificador === expected.identificador, `${expected.identificador}: identificador divergente.`);
    assert(actual?.status === expected.status, `${expected.identificador}: status divergente.`);
    assert(actual?.empresa_dona_id === usersByKey.get(expected.empresaKey).id, `${expected.identificador}: empresa divergente.`);
    assertSameTimestamp(actual?.created_at, expected.created_at, expected.identificador);
  }

  const { data: manejos, error: manejosError } = await service
    .from('manejos')
    .select('id, colmeia_id, produtor_id, saude, alimento, postura, observacoes, latitude, longitude, created_at, ocorrido_em');
  assert(!manejosError, `Falha ao validar manejos: ${manejosError?.message || 'erro desconhecido'}.`);
  assert(manejos.length === MANEJOS.length, `Manejos: esperado ${MANEJOS.length}, obtido ${manejos.length}.`);

  for (const expected of MANEJOS) {
    const actual = manejos.find((candidate) => candidate.id === expected.id);
    assert(actual?.colmeia_id === expected.colmeiaId, `${expected.id}: colmeia divergente.`);
    assert(actual?.produtor_id === usersByKey.get(expected.produtorKey).id, `${expected.id}: produtor divergente.`);
    assert(actual?.saude === expected.saude, `${expected.id}: saúde divergente.`);
    assert(actual?.alimento === expected.alimento, `${expected.id}: alimento divergente.`);
    assert(actual?.postura === expected.postura, `${expected.id}: postura divergente.`);
    assert(actual?.observacoes === expected.observacoes, `${expected.id}: observações divergentes.`);
    assert(actual?.latitude === expected.latitude, `${expected.id}: latitude divergente.`);
    assert(actual?.longitude === expected.longitude, `${expected.id}: longitude divergente.`);
    assertSameTimestamp(actual?.created_at, expected.created_at, `${expected.id} created_at`);
    assertSameTimestamp(actual?.ocorrido_em, expected.created_at, `${expected.id} ocorrido_em`);
  }

  await assertCount(service, 'clientes', 0);
  await assertCount(service, 'cliente_usuarios', 0);
  await assertCount(service, 'adocoes', 0);
}

async function validateAdmin(adminClient) {
  const [{ data: companies, error: companiesError }, { data: hives, error: hivesError }] =
    await Promise.all([
      adminClient
        .from('profiles')
        .select('id, nome, email, created_at')
        .eq('role', 'empresa')
        .order('nome', { ascending: true }),
      adminClient.from('colmeias').select('id, identificador, empresa_dona_id, status'),
    ]);
  assert(!companiesError, `Admin não leu empresas: ${companiesError?.message || 'erro desconhecido'}.`);
  assert(!hivesError, `Admin não leu colmeias: ${hivesError?.message || 'erro desconhecido'}.`);
  assert(companies.length === 3, `Admin: esperado 3 empresas, obtido ${companies.length}.`);
  assert(hives.length === 6, `Admin: esperado 6 colmeias, obtido ${hives.length}.`);
  assert(hives.filter((hive) => hive.status === 'ativa').length === 4, 'Admin: total de colmeias ativas divergente.');

  const expectedCompanyOrder = [
    'Instituto Flora Nativa',
    'Meliponário Serra Clara',
    'Reserva Ipê Dourado',
  ];
  assert(
    companies.map((company) => company.nome).join('|') === expectedCompanyOrder.join('|'),
    'Admin: ordenação das empresas divergente.',
  );

  const expectedDistribution = new Map([
    ['Instituto Flora Nativa', 2],
    ['Meliponário Serra Clara', 3],
    ['Reserva Ipê Dourado', 1],
  ]);
  for (const company of companies) {
    const total = hives.filter((hive) => hive.empresa_dona_id === company.id).length;
    assert(total === expectedDistribution.get(company.nome), `Admin: distribuição divergente para ${company.nome}.`);
  }

  const { data: mappedHives, error: mapError } = await adminClient
    .from('colmeias')
    .select('id, identificador, status, profiles!empresa_dona_id(nome), manejos(latitude, longitude, created_at)')
    .eq('status', 'ativa');
  assert(!mapError, `Admin não carregou o mapa: ${mapError?.message || 'erro desconhecido'}.`);
  const markerCount = mappedHives.filter((hive) =>
    hive.manejos?.some((manejo) => manejo.latitude != null && manejo.longitude != null),
  ).length;
  assert(markerCount === 4, `Mapa Admin: esperado 4 markers, obtido ${markerCount}.`);
}

async function validateEmpresa(companyClient) {
  const expectedHiveIds = new Set(COLMEIAS.slice(0, 3).map((hive) => hive.id));
  const { data: visibleHives, error: visibleHivesError } = await companyClient
    .from('colmeias')
    .select('id, identificador, empresa_dona_id, status, created_at')
    .order('identificador');
  assert(!visibleHivesError, `Empresa não leu colmeias: ${visibleHivesError?.message || 'erro desconhecido'}.`);
  assert(visibleHives.length === 3, `Empresa Serra Clara: esperado 3 colmeias, obtido ${visibleHives.length}.`);
  assert(
    visibleHives.every((hive) => expectedHiveIds.has(hive.id)),
    'Isolamento RLS falhou: empresa recebeu colmeia de outro tenant.',
  );

  const { data: hive, error: hiveError } = await companyClient
    .from('colmeias')
    .select('*')
    .eq('id', COLMEIAS[0].id)
    .single();
  assert(!hiveError && hive?.identificador === 'SC-001', 'Empresa não carregou os detalhes de SC-001.');

  const { data: managements, error: managementsError } = await companyClient
    .from('manejos')
    .select('*, profiles(nome)')
    .eq('colmeia_id', COLMEIAS[0].id)
    .order('created_at', { ascending: false })
    .limit(20);
  assert(!managementsError, `Empresa não leu manejos: ${managementsError?.message || 'erro desconhecido'}.`);
  assert(managements.length === 6, `SC-001: esperado 6 manejos, obtido ${managements.length}.`);
  assert(managements[0]?.id === MANEJOS[5].id, 'SC-001: o manejo mais recente não é M06.');
  assert(
    managements.every(
      (management, index) =>
        index === 0 || Date.parse(managements[index - 1].created_at) > Date.parse(management.created_at),
    ),
    'SC-001: ordenação created_at DESC divergente.',
  );
  assert(
    managements.filter(
      (management) => management.latitude != null && management.longitude != null,
    ).length === 4,
    'SC-001: esperado 4 manejos com GPS.',
  );
}

function objectKeys(value) {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => [key, ...objectKeys(child)]);
}

async function validatePublicTracking(publicClientFactory) {
  const anonClient = publicClientFactory();
  const { data, error } = await anonClient.rpc('get_rastreio_publico', {
    p_colmeia_id: COLMEIAS[0].id,
  });
  assert(!error, `RPC pública falhou: ${error?.message || 'erro desconhecido'}.`);
  assert(data?.colmeia?.id === COLMEIAS[0].id, 'RPC pública: UUID de SC-001 divergente.');
  assert(data?.colmeia?.identificador === 'SC-001', 'RPC pública: identificador divergente.');
  assert(data?.colmeia?.status === 'ativa', 'RPC pública: status divergente.');
  assert(data?.empresa?.nome === 'Meliponário Serra Clara', 'RPC pública: empresa divergente.');
  assert(data?.total_manejos === 6, 'RPC pública: total_manejos divergente.');
  assertSameTimestamp(data?.ultimo_manejo?.created_at, MANEJOS[5].created_at, 'RPC pública');
  assert(data?.ultimo_manejo?.saude === 'Boa', 'RPC pública: saúde divergente.');
  assert(data?.ultimo_manejo?.alimento === 'Alto', 'RPC pública: alimento divergente.');
  assert(data?.ultimo_manejo?.postura === 'Excelente', 'RPC pública: postura divergente.');

  const forbiddenKeys = new Set([
    'email',
    'produtor',
    'produtor_id',
    'latitude',
    'longitude',
    'observacoes',
    'empresa_dona_id',
  ]);
  const exposedForbiddenKeys = objectKeys(data).filter((key) => forbiddenKeys.has(key));
  assert(exposedForbiddenKeys.length === 0, 'RPC pública expôs campos não públicos.');
}

function runGuardSelfTest() {
  const rejected = [];
  for (const candidate of [
    'https://example.invalid',
    'https://projeto.supabase.co',
    'http://192.0.2.10:55321',
    'http://127.0.0.1:54321',
  ]) {
    try {
      assertLocalApiUrl(candidate);
    } catch {
      rejected.push(candidate);
    }
  }
  assert(rejected.length === 4, 'Autoteste dos guards não rejeitou todos os alvos inválidos.');
  console.log('[S7B] Autoteste dos guards: PASS.');
}

function sanitizedMessage(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, '[REDACTED]')
    .replace(/eyJ[A-Za-z0-9_.-]+/g, '[REDACTED]')
    .replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED]')
    .replace(/(password|senha)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');
}

async function seedAndValidate() {
  const passwords = loadRuntimePasswords();
  const runtime = loadGuardedLocalRuntime();
  const { service, publicClient } = createRuntimeClients(runtime);

  // Última barreira antes da primeira escrita: somente estado vazio ou dataset conhecido.
  await assertSafeExistingScope(service);
  console.log(`[S7B] Alvo local validado: ${PROJECT_ID}, API 127.0.0.1:${API_PORT}, DB 127.0.0.1:${DATABASE_PORT}.`);

  const usersByKey = await ensureAuthActors(service, passwords);
  await bootstrapFirstAdmin(service, usersByKey);

  const adminActor = actorByKey.get('admin');
  const adminClient = await signIn(
    publicClient,
    adminActor,
    passwords.get('admin'),
    usersByKey.get('admin').id,
  );
  await promoteCompanies(adminClient, usersByKey);

  const companyClients = new Map();
  for (const company of ACTORS.filter((actor) => actor.role === 'empresa')) {
    companyClients.set(
      company.key,
      await signIn(
        publicClient,
        company,
        passwords.get(company.key),
        usersByKey.get(company.key).id,
      ),
    );
  }

  await linkProducers(companyClients, usersByKey);
  await upsertColmeias(companyClients, usersByKey);
  await replaceKnownManejos(service, usersByKey);

  await validateServiceState(service, usersByKey);
  await validateAdmin(adminClient);
  await validateEmpresa(companyClients.get('empresaSerra'));
  await validatePublicTracking(publicClient);

  console.log('[S7B] PASS: 7 Auth users/profiles, 3 empresas e 3 produtores vinculados.');
  console.log('[S7B] PASS: 6 colmeias, 4 ativas, 9 manejos e 4 markers no mapa Admin.');
  console.log('[S7B] PASS: RLS Empresa isolou SC-001/SC-002/SC-003 e retornou 6 manejos de SC-001.');
  console.log('[S7B] PASS: RPC anônima retornou apenas o contrato público aprovado para SC-001.');
  console.log('[S7B] Nenhum cliente, vínculo de cliente ou adoção foi criado.');
}

async function main() {
  if (process.argv.includes('--self-test-guards')) {
    runGuardSelfTest();
    return;
  }

  if (process.argv.includes('--preflight')) {
    loadGuardedLocalRuntime();
    console.log(`[S7B] Preflight local: PASS (${PROJECT_ID}, portas ${API_PORT}/${DATABASE_PORT}).`);
    return;
  }

  await seedAndValidate();
}

main().catch((error) => {
  console.error(`[S7B] FAIL: ${sanitizedMessage(error)}`);
  process.exitCode = 1;
});
