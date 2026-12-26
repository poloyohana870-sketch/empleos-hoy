const nodemailer = require('nodemailer');

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function sendPasswordResetEmail({ to, fullName, code }) {
  if (!isSmtpConfigured()) {
    return { sent: false };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true' || Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from = process.env.SMTP_FROM || `"Empleos Hoy" <${process.env.SMTP_USER}>`;
  await transporter.sendMail({
    from,
    to,
    subject: 'Código de recuperación de contraseña — Empleos Hoy',
    text: `Hola ${fullName || ''},\n\nTu código para restablecer tu contraseña en Empleos Hoy es: ${code}\n\nEste código es válido por 30 minutos. Si no solicitaste este cambio, puedes ignorar este mensaje.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0d3878; margin-top: 0;">Empleos Hoy — Recuperación de contraseña</h2>
        <p>Hola <strong>${fullName || ''}</strong>,</p>
        <p>Usa el siguiente código de verificación para restablecer tu contraseña:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #ff5a00; background: #f8fafc; padding: 14px; text-align: center; border-radius: 8px; margin: 16px 0;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b;">Válido durante 30 minutos. Si no solicitaste este código, ignora este correo.</p>
      </div>
    `,
  });

  return { sent: true };
}

module.exports = {
  isSmtpConfigured,
  sendPasswordResetEmail,
};
