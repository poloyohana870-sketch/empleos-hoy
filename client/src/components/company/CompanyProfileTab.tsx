import React from 'react';
import { Trash2, Upload } from 'lucide-react';
import { Company } from '../../types';
import CompanyAvatar from '../CompanyAvatar';

interface CompanyProfileTabProps {
  company: Company;
  setCompany: (next: Company) => void;
  categories: string[];
  zones: string[];
  logoUploading: boolean;
  logoError: string;
  profileMsg: string;
  onUploadLogo: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDeleteLogo: () => void;
  onSaveProfile: (e: React.FormEvent) => void;
}

export default function CompanyProfileTab({
  company,
  setCompany,
  categories,
  zones,
  logoUploading,
  logoError,
  profileMsg,
  onUploadLogo,
  onDeleteLogo,
  onSaveProfile,
}: CompanyProfileTabProps) {
  return (
    <form
      onSubmit={onSaveProfile}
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
              onChange={onUploadLogo}
            />
          </label>
          {company.logo_filename && (
            <button
              type="button"
              disabled={logoUploading}
              onClick={onDeleteLogo}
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
            {categories.map((c) => (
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
            {zones.map((z) => (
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
          <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp de RRHH</label>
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
  );
}
