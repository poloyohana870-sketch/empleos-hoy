const { db, nowIso } = require('../db');

const DEFAULT_SETTINGS = {
  require_payment_per_job: false,
  price_standard_job: 5,
  price_featured_job: 10,
  price_pack_5: 20,
  free_jobs_on_signup: 3,
  job_expiration_days: 30,
  payment_instructions:
    'Pago Móvil: 0412-1548785 • Actualiza tus datos bancarios en Admin → Cobros y Planes | Binance Pay / Zelle / Efectivo en Guanare: coordina por WhatsApp.',
  billing_whatsapp: '584121548785',
  announcement_banner: '',
  site_logo_filename: '',
  site_logo_mode: 'icon',
};

function clampWelcomeCredits(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.free_jobs_on_signup;
  return Math.max(0, Math.min(50, Math.floor(n)));
}

function clampExpirationDays(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.job_expiration_days;
  return Math.max(0, Math.min(365, Math.floor(n)));
}

function computeJobExpiresAt(days) {
  const d = clampExpirationDays(days);
  if (d <= 0) return '';
  return new Date(Date.now() + d * 24 * 60 * 60 * 1000).toISOString();
}

async function expireOutdatedJobs() {
  const now = nowIso();
  const res = await db.execute(
    `UPDATE jobs
     SET status = 'paused', updated_at = ?
     WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at != '' AND expires_at < ?`,
    [now, now]
  );
  return Number(res.changes || 0);
}

function normalizeRif(rif) {
  return String(rif || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

async function findDuplicateRifCompany(rif, excludeCompanyId = null, options = {}, runner = db) {
  const norm = normalizeRif(rif);
  if (!norm) return null;
  const onlyVerified = Boolean(options.onlyVerified);
  const onlyWelcomeGranted = Boolean(options.onlyWelcomeGranted);
  const where = ["rif IS NOT NULL", "rif != ''"];
  const params = [];
  if (excludeCompanyId) {
    where.push('id != ?');
    params.push(Number(excludeCompanyId));
  }
  if (onlyVerified) where.push('is_verified = 1');
  if (onlyWelcomeGranted) where.push('welcome_credits_granted = 1');
  const rows = await runner.queryAll(
    `SELECT id, name, rif, is_verified, welcome_credits_granted FROM companies WHERE ${where.join(' AND ')}`,
    params
  );
  return rows.find((r) => normalizeRif(r.rif) === norm) || null;
}

async function getBillingSettings() {
  const rows = await db.queryAll('SELECT key, value FROM platform_settings');
  const map = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    require_payment_per_job: map.require_payment_per_job === 'true',
    price_standard_job: Number(map.price_standard_job ?? DEFAULT_SETTINGS.price_standard_job),
    price_featured_job: Number(map.price_featured_job ?? DEFAULT_SETTINGS.price_featured_job),
    price_pack_5: Number(map.price_pack_5 ?? DEFAULT_SETTINGS.price_pack_5),
    free_jobs_on_signup: clampWelcomeCredits(
      map.free_jobs_on_signup ?? DEFAULT_SETTINGS.free_jobs_on_signup
    ),
    job_expiration_days: clampExpirationDays(
      map.job_expiration_days ?? DEFAULT_SETTINGS.job_expiration_days
    ),
    payment_instructions: map.payment_instructions ?? DEFAULT_SETTINGS.payment_instructions,
    billing_whatsapp: map.billing_whatsapp ?? DEFAULT_SETTINGS.billing_whatsapp,
    announcement_banner: map.announcement_banner ?? DEFAULT_SETTINGS.announcement_banner,
    site_logo_filename: map.site_logo_filename ?? DEFAULT_SETTINGS.site_logo_filename,
    site_logo_mode: map.site_logo_mode === 'full' ? 'full' : 'icon',
  };
}

async function saveBillingSettings(updates) {
  const allowed = [
    'require_payment_per_job',
    'price_standard_job',
    'price_featured_job',
    'price_pack_5',
    'free_jobs_on_signup',
    'job_expiration_days',
    'payment_instructions',
    'billing_whatsapp',
    'announcement_banner',
    'site_logo_mode',
  ];

  for (const key of allowed) {
    if (updates[key] === undefined) continue;
    let val =
      key === 'require_payment_per_job' ? (updates[key] ? 'true' : 'false') : String(updates[key]);
    if (key === 'site_logo_mode') {
      val = val === 'full' ? 'full' : 'icon';
    } else if (key === 'free_jobs_on_signup') {
      val = String(clampWelcomeCredits(updates[key]));
    } else if (key === 'job_expiration_days') {
      val = String(clampExpirationDays(updates[key]));
    }
    const existing = await db.queryOne('SELECT key FROM platform_settings WHERE key = ?', [key]);
    if (existing) {
      await db.execute('UPDATE platform_settings SET value = ? WHERE key = ?', [val, key]);
    } else {
      await db.execute('INSERT INTO platform_settings (key, value) VALUES (?, ?)', [key, val]);
    }
  }
  return getBillingSettings();
}

async function runWelcomeCreditsBackfill({ targetCredits, force = false } = {}) {
  const BACKFILL_KEY = 'welcome_credits_backfill_v1';
  if (!force) {
    const done = await db.queryOne('SELECT value FROM platform_settings WHERE key = ?', [
      BACKFILL_KEY,
    ]);
    if (done && done.value === '1') {
      return { skipped: true, updated_companies: 0, credits_granted: 0 };
    }
  }

  const settings = await getBillingSettings();
  const target = clampWelcomeCredits(
    targetCredits !== undefined ? targetCredits : settings.free_jobs_on_signup
  );

  let updatedCompanies = 0;
  let creditsGranted = 0;

  if (target > 0) {
    const companies = await db.queryAll(
      `SELECT c.id, c.job_credits, c.plan_name, c.welcome_credits_granted,
              (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id) as jobs_count
       FROM companies c
       JOIN users u ON u.id = c.user_id
       WHERE u.email_verified = 1 ${force ? '' : 'AND c.welcome_credits_granted = 0'}`
    );

    for (const c of companies) {
      const used = Number(c.jobs_count || 0);
      const currentCredits = Number(c.job_credits || 0);
      const needed = Math.max(0, target - used - currentCredits);
      const nextPlan =
        needed > 0 && (!c.plan_name || c.plan_name === 'Estándar') ? 'Bienvenida' : c.plan_name;

      await db.execute(
        `UPDATE companies
         SET job_credits = job_credits + ?, welcome_credits_granted = 1, plan_name = ?
         WHERE id = ?`,
        [needed, nextPlan || 'Estándar', c.id]
      );
      if (needed > 0) {
        updatedCompanies += 1;
        creditsGranted += needed;
      }
    }
  }

  if (!force) {
    const existing = await db.queryOne('SELECT key FROM platform_settings WHERE key = ?', [
      BACKFILL_KEY,
    ]);
    if (existing) {
      await db.execute('UPDATE platform_settings SET value = ? WHERE key = ?', ['1', BACKFILL_KEY]);
    } else {
      await db.execute('INSERT INTO platform_settings (key, value) VALUES (?, ?)', [
        BACKFILL_KEY,
        '1',
      ]);
    }
  }

  return {
    skipped: false,
    target,
    updated_companies: updatedCompanies,
    credits_granted: creditsGranted,
  };
}

module.exports = {
  getBillingSettings,
  saveBillingSettings,
  normalizeRif,
  findDuplicateRifCompany,
  runWelcomeCreditsBackfill,
  computeJobExpiresAt,
  expireOutdatedJobs,
};
