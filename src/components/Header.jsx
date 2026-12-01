import { Menu } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const ROLE_LABELS = {
  admin: 'Administrador',
  empresa: 'Empresa',
  produtor: 'Produtor',
  cliente: 'Cliente',
};

export default function Header({ onMenuClick }) {
  const { profile, isLoading } = useAuth();

  const nome = profile?.nome || 'Usuário';
  const cargo = ROLE_LABELS[profile?.role] || profile?.role || '—';
  const inicial = nome.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-10 shrink-0 border-b border-border/20 bg-surface-soft px-4 shadow-sm lg:px-8 min-[1200px]:hidden">
      <div className="atlas-frame flex h-14 items-center justify-between">
        <button
          type="button"
          className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus min-[1200px]:hidden"
          onClick={onMenuClick}
          aria-label="Abrir menu"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 justify-end pl-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0 text-right">
              <p className="max-w-64 truncate text-sm font-semibold text-text">
                {isLoading ? 'Carregando...' : nome}
              </p>
              <p className="text-xs text-text-muted">
                {isLoading ? '...' : cargo}
              </p>
            </div>
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-bold text-primary ring-1 ring-primary/20"
              aria-hidden="true"
            >
              {isLoading ? '…' : inicial}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
