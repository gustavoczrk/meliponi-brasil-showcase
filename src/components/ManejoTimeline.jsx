import Badge from './ui/Badge';
import EmptyState from './EmptyState';
import ManejoSummary from './ManejoSummary';
import { formatRecordDate, manejoIndicatorVariant } from '../utils/recordPresentation';
import './ManejoTimeline.css';

export default function ManejoTimeline({ manejos }) {
  return <section className="manejo-timeline min-w-0" aria-label="Timeline de manejos">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-display text-lg font-semibold">Timeline de Manejos</h2><p className="mt-1 text-sm text-text-muted">Registros mais recentes feitos em campo.</p></div>
      <span className="rounded-full bg-surface px-3 py-1 text-sm text-text-muted">{manejos.length} registro(s)</span>
    </header>
    {!manejos.length ? <EmptyState subtitle="Quando um produtor registrar um manejo, ele aparecerá nesta timeline." />
      : <div className="grid min-w-0 gap-4">{manejos.map((manejo, index) => {
        const date = formatRecordDate(manejo.created_at);
        return <details key={manejo.id} open={index === 0} className="manejo-timeline-card min-w-0 rounded-xl border border-border/25 bg-surface shadow-sm">
          <summary className="cursor-pointer rounded-xl p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:p-5">
            <span className="ml-1 text-xs font-semibold uppercase tracking-wider text-text-muted">{index === 0 ? 'Registro mais recente' : 'Data do manejo'}</span>
            <span className="mt-2 block font-display text-lg font-semibold">{date ? <time dateTime={manejo.created_at}>{date}</time> : 'Data não informada'}</span>
            <span className="mt-3 flex flex-wrap gap-2">
              <Badge variant={manejoIndicatorVariant('saude',manejo.saude)}>Saúde: {manejo.saude || 'N/A'}</Badge>
              <Badge variant={manejoIndicatorVariant('alimento',manejo.alimento)}>Alimento: {manejo.alimento || 'N/A'}</Badge>
              <Badge variant={manejoIndicatorVariant('postura',manejo.postura)}>Postura: {manejo.postura || 'N/A'}</Badge>
              <Badge variant="neutral">Divisão: {manejo.dividiu == null ? 'Não informado' : manejo.dividiu ? 'Sim' : 'Não'}</Badge>
            </span>
            <span className="mt-3 block text-xs font-medium text-primary">Abrir ou recolher detalhes</span>
          </summary>
          <div className="space-y-5 border-t border-border/20 p-4 [overflow-wrap:anywhere] sm:p-5">
            <section aria-label="Atos de manejo"><h3 className="font-semibold">Atos de manejo</h3><ManejoSummary manejo={manejo} /></section>
            {manejo.observacoes && <section aria-label="Observações"><h3 className="mb-2 font-semibold">Observações</h3><p className="whitespace-pre-wrap text-sm leading-7">{manejo.observacoes}</p></section>}
            <section aria-label="Localização registrada" className="border-t border-border/20 pt-4 text-xs text-text-muted">
              <h3 className="mb-3 font-medium">Localização registrada</h3>
              <dl className="grid grid-cols-2 gap-3"><div><dt>Latitude</dt><dd className="mt-1">{manejo.latitude ?? 'N/A'}</dd></div><div><dt>Longitude</dt><dd className="mt-1">{manejo.longitude ?? 'N/A'}</dd></div></dl>
            </section>
          </div>
        </details>;
      })}</div>}
  </section>;
}
