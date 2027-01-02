import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api';

// Minimal initial fallback used strictly until /api/jobs/meta resolves (or if offline).
// Single source of truth remains CATEGORIES / ZONES in server/src/routes/jobs.js.
const FALLBACK_CATEGORIES = [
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

const FALLBACK_ZONES = [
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

export interface CatalogMetaStats {
  active_jobs: number;
  companies: number;
  candidates: number;
}

interface CatalogContextValue {
  categories: string[];
  zones: string[];
  stats: CatalogMetaStats;
  announcementBanner: string;
  freeJobsOnSignup: number;
  loading: boolean;
}

const CatalogContext = createContext<CatalogContextValue>({
  categories: FALLBACK_CATEGORIES,
  zones: FALLBACK_ZONES,
  stats: { active_jobs: 0, companies: 0, candidates: 0 },
  announcementBanner: '',
  freeJobsOnSignup: 3,
  loading: true,
});

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [categories, setCategories] = useState<string[]>(FALLBACK_CATEGORIES);
  const [zones, setZones] = useState<string[]>(FALLBACK_ZONES);
  const [stats, setStats] = useState<CatalogMetaStats>({
    active_jobs: 0,
    companies: 0,
    candidates: 0,
  });
  const [announcementBanner, setAnnouncementBanner] = useState('');
  const [freeJobsOnSignup, setFreeJobsOnSignup] = useState(3);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<{
      categories?: string[];
      zones?: string[];
      announcement_banner?: string;
      free_jobs_on_signup?: number;
      stats?: CatalogMetaStats;
    }>('/api/jobs/meta')
      .then((d) => {
        if (!active) return;
        if (Array.isArray(d.categories) && d.categories.length > 0) {
          setCategories(d.categories);
        }
        if (Array.isArray(d.zones) && d.zones.length > 0) {
          setZones(d.zones);
        }
        if (d.stats) {
          setStats(d.stats);
        }
        if (typeof d.free_jobs_on_signup === 'number') {
          setFreeJobsOnSignup(d.free_jobs_on_signup);
        }
        setAnnouncementBanner(d.announcement_banner || '');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <CatalogContext.Provider
      value={{ categories, zones, stats, announcementBanner, freeJobsOnSignup, loading }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  return useContext(CatalogContext);
}
