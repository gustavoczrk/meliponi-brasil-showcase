import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Sidebar from './Sidebar';
import Header from './Header';
import InstallPrompt from './InstallPrompt';

export default function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  return (
    <div className="relative flex h-screen bg-surface-soft text-text">
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
        onLogout={handleLogout} 
      />

      <div className="min-w-0 flex-1 scroll-pt-16 overflow-y-auto min-[1200px]:scroll-pt-0">
        <Header onMenuClick={() => setIsSidebarOpen(true)} />

        <main className="min-w-0 px-4 pb-8 pt-4 lg:px-8 lg:pb-12 lg:pt-6">
          <div className="atlas-frame">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Componente flutuante do PWA inserido aqui, abrangendo toda a aplicação */}
      <InstallPrompt />
    </div>
  );
}
