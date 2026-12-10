import React, { useMemo, useState } from 'react';
import { ShieldCheck, ArrowRight, AlertCircle, Building2, KeyRound } from 'lucide-react';
import { useOS } from '../../context/OSContext';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  session_expired:
    'La solicitud de inicio de sesión expiró o fue recargada. Por favor, volvé a iniciar sesión con tu usuario de dominio.',
  invalid_grant:
    'El código de autorización de Keycloak expiró o ya fue utilizado. Iniciá sesión nuevamente.',
  invalid_nonce:
    'No se pudo verificar la integridad de la respuesta SSO. Intentá iniciar sesión nuevamente.',
  missing_username:
    'Tu cuenta de Keycloak no devolvió un nombre de usuario de dominio válido.',
  idp_rejected:
    'El inicio de sesión fue cancelado o rechazado por el proveedor de identidad.',
  keycloak_not_configured:
    'El cliente OIDC de Keycloak todavía no está configurado en el servidor (.env).',
  callback_failed:
    'No se pudo completar la validación con el servidor de identidad. Intentá nuevamente.',
  session_store_error:
    'Error interno al iniciar la sesión local. Intentá nuevamente.',
};

/**
 * Pantalla institucional de inicio de sesión único (SSO).
 * Elimina por completo Google, Firebase, registro y acceso por correo/invitado:
 * autentica exclusivamente contra el dominio Zentyal AD vía Keycloak (`acceso.dg.ojo`).
 */
export const AuthModal: React.FC = () => {
  const { loginWithKeycloak, keycloakConfigured } = useOS();
  const [redirecting, setRedirecting] = useState(false);

  const errorMessage = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('auth_error');
      if (!code) return null;
      return AUTH_ERROR_MESSAGES[code] || 'No se pudo completar el inicio de sesión. Intentá nuevamente.';
    } catch {
      return null;
    }
  }, []);

  const handleDomainLogin = () => {
    setRedirecting(true);
    loginWithKeycloak();
  };

  return (
    <div className="fixed inset-0 z-[99999999] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-2xl select-none animate-in fade-in duration-300">
      <div className="w-full max-w-md p-8 rounded-3xl win-acrylic-dark border border-white/15 text-white shadow-2xl relative overflow-hidden flex flex-col items-center text-center">
        {/* Acentos visuales sutiles */}
        <div className="absolute -top-16 -left-16 w-48 h-48 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-16 w-48 h-48 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* Emblema institucional */}
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-xl shadow-blue-500/30 mb-4">
          <ShieldCheck size={32} />
        </div>

        <span className="text-[10px] font-semibold uppercase tracking-widest text-cyan-300/90 mb-1">
          Entorno Local · Dominio DG.OJO
        </span>

        <h1 className="text-xl font-bold tracking-tight text-white mb-2">
          Escritorio Institucional
        </h1>

        <p className="text-xs text-slate-300 max-w-xs mb-6 leading-relaxed">
          Iniciá sesión una sola vez con tu <strong>usuario de dominio</strong> para acceder al escritorio y a las aplicaciones institucionales habilitadas para tu perfil.
        </p>

        {/* Aviso si el backend aún no tiene configurado KEYCLOAK_CLIENT_ID */}
        {!keycloakConfigured && (
          <div className="w-full mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5 text-left">
            <AlertCircle size={16} className="text-amber-400 shrink-0 mt-0.5" />
            <span>
              Falta configurar <code className="font-mono">KEYCLOAK_CLIENT_ID</code> en las variables de entorno del servidor antes de iniciar sesión.
            </span>
          </div>
        )}

        {/* Mensajes de error controlados tras callback/expiración */}
        {errorMessage && (
          <div className="w-full mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs flex items-start gap-2.5 text-left animate-in slide-in-from-top-1">
            <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        {/* Botón único de autenticación con Keycloak / Dominio */}
        <button
          type="button"
          disabled={redirecting || !keycloakConfigured}
          onClick={handleDomainLogin}
          className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-98 text-white font-semibold text-xs shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2.5 transition-all disabled:opacity-50 cursor-pointer"
        >
          <KeyRound size={16} />
          <span>
            {redirecting
              ? 'Redirigiendo a Keycloak...'
              : 'Iniciar sesión con Usuario de Dominio'}
          </span>
          {!redirecting && <ArrowRight size={14} />}
        </button>

        {/* Pie informativo de arquitectura SSO */}
        <div className="mt-6 pt-4 border-t border-white/10 w-full flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <Building2 size={13} className="text-slate-400 shrink-0" />
          <span>Autenticación única gestionada por Keycloak (acceso.dg.ojo)</span>
        </div>
      </div>
    </div>
  );
};
