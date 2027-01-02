const express = require('express');
const path = require('path');
const { db, safeJsonParse } = require('../db');
const { authenticateOptional, requireAuth, requireRole } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { computeMatchScore } = require('../utils/matching');
const { getBillingSettings } = require('../utils/billing');
const { readBrandLogoFile } = require('../utils/storage');

const router = express.Router();

const reportLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Has enviado demasiados reportes recientes. Espera unos minutos.',
});

const CATEGORIES = [
  'Comercio y Ventas',
  'Agroindustria y Campo',
  'Administración y Contabilidad',
  'Atención al Cliente y Call Center',
  'Logística, Transporte y Almacén',
  'Salud y Farmacia',
  'Tecnología e Informática',
  'Educación y Docencia',
  'Gastronomía, Turismo y Hotelería',
  'Construcción, Mantenimiento y Oficios',
];

const ZONES = [
  'Centro de Guanare',
  'Mesa de Cavacas',
  'Los Cortijos',
  'La Colonia',
  'Barrio Cementerio / El Progreso',
  'Zona Industrial de Guanare',
  'Biscucuy / Sucre',
  'Acarigua / Araure',
  'Remoto (Venezuela)',
];

async function getCandidateJobLookups(userId) {
  if (!userId) return { appliedMap: null, savedSet: null };
  const [apps, saved] = await Promise.all([
    db.queryAll('SELECT job_id, status FROM applications WHERE candidate_id = ?', [userId]),
    db.queryAll('SELECT job_id FROM saved_jobs WHERE candidate_id = ?', [userId]),
  ]);
  const appliedMap = new Map(apps.map((a) => [Number(a.job_id), a.status]));
  const savedSet = new Set(saved.map((s) => Number(s.job_id)));
  return { appliedMap, savedSet };
}

async function formatJobRow(row, userId = null, candidateProfile = null, lookups = null) {
  const requirements = safeJsonParse(row.requirements, []);
  const benefits = safeJsonParse(row.benefits, []);
  const screening_questions = safeJsonParse(row.screening_questions, []);

  let has_applied = false;
  let application_status = null;
  let is_saved = false;

  if (lookups && lookups.appliedMap) {
    const st = lookups.appliedMap.get(Number(row.id));
    if (st) {
      has_applied = true;
      application_status = st;
    }
    is_saved = lookups.savedSet.has(Number(row.id));
  } else if (userId) {
    const app = await db.queryOne(
      'SELECT status FROM applications WHERE job_id = ? AND candidate_id = ?',
      [row.id, userId]
    );
    if (app) {
      has_applied = true;
      application_status = app.status;
    }
    const saved = await db.queryOne(
      'SELECT id FROM saved_jobs WHERE job_id = ? AND candidate_id = ?',
      [row.id, userId]
    );
    is_saved = Boolean(saved);
  }

  const match = candidateProfile
    ? computeMatchScore(candidateProfile, { ...row, requirements })
    : null;

  return {
    id: row.id,
    company_id: row.company_id,
    title: row.title,
    category: row.category,
    zone: row.zone,
    modality: row.modality,
    contract_type: row.contract_type,
    experience_level: row.experience_level,
    salary_min: row.salary_min,
    salary_max: row.salary_max,
    salary_currency: row.salary_currency,
    salary_period: row.salary_period,
    show_salary: Boolean(row.show_salary),
    vacancies_count: row.vacancies_count,
    is_urgent: Boolean(row.is_urgent),
    is_featured: Boolean(row.is_featured),
    description: row.description,
    requirements,
    benefits,
    screening_questions,
    status: row.status,
    views_count: row.views_count,
    applicants_count: Number(row.applicants_count || 0),
    created_at: row.created_at,
    company: {
      id: row.company_id,
      name: row.company_name,
      sector: row.company_sector,
      zone: row.company_zone,
      logo_color: row.company_logo_color,
      logo_filename: row.company_logo_filename || '',
      is_verified: Boolean(row.company_verified),
      whatsapp: row.company_whatsapp,
      avg_rating: row.company_avg_rating ? Number(Number(row.company_avg_rating).toFixed(1)) : 4.5,
      reviews_count: Number(row.company_reviews_count || 0),
    },
    has_applied,
    application_status,
    is_saved,
    match,
  };
}

router.get('/salaries', async (req, res) => {
  const { category = '', zone = '' } = req.query;
  const where = ["status = 'active'", 'show_salary = 1', 'salary_max > 0', "salary_currency = 'USD'"];
  const params = [];

  if (category) {
    where.push('category = ?');
    params.push(String(category));
  }
  if (zone) {
    where.push('zone LIKE ?');
    params.push(`%${String(zone)}%`);
  }

  const whereSql = where.join(' AND ');

  const overallRaw = await db.queryOne(
    `SELECT COUNT(*) as sample_size,
            AVG((salary_min + salary_max) / 2.0) as avg_salary,
            MIN(salary_min) as min_salary,
            MAX(salary_max) as max_salary
     FROM jobs
     WHERE ${whereSql}`,
    params
  );

  const byCategoryRaw = await db.queryAll(
    `SELECT category,
            COUNT(*) as count,
            AVG((salary_min + salary_max) / 2.0) as avg_salary,
            MIN(salary_min) as min_salary,
            MAX(salary_max) as max_salary
     FROM jobs
     WHERE status = 'active' AND show_salary = 1 AND salary_max > 0 AND salary_currency = 'USD'
     GROUP BY category
     ORDER BY avg_salary DESC`
  );

  const byZoneRaw = await db.queryAll(
    `SELECT zone,
            COUNT(*) as count,
            AVG((salary_min + salary_max) / 2.0) as avg_salary,
            MIN(salary_min) as min_salary,
            MAX(salary_max) as max_salary
     FROM jobs
     WHERE status = 'active' AND show_salary = 1 AND salary_max > 0 AND salary_currency = 'USD'
     GROUP BY zone
     ORDER BY avg_salary DESC`
  );

  const byExpRaw = await db.queryAll(
    `SELECT experience_level,
            COUNT(*) as count,
            AVG((salary_min + salary_max) / 2.0) as avg_salary
     FROM jobs
     WHERE status = 'active' AND show_salary = 1 AND salary_max > 0 AND salary_currency = 'USD'
     GROUP BY experience_level
     ORDER BY avg_salary ASC`
  );

  const topRoles = await db.queryAll(
    `SELECT j.id, j.title, j.category, j.zone, j.salary_min, j.salary_max, j.salary_currency,
            c.name as company_name
     FROM jobs j
     JOIN companies c ON c.id = j.company_id
     WHERE ${whereSql}
     ORDER BY j.salary_max DESC
     LIMIT 8`,
    params
  );

  res.json({
    overall: {
      sample_size: Number(overallRaw?.sample_size || 0),
      avg_salary: Math.round(Number(overallRaw?.avg_salary || 0)),
      min_salary: Number(overallRaw?.min_salary || 0),
      max_salary: Number(overallRaw?.max_salary || 0),
    },
    by_category: byCategoryRaw.map((r) => ({
      ...r,
      count: Number(r.count),
      avg_salary: Math.round(Number(r.avg_salary || 0)),
    })),
    by_zone: byZoneRaw.map((r) => ({
      ...r,
      count: Number(r.count),
      avg_salary: Math.round(Number(r.avg_salary || 0)),
    })),
    by_experience: byExpRaw.map((r) => ({
      ...r,
      count: Number(r.count),
      avg_salary: Math.round(Number(r.avg_salary || 0)),
    })),
    top_roles: topRoles,
  });
});

let metaCache = { data: null, expiresAt: 0 };

function invalidateMetaCache() {
  metaCache = { data: null, expiresAt: 0 };
}

router.get('/brand/logo/:filename', async (req, res) => {
  const safeName = path.basename(req.params.filename);
  if (!/^site_logo_\d+\.(png|jpg|webp)$/.test(safeName)) {
    return res.status(400).json({ error: 'Nombre de logo inválido.' });
  }
  const file = await readBrandLogoFile(safeName);
  if (!file) {
    return res.status(404).json({ error: 'Logo no encontrado.' });
  }
  res.setHeader('Content-Type', file.mimeType || 'image/png');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  return res.send(file.buffer);
});

router.get('/meta', async (_req, res) => {
  if (metaCache.data && Date.now() < metaCache.expiresAt) {
    return res.json(metaCache.data);
  }

  const [
    totalJobsRow,
    totalCompaniesRow,
    totalCandidatesRow,
    byCategory,
    byZone,
    settings,
  ] = await Promise.all([
    db.queryOne("SELECT COUNT(*) as c FROM jobs WHERE status = 'active'"),
    db.queryOne('SELECT COUNT(*) as c FROM companies'),
    db.queryOne("SELECT COUNT(*) as c FROM users WHERE role = 'candidate'"),
    db.queryAll(
      `SELECT category, COUNT(*) as count
       FROM jobs WHERE status = 'active'
       GROUP BY category ORDER BY count DESC`
    ),
    db.queryAll(
      `SELECT zone, COUNT(*) as count
       FROM jobs WHERE status = 'active'
       GROUP BY zone ORDER BY count DESC`
    ),
    getBillingSettings(),
  ]);

  const payload = {
    categories: CATEGORIES,
    zones: ZONES,
    announcement_banner: settings.announcement_banner || '',
    free_jobs_on_signup: Number(settings.free_jobs_on_signup || 0),
    site_logo_filename: settings.site_logo_filename || '',
    site_logo_mode: settings.site_logo_mode === 'full' ? 'full' : 'icon',
    stats: {
      active_jobs: Number(totalJobsRow.c),
      companies: Number(totalCompaniesRow.c),
      candidates: Number(totalCandidatesRow.c),
    },
    by_category: byCategory,
    by_zone: byZone,
  };
  metaCache = { data: payload, expiresAt: Date.now() + 20000 };
  res.json(payload);
});

router.get('/', authenticateOptional, async (req, res) => {
  const {
    q = '',
    zone = '',
    category = '',
    modality = '',
    contract_type = '',
    experience_level = '',
    days = '',
    salary_min = '',
    company_id = '',
    urgent = '',
    verified = '',
    with_salary = '',
    sort = 'recent',
    page = '1',
    limit = '20',
  } = req.query;

  const where = ["j.status = 'active'", 'COALESCE(u.is_blocked, 0) = 0'];
  const params = [];

  if (q && String(q).trim()) {
    const term = `%${String(q).trim()}%`;
    where.push('(j.title LIKE ? OR j.description LIKE ? OR c.name LIKE ? OR j.category LIKE ?)');
    params.push(term, term, term, term);
  }
  if (zone && String(zone).trim()) {
    where.push('j.zone LIKE ?');
    params.push(`%${String(zone).trim()}%`);
  }
  if (category && String(category).trim()) {
    where.push('j.category = ?');
    params.push(String(category).trim());
  }
  if (modality && String(modality).trim()) {
    where.push('j.modality = ?');
    params.push(String(modality).trim());
  }
  if (contract_type && String(contract_type).trim()) {
    where.push('j.contract_type = ?');
    params.push(String(contract_type).trim());
  }
  if (experience_level && String(experience_level).trim()) {
    where.push('j.experience_level = ?');
    params.push(String(experience_level).trim());
  }
  if (company_id) {
    where.push('j.company_id = ?');
    params.push(Number(company_id));
  }
  if (urgent === '1' || urgent === 'true') {
    where.push('j.is_urgent = 1');
  }
  if (verified === '1' || verified === 'true') {
    where.push('c.is_verified = 1');
  }
  if (with_salary === '1' || with_salary === 'true') {
    where.push('j.show_salary = 1 AND j.salary_max > 0');
  }
  if (salary_min && Number(salary_min) > 0) {
    where.push('(j.salary_max >= ? OR j.salary_min >= ?)');
    params.push(Number(salary_min), Number(salary_min));
  }
  if (days && Number(days) > 0) {
    const cutoff = new Date(Date.now() - Number(days) * 86400000).toISOString();
    where.push('j.created_at >= ?');
    params.push(cutoff);
  }

  const orderBy =
    sort === 'salary'
      ? 'j.salary_max DESC, j.created_at DESC'
      : 'j.is_featured DESC, j.is_urgent DESC, j.created_at DESC, j.id DESC';

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
  const offset = (pageNum - 1) * limitNum;

  const whereSql = where.join(' AND ');

  const fetchLimit = sort === 'match' ? 50 : limitNum;
  const fetchOffset = sort === 'match' ? 0 : offset;

  const [totalRow, rows] = await Promise.all([
    db.queryOne(
      `SELECT COUNT(*) as total
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       JOIN users u ON u.id = c.user_id
       WHERE ${whereSql}`,
      params
    ),
    db.queryAll(
      `SELECT j.*,
              c.name as company_name,
              c.sector as company_sector,
              c.zone as company_zone,
              c.logo_color as company_logo_color,
              c.logo_filename as company_logo_filename,
              c.is_verified as company_verified,
              c.whatsapp as company_whatsapp,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicants_count,
              (SELECT AVG(r.rating) FROM company_reviews r WHERE r.company_id = c.id) as company_avg_rating,
              (SELECT COUNT(*) FROM company_reviews r WHERE r.company_id = c.id) as company_reviews_count
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       JOIN users u ON u.id = c.user_id
       WHERE ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, fetchLimit, fetchOffset]
    ),
  ]);

  const userId = req.user ? req.user.id : null;
  const [candidateProfile, lookups] = await Promise.all([
    req.user && req.user.role === 'candidate'
      ? db.queryOne('SELECT * FROM candidate_profiles WHERE user_id = ?', [req.user.id])
      : null,
    getCandidateJobLookups(userId),
  ]);

  let jobs = await Promise.all(
    rows.map((r) => formatJobRow(r, userId, candidateProfile, lookups))
  );
  if (sort === 'match' && candidateProfile) {
    jobs.sort((a, b) => (b.match?.score || 0) - (a.match?.score || 0));
    jobs = jobs.slice(offset, offset + limitNum);
  }
  const total = Number(totalRow.total || 0);

  res.json({
    jobs,
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum) || 1,
  });
});

router.get('/:id', authenticateOptional, async (req, res) => {
  const jobId = Number(req.params.id);
  if (!jobId) {
    return res.status(400).json({ error: 'ID de vacante inválido.' });
  }

  await db.execute('UPDATE jobs SET views_count = views_count + 1 WHERE id = ?', [jobId]);

  const row = await db.queryOne(
    `SELECT j.*,
            c.name as company_name,
            c.sector as company_sector,
            c.zone as company_zone,
            c.logo_color as company_logo_color,
            c.logo_filename as company_logo_filename,
            c.is_verified as company_verified,
            c.whatsapp as company_whatsapp,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicants_count,
            (SELECT AVG(r.rating) FROM company_reviews r WHERE r.company_id = c.id) as company_avg_rating,
            (SELECT COUNT(*) FROM company_reviews r WHERE r.company_id = c.id) as company_reviews_count
     FROM jobs j
     JOIN companies c ON c.id = j.company_id
     WHERE j.id = ?`,
    [jobId]
  );

  if (!row) {
    return res.status(404).json({ error: 'Vacante no encontrada.' });
  }

  const userId = req.user ? req.user.id : null;
  const candidateProfile =
    req.user && req.user.role === 'candidate'
      ? await db.queryOne('SELECT * FROM candidate_profiles WHERE user_id = ?', [req.user.id])
      : null;
  const job = await formatJobRow(row, userId, candidateProfile);

  const similarRows = await db.queryAll(
    `SELECT j.*,
            c.name as company_name,
            c.sector as company_sector,
            c.zone as company_zone,
            c.logo_color as company_logo_color,
            c.logo_filename as company_logo_filename,
            c.is_verified as company_verified,
            c.whatsapp as company_whatsapp,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicants_count
     FROM jobs j
     JOIN companies c ON c.id = j.company_id
     WHERE j.status = 'active' AND j.id != ? AND (j.category = ? OR j.zone = ?)
     ORDER BY j.created_at DESC
     LIMIT 4`,
    [jobId, row.category, row.zone]
  );

  const similar_jobs = await Promise.all(
    similarRows.map((r) => formatJobRow(r, userId, candidateProfile))
  );

  res.json({ job, similar_jobs });
});

router.post('/:id/apply', requireAuth, requireRole('candidate'), async (req, res) => {
  const jobId = Number(req.params.id);
  const { cover_note = '', answers = [] } = req.body || {};

  const job = await db.queryOne("SELECT * FROM jobs WHERE id = ? AND status = 'active'", [jobId]);
  if (!job) {
    return res.status(404).json({ error: 'La vacante no existe o ya no está activa.' });
  }

  const existing = await db.queryOne(
    'SELECT id FROM applications WHERE job_id = ? AND candidate_id = ?',
    [jobId, req.user.id]
  );
  if (existing) {
    return res.status(409).json({ error: 'Ya te postulaste a esta vacante.' });
  }

  const questions = safeJsonParse(job.screening_questions, []);
  const formattedAnswers = Array.isArray(answers) ? answers : [];
  for (const q of questions) {
    if (q.required) {
      const found = formattedAnswers.find((a) => a.question === q.question && String(a.answer || '').trim());
      if (!found) {
        return res.status(400).json({ error: `Responde la pregunta obligatoria: "${q.question}"` });
      }
    }
  }

  const result = await db.execute(
    `INSERT INTO applications (job_id, candidate_id, status, cover_note, answers)
     VALUES (?, ?, 'postulado', ?, ?)`,
    [jobId, req.user.id, String(cover_note).trim(), JSON.stringify(formattedAnswers)]
  );

  res.status(201).json({
    id: result.lastInsertRowid,
    status: 'postulado',
    message: '¡Postulación enviada con éxito!',
  });
});

router.post('/:id/save', requireAuth, requireRole('candidate'), async (req, res) => {
  const jobId = Number(req.params.id);
  const job = await db.queryOne('SELECT id FROM jobs WHERE id = ?', [jobId]);
  if (!job) {
    return res.status(404).json({ error: 'Vacante no encontrada.' });
  }

  const existing = await db.queryOne(
    'SELECT id FROM saved_jobs WHERE candidate_id = ? AND job_id = ?',
    [req.user.id, jobId]
  );

  if (existing) {
    await db.execute('DELETE FROM saved_jobs WHERE id = ?', [existing.id]);
    return res.json({ saved: false });
  }

  await db.execute('INSERT INTO saved_jobs (candidate_id, job_id) VALUES (?, ?)', [
    req.user.id,
    jobId,
  ]);
  return res.json({ saved: true });
});

router.post('/:id/report', reportLimiter, authenticateOptional, async (req, res) => {
  const jobId = Number(req.params.id);
  const { reason, details = '' } = req.body || {};
  if (!reason) {
    return res.status(400).json({ error: 'Indica un motivo para el reporte.' });
  }
  const job = await db.queryOne('SELECT id FROM jobs WHERE id = ?', [jobId]);
  if (!job) {
    return res.status(404).json({ error: 'Vacante no encontrada.' });
  }

  await db.execute(
    'INSERT INTO job_reports (job_id, reporter_id, reason, details) VALUES (?, ?, ?, ?)',
    [jobId, req.user ? req.user.id : null, String(reason), String(details)]
  );

  res.status(201).json({ message: 'Reporte enviado al equipo de Empleos Hoy.' });
});

module.exports = {
  router,
  CATEGORIES,
  ZONES,
  formatJobRow,
  invalidateMetaCache,
};
