import {
  Worker,
  ActivitySection,
  DmrMetadata,
  SafetyChecklistItem,
  SafetyOfficerNote,
  formatManilaDmrDate,
  formatManilaTime,
  getManilaDateKey,
  computeTotalPresent,
  generateDmrReportText,
} from './dmrLogic';

export interface HistoricalDmrRecord {
  id: string; // e.g., "dmr-2026-10-31"
  dateKey: string; // "YYYY-MM-DD"
  dateFormatted: string; // e.g. "Oct.31,2026"
  projectName: string;
  weather: string;
  totalPresent: number;
  totalAbsent: number;
  totalRoster: number;
  standardHours: number; // totalPresent * 8 hrs
  overtimeHours: number; // overtime hours logged
  totalManHours: number; // standardHours + overtimeHours
  cumulativeSafeHours: number; // DOLE OSH LTI-free cumulative safe man-hours
  positionBreakdown: Record<string, number>;
  activitiesCount: number;
  safetyComplianceScore: string; // e.g. "7/7 Compliant"
  incidentCount: number; // DOLE Lost-Time Accidents (LTI)
  reportText: string;
  savedAt: string;
  notesCount: number;
  workersSnapshot?: Worker[];
}

export interface DailyHoursBreakdown {
  dateKey: string;
  dayLabel: string; // e.g. "Mon", "Tue", "Wed"
  dayNumber: number;
  headcount: number;
  regularHours: number;
  otHours: number;
  totalHours: number;
  hasRecord: boolean;
}

export interface WeeklyManHoursSummary {
  weekLabel: string; // e.g. "Week 44 (Oct 26 – Nov 01, 2026)"
  startDateKey: string;
  endDateKey: string;
  totalWeeklyManHours: number;
  totalRegularHours: number;
  totalOtHours: number;
  averageDailyHeadcount: number;
  peakDailyHeadcount: number;
  activeWorkDaysCount: number;
  days: DailyHoursBreakdown[];
}

export interface MonthlyManHoursSummary {
  monthKey: string; // e.g. "2026-10"
  monthLabel: string; // e.g. "October 2026"
  totalMonthlyManHours: number;
  totalRegularHours: number;
  totalOtHours: number;
  totalWorkDays: number;
  averageDailyHeadcount: number;
  peakDailyHeadcount: number;
  cumulativeSafeHours: number;
  zeroLtiDaysCount: number;
  tradeHours: Record<string, number>; // Trade -> total man-hours worked this month
  records: HistoricalDmrRecord[];
}

export interface CalendarDayCell {
  date: Date;
  dateKey: string; // YYYY-MM-DD
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  record?: HistoricalDmrRecord;
}

/**
 * Calculates standard regular hours (8h/worker) + OT hours and position distribution.
 */
export function calculateDailyManHours(
  workers: Worker[],
  overtimeHoursPerWorker: number = 0
): {
  presentCount: number;
  absentCount: number;
  regularHours: number;
  otHours: number;
  totalHours: number;
  positionCounts: Record<string, number>;
} {
  const presentWorkers = workers.filter((w) => w.status === 'present');
  const presentCount = presentWorkers.length;
  const absentCount = workers.length - presentCount;
  const regularHours = presentCount * 8;
  const otHours = presentCount * Math.max(0, overtimeHoursPerWorker);
  const totalHours = regularHours + otHours;

  const positionCounts: Record<string, number> = {};
  presentWorkers.forEach((w) => {
    positionCounts[w.position] = (positionCounts[w.position] || 0) + 1;
  });

  return {
    presentCount,
    absentCount,
    regularHours,
    otHours,
    totalHours,
    positionCounts,
  };
}

/**
 * Creates a rich HistoricalDmrRecord snapshot from the current active state.
 */
export function createHistoricalDmrSnapshot(params: {
  dateKey?: string;
  workers: Worker[];
  activities: ActivitySection[];
  metadata: DmrMetadata;
  safetyItems?: SafetyChecklistItem[];
  officerNotes?: SafetyOfficerNote[];
  incidentCount?: number;
  overtimeHours?: number;
  baseSafeHours?: number;
}): HistoricalDmrRecord {
  const now = new Date();
  const dateKey = params.dateKey || getManilaDateKey(now);
  const dateFormatted = params.metadata.dateFormatted || formatManilaDmrDate(now);

  const hoursCalc = calculateDailyManHours(
    params.workers,
    params.overtimeHours ? params.overtimeHours / Math.max(1, computeTotalPresent(params.workers)) : 0
  );

  const passedSafety = (params.safetyItems || []).filter((i) => i.status === 'pass').length;
  const totalSafety = (params.safetyItems || []).length;
  const safetyScore = totalSafety > 0 ? `${passedSafety}/${totalSafety} Compliant` : '100% Safe';

  const baseCumulative = params.baseSafeHours ?? 42800;
  const cumulativeSafeHours = baseCumulative + hoursCalc.totalHours;

  const reportText = generateDmrReportText(
    params.metadata,
    params.workers,
    params.activities,
    true,
    params.safetyItems,
    'full_day',
    params.officerNotes
  );

  return {
    id: `dmr-${dateKey}`,
    dateKey,
    dateFormatted,
    projectName: params.metadata.projectName,
    weather: params.metadata.weather,
    totalPresent: hoursCalc.presentCount,
    totalAbsent: hoursCalc.absentCount,
    totalRoster: params.workers.length,
    standardHours: hoursCalc.regularHours,
    overtimeHours: params.overtimeHours ?? 0,
    totalManHours: hoursCalc.totalHours + (params.overtimeHours ?? 0),
    cumulativeSafeHours,
    positionBreakdown: hoursCalc.positionCounts,
    activitiesCount: params.activities.length,
    safetyComplianceScore: safetyScore,
    incidentCount: params.incidentCount ?? 0,
    reportText,
    savedAt: `${formatManilaDmrDate(now)} ${formatManilaTime(now)} PHT`,
    notesCount: (params.officerNotes || []).length,
    workersSnapshot: params.workers,
  };
}

/**
 * Generates realistic seed historical DMR records for the ongoing month so the user
 * immediately experiences an interactive, populated calendar and hours dashboard!
 */
export function generateSeedHistoricalRecords(
  baseWorkers: Worker[],
  referenceDate: Date = new Date()
): HistoricalDmrRecord[] {
  const records: HistoricalDmrRecord[] = [];
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth(); // 0-indexed
  const currentDay = referenceDate.getDate();

  // Create baseline cumulative safe man-hours (DOLE OSH target)
  let runningSafeHours = 40200;

  // Generate records for every day of the month up to currentDay (or past 20-30 days)
  const daysToGenerate = Math.max(currentDay, 20);

  for (let d = 1; d <= daysToGenerate; d++) {
    const dayDate = new Date(refYear, refMonth, d);
    const dayOfWeek = dayDate.getDay(); // 0 is Sunday

    // Sunday is reduced maintenance or site rest day (3-5 Pax or 0 Pax)
    const isSunday = dayOfWeek === 0;
    const isSaturday = dayOfWeek === 6;

    let presentPax: number;
    let otHours: number;
    let weather = 'SUNNY DAY';

    if (isSunday) {
      presentPax = d % 2 === 0 ? 0 : 4; // alternate off and skeleton maintenance crew
      otHours = 0;
      weather = 'PARTLY CLOUDY';
    } else if (isSaturday) {
      presentPax = 16;
      otHours = 16; // 1 hr OT per worker
      weather = 'SUNNY DAY';
    } else {
      // Mon-Fri: 17 Pax or 16-17 Pax
      presentPax = d % 7 === 3 ? 16 : 17;
      otHours = d % 4 === 1 ? 34 : 0; // 2 hrs OT on critical installation days
      weather = d % 6 === 2 ? 'CLOUDY / LIGHT RAIN' : 'SUNNY DAY';
    }

    const regularHours = presentPax * 8;
    const totalDayHours = regularHours + otHours;
    runningSafeHours += totalDayHours;

    const monthStr = String(refMonth + 1).padStart(2, '0');
    const dayStr = String(d).padStart(2, '0');
    const dateKey = `${refYear}-${monthStr}-${dayStr}`;

    const monthShortNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const dateFormatted = `${monthShortNames[refMonth]}.${d},${refYear}`;

    // Position breakdown estimate based on present count
    const positionBreakdown: Record<string, number> = {
      Labor: Math.min(6, Math.max(1, Math.round(presentPax * 0.35))),
      Installer: Math.min(3, Math.max(1, Math.round(presentPax * 0.18))),
      Foreman: presentPax >= 4 ? 2 : 1,
      Welder: presentPax >= 6 ? 1 : 0,
      'Leadman/Installer': presentPax >= 4 ? 1 : 0,
      'Sealant Applicator': presentPax >= 8 ? 1 : 0,
      Warehouseman: presentPax >= 2 ? 1 : 0,
      'Safety Officer II': presentPax >= 2 ? 1 : 0,
      Supervisor: presentPax >= 2 ? 1 : 0,
      'Project In charge': presentPax >= 2 ? 1 : 0,
    };

    records.push({
      id: `dmr-${dateKey}`,
      dateKey,
      dateFormatted,
      projectName: '_VERTEX   CENTRAL',
      weather,
      totalPresent: presentPax,
      totalAbsent: Math.max(0, 17 - presentPax),
      totalRoster: 17,
      standardHours: regularHours,
      overtimeHours: otHours,
      totalManHours: totalDayHours,
      cumulativeSafeHours: runningSafeHours,
      positionBreakdown,
      activitiesCount: 9,
      safetyComplianceScore: '7/7 Compliant',
      incidentCount: 0,
      reportText: `Good Morning ACDC\n\nDaily Manpower Report (${dateFormatted})\nProject: _VERTEX CENTRAL\nTotal Present: ${presentPax} Pax · Total Hours: ${totalDayHours} hrs\nWeather: ${weather}\nStatus: Safe / Zero Incidents`,
      savedAt: `${dateFormatted} 05:00 PM PHT`,
      notesCount: 3,
    });
  }

  return records;
}

/**
 * Computes the Weekly Man-Hours Summary for the Monday-Sunday week containing referenceDate.
 */
export function computeWeeklySummary(
  records: HistoricalDmrRecord[],
  referenceDate: Date = new Date()
): WeeklyManHoursSummary {
  // Find Monday of the target week
  const date = new Date(referenceDate);
  const day = date.getDay();
  const diffToMonday = (day === 0 ? -6 : 1) - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);

  const days: DailyHoursBreakdown[] = [];
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  let totalWeeklyManHours = 0;
  let totalRegularHours = 0;
  let totalOtHours = 0;
  let headcountSum = 0;
  let peakDailyHeadcount = 0;
  let activeWorkDaysCount = 0;

  for (let i = 0; i < 7; i++) {
    const current = new Date(monday);
    current.setDate(monday.getDate() + i);

    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${d}`;

    const rec = records.find((r) => r.dateKey === dateKey);
    const headcount = rec ? rec.totalPresent : 0;
    const regHours = rec ? rec.standardHours : 0;
    const otH = rec ? rec.overtimeHours : 0;
    const totH = rec ? rec.totalManHours : 0;

    if (rec && headcount > 0) {
      activeWorkDaysCount += 1;
      headcountSum += headcount;
      if (headcount > peakDailyHeadcount) {
        peakDailyHeadcount = headcount;
      }
    }

    totalWeeklyManHours += totH;
    totalRegularHours += regHours;
    totalOtHours += otH;

    days.push({
      dateKey,
      dayLabel: dayNames[i],
      dayNumber: current.getDate(),
      headcount,
      regularHours: regHours,
      otHours: otH,
      totalHours: totH,
      hasRecord: Boolean(rec),
    });
  }

  const averageDailyHeadcount =
    activeWorkDaysCount > 0 ? Math.round((headcountSum / activeWorkDaysCount) * 10) / 10 : 0;

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const weekLabel = `${days[0].dateKey} to ${days[6].dateKey}`;

  return {
    weekLabel,
    startDateKey: days[0].dateKey,
    endDateKey: days[6].dateKey,
    totalWeeklyManHours,
    totalRegularHours,
    totalOtHours,
    averageDailyHeadcount,
    peakDailyHeadcount,
    activeWorkDaysCount,
    days,
  };
}

/**
 * Computes Monthly Man-Hours Summary for the specified monthKey (e.g. "2026-10").
 */
export function computeMonthlySummary(
  records: HistoricalDmrRecord[],
  monthKey: string // "YYYY-MM"
): MonthlyManHoursSummary {
  const monthRecords = records
    .filter((r) => r.dateKey.startsWith(monthKey))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1;
  const dateObj = new Date(year, monthIdx, 1);
  const monthLabel = dateObj.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  let totalMonthlyManHours = 0;
  let totalRegularHours = 0;
  let totalOtHours = 0;
  let headcountSum = 0;
  let peakDailyHeadcount = 0;
  let activeDays = 0;
  const tradeHours: Record<string, number> = {};

  monthRecords.forEach((r) => {
    totalMonthlyManHours += r.totalManHours;
    totalRegularHours += r.standardHours;
    totalOtHours += r.overtimeHours;
    if (r.totalPresent > 0) {
      activeDays += 1;
      headcountSum += r.totalPresent;
      if (r.totalPresent > peakDailyHeadcount) {
        peakDailyHeadcount = r.totalPresent;
      }
    }

    // Accumulate trade breakdown hours (standard 8h per worker of that trade)
    if (r.positionBreakdown) {
      Object.entries(r.positionBreakdown).forEach(([pos, count]) => {
        tradeHours[pos] = (tradeHours[pos] || 0) + count * 8;
      });
    }
  });

  const averageDailyHeadcount =
    activeDays > 0 ? Math.round((headcountSum / activeDays) * 10) / 10 : 0;

  const latestCumulativeSafe =
    monthRecords.length > 0
      ? monthRecords[monthRecords.length - 1].cumulativeSafeHours
      : 42800;

  const zeroLtiDaysCount = monthRecords.filter((r) => r.incidentCount === 0).length;

  return {
    monthKey,
    monthLabel,
    totalMonthlyManHours,
    totalRegularHours,
    totalOtHours,
    totalWorkDays: activeDays,
    averageDailyHeadcount,
    peakDailyHeadcount,
    cumulativeSafeHours: latestCumulativeSafe,
    zeroLtiDaysCount,
    tradeHours,
    records: monthRecords,
  };
}

/**
 * Returns grid of calendar day cells for a given month & year.
 */
export function getCalendarDaysForMonth(
  year: number,
  monthIndex: number, // 0-11
  records: HistoricalDmrRecord[],
  todayDateKey: string = getManilaDateKey()
): CalendarDayCell[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const lastDayOfMonth = new Date(year, monthIndex + 1, 0);

  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 is Sunday
  const daysInMonth = lastDayOfMonth.getDate();

  const cells: CalendarDayCell[] = [];

  // Previous month trailing days
  const prevMonthLastDay = new Date(year, monthIndex, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i;
    const prevDate = new Date(year, monthIndex - 1, dayNum);
    const mStr = String(prevDate.getMonth() + 1).padStart(2, '0');
    const dStr = String(dayNum).padStart(2, '0');
    const dateKey = `${prevDate.getFullYear()}-${mStr}-${dStr}`;
    const record = records.find((r) => r.dateKey === dateKey);

    cells.push({
      date: prevDate,
      dateKey,
      dayNumber: dayNum,
      isCurrentMonth: false,
      isToday: dateKey === todayDateKey,
      record,
    });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const currDate = new Date(year, monthIndex, d);
    const mStr = String(monthIndex + 1).padStart(2, '0');
    const dStr = String(d).padStart(2, '0');
    const dateKey = `${year}-${mStr}-${dStr}`;
    const record = records.find((r) => r.dateKey === dateKey);

    cells.push({
      date: currDate,
      dateKey,
      dayNumber: d,
      isCurrentMonth: true,
      isToday: dateKey === todayDateKey,
      record,
    });
  }

  // Next month leading days to complete the 35 or 42 cell grid
  const remainingCells = (7 - (cells.length % 7)) % 7;
  for (let nextDay = 1; nextDay <= remainingCells; nextDay++) {
    const nextDate = new Date(year, monthIndex + 1, nextDay);
    const mStr = String(nextDate.getMonth() + 1).padStart(2, '0');
    const dStr = String(nextDay).padStart(2, '0');
    const dateKey = `${nextDate.getFullYear()}-${mStr}-${dStr}`;
    const record = records.find((r) => r.dateKey === dateKey);

    cells.push({
      date: nextDate,
      dateKey,
      dayNumber: nextDay,
      isCurrentMonth: false,
      isToday: dateKey === todayDateKey,
      record,
    });
  }

  return cells;
}

/**
 * Formats man-hours with comma separators (e.g. 1,248 hrs).
 */
export function formatManHours(hours: number): string {
  return `${hours.toLocaleString()} hrs`;
}
