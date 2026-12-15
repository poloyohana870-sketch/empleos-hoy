import { MessageCircle } from 'lucide-react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AuthModal from './components/AuthModal';
import BrandLogo from './components/BrandLogo';
import Navbar from './components/Navbar';
import { BRAND, getOfficialWhatsappUrl } from './config/brand';
import { AuthProvider } from './context/AuthContext';
import AdminDashboard from './pages/AdminDashboard';
import CandidateDashboard from './pages/CandidateDashboard';
import CompaniesPage from './pages/CompaniesPage';
import CompanyDashboard from './pages/CompanyDashboard';
import CompanyDetailPage from './pages/CompanyDetailPage';
import HomePage from './pages/HomePage';
import SalariesPage from './pages/SalariesPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/salarios" element={<SalariesPage />} />
              <Route path="/empresas" element={<CompaniesPage />} />
              <Route path="/empresas/:id" element={<CompanyDetailPage />} />
              <Route path="/candidato" element={<CandidateDashboard />} />
              <Route path="/empresa" element={<CompanyDashboard />} />
              <Route path="/admin" element={<AdminDashboard />} />
            </Routes>
          </div>
          <footer className="bg-[#0b254d] text-blue-100 py-8 mt-12 border-t border-blue-900">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
              <div className="flex flex-col gap-1.5">
                <BrandLogo light />
                <p className="text-blue-200/80">{BRAND.tagline}</p>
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
                <div className="text-blue-200/70 text-center sm:text-right">
                  © {new Date().getFullYear()} {BRAND.name} • Portal de Empleo en Guanare y Portuguesa
                </div>
              </div>
            </div>
          </footer>
          <AuthModal />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
