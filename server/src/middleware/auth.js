const jwt = require('jsonwebtoken');
const { db } = require('../db');

const isProd = process.env.NODE_ENV === 'production';
if (isProd && !process.env.JWT_SECRET) {
  throw new Error('FATAL: Falta la variable JWT_SECRET en producción.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'empleos-hoy-secret-dev-2026';

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      tv: Number(user.token_version || 0),
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function authenticateOptional(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
}

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Debes iniciar sesión para continuar.' });
  }
  let decoded;
  try {
    decoded = jwt.verify(authHeader.slice(7), JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Sesión inválida o expirada.' });
  }

  try {
    const userRow = await db.queryOne(
      'SELECT id, role, is_blocked, token_version FROM users WHERE id = ?',
      [decoded.id]
    );
    if (!userRow) {
      return res.status(401).json({ error: 'La cuenta asociada a esta sesión ya no existe.' });
    }
    if (userRow.is_blocked) {
      return res.status(403).json({
        error: 'Tu cuenta está suspendida temporalmente. Contáctanos por WhatsApp para asistencia.',
      });
    }
    if (Number(decoded.tv || 0) !== Number(userRow.token_version || 0)) {
      return res.status(401).json({
        error: 'Tu sesión expiró por un cambio de contraseña. Inicia sesión nuevamente.',
      });
    }
    req.user = { ...decoded, role: userRow.role };
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'No autenticado.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permisos para realizar esta acción.' });
    }
    next();
  };
}

module.exports = {
  JWT_SECRET,
  signToken,
  authenticateOptional,
  requireAuth,
  requireRole,
};
