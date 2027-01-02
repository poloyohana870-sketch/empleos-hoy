import { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { apiRequest, getToken } from '../../api';
import { useCatalog } from '../../context/CatalogContext';
import { EducationItem, ExperienceItem } from '../../types';
import { generateShortlistPdf } from '../../utils/shortlistPdfGenerator';
import PaginationBar, { PageMeta } from './PaginationBar';

interface TalentItem {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  headline: string;
  summary: string;
  zone: string;
  desired_salary: number;
  salary_currency: string;
  availability: string;
  experience_years: number;
  skills: string[];
  experiences?: ExperienceItem[];
  education?: EducationItem[];
  cv_filename: string;
  cv_original_name: string;
  is_public: boolean;
  updated_at: string;
  match?: {
    score: number;
    matched_skills: string[];
    highlights: string[];
  } | null;
}

interface JobOption {
  id: number;
  title: string;
  company_name: string;
  zone: string;
  status: string;
  experience_level: string;
}

const LIMIT = 25;

function cleanPhoneForWa(phone: string) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) return `58${digits.slice(1)}`;
  return digits;
}

export default function AdminTalentsTab() {
  const { zones } = useCatalog();

  const [matchMode, setMatchMode] = useState<'none' | 'job' | 'custom'>('custom');
  const [jobOptions, setJobOptions] = useState<JobOption[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');

  // Custom urgent profile brief
  const [targetTitle, setTargetTitle] = useState('');
  const [targetSkills, setTargetSkills] = useState('');
  const [targetExp, setTargetExp] = useState('1-2 años');
  const [targetZone, setTargetZone] = useState('');
  const [targetSalary, setTargetSalary] = useState('');
  const [targetModality, setTargetModality] = useState('Presencial');

  // General candidate filters
  const [q, setQ] = useState('');
  const [zone, setZone] = useState('');
  const [minExp, setMinExp] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [availability, setAvailability] = useState('');
  const [hasCv, setHasCv] = useState(false);
  const [includePrivate, setIncludePrivate] = useState(false);
  const [sort, setSort] = useState<'auto' | 'match' | 'exp' | 'recent' | 'salary'>('auto');
  const [page, setPage] = useState(1);

  // Results
  const [talents, setTalents] = useState<TalentItem[]>([]);
  const [meta, setMeta] = useState<PageMeta | undefined>(undefined);
  const [matchedTarget, setMatchedTarget] = useState<any>(null);
  const [privateHiddenCount, setPrivateHiddenCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Shortlist (terna) state
  const [shortlist, setShortlist] = useState<Record<number, TalentItem>>({});
  const [companyName, setCompanyName] = useState('');
  const [shortlistNotes, setShortlistNotes] = useState('');
  const [includeContact, setIncludeContact] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);

  const selectedList = Object.values(shortlist).sort(
    (a, b) => (b.match?.score || 0) - (a.match?.score || 0)
  );

  const loadJobOptions = async () => {
    try {
      const res = await apiRequest<{ jobs: JobOption[] }>('/api/admin/talents/jobs');
      setJobOptions(res.jobs || []);
    } catch {
      // non-fatal
    }
  };

  const searchTalents = async (nextPage = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(LIMIT),
        sort,
      });
      if (q.trim()) params.set('q', q.trim());
      if (zone) params.set('zone', zone);
      if (minExp) params.set('min_exp', minExp);
      if (maxSalary) params.set('max_salary', maxSalary);
      if (availability) params.set('availability', availability);
      if (hasCv) params.set('has_cv', '1');
      if (includePrivate) params.set('include_private', '1');

      if (matchMode === 'job' && selectedJobId) {
        params.set('job_id', selectedJobId);
      } else if (matchMode === 'custom' && (targetTitle.trim() || targetSkills.trim())) {
        if (targetTitle.trim()) params.set('target_title', targetTitle.trim());
        if (targetSkills.trim()) params.set('target_skills', targetSkills.trim());
        if (targetExp) params.set('target_exp', targetExp);
        if (targetZone) params.set('target_zone', targetZone);
        if (targetSalary) params.set('target_salary', targetSalary);
        if (targetModality) params.set('target_modality', targetModality);
      }

      const res = await apiRequest<{
        talents: TalentItem[];
        matched_target: any;
        private_hidden_count: number;
        pagination: PageMeta;
      }>(`/api/admin/talents?${params.toString()}`);

      setTalents(res.talents || []);
      setMatchedTarget(res.matched_target || null);
      setPrivateHiddenCount(Number(res.private_hidden_count || 0));
      setMeta(res.pagination);
      setPage(nextPage);
    } catch (err: any) {
      setError(err.message || 'No se pudo consultar la base de talentos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobOptions();
    searchTalents(1);
  }, []);

  const flashMsg = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3500);
  };

  const toggleShortlist = (t: TalentItem) => {
    if (!t.is_public) return;
    setShortlist((prev) => {
      const next = { ...prev };
      if (next[t.id]) delete next[t.id];
      else next[t.id] = t;
      return next;
    });
  };

  const handleOpenCv = async (filename: string, originalName: string) => {
    const token = getToken();
    const res = await fetch(`/api/company/cvs/${encodeURIComponent(filename)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      flashMsg('No se pudo abrir el PDF del candidato.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = originalName || filename;
    a.target = '_blank';
    a.rel = 'noopener';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const activeTargetLabel =
    matchedTarget?.title ||
    (matchMode === 'custom' && targetTitle.trim()) ||
    'Terna de candidatos preseleccionados';

  const handleCopyWhatsappSummary = async () => {
    if (selectedList.length === 0) return;
    const lines: string[] = [
      `*EMPLEOS HOY — Terna de Preselección*`,
      `Cargo: *${activeTargetLabel}*`,
    ];
    if (companyName.trim()) lines.push(`Empresa: ${companyName.trim()}`);
    if (shortlistNotes.trim()) lines.push(`Nota: ${shortlistNotes.trim()}`);
    lines.push('');

    selectedList.forEach((c, idx) => {
      const header = includeContact
        ? `*${idx + 1}. ${c.full_name}*${c.match ? ` (${c.match.score}% afinidad)` : ''}`
        : `*${idx + 1}. Candidato #${c.id} — ${c.headline || 'Perfil compatible'}*${
            c.match ? ` (${c.match.score}% afinidad)` : ''
          }`;
      lines.push(header);
      if (includeContact && c.headline) lines.push(`   ${c.headline}`);
      const details = [
        c.zone || 'Sin zona',
        `${c.experience_years} año(s) exp.`,
        c.availability || 'Inmediata',
        c.desired_salary > 0
          ? `${c.salary_currency === 'USD' ? '$' : 'Bs.'}${c.desired_salary}`
          : 'A convenir',
      ].join(' • ');
      lines.push(`   ${details}`);
      if (c.skills?.length) lines.push(`   Habilidades: ${c.skills.slice(0, 6).join(', ')}`);
      if (includeContact) {
        const contact = [c.phone ? `Tel: ${c.phone}` : '', c.email ? `Correo: ${c.email}` : '']
          .filter(Boolean)
          .join(' | ');
        if (contact) lines.push(`   ${contact}`);
      }
      lines.push('');
    });

    lines.push('_Perfiles públicos autorizados en Empleos Hoy._');

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      flashMsg('Resumen copiado — listo para pegar en WhatsApp.');
    } catch {
      flashMsg('No se pudo copiar automáticamente; revisa permisos del navegador.');
    }
  };

  const handleDownloadShortlistPdf = async () => {
    if (selectedList.length === 0) return;
    setExportingPdf(true);
    try {
      await generateShortlistPdf({
        targetRole: activeTargetLabel,
        companyName: companyName.trim() || undefined,
        notes: shortlistNotes.trim() || undefined,
        includeContact,
        candidates: selectedList,
      });
      flashMsg('PDF de terna descargado correctamente.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSelectJob = (id: string) => {
    setSelectedJobId(id);
    const j = jobOptions.find((x) => String(x.id) === id);
    if (j && !companyName.trim()) {
      setCompanyName(j.company_name);
    }
  };

  const clearAll = () => {
    setQ('');
    setZone('');
    setMinExp('');
    setMaxSalary('');
    setAvailability('');
    setHasCv(false);
    setIncludePrivate(false);
    setSelectedJobId('');
    setTargetTitle('');
    setTargetSkills('');
    setTargetZone('');
    setTargetSalary('');
    setSort('auto');
  };

  return (
    <div className="space-y-4">
      {/* Search & Matching Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-[#ff5a00]" />
              Preselección y Terna de Candidatos
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Filtra los mejores perfiles públicos por compatibilidad para atender solicitudes urgentes de empresas.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'custom', label: 'Perfil urgente' },
              { id: 'job', label: 'Por vacante' },
              { id: 'none', label: 'Solo filtros' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMatchMode(m.id as any)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition ${
                  matchMode === m.id
                    ? 'bg-[#0d3878] text-white border-[#0d3878]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Urgent Brief */}
        {matchMode === 'custom' && (
          <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-4 space-y-3">
            <p className="text-xs font-bold text-orange-900 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#ff5a00]" />
              Describe el cargo urgente que te pidió la empresa (se ordena por % de afinidad)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Cargo buscado
                </label>
                <input
                  type="text"
                  value={targetTitle}
                  onChange={(e) => setTargetTitle(e.target.value)}
                  placeholder="Ej. Analista Contable / Chofer"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Habilidades clave (separadas por coma)
                </label>
                <input
                  type="text"
                  value={targetSkills}
                  onChange={(e) => setTargetSkills(e.target.value)}
                  placeholder="Ej. Saint, Excel, Facturación"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Experiencia deseada
                </label>
                <select
                  value={targetExp}
                  onChange={(e) => setTargetExp(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option>Sin experiencia</option>
                  <option>1-2 años</option>
                  <option>2-3 años</option>
                  <option>3-5 años</option>
                  <option>5+ años</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Zona preferida
                </label>
                <select
                  value={targetZone}
                  onChange={(e) => setTargetZone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">Cualquier zona</option>
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Presupuesto máx. (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  value={targetSalary}
                  onChange={(e) => setTargetSalary(e.target.value)}
                  placeholder="Ej. 400"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Modalidad
                </label>
                <select
                  value={targetModality}
                  onChange={(e) => setTargetModality(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option>Presencial</option>
                  <option>Híbrido</option>
                  <option>Remoto</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Match by Existing Job */}
        {matchMode === 'job' && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-2">
            <label className="text-xs font-bold text-[#0d3878] flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-[#0052cc]" />
              Selecciona una vacante para rankear toda la base de talentos contra ella
            </label>
            <select
              value={selectedJobId}
              onChange={(e) => handleSelectJob(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">— Selecciona una vacante —</option>
              {jobOptions.map((j) => (
                <option key={j.id} value={String(j.id)}>
                  [{j.status === 'active' ? 'Activa' : j.status}] {j.title} — {j.company_name} ({j.zone})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* General Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filtrar nombre, skill, resumen..."
            className="lg:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">Todas las zonas</option>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          <select
            value={minExp}
            onChange={(e) => setMinExp(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">Exp. mínima</option>
            <option value="1">Desde 1 año</option>
            <option value="2">Desde 2 años</option>
            <option value="3">Desde 3 años</option>
            <option value="5">Desde 5 años</option>
          </select>
          <select
            value={maxSalary}
            onChange={(e) => setMaxSalary(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">Salario máx.</option>
            <option value="250">Hasta $250</option>
            <option value="400">Hasta $400</option>
            <option value="600">Hasta $600</option>
            <option value="1000">Hasta $1000</option>
          </select>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">Disponibilidad</option>
            <option value="Inmediata">Inmediata</option>
            <option value="Con preaviso (15 días)">Preaviso (15 días)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={hasCv}
                onChange={(e) => setHasCv(e.target.checked)}
              />
              Solo con CV PDF adjunto
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer text-amber-800">
              <input
                type="checkbox"
                checked={includePrivate}
                onChange={(e) => setIncludePrivate(e.target.checked)}
              />
              Ver privados solo como referencia ({privateHiddenCount})
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as any)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold"
            >
              <option value="auto">Orden: Automático (afinidad / exp.)</option>
              <option value="match">Mayor compatibilidad</option>
              <option value="exp">Más experiencia</option>
              <option value="salary">Menor expectativa salarial</option>
              <option value="recent">Actualizados recientemente</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearAll}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Limpiar
            </button>
            <button
              type="button"
              onClick={() => searchTalents(1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? 'Filtrando...' : 'Buscar mejores candidatos'}
            </button>
          </div>
        </div>
      </div>

      {/* Privacy reminder */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 flex items-center gap-2 text-xs text-emerald-900">
        <Lock className="h-4 w-4 text-emerald-600 shrink-0" />
        <span>
          <strong>Privacidad activa:</strong> solo los perfiles públicos autorizados pueden agregarse a la terna para empresas. Los perfiles privados aparecen bloqueados para exportación hasta pedir consentimiento directo al candidato.
        </span>
      </div>

      {/* Selected Shortlist Builder Bar */}
      {selectedList.length > 0 && (
        <div className="rounded-2xl border-2 border-[#0d3878] bg-[#eef4ff] p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#ff5a00] px-2 text-xs font-extrabold text-white">
                {selectedList.length}
              </span>
              <span className="text-sm font-extrabold text-[#0d3878]">
                Candidato(s) en la Terna — {activeTargetLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShortlist({})}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-rose-700"
            >
              <X className="h-3.5 w-3.5" />
              Limpiar terna
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Empresa solicitante (opcional)"
              className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={shortlistNotes}
              onChange={(e) => setShortlistNotes(e.target.value)}
              placeholder="Nota para la empresa (ej. Disponibles esta semana)"
              className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs"
            />
            <label className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeContact}
                onChange={(e) => setIncludeContact(e.target.checked)}
              />
              Incluir nombre y contacto (quitar = modo ciego)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsappSummary}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar resumen para WhatsApp
            </button>
            <button
              type="button"
              onClick={handleDownloadShortlistPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d3878] hover:bg-[#082652] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {exportingPdf ? 'Generando PDF...' : 'Descargar PDF de Terna'}
            </button>
            {feedbackMsg && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {feedbackMsg}
              </span>
            )}
          </div>
        </div>
      )}

      {feedbackMsg && selectedList.length === 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800">
          {feedbackMsg}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* Results List */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <span className="text-xs font-bold text-slate-700">
            {meta ? `${meta.total} candidato(s) encontrado(s)` : 'Resultados'}
            {matchedTarget ? ` • Ordenados para: ${matchedTarget.title}` : ''}
          </span>
          <span className="text-[11px] text-slate-500">
            Página {meta?.page || page} de {meta?.pages || 1}
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">Buscando y evaluando perfiles...</div>
        ) : talents.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No se encontraron candidatos con esos filtros. Prueba ampliando la zona o quitando filtros estrictos.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {talents.map((t, index) => {
              const isSelected = Boolean(shortlist[t.id]);
              const rankNum = ((meta?.page || 1) - 1) * LIMIT + index + 1;
              const waPhone = cleanPhoneForWa(t.phone);
              const waUrl = waPhone
                ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
                    `Hola ${t.full_name}, te escribimos del equipo de Empleos Hoy. Tenemos una oportunidad laboral urgente${
                      matchedTarget?.title ? ` para "${matchedTarget.title}"` : ''
                    } que coincide con tu perfil. ¿Sigues disponible y te interesa que te conectemos con la empresa?`
                  )}`
                : '';

              return (
                <div
                  key={t.id}
                  className={`p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4 transition ${
                    isSelected ? 'bg-blue-50/50' : t.is_public ? 'hover:bg-slate-50/60' : 'bg-amber-50/30'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={!t.is_public}
                      title={
                        t.is_public
                          ? 'Agregar a la terna'
                          : 'Perfil privado: pide consentimiento antes de compartir'
                      }
                      onChange={() => toggleShortlist(t)}
                      className="mt-1 h-4 w-4 accent-[#0d3878] shrink-0 disabled:opacity-40"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-400">#{rankNum}</span>
                        <h3 className="font-bold text-sm text-slate-900">{t.full_name}</h3>
                        {t.match && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white ${
                              t.match.score >= 80
                                ? 'bg-emerald-600'
                                : t.match.score >= 60
                                ? 'bg-[#0052cc]'
                                : 'bg-slate-500'
                            }`}
                          >
                            {t.match.score}% afinidad
                          </span>
                        )}
                        {!t.is_public && (
                          <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            🔒 Privado (pedir permiso)
                          </span>
                        )}
                        {t.cv_filename && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#0d3878]">
                            <FileText className="h-3 w-3" />
                            CV PDF
                          </span>
                        )}
                      </div>

                      {t.headline && (
                        <p className="text-xs font-semibold text-[#0052cc]">{t.headline}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {t.zone || 'Sin zona'}
                        </span>
                        <span>{t.experience_years} año(s) exp.</span>
                        <span>Disp.: {t.availability}</span>
                        <span>
                          Asp.:{' '}
                          {t.desired_salary > 0
                            ? `${t.salary_currency === 'USD' ? '$' : 'Bs.'}${t.desired_salary} ${t.salary_currency}`
                            : 'A convenir'}
                        </span>
                        {t.phone && <span className="font-semibold text-slate-700">{t.phone}</span>}
                        <span className="text-slate-400">{t.email}</span>
                      </div>

                      {t.match?.highlights && t.match.highlights.length > 0 && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {t.match.highlights.join(' • ')}
                        </p>
                      )}

                      {t.summary && (
                        <p className="text-xs text-slate-600 line-clamp-2">{t.summary}</p>
                      )}

                      {t.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {t.skills.slice(0, 8).map((s) => {
                            const matched = t.match?.matched_skills?.includes(s);
                            return (
                              <span
                                key={s}
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  matched
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {s}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0">
                    {t.is_public && (
                      <button
                        type="button"
                        onClick={() => toggleShortlist(t)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition ${
                          isSelected
                            ? 'bg-[#0d3878] text-white border-[#0d3878]'
                            : 'bg-white text-[#0d3878] border-[#0d3878] hover:bg-blue-50'
                        }`}
                      >
                        {isSelected ? '✓ En la terna' : '+ Agregar a terna'}
                      </button>
                    )}
                    {t.cv_filename && (
                      <button
                        type="button"
                        onClick={() => handleOpenCv(t.cv_filename, t.cv_original_name)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#0052cc]" />
                        Ver CV PDF
                      </button>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Consultar disp.
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <PaginationBar
          meta={meta}
          onPageChange={(next) => searchTalents(next)}
          label="candidatos"
        />
      </div>
    </div>
  );
}
