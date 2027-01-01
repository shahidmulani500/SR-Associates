import { jsPDF } from 'jspdf';
import { BUSINESS_CONFIG } from '../config/business';
import type { Project, ProjectUpdate, Quotation } from '../types/platform';

function addLetterhead(doc: jsPDF, docTitle: string, reference: string) {
  doc.setFillColor(11, 31, 58); // Navy
  doc.rect(0, 0, 210, 32, 'F');
  doc.setFillColor(232, 93, 4); // Survey Peg Orange
  doc.rect(0, 32, 210, 2.5, 'F');

  doc.setTextColor(247, 246, 241);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('S.R. ASSOCIATES', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Land Surveying · Total Station · GNSS/RTK · Auto Level', 14, 21);
  doc.text(`${BUSINESS_CONFIG.officeAddress} | ${BUSINESS_CONFIG.owner.phoneDisplay}`, 14, 27);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(docTitle, 196, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Ref: ${reference}`, 196, 22, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 196, 27, { align: 'right' });

  doc.setTextColor(17, 34, 54);
}

function addFooterDisclaimer(doc: jsPDF) {
  const y = 276;
  doc.setDrawColor(213, 222, 231);
  doc.line(14, y - 4, 196, y - 4);
  doc.setFontSize(7.5);
  doc.setTextColor(78, 98, 120);
  doc.text(
    'Statutory Notice: Private land surveys by S.R. Associates provide technical measurement, mapping, and layout support for planning and reference.',
    14,
    y
  );
  doc.text(
    'They do not replace official government land measurements (TILR / Bhumi Abhilekh / Revenue Department).',
    14,
    y + 4
  );
  doc.text(`${BUSINESS_CONFIG.businessEmail} | ${BUSINESS_CONFIG.owner.name}`, 14, y + 9);
}

export function exportQuotationPdf(quote: Quotation): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addLetterhead(doc, 'SURVEY QUOTATION', quote.quoteNumber);

  let y = 46;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    quote.humanVerified
      ? `Status: ${quote.status.toUpperCase()} — Human Verified${quote.verifiedBy ? ` by ${quote.verifiedBy}` : ''}`
      : `Status: ${quote.status.toUpperCase()} — Pending Authorized Human Verification`,
    14,
    y
  );
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const details = [
    ['Client Name', quote.clientName],
    ['Survey Type', quote.surveyType],
    ['Site Location', quote.location],
    ['Area', quote.areaText || 'To be confirmed on site'],
    ['AI-Assisted Draft', quote.aiAssisted ? 'Yes (requires verification)' : 'No'],
  ];
  for (const [k, v] of details) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${k}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 58, y);
    y += 7;
  }

  y += 6;
  doc.setFillColor(239, 237, 228);
  doc.rect(14, y - 5, 182, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.text('Scope & Line Items', 18, y + 1);
  y += 11;

  doc.setFont('helvetica', 'normal');
  const lines = doc.splitTextToSize(quote.lineItemsSummary || 'Survey services as requested.', 174);
  doc.text(lines, 18, y);
  y += lines.length * 6 + 8;

  doc.setDrawColor(213, 222, 231);
  doc.line(120, y, 196, y);
  y += 7;
  doc.text(`Subtotal:`, 120, y);
  doc.text(`${quote.currency} ${quote.subtotal.toLocaleString('en-IN')}`, 196, y, { align: 'right' });
  y += 7;
  doc.text(`Taxes / GST:`, 120, y);
  doc.text(`${quote.currency} ${quote.taxAmount.toLocaleString('en-IN')}`, 196, y, { align: 'right' });
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Total:`, 120, y);
  doc.text(`${quote.currency} ${quote.totalAmount.toLocaleString('en-IN')}`, 196, y, { align: 'right' });

  if (quote.notes) {
    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Notes / Conditions:', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    const noteLines = doc.splitTextToSize(quote.notes, 180);
    doc.text(noteLines, 14, y);
  }

  addFooterDisclaimer(doc);
  doc.save(`${quote.quoteNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function exportProjectReportPdf(project: Project, updates: ProjectUpdate[]): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addLetterhead(doc, 'PROJECT SUMMARY REPORT', project.code);

  let y = 46;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(project.title, 14, y);
  y += 9;

  doc.setFontSize(10);
  const meta = [
    ['Client', project.clientName],
    ['Survey Type', project.surveyType],
    ['Location', project.location],
    ['Coordinates', project.lat && project.lng ? `${project.lat}, ${project.lng}` : 'Pending field fix'],
    ['Area', project.areaText || 'Pending measurement verification'],
    ['Status', `${project.status.replace('_', ' ').toUpperCase()} (${project.progressPct}%)`],
    ['Assigned Surveyor', project.assignedSurveyorName || 'Unassigned'],
    ['Equipment', project.assignedEquipment || 'To be allocated'],
    ['Scheduled Date', project.scheduledDate || 'Not scheduled'],
  ];

  for (const [k, v] of meta) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${k}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 58, y);
    y += 6.5;
  }

  if (project.summary) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.text('Project Summary:', 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(project.summary, 182);
    doc.text(lines, 14, y);
    y += lines.length * 5.5 + 6;
  }

  if (updates.length > 0) {
    y += 4;
    doc.setFillColor(239, 237, 228);
    doc.rect(14, y - 5, 182, 8.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text('Verified Field & Milestone History', 18, y + 1);
    y += 10;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const u of updates.slice(0, 15)) {
      if (y > 256) break;
      doc.setFont('helvetica', 'bold');
      doc.text(`${u.stage} — ${u.authorName}`, 14, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      const wrapped = doc.splitTextToSize(
        u.note + (u.coordinatesNote ? ` [Coords: ${u.coordinatesNote}]` : ''),
        178
      );
      doc.text(wrapped, 18, y);
      y += wrapped.length * 4.8 + 4;
    }
  }

  addFooterDisclaimer(doc);
  doc.save(`SR_Report_${project.code.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

function downloadCanvasAsJpg(canvas: HTMLCanvasElement, fileName: string): void {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  a.click();
}

export function exportQuotationJpg(quote: Quotation): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F7F6F1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header band
  ctx.fillStyle = '#0B1F3A';
  ctx.fillRect(0, 0, canvas.width, 190);
  ctx.fillStyle = '#E85D04';
  ctx.fillRect(0, 190, canvas.width, 14);

  ctx.fillStyle = '#F7F6F1';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('S.R. ASSOCIATES', 60, 82);
  ctx.font = '24px sans-serif';
  ctx.fillText('Land Surveying · Total Station · GNSS/RTK · Auto Level', 60, 122);
  ctx.fillText(`${BUSINESS_CONFIG.officeAddress} | ${BUSINESS_CONFIG.owner.phoneDisplay}`, 60, 158);

  ctx.textAlign = 'right';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('SURVEY QUOTATION', 1180, 82);
  ctx.font = '24px sans-serif';
  ctx.fillText(`Ref: ${quote.quoteNumber}`, 1180, 125);
  ctx.fillText(`Date: ${new Date().toLocaleDateString('en-IN')}`, 1180, 160);
  ctx.textAlign = 'left';

  let y = 270;
  ctx.fillStyle = quote.humanVerified ? '#2E6F4E' : '#E85D04';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(
    quote.humanVerified
      ? `Status: ${quote.status.toUpperCase()} — Human Verified${quote.verifiedBy ? ` by ${quote.verifiedBy}` : ''}`
      : `Status: ${quote.status.toUpperCase()} — Pending Authorized Human Verification`,
    60,
    y
  );
  y += 70;

  const rows: Array<[string, string]> = [
    ['Client Name', quote.clientName],
    ['Survey Type', quote.surveyType],
    ['Site Location', quote.location],
    ['Plot Area', quote.areaText || 'To be confirmed on site'],
    ['Subtotal', `${quote.currency} ${quote.subtotal.toLocaleString('en-IN')}`],
    ['Taxes / GST', `${quote.currency} ${quote.taxAmount.toLocaleString('en-IN')}`],
    ['Total Estimate', `${quote.currency} ${quote.totalAmount.toLocaleString('en-IN')}`],
  ];

  rows.forEach(([k, v], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#EFEDE4';
    ctx.fillRect(60, y - 34, 1120, 54);
    ctx.fillStyle = '#0B1F3A';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(k, 80, y);
    ctx.font = idx === rows.length - 1 ? 'bold 30px sans-serif' : '26px sans-serif';
    ctx.fillText(v, 420, y);
    y += 62;
  });

  y += 40;
  ctx.fillStyle = '#0B1F3A';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Scope & Conditions:', 60, y);
  y += 42;
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#4E6278';
  const summary = quote.lineItemsSummary || quote.notes || 'Standard Total Station / GNSS-RTK surveying & CAD delivery.';
  summary.match(/.{1,78}(\s|$)/g)?.slice(0, 12).forEach((line) => {
    ctx.fillText(line.trim(), 60, y);
    y += 38;
  });

  ctx.fillStyle = '#4E6278';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    'Statutory Notice: Private land surveys provide technical measurements & mapping and do not replace TILR government surveys.',
    60,
    1670
  );
  downloadCanvasAsJpg(canvas, `${quote.quoteNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`);
}

export function exportProjectReportJpg(project: Project, updates: ProjectUpdate[]): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F7F6F1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0B1F3A';
  ctx.fillRect(0, 0, canvas.width, 190);
  ctx.fillStyle = '#2E6F4E';
  ctx.fillRect(0, 190, canvas.width, 14);

  ctx.fillStyle = '#F7F6F1';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('S.R. ASSOCIATES', 60, 82);
  ctx.font = '24px sans-serif';
  ctx.fillText(`Project Summary Report · ${project.code}`, 60, 126);
  ctx.fillText(`${BUSINESS_CONFIG.officeAddress} | ${BUSINESS_CONFIG.owner.phoneDisplay}`, 60, 162);

  let y = 265;
  ctx.fillStyle = '#0B1F3A';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText(project.title.slice(0, 56), 60, y);
  y += 65;

  const meta: Array<[string, string]> = [
    ['Client', project.clientName],
    ['Survey Type', project.surveyType],
    ['Location', project.location],
    ['Progress', `${project.status.replace('_', ' ').toUpperCase()} (${project.progressPct}%)`],
    ['Surveyor', project.assignedSurveyorName || 'Assigned team'],
    ['Equipment', project.assignedEquipment || 'Trimble GPS R12i / Leica TS10'],
    ['Scheduled Date', project.scheduledDate || 'Confirmed via office'],
  ];

  meta.forEach(([k, v], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#EFEDE4';
    ctx.fillRect(60, y - 34, 1120, 54);
    ctx.fillStyle = '#0B1F3A';
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText(k, 80, y);
    ctx.font = '25px sans-serif';
    ctx.fillText(v.slice(0, 52), 380, y);
    y += 60;
  });

  if (updates.length > 0) {
    y += 45;
    ctx.fillStyle = '#0B1F3A';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Recent Field Updates:', 60, y);
    y += 44;
    ctx.font = '22px sans-serif';
    updates.slice(0, 8).forEach((u) => {
      ctx.fillStyle = '#E85D04';
      ctx.fillText(`[${u.stage}] ${u.authorName}:`, 60, y);
      y += 32;
      ctx.fillStyle = '#112236';
      ctx.fillText(u.note.slice(0, 88), 80, y);
      y += 44;
    });
  }

  ctx.fillStyle = '#4E6278';
  ctx.font = '20px sans-serif';
  ctx.fillText(`${BUSINESS_CONFIG.businessEmail} | ${BUSINESS_CONFIG.owner.name}`, 60, 1680);
  downloadCanvasAsJpg(canvas, `SR_Report_${project.code.replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`);
}
