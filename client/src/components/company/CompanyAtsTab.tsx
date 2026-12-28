import React from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  MessageSquare,
} from 'lucide-react';
import { ApplicationStatus, Company, Job } from '../../types';
import { APPLICATION_STATUS_META } from '../../utils/format';
import { generateCandidatePdf } from '../../utils/pdfCvGenerator';

interface CompanyAtsTabProps {
  company: Company | null;
  atsJob: Job;
  atsApps: any[];
  filteredAtsApps: any[];
  zones: string[];
  atsFilter: string;
  setAtsFilter: (v: string) => void;
  atsSearch: string;
  setAtsSearch: (v: string) => void;
  atsMinMatch: number;
  setAtsMinMatch: (v: number) => void;
  atsMinExp: number;
  setAtsMinExp: (v: number) => void;
  atsZone: string;
  setAtsZone: (v: string) => void;
  atsMaxSalary: number;
  setAtsMaxSalary: (v: number) => void;
  atsOnlyPdf: boolean;
  setAtsOnlyPdf: (v: boolean) => void;
  atsSort: 'match' | 'recent' | 'exp' | 'salary';
  setAtsSort: (v: 'match' | 'recent' | 'exp' | 'salary') => void;
  selectedAppIds: number[];
  setSelectedAppIds: React.Dispatch<React.SetStateAction<number[]>>;
  bulkStatus: ApplicationStatus;
  setBulkStatus: (v: ApplicationStatus) => void;
  onBulkUpdate: () => void;
  selectedCandidateDetail: any;
  onOpenCandidateDetail: (appId: number) => void;
  onOpenChat: (appId: number, candidateName: string) => void;
  onDownloadCv: (filename: string, originalName: string) => void;
  onQuickUpdateStage: (nextStatus: ApplicationStatus, closeJob?: boolean) => void;
  stageSelect: ApplicationStatus;
  setStageSelect: (v: ApplicationStatus) => void;
  recruiterNotes: string;
  setRecruiterNotes: (v: string) => void;
  candidateFeedback: string;
  setCandidateFeedback: (v: string) => void;
  atsSavedMsg: string;
  onUpdateCandidateStage: (e: React.FormEvent) => void;
}

export default function CompanyAtsTab({
  company,
  atsJob,
  atsApps,
  filteredAtsApps,
  zones,
  atsFilter,
  setAtsFilter,
  atsSearch,
  setAtsSearch,
  atsMinMatch,
  setAtsMinMatch,
  atsMinExp,
  setAtsMinExp,
  atsZone,
  setAtsZone,
  atsMaxSalary,
  setAtsMaxSalary,
  atsOnlyPdf,
  setAtsOnlyPdf,
  atsSort,
  setAtsSort,
  selectedAppIds,
  setSelectedAppIds,
  bulkStatus,
  setBulkStatus,
  onBulkUpdate,
  selectedCandidateDetail,
  onOpenCandidateDetail,
  onOpenChat,
  onDownloadCv,
  onQuickUpdateStage,
  stageSelect,
  setStageSelect,
  recruiterNotes,
  setRecruiterNotes,
  candidateFeedback,
  setCandidateFeedback,
  atsSavedMsg,
  onUpdateCandidateStage,
}: CompanyAtsTabProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-sm text-slate-900">
            Filtros rápidos para ahorrar tiempo ({filteredAtsApps.length} de {atsApps.length}{' '}
            postulados)
          </h2>
          <button
            type="button"
            onClick={() => {
              setAtsFilter('all');
              setAtsSearch('');
              setAtsMinMatch(0);
              setAtsMinExp(0);
              setAtsZone('');
              setAtsMaxSalary(0);
              setAtsOnlyPdf(false);
              setAtsSort('match');
            }}
            className="text-xs font-bold text-[#0052cc] hover:underline"
          >
            Limpiar filtros
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={atsSearch}
            onChange={(e) => setAtsSearch(e.target.value)}
            placeholder="Buscar habilidad, nombre o respuesta..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={atsFilter}
            onChange={(e) => setAtsFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value="all">Todas las etapas</option>
            <option value="postulado">Nuevos (Postulado)</option>
            <option value="cv_visto">CV Visto</option>
            <option value="en_proceso">En Proceso</option>
            <option value="entrevista">Entrevista</option>
            <option value="finalista">Finalista</option>
            <option value="contratado">Contratado</option>
            <option value="no_seleccionado">No seleccionado</option>
          </select>
          <select
            value={atsMinMatch}
            onChange={(e) => setAtsMinMatch(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value={0}>Cualquier % Match</option>
            <option value={80}>≥ 80% Alta afinidad</option>
            <option value={60}>≥ 60% Buena afinidad</option>
          </select>
          <select
            value={atsMinExp}
            onChange={(e) => setAtsMinExp(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value={0}>Cualquier experiencia</option>
            <option value={1}>Mínimo 1 año exp.</option>
            <option value={2}>Mínimo 2 años exp.</option>
            <option value={3}>Mínimo 3 años exp.</option>
            <option value={5}>Mínimo 5 años exp.</option>
          </select>
          <select
            value={atsZone}
            onChange={(e) => setAtsZone(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value="">Todas las zonas</option>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          <select
            value={atsMaxSalary}
            onChange={(e) => setAtsMaxSalary(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value={0}>Cualquier pretensión salarial</option>
            <option value={250}>Hasta $250 USD</option>
            <option value={350}>Hasta $350 USD</option>
            <option value={500}>Hasta $500 USD</option>
            <option value={700}>Hasta $700 USD</option>
          </select>
          <select
            value={atsSort}
            onChange={(e) => setAtsSort(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value="match">Ordenar: Mayor % Match</option>
            <option value="recent">Ordenar: Más recientes</option>
            <option value="exp">Ordenar: Más experiencia</option>
            <option value="salary">Ordenar: Menor salario</option>
          </select>
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={atsOnlyPdf}
              onChange={(e) => setAtsOnlyPdf(e.target.checked)}
            />
            Solo con CV PDF adjunto
          </label>
        </div>

        {selectedAppIds.length > 0 && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0d3878]">
              {selectedAppIds.length} candidato(s) seleccionado(s)
            </span>
            <div className="flex items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as ApplicationStatus)}
                className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="en_proceso">Mover a: En Proceso</option>
                <option value="entrevista">Mover a: Entrevista</option>
                <option value="finalista">Mover a: Finalista</option>
                <option value="no_seleccionado">Mover a: Descartar</option>
              </select>
              <button
                type="button"
                onClick={onBulkUpdate}
                className="rounded-lg bg-[#0052cc] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                Aplicar a todos
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={
                  filteredAtsApps.length > 0 &&
                  filteredAtsApps.every((a) => selectedAppIds.includes(a.id))
                }
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedAppIds(filteredAtsApps.map((a) => a.id));
                  } else {
                    setSelectedAppIds([]);
                  }
                }}
              />
              Seleccionar todos ({filteredAtsApps.length})
            </label>
            <span className="text-[11px] text-slate-500">Clic para ver CV</span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {filteredAtsApps.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No hay postulantes que coincidan con los filtros seleccionados.
              </div>
            ) : (
              filteredAtsApps.map((app) => {
                const meta = APPLICATION_STATUS_META[app.status as ApplicationStatus];
                const active = selectedCandidateDetail?.application?.id === app.id;
                const checked = selectedAppIds.includes(app.id);
                return (
                  <div
                    key={app.id}
                    className={`flex items-start gap-2.5 p-3.5 transition ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedAppIds((prev) => [...prev, app.id]);
                        } else {
                          setSelectedAppIds((prev) => prev.filter((id) => id !== app.id));
                        }
                      }}
                      className="mt-1.5"
                    />
                    <button
                      type="button"
                      onClick={() => onOpenCandidateDetail(app.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold text-sm text-slate-900 truncate">
                              {app.candidate.full_name}
                            </p>
                            {app.match && (
                              <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 text-[10px] font-extrabold text-emerald-700">
                                {app.match.score}% match
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-1">
                            {app.candidate.headline}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {app.candidate.zone} • {app.candidate.experience_years} años exp.
                            {app.candidate.desired_salary
                              ? ` • $${app.candidate.desired_salary}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.color}`}
                          >
                            {meta.label}
                          </span>
                          {(app.unread_messages || 0) > 0 && (
                            <span className="rounded-full bg-[#ff5a00] px-1.5 py-0.2 text-[10px] font-bold text-white">
                              {app.unread_messages} msg
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {!selectedCandidateDetail ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              <FileText className="h-10 w-10 mx-auto text-slate-300 mb-2" />
              <p className="font-bold text-slate-700 text-sm">
                Selecciona un candidato para ver su Hoja de Vida
              </p>
              <p className="text-xs mt-1">
                Al abrir su perfil, el candidato recibirá automáticamente el estado{' '}
                <strong>CV Visto</strong>.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    {selectedCandidateDetail.candidate.full_name}
                  </h3>
                  <p className="text-sm font-medium text-[#0052cc]">
                    {selectedCandidateDetail.candidate.headline || 'Candidato'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {selectedCandidateDetail.candidate.zone} •{' '}
                    {selectedCandidateDetail.candidate.email} •{' '}
                    {selectedCandidateDetail.candidate.phone}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenChat(
                        selectedCandidateDetail.application.id,
                        selectedCandidateDetail.candidate.full_name
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Chat interno
                  </button>
                  {selectedCandidateDetail.candidate.phone && (
                    <a
                      href={`https://wa.me/${selectedCandidateDetail.candidate.phone.replace(
                        /[^\d]/g,
                        ''
                      )}?text=${encodeURIComponent(
                        `Hola ${selectedCandidateDetail.candidate.full_name}, te contactamos de ${company?.name} por tu postulación a ${atsJob.title} en Empleos Hoy.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => generateCandidatePdf(selectedCandidateDetail.candidate)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700"
                  >
                    <Download className="h-4 w-4" />
                    Descargar CV PDF
                  </button>
                  {selectedCandidateDetail.candidate.cv_filename && (
                    <button
                      onClick={() =>
                        onDownloadCv(
                          selectedCandidateDetail.candidate.cv_filename,
                          selectedCandidateDetail.candidate.cv_original_name
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#0052cc]"
                    >
                      <Download className="h-4 w-4" />
                      PDF Adjunto
                    </button>
                  )}
                </div>
              </div>

              {(selectedCandidateDetail.application.cover_note ||
                selectedCandidateDetail.application.answers?.length > 0) && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                  {selectedCandidateDetail.application.cover_note && (
                    <p>
                      <strong className="text-slate-800">Nota de presentación:</strong>{' '}
                      {selectedCandidateDetail.application.cover_note}
                    </p>
                  )}
                  {selectedCandidateDetail.application.answers?.map((ans: any, i: number) => (
                    <div key={i}>
                      <p className="font-bold text-slate-700">{ans.question}</p>
                      <p className="text-slate-600">{ans.answer}</p>
                    </div>
                  ))}
                </div>
              )}

              {selectedCandidateDetail.candidate.summary && (
                <p className="text-xs text-slate-700 leading-relaxed">
                  {selectedCandidateDetail.candidate.summary}
                </p>
              )}

              {selectedCandidateDetail.candidate.skills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedCandidateDetail.candidate.skills.map((sk: string) => (
                    <span
                      key={sk}
                      className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#0d3878]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}

              {selectedCandidateDetail.candidate.experiences?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Experiencia
                  </h4>
                  {selectedCandidateDetail.candidate.experiences.map((ex: any, i: number) => (
                    <div key={i} className="rounded-lg border border-slate-100 p-3 text-xs">
                      <p className="font-bold text-slate-900">
                        {ex.title} — {ex.company}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {ex.start_date} – {ex.end_date}
                      </p>
                      {ex.description && <p className="text-slate-600 mt-1">{ex.description}</p>}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                  Decisión rápida:
                </span>
                <button
                  type="button"
                  onClick={() => onQuickUpdateStage('en_proceso')}
                  className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  Preseleccionar
                </button>
                <button
                  type="button"
                  onClick={() => onQuickUpdateStage('entrevista')}
                  className="rounded-lg bg-purple-50 border border-purple-200 px-2.5 py-1.5 text-xs font-bold text-purple-800 hover:bg-purple-100"
                >
                  Citar entrevista
                </button>
                <button
                  type="button"
                  onClick={() => onQuickUpdateStage('contratado', true)}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                >
                  ✓ ¡Contratado y cerrar vacante!
                </button>
                <button
                  type="button"
                  onClick={() => onQuickUpdateStage('no_seleccionado')}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Descartar
                </button>
              </div>

              <form
                onSubmit={onUpdateCandidateStage}
                className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3"
              >
                <h4 className="font-bold text-xs text-[#0d3878] uppercase tracking-wider">
                  Actualizar etapa del candidato
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={stageSelect}
                    onChange={(e) => setStageSelect(e.target.value as ApplicationStatus)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                  >
                    <option value="cv_visto">CV Visto</option>
                    <option value="en_proceso">En Proceso</option>
                    <option value="entrevista">Citado a Entrevista</option>
                    <option value="finalista">Finalista</option>
                    <option value="contratado">Contratado</option>
                    <option value="no_seleccionado">No seleccionado</option>
                  </select>
                  <input
                    type="text"
                    value={recruiterNotes}
                    onChange={(e) => setRecruiterNotes(e.target.value)}
                    placeholder="Nota privada de reclutador (solo empresa)"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={candidateFeedback}
                  onChange={(e) => setCandidateFeedback(e.target.value)}
                  placeholder="Mensaje visible para el candidato (ej. Te esperamos el jueves a las 10 AM para entrevista...)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700">{atsSavedMsg}</span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-4 py-2 text-xs font-bold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Guardar etapa
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
