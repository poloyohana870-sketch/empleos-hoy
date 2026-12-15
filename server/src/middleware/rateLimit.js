/**
 * Lightweight sliding-window IP rate limiter (no external deps).
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message = 'Demasiadas solicitudes. Intenta de nuevo en unos minutos.' } = {}) {
  const hits = new Map();

  // Periodic cleanup every 5 minutes to prevent unbounded memory growth
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const valid = timestamps.filter((t) => t > cutoff);
      if (valid.length === 0) hits.delete(key);
      else hits.set(key, valid);
    }
  }, 5 * 60 * 1000);
  if (timer.unref) timer.unref();

  return (req, res, next) => {
    if (process.env.DISABLE_RATE_LIMIT === '1') return next();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(ip) || []).filter((t) => t > cutoff);

    if (recent.length >= max) {
      return res.status(429).json({ error: message });
    }

    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

module.exports = {
  createRateLimiter,
};
