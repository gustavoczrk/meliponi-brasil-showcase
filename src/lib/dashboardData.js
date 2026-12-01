// These are snapshots under the caller's RLS, never realtime subscriptions.
async function exactCount(query) {
  const { count, error } = await query;
  if (error) throw error;
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Contagem indisponível.');
  return count;
}

export function sevenLocalDays(now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const start = new Date(today);
    start.setDate(today.getDate() - 6 + index);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    return {
      label: start.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      start: start.toISOString(), end: end.toISOString(),
    };
  });
}

export async function loadCompanyDashboard(client, companyId, now = new Date()) {
  const days = sevenLocalDays(now);
  const hives = () => client.from('colmeias').select('id', { count: 'exact', head: true })
    .eq('empresa_dona_id', companyId);
  const [counts, trendData, recent] = await Promise.all([
    Promise.all([exactCount(hives()), ...['ativa', 'manutencao', 'inativa'].map(status => exactCount(hives().eq('status', status)))]),
    Promise.all(days.map(async day => ({
      label: day.label,
      value: await exactCount(client.from('manejos')
        .select('id,colmeias!manejos_colmeia_id_fkey!inner(empresa_dona_id)', { count: 'exact', head: true })
        .eq('colmeias.empresa_dona_id', companyId).gte('created_at', day.start).lt('created_at', day.end)),
    }))),
    client.from('manejos')
      .select('id,colmeia_id,saude,alimento,postura,created_at,colmeias!manejos_colmeia_id_fkey!inner(identificador,empresa_dona_id)')
      .eq('colmeias.empresa_dona_id', companyId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(5),
  ]);
  if (recent.error) throw recent.error;
  const [total, ativas, manutencao, inativas] = counts;
  return { metricas: { total, ativas, manutencao, inativas }, trendData, manejos: recent.data ?? [] };
}

// Advance by rows actually returned: a server may cap pages below the requested size.
// Stable unique ordering is supplied by each caller. Changes during paging are not a DB snapshot.
export async function readAllPages(makeQuery) {
  const rows = [];
  let total;
  do {
    const { data, count, error } = await makeQuery().range(rows.length, rows.length + 499);
    if (error) throw error;
    if (!Number.isSafeInteger(count) || count < 0 || !Array.isArray(data)) throw new Error('Listagem incompleta.');
    total = count;
    if (!data.length && rows.length < total) throw new Error('Listagem incompleta. Atualize a página.');
    rows.push(...data);
  } while (rows.length < total);
  return rows;
}

export async function loadAdminDashboard(client) {
  const [empresas, colmeias] = await Promise.all([
    readAllPages(() => client.from('profiles').select('id,nome,email,created_at', { count: 'exact' })
      .eq('role', 'empresa').order('nome').order('id')),
    readAllPages(() => client.from('colmeias').select('id,empresa_dona_id,status', { count: 'exact' }).order('id')),
  ]);
  return { empresas, colmeias };
}

export async function loadOperationalMap(client) {
  return readAllPages(() => client.from('colmeias')
    .select('id,identificador,status,profiles!empresa_dona_id(nome),manejos!manejos_colmeia_id_fkey(latitude,longitude,created_at)', { count: 'exact' })
    .eq('status', 'ativa').order('id')
    .not('manejos.latitude', 'is', null).not('manejos.longitude', 'is', null)
    .order('created_at', { referencedTable: 'manejos', ascending: false })
    .order('id', { referencedTable: 'manejos', ascending: false })
    .limit(1, { referencedTable: 'manejos' }));
}
