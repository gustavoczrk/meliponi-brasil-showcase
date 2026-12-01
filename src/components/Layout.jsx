import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Sidebar from './Sidebar';
import Header from './Header';
import InstallPrompt from './InstallPrompt';
import { requestEditorExit } from '../lib/editorExit';

export default function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await requestEditorExit(async commit => {
      const { error } = await supabase.auth.signOut();
      if (!error) commit(() => navigate('/login'));
    });
  };

  return (
    <div className="app-layout relative flex h-full min-h-0 bg-surface-soft text-text">
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
        onLogout={handleLogout} 
      />

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <Header onMenuClick={() => setIsSidebarOpen(true)} />

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto scroll-pt-4 px-4 pb-8 pt-4 lg:px-8 lg:pb-12 lg:pt-6">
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
