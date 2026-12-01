import { Inbox } from 'lucide-react';

/**
 * @param {{ icon?: import('lucide-react').LucideIcon, title?: string, subtitle?: string, className?: string }} props
 */
export default function EmptyState({
  icon = Inbox,
  title = 'Nenhum dado encontrado',
  subtitle = 'Não há registros para exibir no momento.',
  className = '',
}) {
  const IconComponent = icon;

  return (
    <div
      className={`empty-state ui-inset flex flex-col items-center justify-center min-w-0 gap-0 px-4 py-8 text-center sm:px-6 ${className}`}
      role="status"
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface-accent text-text-muted">
        <IconComponent className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="break-words font-semibold text-text">{title}</p>
      {subtitle && (
        <p className="mt-1 max-w-sm break-words text-sm leading-6 text-text-muted">{subtitle}</p>
      )}
    </div>
  );
}
