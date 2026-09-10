import { useState, useEffect } from 'react';
import { Download } from 'lucide-react';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    // Intercepta o evento nativo do navegador que diz "Este site pode ser instalado"
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault(); // Impede que o mini-aviso padrão do Chrome apareça sozinho
      setDeferredPrompt(e); // Guarda o evento para usarmos no botão
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Se o usuário instalou, esconde o botão
    window.addEventListener('appinstalled', () => {
      setIsInstallable(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Dispara o modal nativo de instalação do sistema operacional
    deferredPrompt.prompt();

    // Aguarda a resposta do usuário (Aceitou ou Recusou?)
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setIsInstallable(false);
    }
    
    setDeferredPrompt(null);
  };

  if (!isInstallable) return null; // Só aparece se o navegador suportar e ainda não estiver instalado

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-md">
      <div className="bg-amber-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center justify-between">
        <div className="flex flex-col">
          <span className="font-bold text-sm">Instalar Aplicativo</span>
          <span className="text-xs text-amber-100">Acesse mais rápido no campo</span>
        </div>
        <button 
          onClick={handleInstallClick}
          className="flex items-center gap-2 bg-white text-amber-600 px-3 py-1.5 rounded-md text-sm font-bold shadow hover:bg-amber-50 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Instalar
        </button>
      </div>
    </div>
  );
}