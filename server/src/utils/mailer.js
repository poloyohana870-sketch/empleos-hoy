const nodemailer = require('nodemailer');

function getEmailDriver() {
  if (process.env.MAILJET_API_KEY && process.env.MAILJET_SECRET_KEY) return 'mailjet';
  if (process.env.GMAIL_WEBHOOK_URL) return 'gmail-script';
  if (process.env.BREVO_API_KEY) return 'brevo';
  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return 'smtp';
  return 'manual-whatsapp';
}

function isSmtpConfigured() {
  return getEmailDriver() !== 'manual-whatsapp';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildResetEmailContent({ fullName, code }) {
  const safeName = escapeHtml(fullName);
  const subject = 'Código de recuperación de contraseña — Empleos Hoy';
  const text = `Hola ${fullName || ''},\n\nTu código para restablecer tu contraseña en Empleos Hoy es: ${code}\n\nEste código es válido por 30 minutos. Si no solicitaste este cambio, puedes ignorar este mensaje.`;
  const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0d3878; margin-top: 0;">Empleos Hoy — Recuperación de contraseña</h2>
        <p>Hola <strong>${safeName}</strong>,</p>
        <p>Usa el siguiente código de verificación para restablecer tu contraseña:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #ff5a00; background: #f8fafc; padding: 14px; text-align: center; border-radius: 8px; margin: 16px 0;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b;">Válido durante 30 minutos. Si no solicitaste este código, ignora este correo.</p>
      </div>
    `;
  return { subject, text, html };
}

async function sendViaMailjet({ to, fullName, subject, text, html }) {
  const apiKey = (process.env.MAILJET_API_KEY || '').trim();
  const secretKey = (process.env.MAILJET_SECRET_KEY || '').trim();
  const senderEmail = (
    process.env.MAILJET_SENDER_EMAIL ||
    process.env.BREVO_SENDER_EMAIL ||
    process.env.SMTP_USER ||
    ''
  ).trim();
  if (!senderEmail) {
    throw new Error('Falta MAILJET_SENDER_EMAIL en las variables de entorno.');
  }

  const auth = Buffer.from(`${apiKey}:${secretKey}`).toString('base64');
  const res = await fetch('https://api.mailjet.com/v3.1/send', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      Messages: [
        {
          From: {
            Email: senderEmail,
            Name: process.env.EMAIL_FROM_NAME || 'Empleos Hoy',
          },
          To: [{ Email: to, Name: fullName || to }],
          Subject: subject,
          TextPart: text,
          HTMLPart: html,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Mailjet error (${res.status}): ${errBody}`);
  }
  const data = await res.json().catch(() => ({}));
  const firstMsg = data?.Messages?.[0];
  if (firstMsg && firstMsg.Status === 'error') {
    const errMsg = firstMsg.Errors?.[0]?.ErrorMessage || 'Error enviando correo con Mailjet.';
    throw new Error(errMsg);
  }
  return { sent: true, driver: 'mailjet' };
}

async function sendViaBrevo({ to, fullName, subject, text, html }) {
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || '').trim();
  if (!senderEmail) {
    throw new Error('Falta BREVO_SENDER_EMAIL en las variables de entorno.');
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': process.env.BREVO_API_KEY.trim(),
    },
    body: JSON.stringify({
      sender: {
        name: process.env.EMAIL_FROM_NAME || 'Empleos Hoy',
        email: senderEmail,
      },
      to: [{ email: to, name: fullName || to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Brevo error (${res.status}): ${errBody}`);
  }
  return { sent: true, driver: 'brevo' };
}

async function sendViaResend({ to, subject, text, html }) {
  const from = (process.env.RESEND_FROM || 'Empleos Hoy <onboarding@resend.dev>').trim();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Resend error (${res.status}): ${errBody}`);
  }
  return { sent: true, driver: 'resend' };
}

async function sendViaGmailWebhook({ to, subject, text, html }) {
  const url = (process.env.GMAIL_WEBHOOK_URL || '').trim();
  const secret = (process.env.GMAIL_WEBHOOK_SECRET || '').trim();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret,
      to,
      subject,
      text,
      html,
      fromName: process.env.EMAIL_FROM_NAME || 'Empleos Hoy',
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gmail Script error (${res.status}): ${errBody}`);
  }
  const data = await res.json().catch(() => ({}));
  if (data.status === 'error') {
    throw new Error(data.message || 'Error ejecutando Gmail Apps Script.');
  }
  return { sent: true, driver: 'gmail-script' };
}

function getSiteUrl() {
  return (process.env.PUBLIC_URL || 'https://empleos-hoy.onrender.com').replace(/\/+$/, '');
}

// Daily notification quota guard (leaves headroom inside Gmail Apps Script's 100/day free limit for password resets)
const DEFAULT_MAX_NOTIF_PER_DAY = Number(process.env.MAX_NOTIFICATION_EMAILS_PER_DAY || 60);
let notifQuota = { day: new Date().toISOString().slice(0, 10), count: 0 };

function canSendNotificationQuota() {
  const today = new Date().toISOString().slice(0, 10);
  if (notifQuota.day !== today) {
    notifQuota = { day: today, count: 0 };
  }
  return notifQuota.count < DEFAULT_MAX_NOTIF_PER_DAY;
}

function recordNotificationSent() {
  const today = new Date().toISOString().slice(0, 10);
  if (notifQuota.day !== today) {
    notifQuota = { day: today, count: 0 };
  }
  notifQuota.count += 1;
}

function getNotificationQuotaStatus() {
  const today = new Date().toISOString().slice(0, 10);
  if (notifQuota.day !== today) {
    return { day: today, sent: 0, limit: DEFAULT_MAX_NOTIF_PER_DAY };
  }
  return { day: notifQuota.day, sent: notifQuota.count, limit: DEFAULT_MAX_NOTIF_PER_DAY };
}

function buildEmailLayout({ title, bodyHtml, ctaLabel, ctaUrl }) {
  const safeTitle = escapeHtml(title);
  const safeCtaLabel = escapeHtml(ctaLabel || 'Abrir Empleos Hoy');
  const safeCtaUrl = escapeHtml(ctaUrl || getSiteUrl());
  return `
      <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 22px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
        <h2 style="color: #0d3878; margin-top: 0; font-size: 19px;">${safeTitle}</h2>
        ${bodyHtml}
        ${
          ctaUrl
            ? `<div style="margin: 20px 0 12px;">
                 <a href="${safeCtaUrl}" style="display: inline-block; background: #ff5a00; color: #ffffff; text-decoration: none; font-weight: bold; padding: 11px 20px; border-radius: 8px; font-size: 13px;">${safeCtaLabel}</a>
               </div>`
            : ''
        }
        <p style="font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 18px;">
          Empleos Hoy — Bolsa de empleo gratis para Guanare y Portuguesa.<br/>
          Nunca te pediremos dinero para postularte o asistir a una entrevista.
        </p>
      </div>
    `;
}

async function dispatchEmail({ to, fullName = '', subject, text, html }) {
  const driver = getEmailDriver();
  if (driver === 'manual-whatsapp') {
    return { sent: false, driver };
  }
  const content = { subject, text, html };

  if (driver === 'mailjet') {
    return sendViaMailjet({ to, fullName, ...content });
  }
  if (driver === 'gmail-script') {
    return sendViaGmailWebhook({ to, ...content });
  }
  if (driver === 'brevo') {
    return sendViaBrevo({ to, fullName, ...content });
  }
  if (driver === 'resend') {
    return sendViaResend({ to, ...content });
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from = process.env.SMTP_FROM || `"Empleos Hoy" <${process.env.SMTP_USER}>`;
  await transporter.sendMail({
    from,
    to,
    ...content,
  });

  return { sent: true, driver: 'smtp' };
}

async function sendPasswordResetEmail({ to, fullName, code }) {
  const content = buildResetEmailContent({ fullName, code });
  return dispatchEmail({ to, fullName, ...content });
}

async function sendEmailVerificationEmail({ to, fullName, code }) {
  const subject = 'Verifica tu correo electrónico — Empleos Hoy';
  const text = `Hola ${fullName || ''},\n\nTu código para verificar tu correo en Empleos Hoy es: ${code}\n\nEste código es válido por 24 horas.`;
  const html = buildEmailLayout({
    title: 'Verifica tu correo electrónico',
    bodyHtml: `
      <p>Hola <strong>${escapeHtml(fullName)}</strong>,</p>
      <p>Gracias por registrarte en Empleos Hoy. Usa este código de 6 dígitos para confirmar tu correo:</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0d3878; background: #f8fafc; padding: 14px; text-align: center; border-radius: 8px; margin: 16px 0; border: 1px solid #e2e8f0;">
        ${escapeHtml(code)}
      </div>
      <p style="font-size: 12px; color: #64748b;">Válido durante 24 horas. Si no creaste esta cuenta, puedes ignorar este mensaje.</p>
    `,
    ctaLabel: 'Ir a Empleos Hoy',
    ctaUrl: getSiteUrl(),
  });
  return dispatchEmail({ to, fullName, subject, text, html });
}

async function sendNotificationEmail({ to, fullName, subject, text, html }) {
  if (!to || getEmailDriver() === 'manual-whatsapp') {
    return { sent: false, skipped: 'not_configured' };
  }
  if (!canSendNotificationQuota()) {
    return { sent: false, skipped: 'daily_quota' };
  }
  // Reserve quota before async send so concurrent triggers don't overshoot
  recordNotificationSent();
  try {
    return await dispatchEmail({ to, fullName, subject, text, html });
  } catch (err) {
    console.error('Error enviando notificación por correo:', err.message);
    return { sent: false, error: err.message };
  }
}

const NOTIFY_STATUS_LABELS = {
  entrevista: { label: 'Entrevista', headline: '¡Te seleccionaron para entrevista!' },
  finalista: { label: 'Finalista', headline: '¡Eres finalista del proceso!' },
  contratado: { label: 'Contratado', headline: '¡Felicidades, fuiste contratado!' },
};

async function sendApplicationStatusEmail({ to, fullName, jobTitle, companyName, status, feedback }) {
  const meta = NOTIFY_STATUS_LABELS[status];
  if (!meta) return { sent: false, skipped: 'status_not_notifiable' };

  const url = `${getSiteUrl()}/candidato?tab=postulaciones`;
  const subject = `${meta.headline} — ${jobTitle} | Empleos Hoy`;
  const feedbackBlock = feedback
    ? `<p style="background: #f8fafc; border-left: 3px solid #0052cc; padding: 10px 12px; font-size: 13px;"><strong>Mensaje de la empresa:</strong><br/>${escapeHtml(feedback)}</p>`
    : '';
  const text = `Hola ${fullName || ''},\n\nTu postulación para "${jobTitle}" en ${companyName} avanzó a la etapa: ${meta.label}.\n${feedback ? `\nMensaje de la empresa: ${feedback}\n` : ''}\nRevisa los detalles en: ${url}`;
  const html = buildEmailLayout({
    title: meta.headline,
    bodyHtml: `
      <p>Hola <strong>${escapeHtml(fullName)}</strong>,</p>
      <p>Tu postulación para <strong>${escapeHtml(jobTitle)}</strong> en <strong>${escapeHtml(companyName)}</strong> avanzó a la etapa:</p>
      <p style="display: inline-block; background: #eff6ff; color: #0d3878; font-weight: bold; padding: 6px 14px; border-radius: 999px; font-size: 13px;">${escapeHtml(meta.label)}</p>
      ${feedbackBlock}
    `,
    ctaLabel: 'Ver mi postulación',
    ctaUrl: url,
  });
  return sendNotificationEmail({ to, fullName, subject, text, html });
}

async function sendNewMessageEmail({ to, recipientName, senderName, jobTitle, preview, targetPath }) {
  const url = `${getSiteUrl()}${targetPath || '/candidato?tab=postulaciones'}`;
  const shortPreview = String(preview || '').slice(0, 220);
  const subject = `Nuevo mensaje de ${senderName} — ${jobTitle} | Empleos Hoy`;
  const text = `Hola ${recipientName || ''},\n\n${senderName} te escribió sobre la vacante "${jobTitle}":\n"${shortPreview}"\n\nResponde aquí: ${url}`;
  const html = buildEmailLayout({
    title: 'Tienes un nuevo mensaje',
    bodyHtml: `
      <p>Hola <strong>${escapeHtml(recipientName)}</strong>,</p>
      <p><strong>${escapeHtml(senderName)}</strong> te envió un mensaje sobre la vacante <strong>${escapeHtml(jobTitle)}</strong>:</p>
      <p style="background: #f8fafc; border-left: 3px solid #ff5a00; padding: 10px 12px; font-size: 13px;">“${escapeHtml(shortPreview)}”</p>
    `,
    ctaLabel: 'Responder mensaje',
    ctaUrl: url,
  });
  return sendNotificationEmail({ to, fullName: recipientName, subject, text, html });
}

async function sendJobAlertMatchEmail({ to, fullName, job }) {
  const url = `${getSiteUrl()}/empleos/${job.id}`;
  const subject = `Nueva vacante para ti: ${job.title} | Empleos Hoy`;
  const text = `Hola ${fullName || ''},\n\nSe publicó una vacante que coincide con tu alerta:\n${job.title} — ${job.company_name}\n${job.zone} • ${job.modality}\n\nVer y postularte: ${url}`;
  const html = buildEmailLayout({
    title: 'Nueva vacante que coincide contigo',
    bodyHtml: `
      <p>Hola <strong>${escapeHtml(fullName)}</strong>,</p>
      <p>Se publicó una nueva oportunidad que coincide con tu alerta de empleo:</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 13px;">
        <div style="font-weight: bold; color: #0d3878; font-size: 15px;">${escapeHtml(job.title)}</div>
        <div style="color: #0052cc; font-weight: bold; margin-top: 2px;">${escapeHtml(job.company_name)}</div>
        <div style="color: #475569; margin-top: 4px;">${escapeHtml(job.zone)} • ${escapeHtml(job.modality)} • ${escapeHtml(job.contract_type)}</div>
      </div>
    `,
    ctaLabel: 'Ver vacante',
    ctaUrl: url,
  });
  return sendNotificationEmail({ to, fullName, subject, text, html });
}

module.exports = {
  getEmailDriver,
  isSmtpConfigured,
  getNotificationQuotaStatus,
  sendPasswordResetEmail,
  sendEmailVerificationEmail,
  sendApplicationStatusEmail,
  sendNewMessageEmail,
  sendJobAlertMatchEmail,
};
