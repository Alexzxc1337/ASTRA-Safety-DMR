import { jsPDF } from 'jspdf';
import {
  DoleIncidentReport,
  DOLE_CLASSIFICATION_LABELS,
  DOLE_STATUS_LABELS,
  ASTRA_IR_TYPE_OPTIONS,
  ASTRA_CONTRIBUTING_FACTORS_LEFT,
  ASTRA_PREVENT_RECURRENCE_PAGE1,
  ASTRA_PREVENT_RECURRENCE_PAGE2,
  normalizeIncidentToAstraTemplate,
} from './doleIncidentLogic';
import { formatManilaDateTime } from './dmrLogic';
import { ASTRA_LOGO_DATA_URI } from './astraLogoDataUri';

/**
 * Helper to draw a square checkbox with an optional bold checkmark inside.
 */
function drawCheckbox(
  doc: jsPDF,
  x: number,
  yBottom: number,
  sizeMm: number,
  checked: boolean,
  lineWidthMm = 0.32
) {
  const yTop = yBottom - sizeMm + 0.35;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(lineWidthMm);
  doc.rect(x, yTop, sizeMm, sizeMm);

  if (checked) {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(Math.max(0.45, lineWidthMm * 1.45));
    // Draw a crisp two-segment checkmark inside the box
    const x1 = x + sizeMm * 0.18;
    const y1 = yTop + sizeMm * 0.55;
    const x2 = x + sizeMm * 0.42;
    const y2 = yTop + sizeMm * 0.82;
    const x3 = x + sizeMm * 0.86;
    const y3 = yTop + sizeMm * 0.18;
    doc.line(x1, y1, x2, y2);
    doc.line(x2, y2, x3, y3);
  }
}

/**
 * Draws the outer page border matching the ASTRA Incident Report Form template
 * (24.7pt to 570.6pt horizontally, 24.72pt to 817.22pt vertically).
 */
function drawAstraOuterPageBorder(doc: jsPDF) {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.rect(8.71, 8.72, 192.58, 279.57);
}

/**
 * Builds the 2-page ASTRA Construction and Development Corp. Incident Report Form jsPDF document
 * matching the exact layout of Incident_Report_Carlo_Bacalso_Aug_4_2026.pdf.
 */
export function buildAstraIncidentReportPdfDoc(report: DoleIncidentReport): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const t = normalizeIncidentToAstraTemplate(report);

  // =========================================================================
  // PAGE 1
  // =========================================================================
  drawAstraOuterPageBorder(doc);

  // Top-left ASTRA Construction and Development Corp. circular logo
  try {
    doc.addImage(ASTRA_LOGO_DATA_URI, 'PNG', 12.45, 9.74, 32.6, 30.01);
  } catch {
    // Fallback if running in an environment without PNG decoding
  }

  // Main Title & Subtitles
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Incident Report Form', 105, 33.0, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'Use this form to report any workplace accident, injury, incident, close call or illness.',
    105,
    37.14,
    { align: 'center' }
  );
  doc.text(
    'Return completed form to the Project Manager, or Human Resources',
    105,
    40.83,
    { align: 'center' }
  );

  // "Type:" Label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Type:', 12.7, 49.6);

  // 7 Type Checkboxes Row (y = 60.2mm)
  const typePositions: Array<{ label: (typeof ASTRA_IR_TYPE_OPTIONS)[number]; boxX: number; textX: number }> = [
    { label: 'Report Only', boxX: 12.7, textX: 20.1 },
    { label: 'Accident', boxX: 42.2, textX: 49.7 },
    { label: 'Incident', boxX: 66.6, textX: 73.4 },
    { label: 'Hazard', boxX: 88.9, textX: 96.4 },
    { label: 'First Aid', boxX: 110.1, textX: 116.8 },
    { label: 'Lost Time', boxX: 133.1, textX: 139.8 },
    { label: 'Non-Lost Time', boxX: 158.4, textX: 165.1 },
  ];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  for (const item of typePositions) {
    const isChecked = t.irTypes.some(
      (selected) => selected.toLowerCase() === item.label.toLowerCase()
    );
    drawCheckbox(doc, item.boxX, 60.2, 4.6, isChecked, 0.42);
    doc.text(item.label, item.textX, 60.2);
  }

  // Details of person injured or involved
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Details of person injured or involved:', 12.7, 68.9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('(to be filled in by person injured / involved if possible)', 76.0, 68.9);

  // Person Completing Report & Date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Person Completing Report: ${t.personCompletingReport}`, 12.7, 79.1);
  doc.text(`Date: ${t.reportDate}`, 114.3, 79.1);

  // Person(s) Involved (Label in black, Name in crimson rgb(192, 0, 0) matching template)
  const involvedPrefix = 'Person(s) Involved: ';
  doc.setTextColor(0, 0, 0);
  doc.text(involvedPrefix, 12.7, 85.2);
  const prefixWidth = doc.getTextWidth(involvedPrefix);
  doc.setTextColor(192, 0, 0);
  doc.text(t.personsInvolved || 'N/A', 12.7 + prefixWidth, 85.2);

  // Equipment(s)
  doc.setTextColor(0, 0, 0);
  doc.text(`Equipment(s): ${t.equipments || 'N/A'}`, 12.7, 91.2);

  // Event Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Event Details:${t.eventTitle}`, 12.7, 101.4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Date of Event: ${t.dateOfEvent}`, 12.7, 105.5);
  doc.text(`Location of Event: ${t.locationOfEvent}`, 135.8, 105.5);

  doc.text(`Time of Event:${t.timeOfEvent}`, 12.7, 109.5);
  const firstWitness = t.witnesses[0] || '';
  doc.text(`Witnesses: ${firstWitness}`, 136.5, 109.5);

  // Additional witnesses stacked underneath first witness name
  for (let i = 1; i < t.witnesses.length; i++) {
    doc.text(t.witnesses[i], 153.8, 109.5 + i * 4.1);
  }

  // Description of Accident/Incident
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Description of Accident/Incident:', 12.7, 121.7);

  // Narrative paragraph in Times New Roman 10pt
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  const narrativeLines = doc.splitTextToSize(
    t.descriptionNarrative || 'No description provided.',
    182
  );
  let narrativeY = 131.8;
  for (const line of narrativeLines.slice(0, 7)) {
    doc.text(line, 12.7, narrativeY);
    narrativeY += 4.05;
  }

  // Contributing Factors (Check all that apply):
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Contributing Factors', 12.7, 166.9);
  const cfWidth = doc.getTextWidth('Contributing Factors ');
  doc.setFont('helvetica', 'normal');
  doc.text('(Check all that apply):', 12.7 + cfWidth, 166.9);

  // Left Column of Contributing Factors (10 items)
  const cfStartY = 181.2;
  const cfRowStep = 6.17;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  ASTRA_CONTRIBUTING_FACTORS_LEFT.forEach((factor, idx) => {
    const rowY = cfStartY + idx * cfRowStep;
    const isChecked = t.contributingFactorsChecked.some(
      (c) => c.toLowerCase() === factor.toLowerCase()
    );
    drawCheckbox(doc, 12.7, rowY, 2.85, isChecked, 0.28);
    doc.text(factor, 16.8, rowY);
  });

  // Right Column of Contributing Factors
  const rightFactor1 = 'Inadequate guarding of material & equipment';
  drawCheckbox(
    doc,
    99.6,
    cfStartY,
    2.85,
    t.contributingFactorsChecked.some(
      (c) => c.toLowerCase() === rightFactor1.toLowerCase()
    ),
    0.28
  );
  doc.text(rightFactor1, 103.7, cfStartY);

  const rightFactor2 = 'Inadequate lighting/ventilation';
  const row2Y = cfStartY + cfRowStep;
  drawCheckbox(
    doc,
    99.9,
    row2Y,
    2.85,
    t.contributingFactorsChecked.some(
      (c) => c.toLowerCase() === rightFactor2.toLowerCase()
    ),
    0.28
  );
  doc.text(rightFactor2, 104.1, row2Y);

  // Other: ___________
  const row3Y = cfStartY + cfRowStep * 2;
  const isOtherChecked = t.contributingFactorsChecked.some(
    (c) => c.toLowerCase() === 'other' || c.toLowerCase().startsWith('other')
  );
  drawCheckbox(doc, 99.4, row3Y, 2.85, isOtherChecked, 0.28);
  doc.text('Other:', 103.5, row3Y);
  doc.setLineWidth(0.25);
  doc.line(114.3, row3Y + 0.5, 135.8, row3Y + 0.5);
  if (t.contributingFactorOther) {
    doc.text(t.contributingFactorOther.slice(0, 38), 114.8, row3Y - 0.2);
  }

  // Second underline under Other (y = 205.9mm)
  const row5Y = cfStartY + cfRowStep * 4;
  doc.line(114.4, row5Y + 0.5, 179.0, row5Y + 0.5);

  // Detail Factors: ________________ (y = 218.2mm)
  const row7Y = cfStartY + cfRowStep * 6;
  doc.text('Detail Factors:', 99.6, row7Y);
  doc.line(123.3, row7Y + 0.5, 155.0, row7Y + 0.5);
  if (t.detailFactors) {
    doc.text(t.detailFactors.slice(0, 30), 123.8, row7Y - 0.2);
  }

  // Actions and Follow up to prevent Recurrence (Check all that apply):
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Actions and Follow up to prevent Recurrence', 12.7, 242.9);
  doc.setFont('helvetica', 'normal');
  doc.text('(Check all that apply):', 89.7, 242.9);

  // First 4 checkboxes on Page 1
  const p1ActionsStartY = 255.3;
  ASTRA_PREVENT_RECURRENCE_PAGE1.forEach((actionLabel, idx) => {
    const rowY = p1ActionsStartY + idx * cfRowStep;
    const isChecked = t.preventRecurrenceChecked.some(
      (c) => c.toLowerCase() === actionLabel.toLowerCase()
    );
    drawCheckbox(doc, 12.7, rowY, 2.85, isChecked, 0.28);
    doc.text(actionLabel, 16.8, rowY);
  });

  // =========================================================================
  // PAGE 2
  // =========================================================================
  doc.addPage();
  drawAstraOuterPageBorder(doc);

  // Remaining 4 Actions and Follow up checkboxes at top of Page 2
  const p2ActionsStartY = 16.0;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  ASTRA_PREVENT_RECURRENCE_PAGE2.forEach((actionLabel, idx) => {
    const rowY = p2ActionsStartY + idx * cfRowStep;
    const isChecked = t.preventRecurrenceChecked.some(
      (c) => c.toLowerCase() === actionLabel.toLowerCase()
    );
    drawCheckbox(doc, 12.7, rowY, 2.85, isChecked, 0.28);
    doc.text(actionLabel, 16.8, rowY);
  });

  // Action Taken:
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Action Taken:', 12.7, 50.9);

  // 3-Column Table: ACTION | RESPONSIBILITY | COMPLETION DATE
  const tableLeft = 10.8;
  const col1Right = 73.8;
  const col2Right = 137.0;
  const tableRight = 199.2;
  const tableTop = 55.8;
  const headerBottom = 62.1;
  const tableBottom = 74.4;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.28);
  // Horizontal lines
  doc.line(tableLeft, tableTop, tableRight, tableTop);
  doc.line(tableLeft, headerBottom, tableRight, headerBottom);
  doc.line(tableLeft, tableBottom, tableRight, tableBottom);
  // Vertical lines
  doc.line(tableLeft, tableTop, tableLeft, tableBottom);
  doc.line(col1Right, tableTop, col1Right, tableBottom);
  doc.line(col2Right, tableTop, col2Right, tableBottom);
  doc.line(tableRight, tableTop, tableRight, tableBottom);

  // Table Headers
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('ACTION', (tableLeft + col1Right) / 2, 59.6, { align: 'center' });
  doc.text('RESPONSIBILITY', (col1Right + col2Right) / 2, 59.6, { align: 'center' });
  doc.text('COMPLETION DATE', (col2Right + tableRight) / 2, 59.6, { align: 'center' });

  // Table Data Row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const actionLines = doc.splitTextToSize(t.actionTakenText || '', 42);
  if (actionLines.length === 1) {
    doc.text(actionLines[0], 25.4, 68.5);
  } else if (actionLines.length >= 2) {
    doc.text(actionLines[0], 25.4, 65.5);
    doc.text(actionLines[1], 25.4, 71.6);
  }

  if (t.actionTakenResponsibility) {
    const respLines = doc.splitTextToSize(
      t.actionTakenResponsibility,
      col2Right - col1Right - 6
    );
    doc.text(respLines.slice(0, 2), (col1Right + col2Right) / 2, 68.5, {
      align: 'center',
    });
  }

  if (t.actionTakenCompletionDate) {
    doc.text(t.actionTakenCompletionDate, (col2Right + tableRight) / 2, 68.5, {
      align: 'center',
    });
  }

  // Signatories Section on Page 2
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  doc.text('Submitted by:', 12.7, 96.1);
  doc.text(t.submittedBy || '', 12.7, 102.2);

  doc.text('Project in Charge', 12.7, 114.3);
  doc.text(t.projectInCharge || '', 12.7, 120.4);

  doc.text('Acknowledged by:', 12.7, 132.6);
  doc.text(t.acknowledgedBy || '', 12.7, 138.7);

  doc.text('Human Resources', 12.7, 150.9);
  if (t.humanResources) {
    doc.text(t.humanResources, 12.7, 157.0);
  }

  return doc;
}

/**
 * Generates an Incident Report (IR) PDF using the exact ASTRA Incident Report Form template
 * and triggers browser download.
 */
export function exportDoleIncidentReportPdf(report: DoleIncidentReport): string {
  const doc = buildAstraIncidentReportPdfDoc(report);
  const t = normalizeIncidentToAstraTemplate(report);
  const cleanPerson = (t.personsInvolved || report.controlNumber || 'Report')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const cleanDate = (t.dateOfEvent || report.dateOfIncident || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const safeFilename = cleanDate
    ? `Incident_Report_${cleanPerson}_${cleanDate}.pdf`
    : `Incident_Report_${cleanPerson}.pdf`;

  doc.save(safeFilename);
  return safeFilename;
}

/**
 * Exports a consolidated Incident & Accident Register Summary PDF.
 */
export function exportDoleIncidentRegisterPdf(
  reports: DoleIncidentReport[],
  projectName: string
): string {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const margin = 12;
  let y = 14;

  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, 273, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `WORK ACCIDENT & INCIDENT REGISTER — ${projectName}`,
    margin + 4,
    y + 8
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Generated: ${formatManilaDateTime()} (Asia/Manila)  |  Total Logged Incidents: ${reports.length}`,
    margin + 4,
    y + 14
  );

  y += 23;

  // Table Headers
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, y, 273, 8, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('IR CONTROL NO.', margin + 2, y + 5.5);
  doc.text('DATE & TIME', margin + 38, y + 5.5);
  doc.text('TYPE', margin + 78, y + 5.5);
  doc.text('PERSON(S) INVOLVED', margin + 128, y + 5.5);
  doc.text('EVENT DETAILS & LOCATION', margin + 172, y + 5.5);
  doc.text('STATUS', margin + 240, y + 5.5);

  y += 8;

  for (const r of reports) {
    if (y > 185) {
      doc.addPage();
      y = 16;
    }
    const t = normalizeIncidentToAstraTemplate(r);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, 273, 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(r.controlNumber, margin + 2, y + 5);

    doc.setFont('helvetica', 'normal');
    doc.text(`${t.dateOfEvent} (${t.timeOfEvent})`, margin + 38, y + 5);
    doc.text(
      (t.irTypes.join(', ') || DOLE_CLASSIFICATION_LABELS[r.classification]).slice(0, 28),
      margin + 78,
      y + 5
    );
    doc.text(`${t.personsInvolved}`, margin + 128, y + 5);

    const locLine = `${t.locationOfEvent} — ${t.eventTitle}`.slice(0, 44);
    doc.text(locLine, margin + 172, y + 5);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(DOLE_STATUS_LABELS[r.status], margin + 240, y + 5);
    y += 12;
  }

  const filename = 'Incident_Report_Register.pdf';
  doc.save(filename);
  return filename;
}
