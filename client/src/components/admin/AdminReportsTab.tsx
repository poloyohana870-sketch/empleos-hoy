import { CheckCircle2, Flag } from 'lucide-react';
import PaginationBar, { PageMeta } from './PaginationBar';

interface AdminReportsTabProps {
  reports: any[];
  meta?: PageMeta;
  onPageChange: (page: number) => void;
  onUpdateReport: (id: number, status: string) => void;
}

export default function AdminReportsTab({
  reports,
  meta,
  onPageChange,
  onUpdateReport,
}: AdminReportsTabProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      {reports.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-400 mb-2" />
          No hay reportes registrados.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {reports.map((r: any) => (
            <div
              key={r.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Flag className="h-4 w-4 text-rose-600" />
                  {r.reason} — {r.job_title}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Empresa: {r.company_name} • Detalles: {r.details || 'Sin detalles'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase text-slate-500">{r.status}</span>
                {r.status === 'pending' && (
                  <>
                    <button
                      onClick={() => onUpdateReport(r.id, 'resolved')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Resolver
                    </button>
                    <button
                      onClick={() => onUpdateReport(r.id, 'dismissed')}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-600"
                    >
                      Descartar
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <PaginationBar meta={meta} onPageChange={onPageChange} label="reportes" />
    </div>
  );
}
