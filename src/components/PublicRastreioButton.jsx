import { ExternalLink } from 'lucide-react';
import { getRastreioUrl } from '../utils/colmeiaId';

/**
 * @param {{ colmeiaId?: string, disabled?: boolean, className?: string }} props
 */
export default function PublicRastreioButton({ colmeiaId, disabled = false, className = '' }) {
  const handleOpenPublicPage = () => {
    if (!colmeiaId) return;
    window.open(getRastreioUrl(colmeiaId), '_blank', 'noopener,noreferrer');
  };

  return (
    <button
      type="button"
      onClick={handleOpenPublicPage}
      disabled={disabled || !colmeiaId}
      aria-label="Abrir página pública de rastreio em nova aba"
      className={className}
    >
      <ExternalLink className="h-4 w-4" />
      Ver página pública
    </button>
  );
}
