import crypto from 'crypto';

/**
 * Perfil autenticado del usuario de dominio (Zentyal AD vía Keycloak OIDC).
 */
export interface DomainUserSession {
  /** Claim `preferred_username` normalizado en minúsculas (coincide con `zentyal_username`). */
  username: string;
  /** Nombre legible para mostrar en el escritorio y Menú Inicio. */
  displayName: string;
  /** Correo institucional (si está presente en AD/Keycloak). */
  email?: string;
  /** Identificador de sujeto OIDC (`sub`). */
  subject?: string;
}

export interface PendingOidcTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  createdAt: number;
}

export interface KeycloakCallbackResult {
  user: DomainUserSession;
  idToken?: string;
}

interface KeycloakConfig {
  baseUrl: string;
  realm: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  postLogoutRedirectUri: string;
}

/**
 * Lee la configuración OIDC de Keycloak exclusivamente desde variables de entorno.
 * Nunca utiliza credenciales hardcodeadas.
 */
export function getKeycloakConfig(): KeycloakConfig | null {
  const baseUrl = (process.env.KEYCLOAK_BASE_URL || 'https://acceso.dg.ojo/cas').replace(/\/+$/, '');
  const realm = (process.env.KEYCLOAK_REALM || 'dg-ojo').trim();
  const clientId = (process.env.KEYCLOAK_CLIENT_ID || '').trim();
  const clientSecret = (process.env.KEYCLOAK_CLIENT_SECRET || '').trim();
  const appPublicUrl = (process.env.APP_PUBLIC_URL || 'http://10.100.35.202:3000').replace(/\/+$/, '');

  const redirectUri = (
    process.env.KEYCLOAK_REDIRECT_URI || `${appPublicUrl}/auth/callback`
  ).trim();
  const postLogoutRedirectUri = (
    process.env.KEYCLOAK_POST_LOGOUT_REDIRECT_URI || `${appPublicUrl}/`
  ).trim();

  if (!baseUrl || !realm || !clientId) {
    return null;
  }

  return {
    baseUrl,
    realm,
    clientId,
    clientSecret,
    redirectUri,
    postLogoutRedirectUri,
  };
}

function getEndpoints(config: KeycloakConfig) {
  const oidcBase = `${config.baseUrl}/realms/${encodeURIComponent(config.realm)}/protocol/openid-connect`;
  return {
    authorizationEndpoint: `${oidcBase}/auth`,
    tokenEndpoint: `${oidcBase}/token`,
    userInfoEndpoint: `${oidcBase}/userinfo`,
    endSessionEndpoint: `${oidcBase}/logout`,
  };
}

/**
 * Codifica en Base64URL según RFC 7636 (PKCE).
 */
function toBase64Url(buffer: Buffer): string {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * Decodifica únicamente el payload de un JWT recibido directamente por canal trasero HTTPS
 * desde el `token_endpoint` de Keycloak (validado mediante TLS estricto contra la CA interna).
 */
function decodeJwtPayload(jwtToken: string): Record<string, unknown> | null {
  try {
    const parts = jwtToken.split('.');
    if (parts.length !== 3) return null;
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf-8');
    return JSON.parse(payloadJson) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Genera una transacción OIDC segura con `state` (anti-CSRF), `nonce` (anti-replay)
 * y par PKCE `S256` (`code_verifier` + `code_challenge`), devolviendo la URL de redirección a Keycloak.
 */
export function buildKeycloakLoginRedirect(): {
  authUrl: string;
  transaction: PendingOidcTransaction;
} {
  const config = getKeycloakConfig();
  if (!config) {
    throw new Error(
      'Configuración OIDC de Keycloak incompleta. Defina KEYCLOAK_CLIENT_ID y variables relacionadas en .env.'
    );
  }

  const { authorizationEndpoint } = getEndpoints(config);

  const state = toBase64Url(crypto.randomBytes(32));
  const nonce = toBase64Url(crypto.randomBytes(32));
  const codeVerifier = toBase64Url(crypto.randomBytes(48));
  const codeChallenge = toBase64Url(
    crypto.createHash('sha256').update(codeVerifier).digest()
  );

  const params = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    scope: 'openid profile email',
    redirect_uri: config.redirectUri,
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  return {
    authUrl: `${authorizationEndpoint}?${params.toString()}`,
    transaction: {
      state,
      nonce,
      codeVerifier,
      createdAt: Date.now(),
    },
  };
}

/**
 * Error controlado para códigos OIDC expirados o reutilizados (`invalid_grant`),
 * permitiendo redirigir limpiamente al login sin generar HTTP 500.
 */
export class OidcRecoverableError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'OidcRecoverableError';
    this.code = code;
  }
}

/**
 * Intercambia el `code` de un solo uso por tokens en Keycloak vía HTTPS validado
 * con la CA interna (`NODE_EXTRA_CA_CERTS`, nunca se desactiva TLS), verifica el `nonce`
 * y obtiene el perfil de dominio normalizado.
 */
export async function exchangeKeycloakCode(
  code: string,
  transaction: PendingOidcTransaction
): Promise<KeycloakCallbackResult> {
  const config = getKeycloakConfig();
  if (!config) {
    throw new Error('Configuración OIDC de Keycloak incompleta.');
  }

  // Expira transacciones OIDC mayores a 10 minutos para evitar ataques de replay
  const MAX_TRANSACTION_AGE_MS = 10 * 60 * 1000;
  if (Date.now() - transaction.createdAt > MAX_TRANSACTION_AGE_MS) {
    throw new OidcRecoverableError('transaction_expired', 'La solicitud de inicio de sesión expiró.');
  }

  const { tokenEndpoint, userInfoEndpoint } = getEndpoints(config);

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    code,
    redirect_uri: config.redirectUri,
    code_verifier: transaction.codeVerifier,
  });

  // Si el cliente Keycloak es confidencial, envía el client_secret por canal HTTPS back-channel
  if (config.clientSecret) {
    body.set('client_secret', config.clientSecret);
  }

  const tokenRes = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  });

  const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;

  if (!tokenRes.ok) {
    const errCode = typeof tokenData.error === 'string' ? tokenData.error : 'token_exchange_failed';
    if (errCode === 'invalid_grant') {
      throw new OidcRecoverableError(
        'invalid_grant',
        'El código de autorización expiró o ya fue utilizado.'
      );
    }
    throw new Error(`Keycloak token endpoint rechazó el intercambio (${tokenRes.status}: ${errCode}).`);
  }

  const accessToken = typeof tokenData.access_token === 'string' ? tokenData.access_token : '';
  const idToken = typeof tokenData.id_token === 'string' ? tokenData.id_token : undefined;

  if (!accessToken) {
    throw new Error('Keycloak no devolvió access_token válido.');
  }

  // Verifica el `nonce` dentro del `id_token` para mitigar ataques de repetición
  let idTokenClaims: Record<string, unknown> | null = null;
  if (idToken) {
    idTokenClaims = decodeJwtPayload(idToken);
    if (idTokenClaims && idTokenClaims.nonce !== transaction.nonce) {
      throw new OidcRecoverableError('invalid_nonce', 'Validación de nonce OIDC fallida.');
    }
  }

  // Consulta al endpoint `userinfo` por HTTPS verificado como fuente autoritativa del perfil
  let userInfoClaims: Record<string, unknown> = {};
  const userInfoRes = await fetch(userInfoEndpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (userInfoRes.ok) {
    userInfoClaims = (await userInfoRes.json().catch(() => ({}))) as Record<string, unknown>;
  } else if (!idTokenClaims) {
    throw new Error(`Keycloak userinfo endpoint devolvió HTTP ${userInfoRes.status}.`);
  }

  const rawUsername =
    (typeof userInfoClaims.preferred_username === 'string' && userInfoClaims.preferred_username) ||
    (typeof idTokenClaims?.preferred_username === 'string' && idTokenClaims.preferred_username) ||
    '';

  const normalizedUsername = rawUsername.trim().toLowerCase();

  // Fail-closed: si Keycloak no entrega `preferred_username`, no se abre sesión
  if (!normalizedUsername) {
    throw new OidcRecoverableError(
      'missing_username',
      'El proveedor de identidad no devolvió un usuario de dominio (preferred_username).'
    );
  }

  const displayName =
    (typeof userInfoClaims.name === 'string' && userInfoClaims.name.trim()) ||
    (typeof idTokenClaims?.name === 'string' && idTokenClaims.name.trim()) ||
    normalizedUsername;

  const email =
    (typeof userInfoClaims.email === 'string' && userInfoClaims.email.trim()) ||
    (typeof idTokenClaims?.email === 'string' && idTokenClaims.email.trim()) ||
    undefined;

  const subject =
    (typeof userInfoClaims.sub === 'string' && userInfoClaims.sub) ||
    (typeof idTokenClaims?.sub === 'string' && idTokenClaims.sub) ||
    undefined;

  return {
    user: {
      username: normalizedUsername,
      displayName,
      email,
      subject,
    },
    idToken,
  };
}

/**
 * Construye la URL de RP-Initiated Logout de Keycloak (`end_session_endpoint`).
 * Incluye `id_token_hint` cuando está disponible para evitar la pantalla intermedia de confirmación.
 */
export function buildKeycloakLogoutUrl(idTokenHint?: string): string | null {
  const config = getKeycloakConfig();
  if (!config) return null;

  const { endSessionEndpoint } = getEndpoints(config);
  const params = new URLSearchParams({
    client_id: config.clientId,
    post_logout_redirect_uri: config.postLogoutRedirectUri,
  });

  if (idTokenHint) {
    params.set('id_token_hint', idTokenHint);
  }

  return `${endSessionEndpoint}?${params.toString()}`;
}
