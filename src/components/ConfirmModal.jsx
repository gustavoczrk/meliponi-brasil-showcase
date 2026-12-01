import { useEffect, useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from './ui/Button';

/**
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   onConfirm: () => void,
 *   title: string,
 *   message: string,
 *   isLoading?: boolean,
 *   confirmText?: string,
 *   confirmVariant?: 'primary' | 'destructive',
 * }} props
 */
export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  isLoading = false,
  confirmText = 'Confirmar',
  confirmVariant = 'destructive',
}) {
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isLoading) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLoading, isOpen, onClose]);

  const handleClose = () => {
    if (isLoading) return;
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-deep/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      aria-busy={isLoading || undefined}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={handleClose}
        disabled={isLoading}
        aria-label="Fechar modal"
        tabIndex={-1}
      />

      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-border/30 bg-surface p-5 shadow-lg sm:p-6">
        <div className="flex gap-4">
          <div
            className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${
              confirmVariant === 'destructive' ? 'bg-danger-soft' : 'bg-primary/10'
            }`}
          >
            <AlertTriangle
              className={`h-5 w-5 ${confirmVariant === 'destructive' ? 'text-danger' : 'text-primary'}`}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="break-words text-lg font-semibold text-text">
              {title}
            </h2>
            <p id={messageId} className="mt-2 break-words text-sm leading-relaxed text-text-muted">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isLoading}
            className="w-full sm:w-auto"
            autoFocus
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            onClick={onConfirm}
            loading={isLoading}
            className="w-full sm:w-auto"
          >
            {isLoading ? 'Processando...' : confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
