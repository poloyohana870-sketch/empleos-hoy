import React from 'react';
import {
  Database,
  ExternalLink,
  HardDrive,
  Image,
  Mail,
  RefreshCw,
  Server,
  Trash2,
  Upload,
} from 'lucide-react';
import BrandLogo from '../BrandLogo';
import { timeAgoEs } from '../../utils/format';

interface AdminSystemTabProps {
  siteLogoFilename: string;
  siteLogoMode: 'icon' | 'full';
  brandLogoBusy: boolean;
  brandLogoMsg: string;
  brandLogoError: string;
  onUploadBrandLogo: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeBrandLogoMode: (nextMode: 'icon' | 'full') => void;
  onResetBrandLogo: () => void;
  systemStatus: any;
  systemLoading: boolean;
  onRefreshSystem: () => void;
}

export default function AdminSystemTab({
  siteLogoFilename,
  siteLogoMode,
  brandLogoBusy,
  brandLogoMsg,
  brandLogoError,
  onUploadBrandLogo,
  onChangeBrandLogoMode,
  onResetBrandLogo,
  systemStatus,
  systemLoading,
  onRefreshSystem,
}: AdminSystemTabProps) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
              <Image className="h-5 w-5 text-[#ff5a00]" />
              Logo de Empleos Hoy (Temporadas / Festividades)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cambia el logo del portal para fechas especiales (Navidad, Carnaval, Día de la Mujer,
              aniversario) y vuelve al original con un clic.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-4 py-2 text-xs font-bold text-white transition">
              <Upload className="h-4 w-4" />
              {brandLogoBusy ? 'Procesando...' : siteLogoFilename ? 'Cambiar logo' : 'Subir logo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                disabled={brandLogoBusy}
                onChange={onUploadBrandLogo}
              />
            </label>
            {siteLogoFilename && (
              <button
                type="button"
                disabled={brandLogoBusy}
                onClick={onResetBrandLogo}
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
              onClick={() => onChangeBrandLogoMode('icon')}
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
              onClick={() => onChangeBrandLogoMode('full')}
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

        {brandLogoMsg && <p className="text-xs font-bold text-emerald-700">{brandLogoMsg}</p>}
        {brandLogoError && <p className="text-xs font-bold text-rose-600">{brandLogoError}</p>}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
            <Database className="h-5 w-5 text-[#0052cc]" />
            Estado del sistema y espacio de almacenamiento
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitoreo en tiempo real de tu base de datos, archivos en Cloudflare R2 y cuota diaria
            de correos.
          </p>
        </div>
        <button
          type="button"
          disabled={systemLoading}
          onClick={onRefreshSystem}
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
                Plan gratuito R2: <strong>{systemStatus.storage.r2_free_gb} GB/mes</strong>. Copias
                legacy en BD: {systemStatus.storage.cv_db_fallback_rows} CVs /{' '}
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
              Nota: el contador diario de correos y el tiempo activo corresponden al proceso actual
              en Render. Última lectura: {timeAgoEs(systemStatus.checked_at)}.
            </p>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-xs font-semibold text-rose-700">
          No se pudo cargar el estado del sistema. Pulsa "Actualizar" para reintentar.
        </div>
      )}
    </div>
  );
}
