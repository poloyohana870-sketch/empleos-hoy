export const BRAND = {
  name: 'Empleos Hoy',
  shortFirst: 'empleos',
  shortSecond: 'hoy',
  region: 'Guanare y Portuguesa',
  tagline: 'Conectamos el talento de Guanare y Portuguesa con empresas verificadas y oportunidades reales.',
  officialWhatsapp: import.meta.env.VITE_OFFICIAL_WHATSAPP || '584145550000',
  officialEmail: 'contacto@empleoshoy.com',
  primaryColor: '#0d3878',
  accentColor: '#ff5a00',
};

export function getOfficialWhatsappUrl(message?: string) {
  const cleanPhone = BRAND.officialWhatsapp.replace(/[^\d]/g, '');
  const text = encodeURIComponent(
    message || 'Hola equipo de Empleos Hoy, necesito información sobre el portal laboral.'
  );
  return `https://wa.me/${cleanPhone}?text=${text}`;
}
