# Reglas del proyecto — Empleos Hoy (`empleos-guanare`)

Antes y después de realizar **cualquier** cambio, mejora o corrección en este proyecto:

1. **Leer primero [`CONTEXT.md`](./CONTEXT.md)** para conocer la arquitectura actual, los drivers activos en producción y los invariantes críticos.
2. **Proteger la funcionalidad existente:**
   - Hacer cambios mínimos y aislados; no refactorizar código fuera del alcance pedido.
   - Mantener compatibilidad dual **SQLite + PostgreSQL** (`server/src/db.js`). Si agregas una tabla con `id` y necesitas `lastInsertRowid`, inclúyela en `tablesWithId`.
   - Mantener intactos `eg_auth_token` (`client/src/api.ts`), el contrato de `/api/health`, el respaldo triple de CVs en `storage.js` (`R2 -> cv_files -> disco`), la caché (`/assets` immutable y `index.html` `no-cache`) y la sincronización de `CATEGORIES`/`ZONES` entre `server/src/routes/jobs.js` y `client/src/utils/format.ts`.
   - No guardar secretos ni URLs privadas completas en ningún archivo del repositorio.
3. **Validar antes de terminar:**
   - Cambios en `client/`: ejecutar `npm --prefix client run build` (incluye `tsc`).
   - Cambios en `server/`: verificar sintaxis, arranque local y compatibilidad SQL con PostgreSQL.
   - Tras desplegar, comprobar `GET https://empleos-hoy.onrender.com/api/health`.
4. **Actualizar [`CONTEXT.md`](./CONTEXT.md)** cada vez que se implemente una mejora, corrección o cambio de configuración (actualizando las secciones afectadas y agregando una entrada al **Historial de Cambios**).
