/**
 * Limpieza segura de cuentas y datos semilla (demo) en Empleos Hoy.
 *
 * - Por defecto corre en modo SIMULACIÓN (dry-run): NO borra nada.
 * - Solo elimina registros cuando se pasa explícitamente `--confirm`.
 * - SIEMPRE conserva la cuenta administradora (`admin@empleoshoy.com`).
 *
 * Uso:
 *   node src/cleanup_demo.js           # Vista previa (dry-run)
 *   node src/cleanup_demo.js --confirm # Ejecuta la limpieza (SQLite o PostgreSQL según DATABASE_URL)
 */
const { db, initSchema } = require('./db');

const DEMO_EMAILS = [
  'candidato@empleoshoy.com',
  'candidato@empleosguanare.com',
  'carlos.mendez@correo.com',
  'luis.torres@correo.com',
  'empresa@empleoshoy.com',
  'empresa@empleosguanare.com',
  'talento@agrollanoportuguesa.com',
  'rrhh@farmasaludguanare.com',
  'contacto@conectaportuguesa.com',
  'rrhh@posadacoromoto.com',
];

async function run() {
  const confirmed = process.argv.includes('--confirm');
  await initSchema();

  const placeholders = DEMO_EMAILS.map(() => '?').join(', ');
  const users = await db.queryAll(
    `SELECT id, email, role, full_name FROM users WHERE role != 'admin' AND email IN (${placeholders}) ORDER BY id ASC`,
    DEMO_EMAILS
  );

  if (users.length === 0) {
    console.log('No se encontraron cuentas demo para eliminar. Base de datos limpia.');
    return;
  }

  const userIds = users.map((u) => u.id);
  const uidPlaceholders = userIds.map(() => '?').join(', ');

  const companies = await db.queryAll(
    `SELECT id, name FROM companies WHERE user_id IN (${uidPlaceholders})`,
    userIds
  );
  const companyIds = companies.map((c) => c.id);

  let jobsCount = 0;
  if (companyIds.length > 0) {
    const cidPlaceholders = companyIds.map(() => '?').join(', ');
    const row = await db.queryOne(
      `SELECT COUNT(*) as c FROM jobs WHERE company_id IN (${cidPlaceholders})`,
      companyIds
    );
    jobsCount = Number(row?.c || 0);
  }

  console.log('=== Resumen de datos demo detectados ===');
  console.log(`Motor BD: ${db.isPostgres ? 'PostgreSQL' : 'SQLite'}`);
  console.log(`Usuarios demo (excluye admin): ${users.length}`);
  for (const u of users) {
    console.log(`  - [${u.role}] ${u.email} (${u.full_name})`);
  }
  console.log(`Empresas demo: ${companies.length}`);
  console.log(`Vacantes demo vinculadas: ${jobsCount}`);
  console.log('(Por ON DELETE CASCADE también se limpiarán sus perfiles, postulaciones, mensajes, guardados, alertas y reseñas.)');

  if (!confirmed) {
    console.log('\n[DRY-RUN] No se eliminó ningún dato.');
    console.log('Para ejecutar la limpieza real, vuelve a correr con: node src/cleanup_demo.js --confirm');
    return;
  }

  await db.transaction(async (tx) => {
    await tx.execute(
      `DELETE FROM users WHERE role != 'admin' AND id IN (${uidPlaceholders})`,
      userIds
    );
  });

  console.log(`\n[OK] Eliminadas ${users.length} cuentas demo y sus datos relacionados.`);
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Error en cleanup_demo:', err);
    process.exit(1);
  });
