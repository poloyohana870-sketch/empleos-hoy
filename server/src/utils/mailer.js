const nodemailer = require('nodemailer');

function getEmailDriver() {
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

async function sendPasswordResetEmail({ to, fullName, code }) {
  const driver = getEmailDriver();
  if (driver === 'manual-whatsapp') {
    return { sent: false, driver };
  }

  const content = buildResetEmailContent({ fullName, code });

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

module.exports = {
  getEmailDriver,
  isSmtpConfigured,
  sendPasswordResetEmail,
};
