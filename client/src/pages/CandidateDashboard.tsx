import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Bell,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  MapPin,
  MessageSquare,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest, getToken } from '../api';
import ChatDrawer from '../components/ChatDrawer';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import {
  CandidateApplication,
  CandidateProfile,
  EducationItem,
  ExperienceItem,
  Job,
  JobAlert,
} from '../types';
import {
  APPLICATION_STATUS_META,
  formatSalary,
  timeAgoEs,
} from '../utils/format';
import { generateCandidatePdf } from '../utils/pdfCvGenerator';

export default function CandidateDashboard() {
  const { user, openAuthModal } = useAuth();
  const { categories: CATEGORIES, zones: ZONES } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'cv';
  const [tab, setTab] = useState<'cv' | 'postulaciones' | 'guardados' | 'alertas'>(initialTab);

  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [savedJobs, setSavedJobs] = useState<Job[]>([]);
  const [alerts, setAlerts] = useState<JobAlert[]>([]);
  const [loading, setLoading] = useState(true);

  const [skillInput, setSkillInput] = useState('');
  const [savingMsg, setSavingMsg] = useState('');
  const [uploadingCv, setUploadingCv] = useState(false);

  // Alert creation form
  const [alertQuery, setAlertQuery] = useState('');
  const [alertCategory, setAlertCategory] = useState('');
  const [alertZone, setAlertZone] = useState('');

  // Chat drawer
  const [activeChatApp, setActiveChatApp] = useState<CandidateApplication | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab') as any;
    if (t && ['cv', 'postulaciones', 'guardados', 'alertas'].includes(t)) {
      setTab(t);
    }
  }, [searchParams]);

  const loadAll = async () => {
    if (!user || user.role !== 'candidate') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [pRes, aRes, sRes, alRes] = await Promise.all([
        apiRequest<{ profile: CandidateProfile }>('/api/candidate/profile'),
        apiRequest<{ applications: CandidateApplication[] }>('/api/candidate/applications'),
        apiRequest<{ jobs: Job[] }>('/api/candidate/saved'),
        apiRequest<{ alerts: JobAlert[] }>('/api/candidate/alerts'),
      ]);
      setProfile(pRes.profile);
      setApplications(aRes.applications);
      setSavedJobs(sRes.jobs);
      setAlerts(alRes.alerts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  const completeness = useMemo(() => {
    if (!profile) return 0;
    let score = 20;
    if (profile.headline) score += 15;
    if (profile.summary) score += 15;
    if (profile.phone) score += 10;
    if (profile.skills.length > 0) score += 10;
    if (profile.experiences.length > 0) score += 15;
    if (profile.education.length > 0) score += 10;
    if (profile.cv_filename) score += 5;
    return Math.min(100, score);
  }, [profile]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <FileText className="h-12 w-12 mx-auto text-[#0052cc] mb-3" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Área del Candidato — Empleos Hoy
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          Inicia sesión o crea tu cuenta gratuita para completar tu Hoja de Vida y seguir tus
          postulaciones.
        </p>
        <button
          onClick={() => openAuthModal('login', 'candidate')}
          className="mt-5 rounded-xl bg-[#ff5a00] px-6 py-3 text-sm font-bold text-white"
        >
          Ingresar como Candidato
        </button>
      </div>
    );
  }

  if (user.role !== 'candidate') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-slate-600">
        Esta sección es exclusiva para cuentas de Candidatos.
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingMsg('');
    const res = await apiRequest<{ profile: CandidateProfile }>('/api/candidate/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
    setProfile(res.profile);
    setSavingMsg('¡Hoja de vida guardada correctamente!');
    setTimeout(() => setSavingMsg(''), 3500);
  };

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCv(true);
    try {
      const form = new FormData();
      form.append('cv', file);
      const res = await apiRequest<{ cv_filename: string; cv_original_name: string }>(
        '/api/candidate/cv',
        {
          method: 'POST',
          body: form,
        }
      );
      setProfile((p) =>
        p ? { ...p, cv_filename: res.cv_filename, cv_original_name: res.cv_original_name } : p
      );
      setSavingMsg('¡CV en PDF subido con éxito!');
    } catch (err: any) {
      setSavingMsg(err.message);
    } finally {
      setUploadingCv(false);
    }
  };

  const handleDeleteCv = async () => {
    await apiRequest('/api/candidate/cv', { method: 'DELETE' });
    setProfile((p) => (p ? { ...p, cv_filename: '', cv_original_name: '' } : p));
  };

  const addSkill = () => {
    const s = skillInput.trim();
    if (!s || !profile) return;
    if (!profile.skills.includes(s)) {
      setProfile({ ...profile, skills: [...profile.skills, s] });
    }
    setSkillInput('');
  };

  const addExperience = () => {
    if (!profile) return;
    const item: ExperienceItem = {
      company: '',
      title: '',
      start_date: '',
      end_date: '',
      current: false,
      description: '',
    };
    setProfile({ ...profile, experiences: [item, ...profile.experiences] });
  };

  const addEducation = () => {
    if (!profile) return;
    const item: EducationItem = { institution: '', degree: '', field: '', year: '' };
    setProfile({ ...profile, education: [item, ...profile.education] });
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/candidate/alerts', {
      method: 'POST',
      body: JSON.stringify({ query: alertQuery, category: alertCategory, zone: alertZone }),
    });
    setAlertQuery('');
    setAlertCategory('');
    setAlertZone('');
    const alRes = await apiRequest<{ alerts: JobAlert[] }>('/api/candidate/alerts');
    setAlerts(alRes.alerts);
  };

  const handleDeleteAlert = async (id: number) => {
    await apiRequest(`/api/candidate/alerts/${id}`, { method: 'DELETE' });
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleUnsaveJob = async (jobId: number) => {
    await apiRequest(`/api/jobs/${jobId}/save`, { method: 'POST' });
    setSavedJobs((prev) => prev.filter((j) => j.id !== jobId));
  };

  const handleConfirmHire = async (appId: number, confirmed: boolean) => {
    const res = await apiRequest<{ candidate_confirmed_hire: number }>(
      `/api/candidate/applications/${appId}/confirm-hire`,
      {
        method: 'POST',
        body: JSON.stringify({ confirmed }),
      }
    );
    setApplications((prev) =>
      prev.map((a) =>
        a.id === appId ? { ...a, candidate_confirmed_hire: res.candidate_confirmed_hire } : a
      )
    );
  };

  const switchTab = (next: 'cv' | 'postulaciones' | 'guardados' | 'alertas') => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const downloadOwnCv = async (filename: string, originalName: string) => {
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

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Banner */}
      <div className="ct-gradient rounded-2xl p-6 text-white mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Hola, {user.full_name}</h1>
          <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
            Gestiona tu Hoja de Vida y haz seguimiento en tiempo real a tus postulaciones en Guanare.
          </p>
        </div>
        <div className="rounded-xl bg-white/15 px-4 py-2.5 min-w-[200px]">
          <div className="flex items-center justify-between text-xs font-bold mb-1">
            <span>Perfil completado</span>
            <span>{completeness}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full bg-[#ff7a33] rounded-full transition-all"
              style={{ width: `${completeness}%` }}
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'cv', label: 'Mi Hoja de Vida (CV)', icon: FileText },
          {
            id: 'postulaciones',
            label: `Mis Postulaciones (${applications.length})`,
            icon: Briefcase,
          },
          { id: 'guardados', label: `Guardados (${savedJobs.length})`, icon: Bookmark },
          { id: 'alertas', label: `Alertas (${alerts.length})`, icon: Bell },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => switchTab(item.id as any)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                tab === item.id
                  ? 'bg-[#0d3878] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <>
          {/* TAB 1: CV BUILDER */}
          {tab === 'cv' && profile && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* PDF Upload & Instant Generator Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold text-slate-900">
                    Tu Hoja de Vida en PDF
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {profile.cv_filename
                      ? `PDF subido: ${profile.cv_original_name}`
                      : 'Descarga automáticamente tu CV profesional en PDF con 1 clic o sube tu propio archivo.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => generateCandidatePdf(profile)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs"
                  >
                    <Download className="h-4 w-4" />
                    Generar CV en PDF
                  </button>
                  {profile.cv_filename && (
                    <>
                      <button
                        type="button"
                        onClick={() => downloadOwnCv(profile.cv_filename, profile.cv_original_name)}
                        className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#0052cc]"
                      >
                        Ver PDF subido
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteCv}
                        className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        title="Eliminar CV"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-4 py-2 text-xs font-bold text-white">
                    <Upload className="h-4 w-4" />
                    {uploadingCv ? 'Subiendo...' : profile.cv_filename ? 'Reemplazar PDF' : 'Subir PDF'}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={handleCvUpload}
                    />
                  </label>
                </div>
              </div>

              {/* Personal & Professional Info */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="font-display font-bold text-slate-900">Información Profesional</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      value={profile.full_name}
                      onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Titular profesional (¿Qué cargo buscas o cuál es tu profesión?)
                    </label>
                    <input
                      type="text"
                      value={profile.headline}
                      onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
                      placeholder="Ej. Licenciado en Administración | Analista Contable"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Zona en Guanare
                    </label>
                    <select
                      value={profile.zone}
                      onChange={(e) => setProfile({ ...profile, zone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {ZONES.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Salario esperado ({profile.salary_currency})
                      </label>
                      <input
                        type="number"
                        value={profile.desired_salary}
                        onChange={(e) =>
                          setProfile({ ...profile, desired_salary: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Años experiencia
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={profile.experience_years}
                        onChange={(e) =>
                          setProfile({ ...profile, experience_years: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Resumen profesional
                    </label>
                    <textarea
                      rows={3}
                      value={profile.summary}
                      onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
                      placeholder="Resume tus fortalezas, logros y experiencia..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* Skills */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Habilidades y conocimientos
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {profile.skills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-semibold text-[#0d3878]"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() =>
                            setProfile({
                              ...profile,
                              skills: profile.skills.filter((s) => s !== sk),
                            })
                          }
                          className="text-blue-400 hover:text-rose-600 ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkill();
                        }
                      }}
                      placeholder="Ej. Excel, Saint, Ventas, Conducción..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={addSkill}
                      className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700"
                    >
                      Añadir
                    </button>
                  </div>
                </div>
              </div>

              {/* Experience */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-slate-900">Experiencia Laboral</h2>
                  <button
                    type="button"
                    onClick={addExperience}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar experiencia
                  </button>
                </div>

                {profile.experiences.map((exp, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 relative"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          experiences: profile.experiences.filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute right-3 top-3 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-6">
                      <input
                        type="text"
                        value={exp.title}
                        onChange={(e) => {
                          const next = [...profile.experiences];
                          next[idx] = { ...exp, title: e.target.value };
                          setProfile({ ...profile, experiences: next });
                        }}
                        placeholder="Cargo desempeñado"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) => {
                          const next = [...profile.experiences];
                          next[idx] = { ...exp, company: e.target.value };
                          setProfile({ ...profile, experiences: next });
                        }}
                        placeholder="Empresa"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={exp.start_date}
                        onChange={(e) => {
                          const next = [...profile.experiences];
                          next[idx] = { ...exp, start_date: e.target.value };
                          setProfile({ ...profile, experiences: next });
                        }}
                        placeholder="Desde (ej. 2022-03)"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={exp.end_date}
                        onChange={(e) => {
                          const next = [...profile.experiences];
                          next[idx] = { ...exp, end_date: e.target.value };
                          setProfile({ ...profile, experiences: next });
                        }}
                        placeholder="Hasta (ej. Actualidad)"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={exp.description}
                      onChange={(e) => {
                        const next = [...profile.experiences];
                        next[idx] = { ...exp, description: e.target.value };
                        setProfile({ ...profile, experiences: next });
                      }}
                      placeholder="Principales funciones y logros..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                ))}
              </div>

              {/* Education */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-slate-900">Formación Académica</h2>
                  <button
                    type="button"
                    onClick={addEducation}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar estudio
                  </button>
                </div>
                {profile.education.map((edu, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 relative"
                  >
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...edu, degree: e.target.value };
                        setProfile({ ...profile, education: next });
                      }}
                      placeholder="Título / Carrera"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...edu, institution: e.target.value };
                        setProfile({ ...profile, education: next });
                      }}
                      placeholder="Institución (ej. UNELLEZ)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={edu.year}
                        onChange={(e) => {
                          const next = [...profile.education];
                          next[idx] = { ...edu, year: e.target.value };
                          setProfile({ ...profile, education: next });
                        }}
                        placeholder="Año"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProfile({
                            ...profile,
                            education: profile.education.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-slate-400 hover:text-rose-600 px-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-4">
                {savingMsg ? (
                  <span className="text-sm font-bold text-emerald-700">{savingMsg}</span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-6 py-3 text-sm font-extrabold text-white shadow-sm"
                >
                  <Save className="h-4 w-4" />
                  Guardar Hoja de Vida
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: APPLICATIONS TRACKING */}
          {tab === 'postulaciones' && (
            <div className="space-y-4">
              {applications.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                  <Briefcase className="h-10 w-10 mx-auto text-slate-300 mb-2" />
                  <p className="font-bold text-slate-700">Aún no te has postulado a ninguna vacante</p>
                  <Link
                    to="/"
                    className="mt-3 inline-block rounded-xl bg-[#ff5a00] px-5 py-2 text-xs font-bold text-white"
                  >
                    Explorar empleos en Guanare
                  </Link>
                </div>
              ) : (
                applications.map((app) => {
                  const meta = APPLICATION_STATUS_META[app.status];
                  const steps = ['Postulado', 'CV Visto', 'En Proceso', 'Entrevista', 'Finalista'];
                  return (
                    <div
                      key={app.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <Link
                            to={`/?q=${encodeURIComponent(app.job.title)}`}
                            className="font-display font-bold text-base text-slate-900 hover:text-[#0052cc]"
                          >
                            {app.job.title}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
                            <span className="font-semibold inline-flex items-center gap-1">
                              {app.company.name}
                              {app.company.is_verified && (
                                <BadgeCheck className="h-3.5 w-3.5 text-[#0052cc]" />
                              )}
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {app.job.zone}
                            </span>
                            <span>•</span>
                            <span>Postulado {timeAgoEs(app.created_at)}</span>
                          </div>
                        </div>

                        <span
                          className={`self-start rounded-full border px-3 py-1 text-xs font-bold ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      {/* Computrabajo-style Step Tracker */}
                      {app.status !== 'no_seleccionado' && (
                        <div className="grid grid-cols-5 gap-1.5 pt-1">
                          {steps.map((label, i) => {
                            const active = meta.step >= i + 1;
                            return (
                              <div key={label} className="space-y-1">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    active ? 'bg-[#0052cc]' : 'bg-slate-200'
                                  }`}
                                />
                                <p
                                  className={`text-[10px] font-semibold text-center ${
                                    active ? 'text-[#0d3878]' : 'text-slate-400'
                                  }`}
                                >
                                  {label}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <p className="text-xs text-slate-600">{meta.description}</p>
                        <button
                          type="button"
                          onClick={() => setActiveChatApp(app)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 text-xs font-bold text-[#0052cc] transition"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Chat con la empresa
                          {(app.unread_messages || 0) > 0 && (
                            <span className="rounded-full bg-[#ff5a00] px-1.5 py-0.2 text-[10px] font-bold text-white">
                              {app.unread_messages}
                            </span>
                          )}
                        </button>
                      </div>

                      {app.candidate_feedback && (
                        <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 text-xs text-[#0d3878]">
                          <strong className="block mb-0.5">Mensaje de la empresa:</strong>
                          {app.candidate_feedback}
                        </div>
                      )}

                      {(app.status === 'contratado' ||
                        (app.job.status === 'closed' &&
                          ['entrevista', 'finalista'].includes(app.status))) && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          {app.candidate_confirmed_hire === 1 ? (
                            <span className="font-bold text-emerald-800">
                              ✓ ¡Gracias! Confirmaste que obtuviste este empleo a través de Empleos Hoy.
                            </span>
                          ) : app.candidate_confirmed_hire === -1 ? (
                            <span className="text-slate-600">
                              Gracias por avisar. Te deseamos éxito en tus próximas postulaciones.
                            </span>
                          ) : (
                            <>
                              <span className="font-bold text-emerald-900">
                                ¿Conseguiste este empleo a través de Empleos Hoy?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmHire(app.id, true)}
                                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 font-bold text-white"
                                >
                                  Sí, me contrataron
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmHire(app.id, false)}
                                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-600"
                                >
                                  Sigo buscando
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: SAVED JOBS */}
          {tab === 'guardados' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedJobs.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  No tienes vacantes guardadas todavía.
                </div>
              ) : (
                savedJobs.map((j) => (
                  <div
                    key={j.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <h3 className="font-bold text-slate-900">{j.title}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {j.company.name} • {j.zone}
                      </p>
                      <p className="text-xs font-bold text-emerald-700 mt-2">
                        {formatSalary(
                          j.salary_min,
                          j.salary_max,
                          j.salary_currency,
                          j.salary_period,
                          j.show_salary
                        )}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <Link
                        to={`/?q=${encodeURIComponent(j.title)}`}
                        className="text-xs font-bold text-[#0052cc] hover:underline"
                      >
                        Ver oferta y postularme →
                      </Link>
                      <button
                        onClick={() => handleUnsaveJob(j.id)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: JOB ALERTS */}
          {tab === 'alertas' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-display font-bold text-slate-900 mb-3">
                  Crear nueva alerta de empleo
                </h2>
                <form onSubmit={handleCreateAlert} className="space-y-3">
                  <input
                    type="text"
                    value={alertQuery}
                    onChange={(e) => setAlertQuery(e.target.value)}
                    placeholder="Palabra clave (ej. Contador, Cajero)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <select
                    value={alertCategory}
                    onChange={(e) => setAlertCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="">Cualquier área</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={alertZone}
                    onChange={(e) => setAlertZone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="">Cualquier zona de Guanare</option>
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#0052cc] py-2.5 text-xs font-bold text-white"
                  >
                    Guardar alerta
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-3">
                {alerts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                    No tienes alertas activas aún.
                  </div>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-bold text-sm text-slate-900">
                          {al.query || al.category || al.zone || 'Alerta personalizada'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {[al.category, al.zone, al.modality].filter(Boolean).join(' • ') ||
                            'Todo Guanare'}
                        </p>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {al.matching_jobs_count} vacantes coinciden ahora
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/?q=${encodeURIComponent(al.query)}&zone=${encodeURIComponent(
                            al.zone
                          )}&category=${encodeURIComponent(al.category)}`}
                          className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc]"
                        >
                          Ver
                        </Link>
                        <button
                          onClick={() => handleDeleteAlert(al.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}

      <ChatDrawer
        applicationId={activeChatApp?.id || null}
        title={activeChatApp?.company.name}
        subtitle={activeChatApp?.job.title}
        onClose={() => setActiveChatApp(null)}
        onMessagesRead={() => {
          if (activeChatApp) {
            setApplications((prev) =>
              prev.map((a) => (a.id === activeChatApp.id ? { ...a, unread_messages: 0 } : a))
            );
          }
        }}
      />
    </div>
  );
}
