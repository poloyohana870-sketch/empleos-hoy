import { Lock, MapPin, MessageCircle } from 'lucide-react';
import { getOfficialWhatsappUrl } from '../../config/brand';
import { Company } from '../../types';

interface CompanyTalentsTabProps {
  company: Company | null;
  zones: string[];
  talents: any[];
  talentsContactUnlocked: boolean;
  talentQuery: string;
  setTalentQuery: (v: string) => void;
  talentZone: string;
  setTalentZone: (v: string) => void;
  talentMinExp: string;
  setTalentMinExp: (v: string) => void;
  talentMaxSalary: string;
  setTalentMaxSalary: (v: string) => void;
  talentAvailability: string;
  setTalentAvailability: (v: string) => void;
  talentOnlyPdf: boolean;
  setTalentOnlyPdf: (v: boolean) => void;
  onSearch: () => void;
}

export default function CompanyTalentsTab({
  company,
  zones,
  talents,
  talentsContactUnlocked,
  talentQuery,
  setTalentQuery,
  talentZone,
  setTalentZone,
  talentMinExp,
  setTalentMinExp,
  talentMaxSalary,
  setTalentMaxSalary,
  talentAvailability,
  setTalentAvailability,
  talentOnlyPdf,
  setTalentOnlyPdf,
  onSearch,
}: CompanyTalentsTabProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={talentQuery}
            onChange={(e) => setTalentQuery(e.target.value)}
            placeholder="Buscar por cargo, habilidad (ej. Saint, Agrónomo, React)..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={talentZone}
            onChange={(e) => setTalentZone(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">Todas las zonas</option>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          <button
            onClick={onSearch}
            className="rounded-xl bg-[#0052cc] px-5 py-2 text-xs font-bold text-white"
          >
            Buscar CVs
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={talentMinExp}
            onChange={(e) => setTalentMinExp(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="">Experiencia mínima</option>
            <option value="1">Desde 1 año</option>
            <option value="2">Desde 2 años</option>
            <option value="3">Desde 3 años</option>
            <option value="5">Desde 5 años</option>
          </select>
          <select
            value={talentMaxSalary}
            onChange={(e) => setTalentMaxSalary(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="">Expectativa salarial máx.</option>
            <option value="250">Hasta $250 USD</option>
            <option value="400">Hasta $400 USD</option>
            <option value="600">Hasta $600 USD</option>
          </select>
          <select
            value={talentAvailability}
            onChange={(e) => setTalentAvailability(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="">Disponibilidad</option>
            <option value="Inmediata">Inmediata</option>
            <option value="Con preaviso (15 días)">Con preaviso (15 días)</option>
          </select>
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={talentOnlyPdf}
              onChange={(e) => setTalentOnlyPdf(e.target.checked)}
            />
            Solo con CV PDF adjunto
          </label>
        </div>
      </div>

      {!talentsContactUnlocked && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block">Datos de contacto protegidos</strong>
              Puedes explorar perfiles y habilidades en Guanare. Para ver WhatsApp, correo y
              descargar CVs de candidatos que aún no se han postulado, solicita la verificación
              oficial de tu empresa.
            </div>
          </div>
          <a
            href={getOfficialWhatsappUrl(
              `Hola equipo de Empleos Hoy, deseo verificar mi empresa "${company?.name || ''}" para desbloquear el buscador de talentos.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 font-bold text-white shrink-0"
          >
            <MessageCircle className="h-4 w-4" />
            Solicitar verificación
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {talents.map((t) => (
          <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900">{t.full_name}</h3>
                <p className="text-xs font-semibold text-[#0052cc]">{t.headline}</p>
                <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {t.zone} • {t.experience_years} años de experiencia
                </p>
              </div>
              {t.contact_locked ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-500 shrink-0">
                  <Lock className="h-3 w-3" />
                  Verificación
                </span>
              ) : (
                t.phone && (
                  <a
                    href={`https://wa.me/${t.phone.replace(/[^\d]/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-emerald-700 shrink-0"
                  >
                    WhatsApp
                  </a>
                )
              )}
            </div>
            {t.summary && <p className="text-xs text-slate-600 line-clamp-2">{t.summary}</p>}
            <div className="flex flex-wrap gap-1">
              {(t.skills || []).slice(0, 6).map((sk: string) => (
                <span
                  key={sk}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {sk}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
