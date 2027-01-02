import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CreditCard,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { apiRequest, getToken } from '../api';
import ChatDrawer from '../components/ChatDrawer';
import CompanyAtsTab from '../components/company/CompanyAtsTab';
import CompanyBillingTab from '../components/company/CompanyBillingTab';
import CompanyClosureModal from '../components/company/CompanyClosureModal';
import CompanyJobFormTab from '../components/company/CompanyJobFormTab';
import CompanyJobsTab from '../components/company/CompanyJobsTab';
import CompanyProfileTab from '../components/company/CompanyProfileTab';
import CompanyTalentsTab from '../components/company/CompanyTalentsTab';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { ApplicationStatus, Company, Job, ScreeningQuestion } from '../types';
import { APPLICATION_STATUS_META } from '../utils/format';

type CompanyTab = 'vacantes' | 'publicar' | 'ats' | 'talentos' | 'pagos' | 'perfil';

export default function CompanyDashboard() {
  const { user, openAuthModal, refreshMe } = useAuth();
  const { categories, zones } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as CompanyTab) || 'vacantes';

  const [tab, setTab] = useState<CompanyTab>(initialTab);
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  // Publish / Edit Job state
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [jobForm, setJobForm] = useState({
    title: '',
    category: categories[0] || '',
    zone: zones[0] || '',
    modality: 'Presencial',
    contract_type: 'Tiempo completo',
    experience_level: '1-2 años',
    salary_min: 250,
    salary_max: 350,
    salary_currency: 'USD',
    salary_period: 'Mensual',
    show_salary: true,
    vacancies_count: 1,
    is_urgent: false,
    is_featured: false,
    description: '',
    requirementsText: '',
    benefitsText: '',
  });
  const [questions, setQuestions] = useState<ScreeningQuestion[]>([]);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [jobMsg, setJobMsg] = useState('');

  // ATS Pipeline state
  const [atsJob, setAtsJob] = useState<Job | null>(null);
  const [atsApps, setAtsApps] = useState<any[]>([]);
  const [atsFilter, setAtsFilter] = useState('all');
  const [atsSearch, setAtsSearch] = useState('');
  const [atsMinMatch, setAtsMinMatch] = useState(0);
  const [atsMinExp, setAtsMinExp] = useState(0);
  const [atsZone, setAtsZone] = useState('');
  const [atsMaxSalary, setAtsMaxSalary] = useState(0);
  const [atsOnlyPdf, setAtsOnlyPdf] = useState(false);
  const [atsSort, setAtsSort] = useState<'match' | 'recent' | 'exp' | 'salary'>('match');
  const [selectedAppIds, setSelectedAppIds] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState<ApplicationStatus>('en_proceso');
  const [selectedCandidateDetail, setSelectedCandidateDetail] = useState<any>(null);
  const [stageSelect, setStageSelect] = useState<ApplicationStatus>('cv_visto');
  const [recruiterNotes, setRecruiterNotes] = useState('');
  const [candidateFeedback, setCandidateFeedback] = useState('');
  const [atsSavedMsg, setAtsSavedMsg] = useState('');

  // Closure / Hire confirmation modal state
  const [closureModalJob, setClosureModalJob] = useState<Job | null>(null);
  const [closureApps, setClosureApps] = useState<any[]>([]);
  const [closureReason, setClosureReason] = useState<
    'hired_empleos_hoy' | 'hired_external' | 'cancelled' | 'other'
  >('hired_empleos_hoy');
  const [closureNotes, setClosureNotes] = useState('');
  const [closureHiredIds, setClosureHiredIds] = useState<number[]>([]);

  // Talents search state
  const [talentQuery, setTalentQuery] = useState('');
  const [talentZone, setTalentZone] = useState('');
  const [talentMinExp, setTalentMinExp] = useState('');
  const [talentMaxSalary, setTalentMaxSalary] = useState('');
  const [talentAvailability, setTalentAvailability] = useState('');
  const [talentOnlyPdf, setTalentOnlyPdf] = useState(false);
  const [talents, setTalents] = useState<any[]>([]);
  const [talentsContactUnlocked, setTalentsContactUnlocked] = useState(true);

  // Company profile msg & logo state
  const [profileMsg, setProfileMsg] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState('');

  // Chat drawer
  const [chatApplicationId, setChatApplicationId] = useState<number | null>(null);
  const [chatCandidateName, setChatCandidateName] = useState('');

  // Billing & Orders state
  const [billing, setBilling] = useState<{
    settings: any;
    company: {
      id: number;
      name: string;
      job_credits: number;
      plan_name: string;
      free_trial_until?: string;
      has_free_trial?: boolean;
      welcome_credits_granted?: boolean;
      email_verified?: boolean;
    };
    orders: any[];
  } | null>(null);
  const [refEdits, setRefEdits] = useState<Record<number, { method: string; ref: string }>>({});
  const [billingMsg, setBillingMsg] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab') as CompanyTab | null;
    if (t && ['vacantes', 'publicar', 'ats', 'talentos', 'pagos', 'perfil'].includes(t)) {
      setTab(t);
    }
  }, [searchParams]);

  const loadCompanyData = async () => {
    if (!user || user.role !== 'company') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [res, billRes] = await Promise.all([
        apiRequest<{ jobs: Job[]; company: Company }>('/api/company/jobs'),
        apiRequest<{ settings: any; company: any; orders: any[] }>('/api/company/billing'),
      ]);
      setJobs(res.jobs);
      setCompany(res.company);
      setBilling(billRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanyData();
  }, [user]);

  useEffect(() => {
    const onCreditsUpdated = () => {
      if (user?.role === 'company') loadCompanyData();
    };
    window.addEventListener('eh-company-credits-updated', onCreditsUpdated);
    return () => window.removeEventListener('eh-company-credits-updated', onCreditsUpdated);
  }, [user]);

  const loadTalents = async () => {
    const params = new URLSearchParams();
    if (talentQuery) params.set('q', talentQuery);
    if (talentZone) params.set('zone', talentZone);
    if (talentMinExp) params.set('min_exp', talentMinExp);
    if (talentMaxSalary) params.set('max_salary', talentMaxSalary);
    if (talentAvailability) params.set('availability', talentAvailability);
    if (talentOnlyPdf) params.set('has_cv', '1');
    const res = await apiRequest<{ talents: any[]; talents_contact_unlocked?: boolean }>(
      `/api/company/talents?${params.toString()}`
    );
    setTalents(res.talents);
    setTalentsContactUnlocked(res.talents_contact_unlocked !== false);
  };

  useEffect(() => {
    if (tab === 'talentos' && user?.role === 'company') {
      loadTalents();
    }
  }, [tab, user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Building2 className="h-12 w-12 mx-auto text-[#ff5a00] mb-3" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Panel de Empresas y Reclutadores
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          Publica vacantes en Guanare, recibe hojas de vida organizadas y contacta candidatos al
          instante.
        </p>
        <button
          onClick={() => openAuthModal('login', 'company')}
          className="mt-5 rounded-xl bg-[#ff5a00] px-6 py-3 text-sm font-bold text-white"
        >
          Ingresar como Empresa
        </button>
      </div>
    );
  }

  if (user.role !== 'company') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-slate-600">
        Esta sección es exclusiva para cuentas de Empresas / Reclutadores.
      </div>
    );
  }

  const switchTab = (next: CompanyTab) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const resetJobForm = () => {
    setEditingJobId(null);
    setJobForm({
      title: '',
      category: categories[0] || '',
      zone: company?.zone || zones[0] || '',
      modality: 'Presencial',
      contract_type: 'Tiempo completo',
      experience_level: '1-2 años',
      salary_min: 250,
      salary_max: 350,
      salary_currency: 'USD',
      salary_period: 'Mensual',
      show_salary: true,
      vacancies_count: 1,
      is_urgent: false,
      is_featured: false,
      description: '',
      requirementsText: '',
      benefitsText: '',
    });
    setQuestions([]);
  };

  const handleEditJob = (job: Job) => {
    setEditingJobId(job.id);
    setJobForm({
      title: job.title,
      category: job.category,
      zone: job.zone,
      modality: job.modality,
      contract_type: job.contract_type,
      experience_level: job.experience_level,
      salary_min: job.salary_min,
      salary_max: job.salary_max,
      salary_currency: job.salary_currency,
      salary_period: job.salary_period,
      show_salary: job.show_salary,
      vacancies_count: job.vacancies_count,
      is_urgent: job.is_urgent,
      is_featured: job.is_featured,
      description: job.description,
      requirementsText: job.requirements.join('\n'),
      benefitsText: job.benefits.join('\n'),
    });
    setQuestions(job.screening_questions || []);
    switchTab('publicar');
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setJobMsg('');
    const payload = {
      ...jobForm,
      requirements: jobForm.requirementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      benefits: jobForm.benefitsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      screening_questions: questions,
    };

    if (editingJobId) {
      await apiRequest(`/api/company/jobs/${editingJobId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setJobMsg('¡Vacante actualizada!');
      resetJobForm();
      await loadCompanyData();
      switchTab('vacantes');
    } else {
      const res = await apiRequest<{
        requires_payment?: boolean;
        amount_usd?: number;
        message?: string;
      }>('/api/company/jobs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      resetJobForm();
      await loadCompanyData();
      if (res.requires_payment) {
        setJobMsg(
          `Vacante creada como pendiente de pago ($${res.amount_usd} USD). Reporta tu referencia aquí para activarla.`
        );
        switchTab('pagos');
      } else {
        setJobMsg(res.message || '¡Vacante publicada en Empleos Hoy!');
        switchTab('vacantes');
      }
    }
  };

  const handleRequestPack = async (
    planType: 'pack_5' | 'featured_job',
    jobId: number | null = null
  ) => {
    setBillingMsg('');
    await apiRequest('/api/company/billing/orders', {
      method: 'POST',
      body: JSON.stringify({ plan_type: planType, job_id: jobId }),
    });
    setBillingMsg(
      'Orden generada. Ingresa tu número de referencia de pago o contáctanos por WhatsApp.'
    );
    loadCompanyData();
  };

  const handleSubmitOrderReference = async (orderId: number) => {
    const edit = refEdits[orderId] || { method: 'Pago Móvil', ref: '' };
    await apiRequest(`/api/company/billing/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ payment_method: edit.method, reference_code: edit.ref }),
    });
    setBillingMsg(
      'Referencia enviada. El equipo de Empleos Hoy la verificará y activará tu anuncio.'
    );
    loadCompanyData();
  };

  const handleToggleJobStatus = async (job: Job) => {
    const nextStatus = job.status === 'active' ? 'paused' : 'active';
    await apiRequest(`/api/company/jobs/${job.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadCompanyData();
  };

  const handleDeleteJob = async (jobId: number) => {
    await apiRequest(`/api/company/jobs/${jobId}`, { method: 'DELETE' });
    loadCompanyData();
  };

  const openJobAts = async (job: Job) => {
    setAtsJob(job);
    setSelectedCandidateDetail(null);
    setAtsFilter('all');
    setAtsSearch('');
    setAtsMinMatch(0);
    setAtsMinExp(0);
    setAtsZone('');
    setAtsMaxSalary(0);
    setAtsOnlyPdf(false);
    setSelectedAppIds([]);
    const res = await apiRequest<{ applications: any[] }>(
      `/api/company/jobs/${job.id}/applications`
    );
    setAtsApps(res.applications);
    switchTab('ats');
  };

  const openClosureModal = async (job: Job) => {
    setClosureModalJob(job);
    setClosureReason('hired_empleos_hoy');
    setClosureNotes('');
    setClosureHiredIds([]);
    const res = await apiRequest<{ applications: any[] }>(
      `/api/company/jobs/${job.id}/applications`
    );
    setClosureApps(res.applications);
    const alreadyHired = res.applications
      .filter((a) => a.status === 'contratado')
      .map((a) => a.id);
    setClosureHiredIds(alreadyHired);
  };

  const handleConfirmCloseJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closureModalJob) return;
    await apiRequest(`/api/company/jobs/${closureModalJob.id}/close`, {
      method: 'POST',
      body: JSON.stringify({
        closure_reason: closureReason,
        closure_notes: closureNotes,
        hired_application_ids: closureHiredIds,
      }),
    });
    setClosureModalJob(null);
    setJobMsg(
      closureReason === 'hired_empleos_hoy'
        ? '¡Excelente! Registramos tu contratación vía Empleos Hoy y cerramos la vacante.'
        : 'Vacante cerrada correctamente.'
    );
    loadCompanyData();
  };

  const quickUpdateStage = async (nextStatus: ApplicationStatus, closeJob = false) => {
    if (!selectedCandidateDetail) return;
    const appId = selectedCandidateDetail.application.id;
    await apiRequest(`/api/company/applications/${appId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: nextStatus,
        recruiter_notes: recruiterNotes,
        candidate_feedback: candidateFeedback,
        close_job: closeJob,
      }),
    });
    setStageSelect(nextStatus);
    setAtsApps((prev) => prev.map((a) => (a.id === appId ? { ...a, status: nextStatus } : a)));
    setSelectedCandidateDetail((prev: any) =>
      prev
        ? {
            ...prev,
            application: { ...prev.application, status: nextStatus },
          }
        : null
    );
    if (closeJob) {
      loadCompanyData();
      setAtsSavedMsg('¡Contratado y vacante cerrada!');
    } else {
      setAtsSavedMsg(`Etapa actualizada a "${APPLICATION_STATUS_META[nextStatus].label}".`);
    }
    setTimeout(() => setAtsSavedMsg(''), 3500);
  };

  const handleBulkUpdate = async () => {
    if (selectedAppIds.length === 0) return;
    await apiRequest('/api/company/applications/bulk', {
      method: 'POST',
      body: JSON.stringify({ application_ids: selectedAppIds, status: bulkStatus }),
    });
    setAtsApps((prev) =>
      prev.map((a) => (selectedAppIds.includes(a.id) ? { ...a, status: bulkStatus } : a))
    );
    setSelectedAppIds([]);
  };

  const openCandidateDetail = async (appId: number) => {
    setAtsSavedMsg('');
    const res = await apiRequest<{ application: any; candidate: any }>(
      `/api/company/applications/${appId}`
    );
    setSelectedCandidateDetail(res);
    setStageSelect(res.application.status);
    setRecruiterNotes(res.application.recruiter_notes || '');
    setCandidateFeedback(res.application.candidate_feedback || '');

    // Reflect automatic cv_visto transition in the list
    setAtsApps((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, status: res.application.status } : a))
    );
  };

  const handleUpdateCandidateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidateDetail) return;
    const appId = selectedCandidateDetail.application.id;
    await apiRequest(`/api/company/applications/${appId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: stageSelect,
        recruiter_notes: recruiterNotes,
        candidate_feedback: candidateFeedback,
      }),
    });
    setAtsApps((prev) => prev.map((a) => (a.id === appId ? { ...a, status: stageSelect } : a)));
    setSelectedCandidateDetail((prev: any) =>
      prev
        ? {
            ...prev,
            application: {
              ...prev.application,
              status: stageSelect,
              recruiter_notes: recruiterNotes,
              candidate_feedback: candidateFeedback,
            },
          }
        : null
    );
    setAtsSavedMsg('Estado y mensaje actualizados.');
    setTimeout(() => setAtsSavedMsg(''), 3000);
  };

  const downloadCv = async (filename: string, originalName: string) => {
    const token = getToken();
    const res = await fetch(`/api/company/cvs/${filename}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = originalName || filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveCompanyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    const res = await apiRequest<{ company: Company }>('/api/company/profile', {
      method: 'PUT',
      body: JSON.stringify(company),
    });
    setCompany(res.company);
    await refreshMe();
    setProfileMsg('Perfil de empresa actualizado.');
    setTimeout(() => setProfileMsg(''), 3000);
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !company) return;
    setLogoError('');
    setLogoUploading(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const res = await apiRequest<{ logo_filename: string }>('/api/company/logo', {
        method: 'POST',
        body: formData,
      });
      setCompany({ ...company, logo_filename: res.logo_filename });
      await refreshMe();
      setProfileMsg('Logo actualizado correctamente.');
      setTimeout(() => setProfileMsg(''), 3000);
    } catch (err: any) {
      setLogoError(err.message || 'No se pudo subir el logo.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleDeleteLogo = async () => {
    if (!company || !company.logo_filename) return;
    setLogoError('');
    setLogoUploading(true);
    try {
      await apiRequest('/api/company/logo', { method: 'DELETE' });
      setCompany({ ...company, logo_filename: '' });
      await refreshMe();
      setProfileMsg('Logo eliminado.');
      setTimeout(() => setProfileMsg(''), 3000);
    } catch (err: any) {
      setLogoError(err.message || 'No se pudo eliminar el logo.');
    } finally {
      setLogoUploading(false);
    }
  };

  const totalApplicants = jobs.reduce((acc, j) => acc + (j.applicants_count || 0), 0);
  const totalViews = jobs.reduce((acc, j) => acc + (j.views_count || 0), 0);
  const activeJobsCount = jobs.filter((j) => j.status === 'active').length;

  const filteredAtsApps = atsApps
    .filter((a) => {
      if (atsFilter !== 'all' && a.status !== atsFilter) return false;
      if (atsMinMatch > 0 && (a.match?.score || 0) < atsMinMatch) return false;
      if (atsMinExp > 0 && (a.candidate.experience_years || 0) < atsMinExp) return false;
      if (
        atsZone &&
        !String(a.candidate.zone || '').toLowerCase().includes(atsZone.toLowerCase())
      )
        return false;
      if (
        atsMaxSalary > 0 &&
        a.candidate.desired_salary > 0 &&
        a.candidate.desired_salary > atsMaxSalary
      )
        return false;
      if (atsOnlyPdf && !a.candidate.cv_filename) return false;
      if (atsSearch.trim()) {
        const term = atsSearch.trim().toLowerCase();
        const corpus = [
          a.candidate.full_name,
          a.candidate.headline,
          a.candidate.zone,
          ...(a.candidate.skills || []),
          ...(a.answers || []).map((x: any) => `${x.question} ${x.answer}`),
          a.cover_note,
        ]
          .join(' ')
          .toLowerCase();
        if (!corpus.includes(term)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (atsSort === 'match') return (b.match?.score || 0) - (a.match?.score || 0);
      if (atsSort === 'exp')
        return (b.candidate.experience_years || 0) - (a.candidate.experience_years || 0);
      if (atsSort === 'salary')
        return (a.candidate.desired_salary || 99999) - (b.candidate.desired_salary || 99999);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="ct-gradient rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold">
              {company?.name || 'Panel de Empresa'}
            </h1>
            {company?.is_verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-300" />
                Verificada
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-blue-100 mt-1">
            Administra vacantes, revisa CVs y gestiona tu proceso de selección en Guanare.
          </p>
        </div>

        <button
          onClick={() => {
            resetJobForm();
            switchTab('publicar');
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-5 py-3 text-xs font-extrabold text-white shadow-sm shrink-0"
        >
          <Plus className="h-4 w-4" />
          Publicar nueva vacante
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Vacantes activas</p>
          <p className="text-2xl font-extrabold text-[#0d3878] mt-1">{activeJobsCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Postulantes recibidos</p>
          <p className="text-2xl font-extrabold text-[#ff5a00] mt-1">{totalApplicants}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Vistas de vacantes</p>
          <p className="text-2xl font-extrabold text-slate-800 mt-1">{totalViews}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Total publicaciones</p>
          <p className="text-2xl font-extrabold text-slate-800 mt-1">{jobs.length}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'vacantes', label: 'Mis Vacantes', icon: Briefcase },
          {
            id: 'publicar',
            label: editingJobId ? 'Editar Vacante' : 'Publicar Vacante',
            icon: Plus,
          },
          ...(atsJob ? [{ id: 'ats', label: `Candidatos: ${atsJob.title}`, icon: Users }] : []),
          { id: 'talentos', label: 'Buscar en Base de CVs', icon: Search },
          {
            id: 'pagos',
            label: `Planes y Pagos${
              billing?.orders?.some((o) => o.status === 'pending') ? ' •' : ''
            }`,
            icon: CreditCard,
          },
          { id: 'perfil', label: 'Perfil de Empresa', icon: Building2 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => switchTab(t.id as CompanyTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[#0d3878] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-[200px] truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {jobMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800">
          {jobMsg}
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          {tab === 'vacantes' && (
            <CompanyJobsTab
              jobs={jobs}
              priceFeaturedJob={billing?.settings?.price_featured_job ?? 0}
              onGoPublish={() => switchTab('publicar')}
              onOpenAts={openJobAts}
              onEditJob={handleEditJob}
              onGoBilling={() => switchTab('pagos')}
              onToggleStatus={handleToggleJobStatus}
              onRequestFeatured={(jobId) => {
                handleRequestPack('featured_job', jobId);
                switchTab('pagos');
              }}
              onOpenClosure={openClosureModal}
              onDeleteJob={handleDeleteJob}
            />
          )}

          {tab === 'publicar' && (
            <CompanyJobFormTab
              editingJobId={editingJobId}
              jobForm={jobForm}
              setJobForm={setJobForm}
              categories={categories}
              zones={zones}
              billing={billing}
              questions={questions}
              setQuestions={setQuestions}
              newQuestionText={newQuestionText}
              setNewQuestionText={setNewQuestionText}
              onResetForm={resetJobForm}
              onSubmit={handleSaveJob}
            />
          )}

          {tab === 'ats' && atsJob && (
            <CompanyAtsTab
              company={company}
              atsJob={atsJob}
              atsApps={atsApps}
              filteredAtsApps={filteredAtsApps}
              zones={zones}
              atsFilter={atsFilter}
              setAtsFilter={setAtsFilter}
              atsSearch={atsSearch}
              setAtsSearch={setAtsSearch}
              atsMinMatch={atsMinMatch}
              setAtsMinMatch={setAtsMinMatch}
              atsMinExp={atsMinExp}
              setAtsMinExp={setAtsMinExp}
              atsZone={atsZone}
              setAtsZone={setAtsZone}
              atsMaxSalary={atsMaxSalary}
              setAtsMaxSalary={setAtsMaxSalary}
              atsOnlyPdf={atsOnlyPdf}
              setAtsOnlyPdf={setAtsOnlyPdf}
              atsSort={atsSort}
              setAtsSort={setAtsSort}
              selectedAppIds={selectedAppIds}
              setSelectedAppIds={setSelectedAppIds}
              bulkStatus={bulkStatus}
              setBulkStatus={setBulkStatus}
              onBulkUpdate={handleBulkUpdate}
              selectedCandidateDetail={selectedCandidateDetail}
              onOpenCandidateDetail={openCandidateDetail}
              onOpenChat={(appId, candidateName) => {
                setChatApplicationId(appId);
                setChatCandidateName(candidateName);
              }}
              onDownloadCv={downloadCv}
              onQuickUpdateStage={quickUpdateStage}
              stageSelect={stageSelect}
              setStageSelect={setStageSelect}
              recruiterNotes={recruiterNotes}
              setRecruiterNotes={setRecruiterNotes}
              candidateFeedback={candidateFeedback}
              setCandidateFeedback={setCandidateFeedback}
              atsSavedMsg={atsSavedMsg}
              onUpdateCandidateStage={handleUpdateCandidateStage}
            />
          )}

          {tab === 'talentos' && (
            <CompanyTalentsTab
              company={company}
              zones={zones}
              talents={talents}
              talentsContactUnlocked={talentsContactUnlocked}
              talentQuery={talentQuery}
              setTalentQuery={setTalentQuery}
              talentZone={talentZone}
              setTalentZone={setTalentZone}
              talentMinExp={talentMinExp}
              setTalentMinExp={setTalentMinExp}
              talentMaxSalary={talentMaxSalary}
              setTalentMaxSalary={setTalentMaxSalary}
              talentAvailability={talentAvailability}
              setTalentAvailability={setTalentAvailability}
              talentOnlyPdf={talentOnlyPdf}
              setTalentOnlyPdf={setTalentOnlyPdf}
              onSearch={loadTalents}
            />
          )}

          {tab === 'pagos' && billing && (
            <CompanyBillingTab
              company={company}
              billing={billing}
              billingMsg={billingMsg}
              refEdits={refEdits}
              setRefEdits={setRefEdits}
              onGoPublish={() => switchTab('publicar')}
              onRequestPack={(planType) => handleRequestPack(planType)}
              onSubmitOrderReference={handleSubmitOrderReference}
            />
          )}

          {tab === 'perfil' && company && (
            <CompanyProfileTab
              company={company}
              setCompany={setCompany}
              categories={categories}
              zones={zones}
              logoUploading={logoUploading}
              logoError={logoError}
              profileMsg={profileMsg}
              onUploadLogo={handleUploadLogo}
              onDeleteLogo={handleDeleteLogo}
              onSaveProfile={handleSaveCompanyProfile}
            />
          )}
        </>
      )}

      <ChatDrawer
        applicationId={chatApplicationId}
        title={chatCandidateName}
        subtitle={atsJob?.title}
        onClose={() => setChatApplicationId(null)}
        onMessagesRead={() => {
          if (chatApplicationId) {
            setAtsApps((prev) =>
              prev.map((a) => (a.id === chatApplicationId ? { ...a, unread_messages: 0 } : a))
            );
          }
        }}
      />

      {closureModalJob && (
        <CompanyClosureModal
          job={closureModalJob}
          closureApps={closureApps}
          closureReason={closureReason}
          setClosureReason={setClosureReason}
          closureNotes={closureNotes}
          setClosureNotes={setClosureNotes}
          closureHiredIds={closureHiredIds}
          setClosureHiredIds={setClosureHiredIds}
          onCancel={() => setClosureModalJob(null)}
          onConfirm={handleConfirmCloseJob}
        />
      )}
    </div>
  );
}
