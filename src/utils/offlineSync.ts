import {
  DmrMetadata,
  Worker,
  ActivitySection,
  SafetyChecklistItem,
  SavedSafetyInspectionLog,
  computeTotalPresent,
  generateDmrReportText,
  formatDmrWeatherText,
} from './dmrLogic';

export type SyncState =
  | 'local_only'
  | 'offline_queued'
  | 'syncing'
  | 'synced'
  | 'error';

export interface WorkspaceCloudPayload {
  ownerId: string;
  projectName: string;
  dateFormatted: string;
  weather: string;
  greeting: string;
  companyTag: string;
  totalPresent: number;
  dmrReportText: string;
  safetyGeneralNotes: string;
  workersPayload: string;
  activitiesPayload: string;
  safetyChecklistPayload: string;
}

export interface SafetyLogCloudPayload {
  ownerId: string;
  logId: string;
  savedAt: string;
  dateFormatted: string;
  projectName: string;
  officerName: string;
  weather: string;
  generalNotes: string;
  passedCount: number;
  actionCount: number;
  totalItems: number;
  totalPhotos: number;
  summaryText: string;
}

function clampString(val: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = (val || '').trim();
  const base = trimmed.length >= minLen ? trimmed : fallback;
  return base.slice(0, maxLen);
}

export function sanitizeId(id: string): string {
  const cleaned = (id || 'item_1').replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 128) || 'item_1';
}

export function buildWorkspaceCloudPayload(
  ownerId: string,
  metadata: DmrMetadata,
  workers: Worker[],
  activities: ActivitySection[],
  safetyItems: SafetyChecklistItem[],
  safetyGeneralNotes: string
): WorkspaceCloudPayload {
  const dmrText = generateDmrReportText(
    metadata,
    workers,
    activities,
    true,
    safetyItems
  );

  // Strip raw base64 dataUrl from safetyChecklistPayload so Firestore document stays well under 1MB limit
  const lightweightSafety = safetyItems.map((item) => ({
    ...item,
    photos: (item.photos || []).map((p) => ({
      id: p.id,
      caption: p.caption,
      timestamp: p.timestamp,
      dataUrl: '', // Kept in local IndexedDB/localStorage; metadata synced to cloud
    })),
  }));

  const workersJson = JSON.stringify(workers).slice(0, 50000);
  const activitiesJson = JSON.stringify(activities).slice(0, 30000);
  const safetyJson = JSON.stringify(lightweightSafety).slice(0, 50000);
  const combinedWeather = formatDmrWeatherText(metadata, 'full_day');

  return {
    ownerId: sanitizeId(ownerId),
    projectName: clampString(metadata.projectName, 1, 200, '_VERTEX   CENTRAL'),
    dateFormatted: clampString(metadata.dateFormatted, 1, 100, 'Oct.31,2026'),
    weather: clampString(combinedWeather, 1, 100, 'SUNNY DAY'),
    greeting: clampString(metadata.greeting, 1, 200, 'Good Morning ACDC'),
    companyTag: clampString(metadata.companyTag, 1, 60, 'ACDC'),
    totalPresent: Math.max(0, Math.min(1000, computeTotalPresent(workers))),
    dmrReportText: clampString(dmrText, 1, 20000, 'Daily Manpower Report'),
    safetyGeneralNotes: (safetyGeneralNotes || '').slice(0, 5000),
    workersPayload: workersJson.length >= 2 ? workersJson : '[]',
    activitiesPayload: activitiesJson.length >= 2 ? activitiesJson : '[]',
    safetyChecklistPayload: safetyJson.length >= 2 ? safetyJson : '[]',
  };
}

export function buildSafetyLogCloudPayload(
  ownerId: string,
  log: SavedSafetyInspectionLog
): SafetyLogCloudPayload {
  const lines = [
    `Safety Inspection Log (${log.dateFormatted} - ${log.savedAt})`,
    `Project: ${log.projectName} | Officer: ${log.officerName} | Weather: ${log.weather}`,
    `Compliance: ${log.passedCount}/${log.totalItems} Safe | Hazards: ${log.actionCount} | Photos: ${log.totalPhotos}`,
    `Notes: ${log.generalNotes || 'None'}`,
  ];

  return {
    ownerId: sanitizeId(ownerId),
    logId: sanitizeId(log.id),
    savedAt: clampString(log.savedAt, 1, 60, '08:00 AM'),
    dateFormatted: clampString(log.dateFormatted, 1, 100, 'Oct.31,2026'),
    projectName: clampString(log.projectName, 1, 200, '_VERTEX   CENTRAL'),
    officerName: clampString(log.officerName, 1, 120, 'Alex'),
    weather: clampString(log.weather, 1, 100, 'SUNNY DAY'),
    generalNotes: (log.generalNotes || '').slice(0, 5000),
    passedCount: Math.max(0, Math.min(500, log.passedCount)),
    actionCount: Math.max(0, Math.min(500, log.actionCount)),
    totalItems: Math.max(0, Math.min(500, log.totalItems)),
    totalPhotos: Math.max(0, Math.min(500, log.totalPhotos)),
    summaryText: clampString(lines.join('\n'), 1, 20000, 'Safety Inspection Summary'),
  };
}
