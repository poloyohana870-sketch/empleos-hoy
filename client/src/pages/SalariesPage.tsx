import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Briefcase, DollarSign, MapPin, TrendingUp } from 'lucide-react';
import { apiRequest } from '../api';
import { useCatalog } from '../context/CatalogContext';

interface SalaryData {
  overall: {
    sample_size: number;
    avg_salary: number;
    min_salary: number;
    max_salary: number;
  };
  by_category: {
    category: string;
    count: number;
    avg_salary: number;
    min_salary: number;
    max_salary: number;
  }[];
  by_zone: {
    zone: string;
    count: number;
    avg_salary: number;
    min_salary: number;
    max_salary: number;
  }[];
  by_experience: {
    experience_level: string;
    count: number;
    avg_salary: number;
  }[];
  top_roles: {
    id: number;
    title: string;
    category: string;
    zone: string;
    salary_min: number;
    salary_max: number;
    salary_currency: string;
    company_name: string;
  }[];
}

export default function SalariesPage() {
  const { categories: CATEGORIES, zones: ZONES } = useCatalog();
  const [category, setCategory] = useState('');
  const [zone, setZone] = useState('');
  const [data, setData] = useState<SalaryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (zone) params.set('zone', zone);
    apiRequest<SalaryData>(`/api/jobs/salaries?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [category, zone]);

  const maxCatSalary = data?.by_category?.length
    ? Math.max(...data.by_category.map((c) => c.avg_salary || 0), 1)
    : 1;

  const maxZoneSalary = data?.by_zone?.length
    ? Math.max(...data.by_zone.map((z) => z.avg_salary || 0), 1)
    : 1;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="ct-gradient rounded-2xl p-6 sm:p-8 text-white shadow-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100 mb-3">
          <TrendingUp className="h-3.5 w-3.5 text-[#ff8d4d]" />
          Datos reales del mercado laboral en Portuguesa
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
          Explorador de Salarios en Guanare
        </h1>
        <p className="mt-1.5 text-sm text-blue-100 max-w-2xl">
          Consulta promedios salariales mensuales en USD por área profesional, zona de Guanare y
          nivel de experiencia antes de postularte o publicar una vacante.
        </p>

        {/* Filters */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 max-w-2xl gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm focus:outline-none"
          >
            <option value="">Todas las áreas profesionales</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="rounded-xl bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm focus:outline-none"
          >
            <option value="">Todas las zonas</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading || !data ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Salario promedio mensual</p>
              <p className="text-3xl font-extrabold text-[#0d3878] mt-1">
                ${data.overall?.avg_salary || 0}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">USD promedio en selección</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Mínimo registrado</p>
              <p className="text-3xl font-extrabold text-slate-800 mt-1">
                ${data.overall?.min_salary || 0}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">USD base</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Máximo registrado</p>
              <p className="text-3xl font-extrabold text-emerald-700 mt-1">
                ${data.overall?.max_salary || 0}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">USD tope</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">Vacantes analizadas</p>
              <p className="text-3xl font-extrabold text-[#ff5a00] mt-1">
                {data.overall?.sample_size || 0}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Con salario publicado</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* By Category */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-[#0052cc]" />
                  Promedio salarial por área en Guanare
                </h2>
                <span className="text-xs text-slate-400">USD / mes</span>
              </div>

              <div className="space-y-3.5">
                {data.by_category.map((row) => {
                  const pct = Math.round(((row.avg_salary || 0) / maxCatSalary) * 100);
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <Link
                          to={`/?category=${encodeURIComponent(row.category)}`}
                          className="font-bold text-slate-800 hover:text-[#0052cc]"
                        >
                          {row.category}{' '}
                          <span className="text-slate-400 font-normal">({row.count})</span>
                        </Link>
                        <span className="font-extrabold text-emerald-700">
                          ${row.avg_salary} prom.{' '}
                          <span className="font-normal text-slate-400">
                            (${row.min_salary}-${row.max_salary})
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0d3878] to-[#0052cc]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* By Zone & Experience */}
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3.5">
                <h2 className="font-display font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[#ff5a00]" />
                  Promedio por zona
                </h2>
                {data.by_zone.map((z) => {
                  const pct = Math.round(((z.avg_salary || 0) / maxZoneSalary) * 100);
                  return (
                    <div key={z.zone} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">{z.zone}</span>
                        <span className="font-bold text-[#0d3878]">${z.avg_salary}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#ff5a00]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h2 className="font-display font-bold text-slate-900 flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-emerald-600" />
                  Por nivel de experiencia
                </h2>
                <div className="grid grid-cols-2 gap-2.5">
                  {data.by_experience.map((e) => (
                    <div
                      key={e.experience_level}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                    >
                      <p className="text-[11px] font-semibold text-slate-500">
                        {e.experience_level}
                      </p>
                      <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                        ${e.avg_salary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Top Paying Jobs */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display font-bold text-slate-900 flex items-center gap-2 mb-4">
              <Briefcase className="h-5 w-5 text-[#0052cc]" />
              Vacantes mejor remuneradas en este momento
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.top_roles.map((r) => (
                <Link
                  key={r.id}
                  to={`/?q=${encodeURIComponent(r.title)}`}
                  className="rounded-xl border border-slate-200 p-4 hover:border-[#0052cc] transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 truncate">{r.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {r.company_name} • {r.zone}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-extrabold text-emerald-700">
                    ${r.salary_min} - ${r.salary_max}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
