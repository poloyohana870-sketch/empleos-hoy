import React from 'react';
import {
  BadgeCheck,
  Ban,
  CreditCard,
  DollarSign,
  Megaphone,
  MessageCircle,
  Plus,
  Unlock,
} from 'lucide-react';
import { timeAgoEs } from '../../utils/format';
import PaginationBar, { PageMeta } from './PaginationBar';

interface AdminBillingTabProps {
  billingForm: {
    require_payment_per_job: boolean;
    price_standard_job: number;
    price_featured_job: number;
    price_pack_5: number;
    free_jobs_on_signup: number;
    job_expiration_days: number;
    billing_whatsapp: string;
    payment_instructions: string;
    announcement_banner: string;
  };
  setBillingForm: (next: any) => void;
  billingSaveMsg: string;
  onSaveBillingSettings: (e: React.FormEvent) => void;
  onGrantWelcomeBackfill: () => void;
  paymentOrders: any[];
  ordersMeta?: PageMeta;
  onOrdersPageChange: (page: number) => void;
  onOrderStatus: (orderId: number, status: 'paid' | 'rejected') => void;
  companyConsumption: any[];
  consumptionMeta?: PageMeta;
  consumptionFilter: 'all' | 'low_credits';
  lowCreditsCount: number;
  onConsumptionFilterChange: (next: 'all' | 'low_credits') => void;
  onConsumptionPageChange: (page: number) => void;
  onGrantCredit: (companyId: number, delta: number) => void;
  onSetFreeTrial: (companyId: number, days: number) => void;
  onToggleBlockUser: (userId: number) => void;
  whatsappUrl: (phone: string, text: string) => string;
}

export default function AdminBillingTab({
  billingForm,
  setBillingForm,
  billingSaveMsg,
  onSaveBillingSettings,
  onGrantWelcomeBackfill,
  paymentOrders,
  ordersMeta,
  onOrdersPageChange,
  onOrderStatus,
  companyConsumption,
  consumptionMeta,
  consumptionFilter,
  lowCreditsCount,
  onConsumptionFilterChange,
  onConsumptionPageChange,
  onGrantCredit,
  onSetFreeTrial,
  onToggleBlockUser,
  whatsappUrl,
}: AdminBillingTabProps) {
  return (
    <div className="space-y-6">
      <form
        onSubmit={onSaveBillingSettings}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-emerald-600" />
              Modelo de cobro y tarifas por anuncio
            </h2>
            <p className="text-xs text-slate-500">
              Activa el cobro obligatorio por anuncio cuando quieras empezar a cobrar cada vacante
              publicada.
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-[#0d3878] cursor-pointer">
            <input
              type="checkbox"
              checked={billingForm.require_payment_per_job}
              onChange={(e) =>
                setBillingForm({
                  ...billingForm,
                  require_payment_per_job: e.target.checked,
                })
              }
            />
            Cobrar por cada anuncio estándar
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Anuncio estándar ($ USD)
            </label>
            <input
              type="number"
              min={0}
              value={billingForm.price_standard_job}
              onChange={(e) =>
                setBillingForm({
                  ...billingForm,
                  price_standard_job: Number(e.target.value),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Gratis de bienvenida
            </label>
            <input
              type="number"
              min={0}
              max={50}
              value={billingForm.free_jobs_on_signup}
              onChange={(e) =>
                setBillingForm({
                  ...billingForm,
                  free_jobs_on_signup: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              title="Anuncios estándar gratis otorgados al verificar el correo de la empresa"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Anuncio destacado ($ USD)
            </label>
            <input
              type="number"
              min={0}
              value={billingForm.price_featured_job}
              onChange={(e) =>
                setBillingForm({
                  ...billingForm,
                  price_featured_job: Number(e.target.value),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Pack 5 anuncios ($ USD)
            </label>
            <input
              type="number"
              min={0}
              value={billingForm.price_pack_5}
              onChange={(e) =>
                setBillingForm({ ...billingForm, price_pack_5: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Vigencia anuncio (días)
            </label>
            <input
              type="number"
              min={0}
              max={365}
              value={billingForm.job_expiration_days}
              onChange={(e) =>
                setBillingForm({
                  ...billingForm,
                  job_expiration_days: Math.max(0, Math.min(365, Number(e.target.value) || 0)),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              title="Días antes de pausar automáticamente una vacante activa (0 = sin vencimiento)"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              WhatsApp de cobranza
            </label>
            <input
              type="text"
              value={billingForm.billing_whatsapp}
              onChange={(e) =>
                setBillingForm({ ...billingForm, billing_whatsapp: e.target.value })
              }
              placeholder="584145550000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Instrucciones de pago visibles para empresas (Pago Móvil / Banco / Zelle / Binance)
            </label>
            <input
              type="text"
              value={billingForm.payment_instructions}
              onChange={(e) =>
                setBillingForm({ ...billingForm, payment_instructions: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
              <Megaphone className="h-3.5 w-3.5 text-[#0052cc]" />
              Aviso / Banner global en portada (déjalo vacío para ocultarlo)
            </label>
            <input
              type="text"
              value={billingForm.announcement_banner}
              onChange={(e) =>
                setBillingForm({ ...billingForm, announcement_banner: e.target.value })
              }
              placeholder="Ej. Promoción de lanzamiento: publica tu vacante hoy con 50% de descuento..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGrantWelcomeBackfill}
              className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-800"
            >
              Completar bienvenida a empresas verificadas
            </button>
            <span className="text-xs font-bold text-emerald-700">{billingSaveMsg}</span>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-5 py-2 text-xs font-bold text-white"
          >
            Guardar tarifas y datos de cobro
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-display font-bold text-sm text-slate-900 flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[#0052cc]" />
          Órdenes de pago por verificar ({ordersMeta?.total ?? paymentOrders.length})
        </div>
        {paymentOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aún no hay órdenes de pago registradas. Cuando una empresa publique un anuncio pago o
            solicite un Pack 5, aparecerá aquí para aprobarlo.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paymentOrders.map((o: any) => (
              <div
                key={o.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900">
                      Orden #{o.id} — {o.company_name}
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
                        ? 'Pagado'
                        : o.status === 'rejected'
                        ? 'Rechazado'
                        : 'Pendiente'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Concepto:{' '}
                    <strong>
                      {o.plan_type === 'featured_job'
                        ? 'Anuncio Destacado'
                        : o.plan_type === 'pack_5'
                        ? 'Pack 5 Anuncios'
                        : 'Anuncio Estándar'}
                    </strong>
                    {o.job_title ? ` (${o.job_title})` : ''} • Método: {o.payment_method} • Ref:{' '}
                    <strong>{o.reference_code || 'Sin referencia aún'}</strong> •{' '}
                    {timeAgoEs(o.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(o.company_whatsapp || o.company_phone) && (
                    <a
                      href={whatsappUrl(
                        o.company_whatsapp || o.company_phone,
                        `Hola ${o.company_name}, te escribimos de Empleos Hoy sobre la Orden #${o.id} ($${o.amount_usd} USD) para activar tu publicación.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  {o.status === 'pending' && (
                    <>
                      <button
                        onClick={() => onOrderStatus(o.id, 'paid')}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        ✓ Aprobar pago y activar
                      </button>
                      <button
                        onClick={() => onOrderStatus(o.id, 'rejected')}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
                      >
                        Rechazar
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <PaginationBar meta={ordersMeta} onPageChange={onOrdersPageChange} label="órdenes" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="font-display font-bold text-sm text-slate-900">
            Monitoreo por empresa (anuncios publicados, contratados y cobranza directa)
          </span>
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onConsumptionFilterChange('all')}
              className={`rounded-lg px-3 py-1 font-bold border transition ${
                consumptionFilter === 'all'
                  ? 'bg-[#0d3878] text-white border-[#0d3878]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => onConsumptionFilterChange('low_credits')}
              className={`rounded-lg px-3 py-1 font-bold border transition ${
                consumptionFilter === 'low_credits'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              Por renovar ({lowCreditsCount})
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {companyConsumption.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-500">
              {consumptionFilter === 'low_credits'
                ? 'No hay empresas con 0 créditos pendientes por renovar ahora mismo.'
                : 'No hay empresas registradas todavía.'}
            </div>
          )}
          {companyConsumption.map((cc: any) => {
            const hasActiveTrial =
              Boolean(cc.free_trial_until) &&
              new Date(cc.free_trial_until).getTime() > Date.now();
            const needsRenewal = Number(cc.job_credits || 0) <= 0 && !hasActiveTrial;
            return (
              <div
                key={cc.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900">{cc.name}</span>
                    {cc.is_verified && <BadgeCheck className="h-4 w-4 text-[#0052cc]" />}
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-[#0d3878]">
                      {cc.job_credits} crédito(s)
                    </span>
                    {needsRenewal && (
                      <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        Sin créditos — lista para renovar
                      </span>
                    )}
                    {hasActiveTrial && (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Pase Libre hasta {new Date(cc.free_trial_until).toLocaleDateString('es-VE')}
                      </span>
                    )}
                    {Boolean(cc.owner_blocked) && (
                      <span className="rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                        Suspendida
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Anuncios totales: <strong>{cc.total_jobs}</strong> (Activos: {cc.active_jobs}) •
                    Contratados: <strong>{cc.hired_count}</strong> • Pagado:{' '}
                    <strong className="text-emerald-700">${cc.total_paid_usd} USD</strong> •{' '}
                    {cc.owner_email}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => onGrantCredit(cc.id, 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    title="Dar 1 crédito de publicación"
                  >
                    <Plus className="h-3.5 w-3.5" />1 crédito
                  </button>
                  <button
                    onClick={() => onSetFreeTrial(cc.id, 7)}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    title="Dar 7 días gratis de publicación estándar"
                  >
                    +7d gratis
                  </button>
                  <button
                    onClick={() => onSetFreeTrial(cc.id, 30)}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    title="Dar 30 días gratis de publicación estándar"
                  >
                    +30d gratis
                  </button>
                  {hasActiveTrial && (
                    <button
                      onClick={() => onSetFreeTrial(cc.id, 0)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                    >
                      Quitar pase
                    </button>
                  )}
                  {cc.user_id && (
                    <button
                      onClick={() => onToggleBlockUser(cc.user_id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold border ${
                        cc.owner_blocked
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {cc.owner_blocked ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" /> Reactivar
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" /> Suspender
                        </>
                      )}
                    </button>
                  )}
                  {(cc.whatsapp || cc.owner_phone) && (
                    <a
                      href={whatsappUrl(
                        cc.whatsapp || cc.owner_phone,
                        needsRenewal
                          ? `Hola equipo de ${cc.name}, te saludamos de Empleos Hoy. Notamos que ya agotaste tus créditos disponibles; si necesitas seguir contratando, tenemos el Pack 5 Anuncios ($${billingForm.price_pack_5} USD) o anuncios destacados desde $${billingForm.price_featured_job} USD. ¿Te activamos uno?`
                          : `Hola equipo de ${cc.name}, te saludamos de Empleos Hoy. Vemos que tienes ${cc.total_jobs} vacante(s) publicadas en nuestro portal; te escribimos para coordinar tus anuncios o paquetes promocionales.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Cobrar / WhatsApp
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <PaginationBar
          meta={consumptionMeta}
          onPageChange={onConsumptionPageChange}
          label="empresas"
        />
      </div>
    </div>
  );
}
