/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Layers,
  ShieldCheck,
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
  computeSafetyInspectionStats,
  setWorkerFullDayStatus,
  generateDmrReportText,
  getManilaDateKey,
  formatManilaDmrDate,
  formatManilaTime,
  resetWorkersDailyAttendance,
  checkAndApplyDailyManilaReset,
} from './utils/dmrLogic';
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
  generateSafetyChecklistFromActivities,
  deduplicateSafetyItems,
} from './utils/activitySafetyMapping';
import { AttendanceTab } from './components/AttendanceTab';
import { ActivitiesTab } from './components/ActivitiesTab';
import { SafetyInspectionTab } from './components/SafetyInspectionTab';
import { HistoricalDmrCalendarTab } from './components/HistoricalDmrCalendarTab';
import { OfficerNotesTab } from './components/OfficerNotesTab';
import { DoleIncidentTab } from './components/DoleIncidentTab';
import { PinApprovalModal } from './components/PinApprovalModal';
import { DmrPreviewPanel } from './components/DmrPreviewPanel';
import { useOnlineStatus } from './hooks/usePWAInstall';

type ActiveTab =
  | 'attendance'
  | 'activities'
  | 'safety'
  | 'calendar'
  | 'incidents'
  | 'notes'
  | 'report';

const STORAGE_KEYS = {
  WORKERS: 'acdc_dmr_workers_v1',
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
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('attendance');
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

  const [workers, setWorkers] = useState<Worker[]>(() => {
    try {
      const todayKey = getManilaDateKey();
      const lastDateKey = localStorage.getItem(STORAGE_KEYS.LAST_MANILA_DATE_KEY);
      const saved = localStorage.getItem(STORAGE_KEYS.WORKERS);
      const baseWorkers: Worker[] = saved ? JSON.parse(saved) : INITIAL_WORKERS;
      if (lastDateKey !== todayKey) {
        return resetWorkersDailyAttendance(baseWorkers);
      }
      return baseWorkers;
    } catch {
      return resetWorkersDailyAttendance(INITIAL_WORKERS);
    }
  });

  const [activities, setActivities] = useState<ActivitySection[]>(() => {
    try {
      const todayKey = getManilaDateKey();
      const lastDateKey = localStorage.getItem(STORAGE_KEYS.LAST_MANILA_DATE_KEY);
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITIES);
      const baseActivities: ActivitySection[] = saved
        ? JSON.parse(saved)
        : INITIAL_ACTIVITIES;
      if (lastDateKey !== todayKey) {
        return baseActivities.map((a) => ({
          ...a,
          morningPhotoTaken: false,
          afternoonPhotoTaken: false,
          morningPhotoTime: undefined,
          afternoonPhotoTime: undefined,
        }));
      }
      return baseActivities;
    } catch {
      return INITIAL_ACTIVITIES;
    }
  });

  const [metadata, setMetadata] = useState<DmrMetadata>(() => {
    const todayManilaDate = formatManilaDmrDate();
    try {
      const todayKey = getManilaDateKey();
      const lastDateKey = localStorage.getItem(STORAGE_KEYS.LAST_MANILA_DATE_KEY);
      const saved = localStorage.getItem(STORAGE_KEYS.META);
      const baseMeta: DmrMetadata = saved
        ? JSON.parse(saved)
        : { ...INITIAL_DMR_METADATA, dateFormatted: todayManilaDate };
      if (lastDateKey !== todayKey) {
        return { ...baseMeta, dateFormatted: todayManilaDate };
      }
      return baseMeta;
    } catch {
      return { ...INITIAL_DMR_METADATA, dateFormatted: todayManilaDate };
    }
  });

  // Record today's Asia/Manila date key and automatically reset attendance when a new Manila day starts
  useEffect(() => {
    const applyManilaDailyCheck = () => {
      try {
        const lastKey = localStorage.getItem(STORAGE_KEYS.LAST_MANILA_DATE_KEY);
        const currentKey = getManilaDateKey();
        if (lastKey !== currentKey) {
          localStorage.setItem(STORAGE_KEYS.LAST_MANILA_DATE_KEY, currentKey);
          setWorkers((prev) => resetWorkersDailyAttendance(prev));
          setActivities((prev) =>
            prev.map((a) => ({
              ...a,
              morningPhotoTaken: false,
              afternoonPhotoTaken: false,
              morningPhotoTime: undefined,
              afternoonPhotoTime: undefined,
            }))
          );
          setMetadata((prev) => ({
            ...prev,
            dateFormatted: formatManilaDmrDate(),
          }));
        }
      } catch {
        // Ignore storage error
      }
    };

    applyManilaDailyCheck();
    const intervalId = window.setInterval(applyManilaDailyCheck, 60000);
    return () => window.clearInterval(intervalId);
  }, []);

  const [safetyItems, setSafetyItems] = useState<SafetyChecklistItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SAFETY);
      const baseItems: SafetyChecklistItem[] = saved ? JSON.parse(saved) : INITIAL_SAFETY_ITEMS;
      const cleanBase = deduplicateSafetyItems(Array.isArray(baseItems) ? baseItems : INITIAL_SAFETY_ITEMS);
      return generateSafetyChecklistFromActivities(INITIAL_ACTIVITIES, INITIAL_WORKERS, cleanBase);
    } catch {
      return generateSafetyChecklistFromActivities(INITIAL_ACTIVITIES, INITIAL_WORKERS, INITIAL_SAFETY_ITEMS);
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

  // Load saved records from astra_records.json on boot if available (respecting daily Asia/Manila attendance reset)
  useEffect(() => {
    if (!isOnline) return;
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
            if (parsed) {
              const todayManilaDate = formatManilaDmrDate();
              const isSameManilaDay =
                parsed.metadata?.dateFormatted === todayManilaDate;
              if (!localStorage.getItem(STORAGE_KEYS.WORKERS)) {
                setWorkers(
                  isSameManilaDay
                    ? parsed.workers
                    : resetWorkersDailyAttendance(parsed.workers)
                );
              }
              if (!localStorage.getItem(STORAGE_KEYS.ACTIVITIES)) {
                setActivities(parsed.activities);
              }
              if (!localStorage.getItem(STORAGE_KEYS.META) && parsed.metadata) {
                setMetadata({
                  ...parsed.metadata,
                  dateFormatted: todayManilaDate,
                });
              }
              if (!localStorage.getItem(STORAGE_KEYS.DOLE_INCIDENTS)) {
                const nonSampleIncidents = (parsed.doleIncidents || []).filter(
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
      });
  }, [isOnline]);

  // Automatically save any edited or added records directly into astra_records.json when unlocked
  useEffect(() => {
    if (!isPinUnlocked || !isOnline) return;
    fetch('/api/records/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetPin,
        payload: {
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
    isPinUnlocked,
    isOnline,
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
      setMetadata(newMeta);
    });
  };

  const handleUpdateWorker = (updated: Worker) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setWorkers((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    });
  };

  const handleAddWorker = (newWorker: Omit<Worker, 'id'>) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      const id = `w-${Date.now()}`;
      setWorkers((prev) => [...prev, { ...newWorker, id }]);
    });
  };

  const handleDeleteWorker = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setWorkers((prev) => prev.filter((w) => w.id !== id));
    });
  };

  const handleMarkAllPresent = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setWorkers((prev) =>
        prev.map((w) => setWorkerFullDayStatus(w, 'present'))
      );
    });
  };

  const handleResetDailyAttendance = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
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
      setActivities((prev) =>
        prev.map((a) => (a.code === updated.code ? updated : a))
      );
    });
  };

  const handleAddActivity = (newAct: ActivitySection) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setActivities((prev) => [...prev, newAct]);
    });
  };

  const handleDeleteActivity = (code: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setActivities((prev) => prev.filter((a) => a.code !== code));
    });
  };

  const handleUpdateSafetyItem = (updated: SafetyChecklistItem) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSafetyItems((prev) =>
        prev.map((i) => (i.id === updated.id ? updated : i))
      );
    });
  };

  const handleAddSafetyItem = (newItem: Omit<SafetyChecklistItem, 'id'>) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSafetyItems((prev) => [
        ...prev,
        { ...newItem, id: `sc-${Date.now()}` },
      ]);
    });
  };

  const handleDeleteSafetyItem = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSafetyItems((prev) => prev.filter((i) => i.id !== id));
    });
  };

  const handleMarkAllSafe = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSafetyItems((prev) => prev.map((i) => ({ ...i, status: 'pass' })));
    });
  };

  const handleSyncActivitiesWithSafety = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSafetyItems((prev) => {
        const synced = generateSafetyChecklistFromActivities(activities, workers, prev);
        try {
          localStorage.setItem(STORAGE_KEYS.SAFETY, JSON.stringify(synced));
        } catch {
          // Ignore
        }
        return synced;
      });
    });
  };

  const handleArchiveTodayDmr = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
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

  const handleUpdateGeneralNotes = (notes: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSafetyGeneralNotes(notes);
    });
  };

  const handleAddOfficerNote = (newNote: Omit<SafetyOfficerNote, 'id'>) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setOfficerNotes((prev) => [
        { ...newNote, id: `note-${Date.now()}` },
        ...prev,
      ]);
    });
  };

  const handleUpdateOfficerNote = (updated: SafetyOfficerNote) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setOfficerNotes((prev) =>
        prev.map((n) => (n.id === updated.id ? updated : n))
      );
    });
  };

  const handleDeleteOfficerNote = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setOfficerNotes((prev) => prev.filter((n) => n.id !== id));
    });
  };

  const handleAddDoleIncident = (newIncident: DoleIncidentReport) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setDoleIncidents((prev) => [newIncident, ...prev]);
      if (!newIncident.pinApproved) {
        setIsPinApproved(false);
      }
    });
  };

  const handleUpdateDoleIncident = (updated: DoleIncidentReport) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setDoleIncidents((prev) =>
        prev.map((inc) => (inc.id === updated.id ? updated : inc))
      );
    });
  };

  const handleDeleteDoleIncident = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setDoleIncidents((prev) => prev.filter((inc) => inc.id !== id));
    });
  };

  const safetyOfficerWorker = workers.find(
    (w) => w.position === 'Safety Officer II' && w.status === 'present'
  );
  const officerName = safetyOfficerWorker ? safetyOfficerWorker.name : 'Alex';

  const handleSaveSafetyInspectionLog = () => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      const stats = computeSafetyInspectionStats(safetyItems);
      const savedAt = `${formatManilaTime()} PHT`;
      const logId = `log_${Date.now()}`;
      const newLog: SavedSafetyInspectionLog = {
        id: logId,
        savedAt,
        dateFormatted: metadata.dateFormatted || formatManilaDmrDate(),
        projectName: metadata.projectName,
        officerName,
        weather: metadata.weather,
        generalNotes: safetyGeneralNotes,
        passedCount: stats.passedCount,
        actionCount: stats.actionCount,
        totalItems: stats.totalItems,
        totalPhotos: stats.totalPhotos,
        itemsSnapshot: safetyItems,
      };
      setSavedSafetyLogs((prev) => [newLog, ...prev]);
    });
  };

  const handleDeleteSavedSafetyLog = (id: string) => {
    guardMutationWithPin(isPinUnlocked, requirePinForEdit, () => {
      setSavedSafetyLogs((prev) => prev.filter((l) => l.id !== id));
    });
  };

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
      className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 lg:pb-10"
    >
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSelectTab('attendance');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          ASTRA Safety & DMR
        </a>

        {/* Zone 2: Clean single-line text navigation links on desktop */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="hidden md:flex items-center gap-4 lg:gap-5 text-sm font-medium text-slate-300"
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
            onClick={() => handleSelectTab('safety')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'safety'
                ? 'text-amber-400 underline underline-offset-8 decoration-2'
                : 'hover:text-white'
            }`}
          >
            Safety Inspection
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
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              quickCopied
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            {quickCopied ? (
              <>
                <Check className="w-4 h-4 text-white shrink-0" />
                <span>Copied ({totalPresent} Pax)</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="w-4 h-4 text-white shrink-0" />
                <span>Copy DMR ({totalPresent} Pax)</span>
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
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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
                onUpdateSafetyItem={handleUpdateSafetyItem}
                onAddSafetyItem={handleAddSafetyItem}
                onDeleteSafetyItem={handleDeleteSafetyItem}
                onMarkAllSafe={handleMarkAllSafe}
                onUpdateActivity={handleUpdateActivity}
              />
            )}

            {activeTab === 'activities' && (
              <ActivitiesTab
                activities={activities}
                workers={workers}
                onUpdateActivity={handleUpdateActivity}
                onAddActivity={handleAddActivity}
                onDeleteActivity={handleDeleteActivity}
                onUpdateWorker={handleUpdateWorker}
              />
            )}

            {activeTab === 'safety' && (
              <SafetyInspectionTab
                items={safetyItems}
                officerName={officerName}
                projectName={metadata.projectName}
                dateFormatted={metadata.dateFormatted}
                weather={metadata.weather}
                generalNotes={safetyGeneralNotes}
                savedLogs={savedSafetyLogs}
                onUpdateGeneralNotes={handleUpdateGeneralNotes}
                onUpdateItem={handleUpdateSafetyItem}
                onAddItem={handleAddSafetyItem}
                onDeleteItem={handleDeleteSafetyItem}
                onMarkAllCompliant={handleMarkAllSafe}
                onSaveInspectionLog={handleSaveSafetyInspectionLog}
                onDeleteSavedLog={handleDeleteSavedSafetyLog}
                activities={activities}
                workers={workers}
                onSyncActivitiesWithSafety={handleSyncActivitiesWithSafety}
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
                  onUpdateSafetyItem={handleUpdateSafetyItem}
                  onAddSafetyItem={handleAddSafetyItem}
                  onDeleteSafetyItem={handleDeleteSafetyItem}
                  onMarkAllSafe={handleMarkAllSafe}
                  onUpdateActivity={handleUpdateActivity}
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
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 grid grid-cols-7 items-center h-16 pb-safe px-0.5"
      >
        <button
          type="button"
          onClick={() => handleSelectTab('attendance')}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'attendance'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            Workers
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('activities')}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'activities'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            Activities
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('safety')}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'safety'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <ShieldCheck className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            Safety
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('calendar')}
          data-testid="mobile-nav-dmr-calendar"
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'calendar'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <CalendarIcon className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            Calendar
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('incidents')}
          data-testid="mobile-nav-dole-incidents"
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'incidents'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <FileWarning className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            IR ({doleIncidents.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('notes')}
          data-testid="mobile-nav-officer-notes"
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'notes'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <NotebookPen className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            Notes
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('report')}
          className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
            activeTab === 'report'
              ? 'text-amber-700 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[9px] tracking-tight mt-0.5 whitespace-nowrap">
            DMR
          </span>
        </button>
      </nav>
    </div>
  );
}
