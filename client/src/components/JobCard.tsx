import {
  BadgeCheck,
  Bookmark,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { Job } from '../types';
import { formatSalary, getInitials, timeAgoEs } from '../utils/format';

interface JobCardProps {
  job: Job;
  selected: boolean;
  onSelect: (job: Job) => void;
  onToggleSave: (jobId: number) => void;
}

export default function JobCard({ job, selected, onSelect, onToggleSave }: JobCardProps) {
  return (
    <article
      onClick={() => onSelect(job)}
      className={`group cursor-pointer rounded-xl border p-4 transition-all ${
        selected
          ? 'border-[#0052cc] bg-blue-50/40 shadow-md ring-1 ring-[#0052cc]/20'
          : job.is_featured
          ? 'border-amber-200 bg-white hover:border-[#0052cc]/60 hover:shadow-sm'
          : 'border-slate-200 bg-white hover:border-[#0052cc]/60 hover:shadow-sm'
      }`}
    >
      {/* Top badges */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {job.is_urgent && (
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-700">
              <Flame className="h-3 w-3" />
              Urgente
            </span>
          )}
          {job.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              <Sparkles className="h-3 w-3" />
              Destacado
            </span>
          )}
          {job.has_applied && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              Postulado
            </span>
          )}
          {job.match && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-extrabold ${
                job.match.score >= 80
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : job.match.score >= 60
                  ? 'bg-blue-50 border-blue-200 text-[#0052cc]'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              {job.match.score}% afinidad
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(job.id);
          }}
          title={job.is_saved ? 'Quitar de guardados' : 'Guardar empleo'}
          className={`rounded-lg p-1.5 transition ${
            job.is_saved
              ? 'text-[#ff5a00] bg-orange-50'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
          }`}
        >
          <Bookmark className={`h-4 w-4 ${job.is_saved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Title & Company */}
      <div className="flex items-start gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white font-bold text-sm shadow-2xs"
          style={{ backgroundColor: job.company.logo_color || '#0d3878' }}
        >
          {getInitials(job.company.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-[#0052cc] leading-snug line-clamp-2">
            {job.title}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <span className="truncate">{job.company.name}</span>
            {job.company.is_verified && (
              <span title="Empresa Verificada en Guanare">
                <BadgeCheck className="h-4 w-4 shrink-0 text-[#0052cc]" />
              </span>
            )}
            {job.company.avg_rating ? (
              <span className="text-[11px] font-bold text-amber-600">
                ★ {job.company.avg_rating}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Metadata pills */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {job.zone}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          {job.modality}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          {job.contract_type}
        </span>
      </div>

      {/* Salary + Time */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-emerald-700">
          {formatSalary(
            job.salary_min,
            job.salary_max,
            job.salary_currency,
            job.salary_period,
            job.show_salary
          )}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
          <Clock className="h-3 w-3" />
          {timeAgoEs(job.created_at)}
        </span>
      </div>
    </article>
  );
}
