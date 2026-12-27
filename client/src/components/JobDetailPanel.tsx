import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  ExternalLink,
  Flag,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { Job } from '../types';
import {
  APPLICATION_STATUS_META,
  formatSalary,
  getInitials,
  timeAgoEs,
} from '../utils/format';

interface JobDetailPanelProps {
  job: Job | null;
  onApplied: (jobId: number) => void;
  onToggleSave: (jobId: number) => void;
  onCloseMobile?: () => void;
}

export default function JobDetailPanel({
  job,
  onApplied,
  onToggleSave,
  onCloseMobile,
}: JobDetailPanelProps) {
  const { user, openAuthModal } = useAuth();
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [coverNote, setCoverNote] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [reportReason, setReportReason] = useState('Oferta sospechosa o estafa');
  const [reportDetails, setReportDetails] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  if (!job) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
        <Briefcase className="h-10 w-10 mx-auto text-slate-300 mb-3" />
        <p className="font-semibold text-slate-700">Selecciona una vacante de la lista</p>
        <p className="text-xs mt-1">
          Aquí verás todos los requisitos, salario y podrás postularte en un clic.
        </p>
      </div>
    );
  }

  const handleOpenApply = () => {
    setErrorMsg('');
    setFeedbackMsg('');
    if (!user) {
      openAuthModal('login', 'candidate');
      return;
    }
    if (user.role !== 'candidate') {
      setErrorMsg('Inicia sesión con una cuenta de Candidato para postularte a vacantes.');
      return;
    }
    setApplyModalOpen(true);
  };

  const handleSubmitApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const formattedAnswers = (job.screening_questions || []).map((q) => ({
        question: q.question,
        answer: answers[q.question] || '',
      }));

      await apiRequest(`/api/jobs/${job.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({
          cover_note: coverNote,
          answers: formattedAnswers,
        }),
      });
      setApplyModalOpen(false);
      setCoverNote('');
      setAnswers({});
      setFeedbackMsg('¡Postulación enviada! Puedes hacer seguimiento en "Mis Postulaciones".');
      onApplied(job.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo completar la postulación.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/jobs/${job.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      setReportModalOpen(false);
      setReportDetails('');
      setFeedbackMsg('Gracias. Reporte enviado al equipo de moderación de Empleos Hoy.');
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const directJobUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/empleos/${job.id}`
      : `https://empleos-hoy.onrender.com/empleos/${job.id}`;

  const shareText = encodeURIComponent(
    `Mira esta vacante en Empleos Hoy (Guanare): ${job.title} en ${job.company.name} (${job.zone})\n${directJobUrl}`
  );

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(directJobUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const appStatusMeta = job.application_status
    ? APPLICATION_STATUS_META[job.application_status]
    : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-slate-100 bg-gradient-to-b from-slate-50/80 to-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white font-bold text-lg shadow-sm"
              style={{ backgroundColor: job.company.logo_color || '#0d3878' }}
            >
              {getInitials(job.company.name)}
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-slate-900 leading-snug">
                {job.title}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <Link
                  to={`/empresas/${job.company.id}`}
                  className="font-bold text-[#0052cc] hover:underline flex items-center gap-1"
                >
                  {job.company.name}
                  {job.company.is_verified && <BadgeCheck className="h-4 w-4 text-[#0052cc]" />}
                </Link>
                {job.company.avg_rating ? (
                  <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-700">
                    ★ {job.company.avg_rating} ({job.company.reviews_count || 0})
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Cerrar detalle"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Key info grid */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <MapPin className="h-4 w-4 text-[#0052cc] shrink-0" />
            <span className="font-medium text-slate-700 truncate">{job.zone}</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <DollarSign className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-bold text-emerald-700 truncate">
              {formatSalary(
                job.salary_min,
                job.salary_max,
                job.salary_currency,
                job.salary_period,
                job.show_salary
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <Briefcase className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="font-medium text-slate-700 truncate">
              {job.modality} • {job.contract_type}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <Clock className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="font-medium text-slate-700">{timeAgoEs(job.created_at)}</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <Users className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="font-medium text-slate-700">
              {job.vacancies_count} {job.vacancies_count === 1 ? 'vacante' : 'vacantes'} •{' '}
              {job.applicants_count} postulados
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
            <Building2 className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="font-medium text-slate-700 truncate">{job.experience_level}</span>
          </div>
        </div>

        {/* Compatibility Match Banner */}
        {job.match && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`rounded-lg px-2.5 py-1 text-sm font-extrabold text-white ${
                  job.match.score >= 80
                    ? 'bg-emerald-600'
                    : job.match.score >= 60
                    ? 'bg-[#0052cc]'
                    : 'bg-slate-600'
                }`}
              >
                {job.match.score}% Match
              </span>
              <div className="text-xs">
                <p className="font-bold text-[#0d3878]">Compatibilidad con tu Hoja de Vida</p>
                {job.match.highlights.length > 0 && (
                  <p className="text-slate-600">{job.match.highlights.join(' • ')}</p>
                )}
              </div>
            </div>
            {job.match.matched_skills.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {job.match.matched_skills.map((sk) => (
                  <span
                    key={sk}
                    className="rounded-full bg-white border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#0052cc]"
                  >
                    ✓ {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action CTA bar */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {job.has_applied ? (
            <div className="flex flex-1 items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5">
              <div className="flex items-center gap-2 text-emerald-800 text-sm font-bold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>Ya estás postulado</span>
              </div>
              {appStatusMeta && (
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${appStatusMeta.color}`}>
                  Estado: {appStatusMeta.label}
                </span>
              )}
            </div>
          ) : (
            <button
              onClick={handleOpenApply}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition"
            >
              <Send className="h-4 w-4" />
              Postularme ahora
            </button>
          )}

          <button
            onClick={() => onToggleSave(job.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition ${
              job.is_saved
                ? 'border-[#ff5a00] bg-orange-50 text-[#ff5a00]'
                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${job.is_saved ? 'fill-current' : ''}`} />
            {job.is_saved ? 'Guardado' : 'Guardar'}
          </button>

          <a
            href={`https://wa.me/?text=${shareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
          >
            <MessageCircle className="h-4 w-4" />
            Compartir
          </a>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
            title="Copiar enlace directo de esta vacante"
          >
            <Copy className="h-4 w-4" />
            {copiedLink ? '¡Copiado!' : 'Enlace'}
          </button>
        </div>

        {feedbackMsg && (
          <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-800">
            {feedbackMsg}
          </div>
        )}
        {errorMsg && !applyModalOpen && (
          <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs font-semibold text-amber-800">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Body Details */}
      <div className="p-5 sm:p-6 space-y-6 text-sm text-slate-700 leading-relaxed">
        <section>
          <h3 className="font-display text-base font-bold text-slate-900 mb-2">
            Descripción de la oferta
          </h3>
          <p className="whitespace-pre-line">{job.description}</p>
        </section>

        {job.requirements.length > 0 && (
          <section>
            <h3 className="font-display text-base font-bold text-slate-900 mb-2">Requisitos</h3>
            <ul className="space-y-1.5">
              {job.requirements.map((req, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#0052cc] shrink-0" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {job.benefits.length > 0 && (
          <section>
            <h3 className="font-display text-base font-bold text-slate-900 mb-2">
              Beneficios ofrecidos
            </h3>
            <ul className="space-y-1.5">
              {job.benefits.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {job.screening_questions.length > 0 && (
          <section className="rounded-xl bg-blue-50/70 border border-blue-100 p-4">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#0d3878] mb-2">
              Preguntas de selección de la empresa
            </h3>
            <ul className="space-y-1 text-xs text-slate-700">
              {job.screening_questions.map((q, idx) => (
                <li key={idx}>
                  {idx + 1}. {q.question}{' '}
                  {q.required && <span className="text-rose-600 font-semibold">*</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            <strong>Aviso de seguridad:</strong> nunca pagues dinero por postularte, entrevistas o
            exámenes.{' '}
            <Link to="/seguridad" className="font-bold underline hover:text-emerald-700">
              Ver guía anti-estafa
            </Link>
          </span>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <Link to={`/empresas/${job.company.id}`} className="font-semibold text-[#0052cc] hover:underline">
              Ver perfil y reseñas de {job.company.name} →
            </Link>
            <Link
              to={`/empleos/${job.id}`}
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-[#0052cc] transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir página de la oferta
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-600 transition"
          >
            <Flag className="h-3.5 w-3.5" />
            Reportar aviso
          </button>
        </div>
      </div>

      {/* Apply Modal */}
      {applyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-2 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="ct-gradient px-5 sm:px-6 py-4 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base sm:text-lg">Postularme a la vacante</h3>
                <p className="text-xs text-blue-100 truncate">
                  {job.title} • {job.company.name}
                </p>
              </div>
              <button
                onClick={() => setApplyModalOpen(false)}
                className="rounded-full p-1 text-white/80 hover:bg-white/15 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitApply} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              {errorMsg && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
                  {errorMsg}
                </div>
              )}

              {job.screening_questions.map((q, idx) => (
                <div key={idx}>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {q.question} {q.required && <span className="text-rose-600">*</span>}
                  </label>
                  <input
                    type="text"
                    required={q.required}
                    value={answers[q.question] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.question]: e.target.value }))
                    }
                    placeholder="Tu respuesta..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                  />
                </div>
              ))}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mensaje breve para el reclutador (opcional)
                </label>
                <textarea
                  rows={3}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="Destaca brevemente tu experiencia para este puesto en Guanare..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                Se enviará tu <strong>Hoja de Vida (CV)</strong> registrada en Empleos Hoy.
                <Link to="/candidato?tab=cv" className="ml-1 font-bold text-[#0052cc] hover:underline">
                  Revisar mi CV
                </Link>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-5 py-2 text-xs font-extrabold text-white shadow-xs transition"
                >
                  {submitting ? 'Enviando...' : 'Confirmar postulación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-2 sm:p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-700 font-bold">
                <AlertTriangle className="h-5 w-5" />
                Reportar publicación
              </div>
              <button onClick={() => setReportModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Motivo</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option>Oferta sospechosa o estafa</option>
                  <option>Solicitan dinero para aplicar</option>
                  <option>Información falsa o discriminatoria</option>
                  <option>Vacante duplicada o vencida</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Detalles adicionales
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Cuéntanos qué ocurrió..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Enviar reporte
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
