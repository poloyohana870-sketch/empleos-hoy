# Empleos Hoy — Bolsa de Empleo 100% Gratis (Guanare y Portuguesa)

Plataforma web completa de empleo estilo **Computrabajo**, diseñada para **Guanare y el estado Portuguesa** bajo la marca **Empleos Hoy**, 100% gratuita para candidatos y empresas, con soporte dual para **SQLite** (local) y **PostgreSQL** (`DATABASE_URL` en producción).

## Funcionalidades principales
- **Buscador inteligente y vista dividida**: búsqueda por cargo/habilidad, zona de Guanare, área, modalidad, contrato, fecha, salario mínimo y urgentes.
- **% de Compatibilidad (Match)**: afinidad automática entre la Hoja de Vida del candidato y cada vacante.
- **Explorador de Salarios (`/salarios`)**: promedios, mínimos y máximos reales por área, zona y experiencia.
- **Generador de CV en PDF con 1 clic**: descarga instantánea de Hoja de Vida profesional en PDF o carga de PDF propio (persistido dentro de la propia base de datos `cv_files` para no perder archivos en servidores gratuitos).
- **Seguimiento de Postulaciones + Chat directo**: pipeline visual (`Postulado` → `CV Visto` → `En Proceso` → `Entrevista` → `Finalista` / `Contratado`) con mensajería interna y contacto por WhatsApp.
- **Panel de Empresas (Mini-ATS) y Moderación**: publicación gratuita de vacantes, preguntas filtro, buscador de CVs, reseñas de empresas y verificación oficial.

---

## Arquitectura gratuita recomendada (Listo para escalar)

| Componente | Servicio Gratuito Elegido | Por qué es el mejor para empezar |
|---|---|---|
| **Base de Datos (PostgreSQL)** | **Neon** (`neon.tech` - Plan Free) | **1 GB** de datos puros (equivale a cientos de miles de vacantes, empresas y postulaciones), no se borra por inactividad y escala con 1 clic. |
| **Almacenamiento de CVs (PDF)** | **Cloudflare R2** (`dash.cloudflare.com` - Plan Free) | **10 GB gratis al mes** con descargas ilimitadas sin costo de ancho de banda, liberando a Neon para guardar solo texto. Si no se configura, guarda automáticamente en la base de datos. |
| **Servidor Web (Frontend + API)** | **Render** (`render.com` - Plan Free) o **Koyeb** (`koyeb.com`) | Despliegue directo desde GitHub usando el `Dockerfile` incluido, HTTPS automático gratuito y soporte para escalar RAM/CPU en el futuro. |

---

## Guía Paso a Paso: Subirlo GRATIS a Internet

### Paso 1: Crear tu base de datos PostgreSQL gratis en Neon
1. Entra a **https://neon.tech** y regístrate gratis (puedes usar tu cuenta de GitHub o Google).
2. Crea un proyecto llamado `empleos-hoy` (región recomendada: **US East** por cercanía y menor latencia desde Venezuela).
3. Copia la cadena de conexión **`Connection string`** (comienza por `postgresql://...`). Guárdala, esa será tu variable `DATABASE_URL`.

### Paso 2: Subir el proyecto a tu GitHub
Abre una terminal en la carpeta `empleos-guanare` y ejecuta:
```bash
git init
git add .
git commit -m "Empleos Hoy - listo para produccion"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/empleos-hoy.git
git push -u origin main
```

### Paso 3A: Publicar gratis en Koyeb (Recomendado)
1. Entra a **https://app.koyeb.com** e inicia sesión con GitHub.
2. Haz clic en **Create Web Service → GitHub** y selecciona tu repositorio `empleos-hoy`.
3. En **Builder**, selecciona **Dockerfile** (si subiste la carpeta padre, coloca `empleos-guanare` como *Work directory*).
4. Elige la instancia **Free (0 USD/mes)**.
5. En **Environment variables**, agrega:
   - `PORT` = `4000`
   - `JWT_SECRET` = *(escribe una frase secreta larga y única)*
   - `CORS_ORIGIN` = `*`
   - `DATABASE_URL` = *(pega aquí tu URL de Neon del Paso 1)*
6. En **Exposed ports**, asegúrate de que el puerto sea `4000` (HTTP) y **Healthcheck** en `/api/health`.
7. Haz clic en **Deploy**. En ~3 minutos te dará tu enlace público `https://...koyeb.app` listo para compartir en Guanare.

### Paso 3B: Alternativa gratuita en Render (`render.yaml` incluido)
1. Entra a **https://dashboard.render.com** con GitHub.
2. Haz clic en **New + → Web Service** (o **Blueprint** para detectar `render.yaml`), elige el plan **Free** con Docker.
3. Añade las mismas variables (`JWT_SECRET` y `DATABASE_URL` de Neon) y despliega.

---

## Cómo ejecutar en local
```powershell
cd empleos-guanare/client
npm install
npm run build

cd ../server
npm install
npm start
```
Abre **http://localhost:4000**.

## Cuentas de demostración (contraseña: `Guanare2026!`)
- **Candidato:** `candidato@empleoshoy.com`
- **Empresa:** `empresa@empleoshoy.com`
- **Administrador:** `admin@empleoshoy.com`
