// Receives only the complete, authorized collection from the selected context.
export function colmeiaSearch(colmeias, query, editors = {}, drafts = {}) {
  const term = query.trim().toLowerCase();
  const matches = new Set();
  const retained = new Set();
  for (const hive of colmeias) {
    if (!term || [hive.identificador, hive.id].some(value => String(value ?? '').toLowerCase().includes(term))) {
      matches.add(hive.id);
    } else if (editors[hive.id] || (Object.hasOwn(drafts, hive.id) && drafts[hive.id] !== (hive.tipo_caixa ?? ''))) {
      retained.add(hive.id);
    }
  }
  return { term, matches, retained, total: colmeias.length };
}
