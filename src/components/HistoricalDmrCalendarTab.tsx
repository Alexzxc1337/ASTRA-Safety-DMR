import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Users,
  ShieldCheck,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Check,
  RotateCcw,
  FileText,
  HardHat,
  Award,
  Layers,
  ArrowRight,
  Download,
} from 'lucide-react';
import {
  HistoricalDmrRecord,
  WeeklyManHoursSummary,
  MonthlyManHoursSummary,
  CalendarDayCell,
  getCalendarDaysForMonth,
  computeWeeklySummary,
  computeMonthlySummary,
  formatManHours,
} from '../utils/historicalDmrLogic';
import { Worker } from '../utils/dmrLogic';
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

export const HistoricalDmrCalendarTab: React.FC<HistoricalDmrCalendarTabProps> = ({
  records,
  onArchiveTodayDmr,
  onRestoreDmrSnapshot,
  todayDateKey,
  projectName,
}) => {
  const [viewMode, setViewMode] = useState<'calendar' | 'analytics'>('calendar');

  // Month navigation: default to today or October 2026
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

  const currentYear = currentDate.getFullYear();
  const currentMonthIdx = currentDate.getMonth();
  const currentMonthKey = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;

  const monthLabel = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const calendarCells = getCalendarDaysForMonth(
    currentYear,
    currentMonthIdx,
    records,
    todayDateKey
  );

  const selectedRecord = records.find((r) => r.dateKey === selectedDateKey);

  const monthlySummary = computeMonthlySummary(records, currentMonthKey);
  const weeklySummary = computeWeeklySummary(records, currentDate);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonthIdx - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonthIdx + 1, 1));
  };

  const handleJumpToToday = () => {
    const [yearStr, monthStr] = todayDateKey.split('-');
    const year = parseInt(yearStr, 10) || 2026;
    const month = (parseInt(monthStr, 10) || 10) - 1;
    setCurrentDate(new Date(year, month, 1));
    setSelectedDateKey(todayDateKey);
  };

  const handleCopyReport = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2500);
    }
  };

  // Export clean summary view for printing or PDF save
  const handlePrintOrExport = (rec: HistoricalDmrRecord) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>ACDC DMR Summary - ${rec.dateFormatted}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #0f172a; line-height: 1.5; }
          h1 { margin: 0 0 4px 0; font-size: 20px; color: #0f172a; }
          .sub { color: #64748b; font-size: 13px; margin-bottom: 20px; }
          .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
          .kpi-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc; }
          .kpi-val { font-size: 18px; font-weight: bold; color: #0f172a; }
          .kpi-lbl { font-size: 11px; color: #64748b; text-transform: uppercase; margin-top: 2px; }
          pre { background: #f1f5f9; padding: 16px; border-radius: 8px; white-space: pre-wrap; font-size: 12px; font-family: monospace; border: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <h1>ACDC Facade & Cladding Corp. — Daily Manpower & Man-Hours Ledger</h1>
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

  return (
    <div className="space-y-6">
      {/* Header and View Mode Switcher */}
      <section
        aria-label="Historical DMR and Man-Hours Navigation"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                DOLE Rule 1050 Compliant
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {projectName} · Manila Time (PHT)
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
              Historical DMR Calendar & Man-Hours Ledger
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="archive-today-dmr-btn"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    "Archive Today's DMR?",
                    `Save today's live worker attendance and manpower hours (${todayDateKey}) into the historical calendar ledger?`,
                    'Archive Snapshot',
                    'primary',
                    () => onArchiveTodayDmr()
                  )
                )
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <CalendarIcon className="w-4 h-4 shrink-0" />
              <span>Snapshot Today's DMR</span>
            </button>

            {/* Segmented Control */}
            <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Calendar & Records
              </button>
              <button
                type="button"
                onClick={() => setViewMode('analytics')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'analytics'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Weekly/Monthly Analytics
              </button>
            </div>
          </div>
        </div>

        {/* Top KPI Summary Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Month Man-Hours
            </span>
            <div className="mt-2">
              <span className="text-xl sm:text-2xl font-black tabular-nums text-slate-900">
                {formatManHours(monthlySummary.totalMonthlyManHours)}
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {monthlySummary.totalWorkDays} Working Days ({monthLabel})
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              Avg Daily Crew
            </span>
            <div className="mt-2">
              <span className="text-xl sm:text-2xl font-black tabular-nums text-slate-900">
                {monthlySummary.averageDailyHeadcount} Pax
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Peak: {monthlySummary.peakDailyHeadcount} Pax On-Site
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-emerald-600" />
              LTI-Free Safe Hours
            </span>
            <div className="mt-2">
              <span className="text-xl sm:text-2xl font-black tabular-nums text-emerald-700">
                {monthlySummary.cumulativeSafeHours.toLocaleString()}
              </span>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">
                0 Lost-Time Incidents
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
              Weekly Output
            </span>
            <div className="mt-2">
              <span className="text-xl sm:text-2xl font-black tabular-nums text-slate-900">
                {weeklySummary.totalWeeklyManHours} hrs
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {weeklySummary.totalOtHours > 0
                  ? `Incl. ${weeklySummary.totalOtHours}h Overtime`
                  : 'Standard 8h Shifts'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* VIEW 1: Interactive Calendar & Selected Record Details */}
      {viewMode === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Calendar Grid (7 cols on lg) */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            {/* Calendar Controls */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous Month"
                  className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center transition-colors text-slate-700 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {monthLabel}
                </h3>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next Month"
                  className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center transition-colors text-slate-700 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleJumpToToday}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Today
              </button>
            </div>

            {/* Weekday Labels */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-400 uppercase tracking-wider py-1 border-b border-slate-100">
              <span>Sun</span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>

            {/* Day Cells Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {calendarCells.map((cell) => {
                const isSelected = cell.dateKey === selectedDateKey;
                const hasRecord = Boolean(cell.record);

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    className={`min-h-[64px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-xl text-left border flex flex-col justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20 shadow-xs'
                        : cell.isToday
                        ? 'border-blue-400 bg-blue-50/30'
                        : cell.isCurrentMonth
                        ? 'border-slate-100 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        : 'border-transparent bg-slate-50/40 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold ${
                          cell.isToday
                            ? 'text-blue-700 bg-blue-100 rounded-full w-5 h-5 flex items-center justify-center text-[10px]'
                            : cell.isCurrentMonth
                            ? 'text-slate-800'
                            : 'text-slate-400'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {hasRecord && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      )}
                    </div>

                    {hasRecord && cell.record ? (
                      <div className="mt-1 space-y-0.5">
                        <div className="text-[10px] sm:text-xs font-black tabular-nums text-slate-800 leading-tight">
                          {cell.record.totalPresent} Pax
                        </div>
                        <div className="text-[9px] sm:text-[10px] tabular-nums font-semibold text-slate-500 leading-none">
                          {cell.record.totalManHours}h
                        </div>
                      </div>
                    ) : (
                      <div className="text-[9px] text-slate-300 font-mono italic">
                        {cell.isCurrentMonth ? '—' : ''}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Recorded DMR</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span>Today (PHT)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-amber-500 bg-amber-100" />
                <span>Selected</span>
              </div>
            </div>
          </div>

          {/* Selected Date Detail Card (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-4">
            {selectedRecord ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4 shadow-sm">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-bold text-amber-700 uppercase tracking-wide">
                      Selected Date Snapshot
                    </span>
                    <h3 className="text-lg font-black text-slate-900 mt-0.5">
                      {selectedRecord.dateFormatted}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Weather: {selectedRecord.weather} · Logged: {selectedRecord.savedAt}
                    </p>
                  </div>

                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    {selectedRecord.safetyComplianceScore}
                  </span>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Attendance Roster
                    </span>
                    <div className="text-base font-black tabular-nums text-slate-900 mt-0.5">
                      {selectedRecord.totalPresent} / {selectedRecord.totalRoster} Pax
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {selectedRecord.totalAbsent} Absent / Off
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Total Man-Hours
                    </span>
                    <div className="text-base font-black tabular-nums text-slate-900 mt-0.5">
                      {selectedRecord.totalManHours} hrs
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {selectedRecord.standardHours}h Std + {selectedRecord.overtimeHours}h OT
                    </span>
                  </div>
                </div>

                {/* Cumulative Safe Hours Pill */}
                <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-emerald-950">
                        Cumulative Safe Man-Hours
                      </div>
                      <div className="text-[11px] text-emerald-700">
                        Continuous Zero Lost-Time Incident Operations
                      </div>
                    </div>
                  </div>
                  <span className="text-base font-black tabular-nums text-emerald-900">
                    {selectedRecord.cumulativeSafeHours.toLocaleString()}h
                  </span>
                </div>

                {/* Trade / Position Pax Breakdown */}
                {selectedRecord.positionBreakdown && (
                  <div>
                    <span className="text-xs font-bold text-slate-700 block mb-2">
                      Trade Deployment on {selectedRecord.dateFormatted}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(selectedRecord.positionBreakdown)
                        .filter(([_, count]) => count > 0)
                        .map(([pos, count]) => (
                          <span
                            key={pos}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium border border-slate-200"
                          >
                            <span>{pos}:</span>
                            <span className="font-bold text-slate-900">{count}</span>
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyReport(selectedRecord.reportText)}
                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedText ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Copied Text</span>
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-4 h-4 shrink-0" />
                        <span>Copy DMR</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFullDmrModal(selectedRecord)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>View Text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePrintOrExport(selectedRecord)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Export / Print</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDialog(
                        createActionConfirmation(
                          'Restore Roster into Live Editor?',
                          `Load the ${selectedRecord.totalPresent} Pax attendance snapshot from ${selectedRecord.dateFormatted} into your active editor?`,
                          'Restore Roster',
                          'warning',
                          () => onRestoreDmrSnapshot(selectedRecord)
                        )
                      )
                    }
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>Restore into Live Roster & Activities</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-3">
                <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-base font-bold text-slate-800">
                  No DMR Record for {selectedDateKey}
                </h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  No snapshot has been archived yet for this date. You can tap Snapshot Today's
                  DMR above to save today's live report into this ledger.
                </p>
                {selectedDateKey === todayDateKey && (
                  <button
                    type="button"
                    onClick={() => onArchiveTodayDmr()}
                    className="mt-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Snapshot Today's Live DMR Now
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: Weekly & Monthly Man-Hours Analytics Dashboard */}
      {viewMode === 'analytics' && (
        <div className="space-y-6">
          {/* Weekly Breakdown with Bar Chart */}
          <section
            aria-label="Weekly Man-Hours Breakdown"
            className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-bold text-indigo-700 uppercase tracking-wide">
                  Weekly Shift & Man-Hours Breakdown
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                  7-Day Workweek ({weeklySummary.startDateKey} – {weeklySummary.endDateKey})
                </h3>
              </div>
              <div className="text-xs text-slate-500">
                Active Days: <strong className="text-slate-800">{weeklySummary.activeWorkDaysCount}/7</strong> · Avg Headcount: <strong className="text-slate-800">{weeklySummary.averageDailyHeadcount} Pax</strong>
              </div>
            </div>

            {/* High-Contrast Visual Weekly Bar Chart */}
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-7 gap-2 items-end h-40 pb-2 border-b border-slate-200">
                {weeklySummary.days.map((day) => {
                  const maxDayHours = 180; // scale reference
                  const heightPercent = Math.min(
                    100,
                    Math.max(8, (day.totalHours / maxDayHours) * 100)
                  );
                  const isCurrent = day.dateKey === todayDateKey;

                  return (
                    <div
                      key={day.dateKey}
                      className="flex flex-col items-center justify-end h-full group"
                    >
                      <div className="text-[10px] sm:text-xs font-bold text-slate-700 tabular-nums mb-1 opacity-90">
                        {day.totalHours > 0 ? `${day.totalHours}h` : '0h'}
                      </div>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[40px] rounded-t-lg transition-all ${
                          isCurrent
                            ? 'bg-amber-600'
                            : day.totalHours > 0
                            ? 'bg-slate-800 hover:bg-slate-700'
                            : 'bg-slate-200'
                        }`}
                        title={`${day.dayLabel} (${day.dateKey}): ${day.headcount} Pax, ${day.totalHours} hrs`}
                      />
                      <span className="text-xs font-bold text-slate-800 mt-2">
                        {day.dayLabel}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {day.dayNumber}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Weekly KPI Highlights */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">Regular Hours</span>
                <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">
                  {weeklySummary.totalRegularHours} hrs
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">Overtime Hours</span>
                <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">
                  {weeklySummary.totalOtHours} hrs
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">Total Week Hours</span>
                <div className="text-base font-black text-amber-600 tabular-nums mt-0.5">
                  {weeklySummary.totalWeeklyManHours} hrs
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">Peak Crew</span>
                <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">
                  {weeklySummary.peakDailyHeadcount} Pax
                </div>
              </div>
            </div>
          </section>

          {/* Monthly Trade Hours Distribution & DOLE Rule 1050 Statement */}
          <section
            aria-label="Monthly Trade Distribution and DOLE Compliance"
            className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-bold text-emerald-700 uppercase tracking-wide">
                  Monthly Man-Hours by Trade / Position
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                  Cumulative Trade Hours ({monthLabel})
                </h3>
              </div>
              <span className="text-xs font-bold text-slate-700">
                Total Month: {formatManHours(monthlySummary.totalMonthlyManHours)}
              </span>
            </div>

            {/* Trade Distribution Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px]">
                    <th className="py-2.5 px-3">Position / Trade</th>
                    <th className="py-2.5 px-3 text-right">Standard Rate</th>
                    <th className="py-2.5 px-3 text-right">Total Hours Worked</th>
                    <th className="py-2.5 px-3 text-right">Share of Manpower</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(monthlySummary.tradeHours)
                    .sort(([, a], [, b]) => b - a)
                    .map(([trade, hours]) => {
                      const percentage =
                        monthlySummary.totalRegularHours > 0
                          ? Math.round((hours / monthlySummary.totalRegularHours) * 100)
                          : 0;

                      return (
                        <tr key={trade} className="hover:bg-slate-50/60">
                          <td className="py-2 px-3 font-semibold text-slate-900 flex items-center gap-2">
                            <HardHat className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{trade}</span>
                          </td>
                          <td className="py-2 px-3 text-right text-slate-500 font-mono">
                            8 hrs/shift
                          </td>
                          <td className="py-2 px-3 text-right font-black text-slate-900 tabular-nums">
                            {hours} hrs
                          </td>
                          <td className="py-2 px-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-amber-500 rounded-full"
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                              <span className="font-bold text-slate-700 tabular-nums w-8">
                                {percentage}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {/* Philippine DOLE OSH Rule 1050 Callout */}
            <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    DOLE OSHS Rule 1050 Compliance
                  </span>
                </div>
                <p className="text-xs text-slate-300 max-w-xl">
                  Work Accident & Illness Reporting Ledger: Zero Lost-Time Incidents (LTI) recorded for the entire month. Cumulative exposure hours logged and compliant with DOLE Bureau of Working Conditions standards.
                </p>
              </div>
              <div className="text-right sm:shrink-0">
                <span className="text-xl font-black tabular-nums text-white block">
                  {monthlySummary.cumulativeSafeHours.toLocaleString()} hrs
                </span>
                <span className="text-[10px] text-emerald-300 uppercase font-bold tracking-wider">
                  Safe Exposure Hours
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Full DMR Text Modal */}
      {showFullDmrModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-amber-700 uppercase">
                  Archived DMR Report
                </span>
                <h3 className="text-lg font-bold text-slate-900">
                  {showFullDmrModal.dateFormatted} · {showFullDmrModal.totalPresent} Pax
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFullDmrModal(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 font-mono text-xs text-slate-800 bg-slate-50 space-y-1">
              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed">
                {showFullDmrModal.reportText}
              </pre>
            </div>

            <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleCopyReport(showFullDmrModal.reportText)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ClipboardCopy className="w-4 h-4 shrink-0" />
                <span>Copy DMR Report Text</span>
              </button>

              <button
                type="button"
                onClick={() => setShowFullDmrModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmActionModal
        dialog={confirmDialog}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
