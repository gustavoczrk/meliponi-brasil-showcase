import { useRef, useState } from 'react';
import Button from './ui/Button';

function Identifier({ label, value }) {
  const field = useRef(null);
  const [feedback, setFeedback] = useState('');
  const selectValue = () => {
    if (!field.current) return;
    const range = document.createRange();
    range.selectNodeContents(field.current);
    const selection = window.getSelection();
    selection?.removeAllRanges(); selection?.addRange(range);
  };
  return <div className="min-w-0 space-y-2">
    <p className="text-xs font-medium text-text-muted">{label}</p>
    <code ref={field} data-record-identifier tabIndex={0} aria-label={`${label}: ${value}`} onFocus={selectValue}
      className="block w-full select-all whitespace-pre-wrap rounded-lg border border-border/30 bg-surface-soft p-2 font-mono text-xs leading-5 text-text [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-focus">{value}</code>
    <Button type="button" variant="secondary" aria-label={`Copiar ${label}: ${value}`} onClick={async () => {
      try { await navigator.clipboard.writeText(value); setFeedback(`${label} copiado.`); }
      catch { setFeedback('Não foi possível copiar automaticamente. O identificador foi selecionado para cópia manual.'); field.current?.focus(); selectValue(); }
    }}>Copiar</Button>
    <p role="status" className="text-xs text-text-muted">{feedback}</p>
  </div>;
}

export default function RecordIdentifiers({ identifiers }) {
  const available = identifiers.filter(([, value]) => typeof value === 'string' && value.length);
  if (!available.length) return null;
  return <details className="mt-4 border-t border-border/20 pt-2">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-focus">Identificadores completos</summary>
    <div className="grid min-w-0 gap-4 pb-2 sm:grid-cols-2">
      {available.map(([label, value]) => <Identifier key={label} label={label} value={value} />)}
    </div>
  </details>;
}
