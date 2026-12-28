const express = require('express');
const path = require('path');
const { db } = require('../db');
const { authenticateOptional, requireAuth, requireRole } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { readCompanyLogoFile } = require('../utils/storage');
const { formatJobRow } = require('./jobs');

const router = express.Router();

const reviewLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Demasiadas evaluaciones enviadas en poco tiempo. Intenta más tarde.',
});

router.get('/logos/:filename', async (req, res) => {
  const safeName = path.basename(req.params.filename);
  if (!/^logo_company_\d+_\d+\.(png|jpg|webp)$/.test(safeName)) {
    return res.status(400).json({ error: 'Nombre de logo inválido.' });
  }
  const file = await readCompanyLogoFile(safeName);
  if (!file) {
    return res.status(404).json({ error: 'Logo no encontrado.' });
  }
  res.setHeader('Content-Type', file.mimeType || 'image/png');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  return res.send(file.buffer);
});

router.get('/', async (_req, res) => {
  const rows = await db.queryAll(
    `SELECT c.id, c.name, c.rif, c.sector, c.size, c.zone, c.address, c.website,
            c.whatsapp, c.description, c.logo_color, c.logo_filename, c.is_verified, c.created_at,
            (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id AND j.status = 'active') as active_jobs_count,
            (SELECT AVG(r.rating) FROM company_reviews r WHERE r.company_id = c.id) as avg_rating,
            (SELECT COUNT(*) FROM company_reviews r WHERE r.company_id = c.id) as reviews_count
     FROM companies c
     ORDER BY c.is_verified DESC, active_jobs_count DESC, c.name ASC`
  );

  const companies = rows.map((c) => ({
    ...c,
    active_jobs_count: Number(c.active_jobs_count || 0),
    reviews_count: Number(c.reviews_count || 0),
    is_verified: Boolean(c.is_verified),
    avg_rating: c.avg_rating ? Number(Number(c.avg_rating).toFixed(1)) : 0,
  }));

  res.json({ companies });
});

router.get('/:id', authenticateOptional, async (req, res) => {
  const companyId = Number(req.params.id);
  const company = await db.queryOne(
    `SELECT c.id, c.name, c.rif, c.sector, c.size, c.zone, c.address, c.website,
            c.whatsapp, c.description, c.logo_color, c.logo_filename, c.is_verified, c.created_at,
            (SELECT AVG(r.rating) FROM company_reviews r WHERE r.company_id = c.id) as avg_rating,
            (SELECT COUNT(*) FROM company_reviews r WHERE r.company_id = c.id) as reviews_count
     FROM companies c
     WHERE c.id = ?`,
    [companyId]
  );

  if (!company) {
    return res.status(404).json({ error: 'Empresa no encontrada.' });
  }

  const jobRows = await db.queryAll(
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
     WHERE j.company_id = ? AND j.status = 'active'
     ORDER BY j.created_at DESC`,
    [companyId]
  );

  const reviews = await db.queryAll(
    `SELECT r.*, u.full_name as author_name
     FROM company_reviews r
     JOIN users u ON u.id = r.author_id
     WHERE r.company_id = ?
     ORDER BY r.created_at DESC`,
    [companyId]
  );

  const userId = req.user ? req.user.id : null;
  const jobs = await Promise.all(jobRows.map((r) => formatJobRow(r, userId)));

  res.json({
    company: {
      ...company,
      is_verified: Boolean(company.is_verified),
      reviews_count: Number(company.reviews_count || 0),
      avg_rating: company.avg_rating ? Number(Number(company.avg_rating).toFixed(1)) : 0,
    },
    jobs,
    reviews,
  });
});

router.post('/:id/reviews', reviewLimiter, requireAuth, requireRole('candidate'), async (req, res) => {
  const companyId = Number(req.params.id);
  const { rating, title, pros = '', cons = '', position = '' } = req.body || {};

  const company = await db.queryOne('SELECT id FROM companies WHERE id = ?', [companyId]);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5 || !title) {
    return res.status(400).json({ error: 'Indica una calificación de 1 a 5 estrellas y un título.' });
  }

  const result = await db.execute(
    `INSERT INTO company_reviews (company_id, author_id, rating, title, pros, cons, position)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [companyId, req.user.id, numRating, String(title).trim(), String(pros), String(cons), String(position)]
  );

  res.status(201).json({ id: result.lastInsertRowid });
});

module.exports = router;
