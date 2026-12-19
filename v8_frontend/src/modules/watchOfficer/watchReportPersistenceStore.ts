import { useEffect, useState } from 'react';
import type { FemaLifelineEntry } from '../sitrep/types/ExecutiveSitRepPayload';
import type { OptionalReportMapAttachment } from './ics201ReportModel';
import { formatIncidentIdentifier } from './ics201ReportModel';
import type { ReportPhotoAttachment } from './reportAttachmentsModel';
import type { ReportTypeSchemaData } from './reportOutputTemplates';
import type { ReportProcedureChecklistState } from './reportProcedureChecklistModel';
import type { WatchReportEntry, WatchReportType } from './types';

export type PersistedReportStatus = 'DRAFT' | 'PUBLISHED';

export interface PersistedReportSnapshot {
  snapshotId: string;
  status: PersistedReportStatus;
  isExercise: 0 | 1;
  savedAtIso: string;
  publishedAtIso?: string;
  publishedBy?: string;
  outputFormat?: string;
  parentPublishedId?: string;
  reportType: WatchReportType;
  title: string;
  hasCustomTitle: boolean;
  hazardLabel: string;
  hasCustomHazardLabel: boolean;
  urgencyTag: string;
  reportId: string;
  hasManualReportId: boolean;
  updateNumber: number;
  reportDateTime: string;
  reportTimeZone: string;
  executiveSummary: string;
  executiveSummarySource: string;
  locationArea: string;
  schemaData: ReportTypeSchemaData;
  femaLifelines: FemaLifelineEntry[];
  includeLifelines: boolean;
  includeForecast: boolean;
  includeWeatherAlerts?: boolean;
  includeEocStatus?: boolean;
  specialNotes?: string;
  includeGeneralMessages?: boolean;
  forecastLocationQuery: string;
  hasCustomForecastLocation: boolean;
  procedureChecklist: ReportProcedureChecklistState;
  photoAttachments: ReportPhotoAttachment[];
  mapAttachment: OptionalReportMapAttachment;
  entries: WatchReportEntry[];
}

const WORKING_KEY_LIVE = 'cem_v8_report_working_draft_live';
const WORKING_KEY_EXERCISE = 'cem_v8_report_working_draft_exercise';
const DRAFTS_KEY_LIVE = 'cem_v8_report_saved_drafts_live';
const DRAFTS_KEY_EXERCISE = 'cem_v8_report_saved_drafts_exercise';
const PUBLISHED_KEY_LIVE = 'cem_v8_report_published_archive_live';
const PUBLISHED_KEY_EXERCISE = 'cem_v8_report_published_archive_exercise';
const ARCHIVE_CHANGED_EVENT = 'cem:watch-report-archive-changed';

const MAX_SAVED_DRAFTS = 25;
const MAX_PUBLISHED_ARCHIVE = 50;

function workingKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? WORKING_KEY_EXERCISE : WORKING_KEY_LIVE;
}

function draftsKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? DRAFTS_KEY_EXERCISE : DRAFTS_KEY_LIVE;
}

function publishedKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? PUBLISHED_KEY_EXERCISE : PUBLISHED_KEY_LIVE;
}

function makeSnapshotId(prefix: 'draft' | 'pub'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function notifyArchiveChanged(exerciseFlag: 0 | 1): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ARCHIVE_CHANGED_EVENT, { detail: { exerciseFlag } }));
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Strip oversized embedded image data if localStorage quota is tight,
 * preserving vault metadata, SHA-256 hashes, and all text fields.
 */
function sanitizeSnapshotForQuota(snapshot: PersistedReportSnapshot): PersistedReportSnapshot {
  return {
    ...snapshot,
    mapAttachment: {
      ...snapshot.mapAttachment,
      imageDataUrl: null,
    },
    photoAttachments: snapshot.photoAttachments.map((p) => ({
      ...p,
      previewDataUrl: undefined,
    })),
  };
}

export function loadWorkingReportDraft(exerciseFlag: 0 | 1): PersistedReportSnapshot | null {
  const parsed = safeReadJson<PersistedReportSnapshot | null>(workingKey(exerciseFlag), null);
  if (!parsed || typeof parsed !== 'object' || !parsed.reportType) return null;
  return parsed;
}

export function saveWorkingReportDraft(
  exerciseFlag: 0 | 1,
  snapshot: Omit<PersistedReportSnapshot, 'isExercise' | 'savedAtIso'> & {
    savedAtIso?: string;
  }
): PersistedReportSnapshot {
  const record: PersistedReportSnapshot = {
    ...snapshot,
    status: 'DRAFT',
    isExercise: exerciseFlag,
    savedAtIso: snapshot.savedAtIso || new Date().toISOString(),
  };
  const ok = safeWriteJson(workingKey(exerciseFlag), record);
  if (!ok) {
    safeWriteJson(workingKey(exerciseFlag), sanitizeSnapshotForQuota(record));
  }
  return record;
}

export function clearWorkingReportDraft(exerciseFlag: 0 | 1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(workingKey(exerciseFlag));
  } catch {
    // Ignore restricted storage environments
  }
}

export function loadSavedReportDrafts(exerciseFlag: 0 | 1): PersistedReportSnapshot[] {
  const list = safeReadJson<PersistedReportSnapshot[]>(draftsKey(exerciseFlag), []);
  return Array.isArray(list) ? list : [];
}

export function upsertSavedReportDraft(
  exerciseFlag: 0 | 1,
  snapshot: Omit<PersistedReportSnapshot, 'status' | 'isExercise' | 'savedAtIso' | 'snapshotId'> & {
    snapshotId?: string;
  }
): PersistedReportSnapshot {
  const existing = loadSavedReportDrafts(exerciseFlag);
  const snapshotId = snapshot.snapshotId?.startsWith('draft-')
    ? snapshot.snapshotId
    : makeSnapshotId('draft');
  const record: PersistedReportSnapshot = {
    ...snapshot,
    snapshotId,
    status: 'DRAFT',
    isExercise: exerciseFlag,
    savedAtIso: new Date().toISOString(),
  };
  const next = [record, ...existing.filter((d) => d.snapshotId !== snapshotId)].slice(
    0,
    MAX_SAVED_DRAFTS
  );
  if (!safeWriteJson(draftsKey(exerciseFlag), next)) {
    const trimmed = [
      sanitizeSnapshotForQuota(record),
      ...existing.filter((d) => d.snapshotId !== snapshotId),
    ].slice(0, MAX_SAVED_DRAFTS);
    safeWriteJson(draftsKey(exerciseFlag), trimmed);
  }
  notifyArchiveChanged(exerciseFlag);
  return record;
}

export function deleteSavedReportDraft(exerciseFlag: 0 | 1, snapshotId: string): void {
  const existing = loadSavedReportDrafts(exerciseFlag);
  const next = existing.filter((d) => d.snapshotId !== snapshotId);
  safeWriteJson(draftsKey(exerciseFlag), next);
  notifyArchiveChanged(exerciseFlag);
}

export function loadPublishedReports(exerciseFlag: 0 | 1): PersistedReportSnapshot[] {
  const list = safeReadJson<PersistedReportSnapshot[]>(publishedKey(exerciseFlag), []);
  return Array.isArray(list) ? list : [];
}

/**
 * Appends an immutable, locked PUBLISHED snapshot to the local archive
 * (never mutates previously published versions).
 */
export function publishReportSnapshot(
  exerciseFlag: 0 | 1,
  snapshot: Omit<
    PersistedReportSnapshot,
    'status' | 'isExercise' | 'savedAtIso' | 'publishedAtIso' | 'publishedBy' | 'outputFormat' | 'snapshotId'
  >,
  publishedBy: string,
  outputFormat: string
): PersistedReportSnapshot {
  const nowIso = new Date().toISOString();
  const lockedRecord: PersistedReportSnapshot = {
    ...structuredClone(snapshot),
    snapshotId: makeSnapshotId('pub'),
    status: 'PUBLISHED',
    isExercise: exerciseFlag,
    savedAtIso: nowIso,
    publishedAtIso: nowIso,
    publishedBy: publishedBy.trim() || 'Duty Watch Officer',
    outputFormat,
  };
  const existing = loadPublishedReports(exerciseFlag);
  const next = [lockedRecord, ...existing].slice(0, MAX_PUBLISHED_ARCHIVE);
  if (!safeWriteJson(publishedKey(exerciseFlag), next)) {
    const trimmed = [sanitizeSnapshotForQuota(lockedRecord), ...existing].slice(
      0,
      MAX_PUBLISHED_ARCHIVE
    );
    safeWriteJson(publishedKey(exerciseFlag), trimmed);
  }
  notifyArchiveChanged(exerciseFlag);
  return lockedRecord;
}

/**
 * Clones a locked PUBLISHED report (e.g., 261213-WX-01) into a new editable DRAFT
 * pre-incremented to the next version (e.g., 261213-WX-02), keeping the published
 * record permanently immutable for audit/AAR.
 */
export function createUpdateDraftFromPublished(
  published: PersistedReportSnapshot,
  nowIso: string = new Date().toISOString()
): PersistedReportSnapshot {
  const nextUpdateNumber = Math.min(99, Math.max(0, published.updateNumber) + 1);
  const nextReportId = formatIncidentIdentifier({
    hazard: published.hasCustomHazardLabel
      ? published.hazardLabel
      : published.title || published.hazardLabel,
    dateTimeIso: nowIso,
    timeZone: published.reportTimeZone,
    updateNumber: nextUpdateNumber,
  });

  return {
    ...structuredClone(published),
    snapshotId: makeSnapshotId('draft'),
    status: 'DRAFT',
    savedAtIso: nowIso,
    publishedAtIso: undefined,
    publishedBy: undefined,
    outputFormat: undefined,
    parentPublishedId: published.snapshotId,
    updateNumber: nextUpdateNumber,
    hasManualReportId: false,
    reportId: nextReportId,
    reportDateTime: nowIso,
  };
}

export function useWatchReportArchive(exerciseFlag: 0 | 1): {
  savedDrafts: PersistedReportSnapshot[];
  publishedReports: PersistedReportSnapshot[];
} {
  const [savedDrafts, setSavedDrafts] = useState<PersistedReportSnapshot[]>(() =>
    loadSavedReportDrafts(exerciseFlag)
  );
  const [publishedReports, setPublishedReports] = useState<PersistedReportSnapshot[]>(() =>
    loadPublishedReports(exerciseFlag)
  );

  useEffect(() => {
    const sync = () => {
      setSavedDrafts(loadSavedReportDrafts(exerciseFlag));
      setPublishedReports(loadPublishedReports(exerciseFlag));
    };
    sync();
    window.addEventListener(ARCHIVE_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ARCHIVE_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [exerciseFlag]);

  return { savedDrafts, publishedReports };
}
