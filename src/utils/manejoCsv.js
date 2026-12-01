import { manejoDetails } from './manejoFields.js';

function cell(value) {
  let text = String(value ?? '');
  // User-entered text must remain text when opened in a spreadsheet.
  if (typeof value === 'string' && /^[\s\p{Cc}]*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildManejosCsv(manejos) {
  const headers = ['Data de registro', 'Produtor Responsável', 'Status de Saúde', 'Nível de Alimento',
    'Padrão de Postura', 'Observações', 'Latitude', 'Longitude', ...manejoDetails({}).map(([label]) => label)];
  const rows = manejos.map(manejo => [
    new Date(manejo.created_at).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }),
    manejo.profiles?.nome || 'N/A', manejo.saude || 'N/A', manejo.alimento || 'N/A', manejo.postura || 'N/A',
    manejo.observacoes ?? '', manejo.latitude ?? 'N/A', manejo.longitude ?? 'N/A',
    ...manejoDetails(manejo).map(([, value]) => value),
  ]);
  return '\uFEFF' + [headers, ...rows].map(row => row.map(cell).join(',')).join('\r\n');
}

export function exportToCSV(manejos, nomeArquivo) {
  if (!manejos?.length) return;
  const url = URL.createObjectURL(new Blob([buildManejosCsv(manejos)], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo.endsWith('.csv') ? nomeArquivo : `${nomeArquivo}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
