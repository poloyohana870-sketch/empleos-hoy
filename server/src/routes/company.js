const express = require('express');
const path = require('path');
const multer = require('multer');
const { db, safeJsonParse, nowIso } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { computeMatchScore } = require('../utils/matching');
const {
  readCvFile,
  saveCompanyLogoFile,
  deleteCompanyLogoFile,
} = require('../utils/storage');
const {
  getBillingSettings,
  findDuplicateRifCompany,
  computeJobExpiresAt,
} = require('../utils/billing');

const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: '.png' };
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  // WebP (RIFF....WEBP)
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  return null;
}
const {
  sendApplicationStatusEmail,
  sendJobAlertMatchEmail,
} = require('../utils/mailer');

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function notifyMatchingJobAlerts(job) {
  try {
    const alerts = await db.queryAll(
      `SELECT ja.candidate_id, ja.query, ja.category, ja.zone, ja.modality,
              u.email, u.full_name, u.is_blocked
       FROM job_alerts ja
       JOIN users u ON u.id = ja.candidate_id
       WHERE COALESCE(u.is_blocked, 0) = 0`
    );
    const titleNorm = normalizeText(job.title);
    const descNorm = normalizeText(job.description);
    const zoneNorm = normalizeText(job.zone);
    const notified = new Set();

    for (const al of alerts) {
      if (notified.size >= 10) break;
      if (notified.has(al.candidate_id)) continue;
      if (al.category && al.category !== job.category) continue;
      if (al.modality && al.modality !== job.modality) continue;
      if (al.zone && !zoneNorm.includes(normalizeText(al.zone))) continue;
      if (al.query) {
        const qNorm = normalizeText(al.query).trim();
        if (qNorm && !titleNorm.includes(qNorm) && !descNorm.includes(qNorm)) continue;
      }
      notified.add(al.candidate_id);
      sendJobAlertMatchEmail({ to: al.email, fullName: al.full_name, job }).catch(() => {});
    }
  } catch (err) {
    console.error('Error procesando alertas de vacante:', err.message);
  }
}

const router = express.Router();

const talentsLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 40,
  message: 'Demasiadas consultas al buscador de talentos. Espera un momento.',
});

function sanitizeWebsite(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(val)) return `https://${val}`;
  return '';
}

function sanitizeHexColor(raw, fallback = '#0d3878') {
  const val = String(raw || '').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(val) ? val : fallback;
}

router.get('/cvs/:filename', requireAuth, async (req, res) => {
  const filename = path.basename(req.params.filename);
  if (req.user.role === 'candidate') {
    const profile = await db.queryOne(
      'SELECT cv_filename FROM candidate_profiles WHERE user_id = ?',
      [req.user.id]
    );
    if (!profile || profile.cv_filename !== filename) {
      return res.status(403).json({ error: 'No autorizado.' });
    }
  } else if (req.user.role === 'company') {
    const company = await getMyCompany(req.user.id);
    if (!company) {
      return res.status(403).json({ error: 'No autorizado.' });
    }
    const ownerProfile = await db.queryOne(
      'SELECT user_id, profile_visibility FROM candidate_profiles WHERE cv_filename = ?',
      [filename]
    );
    if (!ownerProfile) {
      return res.status(404).json({ error: 'Archivo CV no encontrado.' });
    }
    if (!ownerProfile.profile_visibility) {
      const hasApplied = await db.queryOne(
        `SELECT a.id FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.candidate_id = ? AND j.company_id = ?
         LIMIT 1`,
        [ownerProfile.user_id, company.id]
      );
      if (!hasApplied) {
        return res.status(403).json({ error: 'Este candidato mantiene su hoja de vida privada.' });
      }
    }
  } else if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'No autorizado.' });
  }

  const file = await readCvFile(filename);
  if (!file) {
    return res.status(404).json({ error: 'Archivo CV no encontrado.' });
  }
  const safeDownloadName = filename.replace(/[^\w.-]/g, '_');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="${safeDownloadName}"`);
  return res.send(file.buffer);
});

router.use(requireAuth, requireRole('company'));

function getMyCompany(userId) {
  return db.queryOne('SELECT * FROM companies WHERE user_id = ?', [userId]);
}

router.get('/profile', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) {
    return res.status(404).json({ error: 'Perfil de empresa no encontrado.' });
  }
  res.json({ company: { ...company, is_verified: Boolean(company.is_verified) } });
});

router.put('/profile', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) {
    return res.status(404).json({ error: 'Empresa no encontrada.' });
  }
  const {
    name = company.name,
    rif = company.rif,
    sector = company.sector,
    size = company.size,
    zone = company.zone,
    address = company.address,
    website = company.website,
    whatsapp = company.whatsapp,
    description = company.description,
    logo_color = company.logo_color,
  } = req.body || {};

  const nextRif = String(rif).trim();
  if (nextRif) {
    const dupRif = await findDuplicateRifCompany(nextRif, company.id);
    if (dupRif) {
      return res.status(409).json({
        error: 'Otro comercio o empresa ya tiene registrado ese RIF.',
      });
    }
  }

  await db.execute(
    `UPDATE companies
     SET name = ?, rif = ?, sector = ?, size = ?, zone = ?, address = ?,
         website = ?, whatsapp = ?, description = ?, logo_color = ?
     WHERE id = ?`,
    [
      String(name).trim(),
      nextRif,
      String(sector),
      String(size),
      String(zone),
      String(address),
      sanitizeWebsite(website),
      String(whatsapp),
      String(description),
      sanitizeHexColor(logo_color, company.logo_color),
      company.id,
    ]
  );

  const updated = await getMyCompany(req.user.id);
  res.json({ company: { ...updated, is_verified: Boolean(updated.is_verified) } });
});

router.post('/logo', (req, res) => {
  logoUpload.single('logo')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'El logo no debe superar 2 MB.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Selecciona una imagen PNG, JPG o WebP.' });
    }
    const imgType = detectImageType(req.file.buffer);
    if (!imgType) {
      return res
        .status(400)
        .json({ error: 'Formato inválido. Sube una imagen PNG, JPG o WebP (no SVG).' });
    }

    try {
      const company = await getMyCompany(req.user.id);
      if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

      const storedName = `logo_company_${company.id}_${Date.now()}${imgType.ext}`;
      const storageDriver = await saveCompanyLogoFile({
        companyId: company.id,
        filename: storedName,
        mimeType: imgType.mime,
        buffer: req.file.buffer,
        previousFilename: company.logo_filename || '',
      });
      await db.execute('UPDATE companies SET logo_filename = ? WHERE id = ?', [
        storedName,
        company.id,
      ]);
      return res.json({ logo_filename: storedName, storage: storageDriver });
    } catch (uploadErr) {
      console.error('Error al guardar logo de empresa:', uploadErr);
      return res.status(500).json({ error: 'No se pudo guardar el logo.' });
    }
  });
});

router.delete('/logo', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });
  await deleteCompanyLogoFile(company.id, company.logo_filename || '');
  await db.execute("UPDATE companies SET logo_filename = '' WHERE id = ?", [company.id]);
  res.json({ ok: true });
});

router.get('/jobs', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const rows = await db.queryAll(
    `SELECT j.*,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicants_count,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'postulado') as new_applicants_count,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status IN ('en_proceso', 'entrevista', 'finalista')) as active_pipeline_count,
            (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'contratado') as hired_count
     FROM jobs j
     WHERE j.company_id = ?
     ORDER BY j.created_at DESC, j.id DESC`,
    [company.id]
  );

  const jobs = rows.map((r) => ({
    ...r,
    applicants_count: Number(r.applicants_count || 0),
    new_applicants_count: Number(r.new_applicants_count || 0),
    active_pipeline_count: Number(r.active_pipeline_count || 0),
    hired_count: Number(r.hired_count || 0),
    is_urgent: Boolean(r.is_urgent),
    is_featured: Boolean(r.is_featured),
    show_salary: Boolean(r.show_salary),
    requirements: safeJsonParse(r.requirements, []),
    benefits: safeJsonParse(r.benefits, []),
    screening_questions: safeJsonParse(r.screening_questions, []),
  }));

  res.json({ jobs, company: { ...company, is_verified: Boolean(company.is_verified) } });
});

router.post('/jobs', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const {
    title,
    category,
    zone,
    modality = 'Presencial',
    contract_type = 'Tiempo completo',
    experience_level = '1-2 años',
    salary_min = 0,
    salary_max = 0,
    salary_currency = 'USD',
    salary_period = 'Mensual',
    show_salary = true,
    vacancies_count = 1,
    is_urgent = false,
    is_featured = false,
    description,
    requirements = [],
    benefits = [],
    screening_questions = [],
    payment_method = 'Pago Móvil',
    reference_code = '',
  } = req.body || {};

  if (!title || !category || !zone || !description) {
    return res.status(400).json({ error: 'Título, categoría, zona y descripción son obligatorios.' });
  }

  const settings = await getBillingSettings();
  const wantsFeatured = Boolean(is_featured);
  const hasFreeTrial = Boolean(
    company.free_trial_until && String(company.free_trial_until) > nowIso()
  );
  const needsPayment = settings.require_payment_per_job || wantsFeatured;

  const now = nowIso();
  let initialStatus = 'active';
  let paymentStatus = 'free';
  let finalFeatured = wantsFeatured ? 1 : 0;
  let orderId = null;
  let amountUsd = 0;

  let usedCredit = false;
  let remainingCredits = Number(company.job_credits || 0);

  if (needsPayment) {
    if (!wantsFeatured && hasFreeTrial) {
      initialStatus = 'active';
      paymentStatus = 'free';
    } else if (!wantsFeatured) {
      // Atomic conditional decrement to prevent double-spend on concurrent submits
      const dec = await db.execute(
        'UPDATE companies SET job_credits = job_credits - 1 WHERE id = ? AND job_credits > 0',
        [company.id]
      );
      if (dec.changes > 0) {
        usedCredit = true;
        remainingCredits = Math.max(0, remainingCredits - 1);
        initialStatus = 'active';
        paymentStatus = 'paid';
      } else {
        initialStatus = 'paused';
        paymentStatus = 'pending_payment';
        finalFeatured = 0; // Activated once admin confirms payment
        amountUsd = wantsFeatured ? settings.price_featured_job : settings.price_standard_job;
      }
    } else {
      initialStatus = 'paused';
      paymentStatus = 'pending_payment';
      finalFeatured = 0; // Activated once admin confirms payment
      amountUsd = wantsFeatured ? settings.price_featured_job : settings.price_standard_job;
    }
  }

  const expiresAt =
    initialStatus === 'active' ? computeJobExpiresAt(settings.job_expiration_days) : '';

  const result = await db.execute(
    `INSERT INTO jobs (
      company_id, title, category, zone, modality, contract_type, experience_level,
      salary_min, salary_max, salary_currency, salary_period, show_salary,
      vacancies_count, is_urgent, is_featured, description,
      requirements, benefits, screening_questions, status, payment_status, expires_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      company.id,
      String(title).trim(),
      String(category),
      String(zone),
      String(modality),
      String(contract_type),
      String(experience_level),
      Number(salary_min) || 0,
      Number(salary_max) || 0,
      String(salary_currency || 'USD'),
      String(salary_period || 'Mensual'),
      show_salary ? 1 : 0,
      Math.max(1, Number(vacancies_count) || 1),
      is_urgent ? 1 : 0,
      finalFeatured,
      String(description).trim(),
      JSON.stringify(Array.isArray(requirements) ? requirements : []),
      JSON.stringify(Array.isArray(benefits) ? benefits : []),
      JSON.stringify(Array.isArray(screening_questions) ? screening_questions : []),
      initialStatus,
      paymentStatus,
      expiresAt,
      now,
      now,
    ]
  );

  const jobId = result.lastInsertRowid;

  if (paymentStatus === 'pending_payment') {
    const planType = wantsFeatured ? 'featured_job' : 'single_job';
    const orderRes = await db.execute(
      `INSERT INTO payment_orders (company_id, job_id, plan_type, amount_usd, payment_method, reference_code, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        company.id,
        jobId,
        planType,
        amountUsd,
        String(payment_method || 'Pago Móvil'),
        String(reference_code || '').trim(),
        now,
      ]
    );
    orderId = orderRes.lastInsertRowid;
    return res.status(201).json({
      id: jobId,
      requires_payment: true,
      order_id: orderId,
      amount_usd: amountUsd,
      message:
        'Vacante guardada como pendiente de pago. Reporta tu pago o coordina por WhatsApp para activarla.',
    });
  }

  if (initialStatus === 'active') {
    setImmediate(() => {
      notifyMatchingJobAlerts({
        id: jobId,
        title: String(title).trim(),
        category: String(category),
        zone: String(zone),
        modality: String(modality),
        contract_type: String(contract_type),
        description: String(description).trim(),
        company_name: company.name,
      });
    });
  }

  res.status(201).json({
    id: jobId,
    used_credit: usedCredit,
    remaining_credits: usedCredit ? remainingCredits : Number(company.job_credits || 0),
    message: usedCredit
      ? remainingCredits > 0
        ? `¡Vacante publicada con éxito! Te quedan ${remainingCredits} anuncio(s) estándar disponible(s).`
        : '¡Vacante publicada con éxito! Usaste tu último anuncio disponible.'
      : undefined,
    requires_payment: false,
    message: 'Vacante publicada exitosamente.',
  });
});

router.put('/jobs/:id', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const jobId = Number(req.params.id);
  const job = await db.queryOne('SELECT * FROM jobs WHERE id = ? AND company_id = ?', [
    jobId,
    company.id,
  ]);
  if (!job) return res.status(404).json({ error: 'Vacante no encontrada.' });

  const body = req.body || {};
  let nextStatus = ['active', 'paused', 'closed'].includes(body.status) ? body.status : job.status;
  if (job.payment_status === 'pending_payment' && nextStatus === 'active') {
    return res
      .status(402)
      .json({ error: 'Esta vacante requiere confirmación de pago antes de activarse.' });
  }

  await db.execute(
    `UPDATE jobs
     SET title = ?, category = ?, zone = ?, modality = ?, contract_type = ?,
         experience_level = ?, salary_min = ?, salary_max = ?, salary_currency = ?,
         salary_period = ?, show_salary = ?, vacancies_count = ?, is_urgent = ?,
         is_featured = ?, description = ?, requirements = ?, benefits = ?,
         screening_questions = ?, status = ?, updated_at = ?
     WHERE id = ? AND company_id = ?`,
    [
      body.title !== undefined ? String(body.title).trim() : job.title,
      body.category !== undefined ? String(body.category) : job.category,
      body.zone !== undefined ? String(body.zone) : job.zone,
      body.modality !== undefined ? String(body.modality) : job.modality,
      body.contract_type !== undefined ? String(body.contract_type) : job.contract_type,
      body.experience_level !== undefined ? String(body.experience_level) : job.experience_level,
      body.salary_min !== undefined ? Number(body.salary_min) || 0 : job.salary_min,
      body.salary_max !== undefined ? Number(body.salary_max) || 0 : job.salary_max,
      body.salary_currency !== undefined ? String(body.salary_currency) : job.salary_currency,
      body.salary_period !== undefined ? String(body.salary_period) : job.salary_period,
      body.show_salary !== undefined ? (body.show_salary ? 1 : 0) : job.show_salary,
      body.vacancies_count !== undefined
        ? Math.max(1, Number(body.vacancies_count) || 1)
        : job.vacancies_count,
      body.is_urgent !== undefined ? (body.is_urgent ? 1 : 0) : job.is_urgent,
      job.is_featured, // Only billing approval or admin can grant featured status
      body.description !== undefined ? String(body.description).trim() : job.description,
      body.requirements !== undefined ? JSON.stringify(body.requirements) : job.requirements,
      body.benefits !== undefined ? JSON.stringify(body.benefits) : job.benefits,
      body.screening_questions !== undefined
        ? JSON.stringify(body.screening_questions)
        : job.screening_questions,
      nextStatus,
      nowIso(),
      jobId,
      company.id,
    ]
  );

  res.json({ ok: true });
});

router.post('/jobs/:id/close', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const jobId = Number(req.params.id);
  const job = await db.queryOne('SELECT * FROM jobs WHERE id = ? AND company_id = ?', [
    jobId,
    company.id,
  ]);
  if (!job) return res.status(404).json({ error: 'Vacante no encontrada.' });

  const {
    closure_reason = 'hired_empleos_hoy',
    closure_notes = '',
    hired_application_ids = [],
  } = req.body || {};

  const validReasons = ['hired_empleos_hoy', 'hired_external', 'cancelled', 'other'];
  const safeReason = validReasons.includes(closure_reason) ? closure_reason : 'other';
  const now = nowIso();

  await db.transaction(async (tx) => {
    await tx.execute(
      `UPDATE jobs
       SET status = 'closed', closure_reason = ?, closure_notes = ?, closed_at = ?, updated_at = ?
       WHERE id = ? AND company_id = ?`,
      [safeReason, String(closure_notes || '').trim(), now, now, jobId, company.id]
    );

    if (safeReason === 'hired_empleos_hoy' && Array.isArray(hired_application_ids)) {
      for (const appIdRaw of hired_application_ids) {
        const appId = Number(appIdRaw);
        if (!appId) continue;
        await tx.execute(
          `UPDATE applications
           SET status = 'contratado', hired_at = COALESCE(hired_at, ?), updated_at = ?
           WHERE id = ? AND job_id = ?`,
          [now, now, appId, jobId]
        );
      }
    }
  });

  res.json({ ok: true, status: 'closed', closure_reason: safeReason });
});

router.delete('/jobs/:id', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const jobId = Number(req.params.id);
  const result = await db.execute('DELETE FROM jobs WHERE id = ? AND company_id = ?', [
    jobId,
    company.id,
  ]);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Vacante no encontrada.' });
  }
  res.json({ ok: true });
});

router.get('/jobs/:id/applications', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const jobId = Number(req.params.id);
  const job = await db.queryOne('SELECT * FROM jobs WHERE id = ? AND company_id = ?', [
    jobId,
    company.id,
  ]);
  if (!job) return res.status(404).json({ error: 'Vacante no encontrada.' });

  const rows = await db.queryAll(
    `SELECT a.*,
            u.full_name, u.email, u.phone,
            cp.headline, cp.summary, cp.zone, cp.experience_years, cp.desired_salary, cp.salary_currency,
            cp.availability, cp.skills, cp.cv_filename, cp.cv_original_name,
            (SELECT COUNT(*) FROM application_messages m WHERE m.application_id = a.id AND m.sender_role = 'candidate' AND m.is_read = 0) as unread_messages
     FROM applications a
     JOIN users u ON u.id = a.candidate_id
     LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
     WHERE a.job_id = ?
     ORDER BY a.created_at DESC`,
    [jobId]
  );

  const applications = rows.map((r) => {
    const match = computeMatchScore(r, job);
    return {
      id: r.id,
      job_id: r.job_id,
      candidate_id: r.candidate_id,
      status: r.status,
      cover_note: r.cover_note,
      answers: safeJsonParse(r.answers, []),
      recruiter_notes: r.recruiter_notes,
      candidate_feedback: r.candidate_feedback,
      viewed_at: r.viewed_at,
      created_at: r.created_at,
      unread_messages: Number(r.unread_messages || 0),
      match,
      candidate: {
        id: r.candidate_id,
        full_name: r.full_name,
        email: r.email,
        phone: r.phone,
        headline: r.headline || 'Candidato en Empleos Hoy',
        zone: r.zone || 'Guanare',
        experience_years: r.experience_years || 0,
        desired_salary: r.desired_salary || 0,
        salary_currency: r.salary_currency || 'USD',
        availability: r.availability || 'Inmediata',
        skills: safeJsonParse(r.skills, []),
        cv_filename: r.cv_filename || '',
        cv_original_name: r.cv_original_name || '',
      },
    };
  });

  res.json({ job, applications });
});

router.get('/applications/:appId', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const appId = Number(req.params.appId);

  const row = await db.queryOne(
    `SELECT a.*, j.company_id, j.title as job_title
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     WHERE a.id = ?`,
    [appId]
  );

  if (!row || row.company_id !== company.id) {
    return res.status(404).json({ error: 'Postulación no encontrada.' });
  }

  let currentStatus = row.status;
  let viewedAt = row.viewed_at;
  if (row.status === 'postulado') {
    currentStatus = 'cv_visto';
    viewedAt = nowIso();
    await db.execute(
      "UPDATE applications SET status = 'cv_visto', viewed_at = ?, updated_at = ? WHERE id = ?",
      [viewedAt, viewedAt, appId]
    );
  } else if (!row.viewed_at) {
    viewedAt = nowIso();
    await db.execute('UPDATE applications SET viewed_at = ? WHERE id = ?', [viewedAt, appId]);
  }

  const candidateUser = await db.queryOne(
    'SELECT id, full_name, email, phone FROM users WHERE id = ?',
    [row.candidate_id]
  );
  const cp = await db.queryOne('SELECT * FROM candidate_profiles WHERE user_id = ?', [
    row.candidate_id,
  ]);

  res.json({
    application: {
      id: row.id,
      job_id: row.job_id,
      job_title: row.job_title,
      status: currentStatus,
      cover_note: row.cover_note,
      answers: safeJsonParse(row.answers, []),
      recruiter_notes: row.recruiter_notes,
      candidate_feedback: row.candidate_feedback,
      viewed_at: viewedAt,
      created_at: row.created_at,
    },
    candidate: {
      ...candidateUser,
      headline: cp?.headline || '',
      summary: cp?.summary || '',
      zone: cp?.zone || '',
      address: cp?.address || '',
      desired_salary: cp?.desired_salary || 0,
      salary_currency: cp?.salary_currency || 'USD',
      availability: cp?.availability || 'Inmediata',
      experience_years: cp?.experience_years || 0,
      skills: safeJsonParse(cp?.skills, []),
      languages: safeJsonParse(cp?.languages, []),
      experiences: safeJsonParse(cp?.experiences, []),
      education: safeJsonParse(cp?.education, []),
      cv_filename: cp?.cv_filename || '',
      cv_original_name: cp?.cv_original_name || '',
    },
  });
});

router.patch('/applications/:appId', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const appId = Number(req.params.appId);
  const { status, recruiter_notes, candidate_feedback, close_job } = req.body || {};

  const row = await db.queryOne(
    `SELECT a.*, j.company_id
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     WHERE a.id = ?`,
    [appId]
  );

  if (!row || row.company_id !== company.id) {
    return res.status(404).json({ error: 'Postulación no encontrada.' });
  }

  const validStatuses = [
    'postulado',
    'cv_visto',
    'en_proceso',
    'entrevista',
    'finalista',
    'contratado',
    'no_seleccionado',
  ];
  const nextStatus = validStatuses.includes(status) ? status : row.status;
  const now = nowIso();
  const nextHiredAt = nextStatus === 'contratado' ? row.hired_at || now : row.hired_at;

  await db.execute(
    `UPDATE applications
     SET status = ?, recruiter_notes = ?, candidate_feedback = ?, hired_at = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextStatus,
      recruiter_notes !== undefined ? String(recruiter_notes) : row.recruiter_notes,
      candidate_feedback !== undefined ? String(candidate_feedback) : row.candidate_feedback,
      nextHiredAt,
      now,
      appId,
    ]
  );

  if (nextStatus === 'contratado' && close_job) {
    await db.execute(
      `UPDATE jobs
       SET status = 'closed', closure_reason = 'hired_empleos_hoy', closed_at = ?, updated_at = ?
       WHERE id = ? AND company_id = ?`,
      [now, now, row.job_id, company.id]
    );
  }

  if (['entrevista', 'finalista', 'contratado'].includes(nextStatus) && nextStatus !== row.status) {
    setImmediate(async () => {
      try {
        const info = await db.queryOne(
          `SELECT u.email, u.full_name, j.title as job_title
           FROM applications a
           JOIN users u ON u.id = a.candidate_id
           JOIN jobs j ON j.id = a.job_id
           WHERE a.id = ?`,
          [appId]
        );
        if (info) {
          await sendApplicationStatusEmail({
            to: info.email,
            fullName: info.full_name,
            jobTitle: info.job_title,
            companyName: company.name,
            status: nextStatus,
            feedback: candidate_feedback !== undefined ? String(candidate_feedback) : '',
          });
        }
      } catch {}
    });
  }

  res.json({ ok: true, status: nextStatus });
});

router.post('/applications/bulk', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const { application_ids = [], status, candidate_feedback } = req.body || {};
  const validStatuses = [
    'cv_visto',
    'en_proceso',
    'entrevista',
    'finalista',
    'contratado',
    'no_seleccionado',
  ];
  if (!Array.isArray(application_ids) || application_ids.length === 0 || !validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Selecciona postulantes y una etapa válida.' });
  }

  const now = nowIso();
  let updated = 0;
  const newlyNotifiable = [];

  await db.transaction(async (tx) => {
    for (const rawId of application_ids) {
      const appId = Number(rawId);
      if (!appId) continue;
      const owned = await tx.queryOne(
        `SELECT a.id, a.status, a.hired_at FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.id = ? AND j.company_id = ?`,
        [appId, company.id]
      );
      if (!owned) continue;

      const hiredAt = status === 'contratado' ? owned.hired_at || now : owned.hired_at;
      if (candidate_feedback !== undefined && String(candidate_feedback).trim()) {
        await tx.execute(
          `UPDATE applications SET status = ?, candidate_feedback = ?, hired_at = ?, updated_at = ? WHERE id = ?`,
          [status, String(candidate_feedback).trim(), hiredAt, now, appId]
        );
      } else {
        await tx.execute(
          `UPDATE applications SET status = ?, hired_at = ?, updated_at = ? WHERE id = ?`,
          [status, hiredAt, now, appId]
        );
      }
      if (['entrevista', 'finalista', 'contratado'].includes(status) && owned.status !== status) {
        newlyNotifiable.push(appId);
      }
      updated += 1;
    }
  });

  if (newlyNotifiable.length > 0) {
    setImmediate(async () => {
      for (const appId of newlyNotifiable.slice(0, 15)) {
        try {
          const info = await db.queryOne(
            `SELECT u.email, u.full_name, j.title as job_title
             FROM applications a
             JOIN users u ON u.id = a.candidate_id
             JOIN jobs j ON j.id = a.job_id
             WHERE a.id = ?`,
            [appId]
          );
          if (info) {
            await sendApplicationStatusEmail({
              to: info.email,
              fullName: info.full_name,
              jobTitle: info.job_title,
              companyName: company.name,
              status,
              feedback: candidate_feedback ? String(candidate_feedback).trim() : '',
            });
          }
        } catch {}
      }
    });
  }

  res.json({ ok: true, updated });
});

router.get('/talents', talentsLimiter, async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });
  const contactUnlocked = Boolean(company.is_verified);

  const { q = '', zone = '', min_exp = '', max_salary = '', availability = '', has_cv = '' } = req.query;
  const where = ["u.role = 'candidate'", 'cp.profile_visibility = 1'];
  const params = [];

  if (q && String(q).trim()) {
    const term = `%${String(q).trim()}%`;
    where.push('(u.full_name LIKE ? OR cp.headline LIKE ? OR cp.skills LIKE ? OR cp.summary LIKE ?)');
    params.push(term, term, term, term);
  }
  if (zone && String(zone).trim()) {
    where.push('cp.zone LIKE ?');
    params.push(`%${String(zone).trim()}%`);
  }
  if (min_exp && Number(min_exp) > 0) {
    where.push('cp.experience_years >= ?');
    params.push(Number(min_exp));
  }
  if (max_salary && Number(max_salary) > 0) {
    where.push('(cp.desired_salary = 0 OR cp.desired_salary <= ?)');
    params.push(Number(max_salary));
  }
  if (availability && String(availability).trim()) {
    where.push('cp.availability = ?');
    params.push(String(availability).trim());
  }
  if (has_cv === '1' || has_cv === 'true') {
    where.push("cp.cv_filename != ''");
  }

  const rows = await db.queryAll(
    `SELECT u.id, u.full_name, u.email, u.phone,
            cp.headline, cp.summary, cp.zone, cp.desired_salary, cp.salary_currency,
            cp.availability, cp.experience_years, cp.skills, cp.experiences, cp.education,
            cp.cv_filename, cp.cv_original_name
     FROM users u
     JOIN candidate_profiles cp ON cp.user_id = u.id
     WHERE ${where.join(' AND ')}
     ORDER BY cp.updated_at DESC
     LIMIT 40`,
    params
  );

  const talents = rows.map((r) => ({
    id: r.id,
    full_name: r.full_name,
    email: contactUnlocked ? r.email : '',
    phone: contactUnlocked ? r.phone : '',
    headline: r.headline,
    summary: r.summary,
    zone: r.zone,
    desired_salary: r.desired_salary,
    salary_currency: r.salary_currency,
    availability: r.availability,
    experience_years: r.experience_years,
    skills: safeJsonParse(r.skills, []),
    experiences: safeJsonParse(r.experiences, []),
    education: safeJsonParse(r.education, []),
    has_cv: Boolean(r.cv_filename),
    cv_filename: contactUnlocked ? r.cv_filename : '',
    cv_original_name: contactUnlocked ? r.cv_original_name : '',
    contact_locked: !contactUnlocked,
  }));

  res.json({ talents, talents_contact_unlocked: contactUnlocked });
});

router.get('/billing', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const settings = await getBillingSettings();
  const orders = await db.queryAll(
    `SELECT po.*, j.title as job_title
     FROM payment_orders po
     LEFT JOIN jobs j ON j.id = po.job_id
     WHERE po.company_id = ?
     ORDER BY po.created_at DESC, po.id DESC`,
    [company.id]
  );

  const hasFreeTrial = Boolean(
    company.free_trial_until && String(company.free_trial_until) > nowIso()
  );

  res.json({
    settings,
    company: {
      id: company.id,
      name: company.name,
      job_credits: Number(company.job_credits || 0),
      plan_name: company.plan_name || 'Estándar',
      free_trial_until: company.free_trial_until || '',
      has_free_trial: hasFreeTrial,
      welcome_credits_granted: Boolean(company.welcome_credits_granted),
      email_verified: Boolean(req.user.email_verified),
    },
    orders,
  });
});

router.post('/billing/orders', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  if (!company) return res.status(404).json({ error: 'Empresa no encontrada.' });

  const {
    job_id = null,
    plan_type = 'single_job',
    payment_method = 'Pago Móvil',
    reference_code = '',
    notes = '',
  } = req.body || {};

  const settings = await getBillingSettings();
  let amountUsd = settings.price_standard_job;
  if (plan_type === 'featured_job') amountUsd = settings.price_featured_job;
  else if (plan_type === 'pack_5') amountUsd = settings.price_pack_5;

  const result = await db.execute(
    `INSERT INTO payment_orders (company_id, job_id, plan_type, amount_usd, payment_method, reference_code, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [
      company.id,
      job_id ? Number(job_id) : null,
      String(plan_type),
      amountUsd,
      String(payment_method),
      String(reference_code).trim(),
      String(notes).trim(),
      nowIso(),
    ]
  );

  res.status(201).json({ id: result.lastInsertRowid, amount_usd: amountUsd });
});

router.patch('/billing/orders/:orderId', async (req, res) => {
  const company = await getMyCompany(req.user.id);
  const orderId = Number(req.params.orderId);
  const order = await db.queryOne('SELECT * FROM payment_orders WHERE id = ? AND company_id = ?', [
    orderId,
    company.id,
  ]);
  if (!order) return res.status(404).json({ error: 'Orden de pago no encontrada.' });

  const { payment_method, reference_code, notes } = req.body || {};
  await db.execute(
    `UPDATE payment_orders
     SET payment_method = ?, reference_code = ?, notes = ?
     WHERE id = ? AND company_id = ?`,
    [
      payment_method !== undefined ? String(payment_method) : order.payment_method,
      reference_code !== undefined ? String(reference_code).trim() : order.reference_code,
      notes !== undefined ? String(notes).trim() : order.notes,
      orderId,
      company.id,
    ]
  );

  res.json({ ok: true });
});

module.exports = router;
