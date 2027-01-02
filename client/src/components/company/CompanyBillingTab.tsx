import React from 'react';
import { MessageCircle } from 'lucide-react';
import { Company } from '../../types';
import { timeAgoEs } from '../../utils/format';

interface CompanyBillingTabProps {
  company: Company | null;
  billing: any;
  billingMsg: string;
  refEdits: Record<number, { method: string; ref: string }>;
  setRefEdits: React.Dispatch<React.SetStateAction<Record<number, { method: string; ref: string }>>>;
  onGoPublish: () => void;
  onRequestPack: (planType: 'pack_5' | 'featured_job') => void;
  onSubmitOrderReference: (orderId: number) => void;
}

export default function CompanyBillingTab({
  company,
  billing,
  billingMsg,
  refEdits,
  setRefEdits,
  onGoPublish,
  onRequestPack,
  onSubmitOrderReference,
}: CompanyBillingTabProps) {
  return (
    <div className="space-y-6">
      {billing.company.has_free_trial && billing.company.free_trial_until && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-emerald-900">
              ★ Tienes un Pase Libre activo en Empleos Hoy
            </p>
            <p className="text-xs text-emerald-800 mt-0.5">
              Tus vacantes estándar se activan automáticamente sin costo hasta el{' '}
              <strong>
                {new Date(billing.company.free_trial_until).toLocaleDateString('es-VE')}
              </strong>
              . Los anuncios destacados siguen siendo opcionales.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoPublish}
            className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
          >
            Publicar ahora
          </button>
        </div>
      )}

      {!billing.company.has_free_trial &&
        !billing.company.email_verified &&
        !billing.company.welcome_credits_granted &&
        (billing.settings.free_jobs_on_signup || 0) > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
            <p className="text-sm font-bold text-amber-900">
              Verifica tu correo para activar tus {billing.settings.free_jobs_on_signup} anuncio(s) estándar gratis
            </p>
            <p className="text-xs text-amber-800 mt-0.5">
              Ingresa el código de 6 dígitos en la barra superior para recibir automáticamente tus
              créditos de bienvenida. Los anuncios destacados son opcionales.
            </p>
          </div>
        )}

      {!billing.company.has_free_trial && billing.company.job_credits > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-[#0d3878]">
              Tienes {billing.company.job_credits} anuncio(s) estándar disponible(s)
            </p>
            <p className="text-xs text-slate-700 mt-0.5">
              Se descontará 1 crédito automáticamente cada vez que publiques una vacante estándar.
              Los anuncios destacados siguen siendo opcionales.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoPublish}
            className="shrink-0 rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-4 py-2 text-xs font-bold text-white"
          >
            Publicar ahora
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <p className="text-xs font-bold uppercase text-slate-500">Anuncio Estándar</p>
          <p className="text-3xl font-extrabold text-[#0d3878]">
            {billing.company.has_free_trial
              ? 'Pase Libre'
              : billing.settings.require_payment_per_job
              ? `$${billing.settings.price_standard_job} USD`
              : 'Gratis'}
          </p>
          <p className="text-xs text-slate-600">
            Publicación completa con filtros ATS, chat con candidatos y descarga de CVs.
          </p>
          <button
            type="button"
            onClick={onGoPublish}
            className="mt-2 w-full rounded-xl border border-[#0052cc] py-2 text-xs font-bold text-[#0052cc] hover:bg-blue-50"
          >
            Publicar vacante
          </button>
        </div>

        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-5 space-y-2">
          <p className="text-xs font-bold uppercase text-amber-800">★ Anuncio Destacado</p>
          <p className="text-3xl font-extrabold text-amber-700">
            ${billing.settings.price_featured_job} USD
          </p>
          <p className="text-xs text-slate-700">
            Aparece en los primeros lugares del buscador con etiqueta dorada.
          </p>
          <button
            type="button"
            onClick={onGoPublish}
            className="mt-2 w-full rounded-xl bg-amber-600 hover:bg-amber-700 py-2 text-xs font-bold text-white"
          >
            Publicar destacada
          </button>
        </div>

        <div className="rounded-2xl border-2 border-[#0052cc] bg-blue-50/40 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase text-[#0d3878]">Pack 5 Anuncios</p>
            <span className="rounded-full bg-[#0052cc] px-2 py-0.5 text-[10px] font-bold text-white">
              Créditos: {billing.company.job_credits}
            </span>
          </div>
          <p className="text-3xl font-extrabold text-[#0d3878]">
            ${billing.settings.price_pack_5} USD
          </p>
          <p className="text-xs text-slate-700">
            Ahorra comprando 5 créditos de publicación para usarlos cuando necesites contratar.
          </p>
          <button
            type="button"
            onClick={() => onRequestPack('pack_5')}
            className="mt-2 w-full rounded-xl bg-[#0052cc] hover:bg-[#0d3878] py-2 text-xs font-bold text-white"
          >
            Solicitar Pack 5
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-bold text-sm text-slate-900">
            Datos para realizar tu pago (Empleos Hoy)
          </h3>
          <p className="text-xs text-slate-700 mt-1">{billing.settings.payment_instructions}</p>
        </div>
        <a
          href={`https://wa.me/${String(billing.settings.billing_whatsapp || '').replace(
            /[^\d]/g,
            ''
          )}?text=${encodeURIComponent(
            `Hola equipo de Empleos Hoy, soy de ${company?.name} y quiero reportar/coordinar un pago de anuncio.`
          )}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shrink-0"
        >
          <MessageCircle className="h-4 w-4" />
          Enviar comprobante por WhatsApp
        </a>
      </div>

      {billingMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800">
          {billingMsg}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-display font-bold text-sm text-slate-900">
          Mis Órdenes y Pagos ({billing.orders.length})
        </div>
        {billing.orders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No tienes órdenes de pago registradas todavía.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {billing.orders.map((o: any) => {
              const edit = refEdits[o.id] || {
                method: o.payment_method || 'Pago Móvil',
                ref: o.reference_code || '',
              };
              return (
                <div
                  key={o.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">
                        Orden #{o.id} —{' '}
                        {o.plan_type === 'featured_job'
                          ? 'Anuncio Destacado'
                          : o.plan_type === 'pack_5'
                          ? 'Pack 5 Anuncios'
                          : 'Anuncio Estándar'}
                      </span>
                      <span className="font-extrabold text-emerald-700 text-sm">
                        ${o.amount_usd} USD
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          o.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : o.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {o.status === 'paid'
                          ? 'Pagado y Activo'
                          : o.status === 'rejected'
                          ? 'Rechazado'
                          : 'Pendiente verificación'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {o.job_title ? `Vacante: ${o.job_title} • ` : ''}
                      {timeAgoEs(o.created_at)}
                      {o.reference_code ? ` • Ref: ${o.reference_code}` : ''}
                    </p>
                  </div>

                  {o.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={edit.method}
                        onChange={(e) =>
                          setRefEdits((prev) => ({
                            ...prev,
                            [o.id]: { ...edit, method: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option>Pago Móvil</option>
                        <option>Transferencia</option>
                        <option>Binance Pay</option>
                        <option>Zelle</option>
                        <option>Efectivo</option>
                      </select>
                      <input
                        type="text"
                        value={edit.ref}
                        onChange={(e) =>
                          setRefEdits((prev) => ({
                            ...prev,
                            [o.id]: { ...edit, ref: e.target.value },
                          }))
                        }
                        placeholder="N° referencia o comprobante"
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => onSubmitOrderReference(o.id)}
                        className="rounded-lg bg-[#0052cc] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Reportar pago
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
