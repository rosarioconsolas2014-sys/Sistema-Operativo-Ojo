-- ============================================================================
-- Script SQL 100% compatible con MariaDB 10.10 (Servidor 10.100.32.80)
-- Propósito: Crear un usuario de servicio de SOLO LECTURA (mínimo privilegio)
-- para que el Escritorio Institucional (`app-escritorio-ojo` en 10.100.35.202)
-- consulte app por app si un usuario de dominio tiene acceso habilitado.
--
-- IMPORTANTE: Reemplazar 'CAMBIAR_POR_CLAVE_FUERTE_ALEATORIA' antes de ejecutar.
-- ============================================================================

CREATE USER IF NOT EXISTS 'escritorio_ro'@'10.100.35.202'
  IDENTIFIED BY 'CAMBIAR_POR_CLAVE_FUERTE_ALEATORIA';

-- Aseguramos cero privilegios globales por defecto
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'escritorio_ro'@'10.100.35.202';

-- ============================================================================
-- APP 1: SD 911 (sd911_back)
-- Solo SELECT sobre las 3 tablas mínimas necesarias para verificar acceso activo
-- y roles/permisos Spatie (sin acceso a datos operativos ni escritura).
-- ============================================================================
GRANT SELECT (id, zentyal_username, deleted_at)
  ON `sd911_back`.`usuarios`
  TO 'escritorio_ro'@'10.100.35.202';

GRANT SELECT (role_id, model_type, model_id)
  ON `sd911_back`.`model_has_roles`
  TO 'escritorio_ro'@'10.100.35.202';

GRANT SELECT (permission_id, model_type, model_id)
  ON `sd911_back`.`model_has_permissions`
  TO 'escritorio_ro'@'10.100.35.202';

-- ============================================================================
-- PLANTILLA PARA FUTURAS APPS (Apps 2..10 en MariaDB 10.10)
-- Al dar de alta una nueva microapp institucional, copiar este bloque
-- cambiando `<nombre_bd>`:
--
-- GRANT SELECT (id, zentyal_username, deleted_at)
--   ON `<nombre_bd>`.`usuarios`
--   TO 'escritorio_ro'@'10.100.35.202';
--
-- GRANT SELECT (role_id, model_type, model_id)
--   ON `<nombre_bd>`.`model_has_roles`
--   TO 'escritorio_ro'@'10.100.35.202';
--
-- GRANT SELECT (permission_id, model_type, model_id)
--   ON `<nombre_bd>`.`model_has_permissions`
--   TO 'escritorio_ro'@'10.100.35.202';
-- ============================================================================

FLUSH PRIVILEGES;

-- Verificación de privilegios asignados:
SHOW GRANTS FOR 'escritorio_ro'@'10.100.35.202';
