import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sevenLocalDays, loadCompanyDashboard, readAllPages, loadAdminDashboard } from '../../src/lib/dashboardData.js';
import { buildManejosCsv } from '../../src/utils/manejoCsv.js';

function clientFor(tables, cap = 1000, fail = () => false) {
  return { from(table) {
    const filters = [], orders = []; let head = false, from = 0, to = Infinity;
    const q = {
      select(_columns, options = {}) { head = options.head; return q; },
      eq(key, val) { filters.push(row => (key === 'colmeias.empresa_dona_id' ? row.colmeias.empresa_dona_id : row[key]) === val); return q; },
      gte(key, val) { filters.push(row => row[key] >= val); return q; },
      lt(key, val) { filters.push(row => row[key] < val); return q; },
      order(key, { ascending = true } = {}) { orders.push([key, ascending]); return q; },
      limit(n) { to = n - 1; return q; }, range(a, b) { from = a; to = b; return q; },
      then(resolve, reject) {
        if (fail(table, head)) return Promise.resolve({ error: new Error('API unavailable') }).then(resolve, reject);
        const rows = tables[table].filter(row => filters.every(f => f(row))).sort((a, b) => {
          for (const [key, asc] of orders) if (a[key] !== b[key]) return (a[key] < b[key] ? -1 : 1) * (asc ? 1 : -1);
          return 0;
        });
        return Promise.resolve({ data: head ? null : rows.slice(from, Math.min(to + 1, from + cap)), count: rows.length, error: null }).then(resolve, reject);
      },
    }; return q;
  } };
}

test('seven local calendar days include year and half-open contiguous boundaries', () => {
  const days = sevenLocalDays(new Date(2027, 0, 3, 18));
  assert.equal(days.length, 7);
  assert.equal(new Date(days[0].start).getFullYear(), 2026);
  assert.equal(new Date(days[6].start).getDate(), 3);
  for (let i = 1; i < days.length; i++) assert.equal(days[i - 1].end, days[i].start);
  for (const day of days) assert.equal(new Date(day.start).getHours(), 0);
});

test('company counts exceed both 15 recent rows and API cap; exclude other tenant/year and exact end', async () => {
  const now = new Date(2027, 0, 3, 12), days = sevenLocalDays(now), start = days[6].start;
  const manejos = Array.from({ length: 1021 }, (_, id) => ({ id, created_at: start, colmeias: { empresa_dona_id: 'mine' } }));
  manejos.push({ id: 2000, created_at: days[6].end, colmeias: { empresa_dona_id: 'mine' } }, { id: 2001, created_at: new Date(2026, 0, 3).toISOString(), colmeias: { empresa_dona_id: 'mine' } }, { id: 2002, created_at: start, colmeias: { empresa_dona_id: 'foreign' } });
  const colmeias = Array.from({ length: 1007 }, (_, id) => ({ id, empresa_dona_id: 'mine', status: 'ativa' }));
  const result = await loadCompanyDashboard(clientFor({ manejos, colmeias }), 'mine', now);
  assert.equal(result.metricas.total, 1007); assert.equal(result.metricas.ativas, 1007);
  assert.equal(result.trendData.reduce((s, d) => s + d.value, 0), 1021);
  assert.equal(result.manejos.length, 5);
});

test('failed exact counts reject the snapshot rather than reporting zero', async () => {
  await assert.rejects(loadCompanyDashboard(clientFor({ colmeias: [], manejos: [] }, 1000, (_, head) => head), 'mine'), /API unavailable/);
});

test('admin pagination passes lower server cap, including duplicate institution names', async () => {
  const profiles = Array.from({ length: 1003 }, (_, id) => ({ id, nome: 'same', role: 'empresa' }));
  const colmeias = Array.from({ length: 1204 }, (_, id) => ({ id, empresa_dona_id: id % 3, status: 'ativa' }));
  const result = await loadAdminDashboard(clientFor({ profiles, colmeias }, 73));
  assert.deepEqual(result.empresas, profiles); assert.deepEqual(result.colmeias, colmeias);
});

test('pagination fails visibly when a promised remaining page is unavailable', async () => {
  await assert.rejects(readAllPages(() => ({ range: async () => ({ data: [], count: 4 }) })), /incompleta/);
});

// Independent CSV reader, including quoted embedded CRLF and escaped quotes.
function parse(csv) {
  const rows = []; let row = [], value = '', quoted = false;
  csv = csv.replace(/^\uFEFF/, '');
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') { if (quoted && csv[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && (c === ',' || c === '\r')) { row.push(value); value = ''; if (c === '\r') { rows.push(row); row = []; assert.equal(csv[++i], '\n'); } }
    else value += c;
  }
  assert.equal(quoted, false); row.push(value); rows.push(row); return rows;
}

test('CSV round-trips commas, quotes, CRLF, accents, dates and structured units', () => {
  const manejo = { created_at: '2026-11-10T12:30:00Z', profiles: { nome: 'José, "campo"' }, observacoes: 'linha 1\r\nlinha "2", pólen', latitude: 0, longitude: -47.5,
    manejo_propolis: true, propolis_gramas: 1.25, manejo_mel: true, mel_gramas: 100.5, forneceu_alimento: true, alimentos_fornecidos: ['pólen', 'cera'], peso_kg: 0 };
  const csv = buildManejosCsv([manejo, { created_at: manejo.created_at }]);
  assert.ok(csv.startsWith('\uFEFF'));
  const [headers, row, legacy] = parse(csv);
  assert.equal(headers.length, 14); for (const r of [row, legacy]) assert.equal(r.length, headers.length);
  assert.equal(row[1], manejo.profiles.nome); assert.equal(row[5], manejo.observacoes);
  assert.equal(row[6], '0'); assert.equal(row[7], '-47.5');
  assert.equal(row[9], 'Sim — 1.25 g'); assert.equal(row[10], 'Sim — 100.5 g');
  assert.equal(row[11], 'Sim — pólen, cera'); assert.equal(row[13], '0 kg');
  assert.equal(legacy[6], 'N/A'); assert.ok(legacy.slice(8).every(v => v === 'Não informado'));
  assert.equal(headers[0], 'Data de registro');
});

test('spreadsheet formulas in user text are exported as text; numeric GPS stays numeric', () => {
  for (const value of ['=1+1', '+SUM(A1)', '-1+1', '@test', '\t =1']) {
    const [, row] = parse(buildManejosCsv([{ created_at: '2026-11-10', profiles: { nome: value }, observacoes: value, longitude: -1 }]));
    assert.equal(row[1], "'" + value); assert.equal(row[5], "'" + value); assert.equal(row[7], '-1');
  }
});
