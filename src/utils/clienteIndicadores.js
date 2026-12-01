export const INDICADORES = [
  { key: 'colmeias_total', label: 'Quantidade total de colmeias' },
  { key: 'individuos_protegidos', label: 'Indivíduos protegidos em risco de extinção' },
  { key: 'colmeias_multiplicadas', label: 'Colmeias multiplicadas' },
  { key: 'renda_parceiro', label: 'Renda gerada para o parceiro', money: true },
  { key: 'familias_impactadas', label: 'Famílias impactadas' },
  { key: 'alunos_impactados', label: 'Alunos impactados' },
];

export function indicadoresForm(record) {
  return Object.fromEntries([
    ...INDICADORES.map(({ key }) => [key, record?.[key] == null ? '' : String(record[key]).replace('.', ',')]),
    ['data_referencia', record?.data_referencia ?? ''], ['observacao', record?.observacao ?? ''],
  ]);
}

export function parseIndicadores(form) {
  const values = {};
  const errors = {};
  for (const { key, money } of INDICADORES) {
    const text = String(form[key] ?? '').trim();
    if (!text) { values[key] = null; continue; }
    if (money) {
      if (!/^\d+([.,]\d{1,2})?$/.test(text)) errors[key] = 'Use reais não negativos, até duas casas e sem separador de milhar.';
      else {
        const [integer, decimal = ''] = text.replace(',', '.').split('.');
        values[key] = `${integer.replace(/^0+(?=\d)/, '')}.${decimal.padEnd(2, '0')}`;
      }
    } else if (!/^\d+$/.test(text) || Number(text) > 2147483647) {
      errors[key] = 'Informe um inteiro de 0 a 2.147.483.647 ou deixe em branco.';
    } else values[key] = Number(text);
  }
  const date = String(form.data_referencia ?? '');
  const parsedDate = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000') || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) errors.data_referencia = 'Informe uma data de referência válida.';
  values.data_referencia = date;
  const note = String(form.observacao ?? '').trim();
  if (note.length > 2000) errors.observacao = 'Use até 2000 caracteres.';
  values.observacao = note || null;
  return { values, errors };
}

export function formatIndicator(value, money = false) {
  if (value == null || value === '') return 'Sem informação';
  if (!money) return new Intl.NumberFormat('pt-BR').format(value);
  const [integer, decimal = ''] = String(value).split('.');
  return `R$ ${new Intl.NumberFormat('pt-BR').format(BigInt(integer))},${decimal.padEnd(2, '0')}`;
}

export function formatReference(value) {
  if (!value) return 'Sem informação';
  return value.split('-').reverse().join('/');
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s\p{Cc}]*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildIndicadoresCsv(organization, record) {
  const headers = ['Organização', 'Data de referência', ...INDICADORES.map(i => i.label + (i.money ? ' (R$)' : '')), 'Observação'];
  const row = [organization, record?.data_referencia ?? '', ...INDICADORES.map(({ key, money }) => {
    const value = record?.[key];
    if (value == null) return '';
    if (!money) return String(value);
    const [integer, decimal = ''] = String(value).split('.');
    return `${integer},${decimal.padEnd(2, '0')}`;
  }), record?.observacao ?? ''];
  return '\uFEFF' + [headers, row].map(r => r.map(csvCell).join(';')).join('\r\n');
}

export function downloadIndicadoresCsv(organization, record) {
  const url = URL.createObjectURL(new Blob([buildIndicadoresCsv(organization, record)], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `indicadores-cliente-${record?.data_referencia ?? 'sem-referencia'}.csv`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
