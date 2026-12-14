import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Briefcase, Building2, MapPin, Search, Star } from 'lucide-react';
import { apiRequest } from '../api';
import { Company } from '../types';
import { getInitials } from '../utils/format';

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ companies: Company[] }>('/api/companies')
      .then((d) => setCompanies(d.companies))
      .finally(() => setLoading(false));
  }, []);

  const filtered = companies.filter((c) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      c.name.toLowerCase().includes(term) ||
      c.sector.toLowerCase().includes(term) ||
      c.zone.toLowerCase().includes(term)
    );
  });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="ct-gradient rounded-2xl p-6 sm:p-8 text-white mb-8 shadow-sm">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
          Empresas y Evaluaciones en Guanare
        </h1>
        <p className="mt-1.5 text-sm text-blue-100 max-w-2xl">
          Conoce el ambiente laboral, valoraciones de colaboradores y vacantes activas de las
          empresas que contratan en Portuguesa.
        </p>

        <div className="mt-5 max-w-md flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-slate-900 shadow-md">
          <Search className="h-4 w-4 text-[#0052cc]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar empresa, sector o zona..."
            className="w-full text-sm focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <Link
              key={c.id}
              to={`/empresas/${c.id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#0052cc] hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white font-bold text-base"
                    style={{ backgroundColor: c.logo_color || '#0d3878' }}
                  >
                    {getInitials(c.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-display font-bold text-slate-900 group-hover:text-[#0052cc] truncate">
                        {c.name}
                      </h2>
                      {c.is_verified && <BadgeCheck className="h-4 w-4 text-[#0052cc] shrink-0" />}
                    </div>
                    <p className="text-xs font-medium text-slate-500">{c.sector}</p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {c.description || 'Empresa registrada en el portal laboral Empleos Hoy.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" />
                  {c.zone}
                </span>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {c.avg_rating ? c.avg_rating : 'N/A'} ({c.reviews_count || 0})
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-bold text-[#0052cc]">
                    <Briefcase className="h-3 w-3" />
                    {c.active_jobs_count || 0}
                  </span>
                </div>
              </div>
            </Link>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
              <Building2 className="h-10 w-10 mx-auto text-slate-300 mb-2" />
              No se encontraron empresas con ese criterio.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
