import { Award, Download } from 'lucide-react';
import { timeAgoEs } from '../../utils/format';
import PaginationBar, { PageMeta } from './PaginationBar';

interface AdminHiresTabProps {
  closuresBreakdown: any[];
  closureLabels: Record<string, string>;
  hires: any[];
  hiresMeta?: PageMeta;
  onPageChange: (page: number) => void;
  onExportCsv: () => void;
}

export default function AdminHiresTab({
  closuresBreakdown,
  closureLabels,
  hires,
  hiresMeta,
  onPageChange,
  onExportCsv,
}: AdminHiresTabProps) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="font-display font-bold text-sm text-slate-900">
            Resumen de cierres de vacantes (¿Cómo contrataron?)
          </h2>
          {hires.length > 0 && (
            <button
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          )}
        </div>

        {closuresBreakdown.length === 0 ? (
          <p className="text-xs text-slate-500">
            Aún no hay vacantes cerradas. Cuando una empresa cierre una oferta, aquí verás si
            contrató por Empleos Hoy o por otro medio.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {closuresBreakdown.map((c: any) => (
              <div key={c.reason} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold text-slate-600">
                  {closureLabels[c.reason] || c.reason}
                </p>
                <p className="text-xl font-extrabold text-[#0d3878] mt-1">{c.count}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2 font-display font-bold text-sm text-slate-900">
          <Award className="h-4 w-4 text-emerald-600" />
          Registro de personas contratadas
        </div>
        {hires.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Todavía no hay contrataciones registradas en esta base de datos.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {hires.map((h: any) => (
              <div
                key={h.application_id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-sm text-slate-900">
                    {h.candidate_name}{' '}
                    <span className="font-normal text-slate-500">contratado por</span>{' '}
                    <span className="text-[#0052cc]">{h.company_name}</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Vacante: <strong>{h.job_title}</strong> ({h.job_zone}) •{' '}
                    {h.candidate_phone || h.candidate_email}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      h.candidate_confirmed_hire === 1
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : h.candidate_confirmed_hire === -1
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {h.candidate_confirmed_hire === 1
                      ? '✓ Doble confirmación'
                      : h.candidate_confirmed_hire === -1
                      ? 'Candidato sigue buscando'
                      : 'Reportado por empresa'}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {timeAgoEs(h.hired_at || h.updated_at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        <PaginationBar meta={hiresMeta} onPageChange={onPageChange} label="contrataciones" />
      </div>
    </div>
  );
}
