import { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Download,
  Flag,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { timeAgoEs } from '../utils/format';

const CLOSURE_LABELS: Record<string, string> = {
  hired_empleos_hoy: 'Contrató por Empleos Hoy',
  hired_external: 'Contrató por otro medio',
  cancelled: 'Vacante cancelada / en espera',
  other: 'Otro motivo',
};

export default function AdminDashboard() {
  const { user, openAuthModal } = useAuth();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'hires' | 'companies' | 'jobs' | 'reports'>('hires');
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest('/api/admin/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldCheck className="h-12 w-12 mx-auto text-emerald-600 mb-3" />
        <h1 className="font-display text-xl font-bold text-slate-900">
          Panel de Administración — Empleos Hoy
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Inicia sesión con una cuenta de Administrador para verificar empresas, ver
          contrataciones y moderar ofertas.
        </p>
        {!user && (
          <button
            onClick={() => openAuthModal('login', 'candidate')}
            className="mt-4 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white"
          >
            Ingresar
          </button>
        )}
      </div>
    );
  }

  const toggleVerifyCompany = async (id: number) => {
    await apiRequest(`/api/admin/companies/${id}/verify`, { method: 'PATCH' });
    loadOverview();
  };

  const updateJob = async (id: number, body: any) => {
    await apiRequest(`/api/admin/jobs/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    loadOverview();
  };

  const updateReport = async (id: number, status: string) => {
    await apiRequest(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadOverview();
  };

  const exportHiresCsv = () => {
    if (!data?.hires) return;
    const headers = ['Empresa', 'Vacante', 'Zona', 'Candidato', 'Email', 'Telefono', 'Confirmado_Candidato', 'Fecha'];
    const rows = data.hires.map((h: any) => [
      `"${(h.company_name || '').replace(/"/g, '""')}"`,
      `"${(h.job_title || '').replace(/"/g, '""')}"`,
      `"${(h.job_zone || '').replace(/"/g, '""')}"`,
      `"${(h.candidate_name || '').replace(/"/g, '""')}"`,
      `"${h.candidate_email || ''}"`,
      `"${h.candidate_phone || ''}"`,
      h.candidate_confirmed_hire === 1 ? 'Si' : h.candidate_confirmed_hire === -1 ? 'No' : 'Pendiente',
      `"${h.hired_at || h.updated_at || ''}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r: string[]) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contrataciones_empleos_hoy.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="ct-gradient rounded-2xl p-6 text-white">
        <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-emerald-300" />
          Control de Contrataciones y Moderación — Empleos Hoy
        </h1>
        <p className="text-xs sm:text-sm text-blue-100 mt-1">
          Supervisa contrataciones reales, motivos de cierre de vacantes, verificación de empresas
          y reportes.
        </p>
      </div>

      {loading || !data ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[
              { label: 'Contratados portal', val: data.stats.hired_count, color: 'text-emerald-700' },
              { label: 'Confirmados por candidato', val: data.stats.confirmed_hires, color: 'text-emerald-600' },
              { label: 'Vacantes cerradas', val: data.stats.closed_jobs, color: 'text-slate-800' },
              { label: 'Vacantes activas', val: data.stats.active_jobs, color: 'text-[#0d3878]' },
              { label: 'Empresas verificadas', val: `${data.stats.verified_companies}/${data.stats.companies}`, color: 'text-[#0052cc]' },
              { label: 'Postulaciones', val: data.stats.applications, color: 'text-[#ff5a00]' },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold text-slate-500">{k.label}</p>
                <p className={`text-2xl font-extrabold mt-1 ${k.color}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'hires', label: `Contrataciones y Cierres (${data.hires?.length || 0})` },
              { id: 'companies', label: `Empresas (${data.companies.length})` },
              { id: 'jobs', label: `Vacantes (${data.jobs.length})` },
              { id: 'reports', label: `Reportes (${data.reports.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`rounded-xl px-4 py-2 text-xs font-bold ${
                  tab === t.id
                    ? 'bg-[#0d3878] text-white'
                    : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'hires' && (
            <div className="space-y-5">
              {/* Breakdown of Job Closures */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <h2 className="font-display font-bold text-sm text-slate-900">
                    Resumen de cierres de vacantes (¿Cómo contrataron?)
                  </h2>
                  {data.hires?.length > 0 && (
                    <button
                      onClick={exportHiresCsv}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Exportar CSV
                    </button>
                  )}
                </div>

                {(!data.closures_breakdown || data.closures_breakdown.length === 0) ? (
                  <p className="text-xs text-slate-500">
                    Aún no hay vacantes cerradas. Cuando una empresa cierre una oferta, aquí verás
                    si contrató por Empleos Hoy o por otro medio.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {data.closures_breakdown.map((c: any) => (
                      <div key={c.reason} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold text-slate-600">
                          {CLOSURE_LABELS[c.reason] || c.reason}
                        </p>
                        <p className="text-xl font-extrabold text-[#0d3878] mt-1">{c.count}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Hires Detail List */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2 font-display font-bold text-sm text-slate-900">
                  <Award className="h-4 w-4 text-emerald-600" />
                  Registro de personas contratadas
                </div>
                {(!data.hires || data.hires.length === 0) ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Todavía no hay contrataciones registradas en esta base de datos.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.hires.map((h: any) => (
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
                              ? '✓ Doble confirmación (Empresa + Candidato)'
                              : h.candidate_confirmed_hire === -1
                              ? 'Candidato indicó que sigue buscando'
                              : 'Reportado por empresa (sin confirmar candidato)'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {timeAgoEs(h.hired_at || h.updated_at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'companies' && (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="divide-y divide-slate-100">
                {data.companies.map((c: any) => (
                  <div
                    key={c.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {c.name}
                        {c.is_verified && <BadgeCheck className="h-4 w-4 text-[#0052cc]" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        RIF: {c.rif || 'No registrado'} • {c.zone} • {c.owner_email} • {c.jobs_count}{' '}
                        vacantes
                      </p>
                    </div>
                    <button
                      onClick={() => toggleVerifyCompany(c.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                        c.is_verified
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#0052cc] text-white'
                      }`}
                    >
                      {c.is_verified ? '✓ Verificada (Quitar)' : 'Verificar Empresa'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'jobs' && (
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {data.jobs.map((j: any) => (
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
                          {CLOSURE_LABELS[j.closure_reason] || j.closure_reason}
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
                      onClick={() => updateJob(j.id, { is_featured: !j.is_featured })}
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
                        onClick={() => updateJob(j.id, { status: 'active' })}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Activar
                      </button>
                    ) : (
                      <button
                        onClick={() => updateJob(j.id, { status: 'rejected' })}
                        className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700"
                      >
                        Suspender
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'reports' && (
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {data.reports.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-400 mb-2" />
                  No hay reportes registrados.
                </div>
              ) : (
                data.reports.map((r: any) => (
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
                            onClick={() => updateReport(r.id, 'resolved')}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Resolver
                          </button>
                          <button
                            onClick={() => updateReport(r.id, 'dismissed')}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-600"
                          >
                            Descartar
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
