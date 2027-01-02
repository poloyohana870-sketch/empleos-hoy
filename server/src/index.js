const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { db, initSchema } = require('./db');
const { seedIfEmpty } = require('./seed');
const { runWelcomeCreditsBackfill, expireOutdatedJobs } = require('./utils/billing');
const { isR2Configured } = require('./utils/storage');
const { getEmailDriver } = require('./utils/mailer');

const authRoutes = require('./routes/auth');
const { router: jobsRoutes } = require('./routes/jobs');
const candidateRoutes = require('./routes/candidate');
const companyRoutes = require('./routes/company');
const companiesRoutes = require('./routes/companies');
const adminRoutes = require('./routes/admin');
const messagesRoutes = require('./routes/messages');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = process.env.PORT || 4000;

// Security headers (kept compatible with Vite assets, Google Fonts and inline Tailwind styles)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin.split(',') }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Empleos Hoy API',
    database: db.isPostgres ? 'postgresql' : 'sqlite',
    storage: isR2Configured() ? 'cloudflare-r2' : 'database',
    email: getEmailDriver(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/candidate', candidateRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/messages', messagesRoutes);

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMetaSalary(job) {
  if (!job.show_salary || (!job.salary_min && !job.salary_max)) return '';
  const sym = job.salary_currency === 'USD' ? '$' : 'Bs.';
  if (job.salary_min && job.salary_max && job.salary_min !== job.salary_max) {
    return `${sym}${job.salary_min}-${sym}${job.salary_max} ${job.salary_currency}`;
  }
  return `${sym}${job.salary_max || job.salary_min} ${job.salary_currency}`;
}

// Serve built frontend in production if available
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  const indexHtmlPath = path.join(clientDist, 'index.html');
  const indexHtmlTemplate = fs.existsSync(indexHtmlPath)
    ? fs.readFileSync(indexHtmlPath, 'utf8')
    : '';
  const assetsDir = path.join(clientDist, 'assets');
  if (fs.existsSync(assetsDir)) {
    app.use('/assets', express.static(assetsDir, { maxAge: '365d', immutable: true }));
  }
  app.use(express.static(clientDist, { maxAge: 0 }));

  // Server-side Open Graph meta injection for shareable job links (WhatsApp / Facebook / X)
  app.get('/empleos/:id', async (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    const jobId = Number(req.params.id);
    if (!jobId || !indexHtmlTemplate) {
      return res.sendFile(indexHtmlPath);
    }
    try {
      const job = await db.queryOne(
        `SELECT j.id, j.title, j.zone, j.modality, j.contract_type,
                j.salary_min, j.salary_max, j.salary_currency, j.show_salary,
                c.name as company_name
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         JOIN users u ON u.id = c.user_id
         WHERE j.id = ? AND j.status = 'active' AND COALESCE(u.is_blocked, 0) = 0`,
        [jobId]
      );
      if (!job) {
        return res.sendFile(indexHtmlPath);
      }
      const salaryText = formatMetaSalary(job);
      const title = `${job.title} — ${job.company_name} | Empleos Hoy`;
      const descParts = [job.company_name, job.zone, job.modality, job.contract_type];
      if (salaryText) descParts.push(salaryText);
      const description = `${descParts.join(' • ')}. Postúlate gratis en Empleos Hoy.`;
      const origin = `${req.protocol}://${req.get('host')}`;
      const pageUrl = `${origin}/empleos/${job.id}`;

      const safeTitle = escapeHtmlAttr(title);
      const safeDesc = escapeHtmlAttr(description);
      const safeUrl = escapeHtmlAttr(pageUrl);
      const safeOgImage = escapeHtmlAttr(`${origin}/og-image.png`);

      const html = indexHtmlTemplate
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
        .replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="description" content="${safeDesc}" />`
        )
        .replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:title" content="${safeTitle}" />`
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:description" content="${safeDesc}" />`
        )
        .replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:url" content="${safeUrl}" />`
        )
        .replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:image" content="${safeOgImage}" />`
        )
        .replace(
          /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:title" content="${safeTitle}" />`
        )
        .replace(
          /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:description" content="${safeDesc}" />`
        )
        .replace(
          /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:image" content="${safeOgImage}" />`
        );

      return res.type('html').send(html);
    } catch {
      return res.sendFile(indexHtmlPath);
    }
  });

  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    }
  });
}

app.use((err, _req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Formato JSON inválido.' });
  }
  console.error('Error no controlado:', err?.message || err);
  return res.status(err?.status || 500).json({ error: 'Error interno del servidor.' });
});

async function start() {
  await initSchema();
  await seedIfEmpty();
  try {
    const bf = await runWelcomeCreditsBackfill();
    if (!bf.skipped && bf.updated_companies > 0) {
      console.log(
        `Créditos de bienvenida aplicados a ${bf.updated_companies} empresa(s) existente(s) (+${bf.credits_granted} créditos).`
      );
    }
  } catch (err) {
    console.error('Aviso en backfill de créditos de bienvenida:', err.message);
  }
  try {
    const expired = await expireOutdatedJobs();
    if (expired > 0) {
      console.log(`Vigencia: ${expired} vacante(s) vencida(s) movida(s) a pausada.`);
    }
  } catch (err) {
    console.error('Aviso expirando vacantes vencidas:', err.message);
  }
  setInterval(() => {
    expireOutdatedJobs().catch(() => {});
  }, 60 * 60 * 1000).unref();
  app.listen(PORT, () => {
    console.log(
      `Empleos Hoy API corriendo en http://localhost:${PORT} (${
        db.isPostgres ? 'PostgreSQL' : 'SQLite'
      })`
    );
  });
}

start().catch((err) => {
  console.error('Error fatal iniciando Empleos Hoy:', err);
  process.exit(1);
});
