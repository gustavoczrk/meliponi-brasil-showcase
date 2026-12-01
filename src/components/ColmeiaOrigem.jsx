import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function ColmeiaOrigem({ colmeia, basePath }) {
  const motherId = colmeia.mae_colmeia_id;
  const operationId = colmeia.divisao_manejo_id;
  const [origin, setOrigin] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!motherId || !operationId) return undefined;
    let current = true;
    Promise.all([
      supabase.from('colmeias').select('id,identificador').eq('id', motherId).maybeSingle(),
      supabase.from('manejos').select('id,colmeia_id,dividiu,metodo_divisao,ocorrido_em').eq('id', operationId).eq('colmeia_id', motherId).eq('dividiu', true).maybeSingle(),
    ]).then(([mother, operation]) => {
      if (current) setOrigin({ motherId, operationId, retry, mother: mother.data, operation: operation.data, failed: Boolean(mother.error || operation.error) });
    }).catch(() => { if (current) setOrigin({ motherId, operationId, retry, failed: true }); });
    return () => { current = false; };
  }, [motherId, operationId, retry]);
  if (!motherId) return null;
  const ready = origin?.motherId === motherId && origin?.operationId === operationId && origin?.retry === retry;
  const mother = ready && origin.mother;
  const operation = ready && origin.operation;
  const date = operation?.ocorrido_em && new Date(operation.ocorrido_em);
  return <section aria-label="Origem da divisão" className="my-6 space-y-2 border-y border-border/30 py-5 [overflow-wrap:anywhere]">
    <h2 className="font-semibold">Origem da divisão</h2>
    {!ready ? <p role="status">Carregando origem…</p> : <>
      <p>Mãe: {mother?.identificador ? <Link to={`${basePath}/${mother.id}`} className="font-semibold text-primary underline">{mother.identificador}</Link> : 'Não disponível para consulta nesta sessão.'}</p>
      <p>Método: {operation?.metodo_divisao || 'Não disponível para consulta nesta sessão.'}</p>
      <p>Data da divisão: {date && !Number.isNaN(date.getTime()) ? <time dateTime={operation.ocorrido_em}>{date.toLocaleString('pt-BR')}</time> : 'Não disponível para consulta nesta sessão.'}</p>
      <details className="pt-2 text-sm text-text-muted"><summary className="cursor-pointer py-2">Identificadores UUID</summary><p>Filha: {colmeia.id}</p><p>Mãe: {motherId}</p></details>
      {origin.failed && <p role="alert">Não foi possível carregar toda a origem. <button type="button" className="font-semibold text-primary underline" onClick={() => setRetry(n => n + 1)}>Tentar novamente</button></p>}
    </>}
  </section>;
}
