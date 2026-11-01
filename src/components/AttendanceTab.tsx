import React, { useState } from 'react';
import {
  UserCheck,
  UserX,
  Clock,
  Search,
  UserPlus,
  CheckCheck,
  Edit3,
  Trash2,
  X,
  CloudSun,
  Calendar,
  Building2,
  Briefcase,
  TrendingUp,
  Sun,
  Sunset,
  RotateCcw,
  ShieldCheck,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Target,
  Plus,
  Users,
  ListChecks,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Worker,
  PositionCategory,
  POSITION_CATEGORIES,
  AttendanceStatus,
  ShiftSession,
  ActivitySection,
  DmrMetadata,
  SafetyChecklistItem,
  SafetyCheckStatus,
  SAFETY_CATEGORIES,
  INITIAL_SAFETY_ITEMS,
  getSafetyTargetShortLabel,
  computePositionCounts,
  computeTotalPresent,
  computeShiftBreakdown,
  computeDailyTargetsProgress,
  toggleActivityPhotoStatus,
  getMorningStatus,
  getAfternoonStatus,
  isWorkerPresentOnDay,
  setWorkerFullDayStatus,
  setWorkerSessionStatus,
  buildWeeklyManpowerTrend,
  getMorningWeather,
  getAfternoonWeather,
  formatDmrWeatherText,
  formatManilaDmrDate,
  formatManilaTime,
} from '../utils/dmrLogic';
import {
  ConfirmDialogConfig,
  createDeleteConfirmation,
  createActionConfirmation,
} from '../utils/confirmLogic';
import { ConfirmActionModal } from './ConfirmActionModal';

interface AttendanceTabProps {
  workers: Worker[];
  activities: ActivitySection[];
  metadata: DmrMetadata;
  safetyItems?: SafetyChecklistItem[];
  shiftSession: ShiftSession;
  onChangeShiftSession: (session: ShiftSession) => void;
  onUpdateMetadata: (meta: DmrMetadata) => void;
  onUpdateWorker: (worker: Worker) => void;
  onAddWorker: (worker: Omit<Worker, 'id'>) => void;
  onDeleteWorker: (id: string) => void;
  onMarkAllPresent: () => void;
  onResetDailyAttendance?: () => void;
  onResetDefault17Pax: () => void;
  onUpdateSafetyItem?: (item: SafetyChecklistItem) => void;
  onAddSafetyItem?: (item: Omit<SafetyChecklistItem, 'id'>) => void;
  onDeleteSafetyItem?: (id: string) => void;
  onMarkAllSafe?: () => void;
  onUpdateActivity?: (activity: ActivitySection) => void;
}

const WEATHER_OPTIONS = [
  'SUNNY DAY',
  'FAIR WEATHER',
  'PARTLY CLOUDY',
  'CLOUDY DAY',
  'LIGHT RAIN',
  'HEAVY RAIN / WINDY',
];

export const AttendanceTab: React.FC<AttendanceTabProps> = ({
  workers,
  activities,
  metadata,
  safetyItems = INITIAL_SAFETY_ITEMS,
  shiftSession,
  onUpdateMetadata,
  onUpdateWorker,
  onAddWorker,
  onDeleteWorker,
  onMarkAllPresent,
  onResetDailyAttendance,
  onResetDefault17Pax,
  onUpdateSafetyItem,
  onAddSafetyItem,
  onDeleteSafetyItem,
  onMarkAllSafe,
  onUpdateActivity,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPosition, setSelectedPosition] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  // Daily Safety Target Add / Edit Modal State
  const [isSafetyTargetModalOpen, setIsSafetyTargetModalOpen] = useState(false);
  const [editingSafetyTargetId, setEditingSafetyTargetId] = useState<string | null>(null);
  const [targetShortLabel, setTargetShortLabel] = useState('');
  const [targetTitle, setTargetTitle] = useState('');
  const [targetCategory, setTargetCategory] = useState<SafetyChecklistItem['category']>(
    'PPE & Personnel'
  );
  const [targetArea, setTargetArea] = useState('');
  const [targetStatus, setTargetStatus] = useState<SafetyCheckStatus>('pass');
  const [targetRemarks, setTargetRemarks] = useState('');
  const [targetFormError, setTargetFormError] = useState('');

  // New worker form state
  const [newName, setNewName] = useState('');
  const [newPosition, setNewPosition] = useState<PositionCategory>('Labor');
  const [newRoleLabel, setNewRoleLabel] = useState('labor');
  const [newActivityCode, setNewActivityCode] = useState('A');
  const [newSubGroup, setNewSubGroup] = useState<number>(1);
  const [formError, setFormError] = useState('');

  const counts = computePositionCounts(workers, shiftSession);
  const totalPresent = computeTotalPresent(workers, shiftSession);
  const shiftStats = computeShiftBreakdown(workers);
  const dailyProgress = computeDailyTargetsProgress(
    workers,
    activities,
    safetyItems,
    shiftSession
  );
  const currentMorningWeather = getMorningWeather(metadata);
  const currentAfternoonWeather = getAfternoonWeather(metadata);

  const handleMorningWeatherChange = (newAmWeather: string) => {
    const nextMeta: DmrMetadata = {
      ...metadata,
      morningWeather: newAmWeather,
      afternoonWeather: currentAfternoonWeather,
    };
    nextMeta.weather = formatDmrWeatherText(nextMeta, 'full_day');
    onUpdateMetadata(nextMeta);
  };

  const handleAfternoonWeatherChange = (newPmWeather: string) => {
    const nextMeta: DmrMetadata = {
      ...metadata,
      morningWeather: currentMorningWeather,
      afternoonWeather: newPmWeather,
    };
    nextMeta.weather = formatDmrWeatherText(nextMeta, 'full_day');
    onUpdateMetadata(nextMeta);
  };

  const weeklyTrendData = buildWeeklyManpowerTrend(
    totalPresent,
    metadata.dateFormatted,
    shiftStats.morningPresent,
    shiftStats.afternoonPresent
  );
  const sevenDayAvg =
    Math.round(
      (weeklyTrendData.reduce((acc, d) => acc + d.presentPax, 0) /
        weeklyTrendData.length) *
        10
    ) / 10;

  const getWorkerActiveSessionStatus = (w: Worker): AttendanceStatus => {
    if (shiftSession === 'morning_only') return getMorningStatus(w);
    if (shiftSession === 'afternoon_only') return getAfternoonStatus(w);
    return isWorkerPresentOnDay(w, 'full_day') ? 'present' : w.status;
  };

  const filteredWorkers = workers.filter((w) => {
    const matchesSearch =
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.position.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.roleLabel.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPos = selectedPosition === 'ALL' || w.position === selectedPosition;
    const workerSessionStat = getWorkerActiveSessionStatus(w);
    const matchesStatus = statusFilter === 'ALL' || workerSessionStat === statusFilter;
    return matchesSearch && matchesPos && matchesStatus;
  });

  const handleOpenAddModal = () => {
    setNewName('');
    setNewPosition('Labor');
    setNewRoleLabel('labor');
    setNewActivityCode('A');
    setNewSubGroup(1);
    setFormError('');
    setShowAddModal(true);
  };

  const handlePositionChangeInForm = (pos: PositionCategory) => {
    setNewPosition(pos);
    const defaultLabels: Record<PositionCategory, string> = {
      'Project In charge': '',
      'Safety Officer II': '',
      Supervisor: '',
      Warehouseman: '',
      Foreman: 'Foreman',
      'Leadman/Installer': 'leadman installer',
      Installer: 'installer',
      Welder: 'welder',
      Labor: 'labor',
      'Skilled/Installer': 'skilled installer',
      'Sealant Applicator': 'Sealant applicator',
      'Skilled/Mason': 'mason',
    };
    setNewRoleLabel(defaultLabels[pos]);
  };

  const handleCreateWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Worker name is required.');
      return;
    }
    onAddWorker({
      name: newName.trim(),
      position: newPosition,
      roleLabel: newRoleLabel.trim(),
      status: 'present',
      morningStatus: 'present',
      afternoonStatus: 'present',
      activityCode: newActivityCode,
      subGroup: newSubGroup,
    });
    setShowAddModal(false);
  };

  const handleSaveEditWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorker) return;
    if (!editingWorker.name.trim()) return;
    onUpdateWorker(editingWorker);
    setEditingWorker(null);
  };

  const handleOpenAddSafetyTarget = () => {
    setEditingSafetyTargetId(null);
    setTargetShortLabel('');
    setTargetTitle('');
    setTargetCategory('Working at Heights & Gondola');
    setTargetArea('33rd & 34th Flr');
    setTargetStatus('pass');
    setTargetRemarks('Verified compliant during daily inspection.');
    setTargetFormError('');
    setIsSafetyTargetModalOpen(true);
  };

  const handleOpenEditSafetyTarget = (item: SafetyChecklistItem, idx: number) => {
    setEditingSafetyTargetId(item.id);
    setTargetShortLabel(getSafetyTargetShortLabel(item, idx));
    setTargetTitle(item.title);
    setTargetCategory(item.category);
    setTargetArea(item.area);
    setTargetStatus(item.status);
    setTargetRemarks(item.remarks || '');
    setTargetFormError('');
    setIsSafetyTargetModalOpen(true);
  };

  const handleSaveSafetyTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = targetTitle.trim() || targetShortLabel.trim();
    if (!cleanTitle) {
      setTargetFormError('Please enter a target label or description.');
      return;
    }
    const cleanShort =
      targetShortLabel.trim() ||
      (cleanTitle.length <= 18 ? cleanTitle : cleanTitle.slice(0, 16).trim());

    if (editingSafetyTargetId) {
      const existing = safetyItems.find((i) => i.id === editingSafetyTargetId);
      if (existing && onUpdateSafetyItem) {
        onUpdateSafetyItem({
          ...existing,
          shortLabel: cleanShort,
          title: cleanTitle,
          category: targetCategory,
          area: targetArea.trim() || 'General Site',
          status: targetStatus,
          remarks: targetRemarks.trim(),
        });
      }
    } else if (onAddSafetyItem) {
      onAddSafetyItem({
        shortLabel: cleanShort,
        title: cleanTitle,
        category: targetCategory,
        area: targetArea.trim() || 'General Site',
        status: targetStatus,
        remarks: targetRemarks.trim() || 'Verified compliant.',
        photos: [],
      });
    }
    setIsSafetyTargetModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Project & Shift Context Bar */}
      <section
        aria-label="Project & Weather Header Settings"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-base sm:text-xl font-bold text-slate-900">
              Daily Manpower Report
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            {onResetDailyAttendance && (
              <button
                type="button"
                data-testid="reset-daily-attendance-btn"
                onClick={() =>
                  setConfirmDialog(
                    createActionConfirmation(
                      'Reset Daily Attendance?',
                      'Are you sure you want to reset all workers to Absent (0 Present) and clear today’s activity photo checks?',
                      'Reset Daily',
                      'warning',
                      () => onResetDailyAttendance()
                    )
                  )
                }
                title="Reset daily worker attendance to 0 Present for today (Asia/Manila)"
                className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>Reset Daily (0 Pax)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Restore Default 17 Pax?',
                    'Are you sure you want to restore the default 17 Pax worker roster and activities? Custom roster changes will be replaced.',
                    'Restore 17 Pax',
                    'warning',
                    () => onResetDefault17Pax()
                  )
                )
              }
              title="Restore default 17 Pax workers preset"
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="sm:hidden">Reset 17</span>
              <span className="hidden sm:inline">Restore 17 Pax</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmDialog(
                  createActionConfirmation(
                    'Mark All Workers Present?',
                    `Mark all ${workers.length} workers on the roster as Present for today?`,
                    'Mark All Present',
                    'primary',
                    () => onMarkAllPresent()
                  )
                )
              }
              title="Mark all workers present for today"
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">All Present</span>
              <span className="hidden sm:inline">Mark All Present</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Worker</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label
              htmlFor="dmr-project-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5"
            >
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Project Name</span>
            </label>
            <input
              id="dmr-project-input"
              type="text"
              value={metadata.projectName}
              onChange={(e) =>
                onUpdateMetadata({ ...metadata, projectName: e.target.value })
              }
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-amber-600 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-1 mb-1.5 whitespace-nowrap">
              <label
                htmlFor="dmr-date-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 truncate"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Report Date (PHT)</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateMetadata({
                    ...metadata,
                    dateFormatted: formatManilaDmrDate(),
                  })
                }
                className="text-[11px] font-bold text-amber-700 hover:text-amber-800 cursor-pointer shrink-0"
              >
                Today
              </button>
            </div>
            <input
              id="dmr-date-input"
              type="text"
              value={metadata.dateFormatted}
              onChange={(e) =>
                onUpdateMetadata({ ...metadata, dateFormatted: e.target.value })
              }
              placeholder="e.g. Nov.1,2026"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-amber-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="dmr-greeting-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5"
            >
              <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Opening Greeting</span>
            </label>
            <input
              id="dmr-greeting-input"
              type="text"
              value={metadata.greeting}
              onChange={(e) =>
                onUpdateMetadata({ ...metadata, greeting: e.target.value })
              }
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-amber-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="dmr-morning-weather-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5"
            >
              <CloudSun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Site Weather</span>
            </label>
            <select
              id="dmr-morning-weather-select"
              data-testid="dmr-morning-weather-select"
              value={currentMorningWeather}
              onChange={(e) => {
                const newWeather = e.target.value;
                onUpdateMetadata({
                  ...metadata,
                  weather: newWeather,
                  morningWeather: newWeather,
                  afternoonWeather: newWeather,
                });
              }}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium text-slate-900 focus:bg-white focus:border-amber-600 focus:outline-none"
            >
              {WEATHER_OPTIONS.map((w) => (
                <option key={`weather-${w}`} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>


      {/* Daily Safety Targets & Site Activities Progress Dashboard */}
      <section
        aria-label="Daily Safety Targets and Site Activities Progress Dashboard"
        data-testid="daily-progress-dashboard"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Daily Safety Targets & Site Activities Progress
                </h3>
                <span
                  data-testid="overall-target-pct"
                  className={`px-2 py-0.5 rounded-lg text-xs font-bold font-mono tabular-nums ${
                    dailyProgress.overallCompletionPct === 100
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                      : 'bg-amber-100 text-amber-900 border border-amber-200'
                  }`}
                >
                  {dailyProgress.overallCompletionPct}% Complete
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Live completion tracker for OSHS safety compliance, active site crews & daily activity checks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            {onMarkAllSafe && dailyProgress.safetyCompletionPct < 100 && (
              <button
                type="button"
                data-testid="quick-mark-all-safe-btn"
                onClick={() =>
                  setConfirmDialog(
                    createActionConfirmation(
                      'Mark All Safety Targets Safe?',
                      `Mark all ${safetyItems.length} daily safety targets as Compliant (Safe)?`,
                      'Mark All Safe',
                      'primary',
                      () => onMarkAllSafe()
                    )
                  )
                }
                className="flex-1 sm:flex-initial min-h-[38px] px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>All Safe (100%)</span>
              </button>
            )}
            {onUpdateActivity && (
              <button
                type="button"
                data-testid="quick-verify-all-activities-btn"
                onClick={() => {
                  const shouldMarkDone = dailyProgress.photoVerificationPct < 100;
                  setConfirmDialog(
                    createActionConfirmation(
                      shouldMarkDone
                        ? 'Check All Activities?'
                        : 'Reset Activity Checks?',
                      shouldMarkDone
                        ? `Mark all ${activities.length} site activities (A–I) as Morning & Afternoon photo verified?`
                        : 'Clear all Morning & Afternoon photo check marks across all activities?',
                      shouldMarkDone ? 'Check All' : 'Reset Checks',
                      shouldMarkDone ? 'primary' : 'warning',
                      () => {
                        const nowTime = formatManilaTime();
                        activities.forEach((act) => {
                          onUpdateActivity({
                            ...act,
                            morningPhotoTaken: shouldMarkDone,
                            morningPhotoTime: shouldMarkDone
                              ? act.morningPhotoTime || nowTime
                              : undefined,
                            afternoonPhotoTaken: shouldMarkDone,
                            afternoonPhotoTime: shouldMarkDone
                              ? act.afternoonPhotoTime || nowTime
                              : undefined,
                          });
                        });
                      }
                    )
                  );
                }}
                className="flex-1 sm:flex-initial min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ListChecks className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                <span>
                  {dailyProgress.photoVerificationPct === 100
                    ? 'Reset Activity Checks'
                    : 'Check All Activities'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Overall Solid Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">
              Combined Daily Site Target Readiness
            </span>
            <span className="font-bold font-mono tabular-nums text-slate-900">
              Safety {dailyProgress.safetyCompletionPct}% · Activities {dailyProgress.siteActivitiesCompletionPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Overall Daily Target Completion"
            aria-valuenow={dailyProgress.overallCompletionPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200/80"
          >
            <div
              className={`h-full transition-all duration-300 ${
                dailyProgress.overallCompletionPct === 100
                  ? 'bg-emerald-600'
                  : 'bg-amber-600'
              }`}
              style={{ width: `${dailyProgress.overallCompletionPct}%` }}
            />
          </div>
        </div>

        {/* Two-Card Breakdown: Daily Safety Targets & Site Activities Progress */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-0.5">
          {/* Card 1: Daily Safety Targets */}
          <div
            data-testid="safety-targets-card"
            className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      dailyProgress.safetyCompletionPct === 100
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-600 text-white'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      Daily Safety Targets
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {dailyProgress.safetyPassedCount} of {dailyProgress.safetyApplicableCount} OSHS items compliant
                      {dailyProgress.safetyActionCount > 0
                        ? ` · ${dailyProgress.safetyActionCount} Action Req`
                        : ''}
                    </p>
                  </div>
                </div>
                <span
                  data-testid="safety-targets-pct"
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums shrink-0 ${
                    dailyProgress.safetyCompletionPct === 100
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {dailyProgress.safetyCompletionPct}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Daily Safety Targets Completion Percentage"
                aria-valuenow={dailyProgress.safetyCompletionPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    dailyProgress.safetyCompletionPct === 100
                      ? 'bg-emerald-600'
                      : 'bg-amber-600'
                  }`}
                  style={{ width: `${dailyProgress.safetyCompletionPct}%` }}
                />
              </div>
            </div>

            {/* Interactive Safety Target Quick-Toggle & Edit/Add Pills */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-500">
                  Tap target to toggle · Tap pencil to edit:
                </p>
                <button
                  type="button"
                  data-testid="add-safety-target-btn"
                  onClick={handleOpenAddSafetyTarget}
                  className="min-h-[28px] px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3 shrink-0" />
                  <span>Add Target</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {safetyItems.map((item, idx) => {
                  const isPass = item.status === 'pass';
                  const shortLabel = getSafetyTargetShortLabel(item, idx);
                  return (
                    <div
                      key={item.id}
                      className={`min-h-[36px] rounded-lg border flex items-stretch overflow-hidden transition-colors ${
                        isPass
                          ? 'bg-white border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-300 text-red-900'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`safety-target-chip-${item.id}`}
                        onClick={() => {
                          if (!onUpdateSafetyItem) return;
                          onUpdateSafetyItem({
                            ...item,
                            status: isPass ? 'action_required' : 'pass',
                          });
                        }}
                        title={`${item.title} (${isPass ? 'Compliant' : 'Action Required'})`}
                        className="flex-1 min-w-0 px-2 py-1 text-[11px] font-semibold flex items-center justify-between gap-1 hover:bg-slate-50/80 transition-colors cursor-pointer text-left"
                      >
                        <span className="truncate">
                          {idx + 1}. {shortLabel}
                        </span>
                        {isPass ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        )}
                      </button>
                      <button
                        type="button"
                        data-testid={`edit-safety-target-btn-${item.id}`}
                        aria-label={`Edit safety target ${shortLabel}`}
                        title={`Edit ${shortLabel}`}
                        onClick={() => handleOpenEditSafetyTarget(item, idx)}
                        className="px-1.5 border-l border-slate-200/80 text-slate-400 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card 2: Site Activities & Photo Verification Progress */}
          <div
            data-testid="site-activities-card"
            className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      dailyProgress.siteActivitiesCompletionPct === 100
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-amber-400'
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      Site Activities Progress (A–I)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Crew Manned: <strong className="text-slate-800 font-mono">{dailyProgress.activeActivitiesCount}/{dailyProgress.totalActivitiesCount}</strong> ({dailyProgress.activeActivitiesPct}%) · Photo Checks: <strong className="text-slate-800 font-mono">{dailyProgress.photoChecksCompleted}/{dailyProgress.photoChecksTotal}</strong> ({dailyProgress.photoVerificationPct}%)
                    </p>
                  </div>
                </div>
                <span
                  data-testid="site-activities-pct"
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums shrink-0 ${
                    dailyProgress.siteActivitiesCompletionPct === 100
                      ? 'text-emerald-700'
                      : 'text-slate-900'
                  }`}
                >
                  {dailyProgress.siteActivitiesCompletionPct}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Site Activities Completion Percentage"
                aria-valuenow={dailyProgress.siteActivitiesCompletionPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    dailyProgress.siteActivitiesCompletionPct === 100
                      ? 'bg-emerald-600'
                      : 'bg-slate-900'
                  }`}
                  style={{ width: `${dailyProgress.siteActivitiesCompletionPct}%` }}
                />
              </div>
            </div>

            {/* Interactive Site Activity Quick-Check Chips (A-I) */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500">
                Tap activity (A–I) to mark AM/PM photo & task check:
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-3 gap-1.5">
                {activities.map((act) => {
                  const crewCount = workers.filter(
                    (w) =>
                      w.activityCode === act.code &&
                      isWorkerPresentOnDay(w, shiftSession)
                  ).length;
                  const amDone = Boolean(act.morningPhotoTaken);
                  const pmDone = Boolean(act.afternoonPhotoTaken);
                  const isFullyVerified =
                    shiftSession === 'morning_only'
                      ? amDone
                      : shiftSession === 'afternoon_only'
                      ? pmDone
                      : amDone && pmDone;
                  const isHalfVerified =
                    shiftSession === 'full_day' &&
                    ((amDone && !pmDone) || (!amDone && pmDone));

                  return (
                    <button
                      key={act.code}
                      type="button"
                      data-testid={`activity-progress-chip-${act.code}`}
                      onClick={() => {
                        if (!onUpdateActivity) return;
                        if (shiftSession === 'morning_only') {
                          onUpdateActivity(toggleActivityPhotoStatus(act, 'morning'));
                        } else if (shiftSession === 'afternoon_only') {
                          onUpdateActivity(toggleActivityPhotoStatus(act, 'afternoon'));
                        } else {
                          const nowTime = formatManilaTime();
                          const nextState = !(amDone && pmDone);
                          onUpdateActivity({
                            ...act,
                            morningPhotoTaken: nextState,
                            morningPhotoTime: nextState
                              ? act.morningPhotoTime || nowTime
                              : undefined,
                            afternoonPhotoTaken: nextState,
                            afternoonPhotoTime: nextState
                              ? act.afternoonPhotoTime || nowTime
                              : undefined,
                          });
                        }
                      }}
                      title={`Activity ${act.code}: ${act.title} (${crewCount} Pax Present)`}
                      className={`min-h-[36px] px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center justify-between gap-1 transition-colors cursor-pointer ${
                        isFullyVerified
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : isHalfVerified
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="font-mono font-bold">
                        {act.code} ({crewCount}p)
                      </span>
                      <span className="text-[10px] font-mono">
                        {isFullyVerified
                          ? 'Done'
                          : isHalfVerified
                          ? amDone
                            ? 'AM'
                            : 'PM'
                          : 'Check'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Position Tally Grid */}
      <section
        aria-label="Position Breakdown Tally"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Live Position Headcount ({metadata.companyTag}- ADMIN = {totalPresent} Pax)
            </h3>
            <p className="text-xs text-slate-500">
              Showing daily attendance headcount ({metadata.dateFormatted} · Asia/Manila) · Tap any position to filter
            </p>
          </div>
          {selectedPosition !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedPosition('ALL')}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Show All ({totalPresent} Pax)
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {POSITION_CATEGORIES.map((pos) => {
            const count = counts[pos];
            const isSelected = selectedPosition === pos;
            return (
              <button
                key={pos}
                type="button"
                onClick={() =>
                  setSelectedPosition(isSelected ? 'ALL' : pos)
                }
                className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : count > 0
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <span className="text-xs font-semibold leading-snug truncate">
                  {pos}
                </span>
                <span
                  className={`text-base font-bold font-mono tabular-nums shrink-0 ${
                    isSelected
                      ? 'text-amber-400'
                      : count > 0
                      ? 'text-slate-900'
                      : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 7-Day Total Present Manpower Trend Chart (Recharts) */}
      <section
        aria-label="Total Present Manpower Trend Over Last 7 Days"
        data-testid="manpower-trend-chart"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                7-Day Total Present Manpower Trend
              </h3>
              <p className="text-xs text-slate-500">
                Daily active headcount (PAX) · Today updates live as daily attendance changes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
            <span>7-Day Avg: {sevenDayAvg} PAX</span>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-amber-700">
              Today: {totalPresent} PAX
            </span>
          </div>
        </div>

        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={weeklyTrendData}
              margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
              />
              <XAxis
                dataKey="dateLabel"
                tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                domain={[0, (dataMax: number) => Math.max(20, dataMax + 2)]}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#1e293b',
                  borderRadius: '12px',
                  color: '#f8fafc',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
                itemStyle={{ color: '#fbbf24' }}
                formatter={(value) => [`${value ?? 0} PAX`, 'Present Manpower']}
                labelFormatter={(label) => `Date: ${label}`}
              />
              <Bar
                dataKey="presentPax"
                name="Present Manpower"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              >
                {weeklyTrendData.map((entry, index) => (
                  <Cell
                    key={`cell-${entry.dateLabel}-${index}`}
                    fill={
                      index === weeklyTrendData.length - 1
                        ? '#d97706'
                        : '#0f172a'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Search & Status Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search workers by name or role"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search worker name (e.g. Baring, Ricky, Alfi) or position..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter workers by attendance status"
          className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl shrink-0"
        >
          {(
            [
              { id: 'ALL', label: `All (${workers.length})` },
              {
                id: 'present',
                label: `Present (${workers.filter((w) => getWorkerActiveSessionStatus(w) === 'present').length})`,
              },
              {
                id: 'absent',
                label: `Absent (${workers.filter((w) => getWorkerActiveSessionStatus(w) === 'absent').length})`,
              },
              {
                id: 'off',
                label: `Off (${workers.filter((w) => getWorkerActiveSessionStatus(w) === 'off').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Worker Roster Cards (with Full Day + Morning/Afternoon Controls) */}
      <section aria-label="Workers Attendance List" className="space-y-2.5">
        {filteredWorkers.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
            <p className="text-base font-semibold text-slate-800">
              No workers match your current filter
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try clearing your search query or switching the position filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedPosition('ALL');
                setStatusFilter('ALL');
              }}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredWorkers.map((worker) => {
              const assignedActivity = activities.find(
                (a) => a.code === worker.activityCode
              );
              const amStatus = getMorningStatus(worker);
              const pmStatus = getAfternoonStatus(worker);
              const isPresentToday = isWorkerPresentOnDay(worker, shiftSession);
              const isHalfDay =
                (amStatus === 'present' && pmStatus !== 'present') ||
                (amStatus !== 'present' && pmStatus === 'present');

              return (
                <div
                  key={worker.id}
                  className={`rounded-2xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                    isPresentToday
                      ? 'bg-white border-slate-200'
                      : 'bg-slate-50 border-slate-200/70 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-base font-bold text-slate-900 truncate">
                          {worker.name}
                        </h4>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-xs font-semibold text-amber-700 whitespace-nowrap">
                          Activity {worker.activityCode}
                          {assignedActivity?.hasSubGroups
                            ? ` (Grp ${worker.subGroup})`
                            : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span>{worker.position}</span>
                        {worker.roleLabel && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>DMR tag: "{worker.roleLabel}"</span>
                          </>
                        )}
                        {isHalfDay && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-semibold text-amber-700">
                              {amStatus === 'present'
                                ? 'Morning Only (Absent PM)'
                                : 'Afternoon Only (Absent AM)'}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingWorker({ ...worker })}
                        aria-label={`Edit ${worker.name}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        data-testid={`delete-worker-btn-${worker.id}`}
                        onClick={() =>
                          setConfirmDialog(
                            createDeleteConfirmation(
                              'Worker',
                              `${worker.name} (${worker.position})`,
                              () => onDeleteWorker(worker.id),
                              'Delete Worker'
                            )
                          )
                        }
                        aria-label={`Remove ${worker.name}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Activity quick selector & Attendance status buttons stacked cleanly */}
                  <div className="space-y-2.5 pt-2.5 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`act-select-${worker.id}`}
                        className="text-xs font-medium text-slate-500 shrink-0"
                      >
                        Task:
                      </label>
                      <select
                        id={`act-select-${worker.id}`}
                        aria-label={`Activity assignment for ${worker.name}`}
                        value={worker.activityCode}
                        onChange={(e) =>
                          onUpdateWorker({
                            ...worker,
                            activityCode: e.target.value,
                          })
                        }
                        className="flex-1 min-w-0 min-h-[40px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 truncate"
                      >
                        {activities.map((act) => (
                          <option key={act.code} value={act.code}>
                            {act.code}) {act.title}
                          </option>
                        ))}
                      </select>

                      {assignedActivity?.hasSubGroups && (
                        <select
                          aria-label={`Subgroup for ${worker.name}`}
                          value={worker.subGroup}
                          onChange={(e) =>
                            onUpdateWorker({
                              ...worker,
                              subGroup: Number(e.target.value),
                            })
                          }
                          className="min-h-[40px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 shrink-0"
                        >
                          <option value={1}>Grp 1</option>
                          <option value={2}>Grp 2</option>
                        </select>
                      )}
                    </div>

                    {/* Daily Attendance Toggle Row */}
                    <div
                      role="group"
                      aria-label={`Daily attendance status for ${worker.name}`}
                      className="grid grid-cols-3 gap-2"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorker(setWorkerFullDayStatus(worker, 'present'))
                        }
                        className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isPresentToday
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Present</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorker(setWorkerFullDayStatus(worker, 'absent'))
                        }
                        className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          worker.status === 'absent' && !isPresentToday
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <UserX className="w-3.5 h-3.5 shrink-0" />
                        <span>Absent</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorker(setWorkerFullDayStatus(worker, 'off'))
                        }
                        className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          worker.status === 'off' && !isPresentToday
                            ? 'bg-slate-700 border-slate-700 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>Rest/Off</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Worker Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-worker-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3
                id="add-worker-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                Add Worker to Workers List
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWorker} className="mt-4 space-y-4">
              {formError && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label
                  htmlFor="new-worker-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Worker Name
                </label>
                <input
                  id="new-worker-name"
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setFormError('');
                  }}
                  placeholder="e.g. Jerome"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-worker-position"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Official Position Category (for DMR Count)
                </label>
                <select
                  id="new-worker-position"
                  value={newPosition}
                  onChange={(e) =>
                    handlePositionChangeInForm(e.target.value as PositionCategory)
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                >
                  {POSITION_CATEGORIES.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-worker-role-label"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Activity Role Suffix (leave blank for Admin/Supervisor names)
                </label>
                <input
                  id="new-worker-role-label"
                  type="text"
                  value={newRoleLabel}
                  onChange={(e) => setNewRoleLabel(e.target.value)}
                  placeholder="e.g. labor, installer, welder"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-worker-activity"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Assigned Activity
                  </label>
                  <select
                    id="new-worker-activity"
                    value={newActivityCode}
                    onChange={(e) => setNewActivityCode(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    {activities.map((a) => (
                      <option key={a.code} value={a.code}>
                        Activity {a.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-worker-group"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Sub-Group
                  </label>
                  <select
                    id="new-worker-group"
                    value={newSubGroup}
                    onChange={(e) => setNewSubGroup(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    <option value={1}>Group 1</option>
                    <option value={2}>Group 2</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Save Worker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Worker Modal */}
      {editingWorker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-worker-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 border border-slate-200 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3
                id="edit-worker-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                Edit Worker Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingWorker(null)}
                aria-label="Close edit modal"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditWorker} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-worker-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Worker Name
                </label>
                <input
                  id="edit-worker-name"
                  type="text"
                  value={editingWorker.name}
                  onChange={(e) =>
                    setEditingWorker({ ...editingWorker, name: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-worker-position"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Position Category
                </label>
                <select
                  id="edit-worker-position"
                  value={editingWorker.position}
                  onChange={(e) =>
                    setEditingWorker({
                      ...editingWorker,
                      position: e.target.value as PositionCategory,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                >
                  {POSITION_CATEGORIES.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-worker-role"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Activity Role Suffix (e.g. labor, installer, welder)
                </label>
                <input
                  id="edit-worker-role"
                  type="text"
                  value={editingWorker.roleLabel}
                  onChange={(e) =>
                    setEditingWorker({
                      ...editingWorker,
                      roleLabel: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingWorker(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white cursor-pointer"
                >
                  Update Worker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Daily Safety Target Modal */}
      {isSafetyTargetModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="safety-target-modal-title"
          data-testid="safety-target-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 border border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3
                  id="safety-target-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  {editingSafetyTargetId
                    ? 'Edit Daily Safety Target'
                    : 'Add Daily Safety Target'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSafetyTargetModalOpen(false)}
                aria-label="Close safety target modal"
                className="min-h-[40px] min-w-[40px] -mr-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSafetyTarget} className="mt-3.5 space-y-3.5">
              {targetFormError && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {targetFormError}
                </p>
              )}

              <div>
                <label
                  htmlFor="safety-target-short-label"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Target Short Label (Chip Name)
                </label>
                <input
                  id="safety-target-short-label"
                  data-testid="safety-target-short-label-input"
                  type="text"
                  value={targetShortLabel}
                  onChange={(e) => {
                    setTargetShortLabel(e.target.value);
                    setTargetFormError('');
                  }}
                  placeholder="e.g. Gondola Check, PPE & Vest"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="safety-target-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Target Content / OSHS Requirement
                </label>
                <input
                  id="safety-target-title"
                  data-testid="safety-target-title-input"
                  type="text"
                  value={targetTitle}
                  onChange={(e) => {
                    setTargetTitle(e.target.value);
                    setTargetFormError('');
                  }}
                  placeholder="e.g. Gondola wire rope, secondary brake & limit switch check"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="safety-target-category"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Safety Category
                  </label>
                  <select
                    id="safety-target-category"
                    value={targetCategory}
                    onChange={(e) =>
                      setTargetCategory(
                        e.target.value as SafetyChecklistItem['category']
                      )
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900"
                  >
                    {SAFETY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="safety-target-status"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Target Status
                  </label>
                  <select
                    id="safety-target-status"
                    value={targetStatus}
                    onChange={(e) =>
                      setTargetStatus(e.target.value as SafetyCheckStatus)
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900"
                  >
                    <option value="pass">Compliant (Safe)</option>
                    <option value="action_required">Action Required</option>
                    <option value="na">N/A</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="safety-target-area"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Assigned Floor / Site Area
                </label>
                <input
                  id="safety-target-area"
                  type="text"
                  value={targetArea}
                  onChange={(e) => setTargetArea(e.target.value)}
                  placeholder="e.g. 33rd & 34th Flr / Front Elevation"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="safety-target-remarks"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Remarks / Inspection Notes
                </label>
                <input
                  id="safety-target-remarks"
                  type="text"
                  value={targetRemarks}
                  onChange={(e) => setTargetRemarks(e.target.value)}
                  placeholder="e.g. Inspected and verified compliant at 7:00 AM"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                {editingSafetyTargetId && onDeleteSafetyItem && (
                  <button
                    type="button"
                    data-testid="delete-safety-target-btn"
                    onClick={() => {
                      const targetIdToDelete = editingSafetyTargetId;
                      setConfirmDialog(
                        createDeleteConfirmation(
                          'Safety Target',
                          targetShortLabel || targetTitle,
                          () => {
                            onDeleteSafetyItem(targetIdToDelete);
                            setIsSafetyTargetModalOpen(false);
                          },
                          'Delete Target'
                        )
                      );
                    }}
                    className="min-h-[42px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsSafetyTargetModalOpen(false)}
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="save-safety-target-btn"
                  className="flex-1 min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  {editingSafetyTargetId ? 'Save Changes' : 'Add Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmActionModal
        dialog={confirmDialog}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
