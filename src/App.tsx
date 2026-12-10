import React from 'react';
import { OSProvider, useOS } from './context/OSContext';
import { Desktop } from './components/Desktop/Desktop';
import { WindowManager } from './components/WindowManager/WindowManager';
import { Taskbar } from './components/Taskbar/Taskbar';
import { LockScreen } from './components/System/LockScreen';
import { PowerOverlay } from './components/System/PowerOverlay';
import { NotificationToast } from './components/System/NotificationToast';
import { AuthModal } from './components/System/AuthModal';
import { HtmlLaunchDialog } from './components/System/HtmlLaunchDialog';

function DesktopSimulatorContent() {
  const { currentUser, authLoading } = useOS();

  // Política fail-closed: mientras se valida la sesión con el backend, no se expone el escritorio
  if (authLoading) {
    return (
      <div className="relative h-screen w-screen overflow-hidden select-none bg-slate-950 font-sans flex flex-col items-center justify-center text-white gap-4">
        <div className="w-10 h-10 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 animate-spin" />
        <p className="text-xs text-slate-300 tracking-wide">
          Verificando sesión de dominio institucional...
        </p>
      </div>
    );
  }

  // Acceso obligatorio mediante usuario de dominio (Keycloak / Zentyal AD), sin modo invitado
  if (!currentUser) {
    return (
      <div className="relative h-screen w-screen overflow-hidden select-none bg-slate-950 font-sans">
        <AuthModal />
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-slate-900 font-sans">
      {/* Escritorio Institucional */}
      <Desktop />

      {/* Gestor de ventanas locales */}
      <WindowManager />

      {/* Barra de tareas y bandeja del sistema */}
      <Taskbar />

      {/* Notificaciones del sistema */}
      <NotificationToast />

      {/* Diálogo unificado para utilidades HTML locales */}
      <HtmlLaunchDialog />

      {/* Pantalla de bloqueo */}
      <LockScreen />

      {/* Estados de energía */}
      <PowerOverlay />
    </div>
  );
}

export default function App() {
  return (
    <OSProvider>
      <DesktopSimulatorContent />
    </OSProvider>
  );
}
