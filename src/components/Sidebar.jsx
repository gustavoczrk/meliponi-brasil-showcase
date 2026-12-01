import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, ScanLine, ClipboardList, LogOut, Box, Users, BookOpen, Building2, Handshake, MapPin } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import logoWhite from '../assets/logos/MELIPONI-LOGO-HORIZONTAL-WHITE-CENTRALIZADA@4x-8.png';
import AppVersionControls from './AppVersionControls';

const GUIA_ITEM = { title: 'Guia de Uso', path: '/guia', icon: BookOpen };

const ROLE_LABELS = {
  admin: 'Administrador',
  empresa: 'Empresa',
  produtor: 'Produtor',
  cliente: 'Cliente',
};

const menuConfig = {
  admin: [
    { title: 'Dashboard Geral', path: '/admin', icon: LayoutDashboard },
    { title: 'Colmeias e equipe', path: '/admin/operacao', icon: Box },
    { title: 'Empresas parceiras', path: '/admin/gestao', icon: Users },
    { title: 'Organizações cliente', path: '/admin/clientes', icon: Building2 },
    { title: 'Adoções', path: '/admin/adocoes', icon: Handshake },
    { title: 'Propriedades e alocações', path: '/admin/propriedades', icon: MapPin },
    GUIA_ITEM,
  ],
  empresa: [
    { title: 'Painel da Empresa', path: '/empresa/painel', icon: ClipboardList },
    { title: 'Gestão de Colmeias', path: '/empresa/colmeias', icon: Box },
    { title: 'Equipe de Campo', path: '/empresa/equipe', icon: Users },
    GUIA_ITEM,
  ],
  produtor: [
    { title: 'Início', path: '/produtor', icon: LayoutDashboard },
    { title: 'Registrar manejo', path: '/produtor/scanner', icon: ScanLine },
    { title: 'Registros neste aparelho', path: '/produtor/registros', icon: ClipboardList },
    GUIA_ITEM,
  ],
  cliente: [
    { title: 'Minha organização', path: '/cliente', icon: Building2 },
  ],
};

export default function Sidebar({ isOpen, onClose, onLogout }) {
  const location = useLocation();
  const { role, profile, isLoading } = useAuth();
  const menuItems = menuConfig[role] ?? [];
  const nome = profile?.nome || 'Usuário';
  const cargo = ROLE_LABELS[role] || role || '—';

  return (
    <>
      {/* Overlay para Mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-[65] bg-brand-deep/60 min-[1200px]:hidden"
          onClick={onClose}
        />
      )}

      <aside className={`
        fixed inset-y-0 left-0 z-[70] flex w-64 shrink-0 flex-col bg-brand-deep text-white transition-transform duration-300 min-[1200px]:static min-[1200px]:z-30 min-[1200px]:w-60 min-[1200px]:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex h-14 shrink-0 items-center justify-center overflow-hidden px-4">
          <img
            src={logoWhite}
            alt="Meliponi Brasil"
            className="w-52 max-w-none"
          />
        </div>

        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Navegação principal">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`
                  flex min-h-11 items-center gap-3 rounded-lg border-l-4 px-3 py-2 text-sm font-medium transition-colors
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-light
                  ${isActive
                    ? 'border-brand-amber bg-brand-light text-brand-deep'
                    : 'border-transparent text-white/75 hover:bg-white/10 hover:text-white'}
                `}
                onClick={onClose}
                aria-current={isActive ? 'page' : undefined}
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.title}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 max-h-[45dvh] overflow-y-auto border-t border-white/15 p-4">
          <AppVersionControls />
          <div className="mb-3 hidden min-w-0 border-b border-white/15 px-3 pb-4 min-[1200px]:block">
            <p className="truncate text-sm font-semibold text-white">
              {isLoading ? 'Carregando...' : nome}
            </p>
            <p className="mt-1 truncate text-xs text-white/60">
              {isLoading ? '...' : cargo}
            </p>
          </div>
          <button 
            type="button"
            onClick={onLogout}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-brand-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-light"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            Sair do Sistema
          </button>
        </div>
      </aside>
    </>
  );
}
