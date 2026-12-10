import React from 'react';
import { useOS } from '../../context/OSContext';
import { AppIcon } from '../UI/AppIcon';
import { AppWindow, ExternalLink, X } from 'lucide-react';

export const HtmlLaunchDialog: React.FC = () => {
  const {
    pendingHtmlLaunch,
    cancelHtmlLaunch,
    openHtmlInWindow,
    openHtmlInBrowserTab,
    settings,
  } = useOS();

  if (!pendingHtmlLaunch) return null;

  const isDark = settings.theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-[999995] flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      onClick={cancelHtmlLaunch}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
          isDark
            ? 'win-acrylic-dark border-white/15 text-slate-100'
            : 'win-acrylic-light border-black/10 text-slate-800'
        }`}
      >
        {/* Dialog Header */}
        <div
          className={`flex items-center justify-between px-4 py-3 border-b ${
            isDark ? 'border-white/10 bg-slate-900/50' : 'border-black/10 bg-white/50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AppIcon name={pendingHtmlLaunch.icon} size={20} />
            <span className="text-xs font-semibold truncate">{pendingHtmlLaunch.name}</span>
          </div>
          <button
            onClick={cancelHtmlLaunch}
            className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            title="Cerrar"
          >
            <X size={14} />
          </button>
        </div>

        {/* Dialog Body */}
        <div className="p-5 space-y-4">
          <p className="text-sm font-medium leading-snug">
            ¿Cómo desea ejecutar esta aplicación?
          </p>

          <div className="flex flex-col gap-2">
            <button
              onClick={() => openHtmlInWindow(pendingHtmlLaunch)}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors shadow-xs cursor-pointer"
            >
              <AppWindow size={16} className="shrink-0" />
              <span>Abrir en ventana</span>
            </button>

            <button
              onClick={() => openHtmlInBrowserTab(pendingHtmlLaunch)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                isDark
                  ? 'bg-slate-800/80 hover:bg-slate-700/80 border-white/15 text-slate-100'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
              }`}
            >
              <ExternalLink size={16} className="shrink-0 text-blue-500" />
              <span>Abrir en nueva pestaña</span>
            </button>

            <button
              onClick={cancelHtmlLaunch}
              className={`w-full px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                isDark
                  ? 'hover:bg-white/10 text-slate-300'
                  : 'hover:bg-black/5 text-slate-600'
              }`}
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
