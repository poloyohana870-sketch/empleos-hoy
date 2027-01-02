import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, MessageCircle, User, X } from 'lucide-react';
import { apiRequest } from '../api';
import { getOfficialWhatsappUrl } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';

export default function AuthModal() {
  const { authModalOpen, authModalMode, authModalRole, closeAuthModal, login, register } =
    useAuth();
  const { categories: CATEGORIES, zones: ZONES, freeJobsOnSignup } = useCatalog();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(authModalMode);
  const [role, setRole] = useState<'candidate' | 'company'>(authModalRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState(ZONES[0]);
  const [companyName, setCompanyName] = useState('');
  const [rif, setRif] = useState('');
  const [sector, setSector] = useState(CATEGORIES[0]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotInfo, setForgotInfo] = useState('');

  useEffect(() => {
    setMode(authModalMode);
    setRole(authModalRole);
    setError('');
    setForgotInfo('');
    setForgotStep('request');
  }, [authModalOpen, authModalMode, authModalRole]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          email,
          password,
          role,
          full_name: fullName,
          phone,
          zone,
          company_name: companyName,
          rif,
          sector,
          whatsapp: phone,
        });
      }
    } catch (err: any) {
      setError(err.message || 'Ocurrió un error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotInfo('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; delivery: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      );
      setForgotInfo(res.message);
      setForgotStep('reset');
    } catch (err: any) {
      setError(err.message || 'No se pudo procesar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotInfo('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetCode, new_password: newPassword }),
      });
      setForgotInfo(res.message);
      setResetCode('');
      setNewPassword('');
      setTimeout(() => {
        setMode('login');
        setForgotStep('request');
        setForgotInfo('');
      }, 1800);
    } catch (err: any) {
      setError(err.message || 'No se pudo restablecer la contraseña.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="ct-gradient px-6 py-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold font-display">
              {mode === 'login'
                ? 'Ingresa a Empleos Hoy'
                : mode === 'register'
                ? 'Crea tu cuenta en Empleos Hoy'
                : 'Recuperar contraseña'}
            </h2>
            <p className="text-xs text-blue-100 mt-0.5">
              {mode === 'forgot'
                ? 'Restablece el acceso a tu cuenta de candidato o empresa'
                : mode === 'login'
                ? 'Postúlate en segundos o gestiona tus vacantes locales'
                : 'Conecta con oportunidades y talento en Guanare y Portuguesa'}
            </p>
          </div>
          <button
            onClick={closeAuthModal}
            className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`rounded-lg py-2 transition ${
                  mode === 'login' ? 'bg-white text-[#0d3878] shadow-xs' : 'text-slate-600'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`rounded-lg py-2 transition ${
                  mode === 'register' ? 'bg-white text-[#0d3878] shadow-xs' : 'text-slate-600'
                }`}
              >
                Registrarme
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {forgotInfo && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              {forgotInfo}
            </div>
          )}

          {mode === 'forgot' ? (
            <div className="space-y-4">
              {forgotStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Correo electrónico de tu cuenta
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tucorreo@ejemplo.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#0052cc] hover:bg-[#0d3878] text-white font-bold py-2.5 text-sm shadow-sm transition disabled:opacity-60"
                  >
                    {submitting ? 'Generando código...' : 'Solicitar código de recuperación'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Código de 6 dígitos
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="Ej. 482910"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tracking-widest font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nueva contraseña
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#ff5a00] hover:bg-[#e55100] text-white font-bold py-2.5 text-sm shadow-sm transition"
                  >
                    {submitting ? 'Guardando...' : 'Restablecer contraseña'}
                  </button>
                </form>
              )}

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="text-emerald-900">
                  <strong className="block">¿No recibiste el código?</strong>
                  Pídelo directamente por nuestro WhatsApp de soporte.
                </div>
                <a
                  href={getOfficialWhatsappUrl(
                    `Hola equipo de Empleos Hoy, olvidé la contraseña de mi cuenta (${
                      email || 'mi correo'
                    }) y necesito mi código de recuperación.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-2 font-bold text-white shrink-0"
                >
                  <MessageCircle className="h-4 w-4" />
                  Pedir por WhatsApp
                </a>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                {forgotStep === 'request' ? (
                  <button
                    type="button"
                    onClick={() => setForgotStep('reset')}
                    className="font-semibold text-[#0052cc] hover:underline"
                  >
                    Ya tengo un código
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setForgotStep('request')}
                    className="font-semibold text-slate-600 hover:underline"
                  >
                    Solicitar nuevo código
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setForgotInfo('');
                  }}
                  className="font-bold text-slate-700 hover:underline"
                >
                  ← Volver a Iniciar Sesión
                </button>
              </div>
            </div>
          ) : (
            <>
              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('candidate')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-center transition ${
                      role === 'candidate'
                        ? 'border-[#0052cc] bg-blue-50/60 text-[#0d3878]'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <User className="h-5 w-5" />
                    <span className="text-sm font-bold">Busco Empleo</span>
                    <span className="text-[11px] opacity-75">Subir CV y postularme</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('company')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-center transition ${
                      role === 'company'
                        ? 'border-[#ff5a00] bg-orange-50/60 text-[#c2410c]'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Building2 className="h-5 w-5" />
                    <span className="text-sm font-bold">Soy Empresa</span>
                    <span className="text-[11px] opacity-75">Publicar vacantes y ATS</span>
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {role === 'company'
                          ? 'Nombre del contacto / Reclutador'
                          : 'Nombre y Apellido'}
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ej. María Fernanda Rodríguez"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                      />
                    </div>

                    {role === 'company' && (
                      <div className="space-y-3">
                        {freeJobsOnSignup > 0 && (
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-900">
                            Regístrate y <strong>verifica tu correo</strong> para activar{' '}
                            <strong>{freeJobsOnSignup} anuncio(s) estándar gratis</strong> de bienvenida.
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Nombre de la Empresa
                            </label>
                            <input
                              type="text"
                              required
                              value={companyName}
                              onChange={(e) => setCompanyName(e.target.value)}
                              placeholder="Ej. Inversiones Guanare C.A."
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              RIF de la Empresa *
                            </label>
                            <input
                              type="text"
                              required
                              value={rif}
                              onChange={(e) => setRif(e.target.value)}
                              placeholder="J-12345678-9"
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Teléfono / WhatsApp
                        </label>
                        <input
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+58 414-0000000"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Zona en Guanare
                        </label>
                        <select
                          value={zone}
                          onChange={(e) => setZone(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none bg-white"
                        >
                          {ZONES.map((z) => (
                            <option key={z} value={z}>
                              {z}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {role === 'company' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Sector de la Empresa
                        </label>
                        <select
                          value={sector}
                          onChange={(e) => setSector(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none bg-white"
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tucorreo@ejemplo.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Contraseña
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError('');
                          setForgotInfo('');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0052cc] hover:underline"
                      >
                        <KeyRound className="h-3 w-3" />
                        ¿Olvidaste tu contraseña?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#ff5a00] hover:bg-[#e55100] text-white font-bold py-2.5 text-sm shadow-sm transition disabled:opacity-60"
                >
                  {submitting
                    ? 'Procesando...'
                    : mode === 'login'
                    ? 'Entrar a mi cuenta'
                    : 'Crear cuenta ahora'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
