import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Bell,
  Briefcase,
  Building2,
  DollarSign,
  Flame,
  MapPin,
  Megaphone,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api';
import JobCard from '../components/JobCard';
import JobDetailPanel from '../components/JobDetailPanel';
import { useAuth } from '../context/AuthContext';
import { Job } from '../types';
import { CATEGORIES, ZONES } from '../utils/format';

export default function HomePage() {
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get('q') || '');
  const [zone, setZone] = useState(searchParams.get('zone') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [modality, setModality] = useState(searchParams.get('modality') || '');
  const [contractType, setContractType] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [days, setDays] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [withSalaryOnly, setWithSalaryOnly] = useState(false);
  const [sort, setSort] = useState('recent');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [stats, setStats] = useState({ active_jobs: 0, companies: 0, candidates: 0 });
  const [announcementBanner, setAnnouncementBanner] = useState('');
  const [alertSavedMsg, setAlertSavedMsg] = useState('');

  useEffect(() => {
    apiRequest<{
      announcement_banner?: string;
      stats: { active_jobs: number; companies: number; candidates: number };
    }>('/api/jobs/meta')
      .then((d) => {
        setStats(d.stats);
        setAnnouncementBanner(d.announcement_banner || '');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 320);
    return () => clearTimeout(timer);
  }, [q]);

  const fetchJobs = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
      if (zone) params.set('zone', zone);
      if (category) params.set('category', category);
      if (modality) params.set('modality', modality);
      if (contractType) params.set('contract_type', contractType);
      if (experienceLevel) params.set('experience_level', experienceLevel);
      if (days) params.set('days', days);
      if (salaryMin) params.set('salary_min', salaryMin);
      if (urgentOnly) params.set('urgent', '1');
      if (verifiedOnly) params.set('verified', '1');
      if (withSalaryOnly) params.set('with_salary', '1');
      params.set('sort', sort);
      params.set('page', String(page));

      const data = await apiRequest<{ jobs: Job[]; total: number; page: number; pages: number }>(
        `/api/jobs?${params.toString()}`
      );
      setJobs(data.jobs);
      setTotal(data.total);
      setPages(data.pages);
      setSelectedJob((prev) => {
        if (!data.jobs.length) return null;
        if (prev) {
          const updated = data.jobs.find((j) => j.id === prev.id);
          if (updated) return updated;
        }
        return data.jobs[0];
      });
    } finally {
      setLoading(false);
    }
  }, [
    authLoading,
    debouncedQ,
    zone,
    category,
    modality,
    contractType,
    experienceLevel,
    days,
    salaryMin,
    urgentOnly,
    verifiedOnly,
    withSalaryOnly,
    sort,
    page,
    user?.id,
  ]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setDebouncedQ(q);
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (zone) next.set('zone', zone);
    if (category) next.set('category', category);
    setSearchParams(next);
  };

  const handleToggleSave = async (jobId: number) => {
    if (!user) {
      openAuthModal('login', 'candidate');
      return;
    }
    if (user.role !== 'candidate') return;
    try {
      const res = await apiRequest<{ saved: boolean }>(`/api/jobs/${jobId}/save`, {
        method: 'POST',
      });
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, is_saved: res.saved } : j)));
      setSelectedJob((prev) => (prev && prev.id === jobId ? { ...prev, is_saved: res.saved } : prev));
    } catch {
      // ignore
    }
  };

  const handleApplied = (jobId: number) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              has_applied: true,
              application_status: 'postulado',
              applicants_count: j.applicants_count + 1,
            }
          : j
      )
    );
    setSelectedJob((prev) =>
      prev && prev.id === jobId
        ? {
            ...prev,
            has_applied: true,
            application_status: 'postulado',
            applicants_count: prev.applicants_count + 1,
          }
        : prev
    );
  };

  const handleCreateAlert = async () => {
    if (!user) {
      openAuthModal('login', 'candidate');
      return;
    }
    if (user.role !== 'candidate') return;
    try {
      await apiRequest('/api/candidate/alerts', {
        method: 'POST',
        body: JSON.stringify({
          query: q,
          category,
          zone,
          modality,
        }),
      });
      setAlertSavedMsg('¡Alerta de empleo guardada en tu perfil!');
      setTimeout(() => setAlertSavedMsg(''), 3500);
    } catch (err: any) {
      setAlertSavedMsg(err.message);
      setTimeout(() => setAlertSavedMsg(''), 3500);
    }
  };

  const clearFilters = () => {
    setQ('');
    setDebouncedQ('');
    setZone('');
    setCategory('');
    setModality('');
    setContractType('');
    setExperienceLevel('');
    setDays('');
    setSalaryMin('');
    setUrgentOnly(false);
    setVerifiedOnly(false);
    setWithSalaryOnly(false);
    setPage(1);
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(
    q ||
      zone ||
      category ||
      modality ||
      contractType ||
      experienceLevel ||
      days ||
      salaryMin ||
      urgentOnly ||
      verifiedOnly ||
      withSalaryOnly
  );

  return (
    <div>
      {announcementBanner && (
        <div className="bg-[#ff5a00] text-white text-xs sm:text-sm font-semibold py-2 px-4 text-center flex items-center justify-center gap-2">
          <Megaphone className="h-4 w-4 shrink-0" />
          <span>{announcementBanner}</span>
        </div>
      )}

      {/* Hero Computrabajo-style Search Banner */}
      <section className="ct-gradient text-white py-8 sm:py-10 border-b border-blue-900/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100 mb-3">
              <MapPin className="h-3.5 w-3.5 text-[#ff7a33]" />
              Portal laboral líder en Guanare y Portuguesa
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
              Encuentra tu próximo empleo en Guanare hoy
            </h1>
            <p className="mt-2 text-sm sm:text-base text-blue-100/90">
              Conecta directamente con empresas verificadas de la región. Crea tu CV profesional en
              PDF, mide tu % de compatibilidad y chatea directo con reclutadores.
            </p>
          </div>

          {/* Dual Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-6 rounded-2xl bg-white p-2 shadow-xl flex flex-col md:flex-row gap-2"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 md:bg-transparent">
              <Search className="h-5 w-5 text-[#0052cc] shrink-0" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cargo, habilidad o empresa (ej. Analista, Cajero, Fibra)"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="hidden md:block w-px bg-slate-200 my-1.5" />

            <div className="flex md:w-64 items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 md:bg-transparent">
              <MapPin className="h-5 w-5 text-[#ff5a00] shrink-0" />
              <select
                value={zone}
                onChange={(e) => {
                  setZone(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-transparent text-sm text-slate-800 focus:outline-none"
              >
                <option value="">Todo Guanare y Portuguesa</option>
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-7 py-3 text-sm font-extrabold text-white shadow-sm transition shrink-0"
            >
              Buscar empleos
            </button>
          </form>

          {/* Quick Category Pills & Stats */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-blue-200 mr-1">Áreas populares:</span>
              {CATEGORIES.slice(0, 6).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(category === cat ? '' : cat);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    category === cat
                      ? 'bg-[#ff5a00] text-white'
                      : 'bg-white/10 text-blue-50 hover:bg-white/20'
                  }`}
                >
                  {cat.split(' y ')[0]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-blue-100">
              <span className="flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5 text-[#ff8d4d]" />
                {stats.active_jobs} vacantes activas
              </span>
              <span className="flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5 text-[#ff8d4d]" />
                {stats.companies} empresas
              </span>
              <span className="hidden sm:flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-[#ff8d4d]" />
                {stats.candidates} postulantes
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 mr-1">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filtros:
            </span>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0052cc] focus:outline-none"
            >
              <option value="">Todas las áreas</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={modality}
              onChange={(e) => {
                setModality(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="">Modalidad</option>
              <option value="Presencial">Presencial</option>
              <option value="Híbrido">Híbrido</option>
              <option value="Remoto">Remoto</option>
            </select>

            <select
              value={contractType}
              onChange={(e) => {
                setContractType(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="">Tipo de contrato</option>
              <option value="Tiempo completo">Tiempo completo</option>
              <option value="Medio tiempo">Medio tiempo</option>
              <option value="Por contrato">Por contrato</option>
              <option value="Pasantía">Pasantía</option>
            </select>

            <select
              value={experienceLevel}
              onChange={(e) => {
                setExperienceLevel(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="">Experiencia</option>
              <option value="Sin experiencia / Junior">Sin experiencia / Junior</option>
              <option value="1-2 años">1-2 años</option>
              <option value="2-3 años">2-3 años</option>
              <option value="3-5 años">3-5 años</option>
              <option value="+5 años">+5 años</option>
            </select>

            <select
              value={days}
              onChange={(e) => {
                setDays(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="">Fecha de publicación</option>
              <option value="1">Últimas 24 horas</option>
              <option value="3">Últimos 3 días</option>
              <option value="7">Última semana</option>
              <option value="30">Último mes</option>
            </select>

            <select
              value={salaryMin}
              onChange={(e) => {
                setSalaryMin(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="">Salario mínimo</option>
              <option value="200">Desde $200</option>
              <option value="300">Desde $300</option>
              <option value="450">Desde $450</option>
              <option value="600">Desde $600</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setUrgentOnly((v) => !v);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                urgentOnly
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Urgentes
            </button>

            <button
              type="button"
              onClick={() => {
                setVerifiedOnly((v) => !v);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                verifiedOnly
                  ? 'border-blue-300 bg-blue-50 text-[#0052cc]'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              Verificadas
            </button>

            <button
              type="button"
              onClick={() => {
                setWithSalaryOnly((v) => !v);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                withSalaryOnly
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <DollarSign className="h-3.5 w-3.5" />
              Con salario
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-50"
              >
                <X className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}

            <div className="ml-auto flex items-center gap-2">
              {user?.role === 'candidate' && hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleCreateAlert}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-100 transition"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Crear alerta
                </button>
              )}
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="recent">Más recientes</option>
                <option value="salary">Mayor salario</option>
                {user?.role === 'candidate' && (
                  <option value="match">Mayor afinidad (% Match)</option>
                )}
              </select>
            </div>
          </div>
          {alertSavedMsg && (
            <div className="mt-2 text-xs font-semibold text-emerald-700">{alertSavedMsg}</div>
          )}
        </div>
      </section>

      {/* Main Split-View Job Board */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-700">
            <span className="font-extrabold text-[#0d3878]">{total}</span>{' '}
            {total === 1 ? 'oferta de empleo' : 'ofertas de empleo'}{' '}
            {zone ? `en ${zone}` : 'en Guanare y Portuguesa'}
          </p>
          {loading && jobs.length > 0 && (
            <span className="text-xs font-semibold text-[#0052cc] animate-pulse">
              Actualizando resultados...
            </span>
          )}
        </div>

        {loading && jobs.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
            <div className="hidden lg:block lg:col-span-7 h-[520px] rounded-2xl bg-white border border-slate-200 animate-pulse" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Briefcase className="h-12 w-12 mx-auto text-slate-300 mb-3" />
            <h2 className="font-display text-lg font-bold text-slate-800">
              No encontramos vacantes con esos filtros
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Intenta ampliar la zona o limpiar los filtros actuales para ver más oportunidades en Guanare.
            </p>
            <button
              onClick={clearFilters}
              className="mt-4 rounded-xl bg-[#0052cc] px-5 py-2.5 text-xs font-bold text-white"
            >
              Ver todas las ofertas
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left List */}
            <div className="lg:col-span-5 space-y-3">
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  selected={selectedJob?.id === job.id}
                  onSelect={(j) => {
                    setSelectedJob(j);
                    setMobileDetailOpen(true);
                  }}
                  onToggleSave={handleToggleSave}
                />
              ))}

              {pages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-3">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <span className="text-xs font-semibold text-slate-600">
                    Página {page} de {pages}
                  </span>
                  <button
                    disabled={page >= pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </div>

            {/* Right Sticky Detail Panel (Desktop) */}
            <div className="hidden lg:block lg:col-span-7 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto ct-scrollbar rounded-2xl">
              <JobDetailPanel
                job={selectedJob}
                onApplied={handleApplied}
                onToggleSave={handleToggleSave}
              />
            </div>
          </div>
        )}
      </main>

      {/* Mobile Detail Drawer */}
      {mobileDetailOpen && selectedJob && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-900/60 overflow-y-auto p-3">
          <div className="mx-auto max-w-2xl my-4">
            <JobDetailPanel
              job={selectedJob}
              onApplied={handleApplied}
              onToggleSave={handleToggleSave}
              onCloseMobile={() => setMobileDetailOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
