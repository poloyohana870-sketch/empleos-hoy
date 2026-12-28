import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { apiRequest, getToken } from '../api';
import ChatDrawer from '../components/ChatDrawer';
import CompanyAvatar from '../components/CompanyAvatar';
import { getOfficialWhatsappUrl } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { ApplicationStatus, Company, Job, ScreeningQuestion } from '../types';
import {
  APPLICATION_STATUS_META,
  CATEGORIES,
  ZONES,
  formatSalary,
  timeAgoEs,
} from '../utils/format';
import { generateCandidatePdf } from '../utils/pdfCvGenerator';

export default function CompanyDashboard() {
  const { user, openAuthModal, refreshMe } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'vacantes';

  const [tab, setTab] = useState<'vacantes' | 'publicar' | 'ats' | 'talentos' | 'pagos' | 'perfil'>(
    initialTab
  );
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  // Publish / Edit Job state
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [jobForm, setJobForm] = useState({
    title: '',
    category: CATEGORIES[0],
    zone: ZONES[0],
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
  const [closureReason, setClosureReason] = useState<'hired_empleos_hoy' | 'hired_external' | 'cancelled' | 'other'>('hired_empleos_hoy');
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

  // Company profile msg & logo state
  const [profileMsg, setProfileMsg] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [talentsContactUnlocked, setTalentsContactUnlocked] = useState(true);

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
    };
    orders: any[];
  } | null>(null);
  const [refEdits, setRefEdits] = useState<Record<number, { method: string; ref: string }>>({});
  const [billingMsg, setBillingMsg] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab') as any;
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

  const switchTab = (next: 'vacantes' | 'publicar' | 'ats' | 'talentos' | 'pagos' | 'perfil') => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const resetJobForm = () => {
    setEditingJobId(null);
    setJobForm({
      title: '',
      category: CATEGORIES[0],
      zone: company?.zone || ZONES[0],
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
      const res = await apiRequest<{ requires_payment?: boolean; amount_usd?: number; message?: string }>(
        '/api/company/jobs',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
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

  const handleRequestPack = async (planType: 'pack_5' | 'featured_job', jobId: number | null = null) => {
    setBillingMsg('');
    await apiRequest('/api/company/billing/orders', {
      method: 'POST',
      body: JSON.stringify({ plan_type: planType, job_id: jobId }),
    });
    setBillingMsg('Orden generada. Ingresa tu número de referencia de pago o contáctanos por WhatsApp.');
    loadCompanyData();
  };

  const handleSubmitOrderReference = async (orderId: number) => {
    const edit = refEdits[orderId] || { method: 'Pago Móvil', ref: '' };
    await apiRequest(`/api/company/billing/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ payment_method: edit.method, reference_code: edit.ref }),
    });
    setBillingMsg('Referencia enviada. El equipo de Empleos Hoy la verificará y activará tu anuncio.');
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
    const res = await apiRequest<{ applications: any[] }>(`/api/company/jobs/${job.id}/applications`);
    setAtsApps(res.applications);
    switchTab('ats');
  };

  const openClosureModal = async (job: Job) => {
    setClosureModalJob(job);
    setClosureReason('hired_empleos_hoy');
    setClosureNotes('');
    setClosureHiredIds([]);
    const res = await apiRequest<{ applications: any[] }>(`/api/company/jobs/${job.id}/applications`);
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
      if (atsZone && !String(a.candidate.zone || '').toLowerCase().includes(atsZone.toLowerCase()))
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
              onClick={() => switchTab(t.id as any)}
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
          {/* TAB 1: MY JOBS */}
          {tab === 'vacantes' && (
            <div className="space-y-3">
              {jobs.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                  <Briefcase className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                  <p className="font-bold text-slate-800">No has publicado vacantes todavía</p>
                  <button
                    onClick={() => switchTab('publicar')}
                    className="mt-3 rounded-xl bg-[#ff5a00] px-5 py-2 text-xs font-bold text-white"
                  >
                    Crear primera oferta
                  </button>
                </div>
              ) : (
                jobs.map((j) => (
                  <div
                    key={j.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display font-bold text-base text-slate-900">
                          {j.title}
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            j.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : j.status === 'closed'
                              ? 'bg-blue-50 text-[#0d3878] border border-blue-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {j.status === 'active'
                            ? 'Activa'
                            : j.status === 'paused'
                            ? 'Pausada'
                            : j.status === 'closed'
                            ? 'Cerrada'
                            : j.status}
                        </span>
                        {(j.hired_count || 0) > 0 && (
                          <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                            ✓ {j.hired_count} contratado(s)
                          </span>
                        )}
                        {j.payment_status === 'pending_payment' && (
                          <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                            Pendiente de pago
                          </span>
                        )}
                        {j.is_featured && (
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                            ★ Destacada
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {j.zone} • {j.modality} • {j.contract_type} •{' '}
                        {formatSalary(
                          j.salary_min,
                          j.salary_max,
                          j.salary_currency,
                          j.salary_period,
                          j.show_salary
                        )}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Users className="h-3.5 w-3.5 text-[#0052cc]" />
                          {j.applicants_count} postulados
                          {(j.new_applicants_count || 0) > 0 && (
                            <span className="ml-1 rounded-full bg-[#ff5a00] px-1.5 py-0.2 text-[10px] font-bold text-white">
                              {j.new_applicants_count} nuevos
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                          {j.views_count} vistas
                        </span>
                        <span className="text-slate-400">{timeAgoEs(j.created_at)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openJobAts(j)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-4 py-2 text-xs font-bold text-white"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Gestionar candidatos ({j.applicants_count})
                      </button>
                      <button
                        onClick={() => handleEditJob(j)}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Editar
                      </button>
                      {j.payment_status === 'pending_payment' ? (
                        <button
                          onClick={() => switchTab('pagos')}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-600 px-3 py-2 text-xs font-bold text-white"
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Reportar pago
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleJobStatus(j)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {j.status === 'active' ? (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" /> Pausar
                            </>
                          ) : (
                            <>
                              <PlayCircle className="h-3.5 w-3.5" /> Activar
                            </>
                          )}
                        </button>
                      )}
                      {j.status === 'active' && !j.is_featured && (
                        <button
                          onClick={async () => {
                            await handleRequestPack('featured_job', j.id);
                            switchTab('pagos');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Destacar (${billing?.settings?.price_featured_job ?? 10})
                        </button>
                      )}
                      {j.status !== 'closed' && (
                        <button
                          onClick={() => openClosureModal(j)}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Cerrar / Contraté
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteJob(j.id)}
                        className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        title="Eliminar vacante"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: PUBLISH / EDIT JOB */}
          {tab === 'publicar' && (
            <form
              onSubmit={handleSaveJob}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {editingJobId ? 'Editar vacante' : 'Publicar nueva oferta de empleo'}
                </h2>
                {editingJobId && (
                  <button
                    type="button"
                    onClick={resetJobForm}
                    className="text-xs font-bold text-slate-500 hover:underline"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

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
                    {CATEGORIES.map((c) => (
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
                    {ZONES.map((z) => (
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tipo de contrato
                  </label>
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
                      onChange={(e) =>
                        setJobForm({ ...jobForm, salary_min: Number(e.target.value) })
                      }
                      placeholder="Mín"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      value={jobForm.salary_max}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, salary_max: Number(e.target.value) })
                      }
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
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Experiencia
                    </label>
                    <select
                      value={jobForm.experience_level}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, experience_level: e.target.value })
                      }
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
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      N° vacantes
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={jobForm.vacancies_count}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, vacancies_count: Number(e.target.value) })
                      }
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
                        <strong>Anuncio Destacado:</strong> ${billing.settings.price_featured_job} USD. Al publicar podrás reportar tu Pago Móvil / Zelle o escribirnos por WhatsApp para activarlo.
                      </span>
                    ) : billing.company.has_free_trial && billing.company.free_trial_until ? (
                      <span>
                        <strong>Pase Libre activo:</strong> Puedes publicar vacantes estándar sin costo hasta el{' '}
                        <strong>
                          {new Date(billing.company.free_trial_until).toLocaleDateString('es-VE')}
                        </strong>
                        .
                      </span>
                    ) : billing.settings.require_payment_per_job ? (
                      billing.company.job_credits > 0 ? (
                        <span>
                          Tienes <strong>{billing.company.job_credits} crédito(s)</strong> disponibles. Esta publicación consumirá 1 crédito y se activará al instante.
                        </span>
                      ) : (
                        <span>
                          <strong>Tarifa por anuncio estándar:</strong> ${billing.settings.price_standard_job} USD (o compra un paquete de 5 por ${billing.settings.price_pack_5} USD en <em>Planes y Pagos</em>).
                        </span>
                      )
                    ) : (
                      <span>
                        <strong>Publicación estándar gratuita activa.</strong> Puedes publicar sin costo o marcar "Anuncio Destacado" para aparecer en los primeros lugares.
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

              {/* Screening Questions Builder */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                  Preguntas filtro para candidatos (opcional)
                </h3>
                {questions.map((q, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-2 text-xs">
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
          )}

          {/* TAB 3: ATS CANDIDATES PIPELINE */}
          {tab === 'ats' && atsJob && (
            <div className="space-y-4">
              {/* Smart Recruiter Filter Bar (Time-Saver) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm text-slate-900">
                    Filtros rápidos para ahorrar tiempo ({filteredAtsApps.length} de {atsApps.length} postulados)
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
                    {ZONES.map((z) => (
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

                {/* Bulk Actions Bar */}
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
                        onClick={handleBulkUpdate}
                        className="rounded-lg bg-[#0052cc] px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        Aplicar a todos
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Applicant List */}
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
                              onClick={() => openCandidateDetail(app.id)}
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

              {/* Right: Candidate Full CV & Stage Control */}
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
                          onClick={() => {
                            setChatApplicationId(selectedCandidateDetail.application.id);
                            setChatCandidateName(selectedCandidateDetail.candidate.full_name);
                          }}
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
                              downloadCv(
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

                    {/* Screening Answers & Cover Note */}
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

                    {/* Candidate Summary & Skills */}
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

                    {/* Experience & Education */}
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
                            {ex.description && (
                              <p className="text-slate-600 mt-1">{ex.description}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                      {/* Quick 1-Click Decisions (Save Time) */}
                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                          Decisión rápida:
                        </span>
                        <button
                          type="button"
                          onClick={() => quickUpdateStage('en_proceso')}
                          className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          Preseleccionar
                        </button>
                        <button
                          type="button"
                          onClick={() => quickUpdateStage('entrevista')}
                          className="rounded-lg bg-purple-50 border border-purple-200 px-2.5 py-1.5 text-xs font-bold text-purple-800 hover:bg-purple-100"
                        >
                          Citar entrevista
                        </button>
                        <button
                          type="button"
                          onClick={() => quickUpdateStage('contratado', true)}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          ✓ ¡Contratado y cerrar vacante!
                        </button>
                        <button
                          type="button"
                          onClick={() => quickUpdateStage('no_seleccionado')}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Descartar
                        </button>
                      </div>

                      {/* ATS Stage & Feedback Form */}
                    <form
                      onSubmit={handleUpdateCandidateStage}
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
          )}

          {/* TAB 4: TALENT / CV DATABASE SEARCH */}
          {tab === 'talentos' && (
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
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={loadTalents}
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
                      Puedes explorar perfiles y habilidades en Guanare. Para ver WhatsApp, correo
                      y descargar CVs de candidatos que aún no se han postulado, solicita la
                      verificación oficial de tu empresa.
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
          )}

          {/* TAB 5: BILLING & PLANS */}
          {tab === 'pagos' && billing && (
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
                    onClick={() => switchTab('publicar')}
                    className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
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
                    onClick={() => switchTab('publicar')}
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
                    Aparece en los primeros lugares del buscador de Guanare con etiqueta dorada.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchTab('publicar')}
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
                    onClick={() => handleRequestPack('pack_5')}
                    className="mt-2 w-full rounded-xl bg-[#0052cc] hover:bg-[#0d3878] py-2 text-xs font-bold text-white"
                  >
                    Solicitar Pack 5
                  </button>
                </div>
              </div>

              {/* Payment Instructions & Official Billing WhatsApp */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-sm text-slate-900">
                    Datos para realizar tu pago (Empleos Hoy)
                  </h3>
                  <p className="text-xs text-slate-700 mt-1">
                    {billing.settings.payment_instructions}
                  </p>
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

              {/* Orders History & Reference Reporting */}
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
                    {billing.orders.map((o) => {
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
                                onClick={() => handleSubmitOrderReference(o.id)}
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
          )}

          {/* TAB 6: COMPANY PROFILE */}
          {tab === 'perfil' && company && (
            <form
              onSubmit={handleSaveCompanyProfile}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg text-slate-900">
                Información pública de la empresa
              </h2>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <CompanyAvatar
                  name={company.name}
                  logoColor={company.logo_color}
                  logoFilename={company.logo_filename}
                  className="h-16 w-16 rounded-2xl text-xl"
                />
                <div className="flex-1 space-y-1">
                  <p className="text-sm font-bold text-slate-800">Logo de tu empresa</p>
                  <p className="text-xs text-slate-500">
                    PNG, JPG o WebP (máx. 2 MB). Se mostrará en tus vacantes y en el directorio.
                  </p>
                  {logoError && <p className="text-xs font-semibold text-rose-600">{logoError}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:border-[#0052cc] px-3.5 py-2 text-xs font-bold text-slate-700 transition">
                    <Upload className="h-4 w-4 text-[#0052cc]" />
                    {logoUploading ? 'Subiendo...' : company.logo_filename ? 'Cambiar logo' : 'Subir logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={logoUploading}
                      onChange={handleUploadLogo}
                    />
                  </label>
                  {company.logo_filename && (
                    <button
                      type="button"
                      disabled={logoUploading}
                      onClick={handleDeleteLogo}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Quitar
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Razón social</label>
                  <input
                    type="text"
                    value={company.name}
                    onChange={(e) => setCompany({ ...company, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">RIF</label>
                  <input
                    type="text"
                    value={company.rif || ''}
                    onChange={(e) => setCompany({ ...company, rif: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sector</label>
                  <select
                    value={company.sector}
                    onChange={(e) => setCompany({ ...company, sector: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Zona</label>
                  <select
                    value={company.zone}
                    onChange={(e) => setCompany({ ...company, zone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Dirección exacta en Guanare
                  </label>
                  <input
                    type="text"
                    value={company.address || ''}
                    onChange={(e) => setCompany({ ...company, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp de RRHH
                  </label>
                  <input
                    type="text"
                    value={company.whatsapp || ''}
                    onChange={(e) => setCompany({ ...company, whatsapp: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Descripción de la empresa
                  </label>
                  <textarea
                    rows={3}
                    value={company.description || ''}
                    onChange={(e) => setCompany({ ...company, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700">{profileMsg}</span>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0052cc] px-6 py-2.5 text-xs font-bold text-white"
                >
                  Guardar perfil de empresa
                </button>
              </div>
            </form>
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

      {/* Closure / Hiring Outcome Modal */}
      {closureModalJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="ct-gradient px-6 py-4 text-white">
              <h3 className="font-display text-lg font-bold">Cerrar vacante y confirmar resultado</h3>
              <p className="text-xs text-blue-100 truncate">{closureModalJob.title}</p>
            </div>
            <form onSubmit={handleConfirmCloseJob} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  ¿Cuál fue el resultado del proceso?
                </label>
                {[
                  {
                    id: 'hired_empleos_hoy',
                    label: '✅ Sí, contraté candidato(s) por Empleos Hoy',
                  },
                  {
                    id: 'hired_external',
                    label: '🌐 Contraté por otro medio externo',
                  },
                  {
                    id: 'cancelled',
                    label: '⏸️ Vacante cancelada o en espera temporal',
                  },
                  {
                    id: 'other',
                    label: '📝 Otro motivo',
                  },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                      closureReason === opt.id
                        ? 'border-[#0052cc] bg-blue-50/70 text-[#0d3878]'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="closureReason"
                      checked={closureReason === opt.id}
                      onChange={() => setClosureReason(opt.id as any)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>

              {closureReason === 'hired_empleos_hoy' && closureApps.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-emerald-900">
                    ¿A quién contrataste? (Opcional — se notificará su estado como Contratado)
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {closureApps.map((a) => (
                      <label key={a.id} className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={closureHiredIds.includes(a.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setClosureHiredIds((prev) => [...prev, a.id]);
                            } else {
                              setClosureHiredIds((prev) => prev.filter((id) => id !== a.id));
                            }
                          }}
                        />
                        <span className="font-semibold">{a.candidate.full_name}</span>
                        <span className="text-slate-400">({a.candidate.zone})</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Comentarios adicionales (opcional)
                </label>
                <input
                  type="text"
                  value={closureNotes}
                  onChange={(e) => setClosureNotes(e.target.value)}
                  placeholder="Ej. Excelente respuesta de candidatos en Guanare..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClosureModalJob(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-5 py-2 text-xs font-bold text-white"
                >
                  Confirmar cierre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
