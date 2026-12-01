export default function Field({
  as: Component = 'input',
  id,
  label,
  children,
  helpText,
  error,
  className = '',
  controlClassName = '',
  ...props
}) {
  const messageId = `${id}-message`;
  const message = error || helpText;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-text">
        {label}
      </label>
      <Component
        {...props}
        id={id}
        aria-describedby={message ? messageId : props['aria-describedby']}
        aria-invalid={error ? 'true' : props['aria-invalid']}
        className={`min-h-11 w-full rounded-lg border border-border/50 bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/60 focus:border-primary focus:ring-2 focus:ring-focus/20 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-text-muted disabled:opacity-70 ${controlClassName}`}
      >
        {Component === 'select' ? children : undefined}
      </Component>
      {error ? (
        <p id={messageId} className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : (
        helpText && (
          <p id={messageId} className="mt-2 text-sm text-text-muted">
            {helpText}
          </p>
        )
      )}
    </div>
  );
}
