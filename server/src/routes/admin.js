const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const { db, nowIso, getDatabaseSizeBytes } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getBillingSettings, saveBillingSettings } = require('../utils/billing');
const {
  isR2Configured,
  saveBrandLogoFile,
  deleteBrandLogoFile,
} = require('../utils/storage');
const { getEmailDriver, getNotificationQuotaStatus } = require('../utils/mailer');
const { invalidateMetaCache } = require('./jobs');

const brandLogoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

function detectBrandImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: '.png' };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  return null;
}

async function setPlatformSetting(key, value) {
  const existing = await db.queryOne('SELECT key FROM platform_settings WHERE key = ?', [key]);
  if (existing) {
    await db.execute('UPDATE platform_settings SET value = ? WHERE key = ?', [String(value), key]);
  } else {
    await db.execute('INSERT INTO platform_settings (key, value) VALUES (?, ?)', [
      key,
      String(value),
    ]);
  }
}

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req, res) => {
  const stats = {
    users: Number((await db.queryOne('SELECT COUNT(*) as c FROM users')).c),
    candidates: Number((await db.queryOne("SELECT COUNT(*) as c FROM users WHERE role = 'candidate'")).c),
    companies: Number((await db.queryOne('SELECT COUNT(*) as c FROM companies')).c),
    verified_companies: Number((await db.queryOne('SELECT COUNT(*) as c FROM companies WHERE is_verified = 1')).c),
    active_jobs: Number((await db.queryOne("SELECT COUNT(*) as c FROM jobs WHERE status = 'active'")).c),
    closed_jobs: Number((await db.queryOne("SELECT COUNT(*) as c FROM jobs WHERE status = 'closed'")).c),
    total_jobs: Number((await db.queryOne('SELECT COUNT(*) as c FROM jobs')).c),
    applications: Number((await db.queryOne('SELECT COUNT(*) as c FROM applications')).c),
    hired_count: Number((await db.queryOne("SELECT COUNT(*) as c FROM applications WHERE status = 'contratado'")).c),
    confirmed_hires: Number((await db.queryOne("SELECT COUNT(*) as c FROM applications WHERE candidate_confirmed_hire = 1")).c),
    pending_reports: Number((await db.queryOne("SELECT COUNT(*) as c FROM job_reports WHERE status = 'pending'")).c),
  };

  const closuresRaw = await db.queryAll(
    `SELECT COALESCE(NULLIF(closure_reason, ''), 'other') as reason, COUNT(*) as count
     FROM jobs
     WHERE status = 'closed'
     GROUP BY COALESCE(NULLIF(closure_reason, ''), 'other')`
  );
  const closures_breakdown = closuresRaw.map((r) => ({
    reason: r.reason,
    count: Number(r.count || 0),
  }));

  const hires = await db.queryAll(
    `SELECT a.id as application_id, a.hired_at, a.updated_at, a.candidate_confirmed_hire,
            j.id as job_id, j.title as job_title, j.zone as job_zone,
            c.id as company_id, c.name as company_name,
            u.full_name as candidate_name, u.email as candidate_email, u.phone as candidate_phone
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN companies c ON c.id = j.company_id
     JOIN users u ON u.id = a.candidate_id
     WHERE a.status = 'contratado' OR a.candidate_confirmed_hire = 1
     ORDER BY COALESCE(a.hired_at, a.updated_at) DESC`
  );

  const companies = (
    await db.queryAll(
      `SELECT c.*, u.email as owner_email, u.is_blocked as owner_blocked,
              (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id) as jobs_count
       FROM companies c
       JOIN users u ON u.id = c.user_id
       ORDER BY c.is_verified ASC, c.created_at DESC`
    )
  ).map((c) => ({
    ...c,
    jobs_count: Number(c.jobs_count || 0),
    is_verified: Boolean(c.is_verified),
    owner_blocked: Boolean(c.owner_blocked),
  }));

  const jobs = (
    await db.queryAll(
      `SELECT j.id, j.title, j.category, j.zone, j.status, j.closure_reason, j.closure_notes, j.closed_at,
              j.is_urgent, j.is_featured, j.created_at,
              c.name as company_name, c.is_verified as company_verified,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicants_count,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'contratado') as hired_count
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       ORDER BY j.created_at DESC`
    )
  ).map((j) => ({
    ...j,
    applicants_count: Number(j.applicants_count || 0),
    hired_count: Number(j.hired_count || 0),
    is_urgent: Boolean(j.is_urgent),
    is_featured: Boolean(j.is_featured),
    company_verified: Boolean(j.company_verified),
  }));

  const reports = await db.queryAll(
    `SELECT r.*, j.title as job_title, c.name as company_name, u.email as reporter_email
     FROM job_reports r
     JOIN jobs j ON j.id = r.job_id
     JOIN companies c ON c.id = j.company_id
     LEFT JOIN users u ON u.id = r.reporter_id
     ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC`
  );

  const billing_settings = await getBillingSettings();
  const payment_orders = await db.queryAll(
    `SELECT po.*, c.name as company_name, c.whatsapp as company_whatsapp, u.email as company_email,
            u.phone as company_phone, j.title as job_title
     FROM payment_orders po
     JOIN companies c ON c.id = po.company_id
     JOIN users u ON u.id = c.user_id
     LEFT JOIN jobs j ON j.id = po.job_id
     ORDER BY CASE po.status WHEN 'pending' THEN 0 ELSE 1 END, po.created_at DESC, po.id DESC`
  );

  const company_consumption = (
    await db.queryAll(
      `SELECT c.id, c.user_id, c.name, c.whatsapp, c.zone, c.is_verified, c.job_credits, c.plan_name,
              c.free_trial_until,
              u.email as owner_email, u.phone as owner_phone, u.is_blocked as owner_blocked,
              (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id) as total_jobs,
              (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id AND j.status = 'active') as active_jobs,
              (SELECT COUNT(*) FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = c.id AND a.status = 'contratado') as hired_count,
              (SELECT COALESCE(SUM(po.amount_usd), 0) FROM payment_orders po WHERE po.company_id = c.id AND po.status = 'paid') as total_paid_usd,
              (SELECT COUNT(*) FROM payment_orders po WHERE po.company_id = c.id AND po.status = 'pending') as pending_orders_count
       FROM companies c
       JOIN users u ON u.id = c.user_id
       ORDER BY total_jobs DESC, c.id ASC`
    )
  ).map((cc) => ({
    ...cc,
    is_verified: Boolean(cc.is_verified),
    owner_blocked: Boolean(cc.owner_blocked),
    job_credits: Number(cc.job_credits || 0),
    total_jobs: Number(cc.total_jobs || 0),
    active_jobs: Number(cc.active_jobs || 0),
    hired_count: Number(cc.hired_count || 0),
    total_paid_usd: Number(cc.total_paid_usd || 0),
    pending_orders_count: Number(cc.pending_orders_count || 0),
  }));

  const billing_stats = {
    total_revenue_usd: payment_orders
      .filter((o) => o.status === 'paid')
      .reduce((acc, o) => acc + Number(o.amount_usd || 0), 0),
    pending_payments_count: payment_orders.filter((o) => o.status === 'pending').length,
    pending_payments_usd: payment_orders
      .filter((o) => o.status === 'pending')
      .reduce((acc, o) => acc + Number(o.amount_usd || 0), 0),
  };

  const password_resets = await db.queryAll(
    `SELECT pr.id, pr.user_id, pr.code, pr.expires_at, pr.used, pr.created_at,
            u.email, u.full_name, u.phone, u.role
     FROM password_resets pr
     JOIN users u ON u.id = pr.user_id
     WHERE pr.used = 0 AND pr.expires_at >= ?
     ORDER BY pr.id DESC`,
    [nowIso()]
  );

  const users_list = (
    await db.queryAll(
      `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.is_blocked, u.created_at,
              c.name as company_name
       FROM users u
       LEFT JOIN companies c ON c.user_id = u.id
       WHERE u.role != 'admin'
       ORDER BY u.id DESC
       LIMIT 200`
    )
  ).map((u) => ({ ...u, is_blocked: Boolean(u.is_blocked) }));

  res.json({
    stats,
    closures_breakdown,
    hires,
    companies,
    jobs,
    reports,
    billing_settings,
    billing_stats,
    payment_orders,
    company_consumption,
    password_resets,
    users_list,
  });
});

router.post('/users/:id/reset-code', async (req, res) => {
  const userId = Number(req.params.id);
  const user = await db.queryOne('SELECT id, email, full_name, phone FROM users WHERE id = ?', [
    userId,
  ]);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  await db.execute('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0', [userId]);
  await db.execute(
    'INSERT INTO password_resets (user_id, code, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)',
    [userId, code, expiresAt, nowIso()]
  );

  res.json({ ok: true, code, expires_at: expiresAt, user });
});

router.put('/billing/settings', async (req, res) => {
  const updated = await saveBillingSettings(req.body || {});
  invalidateMetaCache();
  res.json({ billing_settings: updated });
});

router.post('/brand-logo', (req, res) => {
  brandLogoUpload.single('logo')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'El logo no debe superar 2 MB.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Selecciona una imagen PNG, JPG o WebP.' });
    }
    const imgType = detectBrandImageType(req.file.buffer);
    if (!imgType) {
      return res
        .status(400)
        .json({ error: 'Formato inválido. Sube una imagen PNG, JPG o WebP (no SVG).' });
    }

    try {
      const settings = await getBillingSettings();
      const storedName = `site_logo_${Date.now()}${imgType.ext}`;
      const mode = req.body?.mode === 'full' ? 'full' : settings.site_logo_mode || 'icon';
      const storageDriver = await saveBrandLogoFile({
        filename: storedName,
        mimeType: imgType.mime,
        buffer: req.file.buffer,
        previousFilename: settings.site_logo_filename || '',
      });
      await setPlatformSetting('site_logo_filename', storedName);
      await setPlatformSetting('site_logo_mode', mode);
      invalidateMetaCache();
      return res.json({
        site_logo_filename: storedName,
        site_logo_mode: mode,
        storage: storageDriver,
      });
    } catch (uploadErr) {
      console.error('Error al guardar logo de Empleos Hoy:', uploadErr);
      return res.status(500).json({ error: 'No se pudo guardar el logo de la marca.' });
    }
  });
});

router.patch('/brand-logo/mode', async (req, res) => {
  const mode = req.body?.mode === 'full' ? 'full' : 'icon';
  await setPlatformSetting('site_logo_mode', mode);
  invalidateMetaCache();
  res.json({ ok: true, site_logo_mode: mode });
});

router.delete('/brand-logo', async (_req, res) => {
  const settings = await getBillingSettings();
  await deleteBrandLogoFile(settings.site_logo_filename || '');
  await setPlatformSetting('site_logo_filename', '');
  invalidateMetaCache();
  res.json({ ok: true, site_logo_filename: '' });
});

router.patch('/billing/orders/:orderId', async (req, res) => {
  const orderId = Number(req.params.orderId);
  const { status } = req.body || {};
  if (!['paid', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }

  const order = await db.queryOne('SELECT * FROM payment_orders WHERE id = ?', [orderId]);
  if (!order) return res.status(404).json({ error: 'Orden no encontrada.' });

  const now = nowIso();
  await db.transaction(async (tx) => {
    await tx.execute('UPDATE payment_orders SET status = ?, approved_at = ? WHERE id = ?', [
      status,
      status === 'paid' ? now : order.approved_at,
      orderId,
    ]);

    if (status === 'paid' && order.status !== 'paid') {
      if (order.job_id) {
        const setFeatured = order.plan_type === 'featured_job' ? ', is_featured = 1' : '';
        await tx.execute(
          `UPDATE jobs SET status = 'active', payment_status = 'paid'${setFeatured}, updated_at = ? WHERE id = ?`,
          [now, order.job_id]
        );
      }
      if (order.plan_type === 'pack_5') {
        await tx.execute(
          "UPDATE companies SET job_credits = job_credits + 5, plan_name = 'Pack 5 Anuncios' WHERE id = ?",
          [order.company_id]
        );
      }
    }
  });

  res.json({ ok: true, status });
});

router.post('/companies/:id/credits', async (req, res) => {
  const companyId = Number(req.params.id);
  const { delta = 1 } = req.body || {};
  const company = await db.queryOne('SELECT id, job_credits FROM companies WHERE id = ?', [
    companyId,
  ]);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const nextCredits = Math.max(0, Number(company.job_credits || 0) + Number(delta));
  await db.execute('UPDATE companies SET job_credits = ? WHERE id = ?', [nextCredits, companyId]);
  res.json({ ok: true, job_credits: nextCredits });
});

router.post('/companies/:id/free-trial', async (req, res) => {
  const companyId = Number(req.params.id);
  const { days = 0 } = req.body || {};
  const company = await db.queryOne('SELECT id, free_trial_until FROM companies WHERE id = ?', [
    companyId,
  ]);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const numDays = Number(days);
  let nextUntil = '';
  let nextPlan = 'Estándar';
  if (numDays > 0) {
    const baseMs =
      company.free_trial_until && company.free_trial_until > nowIso()
        ? new Date(company.free_trial_until).getTime()
        : Date.now();
    nextUntil = new Date(baseMs + numDays * 86400000).toISOString();
    nextPlan = `Pase Libre (${numDays} días)`;
  }

  await db.execute('UPDATE companies SET free_trial_until = ?, plan_name = ? WHERE id = ?', [
    nextUntil,
    nextPlan,
    companyId,
  ]);
  res.json({ ok: true, free_trial_until: nextUntil, plan_name: nextPlan });
});

router.patch('/users/:id/block', async (req, res) => {
  const userId = Number(req.params.id);
  const user = await db.queryOne('SELECT id, role, is_blocked FROM users WHERE id = ?', [userId]);
  if (!user || user.role === 'admin') {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  const next = user.is_blocked ? 0 : 1;
  await db.execute('UPDATE users SET is_blocked = ? WHERE id = ?', [next, userId]);
  res.json({ ok: true, is_blocked: Boolean(next) });
});

router.delete('/jobs/:id', async (req, res) => {
  const jobId = Number(req.params.id);
  const result = await db.execute('DELETE FROM jobs WHERE id = ?', [jobId]);
  if (result.changes === 0) return res.status(404).json({ error: 'Vacante no encontrada.' });
  res.json({ ok: true });
});

router.patch('/companies/:id/verify', async (req, res) => {
  const companyId = Number(req.params.id);
  const company = await db.queryOne('SELECT id, is_verified FROM companies WHERE id = ?', [
    companyId,
  ]);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const next = company.is_verified ? 0 : 1;
  await db.execute('UPDATE companies SET is_verified = ? WHERE id = ?', [next, companyId]);
  res.json({ is_verified: Boolean(next) });
});

router.patch('/jobs/:id/status', async (req, res) => {
  const jobId = Number(req.params.id);
  const { status, is_featured } = req.body || {};

  const job = await db.queryOne('SELECT id, status, is_featured FROM jobs WHERE id = ?', [jobId]);
  if (!job) return res.status(404).json({ error: 'Vacante no encontrada.' });

  const nextStatus = ['active', 'paused', 'closed', 'rejected'].includes(status)
    ? status
    : job.status;
  const nextFeatured = is_featured !== undefined ? (is_featured ? 1 : 0) : job.is_featured;

  await db.execute('UPDATE jobs SET status = ?, is_featured = ? WHERE id = ?', [
    nextStatus,
    nextFeatured,
    jobId,
  ]);
  res.json({ ok: true, status: nextStatus, is_featured: Boolean(nextFeatured) });
});

router.get('/system-status', async (_req, res) => {
  try {
    const [
      dbSizeBytes,
      usersRow,
      companiesRow,
      jobsRow,
      appsRow,
      messagesRow,
      reviewsRow,
      cvUploadedRow,
      logosUploadedRow,
      cvDbFallbackRow,
      logoDbFallbackRow,
    ] = await Promise.all([
      getDatabaseSizeBytes(),
      db.queryOne('SELECT COUNT(*) as c FROM users'),
      db.queryOne('SELECT COUNT(*) as c FROM companies'),
      db.queryOne('SELECT COUNT(*) as c FROM jobs'),
      db.queryOne('SELECT COUNT(*) as c FROM applications'),
      db.queryOne('SELECT COUNT(*) as c FROM application_messages'),
      db.queryOne('SELECT COUNT(*) as c FROM company_reviews'),
      db.queryOne("SELECT COUNT(*) as c FROM candidate_profiles WHERE cv_filename != ''"),
      db.queryOne("SELECT COUNT(*) as c FROM companies WHERE logo_filename != ''"),
      db.queryOne('SELECT COUNT(*) as c FROM cv_files'),
      db.queryOne('SELECT COUNT(*) as c FROM company_logo_files'),
    ]);

    const quotaMb = Math.max(1, Number(process.env.DB_QUOTA_MB || 512));
    const dbSizeMb = Number((dbSizeBytes / (1024 * 1024)).toFixed(2));
    const dbPercent = Math.min(100, Number(((dbSizeMb / quotaMb) * 100).toFixed(2)));
    const mem = process.memoryUsage();

    res.json({
      checked_at: nowIso(),
      database: {
        engine: db.isPostgres ? 'postgresql' : 'sqlite',
        size_bytes: dbSizeBytes,
        size_mb: dbSizeMb,
        quota_mb: quotaMb,
        percent_used: dbPercent,
        status: dbPercent >= 85 ? 'critical' : dbPercent >= 65 ? 'warning' : 'ok',
      },
      storage: {
        driver: isR2Configured() ? 'cloudflare-r2' : 'database',
        cv_count: Number(cvUploadedRow?.c || 0),
        logo_count: Number(logosUploadedRow?.c || 0),
        cv_db_fallback_rows: Number(cvDbFallbackRow?.c || 0),
        logo_db_fallback_rows: Number(logoDbFallbackRow?.c || 0),
        r2_free_gb: 10,
      },
      email: {
        driver: getEmailDriver(),
        notifications_today: getNotificationQuotaStatus(),
      },
      counts: {
        users: Number(usersRow?.c || 0),
        companies: Number(companiesRow?.c || 0),
        jobs: Number(jobsRow?.c || 0),
        applications: Number(appsRow?.c || 0),
        messages: Number(messagesRow?.c || 0),
        reviews: Number(reviewsRow?.c || 0),
      },
      server: {
        uptime_seconds: Math.round(process.uptime()),
        rss_mb: Math.round(mem.rss / (1024 * 1024)),
      },
    });
  } catch (err) {
    console.error('Error consultando system-status:', err.message);
    res.status(500).json({ error: 'No se pudo consultar el estado del sistema.' });
  }
});

router.patch('/reports/:id', async (req, res) => {
  const reportId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['resolved', 'dismissed', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }
  await db.execute('UPDATE job_reports SET status = ? WHERE id = ?', [status, reportId]);
  res.json({ ok: true });
});

module.exports = router;
