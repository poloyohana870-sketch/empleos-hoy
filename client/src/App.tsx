import { Suspense, lazy } from 'react';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import AuthModal from './components/AuthModal';
import BrandLogo from './components/BrandLogo';
import EmailVerificationBanner from './components/EmailVerificationBanner';
import Navbar from './components/Navbar';
import { BRAND, getOfficialWhatsappUrl } from './config/brand';
import { AuthProvider } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import HomePage from './pages/HomePage';

const SalariesPage = lazy(() => import('./pages/SalariesPage'));
const CompaniesPage = lazy(() => import('./pages/CompaniesPage'));
const CompanyDetailPage = lazy(() => import('./pages/CompanyDetailPage'));
const CandidateDashboard = lazy(() => import('./pages/CandidateDashboard'));
const CompanyDashboard = lazy(() => import('./pages/CompanyDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const JobDetailPage = lazy(() => import('./pages/JobDetailPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));

function PageLoader() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="h-32 rounded-2xl bg-slate-200/70 animate-pulse" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CatalogProvider>
        <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <EmailVerificationBanner />
          <div className="flex-1">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/salarios" element={<SalariesPage />} />
                <Route path="/empresas" element={<CompaniesPage />} />
                <Route path="/empresas/:id" element={<CompanyDetailPage />} />
                <Route path="/candidato" element={<CandidateDashboard />} />
                <Route path="/empresa" element={<CompanyDashboard />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/empleos/:id" element={<JobDetailPage />} />
                <Route path="/seguridad" element={<LegalPage kind="seguridad" />} />
                <Route path="/privacidad" element={<LegalPage kind="privacidad" />} />
                <Route path="/terminos" element={<LegalPage kind="terminos" />} />
              </Routes>
            </Suspense>
          </div>
          <footer className="bg-[#0b254d] text-blue-100 py-8 mt-12 border-t border-blue-900">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-col items-center sm:items-start gap-1.5">
                  <BrandLogo light />
                  <p className="text-blue-200/80 text-center sm:text-left">{BRAND.tagline}</p>
                </div>
                <div className="flex flex-col sm:items-end gap-2">
                  <a
                    href={getOfficialWhatsappUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Atención Oficial WhatsApp
                  </a>
                  <div className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold text-[11px]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    Empleos Hoy nunca te pedirá dinero para postularte
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-blue-900/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-blue-200/75">
                <nav className="flex flex-wrap items-center justify-center gap-4 font-semibold">
                  <Link to="/seguridad" className="hover:text-white transition">
                    Consejos Anti-Estafa
                  </Link>
                  <Link to="/privacidad" className="hover:text-white transition">
                    Privacidad
                  </Link>
                  <Link to="/terminos" className="hover:text-white transition">
                    Términos y Condiciones
                  </Link>
                </nav>
                <div className="text-center sm:text-right">
                  © {new Date().getFullYear()} {BRAND.name} • Portal de Empleo en Guanare y Portuguesa
                </div>
              </div>
            </div>
          </footer>
          <AuthModal />
        </div>
      </BrowserRouter>
      </CatalogProvider>
    </AuthProvider>
  );
}
