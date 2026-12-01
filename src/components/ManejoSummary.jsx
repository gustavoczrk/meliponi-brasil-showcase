import { manejoDetails } from '../utils/manejoFields';

export default function ManejoSummary({ manejo }) {
  return <dl className="my-4 grid min-w-0 gap-3 border-t border-border/30 pt-4 text-sm sm:grid-cols-2">
    {manejoDetails(manejo).map(([label, text]) => <div key={label} className="min-w-0 [overflow-wrap:anywhere]">
      <dt className="font-medium text-text-muted">{label}</dt><dd className="mt-1 text-text">{text}</dd>
    </div>)}
  </dl>;
}
