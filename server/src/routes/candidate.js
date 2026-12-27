const express = require('express');
const path = require('path');
const multer = require('multer');
const { db, safeJsonParse, nowIso } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { formatJobRow } = require('./jobs');
const { saveCvFile, deleteCvFile } = require('../utils/storage');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos PDF para la hoja de vida.'));
    }
  },
});

router.use(requireAuth, requireRole('candidate'));

async function getCandidateFullProfile(userId) {
  const user = await db.queryOne(
    'SELECT id, email, full_name, phone, created_at FROM users WHERE id = ?',
    [userId]
  );
  let profile = await db.queryOne('SELECT * FROM candidate_profiles WHERE user_id = ?', [userId]);
  if (!profile) {
    await db.execute('INSERT INTO candidate_profiles (user_id) VALUES (?)', [userId]);
    profile = await db.queryOne('SELECT * FROM candidate_profiles WHERE user_id = ?', [userId]);
  }
  return {
    ...user,
    headline: profile.headline,
    summary: profile.summary,
    zone: profile.zone,
    address: profile.address,
    desired_salary: profile.desired_salary,
    salary_currency: profile.salary_currency,
    availability: profile.availability,
    experience_years: profile.experience_years,
    skills: safeJsonParse(profile.skills, []),
    languages: safeJsonParse(profile.languages, []),
    experiences: safeJsonParse(profile.experiences, []),
    education: safeJsonParse(profile.education, []),
    cv_filename: profile.cv_filename,
    cv_original_name: profile.cv_original_name,
    profile_visibility: Boolean(profile.profile_visibility),
    updated_at: profile.updated_at,
  };
}

router.get('/profile', async (req, res) => {
  res.json({ profile: await getCandidateFullProfile(req.user.id) });
});

router.put('/profile', async (req, res) => {
  const {
    full_name,
    phone,
    headline = '',
    summary = '',
    zone = 'Centro de Guanare',
    address = '',
    desired_salary = 0,
    salary_currency = 'USD',
    availability = 'Inmediata',
    experience_years = 0,
    skills = [],
    languages = [],
    experiences = [],
    education = [],
    profile_visibility = true,
  } = req.body || {};

  if (full_name) {
    await db.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      String(full_name).trim(),
      String(phone || '').trim(),
      req.user.id,
    ]);
  }

  await db.execute(
    `UPDATE candidate_profiles
     SET headline = ?, summary = ?, zone = ?, address = ?,
         desired_salary = ?, salary_currency = ?, availability = ?,
         experience_years = ?, skills = ?, languages = ?,
         experiences = ?, education = ?, profile_visibility = ?,
         updated_at = ?
     WHERE user_id = ?`,
    [
      String(headline),
      String(summary),
      String(zone),
      String(address),
      Number(desired_salary) || 0,
      String(salary_currency || 'USD'),
      String(availability),
      Number(experience_years) || 0,
      JSON.stringify(Array.isArray(skills) ? skills : []),
      JSON.stringify(Array.isArray(languages) ? languages : []),
      JSON.stringify(Array.isArray(experiences) ? experiences : []),
      JSON.stringify(Array.isArray(education) ? education : []),
      profile_visibility ? 1 : 0,
      nowIso(),
      req.user.id,
    ]
  );

  res.json({ profile: await getCandidateFullProfile(req.user.id) });
});

router.post('/cv', (req, res) => {
  upload.single('cv')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Selecciona un archivo PDF.' });
    }
    if (
      !req.file.buffer ||
      req.file.buffer.length < 5 ||
      req.file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    ) {
      return res.status(400).json({ error: 'El archivo no es un PDF válido.' });
    }

    try {
      const current = await db.queryOne(
        'SELECT cv_filename FROM candidate_profiles WHERE user_id = ?',
        [req.user.id]
      );
      const ext = path.extname(req.file.originalname) || '.pdf';
      const storedName = `cv_user_${req.user.id}_${Date.now()}${ext}`;
      const now = nowIso();

      const storageDriver = await saveCvFile({
        userId: req.user.id,
        filename: storedName,
        mimeType: req.file.mimetype || 'application/pdf',
        buffer: req.file.buffer,
        previousFilename: current?.cv_filename || '',
      });

      await db.execute(
        'UPDATE candidate_profiles SET cv_filename = ?, cv_original_name = ?, updated_at = ? WHERE user_id = ?',
        [storedName, req.file.originalname, now, req.user.id]
      );

      return res.json({
        cv_filename: storedName,
        cv_original_name: req.file.originalname,
        storage: storageDriver,
      });
    } catch (uploadErr) {
      console.error('Error al guardar CV:', uploadErr);
      return res.status(500).json({ error: 'No se pudo guardar el archivo CV.' });
    }
  });
});

router.delete('/cv', async (req, res) => {
  const current = await db.queryOne(
    'SELECT cv_filename FROM candidate_profiles WHERE user_id = ?',
    [req.user.id]
  );
  await deleteCvFile(req.user.id, current?.cv_filename || '');
  await db.execute(
    "UPDATE candidate_profiles SET cv_filename = '', cv_original_name = '', updated_at = ? WHERE user_id = ?",
    [nowIso(), req.user.id]
  );
  res.json({ ok: true });
});

router.get('/applications', async (req, res) => {
  const rows = await db.queryAll(
    `SELECT a.*,
            j.title as job_title, j.zone as job_zone, j.modality as job_modality,
            j.contract_type as job_contract_type, j.salary_min, j.salary_max,
            j.salary_currency, j.show_salary, j.status as job_status,
            c.id as company_id, c.name as company_name, c.logo_color as company_logo_color,
            c.is_verified as company_verified, c.whatsapp as company_whatsapp,
            (SELECT COUNT(*) FROM application_messages m WHERE m.application_id = a.id AND m.sender_role = 'company' AND m.is_read = 0) as unread_messages
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN companies c ON c.id = j.company_id
     WHERE a.candidate_id = ?
     ORDER BY a.updated_at DESC, a.id DESC`,
    [req.user.id]
  );

  const applications = rows.map((r) => ({
    id: r.id,
    job_id: r.job_id,
    status: r.status,
    cover_note: r.cover_note,
    answers: safeJsonParse(r.answers, []),
    candidate_feedback: r.candidate_feedback,
    unread_messages: Number(r.unread_messages || 0),
    viewed_at: r.viewed_at,
    hired_at: r.hired_at,
    candidate_confirmed_hire: Number(r.candidate_confirmed_hire || 0),
    created_at: r.created_at,
    updated_at: r.updated_at,
    job: {
      id: r.job_id,
      title: r.job_title,
      zone: r.job_zone,
      modality: r.job_modality,
      contract_type: r.job_contract_type,
      salary_min: r.salary_min,
      salary_max: r.salary_max,
      salary_currency: r.salary_currency,
      show_salary: Boolean(r.show_salary),
      status: r.job_status,
    },
    company: {
      id: r.company_id,
      name: r.company_name,
      logo_color: r.company_logo_color,
      is_verified: Boolean(r.company_verified),
      whatsapp: r.company_whatsapp,
    },
  }));

  res.json({ applications });
});

router.post('/applications/:appId/confirm-hire', async (req, res) => {
  const appId = Number(req.params.appId);
  const { confirmed } = req.body || {};

  const app = await db.queryOne(
    'SELECT id, candidate_id FROM applications WHERE id = ? AND candidate_id = ?',
    [appId, req.user.id]
  );
  if (!app) {
    return res.status(404).json({ error: 'Postulación no encontrada.' });
  }

  const val = confirmed ? 1 : -1;
  await db.execute(
    'UPDATE applications SET candidate_confirmed_hire = ?, updated_at = ? WHERE id = ?',
    [val, nowIso(), appId]
  );
  res.json({ ok: true, candidate_confirmed_hire: val });
});

router.get('/saved', async (req, res) => {
  const rows = await db.queryAll(
    `SELECT j.*,
            c.name as company_name,
            c.sector as company_sector,
            c.zone as company_zone,
            c.logo_color as company_logo_color,
            c.is_verified as company_verified,
            c.whatsapp as company_whatsapp,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicants_count
     FROM saved_jobs s
     JOIN jobs j ON j.id = s.job_id
     JOIN companies c ON c.id = j.company_id
     WHERE s.candidate_id = ?
     ORDER BY s.created_at DESC`,
    [req.user.id]
  );

  const jobs = await Promise.all(rows.map((r) => formatJobRow(r, req.user.id)));
  res.json({ jobs });
});

router.get('/alerts', async (req, res) => {
  const alerts = await db.queryAll(
    'SELECT * FROM job_alerts WHERE candidate_id = ? ORDER BY id DESC',
    [req.user.id]
  );

  const enriched = await Promise.all(
    alerts.map(async (al) => {
      const where = ["status = 'active'"];
      const params = [];
      if (al.query) {
        where.push('(title LIKE ? OR description LIKE ?)');
        params.push(`%${al.query}%`, `%${al.query}%`);
      }
      if (al.category) {
        where.push('category = ?');
        params.push(al.category);
      }
      if (al.zone) {
        where.push('zone LIKE ?');
        params.push(`%${al.zone}%`);
      }
      if (al.modality) {
        where.push('modality = ?');
        params.push(al.modality);
      }
      const row = await db.queryOne(
        `SELECT COUNT(*) as c FROM jobs WHERE ${where.join(' AND ')}`,
        params
      );
      return { ...al, matching_jobs_count: Number(row.c || 0) };
    })
  );

  res.json({ alerts: enriched });
});

router.post('/alerts', async (req, res) => {
  const { query = '', category = '', zone = '', modality = '' } = req.body || {};
  if (!query && !category && !zone && !modality) {
    return res.status(400).json({ error: 'Define al menos un criterio para tu alerta.' });
  }
  const result = await db.execute(
    'INSERT INTO job_alerts (candidate_id, query, category, zone, modality) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, String(query), String(category), String(zone), String(modality)]
  );
  res.status(201).json({ id: result.lastInsertRowid });
});

router.delete('/alerts/:id', async (req, res) => {
  await db.execute('DELETE FROM job_alerts WHERE id = ? AND candidate_id = ?', [
    Number(req.params.id),
    req.user.id,
  ]);
  res.json({ ok: true });
});

module.exports = router;
