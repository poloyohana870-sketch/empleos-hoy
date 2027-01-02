const path = require('path');
const fs = require('fs');

const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const uploadsDir = process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads', 'cvs');

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const databaseUrl = process.env.DATABASE_URL || '';
const isPostgres =
  databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://');

let sqliteDb = null;
let pgPool = null;
let activeSqlitePath = null;

if (isPostgres) {
  const { Pool } = require('pg');
  pgPool = new Pool({
    connectionString: databaseUrl,
    ssl:
      process.env.PGSSL === 'disable'
        ? false
        : databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
  });
} else {
  const { DatabaseSync } = require('node:sqlite');
  const dbPath = process.env.DB_PATH || path.join(dataDir, 'empleos_hoy.db');
  activeSqlitePath = dbPath;
  // Migrate legacy database filename if present
  const legacyPath = path.join(dataDir, 'empleos_guanare.db');
  if (!fs.existsSync(dbPath) && fs.existsSync(legacyPath) && !process.env.DB_PATH) {
    fs.copyFileSync(legacyPath, dbPath);
  }
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
}

function toPgSql(sql) {
  let idx = 0;
  let converted = sql.replace(/\?/g, () => `$${++idx}`);
  converted = converted.replace(/\bLIKE\b/gi, 'ILIKE');
  return converted;
}

function createRunner(pgClient = null) {
  return {
    async queryOne(sql, params = []) {
      if (isPostgres) {
        const res = await (pgClient || pgPool).query(toPgSql(sql), params);
        return res.rows[0] || null;
      }
      return sqliteDb.prepare(sql).get(...params) || null;
    },

    async queryAll(sql, params = []) {
      if (isPostgres) {
        const res = await (pgClient || pgPool).query(toPgSql(sql), params);
        return res.rows;
      }
      return sqliteDb.prepare(sql).all(...params);
    },

    async execute(sql, params = []) {
      if (isPostgres) {
        let pgSql = toPgSql(sql).trim();
        const isInsert = /^insert\s+into\s+([a-z_]+)/i.exec(pgSql);
        const tablesWithId = new Set([
          'users',
          'companies',
          'jobs',
          'applications',
          'application_messages',
          'saved_jobs',
          'job_alerts',
          'company_reviews',
          'job_reports',
          'payment_orders',
          'password_resets',
          'email_verifications',
        ]);
        const hasReturning = /\breturning\b/i.test(pgSql);
        const hasDoNothing = /\bon\s+conflict\b/i.test(pgSql);
        if (isInsert && tablesWithId.has(isInsert[1].toLowerCase()) && !hasReturning && !hasDoNothing) {
          pgSql = `${pgSql} RETURNING id`;
        }
        const res = await (pgClient || pgPool).query(pgSql, params);
        return {
          lastInsertRowid: res.rows?.[0]?.id ? Number(res.rows[0].id) : 0,
          changes: res.rowCount || 0,
        };
      }
      const res = sqliteDb.prepare(sql).run(...params);
      return {
        lastInsertRowid: Number(res.lastInsertRowid || 0),
        changes: Number(res.changes || 0),
      };
    },
  };
}

const baseRunner = createRunner();

const db = {
  isPostgres,
  ...baseRunner,
  async transaction(fn) {
    if (isPostgres) {
      const client = await pgPool.connect();
      try {
        await client.query('BEGIN');
        const txRunner = createRunner(client);
        const result = await fn(txRunner);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }
    sqliteDb.exec('BEGIN');
    try {
      const result = await fn(baseRunner);
      sqliteDb.exec('COMMIT');
      return result;
    } catch (err) {
      sqliteDb.exec('ROLLBACK');
      throw err;
    }
  },
};

async function initSchema() {
  const idCol = isPostgres ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const nowDefault = isPostgres
    ? "TEXT DEFAULT to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"')"
    : "TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))";

  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id ${idCol},
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('candidate', 'company', 'admin')),
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      is_blocked INTEGER DEFAULT 0,
      token_version INTEGER DEFAULT 0,
      email_verified INTEGER DEFAULT 1,
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS candidate_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      headline TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      zone TEXT DEFAULT 'Centro de Guanare',
      address TEXT DEFAULT '',
      desired_salary INTEGER DEFAULT 0,
      salary_currency TEXT DEFAULT 'USD',
      availability TEXT DEFAULT 'Inmediata',
      experience_years INTEGER DEFAULT 0,
      skills TEXT DEFAULT '[]',
      languages TEXT DEFAULT '[]',
      experiences TEXT DEFAULT '[]',
      education TEXT DEFAULT '[]',
      cv_filename TEXT DEFAULT '',
      cv_original_name TEXT DEFAULT '',
      profile_visibility INTEGER DEFAULT 1,
      updated_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS companies (
      id ${idCol},
      user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      rif TEXT DEFAULT '',
      sector TEXT NOT NULL,
      size TEXT DEFAULT '11-50 empleados',
      zone TEXT DEFAULT 'Centro de Guanare',
      address TEXT DEFAULT '',
      website TEXT DEFAULT '',
      whatsapp TEXT DEFAULT '',
      description TEXT DEFAULT '',
      logo_color TEXT DEFAULT '#0d3878',
      logo_filename TEXT DEFAULT '',
      is_verified INTEGER DEFAULT 0,
      free_trial_until TEXT DEFAULT '',
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS jobs (
      id ${idCol},
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      zone TEXT NOT NULL,
      modality TEXT NOT NULL CHECK(modality IN ('Presencial', 'Híbrido', 'Remoto')),
      contract_type TEXT NOT NULL CHECK(contract_type IN ('Tiempo completo', 'Medio tiempo', 'Por contrato', 'Pasantía')),
      experience_level TEXT DEFAULT '1-2 años',
      salary_min INTEGER DEFAULT 0,
      salary_max INTEGER DEFAULT 0,
      salary_currency TEXT DEFAULT 'USD',
      salary_period TEXT DEFAULT 'Mensual',
      show_salary INTEGER DEFAULT 1,
      vacancies_count INTEGER DEFAULT 1,
      is_urgent INTEGER DEFAULT 0,
      is_featured INTEGER DEFAULT 0,
      description TEXT NOT NULL,
      requirements TEXT DEFAULT '[]',
      benefits TEXT DEFAULT '[]',
      screening_questions TEXT DEFAULT '[]',
      status TEXT DEFAULT 'active' CHECK(status IN ('active', 'paused', 'closed', 'rejected')),
      views_count INTEGER DEFAULT 0,
      closure_reason TEXT DEFAULT '',
      closure_notes TEXT DEFAULT '',
      closed_at TEXT,
      created_at ${nowDefault},
      updated_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS applications (
      id ${idCol},
      job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      candidate_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT DEFAULT 'postulado' CHECK(status IN ('postulado', 'cv_visto', 'en_proceso', 'entrevista', 'finalista', 'contratado', 'no_seleccionado')),
      cover_note TEXT DEFAULT '',
      answers TEXT DEFAULT '[]',
      recruiter_notes TEXT DEFAULT '',
      candidate_feedback TEXT DEFAULT '',
      viewed_at TEXT,
      hired_at TEXT,
      candidate_confirmed_hire INTEGER DEFAULT 0,
      created_at ${nowDefault},
      updated_at ${nowDefault},
      UNIQUE(job_id, candidate_id)
    )`,
    `CREATE TABLE IF NOT EXISTS application_messages (
      id ${idCol},
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL CHECK(sender_role IN ('candidate', 'company')),
      body TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS saved_jobs (
      id ${idCol},
      candidate_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      created_at ${nowDefault},
      UNIQUE(candidate_id, job_id)
    )`,
    `CREATE TABLE IF NOT EXISTS job_alerts (
      id ${idCol},
      candidate_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      query TEXT DEFAULT '',
      category TEXT DEFAULT '',
      zone TEXT DEFAULT '',
      modality TEXT DEFAULT '',
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS company_reviews (
      id ${idCol},
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      title TEXT NOT NULL,
      pros TEXT DEFAULT '',
      cons TEXT DEFAULT '',
      position TEXT DEFAULT '',
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS job_reports (
      id ${idCol},
      job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'resolved', 'dismissed')),
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS cv_files (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT DEFAULT 'application/pdf',
      content_base64 TEXT NOT NULL,
      updated_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS company_logo_files (
      company_id INTEGER PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      content_base64 TEXT NOT NULL,
      updated_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS site_assets (
      asset_key TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      content_base64 TEXT NOT NULL,
      updated_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS payment_orders (
      id ${idCol},
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      job_id INTEGER REFERENCES jobs(id) ON DELETE SET NULL,
      plan_type TEXT NOT NULL,
      amount_usd INTEGER DEFAULT 0,
      payment_method TEXT DEFAULT 'Pago Móvil',
      reference_code TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'rejected')),
      created_at ${nowDefault},
      approved_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS password_resets (
      id ${idCol},
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER DEFAULT 0,
      failed_attempts INTEGER DEFAULT 0,
      created_at ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS email_verifications (
      id ${idCol},
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER DEFAULT 0,
      failed_attempts INTEGER DEFAULT 0,
      created_at ${nowDefault}
    )`,
  ];

  for (const stmt of statements) {
    if (isPostgres) {
      await pgPool.query(stmt);
    } else {
      sqliteDb.exec(stmt);
    }
  }

  // Safe schema migrations for existing SQLite / PostgreSQL databases
  const migrations = [
    ['jobs', 'closure_reason', "TEXT DEFAULT ''"],
    ['jobs', 'closure_notes', "TEXT DEFAULT ''"],
    ['jobs', 'closed_at', 'TEXT'],
    ['jobs', 'expires_at', "TEXT DEFAULT ''"],
    ['jobs', 'payment_status', "TEXT DEFAULT 'free'"],
    ['companies', 'job_credits', 'INTEGER DEFAULT 0'],
    ['companies', 'plan_name', "TEXT DEFAULT 'Estándar'"],
    ['companies', 'free_trial_until', "TEXT DEFAULT ''"],
    ['companies', 'logo_filename', "TEXT DEFAULT ''"],
    ['companies', 'welcome_credits_granted', 'INTEGER DEFAULT 0'],
    ['users', 'is_blocked', 'INTEGER DEFAULT 0'],
    ['users', 'token_version', 'INTEGER DEFAULT 0'],
    ['users', 'email_verified', 'INTEGER DEFAULT 1'],
    ['applications', 'hired_at', 'TEXT'],
    ['applications', 'candidate_confirmed_hire', 'INTEGER DEFAULT 0'],
    ['password_resets', 'failed_attempts', 'INTEGER DEFAULT 0'],
  ];

  for (const [table, col, def] of migrations) {
    if (isPostgres) {
      await pgPool.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${col} ${def}`);
    } else {
      const cols = sqliteDb.prepare(`PRAGMA table_info(${table})`).all();
      if (!cols.some((c) => c.name === col)) {
        sqliteDb.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
      }
    }
  }

  // Performance indexes for scale
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON jobs (status, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_jobs_company_id ON jobs (company_id)',
    'CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications (job_id)',
    'CREATE INDEX IF NOT EXISTS idx_applications_candidate_id ON applications (candidate_id)',
    'CREATE INDEX IF NOT EXISTS idx_messages_app_id ON application_messages (application_id)',
    'CREATE INDEX IF NOT EXISTS idx_saved_jobs_cand ON saved_jobs (candidate_id, job_id)',
    'CREATE INDEX IF NOT EXISTS idx_payment_orders_company ON payment_orders (company_id, status)',
    'CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id, used)',
    'CREATE INDEX IF NOT EXISTS idx_email_verifications_user ON email_verifications (user_id, used)',
  ];
  for (const idxSql of indexes) {
    if (isPostgres) {
      await pgPool.query(idxSql);
    } else {
      sqliteDb.exec(idxSql);
    }
  }
}

function safeJsonParse(str, fallback = []) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

async function getDatabaseSizeBytes() {
  if (isPostgres) {
    const row = await baseRunner.queryOne(
      'SELECT pg_database_size(current_database()) AS size_bytes'
    );
    return Number(row?.size_bytes || 0);
  }
  if (activeSqlitePath && fs.existsSync(activeSqlitePath)) {
    return Number(fs.statSync(activeSqlitePath).size || 0);
  }
  return 0;
}

module.exports = {
  db,
  initSchema,
  uploadsDir,
  safeJsonParse,
  nowIso,
  getDatabaseSizeBytes,
};
