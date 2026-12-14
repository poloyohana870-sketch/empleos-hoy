const express = require('express');
const { db } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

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
      `SELECT c.*, u.email as owner_email,
              (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id) as jobs_count
       FROM companies c
       JOIN users u ON u.id = c.user_id
       ORDER BY c.is_verified ASC, c.created_at DESC`
    )
  ).map((c) => ({ ...c, jobs_count: Number(c.jobs_count || 0), is_verified: Boolean(c.is_verified) }));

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

  res.json({ stats, closures_breakdown, hires, companies, jobs, reports });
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
