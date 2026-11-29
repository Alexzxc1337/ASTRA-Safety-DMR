/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Layers,
  FileText,
  ClipboardCopy,
  Check,
  KeyRound,
  NotebookPen,
  FileWarning,
  Calendar as CalendarIcon,
} from 'lucide-react';
import {
  Worker,
  ActivitySection,
  DmrMetadata,
  SafetyChecklistItem,
  SavedSafetyInspectionLog,
  SafetyOfficerNote,
  ShiftSession,
  INITIAL_WORKERS,
  INITIAL_ACTIVITIES,
  INITIAL_DMR_METADATA,
  INITIAL_SAFETY_ITEMS,
  INITIAL_OFFICER_NOTES,
  computeTotalPresent,
  setWorkerFullDayStatus,
  generateDmrReportText,
  getManilaDateKey,
  formatManilaDmrDate,
  formatManilaTime,
  checkAndApplyDailyManilaReset,
  hydrateWorkerProfiles,
  createWorkerProfile,
  updateWorkerProfile,
  deleteWorkerProfile,
  resolvePersistedWorkers,
  deleteActivityAndResequence,
  reorderActivitiesAndResequence,
  addActivityAndResequence,
} from './utils/dmrLogic';
import {
  SiteWeatherReading,
  SiteLocationPreset,
  SITE_WEATHER_LOCATIONS,
  fetchLiveSiteWeather,
  getCachedSiteWeather,
  createFallbackWeatherReading,
  formatLiveWeatherDmrString,
} from './utils/weatherService';
import {
  DoleIncidentReport,
  INITIAL_DOLE_INCIDENTS,
  guardMutationWithPin,
  approveAllIncidentsWithPin,
  computeDoleIncidentStats,
  serializeAstraRecordsToJson,
  parseAstraRecordsFromJson,
  createPinDeviceSession,
  isPinDeviceSessionValid,
  formatRemainingPinDeviceSession,
  DEFAULT_APPROVAL_PIN,
} from './utils/doleIncidentLogic';
import {
  HistoricalDmrRecord,
  createHistoricalDmrSnapshot,
  generateSeedHistoricalRecords,
} from './utils/historicalDmrLogic';
import {
  deduplicateSafetyItems,
  resolvePersistedSafetyTargets,
} from './utils/activitySafetyMapping';
import { AttendanceTab } from './components/AttendanceTab';
import { ActivitiesTab } from './components/ActivitiesTab';
import { HistoricalDmrCalendarTab } from './components/HistoricalDmrCalendarTab';
import { OfficerNotesTab } from './components/OfficerNotesTab';
import { DoleIncidentTab } from './components/DoleIncidentTab';
import { PinApprovalModal } from './components/PinApprovalModal';
import { DmrPreviewPanel } from './components/DmrPreviewPanel';
import { useOnlineStatus } from './hooks/usePWAInstall';

type ActiveTab =
  | 'attendance'
  | 'activities'
  | 'calendar'
  | 'incidents'
  | 'notes'
  | 'report';

const APP_TABS: ActiveTab[] = ['attendance', 'activities', 'calendar', 'incidents', 'notes', 'report'];

/** PWA shortcuts and shared links land on the right tab (?tab=calendar). */
const readInitialTab = (): ActiveTab => {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && (APP_TABS as string[]).includes(tab)) return tab as ActiveTab;
  } catch {
    // Ignore malformed URLs
  }
  return 'attendance';
};

const STORAGE_KEYS = {
  WORKERS: 'acdc_dmr_workers_v2',
  ACTIVITIES: 'acdc_dmr_activities_v1',
  META: 'acdc_dmr_meta_v1',
  SAFETY: 'acdc_dmr_safety_v2',
  SAFETY_NOTES: 'acdc_dmr_safety_notes_v1',
  OFFICER_NOTES: 'acdc_dmr_officer_notes_v1',
  SAFETY_LOGS: 'acdc_dmr_safety_logs_v1',
  DOLE_INCIDENTS: 'acdc_dmr_incident_reports_v3',
  APPROVAL_PIN: 'acdc_dmr_approval_pin_v2',
  PIN_APPROVED_STATE: 'acdc_dmr_pin_approved_state_v1',
  LAST_PIN_SYNC_AT: 'acdc_dmr_last_pin_sync_v1',
  LAST_MANILA_DATE_KEY: 'acdc_dmr_manila_date_key_v1',
  PIN_DEVICE_SESSION: 'acdc_dmr_pin_device_session_v1',
  HISTORICAL_DMR: 'acdc_dmr_history_v1',
  DELETED_SAFETY_IDS: 'acdc_dmr_deleted_safety_ids_v1',
  USER_CUSTOMIZED: 'acdc_dmr_user_customized_v1',
  LAST_SAVED_MS: 'acdc_dmr_last_saved_ms_v1',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(readInitialTab);
  const [shiftSession, setShiftSession] = useState<ShiftSession>('full_day');
  const [quickCopied, setQuickCopied] = useState(false);

  const isOnline = useOnlineStatus();
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isSyncingMySql, setIsSyncingMySql] = useState(false);

  const [pinDeviceSessionJson, setPinDeviceSessionJson] = useState<string | null>(
    () => {
      try {
        return localStorage.getItem(STORAGE_KEYS.PIN_DEVICE_SESSION);
      } catch {
        return null;
      }
    }
  );
  const [deviceSessionHours, setDeviceSessionHours] = useState<number>(24);

  // Editing is unlocked if a valid unexpired device PIN session is saved on this device
  const [isPinUnlocked, setIsPinUnlocked] = useState<boolean>(() => {
    try {
      const savedSession = localStorage.getItem(STORAGE_KEYS.PIN_DEVICE_SESSION);
      return isPinDeviceSessionValid(savedSession);
    } catch {
      return false;
    }
  });
  const [pinPromptMessage, setPinPromptMessage] = useState<string | null>(null);

  const [targetPin, setTargetPin] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.APPROVAL_PIN);
      if (saved && /^\d{6}$/.test(saved) && saved !== '123456') {
        return saved;
      }
      return DEFAULT_APPROVAL_PIN;
    } catch {
      return DEFAULT_APPROVAL_PIN;
    }
  });

  const [isPinApproved, setIsPinApproved] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.PIN_APPROVED_STATE) === 'true';
    } catch {
      return false;
    }
  });

  const [lastPinApprovedAt, setLastPinApprovedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.LAST_PIN_SYNC_AT);
    } catch {
      return null;
    }
  });

  const [mysqlStatus, setMysqlStatus] = useState<{
    connected: boolean;
    mode: 'mysql_pool' | 'cpanel_json_mirror';
    hostLabel: string;
    lastSyncedAt: string | null;
  }>({
    connected: true,
    mode: 'cpanel_json_mirror',
    hostLabel: 'cPanel MySQL Engine Ready',
    lastSyncedAt: null,
  });

  const [isServerHydrated, setIsServerHydrated] = useState<boolean>(false);
  const [lastSavedMs, setLastSavedMs] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.LAST_SAVED_MS) || 0);
    } catch {
      return 0;
    }
  });

  const markUserCustomized = useCallback(() => {
    const nowMs = Date.now();
    setLastSavedMs(nowMs);
    try {
      localStorage.setItem(STORAGE_KEYS.USER_CUSTOMIZED, 'true');
      localStorage.setItem(STORAGE_KEYS.LAST_SAVED_MS, String(nowMs));
    } catch {
      // Ignore
    }
  }, []);

  const [workers, setWorkers] = useState<Worker[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WORKERS);
      return resolvePersistedWorkers(
        saved ? JSON.parse(saved) : null,
        INITIAL_WORKERS
      );
    } catch {
      return resolvePersistedWorkers(null, INITIAL_WORKERS);
    }
  });

  const [activities, setActivities] = useState<ActivitySection[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITIES);
      return saved ? JSON.parse(saved) : INITIAL_ACTIVITIES;
    } catch {
      return INITIAL_ACTIVITIES;
    }
  });

  const [metadata, setMetadata] = useState<DmrMetadata>(() => {
    const todayManilaDate = formatManilaDmrDate();
    const initialReading =
      getCachedSiteWeather() ||
      createFallbackWeatherReading(SITE_WEATHER_LOCATIONS[0]);
    const initialWeatherStr = formatLiveWeatherDmrString(initialReading, true);
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.META);
      if (saved) {
        return JSON.parse(saved);
      }
      return {
        ...INITIAL_DMR_METADATA,
        dateFormatted: todayManilaDate,
        weather: initialWeatherStr,
        morningWeather: initialWeatherStr,
        afternoonWeather: initialWeatherStr,
      };
    } catch {
      return {
        ...INITIAL_DMR_METADATA,
        dateFormatted: todayManilaDate,
        weather: initialWeatherStr,
        morningWeather: initialWeatherStr,
        afternoonWeather: initialWeatherStr,
      };
    }
  });

  // Live Weather API State & Auto-Sync
  const [customGpsLocation, setCustomGpsLocation] =
    useState<SiteLocationPreset | null>(() => {
      try {
        const raw = localStorage.getItem('acdc_dmr_weather_gps_v1');
        if (!raw) return null;
        const parsed = JSON.parse(raw) as SiteLocationPreset;
        if (
          parsed &&
          typeof parsed.latitude === 'number' &&
          typeof parsed.longitude === 'number'
        ) {
          return parsed;
        }
        return null;
      } catch {
        return null;
      }
    });

  const [selectedWeatherLocationId, setSelectedWeatherLocationId] =
    useState<string>(() => {
      try {
        const saved = localStorage.getItem('acdc_dmr_weather_loc_v1');
        if (saved === 'gps-current' && localStorage.getItem('acdc_dmr_weather_gps_v1')) {
          return 'gps-current';
        }
        if (saved && SITE_WEATHER_LOCATIONS.some((l) => l.id === saved)) {
          return saved;
        }
        return SITE_WEATHER_LOCATIONS[0].id;
      } catch {
        return SITE_WEATHER_LOCATIONS[0].id;
      }
    });

  const [includeTempInDmrWeather, setIncludeTempInDmrWeather] =
    useState<boolean>(() => {
      try {
        const saved = localStorage.getItem('acdc_dmr_weather_inc_temp_v1');
        return saved === null ? true : saved === 'true';
      } catch {
        return true;
      }
    });

  const [liveWeather, setLiveWeather] = useState<SiteWeatherReading>(() => {
    const savedLocId = (() => {
      try {
        return localStorage.getItem('acdc_dmr_weather_loc_v1') || SITE_WEATHER_LOCATIONS[0].id;
      } catch {
        return SITE_WEATHER_LOCATIONS[0].id;
      }
    })();
    return (
      getCachedSiteWeather(savedLocId) ||
      createFallbackWeatherReading(SITE_WEATHER_LOCATIONS[0])
    );
  });
  const [isFetchingWeather, setIsFetchingWeather] = useState<boolean>(false);

  const syncLiveWeatherForLocation = useCallback(
    async (
      locationId: string,
      includeTemp: boolean,
      updateDmrMeta: boolean = false,
      forceRefresh: boolean = false,
      overridePreset?: SiteLocationPreset | null
    ) => {
      const preset =
        overridePreset ||
        (locationId === 'gps-current' && customGpsLocation
          ? customGpsLocation
          : SITE_WEATHER_LOCATIONS.find((l) => l.id === locationId)) ||
        SITE_WEATHER_LOCATIONS[0];
      setIsFetchingWeather(true);
      try {
        const reading = await fetchLiveSiteWeather({
          locationId: preset.id,
          latitude: preset.latitude,
          longitude: preset.longitude,
          locationName: preset.name,
          forceRefresh,
        });
        setLiveWeather(reading);
        if (updateDmrMeta) {
          const formattedWeather = formatLiveWeatherDmrString(
            reading,
            includeTemp
          );
          setMetadata((prev) => ({
            ...prev,
            weather: formattedWeather,
            morningWeather: formattedWeather,
            afternoonWeather: formattedWeather,
          }));
        }
      } finally {
        setIsFetchingWeather(false);
      }
    },
    [customGpsLocation]
  );

  // Fetch live weather reading on startup and auto-refresh every 15 minutes
  useEffect(() => {
    const hasSavedMeta = Boolean(localStorage.getItem(STORAGE_KEYS.META));
    syncLiveWeatherForLocation(
      selectedWeatherLocationId,
      includeTempInDmrWeather,
      !hasSavedMeta,
      false
    );

    const intervalId = setInterval(() => {
      syncLiveWeatherForLocation(
        selectedWeatherLocationId,
        includeTempInDmrWeather,
        false,
        true
      );
    }, 15 * 60 * 1000);

    return () => clearInterval(intervalId);
  }, [
    selectedWeatherLocationId,
    includeTempInDmrWeather,
    syncLiveWeatherForLocation,
  ]);

  const handleChangeWeatherLocation = useCallback(
    (locationId: string) => {
      setSelectedWeatherLocationId(locationId);
      try {
        localStorage.setItem('acdc_dmr_weather_loc_v1', locationId);
      } catch {
        // Ignore
      }
      const cachedLoc = getCachedSiteWeather(locationId);
      if (cachedLoc) {
        setLiveWeather(cachedLoc);
      }
      syncLiveWeatherForLocation(locationId, includeTempInDmrWeather, true, true);
    },
    [includeTempInDmrWeather, syncLiveWeatherForLocation]
  );

  const handleUseGpsWeatherLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setIsFetchingWeather(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gpsPreset: SiteLocationPreset = {
          id: 'gps-current',
          name: `GPS Site (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`,
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        };
        setCustomGpsLocation(gpsPreset);
        setSelectedWeatherLocationId(gpsPreset.id);
        try {
          localStorage.setItem('acdc_dmr_weather_gps_v1', JSON.stringify(gpsPreset));
          localStorage.setItem('acdc_dmr_weather_loc_v1', gpsPreset.id);
        } catch {
          // Ignore
        }
        syncLiveWeatherForLocation(
          gpsPreset.id,
          includeTempInDmrWeather,
          true,
          true,
          gpsPreset
        );
      },
      () => {
        setIsFetchingWeather(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, [includeTempInDmrWeather, syncLiveWeatherForLocation]);

  const handleToggleIncludeTempInDmr = useCallback(
    (includeTemp: boolean) => {
      setIncludeTempInDmrWeather(includeTemp);
      try {
        localStorage.setItem(
          'acdc_dmr_weather_inc_temp_v1',
          String(includeTemp)
        );
      } catch {
        // Ignore
      }
      const nextWeatherStr = formatLiveWeatherDmrString(
        liveWeather,
        includeTemp
      );
      markUserCustomized();
      setMetadata((prev) => ({
        ...prev,
        weather: nextWeatherStr,
        morningWeather: nextWeatherStr,
        afternoonWeather: nextWeatherStr,
      }));
    },
    [liveWeather, markUserCustomized]
  );

  const handleRefreshLiveWeather = useCallback(() => {
    markUserCustomized();
    syncLiveWeatherForLocation(
      selectedWeatherLocationId,
      includeTempInDmrWeather,
      true,
      true
    );
  }, [
    selectedWeatherLocationId,
    includeTempInDmrWeather,
    syncLiveWeatherForLocation,
    markUserCustomized,
  ]);

  const [deletedSafetyIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DELETED_SAFETY_IDS);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [safetyItems, setSafetyItems] = useState<SafetyChecklistItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SAFETY);
      const savedItems: SafetyChecklistItem[] | null = saved
        ? JSON.parse(saved)
        : null;
      const savedDeleted = localStorage.getItem(STORAGE_KEYS.DELETED_SAFETY_IDS);
      const deletedIds: string[] = savedDeleted ? JSON.parse(savedDeleted) : [];
      return resolvePersistedSafetyTargets({
        savedItems: Array.isArray(savedItems) ? savedItems : null,
        deletedIds: Array.isArray(deletedIds) ? deletedIds : [],
        activities: INITIAL_ACTIVITIES,
        workers: INITIAL_WORKERS,
        fallbackInitialItems: INITIAL_SAFETY_ITEMS,
      });
    } catch {
      return resolvePersistedSafetyTargets({
        savedItems: null,
        deletedIds: [],
        activities: INITIAL_ACTIVITIES,
        workers: INITIAL_WORKERS,
        fallbackInitialItems: INITIAL_SAFETY_ITEMS,
      });
    }
  });

  const [historicalRecords, setHistoricalRecords] = useState<HistoricalDmrRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HISTORICAL_DMR);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return generateSeedHistoricalRecords(INITIAL_WORKERS);
    } catch {
      return generateSeedHistoricalRecords(INITIAL_WORKERS);
    }
  });

  const [safetyGeneralNotes, setSafetyGeneralNotes] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEYS.SAFETY_NOTES) ||
        'Morning toolbox talk conducted at 7:00 AM covering gondola lifeline anchorage and ACP cladding lifting safety.'
      );
    } catch {
      return 'Morning toolbox talk conducted at 7:00 AM covering gondola lifeline anchorage and ACP cladding lifting safety.';
    }
  });

  const [officerNotes, setOfficerNotes] = useState<SafetyOfficerNote[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OFFICER_NOTES);
      return saved ? JSON.parse(saved) : INITIAL_OFFICER_NOTES;
    } catch {
      return INITIAL_OFFICER_NOTES;
    }
  });

  const [savedSafetyLogs, setSavedSafetyLogs] = useState<SavedSafetyInspectionLog[]>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.SAFETY_LOGS);
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
  );

  const [doleIncidents, setDoleIncidents] = useState<DoleIncidentReport[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DOLE_INCIDENTS);
      return saved ? JSON.parse(saved) : INITIAL_DOLE_INCIDENTS;
    } catch {
      return INITIAL_DOLE_INCIDENTS;
    }
  });

  // Load saved records from astra_records.json on boot if available without resetting user edits or changing daily
  useEffect(() => {
    if (!isOnline) {
      setIsServerHydrated(true);
      return;
    }
    fetch('/api/records')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setMysqlStatus({
            connected: true,
            mode: 'cpanel_json_mirror',
            hostLabel: 'astra_records.json',
            lastSyncedAt: data.lastSyncedAt || null,
          });
          if (data.payload) {
            const parsed = parseAstraRecordsFromJson(JSON.stringify(data));
            const serverSavedMs = Number(
              (data.payload as { savedAtMs?: number })?.savedAtMs || 0
            );
            const localSavedMs = Number(
              localStorage.getItem(STORAGE_KEYS.LAST_SAVED_MS) || 0
            );
            const hasLocalCustom =
              localStorage.getItem(STORAGE_KEYS.USER_CUSTOMIZED) === 'true';

            if (parsed && (!hasLocalCustom || serverSavedMs > localSavedMs)) {
              if (serverSavedMs > 0) {
                setLastSavedMs(serverSavedMs);
                try {
                  localStorage.setItem(
                    STORAGE_KEYS.LAST_SAVED_MS,
                    String(serverSavedMs)
                  );
                  localStorage.setItem(STORAGE_KEYS.USER_CUSTOMIZED, 'true');
                } catch {
                  // Ignore
                }
              }
              if (Array.isArray(parsed.workers)) {
                const nextWorkers = resolvePersistedWorkers(parsed.workers);
                setWorkers(nextWorkers);
                try {
                  localStorage.setItem(
                    STORAGE_KEYS.WORKERS,
                    JSON.stringify(nextWorkers)
                  );
                } catch {
                  // Ignore
                }
              }
              if (Array.isArray(parsed.activities)) {
                setActivities(parsed.activities);
              }
              if (Array.isArray(parsed.safetyItems)) {
                setSafetyItems(
                  resolvePersistedSafetyTargets({
                    savedItems: parsed.safetyItems,
                    deletedIds: deletedSafetyIds,
                    activities: parsed.activities || INITIAL_ACTIVITIES,
                    workers: parsed.workers || INITIAL_WORKERS,
                    fallbackInitialItems: INITIAL_SAFETY_ITEMS,
                  })
                );
              }
              if (parsed.metadata) {
                setMetadata(parsed.metadata);
              }
              if (typeof parsed.safetyGeneralNotes === 'string' && parsed.safetyGeneralNotes) {
                setSafetyGeneralNotes(parsed.safetyGeneralNotes);
              }
              if (Array.isArray(parsed.officerNotes)) {
                setOfficerNotes(parsed.officerNotes);
              }
              if (Array.isArray(parsed.savedSafetyLogs)) {
                setSavedSafetyLogs(parsed.savedSafetyLogs);
              }
              if (Array.isArray(parsed.doleIncidents)) {
                const nonSampleIncidents = parsed.doleIncidents.filter(
                  (inc) =>
                    inc.id !== 'dole-inc-1' &&
                    inc.id !== 'dole-inc-2' &&
                    !String(inc.controlNumber || '').startsWith('DOLE-WAIR-')
                );
                setDoleIncidents(nonSampleIncidents);
              }
            }
          }
        }
      })
      .catch(() => {
        // Offline or local-only
      })
      .finally(() => {
        setIsServerHydrated(true);
      });
  }, [isOnline]);

  // Automatically save any edited, added, or removed records directly into astra_records.json
  useEffect(() => {
    if (!isServerHydrated || !isOnline) return;
    if (lastSavedMs <= 0) return;
    fetch('/api/records/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetPin,
        payload: {
          savedAtMs: lastSavedMs,
          metadata,
          workers,
          activities,
          safetyItems,
          safetyGeneralNotes,
          officerNotes,
          savedSafetyLogs,
          doleIncidents,
        },
      }),
    }).catch(() => {
      // Offline fallback remains in localStorage
    });
  }, [
    isServerHydrated,
    isPinUnlocked,
    isOnline,
    lastSavedMs,
    targetPin,
    metadata,
    workers,
    activities,
    safetyItems,
    safetyGeneralNotes,
    officerNotes,
    savedSafetyLogs,
    doleIncidents,
  ]);

  // Save state to localStorage for immediate 100% offline persistence
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WORKERS, JSON.stringify(workers));
    } catch {
      // Ignore
    }
  }, [workers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
    } catch {
      // Ignore
    }
  }, [activities]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.META, JSON.stringify(metadata));
    } catch {
      // Ignore
    }
  }, [metadata]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAFETY, JSON.stringify(safetyItems));
    } catch {
      // Ignore
    }
  }, [safetyItems]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.DELETED_SAFETY_IDS,
        JSON.stringify(deletedSafetyIds)
      );
    } catch {
      // Ignore
    }
  }, [deletedSafetyIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SAFETY_NOTES, safetyGeneralNotes);
    } catch {
      // Ignore
    }
  }, [safetyGeneralNotes]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.OFFICER_NOTES,
        JSON.stringify(officerNotes)
      );
    } catch {
      // Ignore
    }
  }, [officerNotes]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.SAFETY_LOGS,
        JSON.stringify(savedSafetyLogs)
      );
    } catch {
      // Ignore
    }
  }, [savedSafetyLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.DOLE_INCIDENTS,
        JSON.stringify(doleIncidents)
      );
    } catch {
      // Ignore
    }
  }, [doleIncidents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.APPROVAL_PIN, targetPin);
    } catch {
      // Ignore
    }
  }, [targetPin]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.PIN_APPROVED_STATE,
        String(isPinApproved)
      );
    } catch {
      // Ignore
    }
  }, [isPinApproved]);

  useEffect(() => {
    try {
      if (lastPinApprovedAt) {
        localStorage.setItem(STORAGE_KEYS.LAST_PIN_SYNC_AT, lastPinApprovedAt);
      }
    } catch {
      // Ignore
    }
  }, [lastPinApprovedAt]);

  const requirePinForEdit = useCallback(() => {
    setPinPromptMessage(
      'Editing is locked. Please enter your 6-digit PIN to unlock and make changes.'
    );
    setIsPinModalOpen(true);
  }, []);

  /**
   * Capture-phase guard across the entire application: blocks any tab switch,
   * click, focus, change, submit, or keyboard input on buttons, links, inputs,
   * selects, textareas, or forms anywhere in the app when the 6-digit PIN
   * has not been verified (`!isPinUnlocked`).
   */
  const handleProtectedWorkspaceCapture = useCallback(
    (e: React.SyntheticEvent<HTMLElement>) => {
      if (isPinUnlocked) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Allow clicking the header PIN key button and interacting inside the PIN modal itself
      if (target.closest('[data-allow-when-locked="true"]')) {
        return;
      }

      const interactiveControl = target.closest(
        'a, button, input, select, textarea, form, [role="button"], label, summary'
      );

      if (interactiveControl) {
        e.preventDefault();
        e.stopPropagation();
        if (target instanceof HTMLElement && typeof target.blur === 'function') {
          target.blur();
        }
        requirePinForEdit();
      }
    },
    [isPinUnlocked, requirePinForEdit]
  );

  const handleSelectTab = useCallback(
    (nextTab: ActiveTab) => {
      if (!isPinUnlocked) {
        requirePinForEdit();
        return;
      }
      setActiveTab(nextTab);
    },
    [isPinUnlocked, requirePinForEdit]
  );

  const handleLockDeviceSession = useCallback(() => {
    setIsPinUnlocked(false);
    setPinDeviceSessionJson(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.PIN_DEVICE_SESSION);
    } catch {
      // Ignore
    }
  }, []);

  // Verify 6-Digit PIN, unlock session editing & save on device, auto-close modal, approve all DOLE Incident Reports, and save to JSON
  const handleVerifyPinAndSyncMySql = useCallback(
    async (enteredPin: string, durationHours?: number): Promise<boolean> => {
      const nowTime = formatManilaTime();
      const nowDateStamp = `${metadata.dateFormatted} ${nowTime} PHT`;

      const approvalResult = approveAllIncidentsWithPin(
        doleIncidents,
        enteredPin,
        targetPin,
        nowDateStamp
      );
      if (!approvalResult.approved) {
        return false;
      }

      const hoursToSave = durationHours || deviceSessionHours || 24;
      const newDeviceSession = createPinDeviceSession(Date.now(), hoursToSave);
      const sessionStr = JSON.stringify(newDeviceSession);
      try {
        localStorage.setItem(STORAGE_KEYS.PIN_DEVICE_SESSION, sessionStr);
      } catch {
        // Ignore
      }
      setPinDeviceSessionJson(sessionStr);
      setIsPinUnlocked(true);
      setPinPromptMessage(null);
      setIsPinModalOpen(false);
      setDoleIncidents(approvalResult.updatedReports);
      setIsPinApproved(true);
      setLastPinApprovedAt(nowTime);
      setIsSyncingMySql(true);

      try {
        const res = await fetch('/api/mysql/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin: enteredPin,
            targetPin,
            payload: {
              savedAtMs: lastSavedMs,
              metadata,
              workers,
              activities,
              safetyItems,
              safetyGeneralNotes,
              officerNotes,
              savedSafetyLogs,
              doleIncidents: approvalResult.updatedReports,
            },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setMysqlStatus((prev) => ({
            ...prev,
            connected: true,
            lastSyncedAt: data.lastSyncedAt || nowTime,
          }));
        }
        return true;
      } catch {
        // Offline fallback: PIN approval & unlock are still persisted locally
        return true;
      } finally {
        setIsSyncingMySql(false);
      }
    },
    [
      doleIncidents,
      targetPin,
      lastSavedMs,
      metadata,
      workers,
      activities,
      safetyItems,
      safetyGeneralNotes,
      officerNotes,
      savedSafetyLogs,
      deviceSessionHours,
    ]
  );

  const handleDownloadMySqlDump = useCallback(() => {
    const jsonContent = serializeAstraRecordsToJson({
      metadata,
      workers,
      activities,
      safetyItems,
      safetyGeneralNotes,
      officerNotes,
      savedSafetyLogs,
      doleIncidents,
      pinApproved: isPinApproved,
    });
    const blob = new Blob([jsonContent], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'astra_records.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [
    metadata,
    workers,
    activities,
    safetyItems,
    safetyGeneralNotes,
    officerNotes,
    savedSafetyLogs,
    doleIncidents,
    isPinApproved,
  ]);

  const handleImportJsonRecords = useCallback(
    (rawJson: string): boolean => {
      const parsed = parseAstraRecordsFromJson(rawJson);
      if (!parsed) return false;
      if (parsed.metadata) setMetadata(parsed.metadata);
      setWorkers(parsed.workers);
      setActivities(parsed.activities);
      if (parsed.safetyItems.length > 0) setSafetyItems(deduplicateSafetyItems(parsed.safetyItems));
      if (parsed.safetyGeneralNotes) {
        setSafetyGeneralNotes(parsed.safetyGeneralNotes);
      }
      if (parsed.officerNotes.length > 0) setOfficerNotes(parsed.officerNotes);
      if (parsed.savedSafetyLogs.length > 0) {
        setSavedSafetyLogs(parsed.savedSafetyLogs);
      }
      setDoleIncidents(parsed.doleIncidents);
      return true;
    },
    []
  );

  const totalPresent = computeTotalPresent(workers, shiftSession);
  const doleStats = computeDoleIncidentStats(doleIncidents);

  const handleUpdateMetadata = (newMeta: DmrMetadata) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setMetadata(newMeta);
    });
  };

  const handleUpdateWorker = (updated: Worker) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setWorkers((prev) => {
        const next = updateWorkerProfile(prev, updated);
        try {
          localStorage.setItem(STORAGE_KEYS.WORKERS, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    });
  };

  const handleAddWorker = (newWorker: Omit<Worker, 'id'>) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      const created = createWorkerProfile(newWorker);
      setWorkers((prev) => {
        const next = [...prev, created];
        try {
          localStorage.setItem(STORAGE_KEYS.WORKERS, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    });
  };

  const handleDeleteWorker = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setWorkers((prev) => {
        const next = deleteWorkerProfile(prev, id);
        try {
          localStorage.setItem(STORAGE_KEYS.WORKERS, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    });
  };

  const handleMarkAllPresent = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setWorkers((prev) => {
        const next = prev.map((w) => setWorkerFullDayStatus(w, 'present'));
        try {
          localStorage.setItem(STORAGE_KEYS.WORKERS, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    });
  };

  const handleResetDailyAttendance = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      const resetResult = checkAndApplyDailyManilaReset({
        lastDateKey: null,
        workers,
        activities,
        metadata,
      });
      setWorkers(resetResult.workers);
      setActivities(resetResult.activities);
      setMetadata(resetResult.metadata);
    });
  };

  const handleResetDefault17Pax = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setWorkers(INITIAL_WORKERS);
      setActivities(INITIAL_ACTIVITIES);
      setMetadata({
        ...INITIAL_DMR_METADATA,
        dateFormatted: formatManilaDmrDate(),
      });
    });
  };

  const handleUpdateActivity = (updated: ActivitySection) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setActivities((prev) =>
        prev.map((a) => (a.code === updated.code ? updated : a))
      );
    });
  };

  const handleAddActivity = (newAct: ActivitySection) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setActivities((prev) => addActivityAndResequence(prev, newAct));
    });
  };

  const handleDeleteActivity = (code: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      const result = deleteActivityAndResequence({
        activities,
        workers,
        safetyItems,
        codeToDelete: code,
      });
      setActivities(result.activities);
      setWorkers(result.workers);
      setSafetyItems(result.safetyItems);
    });
  };

  const handleReorderActivities = (fromIndex: number, toIndex: number) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      if (fromIndex === toIndex) return;
      markUserCustomized();
      const result = reorderActivitiesAndResequence({
        activities,
        workers,
        safetyItems,
        fromIndex,
        toIndex,
      });
      setActivities(result.activities);
      setWorkers(result.workers);
      setSafetyItems(result.safetyItems);
    });
  };

  const handleArchiveTodayDmr = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      const todayKey = getManilaDateKey();
      const snapshot = createHistoricalDmrSnapshot({
        dateKey: todayKey,
        workers,
        activities,
        metadata,
        safetyItems,
        officerNotes,
        incidentCount: doleStats.totalIncidents,
      });

      setHistoricalRecords((prev) => {
        const filtered = prev.filter((r) => r.dateKey !== todayKey);
        const updated = [snapshot, ...filtered].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        try {
          localStorage.setItem(STORAGE_KEYS.HISTORICAL_DMR, JSON.stringify(updated));
        } catch {
          // Ignore
        }
        return updated;
      });
    });
  };

  const handleRestoreDmrSnapshot = (record: HistoricalDmrRecord) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      if (record.workersSnapshot && record.workersSnapshot.length > 0) {
        setWorkers(record.workersSnapshot);
        try {
          localStorage.setItem(STORAGE_KEYS.WORKERS, JSON.stringify(record.workersSnapshot));
        } catch {
          // Ignore
        }
      }
      setActiveTab('attendance');
    });
  };

  const handleAddOfficerNote = (newNote: Omit<SafetyOfficerNote, 'id'>) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setOfficerNotes((prev) => [
        { ...newNote, id: `note-${Date.now()}` },
        ...prev,
      ]);
    });
  };

  const handleUpdateOfficerNote = (updated: SafetyOfficerNote) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setOfficerNotes((prev) =>
        prev.map((n) => (n.id === updated.id ? updated : n))
      );
    });
  };

  const handleDeleteOfficerNote = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setOfficerNotes((prev) => prev.filter((n) => n.id !== id));
    });
  };

  const handleAddDoleIncident = (newIncident: DoleIncidentReport) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setDoleIncidents((prev) => [newIncident, ...prev]);
      if (!newIncident.pinApproved) {
        setIsPinApproved(false);
      }
    });
  };

  const handleUpdateDoleIncident = (updated: DoleIncidentReport) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setDoleIncidents((prev) =>
        prev.map((inc) => (inc.id === updated.id ? updated : inc))
      );
    });
  };

  const handleDeleteDoleIncident = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      markUserCustomized();
      setDoleIncidents((prev) => prev.filter((inc) => inc.id !== id));
    });
  };

  const safetyOfficerWorker = workers.find(
    (w) => w.position === 'Safety Officer II' && w.status === 'present'
  );
  const officerName = safetyOfficerWorker ? safetyOfficerWorker.name : 'Alex';

  const handleQuickCopyDmr = async () => {
    if (!isPinUnlocked) {
      requirePinForEdit();
      return;
    }
    const reportText = generateDmrReportText(
      metadata,
      workers,
      activities,
      false,
      safetyItems,
      shiftSession
    );
    try {
      await navigator.clipboard.writeText(reportText);
      setQuickCopied(true);
      setTimeout(() => setQuickCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = reportText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setQuickCopied(true);
      setTimeout(() => setQuickCopied(false), 2500);
    }
  };

  const pinButtonTooltip = isPinUnlocked
    ? `Editing Unlocked via 6-Digit PIN (${lastPinApprovedAt || 'Verified'})`
    : 'Editing Locked — Tap to Enter 6-Digit PIN';

  return (
    <div
      onClickCapture={handleProtectedWorkspaceCapture}
      onChangeCapture={handleProtectedWorkspaceCapture}
      onKeyDownCapture={handleProtectedWorkspaceCapture}
      onSubmitCapture={handleProtectedWorkspaceCapture}
      onFocusCapture={handleProtectedWorkspaceCapture}
      className="min-h-screen flex flex-col bg-field-bg text-field-ink pb-bottom-nav lg:pb-10"
    >
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 min-h-12 sm:min-h-14 bg-slate-900 text-white border-b border-slate-800 pt-safe px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSelectTab('attendance');
          }}
          className="text-[13px] sm:text-lg font-bold tracking-tight text-white whitespace-nowrap truncate min-w-0"
        >
          <span className="sm:hidden">ASTRA DMR</span>
          <span className="hidden sm:inline">ASTRA Safety &amp; DMR</span>
        </a>

        {/* Zone 2: Clean single-line text navigation links on desktop */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="hidden lg:flex items-center gap-3 xl:gap-5 text-xs xl:text-sm font-medium text-slate-100 min-w-0 overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            onClick={() => handleSelectTab('attendance')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'attendance'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            Workers ({totalPresent} Pax)
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('activities')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'activities'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            Activities
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('calendar')}
            data-testid="nav-dmr-calendar"
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'calendar'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            Calendar & Hours
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('incidents')}
            data-testid="nav-dole-incidents"
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'incidents'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            Incident Report ({doleIncidents.length})
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('notes')}
            data-testid="nav-officer-notes"
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'notes'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            Officer Notes ({officerNotes.length})
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab('report')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'report'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            DMR Preview
          </button>
        </nav>

        {/* Zone 3: Clean Icon-Only 6-Digit PIN Key Button (No Dot) + Copy DMR CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-allow-when-locked="true"
            onClick={() => {
              setPinPromptMessage(null);
              setIsPinModalOpen(true);
            }}
            data-testid="header-pin-btn"
            aria-label={pinButtonTooltip}
            title={pinButtonTooltip}
            className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isPinUnlocked
                ? 'bg-slate-800 border-emerald-500 text-emerald-400 hover:bg-slate-700'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <KeyRound className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleQuickCopyDmr}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              quickCopied
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            {quickCopied ? (
              <>
                <Check className="w-4 h-4 text-white shrink-0" />
                <span className="hidden sm:inline">Copied</span>
                <span className="tabular-nums">({totalPresent})</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="w-4 h-4 text-white shrink-0" />
                <span className="hidden sm:inline">Copy DMR</span>
                <span className="tabular-nums">({totalPresent})</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Container: Protected by 6-Digit PIN Edit Guard */}
      <main
        onClickCapture={handleProtectedWorkspaceCapture}
        onChangeCapture={handleProtectedWorkspaceCapture}
        onKeyDownCapture={handleProtectedWorkspaceCapture}
        onSubmitCapture={handleProtectedWorkspaceCapture}
        className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4 pb-6 space-y-3 sm:space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 lg:gap-6 items-start">
          {/* Left / Primary Column */}
          <div
            className={`${
              activeTab === 'report' ? 'lg:col-span-7' : 'lg:col-span-7 xl:col-span-8'
            }`}
          >
            {activeTab === 'attendance' && (
              <AttendanceTab
                workers={workers}
                activities={activities}
                metadata={metadata}
                safetyItems={safetyItems}
                shiftSession={shiftSession}
                onChangeShiftSession={setShiftSession}
                onUpdateMetadata={handleUpdateMetadata}
                onUpdateWorker={handleUpdateWorker}
                onAddWorker={handleAddWorker}
                onDeleteWorker={handleDeleteWorker}
                onMarkAllPresent={handleMarkAllPresent}
                onResetDailyAttendance={handleResetDailyAttendance}
                onResetDefault17Pax={handleResetDefault17Pax}
                onUpdateActivity={handleUpdateActivity}
                liveWeather={liveWeather}
                isFetchingWeather={isFetchingWeather}
                selectedWeatherLocationId={selectedWeatherLocationId}
                includeTempInDmrWeather={includeTempInDmrWeather}
                customGpsLocation={customGpsLocation}
                onChangeWeatherLocation={handleChangeWeatherLocation}
                onRefreshLiveWeather={handleRefreshLiveWeather}
                onUseGpsWeather={handleUseGpsWeatherLocation}
                onToggleIncludeTempInDmr={handleToggleIncludeTempInDmr}
              />
            )}

            {activeTab === 'activities' && (
              <ActivitiesTab
                activities={activities}
                workers={workers}
                onUpdateActivity={handleUpdateActivity}
                onAddActivity={handleAddActivity}
                onDeleteActivity={handleDeleteActivity}
                onReorderActivities={handleReorderActivities}
                onUpdateWorker={handleUpdateWorker}
              />
            )}

            {activeTab === 'calendar' && (
              <HistoricalDmrCalendarTab
                records={historicalRecords}
                onArchiveTodayDmr={handleArchiveTodayDmr}
                onRestoreDmrSnapshot={handleRestoreDmrSnapshot}
                todayDateKey={getManilaDateKey()}
                projectName={metadata.projectName}
              />
            )}

            {activeTab === 'incidents' && (
              <DoleIncidentTab
                incidents={doleIncidents}
                workers={workers}
                metadata={metadata}
                officerName={officerName}
                isPinApproved={
                  isPinUnlocked && isPinApproved && doleStats.pendingPinCount === 0
                }
                onAddIncident={handleAddDoleIncident}
                onUpdateIncident={handleUpdateDoleIncident}
                onDeleteIncident={handleDeleteDoleIncident}
                onOpenPinModal={() => setIsPinModalOpen(true)}
                onDownloadMySqlDump={handleDownloadMySqlDump}
                onImportJsonRecords={handleImportJsonRecords}
              />
            )}

            {activeTab === 'notes' && (
              <OfficerNotesTab
                notes={officerNotes}
                officerName={officerName}
                projectName={metadata.projectName}
                dateFormatted={metadata.dateFormatted}
                onAddNote={handleAddOfficerNote}
                onUpdateNote={handleUpdateOfficerNote}
                onDeleteNote={handleDeleteOfficerNote}
              />
            )}

            {activeTab === 'report' && (
              <div className="lg:hidden">
                <DmrPreviewPanel
                  metadata={metadata}
                  workers={workers}
                  activities={activities}
                  safetyItems={safetyItems}
                  officerNotes={officerNotes}
                  shiftSession={shiftSession}
                  onChangeShiftSession={setShiftSession}
                  onOpenCalendar={() => handleSelectTab('calendar')}
                  onUpdateMetadata={handleUpdateMetadata}
                  liveWeather={liveWeather}
                  isFetchingWeather={isFetchingWeather}
                  selectedWeatherLocationId={selectedWeatherLocationId}
                  includeTempInDmrWeather={includeTempInDmrWeather}
                  customGpsLocation={customGpsLocation}
                  onChangeWeatherLocation={handleChangeWeatherLocation}
                  onRefreshLiveWeather={handleRefreshLiveWeather}
                  onToggleIncludeTempInDmr={handleToggleIncludeTempInDmr}
                />
              </div>
            )}

            {activeTab === 'report' && (
              <div className="hidden lg:block">
                <AttendanceTab
                  workers={workers}
                  activities={activities}
                  metadata={metadata}
                  safetyItems={safetyItems}
                  shiftSession={shiftSession}
                  onChangeShiftSession={setShiftSession}
                  onUpdateMetadata={handleUpdateMetadata}
                  onUpdateWorker={handleUpdateWorker}
                  onAddWorker={handleAddWorker}
                  onDeleteWorker={handleDeleteWorker}
                  onMarkAllPresent={handleMarkAllPresent}
                  onResetDailyAttendance={handleResetDailyAttendance}
                  onResetDefault17Pax={handleResetDefault17Pax}
                  onUpdateActivity={handleUpdateActivity}
                  liveWeather={liveWeather}
                  isFetchingWeather={isFetchingWeather}
                  selectedWeatherLocationId={selectedWeatherLocationId}
                  includeTempInDmrWeather={includeTempInDmrWeather}
                  customGpsLocation={customGpsLocation}
                  onChangeWeatherLocation={handleChangeWeatherLocation}
                  onRefreshLiveWeather={handleRefreshLiveWeather}
                  onUseGpsWeather={handleUseGpsWeatherLocation}
                  onToggleIncludeTempInDmr={handleToggleIncludeTempInDmr}
                />
              </div>
            )}
          </div>

          {/* Right / Live DMR Output Column (Always visible on Desktop lg+, or via Report Tab on Mobile) */}
          <aside
            aria-label="Live Daily Manpower Report Output"
            className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20"
          >
            <DmrPreviewPanel
              metadata={metadata}
              workers={workers}
              activities={activities}
              safetyItems={safetyItems}
              officerNotes={officerNotes}
              shiftSession={shiftSession}
              onChangeShiftSession={setShiftSession}
              onOpenCalendar={() => handleSelectTab('calendar')}
              onUpdateMetadata={handleUpdateMetadata}
              liveWeather={liveWeather}
              isFetchingWeather={isFetchingWeather}
              selectedWeatherLocationId={selectedWeatherLocationId}
              includeTempInDmrWeather={includeTempInDmrWeather}
              customGpsLocation={customGpsLocation}
              onChangeWeatherLocation={handleChangeWeatherLocation}
              onRefreshLiveWeather={handleRefreshLiveWeather}
              onToggleIncludeTempInDmr={handleToggleIncludeTempInDmr}
            />
          </aside>
        </div>
      </main>

      {/* 6-Digit PIN Approval & cPanel MySQL Sync Modal */}
      <PinApprovalModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        targetPin={targetPin}
        onUpdateTargetPin={setTargetPin}
        isPinApproved={isPinApproved && doleStats.pendingPinCount === 0}
        isPinUnlocked={isPinUnlocked}
        deviceSessionRemainingLabel={formatRemainingPinDeviceSession(
          pinDeviceSessionJson
        )}
        deviceSessionHours={deviceSessionHours}
        onChangeDeviceSessionHours={setDeviceSessionHours}
        pinPromptMessage={pinPromptMessage}
        onLockSession={handleLockDeviceSession}
        lastPinApprovedAt={lastPinApprovedAt}
        pendingIncidentCount={doleStats.pendingPinCount}
        mysqlStatus={mysqlStatus}
        isSyncingMySql={isSyncingMySql}
        onVerifyAndApproveAll={handleVerifyPinAndSyncMySql}
        onDownloadMySqlDump={handleDownloadMySqlDump}
      />

      {/* Fixed Bottom Navigation Tab Bar for Android / iOS Native App Feel */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-field-surface border-t border-field-line grid grid-cols-6 items-stretch h-14 pb-safe px-0.5"
      >
        <button
          type="button"
          onClick={() => handleSelectTab('attendance')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer ${
            activeTab === 'attendance'
              ? 'text-field-accent font-bold'
              : 'text-slate-600 hover:text-field-ink font-medium'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none tracking-tight mt-0.5 whitespace-nowrap">
            Workers
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('activities')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer ${
            activeTab === 'activities'
              ? 'text-field-accent font-bold'
              : 'text-slate-600 hover:text-field-ink font-medium'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none tracking-tight mt-0.5 whitespace-nowrap">
            Activities
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('calendar')}
          data-testid="mobile-nav-dmr-calendar"
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer ${
            activeTab === 'calendar'
              ? 'text-field-accent font-bold'
              : 'text-slate-600 hover:text-field-ink font-medium'
          }`}
        >
          <CalendarIcon className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none tracking-tight mt-0.5 whitespace-nowrap">
            Calendar
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('incidents')}
          data-testid="mobile-nav-dole-incidents"
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer ${
            activeTab === 'incidents'
              ? 'text-field-accent font-bold'
              : 'text-slate-600 hover:text-field-ink font-medium'
          }`}
        >
          <FileWarning className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none tracking-tight mt-0.5 whitespace-nowrap">
            IR ({doleIncidents.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('notes')}
          data-testid="mobile-nav-officer-notes"
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer ${
            activeTab === 'notes'
              ? 'text-field-accent font-bold'
              : 'text-slate-600 hover:text-field-ink font-medium'
          }`}
        >
          <NotebookPen className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none tracking-tight mt-0.5 whitespace-nowrap">
            Notes
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('report')}
          className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer ${
            activeTab === 'report'
              ? 'text-field-accent font-bold'
              : 'text-slate-600 hover:text-field-ink font-medium'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[11px] font-semibold leading-none tracking-tight mt-0.5 whitespace-nowrap">
            DMR
          </span>
        </button>
      </nav>
    </div>
  );
}
