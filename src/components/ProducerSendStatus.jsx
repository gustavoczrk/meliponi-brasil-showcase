import Button from './ui/Button';

export default function ProducerSendStatus({ records }) {
  const { recordsStatus, refreshRecords, pendingManejos, terminalManejos, confirmedManejos } = records;
  if (recordsStatus === 'loading') return <p role="status">Lendo os envios deste aparelho…</p>;
  if (recordsStatus === 'error') return <div role="alert">
    <p>Não foi possível ler os registros deste aparelho. Os dados foram preservados.</p>
    <Button type="button" variant="secondary" className="mt-3" onClick={refreshRecords}>Tentar ler novamente</Button>
  </div>;
  const confirmedIds = new Set(confirmedManejos.map(r => r.manejo_id));
  const pending = pendingManejos.filter(item => !confirmedIds.has(item.payload.id));
  return <section aria-label="Situação dos envios neste aparelho" className="border-y border-border/30 py-5">
    <h2 className="font-semibold">Envios neste aparelho</h2>
    <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
      {[[pending.length, 'Pendentes'], [confirmedManejos.length, 'Confirmados'], [terminalManejos.length, 'Exigem ação']].map(([count, label]) => <div key={label}>
        <dt className="text-text-muted">{label}</dt><dd className="mt-1 text-xl font-semibold">{count}</dd>
      </div>)}
    </dl>
    <p className="mt-4 text-sm text-text-muted">Pendente no dispositivo não significa enviado. Esta situação não é o histórico completo do servidor.</p>
  </section>;
}
