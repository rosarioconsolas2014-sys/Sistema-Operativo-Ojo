import { DomainUser, InstitutionalApp } from '../types/os';

export interface AuthSessionResponse {
  authenticated: boolean;
  keycloakConfigured: boolean;
  user: DomainUser | null;
}

export interface InstitutionalAppsResponse {
  username: string;
  checkedAt: string;
  apps: InstitutionalApp[];
  error?: string;
}

export interface LogoutResponse {
  loggedOut: boolean;
  logoutUrl: string | null;
}

/**
 * Cliente frontend para el BFF de autenticación Keycloak OIDC y descubrimiento de apps MariaDB.
 * Todas las llamadas usan `credentials: 'same-origin'` y `cache: 'no-store'` para respetar
 * el control de sesión HttpOnly y evitar estados cacheados en el navegador.
 */
export const AuthService = {
  /**
   * Consulta al backend si existe una sesión de dominio activa.
   */
  async getSession(): Promise<AuthSessionResponse> {
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
        },
      });

      const data = (await response.json().catch(() => null)) as AuthSessionResponse | null;
      if (response.ok && data?.authenticated && data.user) {
        return data;
      }

      return {
        authenticated: false,
        keycloakConfigured: data?.keycloakConfigured ?? true,
        user: null,
      };
    } catch (err) {
      console.error('[AuthService] Error consultando /api/auth/me:', err);
      return {
        authenticated: false,
        keycloakConfigured: true,
        user: null,
      };
    }
  },

  /**
   * Inicia el flujo OIDC redirigiendo el navegador hacia el endpoint backend `/auth/login`
   * (que a su vez redirige a Keycloak con PKCE S256).
   */
  redirectToKeycloakLogin(): void {
    window.location.assign('/auth/login');
  },

  /**
   * Obtiene desde el backend la lista de apps institucionales autorizadas para el usuario
   * tras consultar app por app en el servidor MariaDB 10.10.
   */
  async fetchAuthorizedApps(): Promise<InstitutionalApp[]> {
    try {
      const response = await fetch('/api/institutional-apps', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        return [];
      }

      const data = (await response.json()) as InstitutionalAppsResponse;
      if (!Array.isArray(data.apps)) {
        return [];
      }

      // Defensa en profundidad: solo aceptamos URLs con protocolo http/https válido
      return data.apps.filter(
        (app) =>
          typeof app?.url === 'string' &&
          (app.url.startsWith('http://') || app.url.startsWith('https://'))
      );
    } catch (err) {
      console.error('[AuthService] Error obteniendo aplicaciones institucionales:', err);
      return [];
    }
  },

  /**
   * Cierra sesión de forma fail-closed: primero destruye la sesión local en Express
   * y luego redirige al `end_session_endpoint` de Keycloak si está disponible.
   */
  async logout(): Promise<LogoutResponse> {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
        },
      });

      const data = (await response.json().catch(() => null)) as LogoutResponse | null;
      return {
        loggedOut: Boolean(data?.loggedOut ?? response.ok),
        logoutUrl: data?.logoutUrl ?? null,
      };
    } catch (err) {
      console.error('[AuthService] Error al cerrar sesión:', err);
      return { loggedOut: true, logoutUrl: null };
    }
  },
};
