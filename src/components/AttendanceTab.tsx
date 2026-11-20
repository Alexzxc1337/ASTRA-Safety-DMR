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
  CloudRain,
  Cloud,
  Calendar,
  Building2,
  Briefcase,
  TrendingUp,
  Sun,
  RotateCcw,
  Layers,
  ListChecks,
  RefreshCw,
  Thermometer,
  Droplets,
  Wind,
  MapPin,
  Moon,
  LocateFixed,
  Umbrella,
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
  INITIAL_SAFETY_ITEMS,
  computePositionCounts,
  computeTotalPresent,
  computeShiftBreakdown,
  computeDailyTargetsProgress,
  toggleActivityPhotoStatus,
  getMorningStatus,
  getAfternoonStatus,
  isWorkerPresentOnDay,
  setWorkerFullDayStatus,
  buildWeeklyManpowerTrend,
  getMorningWeather,
  formatManilaDmrDate,
  formatManilaTime,
  unassignWorkerFromActivity,
} from '../utils/dmrLogic';
import {
  SiteWeatherReading,
  SiteLocationPreset,
  SITE_WEATHER_LOCATIONS,
  createFallbackWeatherReading,
  formatLiveWeatherDmrString,
} from '../utils/weatherService';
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
  onUpdateActivity?: (activity: ActivitySection) => void;
  liveWeather?: SiteWeatherReading;
  isFetchingWeather?: boolean;
  selectedWeatherLocationId?: string;
  includeTempInDmrWeather?: boolean;
  customGpsLocation?: SiteLocationPreset | null;
  onChangeWeatherLocation?: (locationId: string) => void;
  onRefreshLiveWeather?: () => void;
  onUseGpsWeather?: () => void;
  onToggleIncludeTempInDmr?: (includeTemp: boolean) => void;
}

const BASE_WEATHER_OPTIONS = [
  'SUNNY DAY',
  'CLEAR SKY',
  'FAIR WEATHER',
  'PARTLY CLOUDY',
  'CLOUDY / OVERCAST',
  'CLOUDY DAY',
  'LIGHT RAIN',
  'HEAVY RAIN',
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
  onUpdateActivity,
  liveWeather = createFallbackWeatherReading(SITE_WEATHER_LOCATIONS[0]),
  isFetchingWeather = false,
  selectedWeatherLocationId = SITE_WEATHER_LOCATIONS[0].id,
  includeTempInDmrWeather = true,
  customGpsLocation = null,
  onChangeWeatherLocation,
  onRefreshLiveWeather,
  onUseGpsWeather,
  onToggleIncludeTempInDmr,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPosition, setSelectedPosition] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(
    null
  );

  // New worker profile form state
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

  // Build dynamic weather options so synced weather with temperature is always selectable
  const weatherOptions = Array.from(
    new Set([
      liveWeather.formattedWithTemp,
      liveWeather.conditionLabel,
      currentMorningWeather,
      ...BASE_WEATHER_OPTIONS,
    ])
  ).filter(Boolean);

  const renderWeatherIcon = (shortCond: SiteWeatherReading['conditionShort']) => {
    if (shortCond === 'Sunny') {
      return <Sun className="w-4 h-4 text-amber-500 shrink-0" />;
    }
    if (shortCond === 'Clear') {
      return <Moon className="w-4 h-4 text-slate-700 shrink-0" />;
    }
    if (shortCond === 'Light Rain' || shortCond === 'Heavy Rain') {
      return <CloudRain className="w-4 h-4 text-sky-600 shrink-0" />;
    }
    if (shortCond === 'Cloudy') {
      return <Cloud className="w-4 h-4 text-slate-500 shrink-0" />;
    }
    return <CloudSun className="w-4 h-4 text-amber-500 shrink-0" />;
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
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      w.name.toLowerCase().includes(q) ||
      w.position.toLowerCase().includes(q) ||
      w.roleLabel.toLowerCase().includes(q);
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

  const handleOpenEditWorkerModal = (worker: Worker) => {
    setEditingWorker({ ...worker });
  };

  const handlePositionChangeInForm = (pos: PositionCategory) => {
    setNewPosition(pos);
    const defaultLabels: Record<PositionCategory, string> = {
      'Project In charge': 'PROJECT IN CHARGE',
      'Safety Officer II': 'SAFETY OFFICER 2',
      Supervisor: 'SUPERVISOR',
      Warehouseman: 'WAREHOUSEMAN',
      Foreman: 'FOREMAN FAÇADE',
      'Leadman/Installer': 'leadman installer',
      Installer: 'installer/facade',
      Welder: 'WELDER',
      Labor: 'LABOR/façade',
      'Skilled/Installer': 'skilled installer',
      'Sealant Applicator': 'sealant applicator',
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
    onUpdateWorker({
      ...editingWorker,
      name: editingWorker.name.trim(),
      roleLabel: editingWorker.roleLabel.trim(),
    });
    setEditingWorker(null);
  };

  return (
    <div className="space-y-6">
      {/* Project & Shift Context Bar + Live Weather Widget */}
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
                    'Restore Default Worker Roster?',
                    'Are you sure you want to restore the default worker roster and activities? Custom roster changes will be replaced.',
                    'Restore Roster',
                    'warning',
                    () => onResetDefault17Pax()
                  )
                )
              }
              title="Restore default workers roster preset"
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="sm:hidden">Restore</span>
              <span className="hidden sm:inline">Restore Default Roster</span>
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
              data-testid="add-worker-profile-btn"
              onClick={handleOpenAddModal}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Worker Profile</span>
            </button>
          </div>
        </div>

        {/* Compact Live Site Weather Bar on Main Dashboard */}
        <div
          data-testid="dashboard-live-weather-banner"
          data-allow-when-locked="true"
          className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-3 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white border border-amber-200 flex items-center justify-center shrink-0">
              {renderWeatherIcon(liveWeather.conditionShort)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wide text-amber-800 leading-tight">
                Live Site Weather
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap leading-tight mt-0.5">
                <span
                  data-testid="dashboard-weather-condition"
                  className="text-xs sm:text-sm font-bold text-slate-900"
                >
                  {liveWeather.conditionShort} ({liveWeather.temperatureC}°C)
                </span>
                {liveWeather.description &&
                  liveWeather.description.toLowerCase() !==
                    liveWeather.conditionShort.toLowerCase() && (
                    <span className="text-[11px] text-slate-600 truncate">
                      — {liveWeather.description}
                    </span>
                  )}
              </div>
              <div className="flex items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600 mt-0.5 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Thermometer className="w-3 h-3 text-amber-600 shrink-0" />
                  Feels {liveWeather.feelsLikeC}°C
                </span>
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-sky-600 shrink-0" />
                  {liveWeather.humidityPercent}% RH
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="w-3 h-3 text-slate-500 shrink-0" />
                  {liveWeather.windSpeedKmh} km/h
                  {liveWeather.windGustsKmh !== undefined &&
                  liveWeather.windGustsKmh > liveWeather.windSpeedKmh + 5
                    ? ` (Gust ${liveWeather.windGustsKmh})`
                    : ''}
                </span>
                {liveWeather.rainChancePercent !== undefined && (
                  <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
                    <Umbrella className="w-3 h-3 text-sky-600 shrink-0" />
                    {liveWeather.rainChancePercent}% rain
                  </span>
                )}
              </div>
              <p
                data-testid="dashboard-weather-source"
                className="text-[10px] text-slate-500 mt-0.5 leading-snug"
              >
                {liveWeather.fetchedAt} ·{' '}
                {liveWeather.source === 'live_api' && liveWeather.providerSummary
                  ? liveWeather.providerSummary
                  : 'Offline Cache'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 w-full lg:w-auto shrink-0">
            <div className="relative flex-1 lg:flex-initial min-w-0 flex items-center">
              <MapPin className="w-3.5 h-3.5 text-amber-700 absolute left-2.5 pointer-events-none shrink-0" />
              <select
                aria-label="Select site location for live weather"
                data-testid="dashboard-weather-location-select"
                value={selectedWeatherLocationId}
                onChange={(e) => onChangeWeatherLocation?.(e.target.value)}
                className="w-full lg:w-52 min-w-0 h-8 sm:h-9 pl-7 pr-6 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 truncate focus:border-amber-600 focus:outline-none cursor-pointer"
              >
                {SITE_WEATHER_LOCATIONS.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
                {customGpsLocation && (
                  <option value={customGpsLocation.id}>
                    {customGpsLocation.name}
                  </option>
                )}
              </select>
            </div>

            {onUseGpsWeather && (
              <button
                type="button"
                data-testid="dashboard-gps-weather-btn"
                onClick={onUseGpsWeather}
                aria-label="Use current GPS coordinates for site weather"
                title="Use device GPS location for hyper-local weather"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-amber-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              data-testid="dashboard-refresh-weather-btn"
              onClick={() => {
                if (onRefreshLiveWeather) {
                  onRefreshLiveWeather();
                } else {
                  const synced = formatLiveWeatherDmrString(
                    liveWeather,
                    includeTempInDmrWeather
                  );
                  onUpdateMetadata({
                    ...metadata,
                    weather: synced,
                    morningWeather: synced,
                    afternoonWeather: synced,
                  });
                }
              }}
              title="Sync live weather for selected site"
              className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-amber-400 shrink-0 ${
                  isFetchingWeather ? 'animate-spin' : ''
                }`}
              />
              <span className="sm:hidden">
                {isFetchingWeather ? 'Sync...' : 'Sync'}
              </span>
              <span className="hidden sm:inline">
                {isFetchingWeather ? 'Updating...' : 'Sync Weather'}
              </span>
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
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <label
                htmlFor="dmr-morning-weather-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600"
              >
                <CloudSun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Site Weather (DMR)</span>
              </label>
              <button
                type="button"
                data-allow-when-locked="true"
                onClick={() =>
                  onToggleIncludeTempInDmr?.(!includeTempInDmrWeather)
                }
                className="text-[11px] font-bold text-amber-700 hover:text-amber-800 cursor-pointer shrink-0"
              >
                {includeTempInDmrWeather ? 'With °C' : 'Condition Only'}
              </button>
            </div>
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
              {weatherOptions.map((w) => (
                <option key={`weather-${w}`} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Site Activities Progress Dashboard */}
      <section
        aria-label="Site Activities Progress Dashboard"
        data-testid="daily-progress-dashboard"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3.5"
      >
        <div
          data-testid="site-activities-card"
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  dailyProgress.siteActivitiesCompletionPct === 100
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-amber-400'
                }`}
              >
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Site Activities Progress ({activities.length > 0 ? `${activities[0].code}–${activities[activities.length - 1].code}` : 'None'})
                  </h3>
                  <span
                    data-testid="site-activities-pct"
                    className="text-xs font-bold font-mono tabular-nums text-slate-700"
                  >
                    · {dailyProgress.siteActivitiesCompletionPct}% Complete
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Crew Manned: <strong className="text-slate-800 font-mono">{dailyProgress.activeActivitiesCount}/{dailyProgress.totalActivitiesCount}</strong> ({dailyProgress.activeActivitiesPct}%) · Photo Checks: <strong className="text-slate-800 font-mono">{dailyProgress.photoChecksCompleted}/{dailyProgress.photoChecksTotal}</strong> ({dailyProgress.photoVerificationPct}%)
                </p>
              </div>
            </div>

            {onUpdateActivity && (
              <button
                type="button"
                data-testid="quick-verify-all-activities-btn"
                onClick={() => {
                  const shouldMarkDone = dailyProgress.photoVerificationPct < 100;
                  const actRangeText = activities.length > 0 ? `${activities[0].code}–${activities[activities.length - 1].code}` : 'None';
                  setConfirmDialog(
                    createActionConfirmation(
                      shouldMarkDone
                        ? 'Check All Activities?'
                        : 'Reset Activity Checks?',
                      shouldMarkDone
                        ? `Mark all ${activities.length} site activities (${actRangeText}) as Morning & Afternoon photo verified?`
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
                className="w-full sm:w-auto min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shrink-0"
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

          <div
            role="progressbar"
            aria-label="Site Activities Completion Percentage"
            aria-valuenow={dailyProgress.siteActivitiesCompletionPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200/80"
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

          {/* Interactive Site Activity Quick-Check Chips */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-500">
              Tap activity ({activities.length > 0 ? `${activities[0].code}–${activities[activities.length - 1].code}` : 'None'}) to mark AM/PM photo & task check:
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
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1 transition-colors cursor-pointer ${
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
      </section>

      {/* Live Position Tally Grid */}
      <section
        aria-label="Position Breakdown Tally"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-900">
            Daily Attendance
          </h3>
          {selectedPosition !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedPosition('ALL')}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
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
            aria-label="Search workers by name, position, or designation"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search worker name, position, or designation..."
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

      {/* Detailed Worker Profile & Attendance Roster Cards */}
      <section aria-label="Workers Attendance List" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Worker Profiles & Daily Roster ({filteredWorkers.length} Shown)
            </h3>
            <p className="text-xs text-slate-500">
              Name, Position & Designation · Add, edit, or delete profiles anytime
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New Profile</span>
          </button>
        </div>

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
                  data-testid={`worker-profile-card-${worker.id}`}
                  className={`rounded-2xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                    isPresentToday
                      ? 'bg-white border-slate-200'
                      : 'bg-slate-50 border-slate-200/70 opacity-90'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-base font-bold text-slate-900 truncate">
                            {worker.name}
                          </h4>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            data-testid={`worker-activity-badge-${worker.id}`}
                            className={`text-xs font-semibold whitespace-nowrap ${
                              worker.activityCode ? 'text-amber-700' : 'text-slate-500'
                            }`}
                          >
                            {worker.activityCode
                              ? `Activity ${worker.activityCode}${
                                  assignedActivity?.hasSubGroups
                                    ? ` (Grp ${worker.subGroup})`
                                    : ''
                                }`
                              : 'No Task'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 font-medium">
                          <span>
                            Designation:{' '}
                            <strong className="text-slate-800">
                              {worker.roleLabel || worker.position}
                            </strong>
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-slate-500">
                            Category: {worker.position}
                          </span>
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
                          data-testid={`edit-worker-btn-${worker.id}`}
                          onClick={() => handleOpenEditWorkerModal(worker)}
                          aria-label={`Edit ${worker.name}`}
                          title="Edit worker profile (Name, Position, Designation)"
                          className="min-h-[40px] px-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-worker-btn-${worker.id}`}
                          onClick={() =>
                            setConfirmDialog(
                              createDeleteConfirmation(
                                'Worker Profile',
                                `${worker.name} (${worker.position})`,
                                () => onDeleteWorker(worker.id),
                                'Delete Profile'
                              )
                            )
                          }
                          aria-label={`Remove ${worker.name}`}
                          title="Delete worker profile"
                          className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Activity quick selector & Attendance status buttons stacked cleanly */}
                  <div className="space-y-2.5 pt-2.5 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 sm:gap-2">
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
                        className="flex-1 min-w-0 min-h-[38px] sm:min-h-[40px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 truncate"
                      >
                        <option value="">Unassigned (No Task)</option>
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
                          className="min-h-[38px] sm:min-h-[40px] px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 shrink-0"
                        >
                          <option value={1}>Grp 1</option>
                          <option value={2}>Grp 2</option>
                        </select>
                      )}

                      {worker.activityCode && (
                        <button
                          type="button"
                          data-testid={`remove-worker-task-btn-${worker.id}`}
                          onClick={() =>
                            onUpdateWorker(unassignWorkerFromActivity(worker))
                          }
                          aria-label={`Remove task for ${worker.name}`}
                          title="Remove assigned task"
                          className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-slate-600 text-[11px] sm:text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5 shrink-0" />
                          <span>Remove</span>
                        </button>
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

      {/* Add Worker Profile Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-worker-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3
                  id="add-worker-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Create Worker Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Add Name, Position, and Designation
                </p>
              </div>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-worker-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Worker Name *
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
                    Position *
                  </label>
                  <select
                    id="new-worker-position"
                    value={newPosition}
                    onChange={(e) =>
                      handlePositionChangeInForm(
                        e.target.value as PositionCategory
                      )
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="new-worker-role-label"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Designation
                  </label>
                  <input
                    id="new-worker-role-label"
                    type="text"
                    value={newRoleLabel}
                    onChange={(e) => setNewRoleLabel(e.target.value)}
                    placeholder="e.g. LABOR/façade, installer/facade"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                  />
                </div>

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
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="">Unassigned (No Task)</option>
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
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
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
                  data-testid="save-new-worker-profile-btn"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-sm font-semibold text-white cursor-pointer"
                >
                  Save Worker Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Worker Profile Modal */}
      {editingWorker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-worker-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3
                  id="edit-worker-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Edit Worker Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Update Name, Position, and Designation
                </p>
              </div>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-worker-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Worker Name *
                  </label>
                  <input
                    id="edit-worker-name"
                    type="text"
                    value={editingWorker.name}
                    onChange={(e) =>
                      setEditingWorker({
                        ...editingWorker,
                        name: e.target.value,
                      })
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-worker-position"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Position Category *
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="edit-worker-role"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Designation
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
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-worker-activity"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Assigned Activity
                  </label>
                  <select
                    id="edit-worker-activity"
                    value={editingWorker.activityCode}
                    onChange={(e) =>
                      setEditingWorker({
                        ...editingWorker,
                        activityCode: e.target.value,
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="">Unassigned (No Task)</option>
                    {activities.map((a) => (
                      <option key={a.code} value={a.code}>
                        Activity {a.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-worker-group"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Sub-Group
                  </label>
                  <select
                    id="edit-worker-group"
                    value={editingWorker.subGroup}
                    onChange={(e) =>
                      setEditingWorker({
                        ...editingWorker,
                        subGroup: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    <option value={1}>Group 1</option>
                    <option value={2}>Group 2</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  data-testid="modal-delete-worker-btn"
                  onClick={() => {
                    const targetWorker = editingWorker;
                    setEditingWorker(null);
                    setConfirmDialog(
                      createDeleteConfirmation(
                        'Worker Profile',
                        `${targetWorker.name} (${targetWorker.position})`,
                        () => onDeleteWorker(targetWorker.id),
                        'Delete Profile'
                      )
                    );
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingWorker(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="save-edit-worker-profile-btn"
                  className="flex-1 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white cursor-pointer"
                >
                  Update Profile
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
