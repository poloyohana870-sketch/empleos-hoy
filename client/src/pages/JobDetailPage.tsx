import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, MapPin } from 'lucide-react';
import { apiRequest } from '../api';
import JobDetailPanel from '../components/JobDetailPanel';
import { useAuth } from '../context/AuthContext';
import { Job } from '../types';
import { formatSalary, timeAgoEs } from '../utils/format';

export default function JobDetailPage() {
  const { id } = useParams();
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
  const [similarJobs, setSimilarJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    apiRequest<{ job: Job; similar_jobs: Job[] }>(`/api/jobs/${id}`)
      .then((res) => {
        if (!active) return;
        setJob(res.job);
        setSimilarJobs(res.similar_jobs || []);
        document.title = `${res.job.title} — ${res.job.company.name} | Empleos Hoy`;
      })
      .catch(() => {
        if (!active) return;
        setJob(null);
        setSimilarJobs([]);
        setNotFound(true);
        document.title = 'Vacante no encontrada | Empleos Hoy';
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, authLoading, user?.id]);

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
      setJob((prev) => (prev && prev.id === jobId ? { ...prev, is_saved: res.saved } : prev));
    } catch {
      // ignore
    }
  };

  const handleApplied = (jobId: number) => {
    setJob((prev) =>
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

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0052cc] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Ver todas las ofertas en Guanare
        </Link>
      </div>

      {loading ? (
        <div className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : notFound || !job ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <Briefcase className="h-12 w-12 mx-auto text-slate-300" />
          <h1 className="font-display text-xl font-extrabold text-slate-900">
            Esta vacante ya no está disponible
          </h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Es posible que la empresa la haya cerrado o eliminado. Explora las demás oportunidades
            activas en Guanare y Portuguesa.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-5 py-2.5 text-xs font-bold text-white transition"
          >
            Buscar empleos disponibles
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <JobDetailPanel
              job={job}
              onApplied={handleApplied}
              onToggleSave={handleToggleSave}
            />
          </div>

          <aside className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-base font-extrabold text-slate-900">
              Vacantes similares
            </h2>
            {similarJobs.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500">
                No hay otras vacantes similares activas en este momento.
              </div>
            ) : (
              similarJobs.map((sim) => (
                <Link
                  key={sim.id}
                  to={`/empleos/${sim.id}`}
                  className="block rounded-2xl border border-slate-200 bg-white p-4 hover:border-[#0052cc] transition shadow-2xs"
                >
                  <h3 className="font-bold text-sm text-slate-900 leading-snug">{sim.title}</h3>
                  <p className="text-xs font-semibold text-[#0052cc] mt-0.5">{sim.company.name}</p>
                  <p className="text-xs text-slate-500 mt-1.5 inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {sim.zone} • {sim.modality}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-700 truncate">
                      {formatSalary(
                        sim.salary_min,
                        sim.salary_max,
                        sim.salary_currency,
                        sim.salary_period,
                        sim.show_salary
                      )}
                    </span>
                    <span className="text-slate-400 shrink-0">{timeAgoEs(sim.created_at)}</span>
                  </div>
                </Link>
              ))
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
