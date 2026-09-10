import { ChevronDown } from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'ativa', label: 'Ativa' },
  { value: 'manutencao', label: 'Em Manutenção' },
  { value: 'inativa', label: 'Inativa' },
];

const BASE_CLASS =
  'appearance-none cursor-pointer outline-none focus:ring-2 focus:ring-offset-1 rounded-full px-3 py-1 pr-8 text-sm font-medium border transition-colors disabled:cursor-not-allowed disabled:opacity-50';

/** @param {string} status */
function getColmeiaStatusBadgeClass(status) {
  switch (status) {
    case 'ativa':
      return 'border-success/30 bg-success-soft text-success-foreground focus:ring-success';
    case 'manutencao':
      return 'border-warning/30 bg-warning-soft text-warning-foreground focus:ring-warning';
    case 'inativa':
      return 'border-neutral/30 bg-neutral-soft text-neutral-foreground focus:ring-neutral';
    default:
      return 'border-neutral/30 bg-neutral-soft text-neutral-foreground focus:ring-neutral';
  }
}

/** @param {string} status */
function getColmeiaStatusChevronClass(status) {
  switch (status) {
    case 'ativa':
      return 'text-success-foreground';
    case 'manutencao':
      return 'text-warning-foreground';
    case 'inativa':
      return 'text-neutral-foreground';
    default:
      return 'text-neutral-foreground';
  }
}

/**
 * @param {{ value: string, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void, disabled?: boolean }} props
 */
export default function ColmeiaStatusSelect({ value, onChange, disabled = false }) {
  const status = value || 'ativa';
  const badgeClass = getColmeiaStatusBadgeClass(status);
  const chevronClass = getColmeiaStatusChevronClass(status);

  return (
    <div className="relative inline-flex">
      <select
        value={status}
        onChange={onChange}
        disabled={disabled}
        aria-label="Status da colmeia"
        className={`${BASE_CLASS} ${badgeClass}`}
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-surface text-text">
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 ${chevronClass}`}
        aria-hidden
      />
    </div>
  );
}
