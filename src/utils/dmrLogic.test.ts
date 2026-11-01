import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_DMR_METADATA,
  INITIAL_ACTIVITIES,
  INITIAL_WORKERS,
  INITIAL_SAFETY_ITEMS,
  INITIAL_OFFICER_NOTES,
  computePositionCounts,
  computeTotalPresent,
  computeSafetyInspectionStats,
  computeShiftBreakdown,
  setWorkerSessionStatus,
  buildWeeklyManpowerTrend,
  formatOfficerNoteText,
  toggleActivityPhotoStatus,
  computeActivityPhotoProgress,
  computeDailyTargetsProgress,
  generateDmrReportText,
  getManilaDateKey,
  formatManilaDmrDate,
  formatManilaTime,
  resetWorkersDailyAttendance,
  checkAndApplyDailyManilaReset,
  computeAttendanceBreakdown,
} from './dmrLogic';

test('initial worker roster matches exact 17 Pax distribution from user request', () => {
  const counts = computePositionCounts(INITIAL_WORKERS);
  const total = computeTotalPresent(INITIAL_WORKERS);

  assert.equal(total, 17);
  assert.equal(counts['Project In charge'], 1);
  assert.equal(counts['Safety Officer II'], 1);
  assert.equal(counts['Supervisor'], 1);
  assert.equal(counts['Warehouseman'], 1);
  assert.equal(counts['Foreman'], 2);
  assert.equal(counts['Leadman/Installer'], 1);
  assert.equal(counts['Installer'], 2);
  assert.equal(counts['Welder'], 1);
  assert.equal(counts['Labor'], 6);
  assert.equal(counts['Skilled/Installer'], 0);
  assert.equal(counts['Sealant Applicator'], 1);
  assert.equal(counts['Skilled/Mason'], 0);
});

test('toggling a worker attendance updates position counts and total manpower accurately', () => {
  const updatedWorkers = INITIAL_WORKERS.map((w) =>
    w.id === 'w-michael' ? { ...w, status: 'absent' as const } : w
  );

  const counts = computePositionCounts(updatedWorkers);
  const total = computeTotalPresent(updatedWorkers);

  assert.equal(total, 16);
  assert.equal(counts['Labor'], 5);
});

test('generated DMR report text contains required headers, position counts, activities, and footer without AM/PM shift annotations', () => {
  const text = generateDmrReportText(
    INITIAL_DMR_METADATA,
    INITIAL_WORKERS,
    INITIAL_ACTIVITIES
  );

  assert.ok(text.includes('Good Morning ACDC'));
  assert.ok(text.includes('*Project:\t _VERTEX   CENTRAL*'));
  assert.ok(text.includes('*Date:\tOct.31,2026*'));
  assert.ok(text.includes('*Weather:*SUNNY DAY*'));
  assert.ok(text.includes('*ACDC- ADMIN = 17 Pax*'));
  assert.ok(text.includes('A) Acp cladding installation @ front elevation T&b'));
  assert.ok(text.includes('B) Acp cover installation for interior flashing 33rd & 34th flr - 2 groups'));
  assert.ok(text.includes('1.Baring-Foreman'));
  assert.ok(text.includes('2.Ricky - welder'));
  assert.ok(text.includes('1. Dino - labor'));
  assert.ok(text.includes('2. Marwin - installer'));
  assert.ok(text.includes('Total Manpower ACDC = 17 PAX'));
  assert.ok(!text.includes('Morning  & Afternoon ACTIVITIES'));
  assert.ok(!text.includes('Morning (AM) ='));
  assert.ok(!text.includes('(Morning:'));
});

test('safety inspection stats accurately tally compliant, action required, and attached photo findings', () => {
  const modifiedSafety = INITIAL_SAFETY_ITEMS.map((item, idx) =>
    idx === 0
      ? {
          ...item,
          status: 'action_required' as const,
          photos: [
            {
              id: 'p-1',
              dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
              caption: 'Chin strap adjustment at 33rd flr',
              timestamp: '08:15 AM',
            },
          ],
        }
      : item
  );

  const stats = computeSafetyInspectionStats(modifiedSafety);
  assert.equal(stats.totalItems, 7);
  assert.equal(stats.actionCount, 1);
  assert.equal(stats.passedCount, 6);
  assert.equal(stats.totalPhotos, 1);
});

test('buildWeeklyManpowerTrend returns 7 days of manpower data ending with current live presentPax', () => {
  const trend = buildWeeklyManpowerTrend(17, 'Oct.31,2026');
  assert.equal(trend.length, 7);
  assert.equal(trend[6].presentPax, 17);
  assert.equal(trend[6].dateLabel, 'Oct.31');
});

test('Asia/Manila timezone formatting converts UTC timestamps accurately to Manila date and time', () => {
  // 2026-10-31T17:13:42-07:00 is 2026-11-01T00:13:42Z -> 2026-11-01 08:13 AM in Asia/Manila (UTC+8)
  const sampleDate = new Date('2026-10-31T17:13:42-07:00');
  assert.equal(getManilaDateKey(sampleDate), '2026-11-01');
  assert.equal(formatManilaDmrDate(sampleDate), 'Nov.1,2026');
  assert.ok(formatManilaTime(sampleDate).includes('08:13'));
});

test('daily attendance reset sets all workers to absent (not always present) and updates date to Asia/Manila', () => {
  const sampleDate = new Date('2026-10-31T17:13:42-07:00'); // Nov 1, 2026 in Asia/Manila
  const resetWorkers = resetWorkersDailyAttendance(INITIAL_WORKERS);
  assert.equal(computeTotalPresent(resetWorkers), 0);

  const result = checkAndApplyDailyManilaReset({
    lastDateKey: '2026-10-31',
    currentDate: sampleDate,
    workers: INITIAL_WORKERS,
    activities: INITIAL_ACTIVITIES.map((a) => ({ ...a, morningPhotoTaken: true })),
    metadata: INITIAL_DMR_METADATA,
  });

  assert.equal(result.didReset, true);
  assert.equal(result.manilaDateKey, '2026-11-01');
  assert.equal(computeTotalPresent(result.workers), 0);
  assert.equal(result.metadata.dateFormatted, 'Nov.1,2026');
  assert.equal(Boolean(result.activities[0].morningPhotoTaken), false);

  // Calling again on the same Manila date does NOT reset workers
  const markedOnePresent = result.workers.map((w, i) =>
    i === 0 ? { ...w, status: 'present' as const, morningStatus: 'present' as const, afternoonStatus: 'present' as const } : w
  );
  const sameDayResult = checkAndApplyDailyManilaReset({
    lastDateKey: '2026-11-01',
    currentDate: sampleDate,
    workers: markedOnePresent,
    activities: result.activities,
    metadata: result.metadata,
  });
  assert.equal(sameDayResult.didReset, false);
  assert.equal(computeTotalPresent(sameDayResult.workers), 1);
});

test('once-a-day Report Text Preview excludes AM/PM shift tags and AM/PM breakdown lines', () => {
  const workersWithMixedSession = INITIAL_WORKERS.map((w) =>
    w.id === 'w-junry' ? setWorkerSessionStatus(w, 'afternoon', 'absent') : w
  );

  const breakdown = computeShiftBreakdown(workersWithMixedSession);
  assert.equal(breakdown.hasHalfDayDifference, true);

  const report = generateDmrReportText(
    {
      ...INITIAL_DMR_METADATA,
      weather: 'AM: SUNNY DAY / PM: LIGHT RAIN',
    },
    workersWithMixedSession,
    INITIAL_ACTIVITIES
  );
  assert.ok(!report.includes('Morning only - Absent PM'));
  assert.ok(!report.includes('*Morning (AM) ='));
  assert.ok(!report.includes('(Morning:'));
  assert.ok(report.includes('*Weather:*SUNNY DAY*'));
});

test('SafetyOfficerNote formats individual notes and appends pinned notes to DMR report', () => {
  const sampleNote = INITIAL_OFFICER_NOTES[1]; // Urgent hot work note
  const formattedNote = formatOfficerNoteText(
    sampleNote,
    '_VERTEX   CENTRAL',
    'Alex'
  );
  assert.ok(formattedNote.includes('*SAFETY OFFICER FIELD NOTE [URGENT]*'));
  assert.ok(formattedNote.includes('Hot Work Permit & Spark Catcher Verification'));

  const dmrWithNotes = generateDmrReportText(
    INITIAL_DMR_METADATA,
    INITIAL_WORKERS,
    INITIAL_ACTIVITIES,
    false,
    undefined,
    'full_day',
    INITIAL_OFFICER_NOTES.filter((n) => n.pinned)
  );
  assert.ok(dmrWithNotes.includes('*SAFETY OFFICER FIELD NOTES (2)*'));
  assert.ok(dmrWithNotes.includes('7:00 AM Morning Toolbox Talk & Harness Check'));
});

test('toggleActivityPhotoStatus and computeActivityPhotoProgress track AM and PM timestamp photo checks', () => {
  const actA = INITIAL_ACTIVITIES[0];
  const withAm = toggleActivityPhotoStatus(actA, 'morning', '08:15 AM');
  assert.equal(withAm.morningPhotoTaken, true);
  assert.equal(withAm.morningPhotoTime, '08:15 AM');
  assert.equal(Boolean(withAm.afternoonPhotoTaken), false);

  const withAmAndPm = toggleActivityPhotoStatus(withAm, 'afternoon', '02:10 PM');
  assert.equal(withAmAndPm.afternoonPhotoTaken, true);
  assert.equal(withAmAndPm.afternoonPhotoTime, '02:10 PM');

  const updatedActivities = INITIAL_ACTIVITIES.map((a, idx) =>
    idx === 0 ? withAmAndPm : idx === 1 ? toggleActivityPhotoStatus(a, 'morning', '08:30 AM') : a
  );
  const progress = computeActivityPhotoProgress(updatedActivities);
  assert.equal(progress.totalActivities, 9);
  assert.equal(progress.morningDoneCount, 2);
  assert.equal(progress.afternoonDoneCount, 1);
  assert.equal(progress.fullyPhotographedCount, 1);
});

test('computeDailyTargetsProgress calculates daily safety targets and site activities completion percentages', () => {
  const baseline = computeDailyTargetsProgress(
    INITIAL_WORKERS,
    INITIAL_ACTIVITIES,
    INITIAL_SAFETY_ITEMS,
    'full_day'
  );
  assert.equal(baseline.safetyCompletionPct, 100);
  assert.equal(baseline.activeActivitiesCount, 9);
  assert.equal(baseline.totalActivitiesCount, 9);
  assert.equal(baseline.activeActivitiesPct, 100);
  assert.equal(baseline.photoChecksCompleted, 0);
  assert.equal(baseline.photoChecksTotal, 18);
  assert.equal(baseline.photoVerificationPct, 0);
  assert.equal(baseline.siteActivitiesCompletionPct, 50);
  assert.equal(baseline.overallCompletionPct, 75);

  // Mark all 9 activities AM & PM photos done and 1 safety item as action_required
  const allVerifiedActivities = INITIAL_ACTIVITIES.map((a) => ({
    ...a,
    morningPhotoTaken: true,
    afternoonPhotoTaken: true,
  }));
  const partialSafety = INITIAL_SAFETY_ITEMS.map((item, idx) =>
    idx === 0 ? { ...item, status: 'action_required' as const } : item
  );
  const updated = computeDailyTargetsProgress(
    INITIAL_WORKERS,
    allVerifiedActivities,
    partialSafety,
    'full_day'
  );
  assert.equal(updated.safetyCompletionPct, 86); // 6/7 = 85.7% -> 86%
  assert.equal(updated.photoVerificationPct, 100);
  assert.equal(updated.siteActivitiesCompletionPct, 100);
  assert.equal(updated.overallCompletionPct, 93);
});

test('computeAttendanceBreakdown calculates total, present, absent, on-leave and percentage progress correctly', () => {
  const stats = computeAttendanceBreakdown(INITIAL_WORKERS, 'full_day');
  assert.equal(stats.totalWorkers, 19);
  assert.equal(stats.presentCount, 17);
  assert.equal(stats.absentCount, 1);
  assert.equal(stats.onLeaveCount, 1);
  assert.equal(stats.presentPct, 89);
  assert.equal(stats.absentPct, 5);
  assert.equal(stats.onLeavePct, 5);

  // When reset to all absent
  const allAbsent = resetWorkersDailyAttendance(INITIAL_WORKERS);
  const absentStats = computeAttendanceBreakdown(allAbsent, 'full_day');
  assert.equal(absentStats.totalWorkers, 19);
  assert.equal(absentStats.presentCount, 0);
  assert.equal(absentStats.absentCount, 19);
  assert.equal(absentStats.onLeaveCount, 0);
  assert.equal(absentStats.presentPct, 0);
  assert.equal(absentStats.absentPct, 100);
  assert.equal(absentStats.onLeavePct, 0);

  // When all marked present
  const allPresent = INITIAL_WORKERS.map((w) => ({
    ...w,
    status: 'present' as const,
    morningStatus: 'present' as const,
    afternoonStatus: 'present' as const,
  }));
  const presentStats = computeAttendanceBreakdown(allPresent, 'full_day');
  assert.equal(presentStats.totalWorkers, 19);
  assert.equal(presentStats.presentCount, 19);
  assert.equal(presentStats.absentCount, 0);
  assert.equal(presentStats.onLeaveCount, 0);
  assert.equal(presentStats.presentPct, 100);
  assert.equal(presentStats.absentPct, 0);
  assert.equal(presentStats.onLeavePct, 0);
});
