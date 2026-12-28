import { Sparkles, Trash2 } from 'lucide-react';
import PaginationBar, { PageMeta } from './PaginationBar';

interface AdminJobsTabProps {
  jobs: any[];
  meta?: PageMeta;
  closureLabels: Record<string, string>;
  onPageChange: (page: number) => void;
  onUpdateJob: (id: number, body: any) => void;
  onDeleteJob: (id: number) => void;
}

export default function AdminJobsTab({
  jobs,
  meta,
  closureLabels,
  onPageChange,
  onUpdateJob,
  onDeleteJob,
}: AdminJobsTabProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="divide-y divide-slate-100">
        {jobs.map((j: any) => (
          <div
            key={j.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-slate-900">{j.title}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                  {j.status}
                </span>
                {j.closure_reason && (
                  <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#0d3878]">
                    {closureLabels[j.closure_reason] || j.closure_reason}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {j.company_name} • {j.zone} • {j.applicants_count} postulados •{' '}
                {j.hired_count || 0} contratado(s)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => onUpdateJob(j.id, { is_featured: !j.is_featured })}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                  j.is_featured
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {j.is_featured ? 'Destacada' : 'Destacar'}
              </button>
              {j.status !== 'active' ? (
                <button
                  onClick={() => onUpdateJob(j.id, { status: 'active' })}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Activar
                </button>
              ) : (
                <button
                  onClick={() => onUpdateJob(j.id, { status: 'rejected' })}
                  className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700"
                >
                  Suspender
                </button>
              )}
              <button
                onClick={() => onDeleteJob(j.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                title="Eliminar vacante permanentemente"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>
      <PaginationBar meta={meta} onPageChange={onPageChange} label="vacantes" />
    </div>
  );
}
