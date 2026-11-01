import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_DOLE_INCIDENTS,
  validateSixDigitPin,
  canPerformProtectedEdit,
  guardMutationWithPin,
  approveIncidentWithPin,
  approveAllIncidentsWithPin,
  computeDoleIncidentStats,
  generateCpanelMySqlDumpSql,
  serializeAstraRecordsToJson,
  parseAstraRecordsFromJson,
  createPinDeviceSession,
  isPinDeviceSessionValid,
  formatRemainingPinDeviceSession,
} from './doleIncidentLogic';
import {
  INITIAL_DMR_METADATA,
  INITIAL_WORKERS,
  INITIAL_ACTIVITIES,
  INITIAL_SAFETY_ITEMS,
  INITIAL_OFFICER_NOTES,
  getSafetyTargetShortLabel,
  computeDailyTargetsProgress,
} from './dmrLogic';

const TEST_INCIDENTS = [
  {
    id: 'ir-inc-1',
    controlNumber: 'IR-2026-001',
    establishmentName: 'ACDC Facade & Cladding Corp.',
    projectName: '_VERTEX   CENTRAL',
    natureOfBusiness: 'Curtain Wall, ACP Cladding & Structural Glazing Installation',
    dateOfIncident: 'April 17, 2026',
    timeOfIncident: '09:40 AM',
    shift: 'Morning (AM)' as const,
    weatherCondition: 'SUNNY DAY',
    exactLocation: '22nd Floor North Elevation — Gondola Platform #2',
    classification: 'near_miss' as const,
    status: 'closed_resolved' as const,
    involvedWorkerId: 'w-9',
    involvedWorkerName: 'Sandro',
    involvedWorkerPosition: 'Installer',
    workerAge: 29,
    workerSex: 'Male' as const,
    workerCivilStatus: 'Married' as const,
    timeInServiceMonths: 24,
    bodyPartAffected: 'None (Near-Miss)',
    natureOfInjury: 'No Physical Injury — Tool Tether Arrested Drop',
    workDaysLost: 0,
    propertyDamageCostPhp: 0,
    agencyInvolved: 'Cordless Impact Driver & Gondola Toe-Board',
    unsafeAct: 'Improper placement of hand tool on gondola handrail ledge',
    unsafeMechanicalPhysicalCondition: 'Momentary wind gust at 22nd Floor North corner',
    contributingFactor: 'Rushing to align corner aluminum bracket',
    accidentNarrative: 'Tool lanyard arrested drop.',
    ppeWornAtIncident: 'Full Body Harness, Helmet, Safety Shoes',
    immediateFirstAidAction: 'Stand-down inspection conducted immediately.',
    medicalFacilityOrResponder: 'Site First Aider / Safety Officer II Alex',
    correctiveActionTaken: 'Installed magnetic tool holsters.',
    preventiveMeasure: 'Mandatory 100% tool tethering verification.',
    investigatedBySafetyOfficer: 'Alex (Safety Officer II)',
    reviewedBySupervisor: 'Rj (Site Supervisor)',
    notedByProjectInCharge: 'Alfi (Project In-Charge)',
    pinApproved: true,
    pinApprovedAt: '2026-04-17 10:15 AM',
    pinApprovalHash: 'PIN-VERIFIED-6D',
    createdAt: '2026-04-17T09:50:00.000Z',
  },
  {
    id: 'ir-inc-2',
    controlNumber: 'IR-2026-002',
    establishmentName: 'ACDC Facade & Cladding Corp.',
    projectName: '_VERTEX   CENTRAL',
    natureOfBusiness: 'Curtain Wall, ACP Cladding & Structural Glazing Installation',
    dateOfIncident: 'April 17, 2026',
    timeOfIncident: '02:15 PM',
    shift: 'Afternoon (PM)' as const,
    weatherCondition: 'CLOUDY / WARM',
    exactLocation: '19th Floor East Elevation — ACP Fabrication Staging Area',
    classification: 'first_aid_minor' as const,
    status: 'corrective_in_progress' as const,
    involvedWorkerId: 'w-14',
    involvedWorkerName: 'Dante',
    involvedWorkerPosition: 'Silicon Man',
    workerAge: 34,
    workerSex: 'Male' as const,
    workerCivilStatus: 'Married' as const,
    timeInServiceMonths: 36,
    bodyPartAffected: 'Left Forearm',
    natureOfInjury: 'Minor Superficial Abrasion',
    workDaysLost: 0,
    propertyDamageCostPhp: 0,
    agencyInvolved: 'Trimmed ACP Sheet Edge',
    unsafeAct: 'Reaching across freshly grooved ACP panel sheet',
    unsafeMechanicalPhysicalCondition: 'Sharp un-deburred aluminum edge',
    contributingFactor: 'Limited clearance',
    accidentNarrative: 'First aid antiseptic applied.',
    ppeWornAtIncident: 'Safety Helmet, Safety Glasses, Nitrile Gloves',
    immediateFirstAidAction: 'Cleaned wound with antiseptic.',
    medicalFacilityOrResponder: 'On-Site First Aid Station',
    correctiveActionTaken: 'Deburred all stacked ACP panel edges.',
    preventiveMeasure: 'Separated ACP fabrication rack.',
    investigatedBySafetyOfficer: 'Alex (Safety Officer II)',
    reviewedBySupervisor: 'Rj (Site Supervisor)',
    notedByProjectInCharge: 'Alfi (Project In-Charge)',
    pinApproved: false,
    createdAt: '2026-04-17T14:30:00.000Z',
  },
];

describe('Incident Report (IR) Management & 6-Digit PIN Logic', () => {
  it('starts with zero sample incident records by default', () => {
    assert.equal(INITIAL_DOLE_INCIDENTS.length, 0);
    const emptyStats = computeDoleIncidentStats(INITIAL_DOLE_INCIDENTS);
    assert.equal(emptyStats.totalIncidents, 0);
  });

  it('validates 6-digit numeric PIN codes strictly', () => {
    assert.equal(validateSixDigitPin('123456', '123456'), true);
    assert.equal(validateSixDigitPin('000000', '123456'), false);
    assert.equal(validateSixDigitPin('12345', '12345'), false); // 5 digits rejected
    assert.equal(validateSixDigitPin('12345a', '12345a'), false); // non-numeric rejected
  });

  it('persists device PIN unlock session across refreshes until expiration', () => {
    const startMs = 1700000000000;
    const session = createPinDeviceSession(startMs, 24);
    const sessionJson = JSON.stringify(session);

    // Valid immediately and 12 hours later on page refresh
    assert.equal(isPinDeviceSessionValid(sessionJson, startMs + 1000), true);
    assert.equal(
      isPinDeviceSessionValid(sessionJson, startMs + 12 * 60 * 60 * 1000),
      true
    );
    assert.equal(
      formatRemainingPinDeviceSession(
        sessionJson,
        startMs + 12 * 60 * 60 * 1000
      ),
      '12h 0m'
    );

    // Expired after 24 hours
    assert.equal(
      isPinDeviceSessionValid(sessionJson, startMs + 24 * 60 * 60 * 1000 + 1),
      false
    );
    assert.equal(isPinDeviceSessionValid(null, startMs), false);
    assert.equal(isPinDeviceSessionValid('invalid-json', startMs), false);
  });

  it('supports editing and adding Daily Safety Targets with custom short labels', () => {
    const firstItem = INITIAL_SAFETY_ITEMS[0];
    assert.equal(getSafetyTargetShortLabel(firstItem, 0), 'PPE & Vest');

    const editedItem = {
      ...firstItem,
      shortLabel: 'Hard Hat & PPE',
      title: 'Hard hat, chin strap, high-vis vest verified at 7AM',
    };
    assert.equal(getSafetyTargetShortLabel(editedItem, 0), 'Hard Hat & PPE');

    const newItem = {
      id: 'sc-custom-8',
      shortLabel: 'Gondola Brake',
      category: 'Working at Heights & Gondola' as const,
      title: 'Gondola secondary safety brake & wire rope check',
      area: '34th Flr',
      status: 'action_required' as const,
      remarks: 'Requires wire rope greasing',
      photos: [],
    };
    const updatedSafetyItems = [
      editedItem,
      ...INITIAL_SAFETY_ITEMS.slice(1),
      newItem,
    ];
    assert.equal(updatedSafetyItems.length, 8);
    assert.equal(getSafetyTargetShortLabel(newItem, 7), 'Gondola Brake');

    const progress = computeDailyTargetsProgress(
      INITIAL_WORKERS,
      INITIAL_ACTIVITIES,
      updatedSafetyItems,
      'full_day'
    );
    assert.equal(progress.safetyApplicableCount, 8);
    assert.equal(progress.safetyPassedCount, 7);
    assert.equal(progress.safetyActionCount, 1);
  });

  it('blocks all edit mutations when 6-digit PIN is not verified and allows when unlocked', () => {
    let blockedCount = 0;
    let mutatedValue = 'initial';

    assert.equal(canPerformProtectedEdit(false), false);
    const blockedResult = guardMutationWithPin(
      false,
      () => {
        blockedCount += 1;
      },
      () => {
        mutatedValue = 'edited-without-pin';
        return mutatedValue;
      }
    );
    assert.equal(blockedResult, null);
    assert.equal(blockedCount, 1);
    assert.equal(mutatedValue, 'initial');

    assert.equal(canPerformProtectedEdit(true), true);
    const allowedResult = guardMutationWithPin(
      true,
      () => {
        blockedCount += 1;
      },
      () => {
        mutatedValue = 'edited-with-valid-pin';
        return mutatedValue;
      }
    );
    assert.equal(allowedResult, 'edited-with-valid-pin');
    assert.equal(blockedCount, 1);
    assert.equal(mutatedValue, 'edited-with-valid-pin');
  });

  it('approves an unapproved incident report when given a valid 6-digit PIN', () => {
    const pendingReport = TEST_INCIDENTS[1];
    assert.equal(pendingReport.pinApproved, false);

    const badAttempt = approveIncidentWithPin(
      pendingReport,
      '999999',
      '123456',
      '2026-04-17 04:00 PM'
    );
    assert.equal(badAttempt.approved, false);
    assert.equal(badAttempt.updatedReport.pinApproved, false);

    const goodAttempt = approveIncidentWithPin(
      pendingReport,
      '123456',
      '123456',
      '2026-04-17 04:00 PM'
    );
    assert.equal(goodAttempt.approved, true);
    assert.equal(goodAttempt.updatedReport.pinApproved, true);
    assert.equal(goodAttempt.updatedReport.pinApprovedAt, '2026-04-17 04:00 PM');
  });

  it('computes Incident KPI statistics and bulk approves with 6-digit PIN', () => {
    const statsBefore = computeDoleIncidentStats(TEST_INCIDENTS);
    assert.equal(statsBefore.totalIncidents, 2);
    assert.equal(statsBefore.nearMissCount, 1);
    assert.equal(statsBefore.firstAidMinorCount, 1);
    assert.equal(statsBefore.pinApprovedCount, 1);
    assert.equal(statsBefore.pendingPinCount, 1);

    const bulk = approveAllIncidentsWithPin(
      TEST_INCIDENTS,
      '123456',
      '123456',
      '2026-04-17 05:00 PM'
    );
    assert.equal(bulk.approved, true);
    assert.equal(bulk.newlyApprovedCount, 1);

    const statsAfter = computeDoleIncidentStats(bulk.updatedReports);
    assert.equal(statsAfter.pinApprovedCount, 2);
    assert.equal(statsAfter.pendingPinCount, 0);
  });

  it('generates cPanel phpMyAdmin compatible MySQL CREATE TABLE and INSERT dump', () => {
    const sql = generateCpanelMySqlDumpSql({
      metadata: INITIAL_DMR_METADATA,
      workers: INITIAL_WORKERS,
      activities: INITIAL_ACTIVITIES,
      safetyItems: INITIAL_SAFETY_ITEMS,
      officerNotes: INITIAL_OFFICER_NOTES,
      doleIncidents: TEST_INCIDENTS,
      pinApproved: true,
    });

    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS `dole_incident_reports`'));
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS `dmr_workers`'));
    assert.ok(sql.includes('IR-2026-001'));
    assert.ok(sql.includes('IR-2026-002'));
  });

  it('saves, loads, edits, and adds records inside a pure .json store without MySQL', () => {
    const jsonString = serializeAstraRecordsToJson({
      metadata: INITIAL_DMR_METADATA,
      workers: INITIAL_WORKERS,
      activities: INITIAL_ACTIVITIES,
      safetyItems: INITIAL_SAFETY_ITEMS,
      officerNotes: INITIAL_OFFICER_NOTES,
      doleIncidents: TEST_INCIDENTS,
      pinApproved: true,
      savedAt: '2026-10-31T16:50:00.000Z',
    });

    const loaded = parseAstraRecordsFromJson(jsonString);
    assert.ok(loaded);
    assert.equal(loaded.workers.length, INITIAL_WORKERS.length);
    assert.equal(loaded.doleIncidents.length, 2);
    assert.equal(loaded.pinApproved, true);

    // Edit an existing worker and add a new worker record to the JSON store
    const editedWorkers = [
      ...loaded.workers.map((w, idx) =>
        idx === 0 ? { ...w, name: 'Alfi Edited' } : w
      ),
      {
        id: 'w-new-20',
        name: 'Marco',
        position: 'Installer' as const,
        roleLabel: 'installer',
        status: 'present' as const,
        morningStatus: 'present' as const,
        afternoonStatus: 'present' as const,
        activityCode: 'A' as const,
        subGroup: 1,
      },
    ];

    const updatedJsonString = serializeAstraRecordsToJson({
      ...loaded,
      workers: editedWorkers,
    });
    const reloaded = parseAstraRecordsFromJson(updatedJsonString);
    assert.ok(reloaded);
    assert.equal(reloaded.workers.length, INITIAL_WORKERS.length + 1);
    assert.equal(reloaded.workers[0].name, 'Alfi Edited');
    assert.equal(reloaded.workers[INITIAL_WORKERS.length].name, 'Marco');
  });
});



