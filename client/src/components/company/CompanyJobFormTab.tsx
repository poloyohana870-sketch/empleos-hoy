import React from 'react';
import { ScreeningQuestion } from '../../types';

interface CompanyJobFormTabProps {
  editingJobId: number | null;
  jobForm: any;
  setJobForm: (next: any) => void;
  categories: string[];
  zones: string[];
  billing: any;
  questions: ScreeningQuestion[];
  setQuestions: (q: ScreeningQuestion[]) => void;
  newQuestionText: string;
  setNewQuestionText: (s: string) => void;
  onResetForm: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function CompanyJobFormTab({
  editingJobId,
  jobForm,
  setJobForm,
  categories,
  zones,
  billing,
  questions,
  setQuestions,
  newQuestionText,
  setNewQuestionText,
  onResetForm,
  onSubmit,
}: CompanyJobFormTabProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-slate-900">
          {editingJobId ? 'Editar vacante' : 'Publicar nueva oferta de empleo'}
        </h2>
        {editingJobId && (
          <button
            type="button"
            onClick={onResetForm}
            className="text-xs font-bold text-slate-500 hover:underline"
          >
            Cancelar edición
          </button>
        )}
      </div>

      {!editingJobId && billing?.company && billing?.settings?.require_payment_per_job && (
        <>
          {billing.company.has_free_trial ? null : billing.company.job_credits > 0 ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-[#0d3878]">
              Te quedan <strong>{billing.company.job_credits}</strong> anuncio(s) estándar disponible(s)
              {billing.company.plan_name === 'Bienvenida' ? ' de bienvenida' : ''}. Esta publicación
              descontará 1 crédito (los destacados son opcionales y pagos).
            </div>
          ) : !billing.company.email_verified &&
            !billing.company.welcome_credits_granted &&
            (billing.settings.free_jobs_on_signup || 0) > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
              Verifica tu correo en la barra superior para recibir tus{' '}
              <strong>{billing.settings.free_jobs_on_signup} anuncio(s) estándar gratis</strong> de
              bienvenida antes de publicar.
            </div>
          ) : null}
        </>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Título del cargo *
          </label>
          <input
            type="text"
            required
            value={jobForm.title}
            onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
            placeholder="Ej. Asesor de Ventas en Tienda / Analista Contable"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Área *</label>
          <select
            value={jobForm.category}
            onChange={(e) => setJobForm({ ...jobForm, category: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Zona / Ubicación *
          </label>
          <select
            value={jobForm.zone}
            onChange={(e) => setJobForm({ ...jobForm, zone: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Modalidad</label>
          <select
            value={jobForm.modality}
            onChange={(e) => setJobForm({ ...jobForm, modality: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="Presencial">Presencial</option>
            <option value="Híbrido">Híbrido</option>
            <option value="Remoto">Remoto</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de contrato</label>
          <select
            value={jobForm.contract_type}
            onChange={(e) => setJobForm({ ...jobForm, contract_type: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="Tiempo completo">Tiempo completo</option>
            <option value="Medio tiempo">Medio tiempo</option>
            <option value="Por contrato">Por contrato</option>
            <option value="Pasantía">Pasantía</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Salario mínimo / máximo ({jobForm.salary_currency})
          </label>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              value={jobForm.salary_min}
              onChange={(e) => setJobForm({ ...jobForm, salary_min: Number(e.target.value) })}
              placeholder="Mín"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={jobForm.salary_max}
              onChange={(e) => setJobForm({ ...jobForm, salary_max: Number(e.target.value) })}
              placeholder="Máx"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={jobForm.salary_currency}
              onChange={(e) => setJobForm({ ...jobForm, salary_currency: e.target.value })}
              className="rounded-lg border border-slate-300 px-2 py-2 text-sm bg-white"
            >
              <option value="USD">USD</option>
              <option value="Bs">Bs</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Experiencia</label>
            <select
              value={jobForm.experience_level}
              onChange={(e) => setJobForm({ ...jobForm, experience_level: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option>Sin experiencia / Junior</option>
              <option>1-2 años</option>
              <option>2-3 años</option>
              <option>3-5 años</option>
              <option>+5 años</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">N° vacantes</label>
            <input
              type="number"
              min={1}
              value={jobForm.vacancies_count}
              onChange={(e) => setJobForm({ ...jobForm, vacancies_count: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="sm:col-span-2 flex flex-wrap gap-5">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={jobForm.show_salary}
              onChange={(e) => setJobForm({ ...jobForm, show_salary: e.target.checked })}
            />
            Mostrar rango salarial públicamente
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700">
            <input
              type="checkbox"
              checked={jobForm.is_urgent}
              onChange={(e) => setJobForm({ ...jobForm, is_urgent: e.target.checked })}
            />
            Marcar como contratación urgente
          </label>
          {!editingJobId && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800">
              <input
                type="checkbox"
                checked={jobForm.is_featured}
                onChange={(e) => setJobForm({ ...jobForm, is_featured: e.target.checked })}
              />
              Anuncio Destacado (${billing?.settings?.price_featured_job ?? 10} USD — aparece primero)
            </label>
          )}
        </div>

        {!editingJobId && billing && (
          <div className="sm:col-span-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-[#0d3878]">
            {jobForm.is_featured ? (
              <span>
                <strong>Anuncio Destacado:</strong> ${billing.settings.price_featured_job} USD. Al
                publicar podrás reportar tu Pago Móvil / Zelle o escribirnos por WhatsApp para
                activarlo.
              </span>
            ) : billing.company.has_free_trial && billing.company.free_trial_until ? (
              <span>
                <strong>Pase Libre activo:</strong> Puedes publicar vacantes estándar sin costo
                hasta el{' '}
                <strong>
                  {new Date(billing.company.free_trial_until).toLocaleDateString('es-VE')}
                </strong>
                .
              </span>
            ) : billing.settings.require_payment_per_job ? (
              billing.company.job_credits > 0 ? (
                <span>
                  Tienes <strong>{billing.company.job_credits} crédito(s)</strong> disponibles. Esta
                  publicación consumirá 1 crédito y se activará al instante.
                </span>
              ) : (
                <span>
                  <strong>Tarifa por anuncio estándar:</strong>{' '}
                  ${billing.settings.price_standard_job} USD (o compra un paquete de 5 por $
                  {billing.settings.price_pack_5} USD en <em>Planes y Pagos</em>).
                </span>
              )
            ) : (
              <span>
                <strong>Publicación estándar gratuita activa.</strong> Puedes publicar sin costo o
                marcar "Anuncio Destacado" para aparecer en los primeros lugares.
              </span>
            )}
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Descripción del puesto *
          </label>
          <textarea
            required
            rows={4}
            value={jobForm.description}
            onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
            placeholder="Describe las responsabilidades principales, horario y lugar de trabajo en Guanare..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Requisitos (uno por línea)
          </label>
          <textarea
            rows={4}
            value={jobForm.requirementsText}
            onChange={(e) => setJobForm({ ...jobForm, requirementsText: e.target.value })}
            placeholder={'Bachiller o TSU\nExperiencia mínima 1 año\nResidencia en Guanare'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Beneficios (uno por línea)
          </label>
          <textarea
            rows={4}
            value={jobForm.benefitsText}
            onChange={(e) => setJobForm({ ...jobForm, benefitsText: e.target.value })}
            placeholder={'Bono por metas\nBeneficios de ley\nBuen ambiente laboral'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
          Preguntas filtro para candidatos (opcional)
        </h3>
        {questions.map((q, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-2 text-xs"
          >
            <span>
              {idx + 1}. {q.question}
            </span>
            <button
              type="button"
              onClick={() => setQuestions(questions.filter((_, i) => i !== idx))}
              className="text-rose-600 font-bold"
            >
              Quitar
            </button>
          </div>
        ))}
        <div className="flex gap-2">
          <input
            type="text"
            value={newQuestionText}
            onChange={(e) => setNewQuestionText(e.target.value)}
            placeholder="Ej. ¿Tienes disponibilidad para trabajar fines de semana?"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (!newQuestionText.trim()) return;
              setQuestions([
                ...questions,
                { id: Date.now(), question: newQuestionText.trim(), required: true },
              ]);
              setNewQuestionText('');
            }}
            className="rounded-lg bg-[#0052cc] px-4 py-2 text-xs font-bold text-white"
          >
            Agregar pregunta
          </button>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-6 py-3 text-sm font-extrabold text-white shadow-sm"
        >
          {editingJobId ? 'Guardar cambios' : 'Publicar vacante ahora'}
        </button>
      </div>
    </form>
  );
}
