import { EducationItem, ExperienceItem } from '../types';

export interface PrintableCvData {
  full_name: string;
  email: string;
  phone?: string;
  headline?: string;
  summary?: string;
  zone?: string;
  address?: string;
  desired_salary?: number;
  salary_currency?: string;
  availability?: string;
  experience_years?: number;
  skills?: string[];
  experiences?: ExperienceItem[];
  education?: EducationItem[];
}

export async function generateCandidatePdf(data: PrintableCvData) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > 278) {
      doc.addPage();
      y = 18;
    }
  };

  // Top Header Band
  doc.setFillColor(13, 56, 120); // #0d3878
  doc.rect(0, 0, pageWidth, 42, 'F');

  doc.setFillColor(255, 90, 0); // #ff5a00 accent bar
  doc.rect(0, 42, pageWidth, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(data.full_name || 'Candidato', margin, 17);

  if (data.headline) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(219, 234, 254);
    const headlineLines = doc.splitTextToSize(data.headline, contentWidth);
    doc.text(headlineLines.slice(0, 2), margin, 24);
  }

  // Contact line inside header
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  const contactParts = [
    data.zone ? `Ubicación: ${data.zone}` : '',
    data.phone ? `Tel: ${data.phone}` : '',
    data.email ? `Email: ${data.email}` : '',
  ].filter(Boolean);
  doc.text(contactParts.join('   |   '), margin, 36);

  y = 54;

  // Quick Key Facts strip
  doc.setFillColor(244, 246, 249);
  doc.roundedRect(margin, y - 4, contentWidth, 12, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const facts = [
    `Experiencia: ${data.experience_years || 0} año(s)`,
    `Disponibilidad: ${data.availability || 'Inmediata'}`,
    data.desired_salary
      ? `Expectativa salarial: ${data.salary_currency === 'USD' ? '$' : 'Bs.'}${data.desired_salary} ${data.salary_currency || 'USD'}`
      : '',
  ].filter(Boolean);
  doc.text(facts.join('     •     '), margin + 4, y + 3.5);
  y += 16;

  const drawSectionTitle = (title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 56, 120);
    doc.text(title.toUpperCase(), margin, y);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y + 2, pageWidth - margin, y + 2);
    y += 8;
  };

  // Summary
  if (data.summary) {
    drawSectionTitle('Perfil Profesional');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(data.summary, contentWidth);
    ensureSpace(lines.length * 4.5 + 4);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 6;
  }

  // Skills
  if (data.skills && data.skills.length > 0) {
    drawSectionTitle('Habilidades y Competencias');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const skillText = data.skills.map((s) => `• ${s}`).join('     ');
    const lines = doc.splitTextToSize(skillText, contentWidth);
    ensureSpace(lines.length * 4.5 + 4);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 6;
  }

  // Experience
  if (data.experiences && data.experiences.length > 0) {
    drawSectionTitle('Experiencia Laboral');
    for (const exp of data.experiences) {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(`${exp.title || 'Cargo'} — ${exp.company || 'Empresa'}`, margin, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`${exp.start_date || ''} - ${exp.end_date || 'Actualidad'}`, margin, y + 4.5);
      y += 9;

      if (exp.description) {
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        const descLines = doc.splitTextToSize(exp.description, contentWidth);
        ensureSpace(descLines.length * 4.2 + 4);
        doc.text(descLines, margin, y);
        y += descLines.length * 4.2 + 4;
      }
      y += 2;
    }
  }

  // Education
  if (data.education && data.education.length > 0) {
    drawSectionTitle('Formación Académica');
    for (const edu of data.education) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(edu.degree || 'Título', margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `${edu.institution || ''}${edu.year ? ` (${edu.year})` : ''}`,
        margin,
        y + 4.5
      );
      y += 11;
    }
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Hoja de Vida profesional generada en Empleos Hoy — Guanare y Portuguesa',
    margin,
    288
  );

  const safeName = (data.full_name || 'CV').replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`CV_${safeName}_EmpleosHoy.pdf`);
}
