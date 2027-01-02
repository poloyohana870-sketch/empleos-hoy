import { EducationItem, ExperienceItem } from '../types';

export interface ShortlistCandidate {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  headline: string;
  summary: string;
  zone: string;
  desired_salary: number;
  salary_currency: string;
  availability: string;
  experience_years: number;
  skills: string[];
  experiences?: ExperienceItem[];
  education?: EducationItem[];
  cv_filename?: string;
  match?: {
    score: number;
    matched_skills: string[];
    highlights: string[];
  } | null;
}

export interface ShortlistOptions {
  targetRole: string;
  companyName?: string;
  notes?: string;
  includeContact: boolean;
  candidates: ShortlistCandidate[];
}

export async function generateShortlistPdf(options: ShortlistOptions) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const drawFooter = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Empleos Hoy — Terna de preselección con perfiles públicos autorizados • Confidencial para uso de reclutamiento',
      margin,
      pageHeight - 8
    );
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      drawFooter();
      doc.addPage();
      y = 16;
    }
  };

  // Header band
  doc.setFillColor(13, 56, 120); // #0d3878
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setFillColor(255, 90, 0); // #ff5a00
  doc.rect(0, 38, pageWidth, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('EMPLEOS HOY  •  PRESELECCIÓN DE TALENTO', margin, 12);

  doc.setFontSize(17);
  const titleText = options.targetRole || 'Terna de Candidatos Preseleccionados';
  const titleLines = doc.splitTextToSize(titleText, contentWidth);
  doc.text(titleLines.slice(0, 2), margin, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(219, 234, 254);
  const dateStr = new Date().toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const subParts = [
    options.companyName ? `Preparado para: ${options.companyName}` : '',
    `Fecha: ${dateStr}`,
    `${options.candidates.length} candidato(s)`,
    options.includeContact ? 'Con datos de contacto' : 'Perfil ciego (sin contacto)',
  ].filter(Boolean);
  doc.text(subParts.join('   •   '), margin, 32.5);

  y = 48;

  if (options.notes && options.notes.trim()) {
    doc.setFillColor(255, 247, 237);
    doc.setDrawColor(253, 186, 116);
    const noteLines = doc.splitTextToSize(`Nota del equipo: ${options.notes.trim()}`, contentWidth - 8);
    const boxH = Math.max(10, noteLines.length * 4.5 + 5);
    doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(124, 45, 18);
    doc.text(noteLines, margin + 4, y + 5.5);
    y += boxH + 6;
  }

  options.candidates.forEach((cand, idx) => {
    const rank = idx + 1;
    const summaryText = (cand.summary || '').trim();
    const summaryLines = summaryText ? doc.splitTextToSize(summaryText, contentWidth - 10).slice(0, 3) : [];
    const skillsLine = (cand.skills || []).slice(0, 8).join('  •  ');
    const skillLines = skillsLine ? doc.splitTextToSize(`Habilidades: ${skillsLine}`, contentWidth - 10).slice(0, 2) : [];

    const lastExp = Array.isArray(cand.experiences) && cand.experiences.length > 0 ? cand.experiences[0] : null;
    const lastEdu = Array.isArray(cand.education) && cand.education.length > 0 ? cand.education[0] : null;

    let cardH = 30 + summaryLines.length * 4.2 + skillLines.length * 4;
    if (lastExp) cardH += 5;
    if (lastEdu) cardH += 5;
    if (options.includeContact) cardH += 6;
    if (cand.match?.highlights?.length) cardH += 5;

    ensureSpace(cardH + 5);

    // Card frame
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, cardH, 2.5, 2.5, 'FD');

    // Rank accent stripe
    doc.setFillColor(13, 56, 120);
    doc.roundedRect(margin, y, 2.5, cardH, 1, 1, 'F');

    const innerX = margin + 6;
    const innerW = contentWidth - 10;
    let cy = y + 7;

    // Name + Score badge
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    const displayName = options.includeContact
      ? `#${rank}  ${cand.full_name}`
      : `#${rank}  Candidato #${cand.id} (${cand.headline || 'Perfil compatible'})`;
    const nameLines = doc.splitTextToSize(displayName, innerW - 28);
    doc.text(nameLines[0], innerX, cy);

    if (cand.match) {
      const score = cand.match.score;
      if (score >= 80) doc.setFillColor(5, 150, 105);
      else if (score >= 60) doc.setFillColor(0, 82, 204);
      else doc.setFillColor(100, 116, 139);
      doc.roundedRect(pageWidth - margin - 26, y + 3, 22, 7.5, 2, 2, 'F');
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text(`${score}% afin.`, pageWidth - margin - 15, y + 8, { align: 'center' });
    }

    cy += 5.5;
    if (options.includeContact && cand.headline) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(0, 82, 204);
      doc.text(doc.splitTextToSize(cand.headline, innerW)[0], innerX, cy);
      cy += 5;
    }

    // Key facts row
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(71, 85, 105);
    const facts = [
      cand.zone ? `Zona: ${cand.zone}` : '',
      `Exp.: ${cand.experience_years || 0} año(s)`,
      `Disp.: ${cand.availability || 'Inmediata'}`,
      cand.desired_salary > 0
        ? `Aspiración: ${cand.salary_currency === 'USD' ? '$' : 'Bs.'}${cand.desired_salary} ${cand.salary_currency}`
        : 'Aspiración: A convenir',
      cand.cv_filename ? 'CV PDF adjunto' : '',
    ].filter(Boolean);
    doc.text(facts.join('   •   '), innerX, cy);
    cy += 5.2;

    if (options.includeContact) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      doc.setTextColor(13, 56, 120);
      const contactLine = [
        cand.phone ? `Tel/WhatsApp: ${cand.phone}` : 'Tel: No registrado',
        cand.email ? `Correo: ${cand.email}` : '',
      ]
        .filter(Boolean)
        .join('    |    ');
      doc.text(contactLine, innerX, cy);
      cy += 5.5;
    }

    if (cand.match?.highlights?.length) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(5, 150, 105);
      doc.text(`Puntos clave: ${cand.match.highlights.join('  •  ')}`, innerX, cy);
      cy += 5;
    }

    if (summaryLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(51, 65, 85);
      doc.text(summaryLines, innerX, cy);
      cy += summaryLines.length * 4.2 + 1;
    }

    if (skillLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(skillLines, innerX, cy);
      cy += skillLines.length * 4 + 0.8;
    }

    if (lastExp) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const period = [lastExp.start_date, lastExp.current ? 'Actual' : lastExp.end_date]
        .filter(Boolean)
        .join(' - ');
      const expText = `Última exp.: ${lastExp.title || ''} ${lastExp.company ? `en ${lastExp.company}` : ''} ${period ? `(${period})` : ''}`.trim();
      doc.text(doc.splitTextToSize(expText, innerW)[0], innerX, cy);
      cy += 4.8;
    }

    if (lastEdu) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const eduText = `Formación: ${lastEdu.degree || ''}${lastEdu.field ? ` (${lastEdu.field})` : ''} ${lastEdu.institution ? `— ${lastEdu.institution}` : ''}${lastEdu.year ? ` • ${lastEdu.year}` : ''}`.trim();
      doc.text(doc.splitTextToSize(eduText, innerW)[0], innerX, cy);
    }

    y += cardH + 5;
  });

  drawFooter();

  const slug = (options.targetRole || 'terna')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36);
  doc.save(`terna-empleos-hoy-${slug || 'candidatos'}.pdf`);
}
