import { Check, Copy, Menu, Send, Shield, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { formatDeviceId } from '../utils/security.js';

const SECTION_TITLES = {
  home: 'Inicio',
  devices: 'Dispositivos',
  send: 'Enviar archivos',
  receive: 'Recibir archivos',
  transfers: 'Administrador de transferencias',
  history: 'Historial de operaciones',
  settings: 'Configuración',
};

export default function TopBar({
  activeTab,
  identity,
  socketConnected,
  connectedPeer,
  onOpenMobileMenu,
  onQuickSend,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(identity.deviceId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#131820]/85 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Abrir navegación"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden text-slate-400 dark:text-slate-500 sm:inline whitespace-nowrap">
            FileDesk
          </span>
          <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">/</span>
          <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50 truncate sm:text-lg">
            {SECTION_TITLES[activeTab] || 'FileDesk'}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={handleCopyId}
          className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800 md:flex whitespace-nowrap shrink-0"
          title="Copiar tu ID de 9 dígitos"
        >
          <span className="text-slate-500 dark:text-slate-400">Tu ID</span>
          <span className="font-mono font-semibold tabular-nums">
            {formatDeviceId(identity.deviceId)}
          </span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>

        <div className="hidden items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 sm:flex whitespace-nowrap shrink-0">
          {socketConnected ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>En línea</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              <span>Sin conexión</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <Shield className="h-3.5 w-3.5 text-slate-400" />
          <span>DTLS / TLS</span>
        </div>

        <button
          type="button"
          onClick={onQuickSend}
          className="flex items-center gap-2 rounded-xl bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#C0202E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D92B3A] whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{connectedPeer ? 'Enviar al equipo' : 'Enviar archivos'}</span>
        </button>
      </div>
    </header>
  );
}
