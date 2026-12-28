import React, { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  DollarSign,
  Download,
  ExternalLink,
  Flag,
  HardDrive,
  Image,
  KeyRound,
  Mail,
  Megaphone,
  MessageCircle,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api';
import BrandLogo, { notifyBrandLogoUpdated } from '../components/BrandLogo';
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
  const [tab, setTab] = useState<'billing' | 'hires' | 'companies' | 'jobs' | 'users' | 'reports' | 'system'>(
    'billing'
  );
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [generatedCodeInfo, setGeneratedCodeInfo] = useState<string>('');
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [systemLoading, setSystemLoading] = useState(false);
  const [siteLogoFilename, setSiteLogoFilename] = useState('');
  const [siteLogoMode, setSiteLogoMode] = useState<'icon' | 'full'>('icon');
  const [brandLogoBusy, setBrandLogoBusy] = useState(false);
  const [brandLogoMsg, setBrandLogoMsg] = useState('');
  const [brandLogoError, setBrandLogoError] = useState('');

  const [billingForm, setBillingForm] = useState({
    require_payment_per_job: false,
    price_standard_job: 5,
    price_featured_job: 10,
    price_pack_5: 20,
    billing_whatsapp: '584121548785',
    payment_instructions: '',
    announcement_banner: '',
  });
  const [billingSaveMsg, setBillingSaveMsg] = useState('');

  const loadOverview = async () => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<any>('/api/admin/overview');
      setData(res);
      if (res.billing_settings) {
        setBillingForm({
          announcement_banner: '',
          ...res.billing_settings,
        });
        setSiteLogoFilename(res.billing_settings.site_logo_filename || '');
        setSiteLogoMode(res.billing_settings.site_logo_mode === 'full' ? 'full' : 'icon');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [user]);

  const loadSystemStatus = async () => {
    if (!user || user.role !== 'admin') return;
    setSystemLoading(true);
    try {
      const res = await apiRequest<any>('/api/admin/system-status');
      setSystemStatus(res);
    } finally {
      setSystemLoading(false);
    }
  };

  const handleUploadBrandLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBrandLogoError('');
    setBrandLogoMsg('');
    setBrandLogoBusy(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);
      formData.append('mode', siteLogoMode);
      const res = await apiRequest<{ site_logo_filename: string; site_logo_mode: 'icon' | 'full' }>(
        '/api/admin/brand-logo',
        { method: 'POST', body: formData }
      );
      setSiteLogoFilename(res.site_logo_filename);
      setSiteLogoMode(res.site_logo_mode);
      notifyBrandLogoUpdated({ filename: res.site_logo_filename, mode: res.site_logo_mode });
      setBrandLogoMsg('Logo de Empleos Hoy actualizado en todo el sitio.');
      if (tab === 'system') loadSystemStatus();
    } catch (err: any) {
      setBrandLogoError(err.message || 'No se pudo subir el logo.');
    } finally {
      setBrandLogoBusy(false);
    }
  };

  const handleChangeBrandLogoMode = async (nextMode: 'icon' | 'full') => {
    setBrandLogoError('');
    setBrandLogoMsg('');
    setBrandLogoBusy(true);
    try {
      await apiRequest('/api/admin/brand-logo/mode', {
        method: 'PATCH',
        body: JSON.stringify({ mode: nextMode }),
      });
      setSiteLogoMode(nextMode);
      notifyBrandLogoUpdated({ filename: siteLogoFilename, mode: nextMode });
      setBrandLogoMsg('Modo de visualización actualizado.');
    } catch (err: any) {
      setBrandLogoError(err.message || 'No se pudo cambiar el modo.');
    } finally {
      setBrandLogoBusy(false);
    }
  };

  const handleResetBrandLogo = async () => {
    setBrandLogoError('');
    setBrandLogoMsg('');
    setBrandLogoBusy(true);
    try {
      await apiRequest('/api/admin/brand-logo', { method: 'DELETE' });
      setSiteLogoFilename('');
      notifyBrandLogoUpdated({ filename: '', mode: siteLogoMode });
      setBrandLogoMsg('Se restauró el logo original de Empleos Hoy.');
      if (tab === 'system') loadSystemStatus();
    } catch (err: any) {
      setBrandLogoError(err.message || 'No se pudo restaurar el logo.');
    } finally {
      setBrandLogoBusy(false);
    }
  };

  useEffect(() => {
    if (tab === 'system' && user?.role === 'admin') {
      loadSystemStatus();
    }
  }, [tab, user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldCheck className="h-12 w-12 mx-auto text-emerald-600 mb-3" />
        <h1 className="font-display text-xl font-bold text-slate-900">
          Panel de Administración — Empleos Hoy
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Inicia sesión con una cuenta de Administrador para gestionar cobros, verificar empresas y
          supervisar contrataciones.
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

  const handleSaveBillingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingSaveMsg('');
    await apiRequest('/api/admin/billing/settings', {
      method: 'PUT',
      body: JSON.stringify(billingForm),
    });
    setBillingSaveMsg('Configuración de tarifas y cobros guardada.');
    setTimeout(() => setBillingSaveMsg(''), 3500);
    loadOverview();
  };

  const handleOrderStatus = async (orderId: number, status: 'paid' | 'rejected') => {
    await apiRequest(`/api/admin/billing/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadOverview();
  };

  const handleGrantCredit = async (companyId: number, delta: number) => {
    await apiRequest(`/api/admin/companies/${companyId}/credits`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    });
    loadOverview();
  };

  const handleGenerateUserCode = async (userId: number) => {
    setGeneratedCodeInfo('');
    const res = await apiRequest<{ code: string; user: { email: string; full_name: string } }>(
      `/api/admin/users/${userId}/reset-code`,
      { method: 'POST' }
    );
    setGeneratedCodeInfo(
      `Código generado para ${res.user.full_name} (${res.user.email}): ${res.code} (válido 60 min)`
    );
    loadOverview();
  };

  const handleSetFreeTrial = async (companyId: number, days: number) => {
    await apiRequest(`/api/admin/companies/${companyId}/free-trial`, {
      method: 'POST',
      body: JSON.stringify({ days }),
    });
    loadOverview();
  };

  const handleToggleBlockUser = async (userId: number) => {
    await apiRequest(`/api/admin/users/${userId}/block`, { method: 'PATCH' });
    loadOverview();
  };

  const handleDeleteJob = async (jobId: number) => {
    if (!window.confirm('¿Eliminar permanentemente esta vacante y sus postulaciones?')) return;
    await apiRequest(`/api/admin/jobs/${jobId}`, { method: 'DELETE' });
    loadOverview();
  };

  const exportHiresCsv = () => {
    if (!data?.hires) return;
    const headers = [
      'Empresa',
      'Vacante',
      'Zona',
      'Candidato',
      'Email',
      'Telefono',
      'Confirmado_Candidato',
      'Fecha',
    ];
    const rows = data.hires.map((h: any) => [
      `"${(h.company_name || '').replace(/"/g, '""')}"`,
      `"${(h.job_title || '').replace(/"/g, '""')}"`,
      `"${(h.job_zone || '').replace(/"/g, '""')}"`,
      `"${(h.candidate_name || '').replace(/"/g, '""')}"`,
      `"${h.candidate_email || ''}"`,
      `"${h.candidate_phone || ''}"`,
      h.candidate_confirmed_hire === 1
        ? 'Si'
        : h.candidate_confirmed_hire === -1
        ? 'No'
        : 'Pendiente',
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

  const whatsappUrl = (phone: string, text: string) => {
    const clean = String(phone || '').replace(/[^\d]/g, '');
    return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="ct-gradient rounded-2xl p-6 text-white">
        <h1 className="font-display text-2xl font-extrabold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-emerald-300" />
          Centro de Cobros, Contrataciones y Moderación — Empleos Hoy
        </h1>
        <p className="text-xs sm:text-sm text-blue-100 mt-1">
          Configura tarifas por anuncio, aprueba pagos de empresas, monitorea consumo y contacta por
          WhatsApp en 1 clic.
        </p>
      </div>

      {loading || !data ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              {
                label: 'Ingresos cobrados',
                val: `$${data.billing_stats?.total_revenue_usd || 0}`,
                color: 'text-emerald-700',
              },
              {
                label: 'Pagos por verificar',
                val: `${data.billing_stats?.pending_payments_count || 0} ($${
                  data.billing_stats?.pending_payments_usd || 0
                })`,
                color: 'text-amber-700',
              },
              {
                label: 'Contratados portal',
                val: data.stats.hired_count,
                color: 'text-emerald-600',
              },
              {
                label: 'Vacantes activas',
                val: data.stats.active_jobs,
                color: 'text-[#0d3878]',
              },
              {
                label: 'Vacantes cerradas',
                val: data.stats.closed_jobs,
                color: 'text-slate-700',
              },
              {
                label: 'Empresas verificadas',
                val: `${data.stats.verified_companies}/${data.stats.companies}`,
                color: 'text-[#0052cc]',
              },
              {
                label: 'Postulaciones',
                val: data.stats.applications,
                color: 'text-[#ff5a00]',
              },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">{k.label}</p>
                <p className={`text-xl font-extrabold mt-1 ${k.color}`}>{k.val}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'billing',
                label: `Cobros y Planes (${data.payment_orders?.length || 0})`,
              },
              { id: 'hires', label: `Contrataciones (${data.hires?.length || 0})` },
              { id: 'companies', label: `Empresas (${data.companies.length})` },
              { id: 'jobs', label: `Vacantes (${data.jobs.length})` },
              {
                id: 'users',
                label: `Soporte y Claves (${data.password_resets?.length || 0})`,
              },
              { id: 'reports', label: `Reportes (${data.reports.length})` },
              { id: 'system', label: 'Marca y Sistema' },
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

          {/* TAB: BILLING & MONITORING */}
          {tab === 'billing' && (
            <div className="space-y-6">
              {/* Settings Form */}
              <form
                onSubmit={handleSaveBillingSettings}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-emerald-600" />
                      Modelo de cobro y tarifas por anuncio
                    </h2>
                    <p className="text-xs text-slate-500">
                      Activa el cobro obligatorio por anuncio cuando quieras empezar a cobrar cada
                      vacante publicada.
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  <div className="sm:col-span-2 lg:col-span-4">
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
                  <div className="sm:col-span-2 lg:col-span-4">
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

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700">{billingSaveMsg}</span>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-5 py-2 text-xs font-bold text-white"
                  >
                    Guardar tarifas y datos de cobro
                  </button>
                </div>
              </form>

              {/* Payment Orders */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 font-display font-bold text-sm text-slate-900 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#0052cc]" />
                  Órdenes de pago por verificar ({data.payment_orders?.length || 0})
                </div>
                {(!data.payment_orders || data.payment_orders.length === 0) ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Aún no hay órdenes de pago registradas. Cuando una empresa publique un anuncio
                    pago o solicite un Pack 5, aparecerá aquí para aprobarlo.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.payment_orders.map((o: any) => (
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
                            {o.job_title ? ` (${o.job_title})` : ''} • Método: {o.payment_method} •
                            Ref: <strong>{o.reference_code || 'Sin referencia aún'}</strong> •{' '}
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
                                onClick={() => handleOrderStatus(o.id, 'paid')}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                              >
                                ✓ Aprobar pago y activar
                              </button>
                              <button
                                onClick={() => handleOrderStatus(o.id, 'rejected')}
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
              </div>

              {/* Per-Company Monitoring & Direct Collection */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 font-display font-bold text-sm text-slate-900">
                  Monitoreo por empresa (anuncios publicados, contratados y cobranza directa)
                </div>
                <div className="divide-y divide-slate-100">
                  {(data.company_consumption || []).map((cc: any) => {
                    const hasActiveTrial =
                      Boolean(cc.free_trial_until) &&
                      new Date(cc.free_trial_until).getTime() > Date.now();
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
                          Anuncios totales: <strong>{cc.total_jobs}</strong> (Activos:{' '}
                          {cc.active_jobs}) • Contratados: <strong>{cc.hired_count}</strong> •
                          Pagado: <strong className="text-emerald-700">${cc.total_paid_usd} USD</strong>{' '}
                          • {cc.owner_email}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => handleGrantCredit(cc.id, 1)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          title="Dar 1 crédito de publicación"
                        >
                          <Plus className="h-3.5 w-3.5" />1 crédito
                        </button>
                        <button
                          onClick={() => handleSetFreeTrial(cc.id, 7)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                          title="Dar 7 días gratis de publicación estándar"
                        >
                          +7d gratis
                        </button>
                        <button
                          onClick={() => handleSetFreeTrial(cc.id, 30)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                          title="Dar 30 días gratis de publicación estándar"
                        >
                          +30d gratis
                        </button>
                        {hasActiveTrial && (
                          <button
                            onClick={() => handleSetFreeTrial(cc.id, 0)}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            Quitar pase
                          </button>
                        )}
                        {cc.user_id && (
                          <button
                            onClick={() => handleToggleBlockUser(cc.user_id)}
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
                              `Hola equipo de ${cc.name}, te saludamos de Empleos Hoy. Vemos que tienes ${cc.total_jobs} vacante(s) publicadas en nuestro portal de Guanare; te escribimos para coordinar tus anuncios o paquetes promocionales.`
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
              </div>
            </div>
          )}

          {tab === 'hires' && (
            <div className="space-y-5">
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
                              ? '✓ Doble confirmación'
                              : h.candidate_confirmed_hire === -1
                              ? 'Candidato sigue buscando'
                              : 'Reportado por empresa'}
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
                {data.companies.map((c: any) => {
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
                        onClick={() => handleSetFreeTrial(c.id, 7)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        +7d gratis
                      </button>
                      <button
                        onClick={() => handleSetFreeTrial(c.id, 15)}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                      >
                        +15d gratis
                      </button>
                      {hasActiveTrial && (
                        <button
                          onClick={() => handleSetFreeTrial(c.id, 0)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-600"
                        >
                          Quitar pase
                        </button>
                      )}
                      {c.user_id && (
                        <button
                          onClick={() => handleToggleBlockUser(c.user_id)}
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
                        onClick={() => toggleVerifyCompany(c.id)}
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
                    <button
                      onClick={() => handleDeleteJob(j.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                      title="Eliminar vacante permanentemente"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-5">
              {/* Active Password Recovery Requests */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 font-display font-bold text-sm text-slate-900 flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#ff5a00]" />
                  Solicitudes activas de recuperación de clave ({data.password_resets?.length || 0})
                </div>
                {!data.password_resets || data.password_resets.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">
                    No hay códigos activos pendientes. Cuando un usuario o empresa use{' '}
                    <strong>¿Olvidaste tu contraseña?</strong> sin correo automático, su código de 6
                    dígitos aparecerá aquí para enviárselo por WhatsApp.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.password_resets.map((pr: any) => (
                      <div
                        key={pr.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900">
                              {pr.full_name}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                              {pr.role === 'company' ? 'Empresa' : 'Candidato'}
                            </span>
                            <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-sm font-extrabold tracking-widest text-amber-800">
                              {pr.code}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {pr.email} • {pr.phone || 'Sin teléfono'} • Solicitado{' '}
                            {timeAgoEs(pr.created_at)}
                          </p>
                        </div>
                        {pr.phone && (
                          <a
                            href={whatsappUrl(
                              pr.phone,
                              `Hola ${pr.full_name}, te escribimos de Empleos Hoy. Tu código de 6 dígitos para restablecer tu contraseña es: ${pr.code} (válido por 30 minutos).`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shrink-0"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Enviar código por WhatsApp
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Directory of Registered Users */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900">
                    <Users className="h-4 w-4 text-[#0052cc]" />
                    Usuarios registrados ({data.users_list?.length || 0})
                  </div>
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Buscar por nombre, correo o empresa..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:w-72"
                  />
                </div>

                {generatedCodeInfo && (
                  <div className="mx-4 mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">
                    {generatedCodeInfo}
                  </div>
                )}

                <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                  {(data.users_list || [])
                    .filter((u: any) => {
                      const term = userSearch.trim().toLowerCase();
                      if (!term) return true;
                      return `${u.full_name} ${u.email} ${u.company_name || ''} ${u.phone || ''}`
                        .toLowerCase()
                        .includes(term);
                    })
                    .map((u: any) => (
                      <div
                        key={u.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900">{u.full_name}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                u.role === 'company'
                                  ? 'bg-orange-50 text-[#c2410c] border border-orange-200'
                                  : 'bg-blue-50 text-[#0d3878] border border-blue-200'
                              }`}
                            >
                              {u.role === 'company' ? `Empresa: ${u.company_name}` : 'Candidato'}
                            </span>
                            {Boolean(u.is_blocked) && (
                              <span className="rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                                Bloqueado
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {u.email} • {u.phone || 'Sin teléfono'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleGenerateUserCode(u.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-100"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Generar código
                          </button>
                          <button
                            onClick={() => handleToggleBlockUser(u.id)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                              u.is_blocked
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                          >
                            {u.is_blocked ? (
                              <>
                                <Unlock className="h-3.5 w-3.5" /> Reactivar
                              </>
                            ) : (
                              <>
                                <Ban className="h-3.5 w-3.5" /> Bloquear
                              </>
                            )}
                          </button>
                          {u.phone && (
                            <a
                              href={whatsappUrl(
                                u.phone,
                                `Hola ${u.full_name}, te escribimos del soporte de Empleos Hoy.`
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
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

          {/* TAB: BRAND LOGO & SYSTEM MONITOR */}
          {tab === 'system' && (
            <div className="space-y-5">
              {/* Seasonal / Custom Brand Logo Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                      <Image className="h-5 w-5 text-[#ff5a00]" />
                      Logo de Empleos Hoy (Temporadas / Festividades)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Cambia el logo del portal para fechas especiales (Navidad, Carnaval, Día de
                      la Mujer, aniversario) y vuelve al original con un clic.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-4 py-2 text-xs font-bold text-white transition">
                      <Upload className="h-4 w-4" />
                      {brandLogoBusy
                        ? 'Procesando...'
                        : siteLogoFilename
                        ? 'Cambiar logo'
                        : 'Subir logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={brandLogoBusy}
                        onChange={handleUploadBrandLogo}
                      />
                    </label>
                    {siteLogoFilename && (
                      <button
                        type="button"
                        disabled={brandLogoBusy}
                        onClick={handleResetBrandLogo}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        Volver al original
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold text-slate-500">Vista barra superior</span>
                    <BrandLogo />
                  </div>
                  <div className="rounded-xl border border-blue-900 bg-[#0b254d] p-4 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold text-blue-200">Vista pie de página</span>
                    <BrandLogo light />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-700">Modo:</span>
                    <button
                      type="button"
                      disabled={brandLogoBusy}
                      onClick={() => handleChangeBrandLogoMode('icon')}
                      className={`rounded-lg px-3 py-1.5 font-bold border transition ${
                        siteLogoMode === 'icon'
                          ? 'bg-[#0d3878] text-white border-[#0d3878]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      Solo ícono (con texto “empleoshoy”)
                    </button>
                    <button
                      type="button"
                      disabled={brandLogoBusy}
                      onClick={() => handleChangeBrandLogoMode('full')}
                      className={`rounded-lg px-3 py-1.5 font-bold border transition ${
                        siteLogoMode === 'full'
                          ? 'bg-[#0d3878] text-white border-[#0d3878]'
                          : 'bg-white text-slate-600 border-slate-300'
                      }`}
                    >
                      Logo completo horizontal
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    PNG, JPG o WebP • Máx. 2 MB • Guardado en Cloudflare R2
                  </span>
                </div>

                {brandLogoMsg && (
                  <p className="text-xs font-bold text-emerald-700">{brandLogoMsg}</p>
                )}
                {brandLogoError && (
                  <p className="text-xs font-bold text-rose-600">{brandLogoError}</p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Database className="h-5 w-5 text-[#0052cc]" />
                    Estado del sistema y espacio de almacenamiento
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Monitoreo en tiempo real de tu base de datos, archivos en Cloudflare R2 y cuota
                    diaria de correos.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={systemLoading}
                  onClick={loadSystemStatus}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d3878] hover:bg-[#0052cc] px-4 py-2 text-xs font-bold text-white transition disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${systemLoading ? 'animate-spin' : ''}`} />
                  {systemLoading ? 'Consultando...' : 'Actualizar'}
                </button>
              </div>

              {systemLoading && !systemStatus ? (
                <div className="h-44 rounded-2xl border border-slate-200 bg-white animate-pulse" />
              ) : systemStatus ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Database card */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                          <Database className="h-4 w-4 text-[#0052cc]" />
                          Base de datos ({systemStatus.database.engine})
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            systemStatus.database.status === 'critical'
                              ? 'bg-rose-100 text-rose-700'
                              : systemStatus.database.status === 'warning'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {systemStatus.database.status === 'critical'
                            ? 'Llenándose'
                            : systemStatus.database.status === 'warning'
                            ? 'Atención'
                            : 'Saludable'}
                        </span>
                      </div>
                      <div>
                        <p className="text-2xl font-extrabold text-slate-900">
                          {systemStatus.database.size_mb} MB{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            / {systemStatus.database.quota_mb} MB ref.
                          </span>
                        </p>
                        <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              systemStatus.database.status === 'critical'
                                ? 'bg-rose-600'
                                : systemStatus.database.status === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.max(2, systemStatus.database.percent_used)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          {systemStatus.database.percent_used}% de la cuota de referencia gratuita.
                        </p>
                      </div>
                      {systemStatus.database.engine === 'postgresql' && (
                        <a
                          href="https://console.neon.tech"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0052cc] hover:underline"
                        >
                          Abrir consola de Neon <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {/* Storage R2 card */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                          <HardDrive className="h-4 w-4 text-[#ff5a00]" />
                          Archivos (CVs y Logos)
                        </span>
                        <span className="rounded-full bg-blue-50 text-[#0052cc] px-2.5 py-0.5 text-[10px] font-bold">
                          {systemStatus.storage.driver}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 text-center">
                        <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                          <p className="text-xl font-extrabold text-slate-900">
                            {systemStatus.storage.cv_count}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500">CVs PDF</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                          <p className="text-xl font-extrabold text-slate-900">
                            {systemStatus.storage.logo_count}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500">Logos</p>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Plan gratuito R2: <strong>{systemStatus.storage.r2_free_gb} GB/mes</strong>.
                        Copias legacy en BD: {systemStatus.storage.cv_db_fallback_rows} CVs /{' '}
                        {systemStatus.storage.logo_db_fallback_rows} logos.
                      </p>
                      <a
                        href="https://dash.cloudflare.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0052cc] hover:underline"
                      >
                        Abrir Cloudflare R2 <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {/* Email & server card */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                          <Mail className="h-4 w-4 text-emerald-600" />
                          Correos hoy (notificaciones)
                        </span>
                        <span className="rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-0.5 text-[10px] font-bold">
                          {systemStatus.email.driver}
                        </span>
                      </div>
                      <div>
                        <p className="text-2xl font-extrabold text-slate-900">
                          {systemStatus.email.notifications_today.sent}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            / {systemStatus.email.notifications_today.limit} hoy
                          </span>
                        </p>
                        <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0052cc] transition-all"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  systemStatus.email.notifications_today.sent > 0 ? 3 : 0,
                                  Math.round(
                                    (systemStatus.email.notifications_today.sent /
                                      Math.max(1, systemStatus.email.notifications_today.limit)) *
                                      100
                                  )
                                )
                              )}%`,
                            }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Margen reservado siempre para códigos de recuperación de contraseña.
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Server className="h-3.5 w-3.5 text-slate-400" />
                          RAM: {systemStatus.server.rss_mb} MB
                        </span>
                        <span className="font-semibold">
                          Activo: {Math.floor(systemStatus.server.uptime_seconds / 60)} min
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row counts summary */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                    <h3 className="font-display font-bold text-sm text-slate-900">
                      Registros totales en la base de datos
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
                      {[
                        { label: 'Usuarios', val: systemStatus.counts.users },
                        { label: 'Empresas', val: systemStatus.counts.companies },
                        { label: 'Vacantes', val: systemStatus.counts.jobs },
                        { label: 'Postulaciones', val: systemStatus.counts.applications },
                        { label: 'Mensajes', val: systemStatus.counts.messages },
                        { label: 'Reseñas', val: systemStatus.counts.reviews },
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                          <p className="text-lg font-extrabold text-[#0d3878]">{item.val}</p>
                          <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Nota: el contador diario de correos y el tiempo activo corresponden al proceso
                      actual en Render. Última lectura: {timeAgoEs(systemStatus.checked_at)}.
                    </p>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-xs font-semibold text-rose-700">
                  No se pudo cargar el estado del sistema. Pulsa "Actualizar" para reintentar.
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
