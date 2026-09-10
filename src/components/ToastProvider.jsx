import { Toaster } from 'react-hot-toast';
import { CheckCircle2, AlertCircle, Loader } from 'lucide-react';

const BASE_TOAST_STYLE = {
  maxWidth: 'min(28rem, calc(100vw - 2rem))',
  padding: '0.75rem 1rem',
  border: '1px solid var(--color-border)',
  borderRadius: '0.75rem',
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  fontFamily: 'var(--font-sans)',
  fontSize: '0.875rem',
  fontWeight: 500,
  lineHeight: 1.5,
  overflowWrap: 'anywhere',
  boxShadow: 'var(--shadow-lg)',
};

export default function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        className: 'relative flex items-start gap-3',
        style: BASE_TOAST_STYLE,
        success: {
          duration: 3000,
          style: {
            borderColor: 'color-mix(in srgb, var(--color-success) 30%, transparent)',
            background: 'var(--color-success-soft)',
            color: 'var(--color-success-foreground)',
          },
          icon: <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-success" aria-hidden="true" />,
        },
        error: {
          duration: 4000,
          style: {
            borderColor: 'color-mix(in srgb, var(--color-danger) 30%, transparent)',
            background: 'var(--color-danger-soft)',
            color: 'var(--color-danger-foreground)',
          },
          icon: <AlertCircle className="h-5 w-5 flex-shrink-0 text-danger" aria-hidden="true" />,
        },
        loading: {
          duration: Infinity,
          style: {
            borderColor: 'color-mix(in srgb, var(--color-neutral) 30%, transparent)',
            background: 'var(--color-neutral-soft)',
            color: 'var(--color-neutral-foreground)',
          },
          icon: <Loader className="h-5 w-5 flex-shrink-0 animate-spin text-neutral" aria-hidden="true" />,
        },
      }}
    />
  );
}
