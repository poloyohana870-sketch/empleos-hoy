import { BadgeCheck, Building2 } from 'lucide-react';
import PaginationBar, { PageMeta } from './PaginationBar';

interface AdminCompaniesTabProps {
  companies: any[];
  meta?: PageMeta;
  onPageChange: (page: number) => void;
  onSetFreeTrial: (companyId: number, days: number) => void;
  onToggleBlockUser: (userId: number) => void;
  onToggleVerify: (companyId: number) => void;
}

export default function AdminCompaniesTab({
  companies,
  meta,
  onPageChange,
  onSetFreeTrial,
  onToggleBlockUser,
  onToggleVerify,
}: AdminCompaniesTabProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="divide-y divide-slate-100">
        {companies.map((c: any) => {
          const hasActiveTrial =
            Boolean(c.free_trial_until) &&
            new Date(c.free_trial_until).getTime() > Date.now();
          return (
            <div
              key={c.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm flex-wrap">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  {c.name}
                  {c.is_verified && <BadgeCheck className="h-4 w-4 text-[#0052cc]" />}
                  {hasActiveTrial && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      Pase Libre hasta {new Date(c.free_trial_until).toLocaleDateString('es-VE')}
                    </span>
                  )}
                  {Boolean(c.owner_blocked) && (
                    <span className="rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                      Suspendida
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  RIF: {c.rif || 'No registrado'} • {c.zone} • {c.owner_email} • {c.jobs_count}{' '}
                  vacantes
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onSetFreeTrial(c.id, 7)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  +7d gratis
                </button>
                <button
                  onClick={() => onSetFreeTrial(c.id, 15)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  +15d gratis
                </button>
                {hasActiveTrial && (
                  <button
                    onClick={() => onSetFreeTrial(c.id, 0)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600"
                  >
                    Quitar pase
                  </button>
                )}
                {c.user_id && (
                  <button
                    onClick={() => onToggleBlockUser(c.user_id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold border ${
                      c.owner_blocked
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {c.owner_blocked ? 'Reactivar' : 'Suspender'}
                  </button>
                )}
                <button
                  onClick={() => onToggleVerify(c.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    c.is_verified
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-[#0052cc] text-white'
                  }`}
                >
                  {c.is_verified ? '✓ Verificada (Quitar)' : 'Verificar Empresa'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <PaginationBar meta={meta} onPageChange={onPageChange} label="empresas" />
    </div>
  );
}
