import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api';
import AdminBillingTab from '../components/admin/AdminBillingTab';
import AdminCompaniesTab from '../components/admin/AdminCompaniesTab';
import AdminHiresTab from '../components/admin/AdminHiresTab';
import AdminJobsTab from '../components/admin/AdminJobsTab';
import AdminReportsTab from '../components/admin/AdminReportsTab';
import AdminSystemTab from '../components/admin/AdminSystemTab';
import AdminTalentsTab from '../components/admin/AdminTalentsTab';
import AdminUsersTab from '../components/admin/AdminUsersTab';
import { notifyBrandLogoUpdated } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

const CLOSURE_LABELS: Record<string, string> = {
  hired_empleos_hoy: 'Contrató por Empleos Hoy',
  hired_external: 'Contrató por otro medio',
  cancelled: 'Vacante cancelada / en espera',
  other: 'Otro motivo',
};

const PAGE_LIMIT = 50;

export default function AdminDashboard() {
  const { user, openAuthModal } = useAuth();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<
    'billing' | 'talents' | 'hires' | 'companies' | 'jobs' | 'users' | 'reports' | 'system'
  >('billing');
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState('');
  const [pages, setPages] = useState({
    orders: 1,
    consumption: 1,
    hires: 1,
    companies: 1,
    jobs: 1,
    users: 1,
    reports: 1,
  });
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
    free_jobs_on_signup: 3,
    job_expiration_days: 30,
    billing_whatsapp: '584121548785',
    payment_instructions: '',
    announcement_banner: '',
  });
  const [consumptionFilter, setConsumptionFilter] = useState<'all' | 'low_credits'>('all');
  const [billingSaveMsg, setBillingSaveMsg] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedUserSearch(userSearch.trim());
      setPages((p) => (p.users === 1 ? p : { ...p, users: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [userSearch]);

  const loadOverview = async (overridePages?: Partial<typeof pages>, overrideSearch?: string) => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    const nextPages = { ...pages, ...overridePages };
    const nextSearch = overrideSearch !== undefined ? overrideSearch : debouncedUserSearch;
    const params = new URLSearchParams({
      limit: String(PAGE_LIMIT),
      orders_page: String(nextPages.orders),
      consumption_page: String(nextPages.consumption),
      consumption_filter: consumptionFilter,
      hires_page: String(nextPages.hires),
      companies_page: String(nextPages.companies),
      jobs_page: String(nextPages.jobs),
      users_page: String(nextPages.users),
      reports_page: String(nextPages.reports),
    });
    if (nextSearch) params.set('users_q', nextSearch);

    if (!data) setLoading(true);
    try {
      const res = await apiRequest<any>(`/api/admin/overview?${params.toString()}`);
      setData(res);
      if (res.billing_settings) {
        setBillingForm({
          announcement_banner: '',
          free_jobs_on_signup: 3,
          job_expiration_days: 30,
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
  }, [user, pages.orders, pages.consumption, consumptionFilter, pages.hires, pages.companies, pages.jobs, pages.users, pages.reports, debouncedUserSearch]);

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

  useEffect(() => {
    if (tab === 'system' && user?.role === 'admin') {
      loadSystemStatus();
    }
  }, [tab, user]);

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
    setActionError('');
    try {
      await apiRequest(`/api/admin/companies/${id}/verify`, { method: 'PATCH' });
      loadOverview();
    } catch (err: any) {
      setActionError(err.message || 'No se pudo verificar la empresa.');
      setTimeout(() => setActionError(''), 6000);
    }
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

  const handleGrantWelcomeBackfill = async () => {
    setBillingSaveMsg('');
    setActionError('');
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/admin/billing/grant-welcome-backfill',
        {
          method: 'POST',
          body: JSON.stringify({ target: billingForm.free_jobs_on_signup }),
        }
      );
      setBillingSaveMsg(res.message);
      setTimeout(() => setBillingSaveMsg(''), 6000);
      loadOverview();
    } catch (err: any) {
      setActionError(err.message || 'No se pudieron completar los créditos de bienvenida.');
    }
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

  const pMeta = data?.pagination;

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
                label: `Cobros y Planes (${pMeta?.payment_orders?.total ?? data.payment_orders?.length ?? 0})`,
              },
              {
                id: 'talents',
                label: `Preselección (${data.stats?.candidates ?? 0})`,
              },
              {
                id: 'hires',
                label: `Contrataciones (${pMeta?.hires?.total ?? data.hires?.length ?? 0})`,
              },
              {
                id: 'companies',
                label: `Empresas (${pMeta?.companies?.total ?? data.companies.length})`,
              },
              { id: 'jobs', label: `Vacantes (${pMeta?.jobs?.total ?? data.jobs.length})` },
              {
                id: 'users',
                label: `Soporte y Claves (${data.password_resets?.length || 0})`,
              },
              {
                id: 'reports',
                label: `Reportes (${pMeta?.reports?.total ?? data.reports.length})`,
              },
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

          {actionError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
              {actionError}
            </div>
          )}

          {tab === 'billing' && (
            <AdminBillingTab
              billingForm={billingForm}
              setBillingForm={setBillingForm}
              billingSaveMsg={billingSaveMsg}
              onSaveBillingSettings={handleSaveBillingSettings}
              onGrantWelcomeBackfill={handleGrantWelcomeBackfill}
              paymentOrders={data.payment_orders || []}
              ordersMeta={pMeta?.payment_orders}
              onOrdersPageChange={(orders) => setPages((p) => ({ ...p, orders }))}
              onOrderStatus={handleOrderStatus}
              companyConsumption={data.company_consumption || []}
              consumptionMeta={pMeta?.company_consumption}
              consumptionFilter={consumptionFilter}
              lowCreditsCount={data.stats?.low_credits_companies ?? 0}
              onConsumptionFilterChange={(next) => {
                setConsumptionFilter(next);
                setPages((p) => ({ ...p, consumption: 1 }));
              }}
              onConsumptionPageChange={(consumption) => setPages((p) => ({ ...p, consumption }))}
              onGrantCredit={handleGrantCredit}
              onSetFreeTrial={handleSetFreeTrial}
              onToggleBlockUser={handleToggleBlockUser}
              whatsappUrl={whatsappUrl}
            />
          )}

          {tab === 'talents' && <AdminTalentsTab />}

          {tab === 'hires' && (
            <AdminHiresTab
              closuresBreakdown={data.closures_breakdown || []}
              closureLabels={CLOSURE_LABELS}
              hires={data.hires || []}
              hiresMeta={pMeta?.hires}
              onPageChange={(hires) => setPages((p) => ({ ...p, hires }))}
              onExportCsv={exportHiresCsv}
            />
          )}

          {tab === 'companies' && (
            <AdminCompaniesTab
              companies={data.companies || []}
              meta={pMeta?.companies}
              onPageChange={(companies) => setPages((p) => ({ ...p, companies }))}
              onSetFreeTrial={handleSetFreeTrial}
              onToggleBlockUser={handleToggleBlockUser}
              onToggleVerify={toggleVerifyCompany}
            />
          )}

          {tab === 'jobs' && (
            <AdminJobsTab
              jobs={data.jobs || []}
              meta={pMeta?.jobs}
              closureLabels={CLOSURE_LABELS}
              onPageChange={(jobs) => setPages((p) => ({ ...p, jobs }))}
              onUpdateJob={updateJob}
              onDeleteJob={handleDeleteJob}
            />
          )}

          {tab === 'users' && (
            <AdminUsersTab
              passwordResets={data.password_resets || []}
              usersList={data.users_list || []}
              usersMeta={pMeta?.users_list}
              userSearch={userSearch}
              onUserSearchChange={setUserSearch}
              onPageChange={(users) => setPages((p) => ({ ...p, users }))}
              generatedCodeInfo={generatedCodeInfo}
              onGenerateUserCode={handleGenerateUserCode}
              onToggleBlockUser={handleToggleBlockUser}
              whatsappUrl={whatsappUrl}
            />
          )}

          {tab === 'reports' && (
            <AdminReportsTab
              reports={data.reports || []}
              meta={pMeta?.reports}
              onPageChange={(reports) => setPages((p) => ({ ...p, reports }))}
              onUpdateReport={updateReport}
            />
          )}

          {tab === 'system' && (
            <AdminSystemTab
              siteLogoFilename={siteLogoFilename}
              siteLogoMode={siteLogoMode}
              brandLogoBusy={brandLogoBusy}
              brandLogoMsg={brandLogoMsg}
              brandLogoError={brandLogoError}
              onUploadBrandLogo={handleUploadBrandLogo}
              onChangeBrandLogoMode={handleChangeBrandLogoMode}
              onResetBrandLogo={handleResetBrandLogo}
              systemStatus={systemStatus}
              systemLoading={systemLoading}
              onRefreshSystem={loadSystemStatus}
            />
          )}
        </>
      )}
    </div>
  );
}
