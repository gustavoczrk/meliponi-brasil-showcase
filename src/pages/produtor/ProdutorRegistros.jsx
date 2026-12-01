import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOfflineManejos } from '../../hooks/useOfflineManejos';
import ProducerSendStatus from '../../components/ProducerSendStatus';
import Button from '../../components/ui/Button';
import QrCodeModal from '../../components/QrCodeModal';
import Badge from '../../components/ui/Badge';
import RecordIdentifiers from '../../components/RecordIdentifiers';
import { formatRecordDate, manejoIndicatorVariant } from '../../utils/recordPresentation';
import './ProdutorScanner.css';

export default function ProdutorRegistros() {
  const records = useOfflineManejos();
  const [child, setChild] = useState(null);
  const [selection, setSelection] = useState(null);
  const overlay = useRef(null);
  const opener = useRef(null);
  useEffect(() => {
    if (!child) return;
    const dialog = overlay.current?.querySelector('[role="dialog"]');
    if (!dialog) return;
    const trigger = opener.current;
    const controls = () => [...dialog.querySelectorAll('button:not(:disabled)')];
    controls()[0]?.focus();
    const keyboard = event => {
      if (event.key === 'Escape') { event.preventDefault(); setChild(null); }
      if (event.key !== 'Tab') return;
      const first = controls()[0], last = controls().at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('keydown', keyboard); if (trigger?.isConnected) trigger.focus(); };
  }, [child]);
  const confirmedIds = new Set(records.confirmedManejos.map(r => r.manejo_id));
  const groups = [
    ['Pendentes', records.pendingManejos.filter(item => !confirmedIds.has(item.payload.id)), 'pending'],
    ['Exigem ação', records.terminalManejos, 'terminal'],
    ['Confirmados', records.confirmedManejos, 'confirmed'],
  ];
  const selected = selection || (groups[1][1].length ? 'terminal' : groups[0][1].length ? 'pending' : groups[2][1].length ? 'confirmed' : 'pending');
  const [title, items, kind] = groups.find(([, , key]) => key === selected);
  return <><div inert={child ? true : undefined} className="mx-auto max-w-xl space-y-6 [overflow-wrap:anywhere]">
    <Link to="/produtor" className="inline-flex min-h-11 items-center font-semibold text-primary">Voltar ao início</Link>
    <header><h1 className="font-display text-2xl font-semibold">Registros neste aparelho</h1>
      <p className="mt-2 text-sm text-text-muted">Somente os dados locais da sua conta neste navegador. Recibos confirmados não são o histórico completo do servidor. Não apague os dados do navegador para tentar reenviar.</p>
    </header>
    {records.recordsStatus !== 'ready' ? <ProducerSendStatus records={records} /> : <>
      <div role="group" aria-label="Situação dos registros" className="flex flex-wrap gap-2">
        {groups.map(([label, rows, key]) => <Button key={key} type="button" variant={selected === key ? 'primary' : 'secondary'} aria-pressed={selected === key} onClick={() => setSelection(key)}>{label} ({rows.length})</Button>)}
      </div>
      <section aria-label={title}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {!items.length && <p role="status" className="text-sm text-text-muted">Nenhum registro nesta situação neste aparelho.</p>}
      <ul className="grid min-w-0 gap-4">
        {items.map(item => {
          const id = item.payload?.id || item.manejo_id;
          const date = formatRecordDate(item.payload?.ocorrido_em || item.ocorrido_em || item.created_at);
          const division = item.payload?.dividiu === true || Boolean(item.filha);
          return <li key={id} className="min-w-0 rounded-xl border border-border/25 bg-surface p-4 text-sm shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{division ? 'Divisão' : 'Manejo'}</h3>
              <Badge variant={kind === 'confirmed' ? 'success' : 'warning'}>{kind === 'confirmed' ? 'Confirmado remotamente' : kind === 'terminal' ? 'Exige ação' : 'Pendente de confirmação'}</Badge>
            </div>
            {date && <p className="mt-3 text-text-muted">{item.payload?.ocorrido_em || item.ocorrido_em ? 'Ocorrido em' : 'Registrado em'}: {date}</p>}
            {item.payload && <div className="mt-3 flex flex-wrap gap-2">
              {['saude','alimento','postura'].filter(key => item.payload[key]).map(key => <Badge key={key} variant={manejoIndicatorVariant(key,item.payload[key])}>{({saude:'Saúde',alimento:'Alimento',postura:'Postura'})[key]}: {item.payload[key]}</Badge>)}
            </div>}
            {item.payload?.observacoes && <p className="mt-3 whitespace-pre-wrap leading-6">{item.payload.observacoes}</p>}
            {kind === 'pending' && <p className="mt-2">Dados preservados. O envio será tentado com conexão, mantendo a mesma operação. Não registre novamente para substituir este envio.</p>}
            {kind === 'terminal' && <p role="alert" className="mt-2 text-warning-foreground">{item.terminal_error?.message} O envio automático foi interrompido. Preserve o registro e procure a empresa responsável.</p>}
            {kind !== 'confirmed' && item.payload?.dividiu && <p className="mt-2">Filha ainda não confirmada. QR indisponível.</p>}
            {kind === 'confirmed' && item.filha && <div className="mt-3">
              <p>Filha confirmada{item.filha.identificador ? <>: <strong>{item.filha.identificador}</strong></> : '. Identificação não disponível no recibo.'}</p>
              {item.filha.id && item.filha.identificador && <Button type="button" variant="secondary" className="mt-2" aria-label={`Ver QR da filha ${item.filha.identificador}`} onClick={event => { opener.current = event.currentTarget; setChild(item.filha); }}>Ver QR da filha</Button>}
            </div>}
            <RecordIdentifiers identifiers={[["UUID do manejo",id],["UUID da colmeia",item.payload?.colmeia_id],["UUID da filha",kind === 'confirmed' ? item.filha?.id : null]]} />
          </li>;
        })}
      </ul>
    </section></>}
  </div><div ref={overlay} className="scanner-qr"><QrCodeModal colmeia={child} onClose={() => setChild(null)} /></div></>;
}
