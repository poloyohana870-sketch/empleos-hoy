# CONTEXT.md — Empleos Hoy (`empleos-guanare`)

> **Propósito de este archivo:** Fuente única de verdad sobre la arquitectura, contratos, invariantes y estado en producción de **Empleos Hoy**.
>
> **Regla obligatoria para cualquier persona o asistente de IA antes y después de modificar el proyecto:**
> 1. **LEER** este archivo completo antes de proponer o aplicar cualquier cambio.
> 2. **NO ROMPER** ninguna funcionalidad existente ni los invariantes listados en la sección 9.
> 3. **NO CAMBIAR** nombres de claves, tablas, rutas API, drivers activos ni variables de entorno sin compatibilidad retroactiva y validación previa.
> 4. **VERIFICAR** localmente (compilación frontend + arranque/pruebas del área tocada) y probar en `/api/health` tras desplegar.
> 5. **ACTUALIZAR** este archivo (y el **Historial de cambios**) cada vez que se implemente una mejora, corrección o cambio de configuración.
> 6. **NO GUARDAR SECRETOS** aquí (ni `JWT_SECRET`, `DATABASE_URL`, llaves R2, `GMAIL_WEBHOOK_SECRET` ni URLs privadas completas).

---

## 1. Resumen y Estado Actual en Producción

- **Marca:** Empleos Hoy (`empleos-guanare` como nombre de carpeta/repo).
- **Objetivo:** Bolsa de empleo estilo Computrabajo para **Guanare y el estado Portuguesa** (Venezuela).
- **URL pública:** `https://empleos-hoy.onrender.com`
- **Healthcheck:** `GET https://empleos-hoy.onrender.com/api/health`
- **Último estado verificado en producción (2026-12-26):**
  ```json
  {
    "status": "ok",
    "service": "Empleos Hoy API",
    "database": "postgresql",
    "storage": "cloudflare-r2",
    "email": "gmail-script"
  }
  ```

### Infraestructura gratuita activa

| Capa | Servicio | Rol | Estado |
|---|---|---|---|
| **Web + API** | Render (`Docker`, plan Free) | Sirve frontend compilado (`client/dist`) y API Express en el puerto `4000` | Activo |
| **Base de datos** | Neon (`PostgreSQL`, plan Free) | Persistencia principal vía `DATABASE_URL` | Activo |
| **Almacenamiento CVs** | Cloudflare R2 (plan Free) | Guarda PDFs en `cvs/<filename>` (fuera de PostgreSQL) | Activo |
| **Correo transaccional** | Google Apps Script Web App (`gmail-script`) | Envía códigos de recuperación de contraseña por HTTPS desde Gmail (evita bloqueo SMTP de Render Free y SMS de Brevo en VE) | Activo y probado en Recibidos |
| **Keep-alive (externo)** | UptimeRobot | Mantiene despierto el servicio en Render | Configurado |

---

## 2. Estructura del Repositorio

```text
empleos-guanare/
├── AGENTS.md                  # Reglas siempre activas: leer/actualizar CONTEXT.md y proteger invariantes
├── CONTEXT.md                 # Este documento (arquitectura + reglas + historial)
├── LAUNCH_CHECKLIST.md        # Checklist de lanzamiento y limpieza de datos demo
├── README.md                  # Guía de instalación local y despliegue gratuito
├── package.json               # Scripts raíz (install:all, build, start) — Node >= 22
├── Dockerfile                 # Multi-stage node:24-alpine (build client + prod server)
├── docker-compose.yml         # Despliegue local con volumen empleos_storage
├── render.yaml                # Blueprint de despliegue en Render (Docker)
├── .env.example               # Plantilla de variables de entorno (sin secretos)
├── client/                    # Frontend React 18 + TypeScript + Vite 6 + Tailwind CSS v4
│   ├── index.html             # SEO, Open Graph, Twitter Card, favicon y manifest PWA
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts         # Proxy dev /api -> http://localhost:4000
│   ├── public/                # favicon.svg, og-image.png (1200x630), iconos PNG, manifest.webmanifest, robots.txt, sitemap.xml
│   └── src/
│       ├── main.tsx
│       ├── index.css
│       ├── App.tsx            # Router + lazy loading de páginas secundarias + Footer
│       ├── api.ts             # Wrapper fetch + JWT en localStorage (eg_auth_token)
│       ├── types.ts           # Tipos TS compartidos (User, Company, Job, etc.)
│       ├── config/
│       │   └── brand.ts       # Marca, colores, WhatsApp oficial (VITE_OFFICIAL_WHATSAPP)
│       ├── context/
│       │   ├── AuthContext.tsx    # Estado de sesión, modal Auth y /api/auth/me
│       │   └── CatalogContext.tsx # Catálogos globales (categories/zones), stats y banner desde /api/jobs/meta
│       ├── components/
│       │   ├── Navbar.tsx     # Navegación, menú de cuenta, cambio de clave y polling de mensajes (15s)
│       │   ├── BrandLogo.tsx
│       │   ├── CompanyAvatar.tsx # Logo real de empresa (R2/BD) con fallback a iniciales
│       │   ├── EmailVerificationBanner.tsx # Banner no bloqueante para verificar correo (6 dígitos)
│       │   ├── AuthModal.tsx  # Login, registro y recuperación de contraseña
│       │   ├── JobCard.tsx
│       │   ├── JobDetailPanel.tsx
│       │   ├── ChatDrawer.tsx # Mensajería interna candidato <-> empresa
│       │   ├── admin/         # Pestañas modularizadas de AdminDashboard + PaginationBar
│       │   └── company/       # Pestañas y modal modularizados de CompanyDashboard
│       ├── pages/
│       │   ├── HomePage.tsx           # Carga eager (ruta /)
│       │   ├── JobDetailPage.tsx      # Lazy (/empleos/:id — enlace compartible con OG dinámico)
│       │   ├── SalariesPage.tsx       # Lazy (/salarios)
│       │   ├── CompaniesPage.tsx      # Lazy (/empresas)
│       │   ├── CompanyDetailPage.tsx  # Lazy (/empresas/:id)
│       │   ├── CandidateDashboard.tsx # Lazy (/candidato)
│       │   ├── CompanyDashboard.tsx   # Lazy (/empresa) — orquestador (~871 líneas)
│       │   ├── AdminDashboard.tsx     # Lazy (/admin) — orquestador (~534 líneas)
│       │   └── LegalPage.tsx          # Lazy (/seguridad, /privacidad, /terminos)
│       └── utils/
│           ├── format.ts                # Fechas, salarios y estados (sin CATEGORIES/ZONES duplicados)
│           ├── pdfCvGenerator.ts        # Import dinámico de jspdf (code-split)
│           └── shortlistPdfGenerator.ts # Generador PDF de terna de candidatos (import dinámico jspdf, modo completo o ciego)
└── server/                    # Backend Express 4 (CommonJS)
    ├── package.json
    └── src/
        ├── index.js           # Arranque Express, CORS, rutas /api/*, estáticos + SPA fallback
        ├── db.js              # Adaptador dual SQLite/PostgreSQL, esquema, migraciones e índices
        ├── seed.js            # Datos demo iniciales + migración de correos legacy + settings base
        ├── cleanup_demo.js    # Limpieza segura (dry-run por defecto; --confirm para borrar demo sin tocar admin)
        ├── middleware/
        │   ├── auth.js        # JWT (7d), authenticateOptional, requireAuth, requireRole
        │   └── rateLimit.js   # Sliding window en memoria por IP (sin deps externas)
        ├── routes/
        │   ├── auth.js        # /api/auth/*
        │   ├── jobs.js        # /api/jobs/*
        │   ├── candidate.js   # /api/candidate/*
        │   ├── company.js     # /api/company/* (incluye /cvs/:filename)
        │   ├── companies.js   # /api/companies/*
        │   ├── admin.js       # /api/admin/*
        │   └── messages.js    # /api/messages/*
        └── utils/
            ├── storage.js     # Driver CVs: Cloudflare R2 -> DB cv_files -> disco local
            ├── mailer.js      # Driver correo: gmail-script -> brevo -> resend -> smtp -> manual-whatsapp
            ├── billing.js     # Configuración de cobros, planes y créditos (platform_settings)
            └── matching.js    # Cálculo de % compatibilidad candidato-vacante (35–99%)
```

> Nota: Fuera de `empleos-guanare/`, la carpeta padre del workspace (`joyful-bohr/`) contiene un directorio separado `backend/` (Python `requirements.txt` / `app`). No forma parte de la aplicación **Empleos Hoy**.

---

## 3. Arquitectura de Frontend (`client/`)

- **Stack:** React 18, TypeScript, Vite 6, React Router DOM 7, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `jspdf`.
- **Rutas SPA (`App.tsx`):**
  - `/` → `HomePage` (eager, para carga inicial rápida).
  - `/empleos/:id` → `JobDetailPage` (lazy; página compartible con vacantes similares y meta OG inyectados en servidor).
  - `/salarios` → `SalariesPage` (lazy).
  - `/empresas` → `CompaniesPage` (lazy).
  - `/empresas/:id` → `CompanyDetailPage` (lazy).
  - `/candidato` → `CandidateDashboard` (lazy; soporta `?tab=cv`, `?tab=postulaciones`, etc.).
  - `/empresa` → `CompanyDashboard` (lazy; soporta `?tab=publicar`, etc.).
  - `/admin` → `AdminDashboard` (lazy).
  - `/seguridad`, `/privacidad`, `/terminos` → `LegalPage` (lazy; aviso anti-estafa, privacidad y términos).
- **Optimización de bundle:**
  - Páginas secundarias cargadas con `React.lazy` + `Suspense`.
  - `jspdf` se carga con `import('jspdf')` dinámico dentro de `generateCandidatePdf()` para no inflar el bundle principal.
- **Autenticación en cliente (`api.ts` + `AuthContext.tsx`):**
  - Token JWT guardado en `localStorage` bajo la clave **`eg_auth_token`**.
  - `apiRequest()` añade automáticamente `Authorization: Bearer <token>` y `Content-Type: application/json` (excepto si el cuerpo es `FormData`).
  - Al cargar la app se llama a `GET /api/auth/me`; si falla, limpia el token y cierra sesión.
- **Mensajes no leídos (`Navbar.tsx`):**
  - Para roles `candidate` y `company` (no `admin`), consulta `GET /api/messages/unread/count` al cambiar ruta y cada **15 segundos**.
- **Configuración de marca (`config/brand.ts`):**
  - Lee `import.meta.env.VITE_OFFICIAL_WHATSAPP` (respaldo `584121548785`).
  - Colores: primario `#0d3878`, acento `#ff5a00`.

---

## 4. Arquitectura de Backend (`server/`)

- **Stack:** Node.js (`>= 22`, Docker usa `node:24-alpine`), Express 4 (CommonJS), `cors`, `bcryptjs`, `jsonwebtoken`, `multer` (en memoria, límite 5 MB solo PDF), `pg`, `@aws-sdk/client-s3`, `nodemailer`.
- **Proxy y CORS (`index.js`):**
  - `app.set('trust proxy', 1)` para que `rateLimit.js` lea la IP real detrás de Render.
  - `express.json({ limit: '2mb' })`.
  - `CORS_ORIGIN`: `*` (por defecto `origin: true`) o lista separada por comas.
- **Servicio de archivos estáticos (producción):**
  - `/assets` → `maxAge: '365d', immutable: true` (los assets de Vite llevan hash).
  - Resto de `client/dist` → `maxAge: 0`.
  - Fallback SPA (`*` que no empiece por `/api`) → `index.html` con `Cache-Control: no-cache` para que nuevos despliegues siempre se reflejen de inmediato.
  - `GET /empleos/:id` (antes del fallback `*`): inyecta `<title>`, `description`, `og:*` y `twitter:*` escapados con el título, empresa, zona y salario de la vacante activa (para vistas previas ricas en WhatsApp/redes); si no existe o falla, sirve `index.html` estándar.
- **Secuencia de arranque:** `initSchema()` → `seedIfEmpty()` → `app.listen(PORT)`.

### Resumen de endpoints API

| Prefijo | Acceso | Responsabilidad principal |
|---|---|---|
| `GET /api/health` | Público | Estado de servicio, `database`, `storage` y `email` driver |
| `/api/auth` | Mixto | `POST /register` (rate-limited), `POST /login` (rate-limited), `GET /me`, `POST /change-password`, `POST /forgot-password` (rate-limited), `POST /reset-password` (rate-limited) |
| `/api/jobs` | Público / Opcional JWT | `GET /meta` (caché en memoria **20s**), `GET /salaries`, `GET /` (filtros, paginación, `sort=match`), `GET /:id` (incrementa `views_count` y devuelve `similar_jobs`), `POST /:id/apply` (`candidate`), `POST /:id/save` (`candidate`), `POST /:id/report` |
| `/api/candidate` | `candidate` | `GET/PUT /profile`, `POST/DELETE /cv` (PDF max 5 MB), `GET /applications`, `POST /applications/:appId/confirm-hire`, `GET /saved`, `GET/POST/DELETE /alerts` |
| `/api/company` | `company` *(excepto `/cvs/:filename`)* | `GET /cvs/:filename` (auth: candidato dueño, `company` o `admin`), `GET/PUT /profile`, `GET/POST /jobs`, `PUT/DELETE /jobs/:id`, `POST /jobs/:id/close`, `GET /jobs/:id/applications`, `GET/PATCH /applications/:appId`, `POST /applications/bulk`, `GET /talents`, `GET /billing`, `POST /billing/orders`, `PATCH /billing/orders/:orderId` |
| `/api/companies` | Público / `candidate` | `GET /`, `GET /:id`, `POST /:id/reviews` (`candidate`) |
| `/api/admin` | `admin` | `GET /overview` (paginado por sección con `limit`, `*_page`, `users_q`; `billing_stats` por SQL agregado), `GET /talents` (preselección paginada, `profile_visibility = 1` por defecto, ranking vía `computeMatchScore`), `GET /talents/jobs`, `GET /system-status`, `POST /brand-logo`, `PATCH /brand-logo/mode`, `DELETE /brand-logo`, `POST /users/:id/reset-code`, `PATCH /users/:id/block`, `PUT /billing/settings`, `PATCH /billing/orders/:orderId`, `POST /companies/:id/credits`, `POST /companies/:id/free-trial`, `PATCH /companies/:id/verify`, `PATCH/DELETE /jobs/:id`, `PATCH /reports/:id` |
| `/api/messages` | Autenticado (dueños o `admin`) | `GET /unread/count`, `GET /:applicationId` (marca como leídos del rol opuesto), `POST /:applicationId` |

---

## 5. Base de Datos Dual (`server/src/db.js`)

- **Local (sin `DATABASE_URL`):** SQLite nativo de Node (`node:sqlite` `DatabaseSync`), WAL activo, `foreign_keys = ON`. Archivo por defecto: `<DATA_DIR>/empleos_hoy.db` (migra automáticamente `empleos_guanare.db` si existe).
- **Producción (`DATABASE_URL` `postgres://` o `postgresql://`):** Pool de `pg`. SSL `{ rejectUnauthorized: false }` salvo en localhost o `PGSSL=disable`.
- **Traducción automática `toPgSql(sql)`:**
  - Reemplaza `?` por `$1, $2, ...`.
  - Reemplaza `LIKE` por `ILIKE`.
- **Inserciones con `lastInsertRowid` en PostgreSQL:**
  - `execute()` agrega automáticamente `RETURNING id` en `INSERT INTO <table>` (si no tiene `RETURNING` ni `ON CONFLICT`) **solo para tablas listadas en `tablesWithId`**.
- **Tablas (14):**
  1. `users` (`id`, `role` ∈ `candidate|company|admin`, `is_blocked`, ...)
  2. `candidate_profiles` (`user_id` PK, JSON en texto para `skills`, `languages`, `experiences`, `education`, `cv_filename`, `profile_visibility`)
  3. `companies` (`id`, `user_id` unique, `is_verified`, `job_credits`, `welcome_credits_granted`, `plan_name`, `free_trial_until`, `logo_filename`)
  4. `jobs` (`id`, `company_id`, `status` ∈ `active|paused|closed|rejected`, `payment_status`, `expires_at`, `closure_reason`, JSON en texto para `requirements`, `benefits`, `screening_questions`)
  5. `applications` (`id`, `UNIQUE(job_id, candidate_id)`, `status` ∈ `postulado|cv_visto|en_proceso|entrevista|finalista|contratado|no_seleccionado`, `hired_at`, `candidate_confirmed_hire`)
  6. `application_messages` (`id`, `application_id`, `sender_role` ∈ `candidate|company`, `is_read`)
  7. `saved_jobs` (`id`, `UNIQUE(candidate_id, job_id)`)
  8. `job_alerts` (`id`, `candidate_id`)
  9. `company_reviews` (`id`, `company_id`, `rating` 1..5)
  10. `job_reports` (`id`, `job_id`, `status` ∈ `pending|resolved|dismissed`)
  11. `cv_files` (`user_id` PK, respaldo base64 en BD cuando no hay R2)
  12. `platform_settings` (`key` PK, `value` texto — configuración de cobros/banner)
  13. `payment_orders` (`id`, `company_id`, `job_id`, `plan_type`, `status` ∈ `pending|paid|rejected`)
  14. `password_resets` (`id`, `user_id`, `code`, `expires_at`, `used`)
- **Migraciones seguras al iniciar:** `initSchema()` ejecuta `ALTER TABLE ... ADD COLUMN` idempotentes (PG usa `ADD COLUMN IF NOT EXISTS`; SQLite consulta `PRAGMA table_info`).
- **Índices de rendimiento (8):** `idx_jobs_status_created`, `idx_jobs_company_id`, `idx_applications_job_id`, `idx_applications_candidate_id`, `idx_messages_app_id`, `idx_saved_jobs_cand`, `idx_payment_orders_company`, `idx_password_resets_user`.

---

## 6. Almacenamiento de CVs (`server/src/utils/storage.js`)

- **Escritura (`saveCvFile`):**
  - Si están configuradas las 4 variables `R2_*` → sube a Cloudflare R2 (`cvs/<basename>`), borra el archivo anterior en R2 (si cambió el nombre) y elimina cualquier copia legacy en `cv_files` para mantener liviano PostgreSQL.
  - Si NO está configurado R2 → guarda en base64 dentro de `cv_files`.
- **Lectura (`readCvFile`):** Orden de respaldo triple para no perder CVs antiguos:
  1. Cloudflare R2 (`cvs/<filename>`).
  2. Tabla `cv_files` en base de datos.
  3. Disco local (`uploadsDir`).
- **Borrado (`deleteCvFile`):** Limpia R2 (si aplica), disco local y tabla `cv_files`.

---

## 7. Correo Transaccional (`server/src/utils/mailer.js`)

Orden de prioridad de `getEmailDriver()`:
1. **`mailjet`** (`MAILJET_API_KEY` + `MAILJET_SECRET_KEY` + `MAILJET_SENDER_EMAIL`) — HTTPS API v3.1 (`https://api.mailjet.com/v3.1/send`, Basic Auth), 200 correos/día gratis.
2. **`gmail-script`** (`GMAIL_WEBHOOK_URL` + `GMAIL_WEBHOOK_SECRET`) — respaldo/activo si no hay variables `MAILJET_*`. Envía `POST` JSON (`{ secret, to, subject, text, html, fromName }`) con `fetch` nativo (sigue redirección `302` de Apps Script). Espera JSON con `{ status: 'ok' }` o `{ status: 'error', message }`.
3. `brevo` (`BREVO_API_KEY` + `BREVO_SENDER_EMAIL`).
4. `resend` (`RESEND_API_KEY` + opcional `RESEND_FROM`).
5. `smtp` (`SMTP_HOST` + `SMTP_USER` + `SMTP_PASS`) — *bloqueado en Render Free (puertos 25/465/587)*.
6. `manual-whatsapp` (respaldo si no hay ningún proveedor configurado).

> Si alguna vez se actualiza el código del Google Apps Script, debe publicarse como **Aplicación web** con **Ejecutar como: Yo** y **Quién tiene acceso: Cualquier usuario** (*Anyone*) y **Nueva versión**; de lo contrario Google responde `401 Unauthorized`.

---

## 8. Variables de Entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `PORT` | No (`4000`) | Puerto HTTP del servidor |
| `JWT_SECRET` | **Sí en prod** | Firma de tokens JWT (7 días) |
| `CORS_ORIGIN` | No (`*`) | Orígenes permitidos |
| `DATABASE_URL` | Prod | URI PostgreSQL de Neon (vacío → SQLite local) |
| `PGSSL` | No | `disable` para desactivar SSL en PG |
| `DATA_DIR` / `UPLOADS_DIR` / `DB_PATH` | Local | Rutas para SQLite y respaldo local |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | Prod | Cloudflare R2 (las 4 juntas activan `cloudflare-r2`) |
| `GMAIL_WEBHOOK_URL`, `GMAIL_WEBHOOK_SECRET`, `EMAIL_FROM_NAME` | Prod | Envío de correos vía Google Apps Script |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | Opcional | Driver alternativo Brevo |
| `RESEND_API_KEY`, `RESEND_FROM` | Opcional | Driver alternativo Resend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Opcional | Driver SMTP (solo fuera de Render Free) |
| `DISABLE_RATE_LIMIT` | No | `1` desactiva rate limit (solo pruebas locales) |
| `VITE_OFFICIAL_WHATSAPP` | Opcional (build) | Número oficial WhatsApp en el frontend |

---

## 9. Invariantes Críticos y Riesgos a Vigilar (NO romper)

### Reglas inviolables al hacer cambios
1. **Compatibilidad dual SQLite + PostgreSQL:** Toda consulta SQL nueva debe funcionar en ambos motores. Evitar funciones exclusivas de SQLite (`strftime`, `PRAGMA`) o de PostgreSQL en rutas. Si se crea una tabla nueva con PK `id` y se usa `lastInsertRowid`, **añadirla a `tablesWithId` en `db.js`**.
2. **Migraciones idempotentes:** Nunca borrar ni renombrar columnas usadas en producción; usar siempre la lista `migrations` en `initSchema()` (`ADD COLUMN IF NOT EXISTS` en PG / `PRAGMA table_info` en SQLite).
3. **No romper `client/dist` ni caché:** Mantener `immutable` solo en `/assets` y `no-cache` en `index.html`.
4. **No cambiar `eg_auth_token` en `client/src/api.ts`:** Cerraría la sesión de todos los usuarios activos.
5. **Fuente única de catálogos:** `CATEGORIES` y `ZONES` viven únicamente en `server/src/routes/jobs.js` y el frontend los consume desde `GET /api/jobs/meta` a través de `CatalogContext.tsx` (que mantiene listas mínimas solo como respaldo inicial/offline). Si se agrega o cambia una categoría/zona, actualizar el backend (y opcionalmente el fallback inicial en `CatalogContext.tsx`).
6. **Compatibilidad de `/api/health`:** No eliminar ni cambiar las claves `status`, `database`, `storage`, `email` (se usan para monitoreo y verificación de despliegues).
7. **Orden de middlewares en `server/src/routes/company.js`:** `GET /cvs/:filename` está declarado **antes** de `router.use(requireAuth, requireRole('company'))` para permitir que un candidato descargue su propio CV. No moverlo debajo sin ajustar el frontend y las rutas.
8. **Respaldo triple de lectura en `storage.js`:** Mantener la caída `R2 -> cv_files -> disco` para no romper CVs previos a la migración a R2.
9. **Node >= 22:** El adaptador SQLite usa `node:sqlite`, disponible en Node 22+ (el `Dockerfile` fija `node:24-alpine`).
10. **Caché de `/api/jobs/meta`:** Tiene TTL de 20s en memoria; los cambios en `announcement_banner` o contadores pueden tardar hasta 20s en reflejarse.

### Observaciones técnicas detectadas (mejoras futuras opcionales, aún NO modificadas)
- **Límite de `rateLimit.js`:** Es en memoria por proceso (adecuado para 1 instancia en Render Free; si se escala horizontalmente a múltiples instancias, migrar a Redis/store compartido).
- **Cuentas demo en `seed.js`:** Revisar/rotar credenciales de demo (`candidato@empleoshoy.com`, `empresa@empleoshoy.com`, `admin@empleoshoy.com`) antes del lanzamiento público masivo.

---

## 10. Flujo Seguro para Cualquier Mejora (Checklist)

1. Leer este `CONTEXT.md` y los archivos exactos que se van a tocar.
2. Confirmar que el cambio no viola ningún invariante de la sección 9.
3. Hacer cambios **mínimos y aislados** (no refactorizar código no solicitado).
4. Validar antes de subir:
   - Si se tocó `client/`: `npm --prefix client run build` (incluye `tsc`).
   - Si se tocó `server/`: verificar sintaxis, arranque local con SQLite y compatibilidad SQL con PostgreSQL.
5. Si se modifican variables en Render o Apps Script, confirmar que no se suban secretos a Git.
6. Después del deploy, comprobar `GET https://empleos-hoy.onrender.com/api/health` y probar el flujo afectado.
7. Actualizar este `CONTEXT.md` (secciones afectadas + nueva entrada en el historial).

---

## 11. Historial de Cambios

- **2026-12-26:** Creación inicial de `CONTEXT.md` documentando la arquitectura completa actual y verificación en producción: Render (`ok`), Neon PostgreSQL (`postgresql`), Cloudflare R2 (`cloudflare-r2`) y Google Apps Script (`gmail-script`, entrega de código de recuperación probada en Recibidos).
- **2026-12-26:** Creación de `AGENTS.md` en `empleos-guanare/` y en la raíz del workspace (`joyful-bohr/`, acotado a `empleos-guanare/`) para que Antigravity lea y actualice automáticamente `CONTEXT.md` y respete sus invariantes en futuras conversaciones.
- **2026-12-26:** Auditoría y endurecimiento de seguridad (validado con pruebas locales aisladas en SQLite y build de frontend, `npm audit` con 0 vulnerabilidades en `server/` y `client/`):
  - `server/src/index.js`: `x-powered-by` desactivado, cabeceras de seguridad (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` en producción) y manejador global de errores JSON.
  - `server/src/middleware/auth.js`: fallo seguro (`fail-closed`) si falta `JWT_SECRET` con `NODE_ENV=production`; `requireAuth` verifica existencia, rol actual y `is_blocked` en BD para revocar sesiones de usuarios bloqueados/eliminados al instante.
  - `server/src/db.js` + `server/src/routes/auth.js`: columna `password_resets.failed_attempts` (migración idempotente), comparación con `crypto.timingSafeEqual`, invalidación del código tras 5 intentos fallidos, validación de correo y límite de contraseña (6–128 chars).
  - `server/src/routes/candidate.js`: verificación de firma mágica `%PDF-` en subida de CVs.
  - `server/src/routes/company.js`: `GET /api/company/cvs/:filename` restringido para rol `company` a candidatos con perfil visible o postulados a esa empresa (+ `nosniff` y `Content-Disposition: inline`); sanitización de `website` (`http/https`) y `logo_color` (`#hex`); `PUT /api/company/jobs/:id` ya no permite activar `is_featured` gratis.
  - `server/src/routes/companies.js`: proyección explícita de campos públicos (sin exponer `user_id`, `job_credits`, `plan_name` ni `free_trial_until`) y rate limiting en reseñas.
  - `server/src/routes/jobs.js` y `server/src/routes/messages.js`: rate limiting en reportes y mensajes (+ máximo 2000 caracteres por mensaje).
  - `server/src/utils/mailer.js`: escape completo (`"` y `'`) en `escapeHtml()`.
  - `client/src/pages/CompanyDetailPage.tsx`: validación `safeHttpUrl()` antes de renderizar `company.website`.
- **2026-12-26:** Segunda ronda de endurecimiento antes de commit:
  - `server/src/db.js`, `server/src/middleware/auth.js`, `server/src/routes/auth.js`, `client/src/components/Navbar.tsx`: columna `users.token_version` (migración idempotente, compatibilidad retroactiva con tokens sin `tv` tratados como `0`). Al cambiar o restablecer contraseña se revocan al instante todos los JWT anteriores (`change-password` devuelve un `token` fresco que `Navbar.tsx` actualiza con `setToken`).
  - `server/src/routes/auth.js`: respuesta idéntica en `POST /api/auth/forgot-password` (tanto `message` como `delivery`) exista o no el correo, eliminando enumeración de usuarios.
  - `server/src/routes/company.js`: rate limiter en `GET /api/company/talents` (40 consultas / 5 min por IP) para dificultar scraping.
- **2026-12-26 (Deploy `02a3ab8`):** Verificado en producción (`https://empleos-hoy.onrender.com/api/health` en verde: `postgresql`, `cloudflare-r2`, `gmail-script`), cabeceras de seguridad activas (`nosniff`, `DENY`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`, sin `X-Powered-By`), `/api/companies` sin campos internos y `/api/jobs` operando (`total=14`). Usuario confirmó rotación de contraseña de la cuenta admin en producción.
- **2026-12-26 (SEO, OG, `/empleos/:id` y legales):**
  - `client/public/`: `favicon.svg`, `og-image.png` (`1200×630`), `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `manifest.webmanifest`, `robots.txt` y `sitemap.xml`.
  - `client/index.html`: SEO (`meta description`), `theme-color`, `manifest`, iconos, Open Graph y Twitter Card.
  - `client/src/pages/JobDetailPage.tsx` + `server/src/index.js`: ruta directa compartible `/empleos/:id` con vacantes similares e inyección server-side de meta tags OG dinámicos por vacante activa (con escape HTML).
  - `client/src/components/JobDetailPanel.tsx`: compartir por WhatsApp ahora incluye el enlace directo `/empleos/:id`, botón **Enlace** (copiar URL), link **Abrir página de la oferta** y aviso breve de seguridad anti-estafa.
  - `client/src/pages/LegalPage.tsx` + `client/src/App.tsx`: páginas `/seguridad`, `/privacidad` y `/terminos`, más enlaces y aviso anti-estafa en el footer.
- **2026-12-26 (Notificaciones automáticas por correo — Fase 2, Paso 1):**
  - `server/src/utils/mailer.js`: transporte centralizado en `dispatchEmail()`, control de cuota diaria (`MAX_NOTIFICATION_EMAILS_PER_DAY`, defecto `60` para reservar margen en Gmail Apps Script y nunca bloquear recuperaciones de clave) y plantillas `sendApplicationStatusEmail`, `sendNewMessageEmail`, `sendJobAlertMatchEmail`.
  - `server/src/routes/company.js`: dispara correos asíncronos (sin bloquear HTTP) al avanzar postulantes a `entrevista`/`finalista`/`contratado` (individual y masivo) y al publicar vacantes activas que coincidan con `job_alerts` (máx. 10 candidatos por vacante).
  - `server/src/routes/messages.js`: avisa por correo únicamente en el primer mensaje no leído de un hilo para evitar spam y proteger la cuota diaria.
- **2026-12-28 (Logos de empresa en R2, verificación de correo, `/talents` protegido y limpieza demo — Pasos 2, 3 y 4):**
  - **Paso 2 (Logos reales):** `server/src/db.js` (`companies.logo_filename` + tabla `company_logo_files` como respaldo en BD), `server/src/utils/storage.js` (`saveCompanyLogoFile`, `readCompanyLogoFile`, `deleteCompanyLogoFile` en `logos/<filename>` en R2), `server/src/routes/company.js` (`POST/DELETE /api/company/logo`, máx. 2 MB PNG/JPG/WebP validado por firma mágica, sin SVG), `server/src/routes/companies.js` (`GET /api/companies/logos/:filename` con caché inmutable 7 días + `nosniff`), `server/src/routes/jobs.js` (`company_logo_filename`), `client/src/components/CompanyAvatar.tsx`, `JobCard.tsx`, `JobDetailPanel.tsx`, `CompaniesPage.tsx`, `CompanyDetailPage.tsx` y UI de subida/eliminación en `CompanyDashboard.tsx`.
  - **Paso 3 (Verificación de correo + `/talents`):** `server/src/db.js` (`users.email_verified` default `1` para compatibilidad retroactiva + tabla `email_verifications` en `tablesWithId`), `server/src/utils/mailer.js` (`sendEmailVerificationEmail`), `server/src/routes/auth.js` (envío asíncrono en `/register`, nuevos `POST /api/auth/send-verification` y `POST /api/auth/verify-email` con `timingSafeEqual` y bloqueo tras 5 fallos), `client/src/components/EmailVerificationBanner.tsx` (en `App.tsx`). `GET /api/company/talents` ahora oculta `email`, `phone` y `cv_filename` a empresas con `is_verified = 0` (`talents_contact_unlocked: false`) y `CompanyDashboard.tsx` muestra el aviso de verificación.
  - **Paso 4 (Lanzamiento):** `server/src/cleanup_demo.js` (modo dry-run por defecto, `--confirm` para borrar cuentas demo preservando `admin@empleoshoy.com`) y `LAUNCH_CHECKLIST.md`.
- **2026-12-28 (Deploy `fce718c`):** Verificado en producción (`https://empleos-hoy.onrender.com/api/health` → `ok`, `postgresql`, `cloudflare-r2`, `gmail-script`). Confirmadas las nuevas migraciones/claves (`logo_filename` presente en `/api/companies` y `/api/jobs`, `total=14`) y protección de endpoints (`GET /api/companies/logos/bad.svg` → `400`, `POST /api/auth/verify-email` sin auth → `401`, `POST /api/company/logo` sin auth → `401`).
- **2026-12-28 (Monitor de sistema y BD en `/admin`):**
  - `server/src/db.js`: helper `getDatabaseSizeBytes()` (`pg_database_size(current_database())` en PostgreSQL / `fs.statSync` en SQLite).
  - `server/src/utils/mailer.js`: exporta `getNotificationQuotaStatus()`.
  - `server/src/routes/admin.js`: nuevo `GET /api/admin/system-status` (aislado de `/overview`, devuelve tamaño real de BD vs `DB_QUOTA_MB` ref. `512 MB`, conteos de registros/CVs/logos, copias legacy, cuota diaria de correos y RAM/uptime del servidor).
  - `client/src/pages/AdminDashboard.tsx`: nueva pestaña **Marca y Sistema** (antes **Sistema y BD**) con barras de progreso, alertas visuales (`Saludable`/`Atención`/`Llenándose`), conteos y enlaces directos a Neon y Cloudflare R2.
- **2026-12-28 (Logo estacional / personalizable de Empleos Hoy):**
  - `server/src/db.js`: tabla `site_assets` (respaldo en BD cuando no hay R2).
  - `server/src/utils/storage.js`: `saveBrandLogoFile`, `readBrandLogoFile`, `deleteBrandLogoFile` (prefijo `brand/<filename>` en Cloudflare R2).
  - `server/src/utils/billing.js`: claves `site_logo_filename` y `site_logo_mode` (`icon` | `full`) en `platform_settings`.
  - `server/src/routes/jobs.js`: `invalidateMetaCache()`, campos `site_logo_filename`/`site_logo_mode` en `GET /api/jobs/meta` y ruta pública `GET /api/jobs/brand/logo/:filename` (PNG/JPG/WebP, `nosniff`, `immutable`).
  - `server/src/routes/admin.js`: `POST /api/admin/brand-logo` (máx. 2 MB, firma mágica PNG/JPG/WebP sin SVG), `PATCH /api/admin/brand-logo/mode`, `DELETE /api/admin/brand-logo` (invalida `metaCache` al instante).
  - `client/src/components/BrandLogo.tsx` + `client/src/pages/AdminDashboard.tsx`: actualización instantánea vía evento `eh-brand-logo-updated`, vista previa en barra superior y footer, selector de modo (`icon` vs `full`) y botón **Volver al original**.
- **2026-12-28 (Rendimiento — hashing nativo no bloqueante `crypto.scrypt`):**
  - `server/src/utils/password.js`: helper `hashPassword`, `verifyPassword` y `needsRehash` usando `crypto.scrypt` nativo (C++ threadpool de libuv, sin dependencias extra, `timingSafeEqual`), manteniendo compatibilidad retroactiva total con hashes `bcrypt` existentes y actualizándolos de forma transparente al iniciar sesión.
  - `server/src/routes/auth.js`: migrados registro, login, cambio y restablecimiento de contraseña a `hashPassword`/`verifyPassword` (eliminando el bloqueo del event loop detectado en la simulación de estrés de 90 días: 0/340 errores, 1.68 MB BD, RAM 71→96 MB).
- **2026-12-28 (Soporte Mailjet HTTPS API v3.1):**
  - `server/src/utils/mailer.js` + `.env.example`: agregado driver `mailjet` (`MAILJET_API_KEY`, `MAILJET_SECRET_KEY`, `MAILJET_SENDER_EMAIL`) con prioridad superior a `gmail-script` (de modo que al añadir las variables en Render se activa automáticamente y al quitarlas vuelve a `gmail-script` sin tocar código).
- **2026-12-28 (Refactor arquitectónico — modularización, paginación admin y catálogos unificados):**
  - **Modularización frontend:** `client/src/pages/AdminDashboard.tsx` (de 1.527 → **534 líneas**) dividido en 8 componentes en `client/src/components/admin/` (`PaginationBar`, `AdminBillingTab`, `AdminHiresTab`, `AdminCompaniesTab`, `AdminJobsTab`, `AdminUsersTab`, `AdminReportsTab`, `AdminSystemTab`); `client/src/pages/CompanyDashboard.tsx` (de 2.301 → **871 líneas**) dividido en 7 componentes en `client/src/components/company/` (`CompanyJobsTab`, `CompanyJobFormTab`, `CompanyAtsTab`, `CompanyTalentsTab`, `CompanyBillingTab`, `CompanyProfileTab`, `CompanyClosureModal`).
  - **Paginación en `GET /api/admin/overview`:** `server/src/routes/admin.js` ahora acepta `limit` (defecto `50`, acotado `1..200`), `page`, paginación independiente por sección (`hires_page`, `companies_page`, `jobs_page`, `reports_page`, `orders_page`, `consumption_page`, `users_page`) y búsqueda server-side `users_q` (`LIKE` → `ILIKE` en PG); `billing_stats` se calcula con agregados SQL exactos (`SUM(CASE WHEN ...)`) independientes de la página, `password_resets` queda limitado a `100` y la respuesta conserva todas las claves previas añadiendo `pagination`.
  - **Fuente única de `CATEGORIES` y `ZONES`:** creado `client/src/context/CatalogContext.tsx` (`CatalogProvider`, `useCatalog()`), envuelto en `client/src/App.tsx`, eliminado `CATEGORIES`/`ZONES` de `client/src/utils/format.ts`, y actualizados `AuthModal.tsx`, `CandidateDashboard.tsx`, `CompanyDashboard.tsx`, `HomePage.tsx` (eliminando fetch duplicado de `/api/jobs/meta`) y `SalariesPage.tsx`.
  - **Validación local:** `node --check server/src/routes/admin.js` OK, `npm --prefix client run build` (`tsc && vite build`) OK sin errores, y prueba smoke aislada con SQLite aprobada (`401`/`403`/default `limit=50`/paginación sin solapamiento/`billing_stats` exactos/`users_q`/clamp `999→200`).
- **2027-01-01 (Preselección y Terna de Candidatos en `/admin`):**
  - `server/src/routes/admin.js`: nuevos `GET /api/admin/talents/jobs` y `GET /api/admin/talents` (protegidos por `admin`, paginados, compatibilidad SQLite/PostgreSQL). Por defecto filtran estrictamente `profile_visibility = 1` (reportando `private_hidden_count`); `include_private=1` marca explícitamente `is_public: false`. Soporta filtros (`q`, `zone`, `min_exp`, `max_salary`, `availability`, `has_cv`) y ranking automático de afinidad reutilizando `computeMatchScore` tanto por `job_id` como por perfil urgente personalizado (`target_title`, `target_skills`, `target_exp`, `target_zone`, `target_salary`, `target_modality`).
  - `client/src/utils/shortlistPdfGenerator.ts`: generador ejecutivo de PDF de terna con import dinámico de `jspdf` (mantiene code-split), soportando modo completo (con nombre/teléfono/correo) o modo ciego (sin contacto directo).
  - `client/src/components/admin/AdminTalentsTab.tsx` + `client/src/pages/AdminDashboard.tsx`: nueva pestaña **Preselección** con modos *Perfil urgente*, *Por vacante* y *Solo filtros*, acceso a CV PDF (`GET /api/company/cvs/:filename`), WhatsApp rápido para consultar disponibilidad, bloqueo de exportación para perfiles privados, barra de terna con **Copiar resumen para WhatsApp** y **Descargar PDF de Terna**.
  - `client/src/pages/LegalPage.tsx`: actualizado texto de privacidad de `bcrypt` a `crypto.scrypt` para reflejar el hashing real en producción.
  - **Validación local:** `node --check server/src/routes/admin.js` OK, `npm --prefix client run build` OK (`tsc && vite build`, `jspdf` en chunk lazy separado), y prueba smoke aislada aprobada (`401`/`403`/ranking custom `90%`/privacidad por defecto/`include_private=1` marcado `is_public: false`/`job_id` ranking `99%`/`404` vacante inexistente).
- **2027-01-01 (3 anuncios gratis de bienvenida con correo verificado + RIF único + backfill a empresas existentes):**
  - `server/src/db.js`: migración idempotente `companies.welcome_credits_granted INTEGER DEFAULT 0`.
  - `server/src/utils/billing.js`: nueva configuración `free_jobs_on_signup` (defecto **`3`**, acotado `0..50`), helpers portables SQLite/PG `normalizeRif()`, `findDuplicateRifCompany()` y `runWelcomeCreditsBackfill()` (completado único hasta `target - vacantes_publicadas - créditos`, protegido por `platform_settings.welcome_credits_backfill_v1`).
  - `server/src/index.js`: ejecuta `runWelcomeCreditsBackfill()` una única vez al arrancar para completar hasta 3 anuncios a todas las empresas ya registradas con correo verificado (Opción B).
  - `server/src/routes/auth.js`: registro de empresa valida RIF único (`409` si ya existe normalizado) y arranca con `job_credits = 0`; `POST /api/auth/verify-email` otorga automáticamente los `free_jobs_on_signup` créditos al verificar el correo (con bloqueo si otro comercio con el mismo RIF ya reclamó bienvenida).
  - `server/src/routes/company.js`: `PUT /profile` valida RIF único (`409`), `POST /jobs` descuenta créditos de forma atómica (`WHERE id = ? AND job_credits > 0`) e informa cuántos anuncios quedan, manteniendo los **Destacados** siempre pagos; `GET /billing` añade `welcome_credits_granted` y `email_verified`.
  - `server/src/routes/admin.js`: `PATCH /companies/:id/verify` bloquea (`409`) verificar una segunda empresa con el mismo RIF normalizado; nuevo `POST /api/admin/billing/grant-welcome-backfill` para re-aplicar manualmente.
  - `client/src/`: campo **Gratis de bienvenida** y botón **Completar bienvenida a empresas verificadas** en `AdminBillingTab.tsx`/`AdminDashboard.tsx` (con banner de error inline si hay RIF duplicado), banner de activación/aviso en `EmailVerificationBanner.tsx` (evento `eh-company-credits-updated` escuchado en `CompanyDashboard.tsx`), y avisos claros de créditos/verificación en `CompanyBillingTab.tsx` y `CompanyJobFormTab.tsx`.
  - **Validación local:** `node --check` en los 6 archivos backend OK, `npm --prefix client run build` OK (`tsc && vite build`), y 12/12 aserciones en prueba smoke aislada con SQLite aprobadas (backfill idempotente en arranque, 0 créditos sin verificar correo, +3 al verificar, RIF duplicado bloqueado en registro/perfil/verificación, destacados pagos, 3 gratis → 4.° exige pago).
- **2027-01-01 (Vigencia de vacantes, filtro "Por renovar" en `/admin` y registro de empresa con RIF/bienvenida):**
  - `server/src/db.js`: migración idempotente `jobs.expires_at TEXT DEFAULT ''` (vacantes existentes con cadena vacía no se ven afectadas).
  - `server/src/utils/billing.js` + `server/src/index.js`: configuración `job_expiration_days` (defecto **`30`**, `0–365`, `0 = sin vencimiento`), `computeJobExpiresAt()` y `expireOutdatedJobs()` (al iniciar y cada hora con `.unref()`; pausa vacantes activas vencidas sin borrarlas).
  - `server/src/routes/jobs.js` + `client/src/context/CatalogContext.tsx`: `/api/jobs/meta` expone `free_jobs_on_signup` para el mensaje dinámico en `AuthModal.tsx`.
  - `server/src/routes/company.js` + `client/src/components/company/CompanyJobsTab.tsx` + `client/src/types.ts`: asigna `expires_at` al publicar vacantes activas y muestra insignia `Vence en X día(s)` / `Vencida`.
  - `server/src/routes/admin.js` + `client/src/components/admin/AdminBillingTab.tsx` + `client/src/pages/AdminDashboard.tsx`: refresca `expires_at` al aprobar una orden paga, añade campo **Vigencia anuncio (días)**, nuevo filtro server-side `consumption_filter=low_credits` (**Por renovar**) y mensaje WhatsApp prellenado para ofrecer Pack 5 / Destacada; `stats.low_credits_companies`.
  - `client/src/components/AuthModal.tsx`: aviso de bienvenida (`X anuncio(s) estándar gratis` al verificar correo) y **RIF obligatorio en UI** al registrar empresa (manteniendo tolerancia retroactiva en backend).
  - **Material comercial (fuera del repo):** actualizado `material-comercial/diptico-empresas-15x15/` con los ganchos **3 anuncios estándar GRATIS al verificar tu empresa** y **Preselección Exprés**.
  - **Validación local:** `node --check` en los 6 archivos backend OK, `npm --prefix client run build` OK (`tsc && vite build`), y prueba smoke aislada aprobada (`free_jobs_on_signup=3` en `/meta`, `job_expiration_days=30`, `consumption_filter=low_credits`, `expires_at` a ~30 días, `expireOutdatedJobs` pausa únicamente la vencida).
