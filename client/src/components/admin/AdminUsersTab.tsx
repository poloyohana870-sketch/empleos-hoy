import { Ban, KeyRound, MessageCircle, Unlock, Users } from 'lucide-react';
import { timeAgoEs } from '../../utils/format';
import PaginationBar, { PageMeta } from './PaginationBar';

interface AdminUsersTabProps {
  passwordResets: any[];
  usersList: any[];
  usersMeta?: PageMeta;
  userSearch: string;
  onUserSearchChange: (val: string) => void;
  onPageChange: (page: number) => void;
  generatedCodeInfo: string;
  onGenerateUserCode: (userId: number) => void;
  onToggleBlockUser: (userId: number) => void;
  whatsappUrl: (phone: string, text: string) => string;
}

export default function AdminUsersTab({
  passwordResets,
  usersList,
  usersMeta,
  userSearch,
  onUserSearchChange,
  onPageChange,
  generatedCodeInfo,
  onGenerateUserCode,
  onToggleBlockUser,
  whatsappUrl,
}: AdminUsersTabProps) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-display font-bold text-sm text-slate-900 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#ff5a00]" />
          Solicitudes activas de recuperación de clave ({passwordResets.length})
        </div>
        {passwordResets.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            No hay códigos activos pendientes. Cuando un usuario o empresa use{' '}
            <strong>¿Olvidaste tu contraseña?</strong> sin correo automático, su código de 6 dígitos
            aparecerá aquí para enviárselo por WhatsApp.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {passwordResets.map((pr: any) => (
              <div
                key={pr.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900">{pr.full_name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                      {pr.role === 'company' ? 'Empresa' : 'Candidato'}
                    </span>
                    <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-sm font-extrabold tracking-widest text-amber-800">
                      {pr.code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {pr.email} • {pr.phone || 'Sin teléfono'} • Solicitado{' '}
                    {timeAgoEs(pr.created_at)}
                  </p>
                </div>
                {pr.phone && (
                  <a
                    href={whatsappUrl(
                      pr.phone,
                      `Hola ${pr.full_name}, te escribimos de Empleos Hoy. Tu código de 6 dígitos para restablecer tu contraseña es: ${pr.code} (válido por 30 minutos).`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shrink-0"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Enviar código por WhatsApp
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900">
            <Users className="h-4 w-4 text-[#0052cc]" />
            Usuarios registrados ({usersMeta?.total ?? usersList.length})
          </div>
          <input
            type="text"
            value={userSearch}
            onChange={(e) => onUserSearchChange(e.target.value)}
            placeholder="Buscar por nombre, correo o empresa..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:w-72"
          />
        </div>

        {generatedCodeInfo && (
          <div className="mx-4 mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">
            {generatedCodeInfo}
          </div>
        )}

        <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
          {usersList.map((u: any) => (
            <div
              key={u.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-900">{u.full_name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      u.role === 'company'
                        ? 'bg-orange-50 text-[#c2410c] border border-orange-200'
                        : 'bg-blue-50 text-[#0d3878] border border-blue-200'
                    }`}
                  >
                    {u.role === 'company' ? `Empresa: ${u.company_name}` : 'Candidato'}
                  </span>
                  {Boolean(u.is_blocked) && (
                    <span className="rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                      Bloqueado
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {u.email} • {u.phone || 'Sin teléfono'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onGenerateUserCode(u.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-100"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Generar código
                </button>
                <button
                  onClick={() => onToggleBlockUser(u.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    u.is_blocked
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  {u.is_blocked ? (
                    <>
                      <Unlock className="h-3.5 w-3.5" /> Reactivar
                    </>
                  ) : (
                    <>
                      <Ban className="h-3.5 w-3.5" /> Bloquear
                    </>
                  )}
                </button>
                {u.phone && (
                  <a
                    href={whatsappUrl(
                      u.phone,
                      `Hola ${u.full_name}, te escribimos del soporte de Empleos Hoy.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
        <PaginationBar meta={usersMeta} onPageChange={onPageChange} label="usuarios" />
      </div>
    </div>
  );
}
