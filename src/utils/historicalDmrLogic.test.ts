import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyManHours,
  createHistoricalDmrSnapshot,
  generateSeedHistoricalRecords,
  computeWeeklySummary,
  computeMonthlySummary,
  getCalendarDaysForMonth,
  formatManHours,
} from './historicalDmrLogic.ts';
import {
  INITIAL_WORKERS,
  INITIAL_ACTIVITIES,
  INITIAL_DMR_METADATA,
  INITIAL_SAFETY_ITEMS,
  INITIAL_OFFICER_NOTES,
} from './dmrLogic.ts';

describe('historicalDmrLogic', () => {
  it('calculates standard 8-hour shift and overtime man-hours accurately', () => {
    // 17 workers present by default
    const result = calculateDailyManHours(INITIAL_WORKERS, 2); // 2 hrs OT per worker
    assert.equal(result.presentCount, 17);
    assert.equal(result.absentCount, 2); // 17 present, 2 off-duty standby
    assert.equal(result.regularHours, 17 * 8); // 136 hrs
    assert.equal(result.otHours, 17 * 2); // 34 hrs
    assert.equal(result.totalHours, 170); // 136 + 34
    assert.equal(result.positionCounts['Labor'], 6);
    assert.equal(result.positionCounts['Installer'], 2);
    assert.equal(result.positionCounts['Foreman'], 2);
  });

  it('creates a full historical snapshot with cumulative safe hours and report text', () => {
    const snapshot = createHistoricalDmrSnapshot({
      dateKey: '2026-10-31',
      workers: INITIAL_WORKERS,
      activities: INITIAL_ACTIVITIES,
      metadata: INITIAL_DMR_METADATA,
      safetyItems: INITIAL_SAFETY_ITEMS,
      officerNotes: INITIAL_OFFICER_NOTES,
      incidentCount: 0,
      baseSafeHours: 42800,
    });

    assert.equal(snapshot.dateKey, '2026-10-31');
    assert.equal(snapshot.totalPresent, 17);
    assert.equal(snapshot.standardHours, 136);
    assert.equal(snapshot.cumulativeSafeHours, 42800 + 136);
    assert.equal(snapshot.safetyComplianceScore, '7/7 Compliant');
    assert.equal(snapshot.incidentCount, 0);
    assert.ok(snapshot.reportText.includes('_VERTEX   CENTRAL'));
    assert.ok(snapshot.reportText.includes('17'));
  });

  it('generates seed historical records spanning multiple working days with zero LTIs', () => {
    const records = generateSeedHistoricalRecords(
      INITIAL_WORKERS,
      new Date(2026, 9, 31) // October 31, 2026
    );

    assert.ok(records.length >= 20);
    assert.ok(records.every((r) => r.incidentCount === 0));
    assert.ok(records.every((r) => r.totalManHours >= 0));
    assert.ok(records.some((r) => r.dateKey === '2026-10-31'));

    // Check increasing cumulative safe hours
    const firstHours = records[0].cumulativeSafeHours;
    const lastHours = records[records.length - 1].cumulativeSafeHours;
    assert.ok(lastHours > firstHours);
  });

  it('computes weekly man-hours summary with 7-day breakdown', () => {
    const records = generateSeedHistoricalRecords(
      INITIAL_WORKERS,
      new Date(2026, 9, 31)
    );
    const weekly = computeWeeklySummary(records, new Date(2026, 9, 31));

    assert.equal(weekly.days.length, 7);
    assert.ok(weekly.totalWeeklyManHours > 0);
    assert.ok(weekly.averageDailyHeadcount > 0);
    assert.ok(weekly.peakDailyHeadcount >= 16);
    assert.ok(weekly.activeWorkDaysCount >= 5);
  });

  it('computes monthly summary with trade hours and zero-LTI safety days', () => {
    const records = generateSeedHistoricalRecords(
      INITIAL_WORKERS,
      new Date(2026, 9, 31)
    );
    const monthly = computeMonthlySummary(records, '2026-10');

    assert.equal(monthly.monthKey, '2026-10');
    assert.ok(monthly.totalMonthlyManHours > 1000);
    assert.ok(monthly.totalWorkDays >= 20);
    assert.ok(monthly.averageDailyHeadcount >= 14);
    assert.ok(monthly.tradeHours['Labor'] > 0);
    assert.ok(monthly.tradeHours['Installer'] > 0);
    assert.equal(monthly.zeroLtiDaysCount, monthly.records.length);
  });

  it('builds calendar day cells for month grid including edge padding', () => {
    const records = generateSeedHistoricalRecords(
      INITIAL_WORKERS,
      new Date(2026, 9, 31)
    );
    // October 2026 (month 9)
    const cells = getCalendarDaysForMonth(2026, 9, records, '2026-10-31');

    assert.ok(cells.length === 35 || cells.length === 42);
    const oct31 = cells.find((c) => c.dateKey === '2026-10-31');
    assert.ok(oct31);
    assert.equal(oct31?.isCurrentMonth, true);
    assert.equal(oct31?.isToday, true);
    assert.ok(oct31?.record);
  });

  it('formats man-hours with comma separator', () => {
    assert.equal(formatManHours(1248), '1,248 hrs');
    assert.equal(formatManHours(45000), '45,000 hrs');
  });
});
