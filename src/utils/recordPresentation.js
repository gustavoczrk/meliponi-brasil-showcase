export function formatRecordDate(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toLocaleString('pt-BR', { day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit' });
}

export function manejoIndicatorVariant(kind, value) {
  const text = String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const variants = {
    saude: { boa:'success', regular:'warning', critica:'danger' },
    alimento: { alto:'success', medio:'warning', baixo:'warning' },
    postura: { excelente:'success', falha:'warning', ausente:'danger' },
  };
  return variants[kind]?.[text] || 'neutral';
}
