import React from 'react';
import { ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { InstitutionalApp } from '../../types/os';

/**
 * Recuadro con sombra en el sector derecho del escritorio para mostrar únicamente
 * las aplicaciones institucionales a las que el usuario de dominio tiene acceso
 * verificado en el servidor MariaDB 10.10.
 *
 * Regla funcional: si el usuario no posee acceso a ninguna aplicación institucional,
 * este componente no renderiza nada para presentar el escritorio limpio.
 */
export const InstitutionalAppsPanel: React.FC = () => {
  const {
    institutionalApps,
    institutionalAppsLoading,
    refreshInstitutionalApps,
    addNotification,
    settings,
  } = useOS();

  // Si no hay aplicaciones autorizadas para el usuario, no mostramos el recuadro
  if (!institutionalApps || institutionalApps.length === 0) {
    return null;
  }

  const handleOpenInstitutionalApp = (app: InstitutionalApp) => {
    // Defensa en profundidad: validar esquema permitido antes de abrir la pestaña
    if (!app.url.startsWith('http://') && !app.url.startsWith('https://')) {
      addNotification(
        'URL no permitida',
        `La dirección configurada para "${app.name}" no es válida.`,
        'Seguridad'
      );
      return;
    }

    // Abre en nueva pestaña con aislamiento de ventana (`noopener,noreferrer`)
    // La sesión SSO ya iniciada en Keycloak autentica automáticamente en la microapp destino
    window.open(app.url, '_blank', 'noopener,noreferrer');
    addNotification(
      `Abriendo ${app.name}`,
      'Se abrió la aplicación institucional en una nueva pestaña con tu sesión de dominio.',
      app.name
    );
  };

  const isDark = settings.theme === 'dark';

  return (
    <aside
      id="institutional-apps-panel"
      aria-label="Aplicaciones institucionales autorizadas"
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      className={`absolute top-6 right-6 z-20 w-[300px] sm:w-[330px] max-h-[calc(100vh-110px)] flex flex-col rounded-3xl border shadow-2xl backdrop-blur-xl transition-all duration-300 ${
        isDark
          ? 'bg-slate-900/55 border-white/15 text-slate-100 shadow-black/45'
          : 'bg-white/45 border-white/60 text-slate-800 shadow-slate-900/15'
      }`}
    >
      {/* Encabezado sutil del recuadro */}
      <div
        className={`flex items-center justify-between px-4 py-3 border-b ${
          isDark ? 'border-white/10' : 'border-slate-900/10'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck
            size={15}
            className={isDark ? 'text-cyan-400 shrink-0' : 'text-blue-600 shrink-0'}
          />
          <span className="text-xs font-semibold tracking-tight truncate">
            Aplicaciones Institucionales
          </span>
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
              isDark ? 'bg-white/10 text-slate-200' : 'bg-slate-900/10 text-slate-700'
            }`}
          >
            {institutionalApps.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void refreshInstitutionalApps()}
          disabled={institutionalAppsLoading}
          title="Actualizar permisos de aplicaciones"
          className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
            isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-black/5 text-slate-600'
          }`}
        >
          <RefreshCw size={13} className={institutionalAppsLoading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Grilla de accesos directos autorizados */}
      <div className="p-4 overflow-y-auto grid grid-cols-3 gap-3 content-start">
        {institutionalApps.map((app) => (
          <button
            key={app.id}
            type="button"
            onClick={() => handleOpenInstitutionalApp(app)}
            title={`${app.name}${app.description ? ` — ${app.description}` : ''} (Abre en nueva pestaña)`}
            className={`group relative flex flex-col items-center justify-start gap-1.5 p-2 rounded-2xl transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/60 ${
              isDark
                ? 'hover:bg-white/10 active:scale-95'
                : 'hover:bg-white/60 active:scale-95'
            }`}
          >
            {/* Tarjeta del ícono con sombra suave */}
            <div className="relative w-14 h-14 rounded-2xl bg-white/95 p-2 shadow-md border border-black/5 flex items-center justify-center transition-transform duration-150 group-hover:scale-105 group-hover:shadow-lg">
              <img
                src={app.icon}
                alt={app.name}
                draggable={false}
                className="w-full h-full object-contain select-none"
              />
              <span
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                aria-hidden="true"
              >
                <ExternalLink size={9} />
              </span>
            </div>

            {/* Nombre visible de la app */}
            <span
              className={`text-[11px] font-semibold leading-tight text-center line-clamp-2 w-full ${
                isDark ? 'text-slate-100 drop-shadow-xs' : 'text-slate-800'
              }`}
            >
              {app.name}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
};
