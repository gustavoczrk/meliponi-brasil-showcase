const VARIANT_CLASSES = {
  success: 'border-success/30 bg-success-soft text-success-foreground',
  warning: 'border-warning/30 bg-warning-soft text-warning-foreground',
  danger: 'border-danger/30 bg-danger-soft text-danger-foreground',
  neutral: 'border-neutral/30 bg-neutral-soft text-neutral-foreground',
};

export default function Badge({ variant = 'neutral', className = '', children, ...props }) {
  const variantClasses = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;

  return (
    <span
      {...props}
      className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-5 whitespace-normal break-words ${variantClasses} ${className}`}
    >
      {children}
    </span>
  );
}
