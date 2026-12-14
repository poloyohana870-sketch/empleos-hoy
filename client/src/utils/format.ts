import { ApplicationStatus } from '../types';

export function timeAgoEs(dateStr: string): string {
  if (!dateStr) return '';
  const iso = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return dateStr;

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 5) return 'Hace un momento';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 30) return `Hace ${diffDays} días`;
  return date.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' });
}

export function formatSalary(
  min: number,
  max: number,
  currency = 'USD',
  period = 'Mensual',
  show = true
): string {
  if (!show || (!min && !max)) return 'Salario a convenir';
  const symbol = currency === 'USD' ? '$' : 'Bs.';
  if (min && max && min !== max) {
    return `${symbol}${min} - ${symbol}${max} ${currency} / ${period.toLowerCase()}`;
  }
  const val = max || min;
  return `${symbol}${val} ${currency} / ${period.toLowerCase()}`;
}

export function getInitials(name: string): string {
  if (!name) return 'EG';
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export const APPLICATION_STATUS_META: Record<
  ApplicationStatus,
  { label: string; color: string; step: number; description: string }
> = {
  postulado: {
    label: 'Postulado',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    step: 1,
    description: 'Tu hoja de vida fue enviada a la empresa.',
  },
  cv_visto: {
    label: 'CV Visto',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    step: 2,
    description: 'El reclutador abrió y revisó tu perfil profesional.',
  },
  en_proceso: {
    label: 'En Proceso',
    color: 'bg-amber-50 text-amber-800 border-amber-200',
    step: 3,
    description: 'Tu perfil está siendo evaluado para avanzar.',
  },
  entrevista: {
    label: 'Entrevista',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    step: 4,
    description: '¡La empresa te consideró para entrevista!',
  },
  finalista: {
    label: 'Finalista',
    color: 'bg-teal-50 text-teal-700 border-teal-200',
    step: 5,
    description: 'Estás entre los candidatos finalistas del proceso.',
  },
  contratado: {
    label: 'Contratado',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    step: 6,
    description: '¡Felicidades! Fuiste seleccionado para el puesto.',
  },
  no_seleccionado: {
    label: 'Proceso cerrado',
    color: 'bg-slate-100 text-slate-600 border-slate-200',
    step: 0,
    description: 'La empresa continuó con otros perfiles en esta ocasión.',
  },
};

export const CATEGORIES = [
  'Comercio y Ventas',
  'Agroindustria y Campo',
  'Administración y Contabilidad',
  'Atención al Cliente y Call Center',
  'Logística, Transporte y Almacén',
  'Salud y Farmacia',
  'Tecnología e Informática',
  'Educación y Docencia',
  'Gastronomía, Turismo y Hotelería',
  'Construcción, Mantenimiento y Oficios',
];

export const ZONES = [
  'Centro de Guanare',
  'Mesa de Cavacas',
  'Los Cortijos',
  'La Colonia',
  'Barrio Cementerio / El Progreso',
  'Zona Industrial de Guanare',
  'Biscucuy / Sucre',
  'Acarigua / Araure',
  'Remoto (Venezuela)',
];
