import {
  Worker,
  ActivitySection,
  DmrMetadata,
  SafetyChecklistItem,
  SafetyOfficerNote,
  SavedSafetyInspectionLog,
} from './dmrLogic';

export type DoleIncidentClassification =
  | 'near_miss'
  | 'first_aid_minor'
  | 'temporary_total_disability'
  | 'permanent_disability'
  | 'fatal_accident'
  | 'property_equipment_damage';

export type DoleIncidentStatus = 'open_investigation' | 'corrective_in_progress' | 'closed_resolved';

export interface DoleIncidentReport {
  id: string;
  controlNumber: string; // e.g. DOLE-WAIR-2026-001
  establishmentName: string; // e.g. ACDC
  projectName: string; // e.g. _VERTEX   CENTRAL
  natureOfBusiness: string; // e.g. Exterior Facade ACP Cladding & Curtain Wall Installation
  dateOfIncident: string; // e.g. April 17, 2026
  timeOfIncident: string; // e.g. 10:25 AM
  shift: 'Morning (AM)' | 'Afternoon (PM)';
  weatherCondition: string; // e.g. SUNNY DAY
  exactLocation: string; // e.g. 22nd Floor North Elevation Gondola 2
  classification: DoleIncidentClassification;
  status: DoleIncidentStatus;

  // Injured / Involved Worker Details (DOLE/BWC/IP-6 Section III)
  involvedWorkerId?: string;
  involvedWorkerName: string;
  involvedWorkerPosition: string;
  workerAge: number;
  workerSex: 'Male' | 'Female';
  workerCivilStatus: 'Single' | 'Married' | 'Widowed';
  timeInServiceMonths: number;
  bodyPartAffected: string; // e.g. Right Hand / N/A (Near-Miss)
  natureOfInjury: string; // e.g. Superficial Abrasion / No Physical Injury
  workDaysLost: number;
  propertyDamageCostPhp: number;

  // DOLE OSHS Rule 1050 Causation Analysis (Section IV)
  agencyInvolved: string; // Equipment / Material / Tool involved
  unsafeAct: string; // DOLE Unsafe Act classification
  unsafeMechanicalPhysicalCondition: string; // DOLE Unsafe Condition classification
  contributingFactor: string; // Personal / Supervisory / Environmental factor
  accidentNarrative: string; // Detailed description of occurrence
  ppeWornAtIncident: string; // e.g. Full Body Harness, Hard Hat, Safety Shoes, Cut-Resistant Gloves

  // First Aid / Medical & Corrective Measures (Section V)
  immediateFirstAidAction: string;
  medicalFacilityOrResponder: string;
  correctiveActionTaken: string;
  preventiveMeasure: string;

  // Signatories & 6-Digit PIN Approval (Section VI)
  investigatedBySafetyOfficer: string;
  reviewedBySupervisor: string;
  notedByProjectInCharge: string;
  pinApproved: boolean;
  pinApprovedAt?: string;
  pinApprovalHash?: string;
  createdAt: string;

  // Exact ASTRA Construction and Development Corp. Incident Report Form Template Fields
  irTypes?: string[];
  personCompletingReport?: string;
  reportDate?: string;
  personsInvolved?: string;
  equipments?: string;
  eventTitle?: string;
  dateOfEvent?: string;
  timeOfEvent?: string;
  locationOfEvent?: string;
  witnesses?: string[];
  contributingFactorsChecked?: string[];
  contributingFactorOther?: string;
  detailFactors?: string;
  preventRecurrenceChecked?: string[];
  actionTakenText?: string;
  actionTakenResponsibility?: string;
  actionTakenCompletionDate?: string;
  submittedBy?: string;
  projectInCharge?: string;
  acknowledgedBy?: string;
  humanResources?: string;
}

export const ASTRA_IR_TYPE_OPTIONS = [
  'Report Only',
  'Accident',
  'Incident',
  'Hazard',
  'First Aid',
  'Lost Time',
  'Non-Lost Time',
] as const;

export const ASTRA_CONTRIBUTING_FACTORS_LEFT = [
  'Hazardous method/procedure used',
  'Improper position/posture (ergonomics)',
  'Inadequate personal protective equipment',
  'Incorrect/defective tools',
  'Unsafe design or construction',
  'Poor weather conditions',
  'Hazardous housekeeping or arrangement',
  'Inexperience of person in the task',
  'Training/job instruction inadequate',
  'Violation in accordance to Code of Conduct',
] as const;

export const ASTRA_CONTRIBUTING_FACTORS_RIGHT = [
  'Inadequate guarding of material & equipment',
  'Inadequate lighting/ventilation',
  'Other',
] as const;

export const ASTRA_PREVENT_RECURRENCE_PAGE1 = [
  'Contact Occupational Health & Safety for assistance',
  'Actions to improve design/procedures',
  'Correct congested area',
  'Repair or replace tool/equipment',
] as const;

export const ASTRA_PREVENT_RECURRENCE_PAGE2 = [
  'Improve personal protective equipment',
  'Install guard or safety device',
  'Re-instruct person involved & provide support/coaching',
  'Update training',
] as const;

export const ASTRA_PREVENT_RECURRENCE_ALL = [
  ...ASTRA_PREVENT_RECURRENCE_PAGE1,
  ...ASTRA_PREVENT_RECURRENCE_PAGE2,
] as const;

export interface NormalizedAstraIncidentTemplate {
  irTypes: string[];
  personCompletingReport: string;
  reportDate: string;
  personsInvolved: string;
  equipments: string;
  eventTitle: string;
  dateOfEvent: string;
  timeOfEvent: string;
  locationOfEvent: string;
  witnesses: string[];
  descriptionNarrative: string;
  contributingFactorsChecked: string[];
  contributingFactorOther: string;
  detailFactors: string;
  preventRecurrenceChecked: string[];
  actionTakenText: string;
  actionTakenResponsibility: string;
  actionTakenCompletionDate: string;
  submittedBy: string;
  projectInCharge: string;
  acknowledgedBy: string;
  humanResources: string;
}

export function deriveDefaultIrTypes(classification: DoleIncidentClassification): string[] {
  switch (classification) {
    case 'near_miss':
      return ['Report Only'];
    case 'first_aid_minor':
      return ['Incident', 'First Aid', 'Non-Lost Time'];
    case 'temporary_total_disability':
    case 'permanent_disability':
    case 'fatal_accident':
      return ['Accident', 'Lost Time'];
    case 'property_equipment_damage':
      return ['Incident', 'Hazard'];
    default:
      return ['Report Only'];
  }
}

export function normalizeIncidentToAstraTemplate(
  report: DoleIncidentReport
): NormalizedAstraIncidentTemplate {
  const irTypes =
    Array.isArray(report.irTypes) && report.irTypes.length > 0
      ? report.irTypes
      : deriveDefaultIrTypes(report.classification);

  const cleanOfficer = (report.investigatedBySafetyOfficer || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const cleanPic = (report.notedByProjectInCharge || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const cleanSup = (report.reviewedBySupervisor || '').replace(/\s*\(.*?\)\s*/g, '').trim();

  const personCompletingReport =
    report.personCompletingReport !== undefined
      ? report.personCompletingReport
      : cleanOfficer || 'Jemswell Gengone';

  const reportDate =
    report.reportDate !== undefined ? report.reportDate : report.dateOfIncident || '';

  const personsInvolved =
    report.personsInvolved !== undefined
      ? report.personsInvolved
      : report.involvedWorkerName || '';

  const equipments =
    report.equipments !== undefined
      ? report.equipments
      : report.agencyInvolved || 'N/A';

  const eventTitle =
    report.eventTitle !== undefined
      ? report.eventTitle
      : report.unsafeAct || report.natureOfInjury || 'Workplace Safety Incident';

  const dateOfEvent =
    report.dateOfEvent !== undefined ? report.dateOfEvent : report.dateOfIncident || '';

  const timeOfEvent =
    report.timeOfEvent !== undefined ? report.timeOfEvent : report.timeOfIncident || '';

  const locationOfEvent =
    report.locationOfEvent !== undefined
      ? report.locationOfEvent
      : report.exactLocation || 'Astra Centre';

  const witnesses =
    Array.isArray(report.witnesses) && report.witnesses.length > 0
      ? report.witnesses.filter((w) => w.trim().length > 0)
      : [cleanPic, cleanSup].filter(Boolean);

  const contributingFactorsChecked = Array.isArray(report.contributingFactorsChecked)
    ? report.contributingFactorsChecked
    : ['Other'];

  const contributingFactorOther =
    report.contributingFactorOther !== undefined
      ? report.contributingFactorOther
      : '';

  const detailFactors =
    report.detailFactors !== undefined ? report.detailFactors : '';

  const preventRecurrenceChecked = Array.isArray(report.preventRecurrenceChecked)
    ? report.preventRecurrenceChecked
    : ['Re-instruct person involved & provide support/coaching'];

  const actionTakenText =
    report.actionTakenText !== undefined
      ? report.actionTakenText
      : report.correctiveActionTaken || '';

  const actionTakenResponsibility =
    report.actionTakenResponsibility !== undefined
      ? report.actionTakenResponsibility
      : '';

  const actionTakenCompletionDate =
    report.actionTakenCompletionDate !== undefined
      ? report.actionTakenCompletionDate
      : report.dateOfIncident || '';

  const submittedBy =
    report.submittedBy !== undefined
      ? report.submittedBy
      : personCompletingReport;

  const projectInCharge =
    report.projectInCharge !== undefined
      ? report.projectInCharge
      : cleanPic || 'Francisco Quizon Jr.';

  const acknowledgedBy =
    report.acknowledgedBy !== undefined
      ? report.acknowledgedBy
      : cleanSup || 'Vince Ryan Luague';

  const humanResources =
    report.humanResources !== undefined ? report.humanResources : '';

  return {
    irTypes,
    personCompletingReport,
    reportDate,
    personsInvolved,
    equipments,
    eventTitle,
    dateOfEvent,
    timeOfEvent,
    locationOfEvent,
    witnesses,
    descriptionNarrative: report.accidentNarrative || '',
    contributingFactorsChecked,
    contributingFactorOther,
    detailFactors,
    preventRecurrenceChecked,
    actionTakenText,
    actionTakenResponsibility,
    actionTakenCompletionDate,
    submittedBy,
    projectInCharge,
    acknowledgedBy,
    humanResources,
  };
}

export const DOLE_CLASSIFICATION_LABELS: Record<DoleIncidentClassification, string> = {
  near_miss: 'Near-Miss / Dangerous Occurrence',
  first_aid_minor: 'First Aid / Minor Injury (Non-Disabling)',
  temporary_total_disability: 'Temporary Total Disability (Lost Time)',
  permanent_disability: 'Permanent Partial / Total Disability',
  fatal_accident: 'Fatal Work Accident',
  property_equipment_damage: 'Property / Equipment Damage Only',
};

export const DOLE_STATUS_LABELS: Record<DoleIncidentStatus, string> = {
  open_investigation: 'Under Investigation',
  corrective_in_progress: 'Corrective Action Active',
  closed_resolved: 'Closed & Verified',
};

export const INITIAL_DOLE_INCIDENTS: DoleIncidentReport[] = [];

export const DEFAULT_APPROVAL_PIN = '133702';

/**
 * Validates that a PIN is strictly 6 numeric digits and matches the configured 6-digit PIN.
 */
export function validateSixDigitPin(inputPin: string, targetPin: string): boolean {
  const cleanInput = String(inputPin || '').trim();
  const cleanTarget = String(targetPin || '').trim();
  if (!/^\d{6}$/.test(cleanInput) || !/^\d{6}$/.test(cleanTarget)) {
    return false;
  }
  return cleanInput === cleanTarget;
}

/**
 * Returns true only when the 6-digit PIN session is unlocked.
 */
export function canPerformProtectedEdit(isPinUnlocked: boolean): boolean {
  return Boolean(isPinUnlocked);
}

export const PIN_DEVICE_SESSION_DEFAULT_MS = 24 * 60 * 60 * 1000; // 24 hours saved on device

export interface PinDeviceSession {
  unlocked: boolean;
  unlockedAtMs: number;
  expiresAtMs: number;
  durationHours: number;
}

/**
 * Creates a persistent device PIN session object so the user does not need
 * to re-enter the 6-digit PIN on every page refresh on the same device.
 */
export function createPinDeviceSession(
  nowMs: number = Date.now(),
  durationHours: number = 24
): PinDeviceSession {
  const safeHours = durationHours > 0 ? durationHours : 24;
  return {
    unlocked: true,
    unlockedAtMs: nowMs,
    expiresAtMs: nowMs + safeHours * 60 * 60 * 1000,
    durationHours: safeHours,
  };
}

/**
 * Validates whether a stored device PIN session JSON is still active and unexpired.
 */
export function isPinDeviceSessionValid(
  rawSessionJson: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!rawSessionJson) return false;
  try {
    const parsed = JSON.parse(rawSessionJson) as Partial<PinDeviceSession>;
    if (!parsed || parsed.unlocked !== true) return false;
    if (typeof parsed.expiresAtMs !== 'number') return false;
    return nowMs < parsed.expiresAtMs;
  } catch {
    return false;
  }
}

/**
 * Returns the remaining time label (e.g. "23h 59m" or "45m") for an active device PIN session.
 */
export function formatRemainingPinDeviceSession(
  rawSessionJson: string | null | undefined,
  nowMs: number = Date.now()
): string | null {
  if (!isPinDeviceSessionValid(rawSessionJson, nowMs) || !rawSessionJson) {
    return null;
  }
  try {
    const parsed = JSON.parse(rawSessionJson) as PinDeviceSession;
    const remainingMs = Math.max(0, parsed.expiresAtMs - nowMs);
    const totalMinutes = Math.ceil(remainingMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  } catch {
    return null;
  }
}


/**
 * Guards any state mutation or edit action: if the 6-digit PIN has not been
 * verified in the current session, blocks the edit and triggers onBlocked().
 */
export function guardMutationWithPin<T>(
  isPinUnlocked: boolean,
  onBlocked: () => void,
  mutateFn: () => T
): T | null {
  if (!canPerformProtectedEdit(isPinUnlocked)) {
    onBlocked();
    return null;
  }
  return mutateFn();
}

/**
 * Approves a single DOLE Incident Report using a validated 6-digit PIN.
 */
export function approveIncidentWithPin(
  report: DoleIncidentReport,
  inputPin: string,
  targetPin: string,
  approvedAtFormatted: string
): { approved: boolean; updatedReport: DoleIncidentReport } {
  if (!validateSixDigitPin(inputPin, targetPin)) {
    return { approved: false, updatedReport: report };
  }
  return {
    approved: true,
    updatedReport: {
      ...report,
      pinApproved: true,
      pinApprovedAt: approvedAtFormatted,
      pinApprovalHash: `PIN-AUTH-${inputPin.slice(0, 2)}****`,
    },
  };
}

/**
 * Approves all pending DOLE Incident Reports when a valid 6-digit PIN is entered.
 */
export function approveAllIncidentsWithPin(
  reports: DoleIncidentReport[],
  inputPin: string,
  targetPin: string,
  approvedAtFormatted: string
): { approved: boolean; updatedReports: DoleIncidentReport[]; newlyApprovedCount: number } {
  if (!validateSixDigitPin(inputPin, targetPin)) {
    return { approved: false, updatedReports: reports, newlyApprovedCount: 0 };
  }

  let newlyApprovedCount = 0;
  const updatedReports = reports.map((r) => {
    if (!r.pinApproved) {
      newlyApprovedCount += 1;
      return {
        ...r,
        pinApproved: true,
        pinApprovedAt: approvedAtFormatted,
        pinApprovalHash: `PIN-AUTH-${inputPin.slice(0, 2)}****`,
      };
    }
    return r;
  });

  return { approved: true, updatedReports, newlyApprovedCount };
}

export interface DoleIncidentStats {
  totalIncidents: number;
  nearMissCount: number;
  firstAidMinorCount: number;
  lostTimeAccidentCount: number;
  totalDaysLost: number;
  pinApprovedCount: number;
  pendingPinCount: number;
}

export function computeDoleIncidentStats(reports: DoleIncidentReport[]): DoleIncidentStats {
  let nearMissCount = 0;
  let firstAidMinorCount = 0;
  let lostTimeAccidentCount = 0;
  let totalDaysLost = 0;
  let pinApprovedCount = 0;

  for (const r of reports) {
    if (r.classification === 'near_miss') nearMissCount += 1;
    if (r.classification === 'first_aid_minor') firstAidMinorCount += 1;
    if (
      r.classification === 'temporary_total_disability' ||
      r.classification === 'permanent_disability' ||
      r.classification === 'fatal_accident'
    ) {
      lostTimeAccidentCount += 1;
    }
    totalDaysLost += Number(r.workDaysLost) || 0;
    if (r.pinApproved) pinApprovedCount += 1;
  }

  return {
    totalIncidents: reports.length,
    nearMissCount,
    firstAidMinorCount,
    lostTimeAccidentCount,
    totalDaysLost,
    pinApprovedCount,
    pendingPinCount: reports.length - pinApprovedCount,
  };
}

function escapeSqlString(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  const str = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
  return `'${str}'`;
}

/**
 * Generates a complete cPanel / phpMyAdmin compatible MySQL (.sql) dump
 * containing table schemas and INSERT/UPDATE statements for all ASTRA DMR & DOLE Incident tables.
 */
export function generateCpanelMySqlDumpSql(params: {
  metadata: DmrMetadata;
  workers: Worker[];
  activities: ActivitySection[];
  safetyItems: SafetyChecklistItem[];
  officerNotes: SafetyOfficerNote[];
  doleIncidents: DoleIncidentReport[];
  pinApproved: boolean;
}): string {
  const {
    metadata,
    workers,
    activities,
    safetyItems,
    officerNotes,
    doleIncidents,
    pinApproved,
  } = params;

  const lines: string[] = [
    '-- ============================================================================',
    '-- ASTRA Safety & DMR — cPanel MySQL Database Schema & Data Export (.sql)',
    '-- Compatible with MySQL 5.7+ / MariaDB 10.3+ (cPanel phpMyAdmin Import)',
    `-- Generated Date: ${new Date().toISOString()}`,
    `-- 6-Digit PIN Approval Status: ${pinApproved ? 'APPROVED & VERIFIED' : 'PENDING PIN APPROVAL'}`,
    '-- ============================================================================',
    '',
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
    '-- 1. Table: dmr_project_metadata',
    'CREATE TABLE IF NOT EXISTS `dmr_project_metadata` (',
    '  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,',
    '  `project_name` VARCHAR(180) NOT NULL,',
    '  `report_date` VARCHAR(80) NOT NULL,',
    '  `morning_weather` VARCHAR(80) NOT NULL,',
    '  `afternoon_weather` VARCHAR(80) NOT NULL,',
    '  `company_tag` VARCHAR(80) NOT NULL,',
    '  `pin_approved` TINYINT(1) NOT NULL DEFAULT 0,',
    '  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`id`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    '-- 2. Table: dmr_workers',
    'CREATE TABLE IF NOT EXISTS `dmr_workers` (',
    '  `worker_id` VARCHAR(64) NOT NULL,',
    '  `worker_name` VARCHAR(120) NOT NULL,',
    '  `position` VARCHAR(120) NOT NULL,',
    '  `morning_status` VARCHAR(32) NOT NULL,',
    '  `afternoon_status` VARCHAR(32) NOT NULL,',
    '  `full_day_status` VARCHAR(32) NOT NULL,',
    '  `assigned_activity_code` VARCHAR(16) DEFAULT NULL,',
    '  `remarks` TEXT DEFAULT NULL,',
    '  PRIMARY KEY (`worker_id`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    '-- 3. Table: dmr_activities',
    'CREATE TABLE IF NOT EXISTS `dmr_activities` (',
    '  `activity_code` VARCHAR(16) NOT NULL,',
    '  `title` VARCHAR(255) NOT NULL,',
    '  `location_detail` TEXT DEFAULT NULL,',
    '  `morning_photo_taken` TINYINT(1) NOT NULL DEFAULT 0,',
    '  `morning_photo_time` VARCHAR(40) DEFAULT NULL,',
    '  `afternoon_photo_taken` TINYINT(1) NOT NULL DEFAULT 0,',
    '  `afternoon_photo_time` VARCHAR(40) DEFAULT NULL,',
    '  PRIMARY KEY (`activity_code`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    '-- 4. Table: dole_incident_reports (DOLE OSHS Form DOLE/BWC/IP-6 / WAIR)',
    'CREATE TABLE IF NOT EXISTS `dole_incident_reports` (',
    '  `id` VARCHAR(64) NOT NULL,',
    '  `control_number` VARCHAR(64) NOT NULL,',
    '  `establishment_name` VARCHAR(180) NOT NULL,',
    '  `project_name` VARCHAR(180) NOT NULL,',
    '  `nature_of_business` VARCHAR(255) NOT NULL,',
    '  `date_of_incident` VARCHAR(64) NOT NULL,',
    '  `time_of_incident` VARCHAR(40) NOT NULL,',
    '  `shift` VARCHAR(40) NOT NULL,',
    '  `weather_condition` VARCHAR(80) NOT NULL,',
    '  `exact_location` VARCHAR(255) NOT NULL,',
    '  `classification` VARCHAR(64) NOT NULL,',
    '  `status` VARCHAR(64) NOT NULL,',
    '  `involved_worker_name` VARCHAR(120) NOT NULL,',
    '  `involved_worker_position` VARCHAR(120) NOT NULL,',
    '  `worker_age` INT NOT NULL DEFAULT 0,',
    '  `worker_sex` VARCHAR(16) NOT NULL,',
    '  `worker_civil_status` VARCHAR(32) NOT NULL,',
    '  `time_in_service_months` INT NOT NULL DEFAULT 0,',
    '  `body_part_affected` VARCHAR(180) NOT NULL,',
    '  `nature_of_injury` VARCHAR(255) NOT NULL,',
    '  `work_days_lost` INT NOT NULL DEFAULT 0,',
    '  `property_damage_cost_php` DECIMAL(12,2) NOT NULL DEFAULT 0.00,',
    '  `agency_involved` TEXT NOT NULL,',
    '  `unsafe_act` TEXT NOT NULL,',
    '  `unsafe_condition` TEXT NOT NULL,',
    '  `contributing_factor` TEXT NOT NULL,',
    '  `accident_narrative` TEXT NOT NULL,',
    '  `ppe_worn` TEXT NOT NULL,',
    '  `immediate_first_aid` TEXT NOT NULL,',
    '  `medical_responder` VARCHAR(180) NOT NULL,',
    '  `corrective_action` TEXT NOT NULL,',
    '  `preventive_measure` TEXT NOT NULL,',
    '  `investigated_by_safety_officer` VARCHAR(120) NOT NULL,',
    '  `reviewed_by_supervisor` VARCHAR(120) NOT NULL,',
    '  `noted_by_pic` VARCHAR(120) NOT NULL,',
    '  `pin_approved` TINYINT(1) NOT NULL DEFAULT 0,',
    '  `pin_approved_at` VARCHAR(64) DEFAULT NULL,',
    '  `created_at` VARCHAR(64) NOT NULL,',
    '  PRIMARY KEY (`id`),',
    '  UNIQUE KEY `idx_control_number` (`control_number`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    '-- 5. Table: safety_officer_notes',
    'CREATE TABLE IF NOT EXISTS `safety_officer_notes` (',
    '  `note_id` VARCHAR(64) NOT NULL,',
    '  `title` VARCHAR(255) NOT NULL,',
    '  `category` VARCHAR(64) NOT NULL,',
    '  `priority` VARCHAR(32) NOT NULL,',
    '  `location` VARCHAR(180) NOT NULL,',
    '  `content` TEXT NOT NULL,',
    '  `created_at` VARCHAR(64) NOT NULL,',
    '  `resolved` TINYINT(1) NOT NULL DEFAULT 0,',
    '  PRIMARY KEY (`note_id`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    '-- Insert Project Metadata',
    `INSERT INTO \`dmr_project_metadata\` (\`id\`, \`project_name\`, \`report_date\`, \`morning_weather\`, \`afternoon_weather\`, \`company_tag\`, \`pin_approved\`) VALUES (1, ${escapeSqlString(
      metadata.projectName
    )}, ${escapeSqlString(metadata.dateFormatted)}, ${escapeSqlString(
      metadata.morningWeather || metadata.weather
    )}, ${escapeSqlString(
      metadata.afternoonWeather || metadata.weather
    )}, ${escapeSqlString(metadata.companyTag)}, ${pinApproved ? 1 : 0}) ON DUPLICATE KEY UPDATE \`project_name\` = VALUES(\`project_name\`), \`report_date\` = VALUES(\`report_date\`), \`morning_weather\` = VALUES(\`morning_weather\`), \`afternoon_weather\` = VALUES(\`afternoon_weather\`), \`pin_approved\` = VALUES(\`pin_approved\`);`,
    '',
    '-- Insert Workers Roster',
  ];

  for (const w of workers) {
    lines.push(
      `INSERT INTO \`dmr_workers\` (\`worker_id\`, \`worker_name\`, \`position\`, \`morning_status\`, \`afternoon_status\`, \`full_day_status\`, \`assigned_activity_code\`, \`remarks\`) VALUES (${escapeSqlString(
        w.id
      )}, ${escapeSqlString(w.name)}, ${escapeSqlString(w.position)}, ${escapeSqlString(
        w.morningStatus || w.status
      )}, ${escapeSqlString(w.afternoonStatus || w.status)}, ${escapeSqlString(
        w.status
      )}, ${escapeSqlString(w.activityCode || '')}, ${escapeSqlString(
        w.roleLabel || ''
      )}) ON DUPLICATE KEY UPDATE \`worker_name\` = VALUES(\`worker_name\`), \`position\` = VALUES(\`position\`), \`morning_status\` = VALUES(\`morning_status\`), \`afternoon_status\` = VALUES(\`afternoon_status\`), \`full_day_status\` = VALUES(\`full_day_status\`), \`assigned_activity_code\` = VALUES(\`assigned_activity_code\`), \`remarks\` = VALUES(\`remarks\`);`
    );
  }

  lines.push('', '-- Insert Activities & Photo Verification Checkmarks');
  for (const a of activities) {
    lines.push(
      `INSERT INTO \`dmr_activities\` (\`activity_code\`, \`title\`, \`location_detail\`, \`morning_photo_taken\`, \`morning_photo_time\`, \`afternoon_photo_taken\`, \`afternoon_photo_time\`) VALUES (${escapeSqlString(
        a.code
      )}, ${escapeSqlString(a.title)}, ${escapeSqlString(a.punctuation || '')}, ${
        a.morningPhotoTaken ? 1 : 0
      }, ${escapeSqlString(a.morningPhotoTime || '')}, ${
        a.afternoonPhotoTaken ? 1 : 0
      }, ${escapeSqlString(
        a.afternoonPhotoTime || ''
      )}) ON DUPLICATE KEY UPDATE \`title\` = VALUES(\`title\`), \`location_detail\` = VALUES(\`location_detail\`), \`morning_photo_taken\` = VALUES(\`morning_photo_taken\`), \`morning_photo_time\` = VALUES(\`morning_photo_time\`), \`afternoon_photo_taken\` = VALUES(\`afternoon_photo_taken\`), \`afternoon_photo_time\` = VALUES(\`afternoon_photo_time\`);`
    );
  }

  lines.push('', '-- Insert DOLE Incident & Investigation Reports (DOLE/BWC/IP-6)');
  for (const inc of doleIncidents) {
    lines.push(
      `INSERT INTO \`dole_incident_reports\` (\`id\`, \`control_number\`, \`establishment_name\`, \`project_name\`, \`nature_of_business\`, \`date_of_incident\`, \`time_of_incident\`, \`shift\`, \`weather_condition\`, \`exact_location\`, \`classification\`, \`status\`, \`involved_worker_name\`, \`involved_worker_position\`, \`worker_age\`, \`worker_sex\`, \`worker_civil_status\`, \`time_in_service_months\`, \`body_part_affected\`, \`nature_of_injury\`, \`work_days_lost\`, \`property_damage_cost_php\`, \`agency_involved\`, \`unsafe_act\`, \`unsafe_condition\`, \`contributing_factor\`, \`accident_narrative\`, \`ppe_worn\`, \`immediate_first_aid\`, \`medical_responder\`, \`corrective_action\`, \`preventive_measure\`, \`investigated_by_safety_officer\`, \`reviewed_by_supervisor\`, \`noted_by_pic\`, \`pin_approved\`, \`pin_approved_at\`, \`created_at\`) VALUES (${escapeSqlString(
        inc.id
      )}, ${escapeSqlString(inc.controlNumber)}, ${escapeSqlString(
        inc.establishmentName
      )}, ${escapeSqlString(inc.projectName)}, ${escapeSqlString(
        inc.natureOfBusiness
      )}, ${escapeSqlString(inc.dateOfIncident)}, ${escapeSqlString(
        inc.timeOfIncident
      )}, ${escapeSqlString(inc.shift)}, ${escapeSqlString(
        inc.weatherCondition
      )}, ${escapeSqlString(inc.exactLocation)}, ${escapeSqlString(
        inc.classification
      )}, ${escapeSqlString(inc.status)}, ${escapeSqlString(
        inc.involvedWorkerName
      )}, ${escapeSqlString(inc.involvedWorkerPosition)}, ${Number(
        inc.workerAge || 0
      )}, ${escapeSqlString(inc.workerSex)}, ${escapeSqlString(
        inc.workerCivilStatus
      )}, ${Number(inc.timeInServiceMonths || 0)}, ${escapeSqlString(
        inc.bodyPartAffected
      )}, ${escapeSqlString(inc.natureOfInjury)}, ${Number(
        inc.workDaysLost || 0
      )}, ${Number(inc.propertyDamageCostPhp || 0).toFixed(2)}, ${escapeSqlString(
        inc.agencyInvolved
      )}, ${escapeSqlString(inc.unsafeAct)}, ${escapeSqlString(
        inc.unsafeMechanicalPhysicalCondition
      )}, ${escapeSqlString(inc.contributingFactor)}, ${escapeSqlString(
        inc.accidentNarrative
      )}, ${escapeSqlString(inc.ppeWornAtIncident)}, ${escapeSqlString(
        inc.immediateFirstAidAction
      )}, ${escapeSqlString(inc.medicalFacilityOrResponder)}, ${escapeSqlString(
        inc.correctiveActionTaken
      )}, ${escapeSqlString(inc.preventiveMeasure)}, ${escapeSqlString(
        inc.investigatedBySafetyOfficer
      )}, ${escapeSqlString(inc.reviewedBySupervisor)}, ${escapeSqlString(
        inc.notedByProjectInCharge
      )}, ${inc.pinApproved ? 1 : 0}, ${escapeSqlString(
        inc.pinApprovedAt || ''
      )}, ${escapeSqlString(
        inc.createdAt
      )}) ON DUPLICATE KEY UPDATE \`status\` = VALUES(\`status\`), \`classification\` = VALUES(\`classification\`), \`corrective_action\` = VALUES(\`corrective_action\`), \`preventive_measure\` = VALUES(\`preventive_measure\`), \`pin_approved\` = VALUES(\`pin_approved\`), \`pin_approved_at\` = VALUES(\`pin_approved_at\`);`
    );
  }

  lines.push('', '-- Insert Safety Officer Field Notes');
  for (const note of officerNotes) {
    lines.push(
      `INSERT INTO \`safety_officer_notes\` (\`note_id\`, \`title\`, \`category\`, \`priority\`, \`location\`, \`content\`, \`created_at\`, \`resolved\`) VALUES (${escapeSqlString(
        note.id
      )}, ${escapeSqlString(note.title)}, ${escapeSqlString(
        note.category
      )}, ${escapeSqlString(note.priority)}, ${escapeSqlString(
        note.floorOrArea || ''
      )}, ${escapeSqlString(note.content)}, ${escapeSqlString(
        note.createdAt
      )}, ${
        note.pinned ? 1 : 0
      }) ON DUPLICATE KEY UPDATE \`title\` = VALUES(\`title\`), \`content\` = VALUES(\`content\`), \`resolved\` = VALUES(\`resolved\`);`
    );
  }

  lines.push(
    '',
    `-- Safety Checklist Items Count: ${safetyItems.length}`,
    'SET FOREIGN_KEY_CHECKS = 1;',
    '-- End of ASTRA cPanel MySQL Export'
  );

  return lines.join('\n');
}

export interface AstraJsonDatabaseStore {
  schemaVersion: string;
  savedAt: string;
  pinApproved: boolean;
  metadata: DmrMetadata;
  workers: Worker[];
  activities: ActivitySection[];
  safetyItems: SafetyChecklistItem[];
  safetyGeneralNotes: string;
  officerNotes: SafetyOfficerNote[];
  savedSafetyLogs: SavedSafetyInspectionLog[];
  doleIncidents: DoleIncidentReport[];
}

/**
 * Serializes all ASTRA DMR, Workers, Activities, Safety, Officer Notes, and DOLE Incident
 * records into a formatted .json file string (no SQL database required).
 */
export function serializeAstraRecordsToJson(params: {
  metadata: DmrMetadata;
  workers: Worker[];
  activities: ActivitySection[];
  safetyItems: SafetyChecklistItem[];
  safetyGeneralNotes?: string;
  officerNotes: SafetyOfficerNote[];
  savedSafetyLogs?: SavedSafetyInspectionLog[];
  doleIncidents: DoleIncidentReport[];
  pinApproved: boolean;
  savedAt?: string;
}): string {
  const store: AstraJsonDatabaseStore = {
    schemaVersion: '1.0.0',
    savedAt: params.savedAt || new Date().toISOString(),
    pinApproved: Boolean(params.pinApproved),
    metadata: params.metadata,
    workers: params.workers,
    activities: params.activities,
    safetyItems: params.safetyItems,
    safetyGeneralNotes:
      params.safetyGeneralNotes ||
      'Morning toolbox talk conducted at 7:00 AM covering gondola lifeline anchorage and ACP cladding lifting safety.',
    officerNotes: params.officerNotes,
    savedSafetyLogs: params.savedSafetyLogs || [],
    doleIncidents: params.doleIncidents,
  };
  return JSON.stringify(store, null, 2);
}

/**
 * Safely parses and validates an ASTRA .json record file so records can be loaded,
 * edited anytime, and have new records added without a relational database.
 */
export function parseAstraRecordsFromJson(
  rawJson: string
): AstraJsonDatabaseStore | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;

    // Support both top-level AstraJsonDatabaseStore and nested { payload: ... } format
    const source =
      parsed.payload && typeof parsed.payload === 'object'
        ? parsed.payload
        : parsed;

    if (
      !Array.isArray(source.workers) ||
      !Array.isArray(source.activities) ||
      !Array.isArray(source.doleIncidents)
    ) {
      return null;
    }

    return {
      schemaVersion: String(parsed.schemaVersion || '1.0.0'),
      savedAt: String(
        parsed.savedAt || parsed.lastSyncedAt || new Date().toISOString()
      ),
      pinApproved: Boolean(parsed.pinApproved ?? source.pinApproved ?? false),
      metadata: source.metadata,
      workers: source.workers,
      activities: source.activities,
      safetyItems: Array.isArray(source.safetyItems) ? source.safetyItems : [],
      safetyGeneralNotes:
        typeof source.safetyGeneralNotes === 'string'
          ? source.safetyGeneralNotes
          : '',
      officerNotes: Array.isArray(source.officerNotes)
        ? source.officerNotes
        : [],
      savedSafetyLogs: Array.isArray(source.savedSafetyLogs)
        ? source.savedSafetyLogs
        : [],
      doleIncidents: source.doleIncidents,
    };
  } catch {
    return null;
  }
}

