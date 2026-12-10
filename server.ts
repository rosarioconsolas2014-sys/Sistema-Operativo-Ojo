/// <reference types="node" />
import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import {
  attachSignalingServer,
  getLanSubnetKey,
  getServerLanAddresses,
  normalizeIp,
} from './src/apps/FileDesk/server/signaling.js';
import {
  DomainUserSession,
  OidcRecoverableError,
  PendingOidcTransaction,
  buildKeycloakLoginRedirect,
  buildKeycloakLogoutUrl,
  exchangeKeycloakCode,
  getKeycloakConfig,
} from './server/services/keycloakAuthService.js';
import { mariaDbAccessService } from './server/services/mariadbAccessService.js';

declare module 'express-session' {
  interface SessionData {
    user?: DomainUserSession;
    idToken?: string;
    oidc?: PendingOidcTransaction;
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

/**
 * Middleware anti-caché equivalente a `PreventBackHistory` en SD911.
 * Garantiza que el navegador nunca muestre respuestas cacheadas de sesión o permisos
 * al navegar con el botón Atrás después de cerrar sesión.
 */
function preventBackHistory(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', 'Sat, 01 Jan 2000 00:00:00 GMT');
  next();
}

/**
 * Extrae la IP del cliente para auditoría en logs del contenedor (stdout/stderr).
 */
function getClientIp(req: Request): string {
  const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  return normalizeIp(Array.isArray(rawIp) ? rawIp[0] : rawIp);
}

/**
 * Middleware de autorización fail-closed para endpoints privados del escritorio.
 */
function requireDomainSession(req: Request, res: Response, next: NextFunction): void {
  if (!req.session?.user?.username) {
    res.status(401).json({
      authenticated: false,
      error: 'Sesión de dominio requerida.',
    });
    return;
  }
  next();
}

/**
 * Resuelve el secreto de firma de cookies de sesión desde `SESSION_SECRET`.
 * Nunca utiliza una clave fija hardcodeada; si falta en entorno local genera una efímera
 * y registra una advertencia explícita.
 */
function resolveSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }

  if (isProduction) {
    throw new Error(
      'SESSION_SECRET es obligatorio en producción y debe tener al menos 32 caracteres aleatorios.'
    );
  }

  console.warn(
    '[Security] SESSION_SECRET no definido o menor a 32 caracteres. Usando secreto efímero en memoria (solo desarrollo).'
  );
  return crypto.randomBytes(48).toString('hex');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Cabeceras defensivas globales
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const sessionCookieName = process.env.SESSION_COOKIE_NAME?.trim() || 'ojo_desktop_sid';
  // Activar SESSION_COOKIE_SECURE=true al migrar detrás del reverse proxy HTTPS
  const cookieSecure = process.env.SESSION_COOKIE_SECURE === 'true';

  const sessionMiddleware = session({
    name: sessionCookieName,
    secret: resolveSessionSecret(),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: cookieSecure,
      maxAge: Number(process.env.SESSION_MAX_AGE_MS || 8 * 60 * 60 * 1000), // 8 horas por defecto
    },
  });

  app.use(sessionMiddleware);

  // Aplicamos control anti-caché en todos los endpoints de autenticación y API
  app.use(['/auth', '/api'], preventBackHistory);

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    maxHttpBufferSize: 1024 * 1024, // 1 MB max per signaling/relay packet
    pingInterval: 15000,
    pingTimeout: 20000,
    cors: {
      origin: true,
      credentials: true,
    },
  });

  const signaling = attachSignalingServer(io);

  // =========================================================================
  // 1. FLUJO DE AUTENTICACIÓN SSO CON KEYCLOAK (ZENTYAL AD - OIDC + PKCE S256)
  // =========================================================================

  /**
   * Inicia el login OIDC redirigiendo al usuario hacia Keycloak (realm dg-ojo).
   */
  app.get('/auth/login', (req, res) => {
    try {
      const { authUrl, transaction } = buildKeycloakLoginRedirect();
      req.session.oidc = transaction;
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('[Auth] Error guardando transacción OIDC en sesión:', saveErr);
          res.redirect('/?auth_error=session_store_error');
          return;
        }
        res.redirect(authUrl);
      });
    } catch (err) {
      console.error('[Auth] Error construyendo redirección a Keycloak:', err);
      res.redirect('/?auth_error=keycloak_not_configured');
    }
  });

  /**
   * Callback OIDC desde Keycloak (`/auth/callback`).
   * Valida `state`, `code` y `nonce`, intercambia el token por HTTPS verificado con la CA interna,
   * regenera la sesión (anti Session Fixation) y captura errores `invalid_grant` sin HTTP 500.
   */
  app.get('/auth/callback', async (req, res) => {
    const clientIp = getClientIp(req);
    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';

    if (errorParam) {
      console.warn(`[Auth] Keycloak devolvió error="${errorParam}" desde IP ${clientIp}`);
      delete req.session.oidc;
      res.redirect('/?auth_error=idp_rejected');
      return;
    }

    const pendingTx = req.session.oidc;
    // Consumimos la transacción inmediatamente para garantizar un solo uso
    delete req.session.oidc;

    if (!code || !state || !pendingTx || pendingTx.state !== state) {
      console.warn(
        `[Auth] Callback inválido o recargado sin transacción OIDC válida (IP ${clientIp}).`
      );
      res.redirect('/?auth_error=session_expired');
      return;
    }

    try {
      const { user, idToken } = await exchangeKeycloakCode(code, pendingTx);

      // Regeneramos el ID de sesión tras autenticar para prevenir Session Fixation
      req.session.regenerate((regenErr) => {
        if (regenErr) {
          console.error('[Auth] Error regenerando sesión tras login OIDC:', regenErr);
          res.redirect('/?auth_error=session_store_error');
          return;
        }

        req.session.user = user;
        if (idToken) {
          req.session.idToken = idToken;
        }

        req.session.save((saveErr) => {
          if (saveErr) {
            console.error('[Auth] Error persistiendo sesión autenticada:', saveErr);
            res.redirect('/?auth_error=session_store_error');
            return;
          }

          console.info(`[Auth] Login SSO exitoso: usuario="${user.username}" IP=${clientIp}`);
          res.redirect('/');
        });
      });
    } catch (err) {
      if (err instanceof OidcRecoverableError) {
        console.warn(`[Auth] Error OIDC recuperable (${err.code}) desde IP ${clientIp}: ${err.message}`);
        res.redirect(`/?auth_error=${encodeURIComponent(err.code)}`);
        return;
      }

      console.error(`[Auth] Error inesperado en callback OIDC desde IP ${clientIp}:`, err);
      res.redirect('/?auth_error=callback_failed');
    }
  });

  /**
   * Devuelve el estado actual de autenticación del usuario de dominio.
   */
  app.get('/api/auth/me', (req, res) => {
    const keycloakConfigured = Boolean(getKeycloakConfig());

    if (!req.session?.user?.username) {
      res.status(401).json({
        authenticated: false,
        keycloakConfigured,
        user: null,
      });
      return;
    }

    res.json({
      authenticated: true,
      keycloakConfigured,
      user: req.session.user,
    });
  });

  /**
   * Cierre de sesión SSO (RP-Initiated Logout) con política fail-closed:
   * 1. Primero destruye la sesión local y limpia la cookie del navegador.
   * 2. Luego entrega la URL del `end_session_endpoint` de Keycloak para cerrar la sesión SSO global.
   */
  app.post('/api/auth/logout', (req, res) => {
    const clientIp = getClientIp(req);
    const username = req.session?.user?.username || 'desconocido';
    const idTokenHint = req.session?.idToken;
    const logoutUrl = buildKeycloakLogoutUrl(idTokenHint);

    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        console.error(`[Auth] Error destruyendo sesión local de "${username}":`, destroyErr);
      } else {
        console.info(`[Auth] Sesión local cerrada: usuario="${username}" IP=${clientIp}`);
      }

      res.clearCookie(sessionCookieName, {
        httpOnly: true,
        sameSite: 'lax',
        secure: cookieSecure,
        path: '/',
      });

      res.json({
        loggedOut: true,
        logoutUrl,
      });
    });
  });

  // =========================================================================
  // 2. DESCUBRIMIENTO DE APPS INSTITUCIONALES EN MARIADB 10.10 (10.100.32.80)
  // =========================================================================

  /**
   * Consulta app por app en el servidor MariaDB 10.10 si el usuario autenticado
   * posee acceso habilitado (registro activo con `zentyal_username` + rol/permiso Spatie).
   * Si no tiene acceso a ninguna, devuelve `apps: []` y el frontend muestra solo el escritorio.
   */
  app.get('/api/institutional-apps', requireDomainSession, async (req, res) => {
    const username = req.session.user!.username;
    try {
      const result = await mariaDbAccessService.getAuthorizedAppsForUser(username);
      res.json(result);
    } catch (err) {
      console.error(`[InstitutionalApps] Fallo inesperado consultando apps para "${username}":`, err);
      // Fail-closed: ante un fallo imprevisto no expone ninguna aplicación ni detalles internos
      res.status(500).json({
        username,
        checkedAt: new Date().toISOString(),
        apps: [],
        error: 'No se pudo consultar el catálogo de aplicaciones institucionales.',
      });
    }
  });

  // =========================================================================
  // 3. ENDPOINTS DE UTILIDAD Y SEÑALIZACIÓN LOCAL (FILEDESK / HEALTHCHECK)
  // =========================================================================

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Sistema Operativo Ojo - Desktop & SSO Gateway',
      activeDevices: signaling.getActiveCount(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/network-info', requireDomainSession, (req, res) => {
    const clientIp = getClientIp(req);

    const iceServers: Array<{ urls: string; username?: string; credential?: string }> = [];

    if (process.env.TURN_SERVER_URL) {
      iceServers.push({
        urls: process.env.TURN_SERVER_URL,
        username: process.env.TURN_USERNAME || undefined,
        credential: process.env.TURN_CREDENTIAL || undefined,
      });
    }

    res.json({
      clientIp,
      lanSubnet: getLanSubnetKey(clientIp),
      lanInterfaces: getServerLanAddresses(),
      iceServers,
    });
  });

  // =========================================================================
  // 4. SERVICIO DEL FRONTEND REACT (VITE DEV O DIST PRODUCCIÓN)
  // =========================================================================

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: rootDir,
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', preventBackHistory, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });

  const gracefulShutdown = async (signal: string) => {
    console.info(`[Server] Señal ${signal} recibida, cerrando conexiones...`);
    await mariaDbAccessService.close();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
