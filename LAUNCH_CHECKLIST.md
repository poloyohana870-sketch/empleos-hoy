# Checklist de Lanzamiento — Empleos Hoy (Guanare y Portuguesa)

Usa esta lista antes de anunciar **Empleos Hoy** masivamente en grupos de WhatsApp, Instagram y comercios de Guanare.

---

## 1. Infraestructura y Producción
- [x] Servicio desplegado en Render con Docker (`/api/health` → `ok`).
- [x] Base de datos **Neon PostgreSQL** conectada (`database: postgresql`).
- [x] **Cloudflare R2** activo para CVs y logos de empresa (`storage: cloudflare-r2`).
- [x] **Google Apps Script (`gmail-script`)** activo para recuperación, verificación de correo y notificaciones (`email: gmail-script`).
- [x] UptimeRobot configurado para mantener el servidor activo.
- [ ] Confirmar en **Render → Environment** que `JWT_SECRET` es una clave larga aleatoria y que `PUBLIC_URL=https://empleos-hoy.onrender.com` (o tu dominio propio).

## 2. Seguridad y Cuentas Demo
- [x] Contraseña de `admin@empleoshoy.com` rotada en producción.
- [ ] Cuando estés listo para reemplazar las vacantes de ejemplo por vacantes reales, haz primero una vista previa **sin borrar nada**:
  ```bash
  cd server
  DATABASE_URL="tu-url-de-neon" node src/cleanup_demo.js
  ```
- [ ] Si el resumen coincide (y confirma que conserva `admin@empleoshoy.com`), ejecuta:
  ```bash
  DATABASE_URL="tu-url-de-neon" node src/cleanup_demo.js --confirm
  ```
  > Nota: Si aún no vas a borrarlas porque ayudan a mostrar cómo se ve el portal, cambia mientras tanto las contraseñas de `empresa@empleoshoy.com` y `candidato@empleoshoy.com`.
- [ ] Revisa periódicamente el panel `/admin` → **Reportes** y verifica empresas reales (sello azul + desbloqueo de contacto en buscador de talentos).

## 3. Verificación Funcional Rápida (End-to-End)
- [ ] Registrar una cuenta de prueba y confirmar que llega el correo de **verificación de 6 dígitos** y el banner desaparece al verificar.
- [ ] Subir un **logo real** (PNG/JPG/WebP) desde **Panel Empresa → Perfil de Empresa** y comprobar que se ve en `/`, `/empleos/:id` y `/empresas`.
- [ ] Comprobar que una empresa **no verificada** ve el candado en **Buscador de Talentos** (sin correo/teléfono), y que al verificarla en `/admin` se desbloquea.
- [ ] Avanzar una postulación de prueba a **Entrevista** y verificar que llega el correo automático al candidato.
- [ ] Compartir `https://empleos-hoy.onrender.com/empleos/<id>` por WhatsApp y revisar la tarjeta de vista previa (`og-image.png`, título, empresa y salario).

## 4. Difusión y SEO
- [ ] Dar de alta `https://empleos-hoy.onrender.com/sitemap.xml` en **Google Search Console**.
- [ ] Conseguir al menos **5–10 vacantes reales** de comercios/empresas conocidas de Guanare antes de la campaña fuerte en redes.
- [ ] Actualizar `client/public/robots.txt`, `sitemap.xml` y `PUBLIC_URL` si más adelante conectas un dominio propio (ej. `empleoshoy.com`).
