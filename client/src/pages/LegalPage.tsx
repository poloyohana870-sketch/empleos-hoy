import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Lock,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { BRAND, getOfficialWhatsappUrl } from '../config/brand';

type LegalKind = 'privacidad' | 'terminos' | 'seguridad';

export default function LegalPage({ kind }: { kind: LegalKind }) {
  useEffect(() => {
    const titles: Record<LegalKind, string> = {
      privacidad: 'Política de Privacidad',
      terminos: 'Términos y Condiciones',
      seguridad: 'Consejos Anti-Estafa',
    };
    document.title = `${titles[kind]} | ${BRAND.name}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [kind]);

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0052cc] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al portal de empleos
      </Link>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <Link
          to="/seguridad"
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border transition ${
            kind === 'seguridad'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Seguridad Anti-Estafa
        </Link>
        <Link
          to="/privacidad"
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border transition ${
            kind === 'privacidad'
              ? 'bg-[#0d3878] text-white border-[#0d3878]'
              : 'bg-white text-slate-700 border-slate-200 hover:border-[#0052cc]'
          }`}
        >
          <Lock className="h-4 w-4" />
          Privacidad
        </Link>
        <Link
          to="/terminos"
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold border transition ${
            kind === 'terminos'
              ? 'bg-[#0d3878] text-white border-[#0d3878]'
              : 'bg-white text-slate-700 border-slate-200 hover:border-[#0052cc]'
          }`}
        >
          <FileText className="h-4 w-4" />
          Términos y Condiciones
        </Link>
      </div>

      <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 text-sm text-slate-700 leading-relaxed">
        {kind === 'seguridad' && (
          <>
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700 shrink-0">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  Consejos de Seguridad y Aviso Anti-Estafa
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tu seguridad es prioridad en {BRAND.name} ({BRAND.region}).
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-amber-900 text-xs sm:text-sm font-semibold">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <p>
                <strong>Importante:</strong> {BRAND.name} <strong>NUNCA</strong> te pedirá pagos,
                depósitos, recargas ni transferencias para postularte a un empleo, asistir a una
                entrevista o enviar tu Hoja de Vida.
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                Señales de alerta en una oferta sospechosa
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Te solicitan dinero para "exámenes médicos", "uniformes", "carnets" o "gastos administrativos" antes de contratarte.</li>
                <li>Ofrecen salarios exageradamente altos sin pedir experiencia ni entrevista previa.</li>
                <li>Te piden claves bancarias, códigos SMS, fotos de tarjetas o documentos sensibles por chat.</li>
                <li>Te citan a entrevistas en lugares solitarios o sin dirección comercial verificable.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                Buenas prácticas al postularte en Guanare
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Prioriza empresas con el sello azul de <strong>Empresa Verificada</strong>.</li>
                <li>Usa el chat interno y confirma la dirección física del negocio antes de acudir.</li>
                <li>Si detectas algo irregular, pulsa <strong>"Reportar aviso"</strong> dentro de la oferta o escríbenos por WhatsApp Oficial.</li>
              </ul>
            </section>
          </>
        )}

        {kind === 'privacidad' && (
          <>
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#0d3878] shrink-0">
                <Lock className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  Política de Privacidad
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Última actualización: diciembre 2026 • {BRAND.name}
                </p>
              </div>
            </div>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">1. Datos que recopilamos</h2>
              <p>
                Guardamos únicamente la información necesaria para conectar talento y empresas en{' '}
                {BRAND.region}: nombre, correo electrónico, teléfono/WhatsApp, zona, perfil laboral
                o datos de empresa, postulaciones, mensajes y el archivo CV en PDF que decidas subir.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">2. Cómo protegemos tus datos</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Las contraseñas se almacenan cifradas con <code>crypto.scrypt</code> (nunca en texto plano).</li>
                <li>Todas las comunicaciones viajan por HTTPS cifrado.</li>
                <li>Los CVs marcados como <strong>privados</strong> solo son visibles para ti y las empresas a las que te postulaste.</li>
                <li>No vendemos ni cedemos tus datos personales a terceros ajenos al proceso laboral.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">3. Control sobre tu cuenta</h2>
              <p>
                Puedes editar tu perfil, ocultar tu CV del buscador de talentos o eliminar tu archivo
                PDF en cualquier momento desde tu panel de candidato. Para solicitar la eliminación
                total de tu cuenta y datos, contáctanos por WhatsApp Oficial.
              </p>
            </section>
          </>
        )}

        {kind === 'terminos' && (
          <>
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#0d3878] shrink-0">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  Términos y Condiciones de Uso
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Última actualización: diciembre 2026 • {BRAND.name}
                </p>
              </div>
            </div>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">1. Naturaleza del servicio</h2>
              <p>
                {BRAND.name} es un portal intermediario que facilita el contacto entre candidatos y
                empresas en {BRAND.region}. No somos la empresa contratante ni participamos en los
                contratos laborales, pagos salariales o acuerdos entre las partes.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">2. Uso permitido y prohibiciones</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Las empresas deben publicar únicamente vacantes reales, lícitas y veraces.</li>
                <li>Está prohibido solicitar pagos a los candidatos, publicar estafas, contenido discriminatorio o spam.</li>
                <li>Está prohibido recopilar o extraer datos masivos (scraping) de perfiles o postulantes sin autorización.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-base font-bold text-slate-900">3. Moderación</h2>
              <p>
                Nos reservamos el derecho de pausar, eliminar vacantes o suspender cuentas que
                incumplan estos términos o reciban reportes verificados de mala conducta o estafa.
              </p>
            </section>
          </>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            ¿Tienes dudas o necesitas reportar una oferta irregular?
          </p>
          <a
            href={getOfficialWhatsappUrl('Hola equipo de Empleos Hoy, tengo una consulta o reporte.')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition"
          >
            <MessageCircle className="h-4 w-4" />
            Contactar Soporte WhatsApp
          </a>
        </div>
      </article>
    </main>
  );
}
