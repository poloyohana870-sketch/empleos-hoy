import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { ApplicationMessage } from '../types';
import { timeAgoEs } from '../utils/format';

interface ChatDrawerProps {
  applicationId: number | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onMessagesRead?: () => void;
}

export default function ChatDrawer({
  applicationId,
  title,
  subtitle,
  onClose,
  onMessagesRead,
}: ChatDrawerProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ApplicationMessage[]>([]);
  const [meta, setMeta] = useState<{ job_title: string; company_name: string; candidate_name: string } | null>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadMessages = async (initial = false) => {
    if (!applicationId) return;
    if (initial) setLoading(true);
    try {
      const res = await apiRequest<{ application: any; messages: ApplicationMessage[] }>(
        `/api/messages/${applicationId}`
      );
      setMessages(res.messages);
      setMeta(res.application);
      if (onMessagesRead) onMessagesRead();
    } finally {
      if (initial) setLoading(false);
    }
  };

  useEffect(() => {
    if (!applicationId) return;
    loadMessages(true);
    const interval = setInterval(() => loadMessages(false), 5000);
    return () => clearInterval(interval);
  }, [applicationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!applicationId) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      const res = await apiRequest<{ message: ApplicationMessage }>(
        `/api/messages/${applicationId}`,
        {
          method: 'POST',
          body: JSON.stringify({ body: body.trim() }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      setBody('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full sm:w-[440px] h-full sm:h-[92vh] sm:mr-4 sm:rounded-2xl bg-white shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="ct-gradient px-5 py-4 text-white flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#ff8d4d] shrink-0" />
              <h3 className="font-display font-bold text-sm truncate">
                {title || (user?.role === 'company' ? meta?.candidate_name : meta?.company_name) || 'Mensajería'}
              </h3>
            </div>
            <p className="text-[11px] text-blue-100 truncate mt-0.5">
              {subtitle || meta?.job_title || 'Conversación directa sobre tu postulación'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-white/80 hover:bg-white/15"
            aria-label="Cerrar chat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 ct-scrollbar">
          {loading ? (
            <div className="text-center text-xs text-slate-400 py-8">Cargando conversación...</div>
          ) : messages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 my-6">
              <MessageSquare className="h-8 w-8 mx-auto text-slate-300 mb-2" />
              Aún no hay mensajes en esta postulación.
              <br />
              Escribe abajo para iniciar la conversación directamente.
            </div>
          ) : (
            messages.map((m) => {
              const isMine = m.sender_id === user?.id;
              return (
                <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                      isMine
                        ? 'bg-[#0d3878] text-white rounded-br-xs'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs'
                    }`}
                  >
                    <p className="font-bold text-[10px] opacity-75 mb-0.5">
                      {isMine ? 'Tú' : m.sender_name}
                    </p>
                    <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                    <p
                      className={`text-[10px] mt-1 text-right ${
                        isMine ? 'text-blue-200' : 'text-slate-400'
                      }`}
                    >
                      {timeAgoEs(m.created_at)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 flex gap-2">
          <input
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Escribe un mensaje..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="inline-flex items-center justify-center rounded-xl bg-[#ff5a00] hover:bg-[#e55100] px-4 py-2.5 text-white font-bold disabled:opacity-50 transition"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
