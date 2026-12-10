import fs from 'fs';
import path from 'path';

/**
 * Configuración de conexión lógica hacia una base de datos MariaDB 10.10
 * correspondiente a una microaplicación institucional.
 */
export interface InstitutionalAppDbConfig {
  /** Nombre del esquema/base de datos en MariaDB 10.10 (ej. 'sd911_back'). */
  database: string;
  /** Tabla de usuarios locales de la app (por defecto 'usuarios'). */
  usersTable: string;
  /** Columna con el usuario de dominio Zentyal normalizado (por defecto 'zentyal_username'). */
  usernameColumn: string;
  /** Columna de soft-delete (por defecto 'deleted_at'). Null si la tabla no usa soft deletes. */
  softDeleteColumn?: string | null;
  /**
   * Política fail-closed (estándar SD911): exige que el usuario tenga al menos
   * un rol o permiso asignado en las tablas de Spatie (`model_has_roles` / `model_has_permissions`).
   */
  requireRoleOrPermission: boolean;
  /**
   * Valor de `model_type` en Spatie (ej. 'App\\Models\\Usuario').
   * Si se omite o es null, cuenta cualquier asignación para `model_id = u.id`.
   */
  spatieModelType?: string | null;
  /** Nombre de la columna PK en la tabla de usuarios (por defecto 'id'). */
  userIdColumn?: string;
  /** Nombre de la tabla de asignación de roles Spatie (por defecto 'model_has_roles'). */
  rolesPivotTable?: string;
  /** Nombre de la tabla de asignación de permisos Spatie (por defecto 'model_has_permissions'). */
  permissionsPivotTable?: string;
}

export interface InstitutionalAppConfig {
  id: string;
  name: string;
  description: string;
  /** URL de destino que se abrirá en una nueva pestaña (el SSO de Keycloak la autentica silenciosamente). */
  url: string;
  /** Ruta del ícono público servido por el escritorio (ej. '/assets/apps/sd911.png'). */
  icon: string;
  /** Permite activar o desactivar una app del catálogo sin eliminar su definición. */
  enabled: boolean;
  /** Reglas de consulta de acceso en MariaDB 10.10. */
  db: InstitutionalAppDbConfig;
}

/**
 * DTO público enviado al frontend.
 * Por principio de mínimo privilegio / ocultamiento de infraestructura,
 * nunca expone nombres de bases de datos, tablas ni columnas internas al navegador.
 */
export interface PublicInstitutionalApp {
  id: string;
  name: string;
  description: string;
  url: string;
  icon: string;
}

/**
 * Regex estricto para validar identificadores SQL (esquemas, tablas y columnas).
 * Como MariaDB no permite parametrizar nombres de bases/tablas con `?`, esta whitelist
 * previene de forma absoluta cualquier inyección SQL incluso si el catálogo se carga desde JSON.
 */
const SAFE_SQL_IDENTIFIER_REGEX = /^[a-zA-Z0-9_]+$/;

export function assertSafeSqlIdentifier(identifier: string, label: string): string {
  if (!identifier || !SAFE_SQL_IDENTIFIER_REGEX.test(identifier)) {
    throw new Error(
      `Identificador SQL inválido para ${label}: "${identifier}". Solo se permiten caracteres [a-zA-Z0-9_].`
    );
  }
  return identifier;
}

/**
 * Catálogo por defecto de microaplicaciones institucionales autogestionadas.
 * Para incorporar nuevas apps (las próximas ~9), basta con agregar una entrada aquí
 * o definir la variable de entorno `INSTITUTIONAL_APPS_CONFIG_PATH` apuntando a un JSON.
 */
const DEFAULT_INSTITUTIONAL_APPS: InstitutionalAppConfig[] = [
  {
    id: 'sd911',
    name: 'SD 911',
    description: 'Sistema de Desagregación 911',
    url: process.env.APP_SD911_URL || 'http://10.100.35.202:8000',
    icon: '/assets/apps/sd911.png',
    enabled: true,
    db: {
      database: process.env.APP_SD911_DB || 'sd911_back',
      usersTable: 'usuarios',
      usernameColumn: 'zentyal_username',
      softDeleteColumn: 'deleted_at',
      requireRoleOrPermission: true,
      spatieModelType: 'App\\Models\\Usuario',
      userIdColumn: 'id',
      rolesPivotTable: 'model_has_roles',
      permissionsPivotTable: 'model_has_permissions',
    },
  },
];

/**
 * Valida que una URL de aplicación institucional utilice únicamente protocolos web seguros (`http:` o `https:`),
 * bloqueando esquemas peligrosos como `javascript:` o `data:`.
 */
function isSafeAppUrl(urlValue: string): boolean {
  try {
    const parsed = new URL(urlValue);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Carga y valida el catálogo de apps institucionales.
 * Si existe `INSTITUTIONAL_APPS_CONFIG_PATH`, lo lee desde disco; si falla, cae en el catálogo base
 * registrando una advertencia sin comprometer el arranque.
 */
export function loadInstitutionalAppsCatalog(): InstitutionalAppConfig[] {
  let rawCatalog: InstitutionalAppConfig[] = DEFAULT_INSTITUTIONAL_APPS;
  const customPath = process.env.INSTITUTIONAL_APPS_CONFIG_PATH?.trim();

  if (customPath) {
    try {
      const resolvedPath = path.resolve(customPath);
      const rawContent = fs.readFileSync(resolvedPath, 'utf-8');
      const parsed = JSON.parse(rawContent);
      if (Array.isArray(parsed)) {
        rawCatalog = parsed as InstitutionalAppConfig[];
      } else {
        console.warn(
          `[InstitutionalApps] El archivo ${resolvedPath} no contiene un arreglo JSON válido. Se usa el catálogo por defecto.`
        );
      }
    } catch (err) {
      console.error(
        `[InstitutionalApps] Error leyendo INSTITUTIONAL_APPS_CONFIG_PATH (${customPath}):`,
        err
      );
    }
  }

  // Validación defensiva de cada entrada del catálogo antes de habilitarla
  const validated: InstitutionalAppConfig[] = [];
  for (const app of rawCatalog) {
    try {
      if (!app?.id || !app?.name || !app?.url || !app?.db) {
        console.warn('[InstitutionalApps] Entrada incompleta omitida:', app?.id || 'sin-id');
        continue;
      }

      if (!isSafeAppUrl(app.url)) {
        console.warn(`[InstitutionalApps] URL rechazada por esquema no permitido en app "${app.id}".`);
        continue;
      }

      // Validación preventiva de todos los identificadores SQL de la app
      assertSafeSqlIdentifier(app.db.database, `${app.id}.db.database`);
      assertSafeSqlIdentifier(app.db.usersTable || 'usuarios', `${app.id}.db.usersTable`);
      assertSafeSqlIdentifier(app.db.usernameColumn || 'zentyal_username', `${app.id}.db.usernameColumn`);
      assertSafeSqlIdentifier(app.db.userIdColumn || 'id', `${app.id}.db.userIdColumn`);

      if (app.db.softDeleteColumn) {
        assertSafeSqlIdentifier(app.db.softDeleteColumn, `${app.id}.db.softDeleteColumn`);
      }

      if (app.db.requireRoleOrPermission) {
        assertSafeSqlIdentifier(
          app.db.rolesPivotTable || 'model_has_roles',
          `${app.id}.db.rolesPivotTable`
        );
        assertSafeSqlIdentifier(
          app.db.permissionsPivotTable || 'model_has_permissions',
          `${app.id}.db.permissionsPivotTable`
        );
      }

      validated.push({
        ...app,
        db: {
          ...app.db,
          usersTable: app.db.usersTable || 'usuarios',
          usernameColumn: app.db.usernameColumn || 'zentyal_username',
          userIdColumn: app.db.userIdColumn || 'id',
          softDeleteColumn:
            app.db.softDeleteColumn === undefined ? 'deleted_at' : app.db.softDeleteColumn,
          rolesPivotTable: app.db.rolesPivotTable || 'model_has_roles',
          permissionsPivotTable: app.db.permissionsPivotTable || 'model_has_permissions',
        },
      });
    } catch (err) {
      console.error(`[InstitutionalApps] App "${app?.id}" descartada por validación de seguridad:`, err);
    }
  }

  return validated;
}
