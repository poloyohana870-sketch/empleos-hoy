import React from 'react';
import { Job } from '../../types';

interface CompanyClosureModalProps {
  job: Job;
  closureApps: any[];
  closureReason: 'hired_empleos_hoy' | 'hired_external' | 'cancelled' | 'other';
  setClosureReason: (v: 'hired_empleos_hoy' | 'hired_external' | 'cancelled' | 'other') => void;
  closureNotes: string;
  setClosureNotes: (v: string) => void;
  closureHiredIds: number[];
  setClosureHiredIds: React.Dispatch<React.SetStateAction<number[]>>;
  onCancel: () => void;
  onConfirm: (e: React.FormEvent) => void;
}

export default function CompanyClosureModal({
  job,
  closureApps,
  closureReason,
  setClosureReason,
  closureNotes,
  setClosureNotes,
  closureHiredIds,
  setClosureHiredIds,
  onCancel,
  onConfirm,
}: CompanyClosureModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="ct-gradient px-6 py-4 text-white">
          <h3 className="font-display text-lg font-bold">Cerrar vacante y confirmar resultado</h3>
          <p className="text-xs text-blue-100 truncate">{job.title}</p>
        </div>
        <form onSubmit={onConfirm} className="p-6 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              ¿Cuál fue el resultado del proceso?
            </label>
            {[
              { id: 'hired_empleos_hoy', label: '✅ Sí, contraté candidato(s) por Empleos Hoy' },
              { id: 'hired_external', label: '🌐 Contraté por otro medio externo' },
              { id: 'cancelled', label: '⏸️ Vacante cancelada o en espera temporal' },
              { id: 'other', label: '📝 Otro motivo' },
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
              onClick={onCancel}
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
  );
}
