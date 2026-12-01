export default function Card({ className = '', children, ...props }) {
  return (
    <div
      {...props}
      className={`ui-surface rounded-xl border border-border/30 bg-surface shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}
