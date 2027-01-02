import {
  Briefcase,
  CheckCircle2,
  CreditCard,
  Eye,
  PauseCircle,
  PlayCircle,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { Job } from '../../types';
import { formatSalary, timeAgoEs } from '../../utils/format';

interface CompanyJobsTabProps {
  jobs: Job[];
  priceFeaturedJob: number;
  onGoPublish: () => void;
  onOpenAts: (job: Job) => void;
  onEditJob: (job: Job) => void;
  onGoBilling: () => void;
  onToggleStatus: (job: Job) => void;
  onRequestFeatured: (jobId: number) => void;
  onOpenClosure: (job: Job) => void;
  onDeleteJob: (jobId: number) => void;
}

export default function CompanyJobsTab({
  jobs,
  priceFeaturedJob,
  onGoPublish,
  onOpenAts,
  onEditJob,
  onGoBilling,
  onToggleStatus,
  onRequestFeatured,
  onOpenClosure,
  onDeleteJob,
}: CompanyJobsTabProps) {
  return (
    <div className="space-y-3">
      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Briefcase className="h-10 w-10 mx-auto text-slate-300 mb-2" />
          <p className="font-bold text-slate-800">No has publicado vacantes todavía</p>
          <button
            onClick={onGoPublish}
            className="mt-3 rounded-xl bg-[#ff5a00] px-5 py-2 text-xs font-bold text-white"
          >
            Crear primera oferta
          </button>
        </div>
      ) : (
        jobs.map((j) => (
          <div
            key={j.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-bold text-base text-slate-900">{j.title}</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    j.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : j.status === 'closed'
                      ? 'bg-blue-50 text-[#0d3878] border border-blue-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {j.status === 'active'
                    ? 'Activa'
                    : j.status === 'paused'
                    ? 'Pausada'
                    : j.status === 'closed'
                    ? 'Cerrada'
                    : j.status}
                </span>
                {(j.hired_count || 0) > 0 && (
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    ✓ {j.hired_count} contratado(s)
                  </span>
                )}
                {j.payment_status === 'pending_payment' && (
                  <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                    Pendiente de pago
                  </span>
                )}
                {j.is_featured && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    ★ Destacada
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {j.zone} • {j.modality} • {j.contract_type} •{' '}
                {formatSalary(
                  j.salary_min,
                  j.salary_max,
                  j.salary_currency,
                  j.salary_period,
                  j.show_salary
                )}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Users className="h-3.5 w-3.5 text-[#0052cc]" />
                  {j.applicants_count} postulados
                  {(j.new_applicants_count || 0) > 0 && (
                    <span className="ml-1 rounded-full bg-[#ff5a00] px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {j.new_applicants_count} nuevos
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5 text-slate-400" />
                  {j.views_count} vistas
                </span>
                <span className="text-slate-400">{timeAgoEs(j.created_at)}</span>
                {j.expires_at && j.status !== 'closed' && (() => {
                  const daysLeft = Math.ceil(
                    (new Date(j.expires_at).getTime() - Date.now()) / (24 * 60 * 60 * 1000)
                  );
                  if (daysLeft <= 0) {
                    return (
                      <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        Vencida
                      </span>
                    );
                  }
                  return (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        daysLeft <= 5
                          ? 'bg-amber-50 border border-amber-200 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Vence en {daysLeft} día(s)
                    </span>
                  );
                })()}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onOpenAts(j)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-4 py-2 text-xs font-bold text-white"
              >
                <Users className="h-3.5 w-3.5" />
                Gestionar candidatos ({j.applicants_count})
              </button>
              <button
                onClick={() => onEditJob(j)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Editar
              </button>
              {j.payment_status === 'pending_payment' ? (
                <button
                  onClick={onGoBilling}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <CreditCard className="h-3.5 w-3.5" /> Reportar pago
                </button>
              ) : (
                <button
                  onClick={() => onToggleStatus(j)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {j.status === 'active' ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" /> Pausar
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" /> Activar
                    </>
                  )}
                </button>
              )}
              {j.status === 'active' && !j.is_featured && (
                <button
                  onClick={() => onRequestFeatured(j.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Destacar (${priceFeaturedJob})
                </button>
              )}
              {j.status !== 'closed' && (
                <button
                  onClick={() => onOpenClosure(j)}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Cerrar / Contraté
                </button>
              )}
              <button
                onClick={() => onDeleteJob(j.id)}
                className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                title="Eliminar vacante"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
