const { db } = require('../db');

const DEFAULT_SETTINGS = {
  require_payment_per_job: false,
  price_standard_job: 5,
  price_featured_job: 10,
  price_pack_5: 20,
  payment_instructions:
    'Pago Móvil: 0412-1548785 • Actualiza tus datos bancarios en Admin → Cobros y Planes | Binance Pay / Zelle / Efectivo en Guanare: coordina por WhatsApp.',
  billing_whatsapp: '584121548785',
  announcement_banner: '',
  site_logo_filename: '',
  site_logo_mode: 'icon',
};

async function getBillingSettings() {
  const rows = await db.queryAll('SELECT key, value FROM platform_settings');
  const map = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    require_payment_per_job: map.require_payment_per_job === 'true',
    price_standard_job: Number(map.price_standard_job ?? DEFAULT_SETTINGS.price_standard_job),
    price_featured_job: Number(map.price_featured_job ?? DEFAULT_SETTINGS.price_featured_job),
    price_pack_5: Number(map.price_pack_5 ?? DEFAULT_SETTINGS.price_pack_5),
    payment_instructions: map.payment_instructions ?? DEFAULT_SETTINGS.payment_instructions,
    billing_whatsapp: map.billing_whatsapp ?? DEFAULT_SETTINGS.billing_whatsapp,
    announcement_banner: map.announcement_banner ?? DEFAULT_SETTINGS.announcement_banner,
    site_logo_filename: map.site_logo_filename ?? DEFAULT_SETTINGS.site_logo_filename,
    site_logo_mode: map.site_logo_mode === 'full' ? 'full' : 'icon',
  };
}

async function saveBillingSettings(updates) {
  const allowed = [
    'require_payment_per_job',
    'price_standard_job',
    'price_featured_job',
    'price_pack_5',
    'payment_instructions',
    'billing_whatsapp',
    'announcement_banner',
    'site_logo_mode',
  ];

  for (const key of allowed) {
    if (updates[key] === undefined) continue;
    let val =
      key === 'require_payment_per_job' ? (updates[key] ? 'true' : 'false') : String(updates[key]);
    if (key === 'site_logo_mode') {
      val = val === 'full' ? 'full' : 'icon';
    }
    const existing = await db.queryOne('SELECT key FROM platform_settings WHERE key = ?', [key]);
    if (existing) {
      await db.execute('UPDATE platform_settings SET value = ? WHERE key = ?', [val, key]);
    } else {
      await db.execute('INSERT INTO platform_settings (key, value) VALUES (?, ?)', [key, val]);
    }
  }
  return getBillingSettings();
}

module.exports = {
  getBillingSettings,
  saveBillingSettings,
};
