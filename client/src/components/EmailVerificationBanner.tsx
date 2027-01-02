import React, { useState } from 'react';
import { CheckCircle2, MailCheck, Send, X } from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';

export default function EmailVerificationBanner() {
  const { user, refreshMe } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [openForm, setOpenForm] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [awardedMsg, setAwardedMsg] = useState('');

  if (awardedMsg && !dismissed) {
    return (
      <div className="bg-emerald-50 border-b border-emerald-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{awardedMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!user || user.role === 'admin' || user.email_verified !== false || dismissed) {
    return null;
  }

  const handleResend = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string; already_verified?: boolean }>(
        '/api/auth/send-verification',
        { method: 'POST' }
      );
      setMsg(res.message);
      setOpenForm(true);
      if (res.already_verified) await refreshMe();
    } catch (err: any) {
      setError(err.message || 'No se pudo enviar el código.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string; welcome_credits_awarded?: number }>(
        '/api/auth/verify-email',
        {
          method: 'POST',
          body: JSON.stringify({ code: code.trim() }),
        }
      );
      setMsg(res.message);
      setCode('');
      if ((res.welcome_credits_awarded || 0) > 0) {
        setAwardedMsg(res.message);
      }
      window.dispatchEvent(new Event('eh-company-credits-updated'));
      await refreshMe();
    } catch (err: any) {
      setError(err.message || 'Código incorrecto o expirado.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-amber-50 border-b border-amber-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-start sm:items-center gap-2 text-amber-900">
          <MailCheck className="h-4 w-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong>Verifica tu correo ({user.email})</strong> para mayor seguridad y recibir avisos
            de entrevistas y mensajes.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!openForm ? (
            <>
              <button
                type="button"
                onClick={() => setOpenForm(true)}
                className="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 font-bold text-white transition"
              >
                Ingresar código
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResend}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 px-3 py-1.5 font-bold text-amber-900 transition disabled:opacity-60"
              >
                <Send className="h-3 w-3" />
                {busy ? 'Enviando...' : 'Reenviar'}
              </button>
            </>
          ) : (
            <form onSubmit={handleVerify} className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Código de 6 dígitos"
                className="w-36 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-bold tracking-widest text-slate-900"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1 font-bold text-white transition disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verificar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResend}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-bold text-amber-900"
              >
                Reenviar
              </button>
            </form>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded p-1 text-amber-700 hover:bg-amber-100"
            aria-label="Ocultar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {(msg || error) && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-2 text-xs font-semibold">
          {msg && <span className="text-emerald-700">{msg}</span>}
          {error && <span className="text-rose-700">{error}</span>}
        </div>
      )}
    </div>
  );
}
