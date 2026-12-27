import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  ChevronDown,
  FileText,
  KeyRound,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { apiRequest, setToken } from '../api';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

export default function Navbar() {
  const { user, company, openAuthModal, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (!user || user.role === 'admin') {
      setUnreadMsgs(0);
      return;
    }
    const loadUnread = () => {
      apiRequest<{ unread: number }>('/api/messages/unread/count')
        .then((d) => setUnreadMsgs(d.unread))
        .catch(() => {});
    };
    loadUnread();
    const timer = setInterval(loadUnread, 15000);
    return () => clearInterval(timer);
  }, [user, location.pathname]);

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    navigate('/');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    setPwSaving(true);
    try {
      const res = await apiRequest<{ message: string; token?: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      if (res.token) setToken(res.token);
      setPwSuccess(res.message || 'Contraseña actualizada.');
      setCurrentPassword('');
      setNewPassword('');
      setTimeout(() => {
        setPwModalOpen(false);
        setPwSuccess('');
      }, 1500);
    } catch (err: any) {
      setPwError(err.message || 'Error al cambiar contraseña.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-2xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${
                isActive('/')
                  ? 'bg-blue-50 text-[#0d3878]'
                  : 'text-slate-600 hover:text-[#0d3878] hover:bg-slate-50'
              }`}
            >
              Buscar empleos
            </Link>
            <Link
              to="/salarios"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${
                isActive('/salarios')
                  ? 'bg-blue-50 text-[#0d3878]'
                  : 'text-slate-600 hover:text-[#0d3878] hover:bg-slate-50'
              }`}
            >
              Salarios
            </Link>
            <Link
              to="/empresas"
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${
                location.pathname.startsWith('/empresas')
                  ? 'bg-blue-50 text-[#0d3878]'
                  : 'text-slate-600 hover:text-[#0d3878] hover:bg-slate-50'
              }`}
            >
              Empresas
            </Link>

            {user?.role === 'candidate' && (
              <>
                <Link
                  to="/candidato?tab=cv"
                  className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${
                    isActive('/candidato')
                      ? 'bg-blue-50 text-[#0d3878]'
                      : 'text-slate-600 hover:text-[#0d3878] hover:bg-slate-50'
                  }`}
                >
                  Mi Hoja de Vida
                </Link>
                <Link
                  to="/candidato?tab=postulaciones"
                  className="px-3 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-[#0d3878] hover:bg-slate-50 transition inline-flex items-center gap-1.5"
                >
                  Mis Postulaciones
                  {unreadMsgs > 0 && (
                    <span className="rounded-full bg-[#ff5a00] px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {unreadMsgs}
                    </span>
                  )}
                </Link>
              </>
            )}

            {user?.role === 'company' && (
              <Link
                to="/empresa"
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition inline-flex items-center gap-1.5 ${
                  isActive('/empresa')
                    ? 'bg-blue-50 text-[#0d3878]'
                    : 'text-slate-600 hover:text-[#0d3878] hover:bg-slate-50'
                }`}
              >
                Panel Reclutador
                {unreadMsgs > 0 && (
                  <span className="rounded-full bg-[#ff5a00] px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {unreadMsgs}
                  </span>
                )}
              </Link>
            )}

            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition ${
                  isActive('/admin')
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:text-emerald-700 hover:bg-slate-50'
                }`}
              >
                Panel Moderación
              </Link>
            )}
          </nav>

          {/* Right Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            {!user ? (
              <>
                <button
                  onClick={() => openAuthModal('register', 'company')}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#0d3878] hover:text-[#0d3878] transition"
                >
                  Publicar vacante
                </button>
                <button
                  onClick={() => openAuthModal('login', 'candidate')}
                  className="rounded-lg px-3.5 py-2 text-xs font-bold text-[#0052cc] hover:bg-blue-50 transition"
                >
                  Ingresar
                </button>
                <button
                  onClick={() => openAuthModal('register', 'candidate')}
                  className="rounded-lg bg-[#ff5a00] hover:bg-[#e55100] px-4 py-2 text-xs font-bold text-white shadow-xs transition"
                >
                  Crear CV
                </button>
              </>
            ) : (
              <div className="relative flex items-center gap-2">
                {user.role === 'company' && (
                  <Link
                    to="/empresa?tab=publicar"
                    className="rounded-lg bg-[#ff5a00] hover:bg-[#e55100] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition"
                  >
                    + Publicar vacante
                  </Link>
                )}

                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 transition"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0d3878] text-white text-xs font-bold">
                    {user.full_name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="text-left leading-tight max-w-[140px]">
                    <div className="truncate text-xs font-bold text-slate-800">
                      {company ? company.name : user.full_name}
                    </div>
                    <div className="text-[10px] text-slate-500 capitalize">
                      {user.role === 'candidate'
                        ? 'Candidato'
                        : user.role === 'company'
                        ? 'Empresa'
                        : 'Administrador'}
                    </div>
                  </div>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>

                {menuOpen && (
                  <div
                    onMouseLeave={() => setMenuOpen(false)}
                    className="absolute right-0 top-12 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl z-50"
                  >
                    {user.role === 'candidate' && (
                      <>
                        <Link
                          to="/candidato?tab=cv"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-4 w-4 text-[#0052cc]" />
                          Mi Hoja de Vida (CV)
                        </Link>
                        <Link
                          to="/candidato?tab=postulaciones"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <Briefcase className="h-4 w-4 text-[#0052cc]" />
                          Mis Postulaciones
                        </Link>
                      </>
                    )}
                    {user.role === 'company' && (
                      <Link
                        to="/empresa"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Building2 className="h-4 w-4 text-[#ff5a00]" />
                        Panel de Empresa (ATS)
                      </Link>
                    )}
                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        Panel de Moderación
                      </Link>
                    )}
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setPwError('');
                        setPwSuccess('');
                        setPwModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <KeyRound className="h-4 w-4 text-slate-500" />
                      Cambiar contraseña
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Menú"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-100 py-3 space-y-2">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Buscar empleos
            </Link>
            <Link
              to="/salarios"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Explorador de Salarios
            </Link>
            <Link
              to="/empresas"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Empresas y Evaluaciones
            </Link>

            {user?.role === 'candidate' && (
              <Link
                to="/candidato"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-[#0052cc] hover:bg-blue-50"
              >
                Mi Cuenta Candidato (CV y Postulaciones)
              </Link>
            )}
            {user?.role === 'company' && (
              <Link
                to="/empresa"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-[#ff5a00] hover:bg-orange-50"
              >
                Panel Empresa (ATS)
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                Moderación Admin
              </Link>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              {!user ? (
                <>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal('login', 'candidate');
                    }}
                    className="flex-1 rounded-lg border border-slate-300 py-2 text-xs font-bold text-slate-700"
                  >
                    Ingresar
                  </button>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal('register', 'candidate');
                    }}
                    className="flex-1 rounded-lg bg-[#ff5a00] py-2 text-xs font-bold text-white"
                  >
                    Crear CV
                  </button>
                </>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      setPwError('');
                      setPwSuccess('');
                      setPwModalOpen(true);
                    }}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-slate-700"
                  >
                    <KeyRound className="h-4 w-4" />
                    Cambiar contraseña
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-red-600"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión ({user.full_name})
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {pwModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="ct-gradient px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5" />
                <h3 className="font-display font-bold text-base">Cambiar contraseña</h3>
              </div>
              <button
                onClick={() => setPwModalOpen(false)}
                className="rounded-full p-1 text-white/80 hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-6 space-y-4">
              {pwError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
                  {pwSuccess}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Contraseña actual
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nueva contraseña (mínimo 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="rounded-xl bg-[#0052cc] hover:bg-[#0d3878] px-5 py-2 text-xs font-bold text-white"
                >
                  {pwSaving ? 'Guardando...' : 'Actualizar contraseña'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
