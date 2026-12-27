const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { db, nowIso } = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { sendPasswordResetEmail, isSmtpConfigured } = require('../utils/mailer');

const router = express.Router();

const resetLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Demasiados intentos de recuperación. Espera unos minutos.',
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Demasiados intentos de inicio de sesión. Espera unos minutos.',
});

const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: 'Has creado demasiadas cuentas desde esta conexión. Intenta más tarde.',
});

router.post('/register', registerLimiter, async (req, res) => {
  const {
    email,
    password,
    role,
    full_name,
    phone = '',
    zone = 'Centro de Guanare',
    company_name,
    rif = '',
    sector = 'Comercio y Ventas',
    whatsapp = '',
  } = req.body || {};

  if (!email || !password || !full_name || !['candidate', 'company'].includes(role)) {
    return res.status(400).json({
      error: 'Completa correo, contraseña, nombre completo y tipo de cuenta válido.',
    });
  }

  if (String(password).length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
  }
  if (String(password).length > 128) {
    return res.status(400).json({ error: 'La contraseña es demasiado larga (máximo 128 caracteres).' });
  }
  const existing = await db.queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing) {
    return res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
  }

  if (role === 'company' && !company_name) {
    return res.status(400).json({ error: 'El nombre de la empresa es obligatorio.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  try {
    const userId = await db.transaction(async (tx) => {
      const result = await tx.execute(
        'INSERT INTO users (email, password_hash, role, full_name, phone) VALUES (?, ?, ?, ?, ?)',
        [normalizedEmail, passwordHash, role, String(full_name).trim(), String(phone).trim()]
      );
      const uid = result.lastInsertRowid;

      if (role === 'candidate') {
        await tx.execute('INSERT INTO candidate_profiles (user_id, zone) VALUES (?, ?)', [
          uid,
          zone,
        ]);
      } else if (role === 'company') {
        const colors = ['#0d3878', '#0052cc', '#0f766e', '#b45309', '#6d28d9'];
        const logoColor = colors[uid % colors.length];
        await tx.execute(
          `INSERT INTO companies (user_id, name, rif, sector, zone, whatsapp, logo_color, is_verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
          [
            uid,
            String(company_name).trim(),
            String(rif).trim(),
            sector,
            zone,
            String(whatsapp || phone).trim(),
            logoColor,
          ]
        );
      }
      return uid;
    });

    const user = await db.queryOne('SELECT id, email, role, full_name, phone FROM users WHERE id = ?', [
      userId,
    ]);
    const company =
      role === 'company'
        ? await db.queryOne('SELECT * FROM companies WHERE user_id = ?', [userId])
        : null;
    const token = signToken(user);

    return res.status(201).json({ token, user, company });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Error al registrar la cuenta.' });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Ingresa correo y contraseña.' });
  }
  if (String(password).length > 128) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await db.queryOne('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  if (user.is_blocked) {
    return res.status(403).json({
      error: 'Tu cuenta está suspendida temporalmente. Contáctanos por WhatsApp para asistencia.',
    });
  }

  const safeUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    full_name: user.full_name,
    phone: user.phone,
  };
  const company =
    user.role === 'company'
      ? await db.queryOne('SELECT * FROM companies WHERE user_id = ?', [user.id])
      : null;

  const token = signToken({ ...safeUser, token_version: user.token_version });
  return res.json({ token, user: safeUser, company });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await db.queryOne(
    'SELECT id, email, role, full_name, phone, is_blocked, created_at FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  if (user.is_blocked) {
    return res.status(403).json({ error: 'Cuenta suspendida.' });
  }
  const company =
    user.role === 'company'
      ? await db.queryOne('SELECT * FROM companies WHERE user_id = ?', [user.id])
      : null;
  return res.json({ user, company });
});

router.post('/change-password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body || {};
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Ingresa tu contraseña actual y la nueva.' });
  }
  if (String(new_password).length < 6 || String(new_password).length > 128) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener entre 6 y 128 caracteres.' });
  }

  const user = await db.queryOne(
    'SELECT id, email, role, full_name, password_hash, token_version FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!user || !bcrypt.compareSync(current_password, user.password_hash)) {
    return res.status(401).json({ error: 'La contraseña actual es incorrecta.' });
  }

  const newHash = bcrypt.hashSync(String(new_password), 10);
  const nextVersion = Number(user.token_version || 0) + 1;
  await db.execute('UPDATE users SET password_hash = ?, token_version = ? WHERE id = ?', [
    newHash,
    nextVersion,
    req.user.id,
  ]);
  const newToken = signToken({ ...user, token_version: nextVersion });
  return res.json({
    ok: true,
    token: newToken,
    message: 'Contraseña actualizada correctamente.',
  });
});

router.post('/forgot-password', resetLimiter, async (req, res) => {
  const { email } = req.body || {};
  if (!email) {
    return res.status(400).json({ error: 'Ingresa el correo de tu cuenta.' });
  }

  const emailConfigured = isSmtpConfigured();
  const genericResponse = {
    ok: true,
    delivery: emailConfigured ? 'email' : 'whatsapp_admin',
    message: emailConfigured
      ? 'Si el correo está registrado en Empleos Hoy, recibirás un código de 6 dígitos (válido por 30 minutos).'
      : 'Si el correo está registrado en Empleos Hoy, generamos tu solicitud. Escríbenos por nuestro WhatsApp Oficial indicando tu correo.',
  };

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await db.queryOne('SELECT id, email, full_name FROM users WHERE email = ?', [
    normalizedEmail,
  ]);

  if (!user) {
    return res.json(genericResponse);
  }

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  await db.execute('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0', [
    user.id,
  ]);
  await db.execute(
    'INSERT INTO password_resets (user_id, code, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)',
    [user.id, code, expiresAt, nowIso()]
  );

  try {
    await sendPasswordResetEmail({
      to: user.email,
      fullName: user.full_name,
      code,
    });
  } catch (mailErr) {
    console.error('Error enviando correo de recuperación:', mailErr.message);
  }

  return res.json(genericResponse);
});

router.post('/reset-password', resetLimiter, async (req, res) => {
  const { email, code, new_password } = req.body || {};
  if (!email || !code || !new_password) {
    return res
      .status(400)
      .json({ error: 'Ingresa tu correo, el código de 6 dígitos y la nueva contraseña.' });
  }
  if (String(new_password).length < 6 || String(new_password).length > 128) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener entre 6 y 128 caracteres.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await db.queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (!user) {
    return res.status(400).json({ error: 'Código inválido o expirado.' });
  }

  const resetRow = await db.queryOne(
    `SELECT id, code, expires_at, failed_attempts
     FROM password_resets
     WHERE user_id = ? AND used = 0
     ORDER BY id DESC LIMIT 1`,
    [user.id]
  );

  if (!resetRow || resetRow.expires_at < nowIso()) {
    return res.status(400).json({ error: 'El código es incorrecto o ya expiró.' });
  }

  const expectedBuf = Buffer.from(String(resetRow.code), 'utf8');
  const providedBuf = Buffer.from(String(code).trim(), 'utf8');
  const codesMatch =
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!codesMatch) {
    const attempts = Number(resetRow.failed_attempts || 0) + 1;
    if (attempts >= 5) {
      await db.execute(
        'UPDATE password_resets SET failed_attempts = ?, used = 1 WHERE id = ?',
        [attempts, resetRow.id]
      );
      return res.status(400).json({
        error: 'Demasiados intentos incorrectos. Solicita un nuevo código de recuperación.',
      });
    }
    await db.execute('UPDATE password_resets SET failed_attempts = ? WHERE id = ?', [
      attempts,
      resetRow.id,
    ]);
    return res.status(400).json({ error: 'El código es incorrecto o ya expiró.' });
  }

  const newHash = bcrypt.hashSync(String(new_password), 10);
  await db.transaction(async (tx) => {
    await tx.execute(
      'UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 0) + 1 WHERE id = ?',
      [newHash, user.id]
    );
    await tx.execute('UPDATE password_resets SET used = 1 WHERE id = ?', [resetRow.id]);
  });

  return res.json({
    ok: true,
    message: '¡Contraseña restablecida con éxito! Ya puedes iniciar sesión.',
  });
});

module.exports = router;
