import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Users,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Check,
  RotateCcw,
  FileText,
  HardHat,
  Award,
  Download,
  Camera,
  X,
  TrendingUp,
} from 'lucide-react';
import {
  HistoricalDmrRecord,
  getCalendarDaysForMonth,
  computeWeeklySummary,
  computeMonthlySummary,
  formatManHours,
} from '../utils/historicalDmrLogic';
import { ConfirmDialogConfig, createActionConfirmation } from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';

interface HistoricalDmrCalendarTabProps {
  records: HistoricalDmrRecord[];
  onArchiveTodayDmr: () => void;
  onRestoreDmrSnapshot: (record: HistoricalDmrRecord) => void;
  onDeleteRecord?: (id: string) => void;
  todayDateKey: string;
  projectName: string;
}

const WEEK_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEK_LABELS_LONG = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dateKeyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;

const startOfWeek = (d: Date) => {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
};

const addDays = (d: Date, n: number) => {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + n);
  return copy;
};

/** 4 weeks back, 4 weeks forward — swiped one week per screen. */
const buildWeekStrip = (anchor: Date) => {
  const first = addDays(startOfWeek(anchor), -28);
  return Array.from({ length: 9 }, (_, w) => ({
    index: w,
    days: Array.from({ length: 7 }, (_, i) => addDays(first, w * 7 + i)),
  }));
};

const monthChipLabel = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' });

const labelForDateKey = (key: string) => {
  const [y, m, d] = key.split('-').map((v) => parseInt(v, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
};

export const HistoricalDmrCalendarTab: React.FC<HistoricalDmrCalendarTabProps> = ({
  records,
  onArchiveTodayDmr,
  onRestoreDmrSnapshot,
  todayDateKey,
  projectName,
}) => {
  const [viewMode, setViewMode] = useState<'calendar' | 'analytics'>('calendar');

  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const [yearStr, monthStr] = todayDateKey.split('-');
    const year = parseInt(yearStr, 10) || 2026;
    const month = (parseInt(monthStr, 10) || 10) - 1;
    return new Date(year, month, 1);
  });

  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayDateKey);
  const [copiedText, setCopiedText] = useState(false);
  const [showFullDmrModal, setShowFullDmrModal] = useState<HistoricalDmrRecord | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(null);

  const weekStripRef = useRef<HTMLDivElement>(null);

  const currentYear = currentDate.getFullYear();
  const currentMonthIdx = currentDate.getMonth();
  const currentMonthKey = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
  const monthLabel = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const recordByDate = useMemo(() => {
    const map = new Map<string, HistoricalDmrRecord>();
    records.forEach((r) => map.set(r.dateKey, r));
    return map;
  }, [records]);

  const calendarCells = getCalendarDaysForMonth(currentYear, currentMonthIdx, records, todayDateKey);
  const monthlySummary = computeMonthlySummary(records, currentMonthKey);
  const weeklySummary = computeWeeklySummary(records, currentDate);
  const selectedRecord = recordByDate.get(selectedDateKey);

  const selectedDate = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map((v) => parseInt(v, 10));
    return new Date(y || currentYear, (m || currentMonthIdx + 1) - 1, d || 1);
  }, [selectedDateKey, currentYear, currentMonthIdx]);

  const weekStrip = useMemo(() => buildWeekStrip(selectedDate), [selectedDate]);
  const selectedWeekIndex = useMemo(() => {
    const target = dateKeyOf(startOfWeek(selectedDate));
    const found = weekStrip.find((w) => dateKeyOf(w.days[0]) === target);
    return found ? found.index : 4;
  }, [weekStrip, selectedDate]);

  useEffect(() => {
    const container = weekStripRef.current;
    if (!container) return;
    container.scrollTo({ left: selectedWeekIndex * container.clientWidth, behavior: 'auto' });
  }, [selectedWeekIndex]);

  const monthChips = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(currentYear, currentMonthIdx - 3 + i, 1);
      return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, date: d };
    });
  }, [currentYear, currentMonthIdx]);

  const todayRecord = recordByDate.get(todayDateKey);
  const crewOnSite = todayRecord?.totalPresent ?? 0;
  const recordedThisMonth = monthlySummary.totalWorkDays;

  const selectDate = (key: string) => {
    setSelectedDateKey(key);
    const [y, m] = key.split('-').map((v) => parseInt(v, 10));
    if (y && m && (y !== currentYear || m - 1 !== currentMonthIdx)) {
      setCurrentDate(new Date(y, m - 1, 1));
    }
  };

  const handlePrevMonth = () => setCurrentDate(new Date(currentYear, currentMonthIdx - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(currentYear, currentMonthIdx + 1, 1));

  const handleJumpToToday = () => {
    const [yearStr, monthStr] = todayDateKey.split('-');
    setCurrentDate(new Date(parseInt(yearStr, 10), parseInt(monthStr, 10) - 1, 1));
    setSelectedDateKey(todayDateKey);
  };

  const handleCopyReport = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  const handlePrintOrExport = (rec: HistoricalDmrRecord) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>ACDC DMR Summary - ${rec.dateFormatted}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #14181a; line-height: 1.5; }
          h1 { margin: 0 0 4px 0; font-size: 20px; }
          .sub { color: #5b666b; font-size: 13px; margin-bottom: 20px; }
          .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
          .kpi-card { border: 1px solid #e1e3dd; border-radius: 10px; padding: 12px; background: #f6f7f5; }
          .kpi-val { font-size: 18px; font-weight: bold; }
          .kpi-lbl { font-size: 11px; color: #5b666b; text-transform: uppercase; margin-top: 2px; }
          pre { background: #eef0eb; padding: 16px; border-radius: 10px; white-space: pre-wrap; font-size: 12px; font-family: monospace; border: 1px solid #e1e3dd; }
        </style>
      </head>
      <body>
        <h1>ACDC Facade &amp; Cladding Corp. — Daily Manpower &amp; Man-Hours Ledger</h1>
        <div class="sub">Project: ${rec.projectName} · Date: ${rec.dateFormatted} · Logged: ${rec.savedAt}</div>
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-val">${rec.totalPresent} Pax</div><div class="kpi-lbl">Total Headcount</div></div>
          <div class="kpi-card"><div class="kpi-val">${rec.totalManHours} hrs</div><div class="kpi-lbl">Man-Hours Worked</div></div>
          <div class="kpi-card"><div class="kpi-val">${rec.cumulativeSafeHours.toLocaleString()} hrs</div><div class="kpi-lbl">LTI-Free Safe Hours</div></div>
          <div class="kpi-card"><div class="kpi-val">${rec.safetyComplianceScore}</div><div class="kpi-lbl">Safety Compliance</div></div>
        </div>
        <h3>Official Daily Manpower Report Text</h3>
        <pre>${rec.reportText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
        <script>window.print();</script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const confirmArchiveToday = () =>
    setConfirmDialog(
      createActionConfirmation(
        "Archive today's DMR?",
        `Save today's live attendance and manpower hours (${todayDateKey}) into the calendar ledger?`,
        'Archive Snapshot',
        'primary',
        () => onArchiveTodayDmr()
      )
    );

  const segmentBase =
    'min-h-[36px] px-3 text-2xs font-semibold rounded-[9px] transition-colors cursor-pointer flex items-center gap-1.5';

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Page header — one compact band, no oversized title block */}
      <header className="rounded-field bg-field-surface border border-field-line shadow-field px-3 pt-3 pb-2.5 sm:px-4 sm:pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-field-accent truncate">
              Today · {crewOnSite} crew on site
            </p>
            <h2 className="font-display text-[17px] sm:text-xl font-extrabold text-field-ink leading-tight mt-0.5">
              DMR calendar
            </h2>
            <p className="text-2xs text-field-muted mt-0.5 truncate">
              {projectName} · Manila (PHT) · DOLE Rule 1050
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="tablist"
              aria-label="Calendar view"
              className="flex items-center gap-0.5 rounded-[11px] bg-field-sunk p-0.5"
              data-allow-when-locked="true"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'calendar'}
                onClick={() => setViewMode('calendar')}
                className={`${segmentBase} ${
                  viewMode === 'calendar'
                    ? 'bg-field-surface text-field-ink shadow-field'
                    : 'text-field-muted hover:text-field-ink'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Calendar</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'analytics'}
                onClick={() => setViewMode('analytics')}
                className={`${segmentBase} ${
                  viewMode === 'analytics'
                    ? 'bg-field-surface text-field-ink shadow-field'
                    : 'text-field-muted hover:text-field-ink'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Analytics</span>
              </button>
            </div>
          </div>
        </div>

        {/* Pinned shift bar: today's numbers, read without scrolling */}
        <div className="mt-2.5 grid grid-cols-3 divide-x divide-field-line rounded-[10px] bg-field-bg border border-field-line overflow-hidden sticky top-12 sm:top-14 z-20">
          {[
            {
              label: 'Month hours',
              value: formatManHours(monthlySummary.totalMonthlyManHours),
              hint: `${recordedThisMonth} days logged`,
            },
            {
              label: 'Avg crew',
              value: `${monthlySummary.averageDailyHeadcount}`,
              hint: `peak ${monthlySummary.peakDailyHeadcount} pax`,
            },
            {
              label: 'Safe hours',
              value: `${monthlySummary.cumulativeSafeHours.toLocaleString()}`,
              hint: 'LTI-free',
            },
          ].map((stat) => (
            <div key={stat.label} className="px-2.5 py-1.5 min-w-0">
              <span className="block text-2xs tracking-wide text-field-muted truncate">
                {stat.label}
              </span>
              <span className="block font-display text-sm font-extrabold tabular-nums text-field-ink leading-tight truncate">
                {stat.value}
              </span>
              <span className="block text-2xs text-field-muted truncate">{stat.hint}</span>
            </div>
          ))}
        </div>
      </header>

      {viewMode === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
          {/* Calendar column */}
          <div className="lg:col-span-7 space-y-3">
            <section
              aria-label="Week strip"
              className="rounded-field bg-field-surface border border-field-line shadow-field overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-1.5">
                <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-field-muted">
                  Week of{' '}
                  {weekStrip[selectedWeekIndex]?.days[0].toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
                <span className="text-2xs text-field-muted tabular-nums">
                  swipe · {weeklySummary.activeWorkDaysCount}/7 shifts
                </span>
              </div>

              <div ref={weekStripRef} className="week-snap flex overflow-x-auto px-2 pb-2.5" data-allow-when-locked="true">
                {weekStrip.map((week) => (
                  <div key={week.index} className="min-w-full snap-start px-1">
                    <div className="grid grid-cols-7 gap-1">
                      {week.days.map((day) => {
                        const key = dateKeyOf(day);
                        const rec = recordByDate.get(key);
                        const isSelected = key === selectedDateKey;
                        const isToday = key === todayDateKey;

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => selectDate(key)}
                            aria-pressed={isSelected}
                            data-date={key}
                            aria-label={`${day.toLocaleDateString('en-US', {
                              weekday: 'long',
                              month: 'long',
                              day: 'numeric',
                            })}${rec ? `, ${rec.totalPresent} pax, ${rec.totalManHours} man-hours` : ', no record'}`}
                            className={`h-11 rounded-[10px] flex flex-col items-center justify-center gap-0.5 border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-field-accent border-field-accent text-white'
                                : isToday
                                  ? 'bg-field-accent-weak border-field-accent/40 text-field-ink'
                                  : 'bg-field-bg border-transparent text-field-ink hover:border-field-line hover:bg-field-sunk'
                            }`}
                          >
                            <span
                              className={`text-[10px] font-semibold uppercase leading-none ${
                                isSelected ? 'text-white/80' : 'text-field-muted'
                              }`}
                            >
                              {WEEK_LABELS[day.getDay()]}
                            </span>
                            <span className="text-sm font-bold tabular-nums leading-none">
                              {day.getDate()}
                            </span>
                            <span
                              className={`h-1 w-1 rounded-full ${
                                rec
                                  ? isSelected
                                    ? 'bg-white'
                                    : 'bg-field-ok'
                                  : 'bg-transparent'
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section
              aria-label="Monthly calendar"
              className="rounded-field bg-field-surface border border-field-line shadow-field"
            >
              <div className="flex items-center justify-between gap-2 px-2.5 pt-2.5">
                <div className="flex items-center gap-1" data-allow-when-locked="true">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Previous month"
                    className="min-h-[36px] min-w-[36px] rounded-[9px] border border-field-line bg-field-surface hover:bg-field-sunk flex items-center justify-center text-field-ink transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <h3 className="font-display text-sm font-extrabold text-field-ink px-1 tabular-nums">
                    {monthLabel}
                  </h3>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Next month"
                    className="min-h-[36px] min-w-[36px] rounded-[9px] border border-field-line bg-field-surface hover:bg-field-sunk flex items-center justify-center text-field-ink transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleJumpToToday}
                    data-allow-when-locked="true"
                    className="min-h-[36px] px-2.5 rounded-[9px] border border-field-line bg-field-bg hover:bg-field-sunk text-2xs font-semibold text-field-ink transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={confirmArchiveToday}
                    data-testid="archive-today-dmr-btn"
                    aria-label="Snapshot today's DMR"
                    className="min-h-[36px] px-2.5 rounded-[9px] bg-field-accent hover:bg-field-accent-strong text-white text-2xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-field"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Snapshot</span>
                  </button>
                </div>
              </div>

              {/* Month chips — navigation folded into one scrollable row */}
              <div className="no-scrollbar flex gap-1 overflow-x-auto px-2.5 pt-2" data-allow-when-locked="true">
                {monthChips.map((chip) => {
                  const active = chip.key === currentMonthKey;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => setCurrentDate(new Date(chip.date))}
                      aria-pressed={active}
                      className={`shrink-0 min-h-[28px] px-2.5 rounded-full text-2xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-field-ink text-white border-field-ink'
                          : 'bg-field-surface text-field-muted border-field-line hover:text-field-ink hover:bg-field-sunk'
                      }`}
                    >
                      {monthChipLabel(chip.date)}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-7 gap-1 px-2 pt-2 text-center">
                {WEEK_LABELS_LONG.map((d) => (
                  <span
                    key={d}
                    className="text-[10px] font-bold uppercase tracking-wider text-field-muted"
                    aria-hidden="true"
                  >
                    {d.charAt(0)}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 px-2 pt-1 pb-2.5" data-allow-when-locked="true">
                {calendarCells.map((cell) => {
                  const isSelected = cell.dateKey === selectedDateKey;
                  const hasRecord = Boolean(cell.record);

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => selectDate(cell.dateKey)}
                      aria-pressed={isSelected}
                      data-date={cell.dateKey}
                      aria-label={`${labelForDateKey(cell.dateKey)}${hasRecord ? `, ${cell.record?.totalPresent} pax recorded` : ', no record'}`}
                      className={`relative h-10 sm:h-12 rounded-[9px] flex flex-col items-center justify-center gap-0.5 border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-field-accent border-field-accent text-white'
                          : !cell.isCurrentMonth
                            ? 'bg-transparent border-transparent text-field-muted/50'
                            : cell.isToday
                              ? 'bg-field-accent-weak border-field-accent/50 text-field-ink'
                              : hasRecord
                                ? 'bg-field-surface border-field-line text-field-ink hover:bg-field-sunk'
                                : 'bg-field-bg/60 border-transparent text-field-ink hover:bg-field-sunk'
                      }`}
                    >
                      <span className="text-xs font-semibold tabular-nums leading-none">
                        {cell.dayNumber}
                      </span>
                      <span
                        className={`h-1 w-1 rounded-full ${
                          hasRecord
                            ? isSelected
                              ? 'bg-white'
                              : 'bg-field-ok'
                            : 'bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                      {hasRecord && cell.record && cell.isCurrentMonth && (
                        <span
                          className={`hidden sm:block absolute bottom-0.5 text-[9px] font-bold tabular-nums leading-none ${
                            isSelected ? 'text-white/80' : 'text-field-muted'
                          }`}
                        >
                          {cell.record.totalPresent}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 px-3 py-1.5 border-t border-field-line text-[10px] text-field-muted">
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-field-ok" aria-hidden="true" />
                  Recorded
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-field-accent" aria-hidden="true" />
                  Selected
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-field-accent/40" aria-hidden="true" />
                  Today
                </span>
              </div>
            </section>
          </div>

          {/* Selected day */}
          <div className="lg:col-span-5">
            {selectedRecord ? (
              <div className="rounded-field bg-field-surface border border-field-line shadow-field lg:sticky lg:top-4">
                <div className="flex items-start justify-between gap-2 px-3 pt-3 pb-2 border-b border-field-line">
                  <div className="min-w-0">
                    <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-field-accent">
                      Selected shift
                    </p>
                    <h3 className="font-display text-[15px] font-extrabold text-field-ink leading-tight truncate">
                      {selectedRecord.dateFormatted}
                    </h3>
                    <p className="text-2xs text-field-muted truncate">
                      {selectedRecord.weather} · logged {selectedRecord.savedAt}
                    </p>
                  </div>
                  <span className="shrink-0 text-2xs font-bold text-field-ok bg-field-ok-weak border border-field-ok/20 px-2 py-1 rounded-[8px] tabular-nums">
                    {selectedRecord.safetyComplianceScore}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 px-3 py-2.5">
                  <div className="rounded-[10px] bg-field-bg border border-field-line px-2.5 py-1.5">
                    <span className="flex items-center gap-1 text-2xs uppercase text-field-muted">
                      <Users className="w-3 h-3" aria-hidden="true" /> Crew
                    </span>
                    <p className="font-display text-sm font-extrabold tabular-nums text-field-ink leading-tight">
                      {selectedRecord.totalPresent}/{selectedRecord.totalRoster} pax
                    </p>
                    <span className="text-2xs text-field-muted">
                      {selectedRecord.totalAbsent} absent
                    </span>
                  </div>
                  <div className="rounded-[10px] bg-field-bg border border-field-line px-2.5 py-1.5">
                    <span className="flex items-center gap-1 text-2xs uppercase text-field-muted">
                      <Clock className="w-3 h-3" aria-hidden="true" /> Man-hours
                    </span>
                    <p className="font-display text-sm font-extrabold tabular-nums text-field-ink leading-tight">
                      {selectedRecord.totalManHours} hrs
                    </p>
                    <span className="text-2xs text-field-muted">
                      {selectedRecord.standardHours}h std + {selectedRecord.overtimeHours}h OT
                    </span>
                  </div>
                </div>

                <div className="mx-3 mb-2.5 flex items-center justify-between gap-2 rounded-[10px] bg-field-ok-weak border border-field-ok/15 px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5 text-2xs font-semibold text-field-ok">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Cumulative safe hours
                  </span>
                  <span className="font-display text-sm font-extrabold tabular-nums text-field-ok">
                    {selectedRecord.cumulativeSafeHours.toLocaleString()}h
                  </span>
                </div>

                {selectedRecord.positionBreakdown && (
                  <div className="px-3 pb-2.5">
                    <p className="text-2xs font-semibold uppercase tracking-wide text-field-muted mb-1.5">
                      Trade deployment
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(selectedRecord.positionBreakdown)
                        .filter(([, count]) => count > 0)
                        .map(([pos, count]) => (
                          <span
                            key={pos}
                            className="inline-flex items-center gap-1 rounded-full bg-field-sunk px-2 py-0.5 text-2xs font-medium text-field-ink"
                          >
                            {pos}
                            <span className="font-bold tabular-nums">{count}</span>
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 px-3 pb-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyReport(selectedRecord.reportText)}
                    className="min-h-[40px] rounded-[9px] bg-field-ink hover:bg-black text-white text-2xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedText ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy DMR
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFullDmrModal(selectedRecord)}
                    className="min-h-[40px] rounded-[9px] border border-field-line bg-field-surface hover:bg-field-sunk text-field-ink text-2xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    View text
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintOrExport(selectedRecord)}
                    className="min-h-[40px] rounded-[9px] border border-field-line bg-field-surface hover:bg-field-sunk text-field-ink text-2xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDialog(
                        createActionConfirmation(
                          'Restore roster into live editor?',
                          `Load the ${selectedRecord.totalPresent} pax attendance snapshot from ${selectedRecord.dateFormatted} into your active editor?`,
                          'Restore Roster',
                          'warning',
                          () => onRestoreDmrSnapshot(selectedRecord)
                        )
                      )
                    }
                    className="min-h-[40px] rounded-[9px] border border-field-accent/30 bg-field-accent-weak hover:bg-[#f7e3da] text-field-accent-strong text-2xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Restore
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-field bg-field-surface border border-field-line shadow-field px-4 py-6 text-center">
                <CalendarIcon
                  className="w-8 h-8 text-field-muted/60 mx-auto"
                  aria-hidden="true"
                />
                <h4 className="font-display text-sm font-extrabold text-field-ink mt-2">
                  Nothing logged on{' '}
                  {selectedDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </h4>
                <p className="text-2xs text-field-muted mt-1 max-w-[34ch] mx-auto">
                  No snapshot archived for this date. Pick another day, or save today's live
                  attendance into the ledger.
                </p>
                <button
                  type="button"
                  onClick={confirmArchiveToday}
                  className="mt-3 min-h-[40px] px-3.5 rounded-[9px] bg-field-accent hover:bg-field-accent-strong text-white text-2xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  Snapshot today's DMR
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {viewMode === 'analytics' && (
        <div className="space-y-3 sm:space-y-4">
          <section
            aria-label="Weekly man-hours breakdown"
            className="rounded-field bg-field-surface border border-field-line shadow-field p-3 sm:p-4"
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-field-line">
              <div>
                <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-field-muted">
                  7-day workweek
                </p>
                <h3 className="font-display text-sm font-extrabold text-field-ink tabular-nums">
                  {weeklySummary.startDateKey} → {weeklySummary.endDateKey}
                </h3>
              </div>
              <span className="text-2xs text-field-muted text-right">
                {weeklySummary.activeWorkDaysCount}/7 shifts · avg{' '}
                <strong className="text-field-ink">{weeklySummary.averageDailyHeadcount}</strong> pax
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 items-end h-32 sm:h-40 pt-3 pb-2 border-b border-field-line">
              {weeklySummary.days.map((day) => {
                const heightPercent = Math.min(
                  100,
                  Math.max(6, (day.totalHours / 180) * 100)
                );
                const isCurrent = day.dateKey === todayDateKey;
                return (
                  <div
                    key={day.dateKey}
                    className="flex flex-col items-center justify-end h-full"
                  >
                    <span className="text-[10px] font-bold text-field-muted tabular-nums mb-1">
                      {day.totalHours > 0 ? `${day.totalHours}` : '0'}
                    </span>
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full max-w-[34px] rounded-t-[6px] transition-[height] ${
                        isCurrent
                          ? 'bg-field-accent'
                          : day.totalHours > 0
                            ? 'bg-field-ink/80'
                            : 'bg-field-sunk'
                      }`}
                      title={`${day.dayLabel} (${day.dateKey}): ${day.headcount} pax, ${day.totalHours} hrs`}
                    />
                    <span className="text-[10px] font-bold text-field-ink mt-1.5">
                      {day.dayLabel.charAt(0)}
                    </span>
                    <span className="text-[9px] text-field-muted tabular-nums">
                      {day.dayNumber}
                    </span>
                  </div>
                );
              })}
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5">
              {[
                { label: 'Regular', value: `${weeklySummary.totalRegularHours} hrs` },
                { label: 'Overtime', value: `${weeklySummary.totalOtHours} hrs` },
                { label: 'Week total', value: `${weeklySummary.totalWeeklyManHours} hrs`, accent: true },
                { label: 'Peak crew', value: `${weeklySummary.peakDailyHeadcount} pax` },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-[10px] bg-field-bg border border-field-line px-2.5 py-1.5">
                  <dt className="text-2xs uppercase text-field-muted">{kpi.label}</dt>
                  <dd
                    className={`font-display text-sm font-extrabold tabular-nums leading-tight ${
                      kpi.accent ? 'text-field-accent' : 'text-field-ink'
                    }`}
                  >
                    {kpi.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section
            aria-label="Monthly trade distribution and DOLE compliance"
            className="rounded-field bg-field-surface border border-field-line shadow-field p-3 sm:p-4"
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-field-line">
              <div>
                <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-field-muted">
                  Cumulative trade hours
                </p>
                <h3 className="font-display text-sm font-extrabold text-field-ink">{monthLabel}</h3>
              </div>
              <span className="text-2xs text-field-muted tabular-nums">
                Total {formatManHours(monthlySummary.totalMonthlyManHours)}
              </span>
            </div>

            <ul className="divide-y divide-field-line">
              {Object.entries(monthlySummary.tradeHours)
                .sort(([, a], [, b]) => b - a)
                .map(([trade, hours]) => {
                  const percentage =
                    monthlySummary.totalRegularHours > 0
                      ? Math.round((hours / monthlySummary.totalRegularHours) * 100)
                      : 0;
                  return (
                    <li key={trade} className="py-1.5 flex items-center gap-2">
                      <HardHat className="w-3.5 h-3.5 text-field-muted shrink-0" aria-hidden="true" />
                      <span className="text-2xs font-semibold text-field-ink truncate flex-1 min-w-0">
                        {trade}
                      </span>
                      <span className="h-1.5 w-16 bg-field-sunk rounded-full overflow-hidden shrink-0">
                        <span
                          className="block h-full bg-field-accent rounded-full"
                          style={{ width: `${percentage}%` }}
                        />
                      </span>
                      <span className="text-2xs font-bold text-field-ink tabular-nums w-12 text-right shrink-0">
                        {hours}h
                      </span>
                    </li>
                  );
                })}
            </ul>

            <div className="mt-2.5 rounded-[10px] bg-field-ink text-white px-3 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-2xs font-bold uppercase tracking-[0.14em] text-emerald-200 flex items-center gap-1">
                  <Award className="w-3 h-3" aria-hidden="true" /> DOLE Rule 1050
                </p>
                <p className="text-2xs text-slate-100 mt-0.5">
                  Zero lost-time incidents this month; exposure hours within BWC limits.
                </p>
              </div>
              <span className="font-display text-base font-extrabold tabular-nums shrink-0">
                {monthlySummary.cumulativeSafeHours.toLocaleString()}h
              </span>
            </div>
          </section>
        </div>
      )}

      {showFullDmrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Archived DMR report text"
          className="fixed inset-0 z-50 bg-field-ink/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowFullDmrModal(null)}
        >
          <div
            className="bg-field-surface rounded-t-[16px] sm:rounded-field w-full sm:max-w-2xl max-h-[85vh] flex flex-col shadow-field-lift border border-field-line"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-2.5 border-b border-field-line flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-field-accent">
                  Archived DMR
                </p>
                <h3 className="font-display text-sm font-extrabold text-field-ink truncate">
                  {showFullDmrModal.dateFormatted} · {showFullDmrModal.totalPresent} pax
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFullDmrModal(null)}
                aria-label="Close report"
                className="min-h-[36px] min-w-[36px] rounded-[9px] border border-field-line text-field-ink hover:bg-field-sunk flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="px-3 py-3 overflow-y-auto flex-1 bg-field-bg">
              <pre className="whitespace-pre-wrap font-mono text-2xs text-field-ink leading-relaxed">
                {showFullDmrModal.reportText}
              </pre>
            </div>

            <div className="px-3 py-2.5 pb-safe border-t border-field-line flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyReport(showFullDmrModal.reportText)}
                className="flex-1 min-h-[40px] rounded-[9px] bg-field-ink text-white text-2xs font-semibold flex items-center justify-center gap-1.5 hover:bg-black transition-colors cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                {copiedText ? 'Copied' : 'Copy DMR text'}
              </button>
              <button
                type="button"
                onClick={() => setShowFullDmrModal(null)}
                className="min-h-[40px] px-3 rounded-[9px] border border-field-line text-field-ink text-2xs font-semibold hover:bg-field-sunk transition-colors cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmActionModal dialog={confirmDialog} onCancel={() => setConfirmDialog(null)} />
    </div>
  );
};
