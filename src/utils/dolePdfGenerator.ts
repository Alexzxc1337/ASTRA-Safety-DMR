import { jsPDF } from 'jspdf';
import {
  DoleIncidentReport,
  DOLE_CLASSIFICATION_LABELS,
  DOLE_STATUS_LABELS,
} from './doleIncidentLogic';
import { formatManilaDateTime } from './dmrLogic';

/**
 * Generates an Incident Investigation Report (IR) PDF
 * and triggers browser download.
 */
export function exportDoleIncidentReportPdf(report: DoleIncidentReport): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let y = 12;

  // Outer frame border
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.5);
  doc.rect(margin, y, contentWidth, 273);

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, contentWidth, 22, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    'SITE SAFETY & HEALTH MANAGEMENT  |  INCIDENT REPORT (IR)',
    pageWidth / 2,
    y + 5.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    'WORK ACCIDENT / ILLNESS & INCIDENT INVESTIGATION REPORT',
    pageWidth / 2,
    y + 11.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    'Incident Report & Investigation Record',
    pageWidth / 2,
    y + 16.5,
    { align: 'center' }
  );

  // Control No & Status Strip
  y += 22;
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y + 9, margin + contentWidth, y + 9);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`IR CONTROL NO: ${report.controlNumber}`, margin + 3, y + 6);

  doc.text(
    `STATUS: ${DOLE_STATUS_LABELS[report.status].toUpperCase()}`,
    margin + contentWidth - 3,
    y + 6,
    { align: 'right' }
  );

  y += 9;

  // Helper to render section title bar
  const drawSectionHeader = (title: string) => {
    doc.setFillColor(30, 41, 59);
    doc.rect(margin, y, contentWidth, 6.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(title, margin + 3, y + 4.5);
    y += 6.5;
  };

  // Helper to render two-column key-value row
  const drawTwoColRow = (
    label1: string,
    val1: string,
    label2: string,
    val2: string,
    rowHeight = 10
  ) => {
    const halfWidth = contentWidth / 2;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.rect(margin, y, halfWidth, rowHeight);
    doc.rect(margin + halfWidth, y, halfWidth, rowHeight);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(label1.toUpperCase(), margin + 2.5, y + 3.5);
    doc.text(label2.toUpperCase(), margin + halfWidth + 2.5, y + 3.5);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const v1Lines = doc.splitTextToSize(String(val1 || 'N/A'), halfWidth - 5);
    const v2Lines = doc.splitTextToSize(String(val2 || 'N/A'), halfWidth - 5);
    doc.text(v1Lines[0] || 'N/A', margin + 2.5, y + 8);
    doc.text(v2Lines[0] || 'N/A', margin + halfWidth + 2.5, y + 8);

    y += rowHeight;
  };

  // Helper to render full-width text block
  const drawFullWidthBlock = (label: string, textValue: string, minHeight = 14) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const wrapped = doc.splitTextToSize(String(textValue || 'N/A'), contentWidth - 6);
    const lineCount = Math.max(1, Math.min(wrapped.length, 4));
    const blockHeight = Math.max(minHeight, 6 + lineCount * 4);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.rect(margin, y, contentWidth, blockHeight);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(label.toUpperCase(), margin + 2.5, y + 3.5);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(wrapped.slice(0, 4), margin + 2.5, y + 8);

    y += blockHeight;
  };

  // SECTION I: ESTABLISHMENT & PROJECT DETAILS
  drawSectionHeader('SECTION I. ESTABLISHMENT & PROJECT SITE DETAILS');
  drawTwoColRow(
    '1. Name of Establishment / Employer',
    report.establishmentName,
    '2. Project / Workplace Name',
    report.projectName,
    10
  );
  drawTwoColRow(
    '3. Nature of Business / Trade',
    report.natureOfBusiness,
    '4. Exact Location / Elevation of Incident',
    report.exactLocation,
    10
  );

  // SECTION II: INCIDENT DATE, SHIFT & CLASSIFICATION
  drawSectionHeader('SECTION II. DATE, TIME, SHIFT, WEATHER & INCIDENT CLASSIFICATION');
  drawTwoColRow(
    '5. Date & Time of Occurrence',
    `${report.dateOfIncident} at ${report.timeOfIncident}`,
    '6. Work Shift & Site Weather',
    `${report.shift}  |  Weather: ${report.weatherCondition}`,
    10
  );
  drawTwoColRow(
    '7. Accident / Incident Classification',
    DOLE_CLASSIFICATION_LABELS[report.classification],
    '8. Work Days Lost / Est. Property Damage',
    `${report.workDaysLost} Day(s) Lost  |  PHP ${Number(
      report.propertyDamageCostPhp || 0
    ).toLocaleString()}`,
    10
  );

  // SECTION III: INJURED / INVOLVED PERSONNEL INFORMATION
  drawSectionHeader('SECTION III. INJURED OR INVOLVED WORKER PARTICULARS');
  drawTwoColRow(
    '9. Full Name of Worker & Trade Position',
    `${report.involvedWorkerName} (${report.involvedWorkerPosition})`,
    '10. Age / Sex / Civil Status / Experience',
    `${report.workerAge} yrs  |  ${report.workerSex}  |  ${report.workerCivilStatus}  |  ${report.timeInServiceMonths} mos in service`,
    10
  );
  drawTwoColRow(
    '11. Part of Body Affected',
    report.bodyPartAffected,
    '12. Nature of Injury / Illness',
    report.natureOfInjury,
    10
  );

  // SECTION IV: CAUSATION & ROOT CAUSE ANALYSIS
  drawSectionHeader('SECTION IV. CAUSATION & ROOT CAUSE INVESTIGATION');
  drawTwoColRow(
    '13. Agency of Accident (Equipment / Tool / Material)',
    report.agencyInvolved,
    '14. Contributing Factor',
    report.contributingFactor,
    11
  );
  drawTwoColRow(
    '15. Unsafe Act Identified',
    report.unsafeAct,
    '16. Unsafe Mechanical / Physical Condition',
    report.unsafeMechanicalPhysicalCondition,
    12
  );
  drawFullWidthBlock(
    '17. Detailed Narrative of Incident / Accident (How did the incident happen?)',
    report.accidentNarrative,
    20
  );
  drawFullWidthBlock(
    '18. Personal Protective Equipment (PPE) Worn at Time of Incident',
    report.ppeWornAtIncident,
    12
  );

  // SECTION V: MEDICAL RESPONSE & CORRECTIVE / PREVENTIVE ACTIONS
  drawSectionHeader('SECTION V. FIRST AID RESPONSE & CORRECTIVE / PREVENTIVE MEASURES');
  drawTwoColRow(
    '19. Immediate First Aid / Medical Treatment Given',
    report.immediateFirstAidAction,
    '20. First Aider / Medical Responder / Clinic',
    report.medicalFacilityOrResponder,
    12
  );
  drawFullWidthBlock(
    '21. Immediate Corrective Action Taken (Engineering / Administrative Controls)',
    report.correctiveActionTaken,
    14
  );
  drawFullWidthBlock(
    '22. Long-Term Preventive Measure to Prevent Recurrence',
    report.preventiveMeasure,
    14
  );

  // SECTION VI: OFFICIAL SIGNATORIES
  drawSectionHeader('SECTION VI. CERTIFICATION & SIGNATORIES');

  const sigColWidth = contentWidth / 3;
  const sigBoxHeight = 25;
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, sigColWidth, sigBoxHeight);
  doc.rect(margin + sigColWidth, y, sigColWidth, sigBoxHeight);
  doc.rect(margin + sigColWidth * 2, y, sigColWidth, sigBoxHeight);

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('INVESTIGATED BY (SAFETY OFFICER):', margin + 2.5, y + 4);
  doc.text('REVIEWED BY (SITE SUPERVISOR):', margin + sigColWidth + 2.5, y + 4);
  doc.text('NOTED & APPROVED BY (PIC):', margin + sigColWidth * 2 + 2.5, y + 4);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(report.investigatedBySafetyOfficer, margin + 2.5, y + 15);
  doc.text(report.reviewedBySupervisor, margin + sigColWidth + 2.5, y + 15);
  doc.text(report.notedByProjectInCharge, margin + sigColWidth * 2 + 2.5, y + 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Safety Officer II', margin + 2.5, y + 20);
  doc.text('ACDC Field Operations Supervisor', margin + sigColWidth + 2.5, y + 20);
  doc.text('Project In-Charge', margin + sigColWidth * 2 + 2.5, y + 20);

  const safeFilename = `${report.controlNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_IR.pdf`;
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
  doc.text('DATE & SHIFT', margin + 38, y + 5.5);
  doc.text('CLASSIFICATION', margin + 78, y + 5.5);
  doc.text('WORKER', margin + 132, y + 5.5);
  doc.text('LOCATION & UNSAFE CONDITION / ACT', margin + 168, y + 5.5);
  doc.text('STATUS', margin + 240, y + 5.5);

  y += 8;

  for (const r of reports) {
    if (y > 185) {
      doc.addPage();
      y = 16;
    }
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, 273, 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(r.controlNumber, margin + 2, y + 5);

    doc.setFont('helvetica', 'normal');
    doc.text(`${r.dateOfIncident} (${r.shift})`, margin + 38, y + 5);
    doc.text(
      DOLE_CLASSIFICATION_LABELS[r.classification].slice(0, 30),
      margin + 78,
      y + 5
    );
    doc.text(`${r.involvedWorkerName} (${r.involvedWorkerPosition})`, margin + 132, y + 5);

    const locLine = `${r.exactLocation} — ${r.unsafeAct}`.slice(0, 46);
    doc.text(locLine, margin + 168, y + 5);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(DOLE_STATUS_LABELS[r.status], margin + 240, y + 5);
    y += 12;
  }

  const filename = 'Incident_Report_Register.pdf';
  doc.save(filename);
  return filename;
}
