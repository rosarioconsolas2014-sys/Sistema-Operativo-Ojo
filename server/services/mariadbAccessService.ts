import fs from 'fs';
import mysql, { Pool, RowDataPacket } from 'mysql2/promise';
import {
  InstitutionalAppConfig,
  PublicInstitutionalApp,
  assertSafeSqlIdentifier,
  loadInstitutionalAppsCatalog,
} from '../config/institutionalApps.js';

interface AccessQueryRow extends RowDataPacket {
  user_id: number | string;
  roles_count?: number;
  permissions_count?: number;
}

export interface AuthorizedAppsResult {
  username: string;
  checkedAt: string;
  apps: PublicInstitutionalApp[];
}

/**
 * Servicio de verificación de acceso contra el servidor dedicado MariaDB 10.10 (10.100.32.80).
 *
 * Principios DevSecOps aplicados:
 * - Fail-closed global y por aplicación: si falla la conexión o una BD individual, esa app NO se autoriza.
 * - Mínimo privilegio: diseñado para operar con un usuario MariaDB de solo lectura (`SELECT`).
 * - Prevención de SQL Injection: identificadores validados por whitelist y parámetros preparados (`?`).
 * - Compatibilidad estricta con MariaDB 10.10.
 */
class MariaDbAccessService {
  private pool: Pool | null = null;
  private catalog: InstitutionalAppConfig[];

  constructor() {
    this.catalog = loadInstitutionalAppsCatalog();
  }

  /**
   * Inicializa bajo demanda el pool de conexiones a MariaDB 10.10 usando exclusivamente
   * variables de entorno (sin credenciales hardcodeadas).
   */
  private getPool(): Pool | null {
    if (this.pool) return this.pool;

    const host = process.env.DB_HOST?.trim();
    const port = Number(process.env.DB_PORT || 3306);
    const user = process.env.DB_USER?.trim();
    const password = process.env.DB_PASSWORD ?? '';

    if (!host || !user) {
      console.warn(
        '[MariaDB] Variables DB_HOST / DB_USER no configuradas. El descubrimiento de apps operará en modo fail-closed (0 apps).'
      );
      return null;
    }

    // Configuración opcional de TLS verificado contra MariaDB (nunca rejectUnauthorized: false)
    let sslConfig: { ca: Buffer; rejectUnauthorized: true } | undefined;
    const caPath = process.env.DB_SSL_CA?.trim();
    if (caPath) {
      try {
        sslConfig = {
          ca: fs.readFileSync(caPath),
          rejectUnauthorized: true,
        };
      } catch (err) {
        console.error(`[MariaDB] No se pudo leer DB_SSL_CA (${caPath}):`, err);
        return null;
      }
    }

    this.pool = mysql.createPool({
      host,
      port,
      user,
      password,
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
      queueLimit: 0,
      connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT_MS || 5000),
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      ...(sslConfig ? { ssl: sslConfig } : {}),
    });

    return this.pool;
  }

  /**
   * Normaliza el usuario de dominio exactamente igual que el mutator de `App\Models\Usuario` en SD911.
   */
  private normalizeUsername(rawUsername: string): string {
    return rawUsername.trim().toLowerCase();
  }

  /**
   * Consulta en MariaDB 10.10 si el usuario de dominio tiene acceso habilitado a una app específica.
   *
   * Regla fail-closed (paridad total con SD911):
   * 1. Existe un registro activo (`deleted_at IS NULL`, si aplica) con `LOWER(TRIM(zentyal_username)) = ?`.
   * 2. Si `requireRoleOrPermission` es true, posee al menos 1 rol o permiso asignado en Spatie.
   */
  private async checkSingleAppAccess(
    pool: Pool,
    app: InstitutionalAppConfig,
    normalizedUsername: string
  ): Promise<boolean> {
    const dbName = assertSafeSqlIdentifier(app.db.database, `${app.id}.database`);
    const usersTable = assertSafeSqlIdentifier(app.db.usersTable, `${app.id}.usersTable`);
    const usernameCol = assertSafeSqlIdentifier(app.db.usernameColumn, `${app.id}.usernameColumn`);
    const userIdCol = assertSafeSqlIdentifier(app.db.userIdColumn || 'id', `${app.id}.userIdColumn`);

    const softDeleteClause = app.db.softDeleteColumn
      ? ` AND u.\`${assertSafeSqlIdentifier(app.db.softDeleteColumn, `${app.id}.softDeleteColumn`)}\` IS NULL`
      : '';

    const queryTimeoutMs = Number(process.env.DB_QUERY_TIMEOUT_MS || 4000);

    if (app.db.requireRoleOrPermission) {
      const rolesTable = assertSafeSqlIdentifier(
        app.db.rolesPivotTable || 'model_has_roles',
        `${app.id}.rolesPivotTable`
      );
      const permsTable = assertSafeSqlIdentifier(
        app.db.permissionsPivotTable || 'model_has_permissions',
        `${app.id}.permissionsPivotTable`
      );

      // Consulta 100% compatible con MariaDB 10.10 usando subconsultas correlacionadas parametrizadas
      const modelTypeFilter = app.db.spatieModelType ?? null;
      const sql = `
        SELECT
          u.\`${userIdCol}\` AS user_id,
          (
            SELECT COUNT(*)
            FROM \`${dbName}\`.\`${rolesTable}\` mhr
            WHERE mhr.model_id = u.\`${userIdCol}\`
              AND (? IS NULL OR mhr.model_type = ?)
          ) AS roles_count,
          (
            SELECT COUNT(*)
            FROM \`${dbName}\`.\`${permsTable}\` mhp
            WHERE mhp.model_id = u.\`${userIdCol}\`
              AND (? IS NULL OR mhp.model_type = ?)
          ) AS permissions_count
        FROM \`${dbName}\`.\`${usersTable}\` u
        WHERE LOWER(TRIM(u.\`${usernameCol}\`)) = ?${softDeleteClause}
        LIMIT 1
      `;

      const [rows] = await pool.query<AccessQueryRow[]>({
        sql,
        values: [
          modelTypeFilter,
          modelTypeFilter,
          modelTypeFilter,
          modelTypeFilter,
          normalizedUsername,
        ],
        timeout: queryTimeoutMs,
      });

      if (!rows || rows.length === 0) {
        return false;
      }

      const rolesCount = Number(rows[0].roles_count || 0);
      const permissionsCount = Number(rows[0].permissions_count || 0);
      return rolesCount > 0 || permissionsCount > 0;
    }

    // Variante para apps sin tablas Spatie (solo verifica usuario activo en la tabla de usuarios)
    const sqlSimple = `
      SELECT u.\`${userIdCol}\` AS user_id
      FROM \`${dbName}\`.\`${usersTable}\` u
      WHERE LOWER(TRIM(u.\`${usernameCol}\`)) = ?${softDeleteClause}
      LIMIT 1
    `;

    const [rows] = await pool.query<AccessQueryRow[]>({
      sql: sqlSimple,
      values: [normalizedUsername],
      timeout: queryTimeoutMs,
    });

    return Array.isArray(rows) && rows.length > 0;
  }

  /**
   * Evalúa app por app en paralelo contra MariaDB 10.10 y devuelve únicamente
   * los accesos autorizados para el usuario autenticado.
   */
  public async getAuthorizedAppsForUser(rawUsername: string): Promise<AuthorizedAppsResult> {
    const normalizedUsername = this.normalizeUsername(rawUsername || '');
    const checkedAt = new Date().toISOString();

    // Política fail-closed ante claim vacío
    if (!normalizedUsername) {
      return { username: '', checkedAt, apps: [] };
    }

    const pool = this.getPool();
    if (!pool) {
      return { username: normalizedUsername, checkedAt, apps: [] };
    }

    const enabledApps = this.catalog.filter((app) => app.enabled);
    if (enabledApps.length === 0) {
      return { username: normalizedUsername, checkedAt, apps: [] };
    }

    // Consultamos todas las apps habilitadas de forma aislada: el fallo de una BD no bloquea a las demás
    const checks = await Promise.allSettled(
      enabledApps.map(async (app) => {
        const hasAccess = await this.checkSingleAppAccess(pool, app, normalizedUsername);
        return { app, hasAccess };
      })
    );

    const authorizedApps: PublicInstitutionalApp[] = [];

    checks.forEach((result, idx) => {
      const app = enabledApps[idx];
      if (result.status === 'fulfilled') {
        if (result.value.hasAccess) {
          authorizedApps.push({
            id: app.id,
            name: app.name,
            description: app.description,
            url: app.url,
            icon: app.icon,
          });
        }
      } else {
        // Fail-closed por app: se registra en logs de servidor sin filtrar detalles internos al cliente
        console.warn(
          `[MariaDB] Error verificando acceso para usuario "${normalizedUsername}" en app "${app.id}" (${app.db.database}):`,
          result.reason instanceof Error ? result.reason.message : result.reason
        );
      }
    });

    return {
      username: normalizedUsername,
      checkedAt,
      apps: authorizedApps,
    };
  }

  /**
   * Cierre ordenado del pool en señales SIGTERM/SIGINT del contenedor Docker.
   */
  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}

export const mariaDbAccessService = new MariaDbAccessService();
