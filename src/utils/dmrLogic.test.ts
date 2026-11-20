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
  parseProfileTagList,
  type Worker,
  hydrateWorkerProfiles,
  createWorkerProfile,
  updateWorkerProfile,
  deleteWorkerProfile,
  resolvePersistedWorkers,
  getSequentialActivityCode,
  deleteActivityAndResequence,
  reorderActivitiesAndResequence,
  addActivityAndResequence,
  unassignWorkerFromActivity,
} from './dmrLogic';
import {
  SITE_WEATHER_LOCATIONS,
  mapWmoCodeToSiteWeather,
  formatLiveWeatherDmrString,
  fuseWeatherProviderReadings,
  mapMetNoSymbolToWmoCode,
  mapWttrCodeToWmoCode,
} from './weatherService';
import {
  generateSafetyChecklistFromActivities,
  resolvePersistedSafetyTargets,
} from './activitySafetyMapping';

test('initial worker roster matches exact 21 Pax NAME and DESIGNATION list from user request', () => {
  const counts = computePositionCounts(INITIAL_WORKERS);
  const total = computeTotalPresent(INITIAL_WORKERS);

  assert.equal(total, 21);
  assert.equal(counts['Project In charge'], 0);
  assert.equal(counts['Safety Officer II'], 2);
  assert.equal(counts['Supervisor'], 0);
  assert.equal(counts['Warehouseman'], 1);
  assert.equal(counts['Foreman'], 1);
  assert.equal(counts['Leadman/Installer'], 0);
  assert.equal(counts['Installer'], 3);
  assert.equal(counts['Welder'], 2);
  assert.equal(counts['Labor'], 8);
  assert.equal(counts['Skilled/Installer'], 0);
  assert.equal(counts['Sealant Applicator'], 4);
  assert.equal(counts['Skilled/Mason'], 0);
  assert.equal('Fitter' in counts, false);

  // Verify specific worker names & designations
  assert.equal(INITIAL_WORKERS[0].name, 'BOHOL BAZIL KEY');
  assert.equal(INITIAL_WORKERS[0].roleLabel, 'WAREHOUSEMAN');
  assert.equal(INITIAL_WORKERS[1].name, 'LINGON, RENIEL');
  assert.equal(INITIAL_WORKERS[1].roleLabel, 'FOREMAN FAÇADE');
  assert.equal(INITIAL_WORKERS[6].name, 'ricky,tolentino');
  assert.equal(INITIAL_WORKERS[6].position, 'Welder');
  assert.equal(INITIAL_WORKERS[6].roleLabel, 'WELDER');
  assert.equal(INITIAL_WORKERS[7].name, 'albert,baring');
  assert.equal(INITIAL_WORKERS[7].roleLabel, 'WELDER');
  assert.equal(INITIAL_WORKERS[20].name, 'ELMAR  ,ALTARIBA');
  assert.equal(INITIAL_WORKERS[20].roleLabel, 'sealant applicator');
});

test('toggling a worker attendance updates position counts and total manpower accurately', () => {
  const updatedWorkers = INITIAL_WORKERS.map((w) =>
    w.id === 'w-michael' ? { ...w, status: 'absent' as const } : w
  );

  const counts = computePositionCounts(updatedWorkers);
  const total = computeTotalPresent(updatedWorkers);

  assert.equal(total, 20);
  assert.equal(counts['Labor'], 7);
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
  assert.ok(text.includes('*ACDC- ADMIN = 21 Pax*'));
  assert.ok(text.includes('A) Acp cladding installation @ front elevation T&b'));
  assert.ok(text.includes('B) Acp cover installation for interior flashing 33rd & 34th flr - 2 groups'));
  assert.ok(text.includes('1. ricky,tolentino - WELDER'));
  assert.ok(text.includes('2. albert,baring - WELDER'));
  assert.ok(text.includes('*Welder*:2'));
  assert.ok(!text.includes('*Fitter*:'));
  assert.ok(text.includes('1. Marwin,cagigas - installer/facade'));
  assert.ok(text.includes('2. DINO,PITOGO - LABOR/façade'));
  assert.ok(text.includes('Total Manpower ACDC = 21 PAX'));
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
  assert.equal(stats.totalWorkers, 21);
  assert.equal(stats.presentCount, 21);
  assert.equal(stats.absentCount, 0);
  assert.equal(stats.onLeaveCount, 0);
  assert.equal(stats.presentPct, 100);
  assert.equal(stats.absentPct, 0);
  assert.equal(stats.onLeavePct, 0);

  // When reset to all absent
  const allAbsent = resetWorkersDailyAttendance(INITIAL_WORKERS);
  const absentStats = computeAttendanceBreakdown(allAbsent, 'full_day');
  assert.equal(absentStats.totalWorkers, 21);
  assert.equal(absentStats.presentCount, 0);
  assert.equal(absentStats.absentCount, 21);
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
  assert.equal(presentStats.totalWorkers, 21);
  assert.equal(presentStats.presentCount, 21);
  assert.equal(presentStats.absentCount, 0);
  assert.equal(presentStats.onLeaveCount, 0);
  assert.equal(presentStats.presentPct, 100);
  assert.equal(presentStats.absentPct, 0);
  assert.equal(presentStats.onLeavePct, 0);
});

test('mapWmoCodeToSiteWeather and formatLiveWeatherDmrString map WMO codes and temperature accurately', () => {
  const sunny = mapWmoCodeToSiteWeather(0, 32.4);
  assert.equal(sunny.conditionLabel, 'SUNNY DAY');
  assert.equal(sunny.conditionShort, 'Sunny');
  assert.equal(sunny.formattedWithTemp, 'SUNNY DAY (32°C)');

  const partlyCloudy = mapWmoCodeToSiteWeather(2, 29.8);
  assert.equal(partlyCloudy.conditionLabel, 'PARTLY CLOUDY');
  assert.equal(partlyCloudy.conditionShort, 'Partly Cloudy');
  assert.equal(partlyCloudy.formattedWithTemp, 'PARTLY CLOUDY (30°C)');

  const lightRain = mapWmoCodeToSiteWeather(61, 26.1);
  assert.equal(lightRain.conditionLabel, 'LIGHT RAIN');
  assert.equal(lightRain.conditionShort, 'Light Rain');
  assert.equal(lightRain.formattedWithTemp, 'LIGHT RAIN (26°C)');

  const heavyRain = mapWmoCodeToSiteWeather(95, 25);
  assert.equal(heavyRain.conditionLabel, 'HEAVY RAIN');
  assert.equal(heavyRain.conditionShort, 'Heavy Rain');

  assert.equal(
    formatLiveWeatherDmrString({ conditionLabel: 'SUNNY DAY', temperatureC: 31 }, true),
    'SUNNY DAY (31°C)'
  );
  assert.equal(
    formatLiveWeatherDmrString({ conditionLabel: 'SUNNY DAY', temperatureC: 31 }, false),
    'SUNNY DAY'
  );
});

test('worker profiles support creating, editing, deleting, and hydrating Name, Position, and skills (normalizing legacy Fitter to Welder)', () => {
  const tags = parseProfileTagList('ACP Cladding, Gondola Operation, acp cladding ,  ');
  assert.deepEqual(tags, ['ACP Cladding', 'Gondola Operation']);

  const newWorker = createWorkerProfile(
    {
      name: '  Jerome Santos  ',
      position: 'Installer',
      roleLabel: 'installer',
      activityCode: 'B',
      subGroup: 1,
      skills: 'ACP Cladding Installation, Gondola Operation',
    },
    'w-jerome'
  );

  assert.equal(newWorker.id, 'w-jerome');
  assert.equal(newWorker.name, 'Jerome Santos');
  assert.equal(newWorker.position, 'Installer');
  assert.deepEqual(newWorker.skills, [
    'ACP Cladding Installation',
    'Gondola Operation',
  ]);

  const rosterWithNew = [...INITIAL_WORKERS, newWorker];
  assert.equal(rosterWithNew.length, 22);

  const updatedRoster = updateWorkerProfile(rosterWithNew, {
    ...newWorker,
    position: 'Leadman/Installer',
    skills: ['ACP Cladding Installation', 'Gondola Operation', 'Crew Supervision & Layout'],
  });
  const foundUpdated = updatedRoster.find((w) => w.id === 'w-jerome');
  assert.equal(foundUpdated?.position, 'Leadman/Installer');
  assert.equal(foundUpdated?.skills?.length, 3);

  const afterDelete = deleteWorkerProfile(updatedRoster, 'w-jerome');
  assert.equal(afterDelete.length, 21);
  assert.equal(afterDelete.some((w) => w.id === 'w-jerome'), false);

  // Hydrating legacy workers without skills populates defaults from INITIAL_WORKERS and normalizes Fitter -> Welder
  const legacyWorkers: Worker[] = INITIAL_WORKERS.map((w) =>
    w.id === 'w-ricky'
      ? ({ ...w, position: 'Fitter' as unknown as Worker['position'], roleLabel: 'FITTER', skills: undefined })
      : { ...w, skills: undefined }
  );
  const hydrated = hydrateWorkerProfiles(legacyWorkers);
  const alex = hydrated.find((w) => w.id === 'w-alex');
  const ricky = hydrated.find((w) => w.id === 'w-ricky');
  assert.ok((alex?.skills?.length || 0) > 0);
  assert.equal(ricky?.position, 'Welder');
  assert.equal(ricky?.roleLabel, 'WELDER');
});

test('removed Daily Safety Targets are permanently excluded across days and activity syncs, and updated worker details persist', () => {
  // 1. Initial boot generates targets from INITIAL_ACTIVITIES + INITIAL_SAFETY_ITEMS
  const initialTargets = resolvePersistedSafetyTargets({
    savedItems: null,
    deletedIds: [],
    activities: INITIAL_ACTIVITIES,
    workers: INITIAL_WORKERS,
    fallbackInitialItems: INITIAL_SAFETY_ITEMS,
  });

  assert.ok(initialTargets.some((t) => t.id === 'act-safe-a-auto-heights'));
  assert.ok(initialTargets.some((t) => t.id === 'sc-1'));

  // 2. User removes 'act-safe-a-auto-heights' and 'sc-1'
  const deletedIds = ['act-safe-a-auto-heights', 'sc-1'];
  const remainingSaved = initialTargets.filter(
    (t) => !deletedIds.includes(t.id)
  );

  // 3. On next day / reload, resolvePersistedSafetyTargets returns exact saved list without re-adding deleted items
  const nextDayTargets = resolvePersistedSafetyTargets({
    savedItems: remainingSaved,
    deletedIds,
    activities: INITIAL_ACTIVITIES,
    workers: INITIAL_WORKERS,
    fallbackInitialItems: INITIAL_SAFETY_ITEMS,
  });

  assert.equal(
    nextDayTargets.some((t) => t.id === 'act-safe-a-auto-heights'),
    false
  );
  assert.equal(nextDayTargets.some((t) => t.id === 'sc-1'), false);
  assert.equal(nextDayTargets.length, remainingSaved.length);

  // 4. Even when syncing with activities, deletedIds prevents 'act-safe-a-auto-heights' and 'sc-1' from coming back
  const syncedTargets = generateSafetyChecklistFromActivities(
    INITIAL_ACTIVITIES,
    INITIAL_WORKERS,
    nextDayTargets,
    deletedIds
  );
  assert.equal(
    syncedTargets.some((t) => t.id === 'act-safe-a-auto-heights'),
    false
  );
  assert.equal(syncedTargets.some((t) => t.id === 'sc-1'), false);

  // 5. Updating, adding, and deleting worker details persists across hydration/reloads/days via resolvePersistedWorkers
  const editedWorkers = updateWorkerProfile(INITIAL_WORKERS, {
    ...INITIAL_WORKERS[0],
    name: 'BOHOL BAZIL KEY UPDATED',
    position: 'Supervisor',
    roleLabel: 'SUPERVISOR FAÇADE',
    status: 'absent',
    skills: ['Custom Façade Supervision'],
  });
  const afterRemoveSecond = deleteWorkerProfile(editedWorkers, INITIAL_WORKERS[1].id);
  const addedWorker = createWorkerProfile(
    {
      name: 'CARLO, BACALSO',
      position: 'Installer',
      roleLabel: 'installer/facade',
      activityCode: 'A',
      subGroup: 1,
    },
    'w-carlo-custom'
  );
  const savedCustomRoster = [...afterRemoveSecond, addedWorker];

  const resolvedNextDay = resolvePersistedWorkers(savedCustomRoster, INITIAL_WORKERS);
  assert.equal(resolvedNextDay.length, 21); // 21 - 1 removed + 1 added = 21
  assert.equal(resolvedNextDay[0].name, 'BOHOL BAZIL KEY UPDATED');
  assert.equal(resolvedNextDay[0].roleLabel, 'SUPERVISOR FAÇADE');
  assert.equal(resolvedNextDay[0].status, 'absent');
  assert.equal(resolvedNextDay.some((w) => w.id === INITIAL_WORKERS[1].id), false);
  assert.equal(resolvedNextDay.some((w) => w.id === 'w-carlo-custom' && w.name === 'CARLO, BACALSO'), true);
});

test('deleting an activity automatically re-letters remaining activities and moves workers without collision', () => {
  assert.equal(getSequentialActivityCode(0), 'A');
  assert.equal(getSequentialActivityCode(8), 'I');
  assert.equal(getSequentialActivityCode(25), 'Z');
  assert.equal(getSequentialActivityCode(26), 'AA');

  const safetyWithCodes = INITIAL_SAFETY_ITEMS.map((item, idx) =>
    idx === 0 ? { ...item, activityCode: 'D' } : idx === 1 ? { ...item, activityCode: 'C' } : item
  );

  // Original C workers & original D workers
  const origCWorkerIds = INITIAL_WORKERS.filter((w) => w.activityCode === 'C').map((w) => w.id);
  const origDWorkerIds = INITIAL_WORKERS.filter((w) => w.activityCode === 'D').map((w) => w.id);
  assert.ok(origCWorkerIds.length > 0);
  assert.ok(origDWorkerIds.length > 0);

  const deleted = deleteActivityAndResequence({
    activities: INITIAL_ACTIVITIES,
    workers: INITIAL_WORKERS,
    safetyItems: safetyWithCodes,
    codeToDelete: 'C',
  });

  // Remaining activities should be sequentially A..H (8 items), with old D now labeled C
  assert.deepEqual(
    deleted.activities.map((a) => a.code),
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  );
  assert.equal(deleted.activities[2].title, INITIAL_ACTIVITIES[3].title); // Old D title is now at C

  // Old D workers moved to C, old C workers moved safely to fallback A (no collision with old D!)
  for (const id of origDWorkerIds) {
    assert.equal(deleted.workers.find((w) => w.id === id)?.activityCode, 'C');
  }
  for (const id of origCWorkerIds) {
    assert.equal(deleted.workers.find((w) => w.id === id)?.activityCode, 'A');
  }

  // Safety item on D remapped to C, deleted C safety item cleared
  assert.equal(deleted.safetyItems[0].activityCode, 'C');
  assert.equal(deleted.safetyItems[1].activityCode, undefined);
});

test('reordering and adding activities automatically re-letters codes and keeps workers attached to moved activities', () => {
  const origAWorkerIds = INITIAL_WORKERS.filter((w) => w.activityCode === 'A').map((w) => w.id);
  const origBWorkerIds = INITIAL_WORKERS.filter((w) => w.activityCode === 'B').map((w) => w.id);

  // Drag Activity A (index 0) down to index 2 (C)
  const reordered = reorderActivitiesAndResequence({
    activities: INITIAL_ACTIVITIES,
    workers: INITIAL_WORKERS,
    safetyItems: INITIAL_SAFETY_ITEMS,
    fromIndex: 0,
    toIndex: 2,
  });

  assert.deepEqual(
    reordered.activities.map((a) => a.code),
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']
  );
  // Original A title is now at index 2 (code C), original B title is now at index 0 (code A)
  assert.equal(reordered.activities[2].title, INITIAL_ACTIVITIES[0].title);
  assert.equal(reordered.activities[0].title, INITIAL_ACTIVITIES[1].title);

  // Workers follow their activity to its new letter code
  for (const id of origAWorkerIds) {
    assert.equal(reordered.workers.find((w) => w.id === id)?.activityCode, 'C');
  }
  for (const id of origBWorkerIds) {
    assert.equal(reordered.workers.find((w) => w.id === id)?.activityCode, 'A');
  }

  // Adding a new activity assigns sequential code 'J'
  const added = addActivityAndResequence(INITIAL_ACTIVITIES, {
    punctuation: ')',
    title: 'Sealant touch-up @ rooftop',
    hasSubGroups: false,
  });
  assert.equal(added.length, 10);
  assert.equal(added[9].code, 'J');
});

test('unassigning a worker removes their activity task cleanly while preserving manpower counts and persisting across activity changes', () => {
  const worker = INITIAL_WORKERS.find((w) => w.id === 'w-ricky')!;
  assert.equal(worker.activityCode, 'B');

  const unassigned = unassignWorkerFromActivity(worker);
  assert.equal(unassigned.activityCode, '');
  assert.equal(unassigned.status, 'present');
  assert.equal(unassigned.name, worker.name);

  // Creating a worker explicitly with no task preserves empty string ''
  const newNoTask = createWorkerProfile(
    {
      name: 'Unassigned Crew',
      position: 'Labor',
      activityCode: '',
    },
    'w-no-task'
  );
  assert.equal(newNoTask.activityCode, '');

  const workersWithUnassigned = INITIAL_WORKERS.map((w) =>
    w.id === 'w-ricky' ? unassigned : w
  );

  // Total present manpower & position counts remain accurate
  assert.equal(computeTotalPresent(workersWithUnassigned), 21);
  assert.equal(computePositionCounts(workersWithUnassigned)['Welder'], 2);

  // DMR report omits unassigned worker from activity lists while keeping total manpower 21
  const dmrText = generateDmrReportText(
    INITIAL_DMR_METADATA,
    workersWithUnassigned,
    INITIAL_ACTIVITIES
  );
  assert.ok(!dmrText.includes('ricky,tolentino - WELDER'));
  assert.ok(dmrText.includes('Total Manpower ACDC = 21 PAX'));

  // Deleting or reordering activities keeps unassigned workers unassigned ('')
  const afterDelete = deleteActivityAndResequence({
    activities: INITIAL_ACTIVITIES,
    workers: workersWithUnassigned,
    codeToDelete: 'C',
  });
  assert.equal(
    afterDelete.workers.find((w) => w.id === 'w-ricky')?.activityCode,
    ''
  );

  const afterReorder = reorderActivitiesAndResequence({
    activities: INITIAL_ACTIVITIES,
    workers: INITIAL_WORKERS.map((w) =>
      w.id === 'w-ricky' ? unassigned : w
    ),
    fromIndex: 0,
    toIndex: 2,
  });
  assert.equal(
    afterReorder.workers.find((w) => w.id === 'w-ricky')?.activityCode,
    ''
  );
});

test('multi-source weather fusion combines Open-Meteo, MET Norway, and station obs accurately', () => {
  assert.equal(SITE_WEATHER_LOCATIONS[0].id, 'cebu-vertex');
  assert.equal(SITE_WEATHER_LOCATIONS[0].latitude, 10.3186);
  assert.equal(SITE_WEATHER_LOCATIONS[0].longitude, 123.9022);

  assert.equal(mapMetNoSymbolToWmoCode('rain'), 61);
  assert.equal(mapMetNoSymbolToWmoCode('heavyrainandthunder'), 95);
  assert.equal(mapMetNoSymbolToWmoCode('partlycloudy_day'), 2);
  assert.equal(mapWttrCodeToWmoCode('116'), 2);
  assert.equal(mapWttrCodeToWmoCode('302'), 65);

  // Night clear sky should report Clear / CLEAR SKY rather than Sunny Day
  const nightClear = mapWmoCodeToSiteWeather(0, 27.6, { isDay: false });
  assert.equal(nightClear.conditionShort, 'Clear');
  assert.equal(nightClear.conditionLabel, 'CLEAR SKY');
  assert.equal(nightClear.formattedWithTemp, 'CLEAR SKY (28°C)');

  // Measurable precipitation refines condition to Light Rain even if WMO lagged
  const drizzleOverride = mapWmoCodeToSiteWeather(2, 26.2, {
    isDay: true,
    precipitationMm: 0.4,
    cloudCoverPercent: 60,
  });
  assert.equal(drizzleOverride.conditionShort, 'Light Rain');
  assert.equal(drizzleOverride.conditionLabel, 'LIGHT RAIN');

  // Fuse 3 live sources for Cebu Vertex Central
  const fused = fuseWeatherProviderReadings(
    [
      {
        provider: 'Open-Meteo',
        temperatureC: 27.8,
        feelsLikeC: 31.6,
        humidityPercent: 77,
        windSpeedKmh: 13.1,
        windGustsKmh: 28.1,
        cloudCoverPercent: 0,
        precipitationMm: 0,
        rainChancePercent: 34,
        tempHighC: 31,
        tempLowC: 26.2,
        wmoCode: 0,
        isDay: true,
      },
      {
        provider: 'MET Norway',
        temperatureC: 28.0,
        humidityPercent: 72,
        windSpeedKmh: 22,
        cloudCoverPercent: 20,
        precipitationMm: 0,
        wmoCode: 1,
      },
      {
        provider: 'Station Obs',
        temperatureC: 27,
        feelsLikeC: 29,
        humidityPercent: 76,
        windSpeedKmh: 10,
        cloudCoverPercent: 47,
        precipitationMm: 0,
        wmoCode: 2,
        stationLabel: 'Subandaku, Cebu City',
      },
    ],
    SITE_WEATHER_LOCATIONS[0]
  );

  assert.equal(fused.temperatureC, 28); // Median of [27, 27.8, 28.0] = 27.8 -> 28
  assert.equal(fused.feelsLikeC, 30); // Median of [29, 31.6] = 30.3 -> 30
  assert.equal(fused.humidityPercent, 76); // Median of [72, 76, 77]
  assert.equal(fused.windGustsKmh, 28);
  assert.equal(fused.rainChancePercent, 34);
  assert.equal(fused.tempHighC, 31);
  assert.equal(fused.tempLowC, 26);
  assert.equal(fused.conditionShort, 'Partly Cloudy');
  assert.equal(fused.conditionLabel, 'PARTLY CLOUDY');
  assert.deepEqual(fused.providers, ['Open-Meteo', 'MET Norway', 'Station Obs']);
  assert.equal(fused.source, 'live_api');
});

