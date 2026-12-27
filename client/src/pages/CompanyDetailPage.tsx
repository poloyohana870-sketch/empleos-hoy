import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Globe,
  MapPin,
  MessageSquarePlus,
  Star,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { Company, CompanyReview, Job } from '../types';
import { formatSalary, getInitials, timeAgoEs } from '../utils/format';

function safeHttpUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export default function CompanyDetailPage() {
  const { id } = useParams();
  const { user, openAuthModal } = useAuth();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [position, setPosition] = useState('');
  const [pros, setPros] = useState('');
  const [cons, setCons] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');

  const loadData = () => {
    apiRequest<{ company: Company; jobs: Job[]; reviews: CompanyReview[] }>(`/api/companies/${id}`)
      .then((d) => {
        setCompany(d.company);
        setJobs(d.jobs);
        setReviews(d.reviews);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login', 'candidate');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(`/api/companies/${id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, title, position, pros, cons }),
      });
      setTitle('');
      setPosition('');
      setPros('');
      setCons('');
      setReviewMsg('¡Gracias por compartir tu evaluación!');
      loadData();
    } catch (err: any) {
      setReviewMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-slate-600 font-semibold">Empresa no encontrada.</p>
        <Link to="/empresas" className="text-sm font-bold text-[#0052cc] hover:underline mt-2 inline-block">
          ← Volver al directorio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/empresas" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0052cc] hover:underline">
        <ArrowLeft className="h-4 w-4" />
        Volver a Empresas
      </Link>

      {/* Company Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white font-extrabold text-xl"
              style={{ backgroundColor: company.logo_color || '#0d3878' }}
            >
              {getInitials(company.name)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  {company.name}
                </h1>
                {company.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-[#0052cc]">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Verificada
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-slate-600 mt-0.5">{company.sector}</p>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {company.address || company.zone}
                </span>
                {company.size && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {company.size}
                  </span>
                )}
                {company.rif && <span>RIF: {company.rif}</span>}
                {safeHttpUrl(company.website) && (
                  <a
                    href={safeHttpUrl(company.website)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0052cc] hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Sitio web
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-center shrink-0">
            <div className="flex items-center justify-center gap-1 text-2xl font-extrabold text-amber-700">
              <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
              {company.avg_rating || '—'}
            </div>
            <p className="text-[11px] font-semibold text-amber-800">
              {company.reviews_count || 0} evaluaciones
            </p>
          </div>
        </div>

        {company.description && (
          <p className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-700 leading-relaxed">
            {company.description}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Jobs */}
        <div className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-[#0052cc]" />
            Vacantes activas ({jobs.length})
          </h2>

          {jobs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
              Esta empresa no tiene vacantes activas en este momento.
            </div>
          ) : (
            jobs.map((j) => (
              <Link
                key={j.id}
                to={`/?q=${encodeURIComponent(j.title)}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-[#0052cc] transition"
              >
                <h3 className="font-bold text-slate-900 text-sm">{j.title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {j.zone} • {j.modality} • {j.contract_type}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-700">
                    {formatSalary(j.salary_min, j.salary_max, j.salary_currency, j.salary_period, j.show_salary)}
                  </span>
                  <span className="text-slate-400">{timeAgoEs(j.created_at)}</span>
                </div>
              </Link>
            ))
          )}
        </div>

        {/* Reviews + Write Review */}
        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-[#ff5a00]" />
            Evaluaciones de trabajadores ({reviews.length})
          </h2>

          {reviews.map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{r.title}</h3>
                  <p className="text-[11px] text-slate-500">
                    {r.position || 'Colaborador'} • {timeAgoEs(r.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-4 w-4 ${n <= r.rating ? 'fill-amber-400' : 'text-slate-200'}`}
                    />
                  ))}
                </div>
              </div>
              {r.pros && (
                <p className="text-xs text-slate-700">
                  <strong className="text-emerald-700">Lo mejor:</strong> {r.pros}
                </p>
              )}
              {r.cons && (
                <p className="text-xs text-slate-700">
                  <strong className="text-rose-700">A mejorar:</strong> {r.cons}
                </p>
              )}
            </div>
          ))}

          {/* Add Review Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-display font-bold text-slate-900 text-sm mb-3">
              ¿Trabajaste en {company.name}? Evalúa tu experiencia
            </h3>
            {user?.role === 'company' ? (
              <p className="text-xs text-slate-500">
                Las evaluaciones solo pueden ser publicadas por cuentas de candidatos.
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">Calificación:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-0.5"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Título breve (ej. Buen clima laboral)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Cargo desempeñado (ej. Vendedor)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={pros}
                  onChange={(e) => setPros(e.target.value)}
                  placeholder="Lo mejor de trabajar aquí..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={cons}
                  onChange={(e) => setCons(e.target.value)}
                  placeholder="Aspectos por mejorar..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                {reviewMsg && <p className="text-xs font-semibold text-emerald-700">{reviewMsg}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-4 py-2 text-xs font-bold text-white"
                >
                  {submitting ? 'Publicando...' : 'Publicar evaluación'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
