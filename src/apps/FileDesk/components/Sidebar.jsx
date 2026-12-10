import {
  ArrowDownToLine,
  ArrowLeftRight,
  Clock,
  FolderSync,
  Home,
  Laptop,
  Moon,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { formatDeviceId } from '../utils/security.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'devices', label: 'Dispositivos', icon: Laptop },
  { id: 'send', label: 'Enviar archivos', icon: Send },
  { id: 'receive', label: 'Recibir archivos', icon: ArrowDownToLine },
  { id: 'transfers', label: 'Transferencias', icon: ArrowLeftRight },
  { id: 'history', label: 'Historial', icon: Clock },
  { id: 'settings', label: 'Configuración', icon: Settings },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  identity,
  socketConnected,
  pendingIncomingCount,
  activeTransferCount,
  connectedPeer,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}) {
  const getBadgeCount = (id) => {
    if (id === 'receive' && pendingIncomingCount > 0) return pendingIncomingCount;
    if (id === 'transfers' && activeTransferCount > 0) return activeTransferCount;
    return 0;
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="absolute inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`absolute inset-y-0 left-0 z-50 flex w-[256px] shrink-0 flex-col border-r border-slate-200/90 bg-white/95 backdrop-blur-xl transition-transform duration-200 dark:border-slate-800 dark:bg-[#131820]/95 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-5 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D92B3A] text-white shadow-sm">
              <FolderSync className="h-5 w-5" />
            </div>
            <div className="flex flex-col items-center text-center leading-none">
              <span className="font-display text-lg font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
                FileDesk
              </span>
              <span className="mt-0.5 font-display text-[9px] font-semibold tracking-[0.16em] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                CENTRAL OPERATIVA
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge = getBadgeCount(item.id);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#D92B3A]/10 text-[#C0202E] dark:bg-[#D92B3A]/15 dark:text-rose-300'
                    : 'text-slate-600 hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-50'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#D92B3A] dark:text-rose-400'
                        : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge > 0 && (
                  <span className="ml-2 font-mono text-xs font-semibold tabular-nums text-[#D92B3A] dark:text-rose-400">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Peer Session Summary */}
        {connectedPeer && (
          <div className="mx-3 mb-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">Sesión activa</span>
            </div>
            <p className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {connectedPeer.deviceName}
            </p>
            <p className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
              {formatDeviceId(connectedPeer.deviceId)}
            </p>
          </div>
        )}

        {/* Footer Device Summary + Theme Toggle */}
        <div className="border-t border-slate-200/80 p-3.5 dark:border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                {identity.deviceName}
              </p>
              <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                ID {formatDeviceId(identity.deviceId)}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Alternar tema claro u oscuro"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                socketConnected ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">
              {socketConnected ? 'Red de señalización activa' : 'Reconectando al servidor'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
