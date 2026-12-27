const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { db, initSchema } = require('./db');
const { seedIfEmpty } = require('./seed');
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
app.set('trust proxy', 1);
const PORT = process.env.PORT || 4000;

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

// Serve built frontend in production if available
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  const assetsDir = path.join(clientDist, 'assets');
  if (fs.existsSync(assetsDir)) {
    app.use('/assets', express.static(assetsDir, { maxAge: '365d', immutable: true }));
  }
  app.use(express.static(clientDist, { maxAge: 0 }));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDist, 'index.html'));
    }
  });
}

async function start() {
  await initSchema();
  await seedIfEmpty();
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
