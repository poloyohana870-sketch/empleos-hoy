const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const messageLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 60,
  message: 'Estás enviando mensajes demasiado rápido. Espera un momento.',
});

router.use(requireAuth);

async function canAccessApplication(user, applicationId) {
  const row = await db.queryOne(
    `SELECT a.id, a.candidate_id, c.user_id as company_user_id, j.title as job_title,
            c.name as company_name, u.full_name as candidate_name
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN companies c ON c.id = j.company_id
     JOIN users u ON u.id = a.candidate_id
     WHERE a.id = ?`,
    [applicationId]
  );

  if (!row) return null;
  if (user.role === 'candidate' && row.candidate_id === user.id) return row;
  if (user.role === 'company' && row.company_user_id === user.id) return row;
  if (user.role === 'admin') return row;
  return false;
}

router.get('/unread/count', async (req, res) => {
  if (req.user.role === 'candidate') {
    const row = await db.queryOne(
      `SELECT COUNT(*) as c
       FROM application_messages m
       JOIN applications a ON a.id = m.application_id
       WHERE a.candidate_id = ? AND m.sender_role = 'company' AND m.is_read = 0`,
      [req.user.id]
    );
    return res.json({ unread: Number(row.c || 0) });
  }
  if (req.user.role === 'company') {
    const row = await db.queryOne(
      `SELECT COUNT(*) as c
       FROM application_messages m
       JOIN applications a ON a.id = m.application_id
       JOIN jobs j ON j.id = a.job_id
       JOIN companies c ON c.id = j.company_id
       WHERE c.user_id = ? AND m.sender_role = 'candidate' AND m.is_read = 0`,
      [req.user.id]
    );
    return res.json({ unread: Number(row.c || 0) });
  }
  res.json({ unread: 0 });
});

router.get('/:applicationId', async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  const access = await canAccessApplication(req.user, applicationId);
  if (access === null) return res.status(404).json({ error: 'Postulación no encontrada.' });
  if (access === false) return res.status(403).json({ error: 'No autorizado.' });

  const oppositeRole = req.user.role === 'company' ? 'candidate' : 'company';
  await db.execute(
    'UPDATE application_messages SET is_read = 1 WHERE application_id = ? AND sender_role = ?',
    [applicationId, oppositeRole]
  );

  const messages = await db.queryAll(
    `SELECT m.*, u.full_name as sender_name
     FROM application_messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.application_id = ?
     ORDER BY m.created_at ASC, m.id ASC`,
    [applicationId]
  );

  res.json({
    application: {
      id: access.id,
      job_title: access.job_title,
      company_name: access.company_name,
      candidate_name: access.candidate_name,
    },
    messages,
  });
});

router.post('/:applicationId', messageLimiter, async (req, res) => {
  const applicationId = Number(req.params.applicationId);
  const access = await canAccessApplication(req.user, applicationId);
  if (access === null) return res.status(404).json({ error: 'Postulación no encontrada.' });
  if (access === false) return res.status(403).json({ error: 'No autorizado.' });

  const { body } = req.body || {};
  const trimmedBody = String(body || '').trim();
  if (!trimmedBody) {
    return res.status(400).json({ error: 'Escribe un mensaje antes de enviar.' });
  }
  if (trimmedBody.length > 2000) {
    return res.status(400).json({ error: 'El mensaje no puede superar los 2000 caracteres.' });
  }

  const senderRole = req.user.role === 'company' ? 'company' : 'candidate';
  const result = await db.execute(
    `INSERT INTO application_messages (application_id, sender_id, sender_role, body)
     VALUES (?, ?, ?, ?)`,
    [applicationId, req.user.id, senderRole, trimmedBody]
  );

  const message = await db.queryOne(
    `SELECT m.*, u.full_name as sender_name
     FROM application_messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.id = ?`,
    [result.lastInsertRowid]
  );

  res.status(201).json({ message });
});

module.exports = router;
