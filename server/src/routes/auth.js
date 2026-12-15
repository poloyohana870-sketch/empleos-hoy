const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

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

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await db.queryOne('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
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

  const token = signToken(safeUser);
  return res.json({ token, user: safeUser, company });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await db.queryOne(
    'SELECT id, email, role, full_name, phone, created_at FROM users WHERE id = ?',
    [req.user.id]
  );
  if (!user) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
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
  if (String(new_password).length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  const user = await db.queryOne('SELECT id, password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!user || !bcrypt.compareSync(current_password, user.password_hash)) {
    return res.status(401).json({ error: 'La contraseña actual es incorrecta.' });
  }

  const newHash = bcrypt.hashSync(String(new_password), 10);
  await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
  return res.json({ ok: true, message: 'Contraseña actualizada correctamente.' });
});

module.exports = router;
