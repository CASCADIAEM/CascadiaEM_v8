import { useEffect, useState } from 'react';
import { localLedger } from '../../db/localLedger';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import type { WatchReportEntry } from './types';
import type { StagedSitRepAutoDraft } from './reportAutoPopulate';

export const NAVIGATE_MODULE_EVENT = 'cem:navigate-module';

const STORAGE_KEY_LIVE = 'cem_v8_watch_report_draft_live';
const STORAGE_KEY_EXERCISE = 'cem_v8_watch_report_draft_exercise';
const CHANGE_EVENT = 'cem:watch-report-draft-changed';

function getStorageKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? STORAGE_KEY_EXERCISE : STORAGE_KEY_LIVE;
}

const INLINE_URL_PATTERN = /\(?\s*(https?:\/\/[^\s)]+)\s*\)?/gi;

export function isSafeHttpUrl(url: string | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\/[^\s]+$/i.test(url.trim());
}

/**
 * Extracts any inline http(s) URL from report entry text into structured link metadata
 * so long raw URLs never clutter entry rows.
 */
export function splitEntryTextAndUrl(
  rawText: string,
  explicitUrl?: string
): { cleanText: string; url?: string } {
  let extractedUrl: string | undefined = isSafeHttpUrl(explicitUrl) ? explicitUrl.trim() : undefined;

  const stripped = rawText
    .replace(INLINE_URL_PATTERN, (_match, captured: string) => {
      const cleaned = captured.replace(/[.,;]+$/, '');
      if (!extractedUrl && isSafeHttpUrl(cleaned)) {
        extractedUrl = cleaned;
      }
      return '';
    })
    .replace(/\[\s*source\s+link\s*\]/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();

  return {
    cleanText: stripped || rawText.trim(),
    url: extractedUrl,
  };
}

function normalizeWatchReportEntry(entry: WatchReportEntry): WatchReportEntry {
  const { cleanText, url } = splitEntryTextAndUrl(entry.text, entry.url);
  return {
    ...entry,
    text: cleanText,
    url,
  };
}

export function getWatchReportDraftEntries(exerciseFlag: 0 | 1): WatchReportEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(exerciseFlag));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as WatchReportEntry[]).map(normalizeWatchReportEntry)
      : [];
  } catch {
    return [];
  }
}

function saveWatchReportDraftEntries(exerciseFlag: 0 | 1, entries: WatchReportEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(exerciseFlag), JSON.stringify(entries.slice(0, 60)));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { exerciseFlag } }));
  } catch {
    // Ignore quota errors in restricted browsers
  }
}

export function addWatchReportDraftEntry(
  exerciseFlag: 0 | 1,
  entry: WatchReportEntry
): WatchReportEntry[] {
  const current = getWatchReportDraftEntries(exerciseFlag);
  if (current.some((e) => e.id === entry.id)) {
    return current;
  }
  const normalized = normalizeWatchReportEntry(entry);
  const next = [normalized, ...current];
  saveWatchReportDraftEntries(exerciseFlag, next);
  return next;
}

export function addWatchReportDraftEntries(
  exerciseFlag: 0 | 1,
  additions: WatchReportEntry[]
): number {
  const current = getWatchReportDraftEntries(exerciseFlag);
  const existingIds = new Set(current.map((e) => e.id));
  const unique = additions.filter((a) => !existingIds.has(a.id)).map(normalizeWatchReportEntry);
  if (unique.length === 0) return 0;
  saveWatchReportDraftEntries(exerciseFlag, [...unique, ...current]);
  return unique.length;
}

export function removeWatchReportDraftEntry(exerciseFlag: 0 | 1, id: string): WatchReportEntry[] {
  const next = getWatchReportDraftEntries(exerciseFlag).filter((e) => e.id !== id);
  saveWatchReportDraftEntries(exerciseFlag, next);
  return next;
}

export function replaceWatchReportDraftEntries(
  exerciseFlag: 0 | 1,
  entries: WatchReportEntry[]
): WatchReportEntry[] {
  const normalized = entries.map(normalizeWatchReportEntry);
  saveWatchReportDraftEntries(exerciseFlag, normalized);
  return normalized;
}

export function updateWatchReportDraftEntry(
  exerciseFlag: 0 | 1,
  id: string,
  patch: {
    text?: string;
    source?: string;
    url?: string;
    verified?: boolean;
    sourceType?: 'AI-Drafted' | 'Human-Verified';
  }
): WatchReportEntry[] {
  const next = getWatchReportDraftEntries(exerciseFlag).map((entry) => {
    if (entry.id !== id) return entry;
    const nextTextRaw = patch.text !== undefined ? patch.text.trim() : entry.text;
    if (!nextTextRaw) return entry;
    const { cleanText, url: extractedUrl } = splitEntryTextAndUrl(nextTextRaw, patch.url);
    return {
      ...entry,
      text: cleanText,
      source: patch.source !== undefined ? patch.source.trim() || entry.source : entry.source,
      url: extractedUrl ?? entry.url,
      verified: patch.verified !== undefined ? patch.verified : entry.verified,
      sourceType: patch.sourceType !== undefined ? patch.sourceType : entry.sourceType,
    };
  });
  saveWatchReportDraftEntries(exerciseFlag, next);
  return next;
}

export function useWatchReportDraft(exerciseFlag: 0 | 1): WatchReportEntry[] {
  const [entries, setEntries] = useState<WatchReportEntry[]>(() =>
    getWatchReportDraftEntries(exerciseFlag)
  );

  useEffect(() => {
    setEntries(getWatchReportDraftEntries(exerciseFlag));
    const handleUpdate = () => setEntries(getWatchReportDraftEntries(exerciseFlag));
    window.addEventListener(CHANGE_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(CHANGE_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [exerciseFlag]);

  return entries;
}

export interface HazardReportPayload {
  id?: string;
  source: string;
  title: string;
  summary: string;
  timestamp?: string;
  url?: string;
}

/**
 * Adds a live hazard message (NWS Alert, USGS Quake, Volcano, Flood Gauge, Wildfire, Tsunami Bulletin)
 * directly to BOTH the local SQLite Watch Center Log and the active Watch Officer Report draft,
 * strictly isolated by Live vs. Exercise Mode.
 */
export function addHazardToWatchCenterReport(params: {
  hazard: HazardReportPayload;
  exerciseFlag: 0 | 1;
  incidentId?: string | null;
  actorId: string;
}): { logId: string; entryId: string } {
  const { hazard, exerciseFlag, actorId } = params;
  const incidentId =
    params.incidentId ||
    (exerciseFlag === 1 ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID);
  const timestamp = hazard.timestamp || new Date().toISOString();
  const { cleanText: cleanSummary, url: extractedUrl } = splitEntryTextAndUrl(
    hazard.summary,
    hazard.url
  );
  const entryText = `${hazard.title} — ${cleanSummary}`;
  const entryUrl = extractedUrl;

  const createdLog = localLedger.appendIncidentLog({
    tenant_id: localLedger.getTenantId(),
    incident_id: incidentId,
    is_exercise: exerciseFlag,
    entry_timestamp: timestamp,
    summary: `[${hazard.source}] ${entryText}${entryUrl ? ` (${entryUrl})` : ''}`,
    source_attribution: `${hazard.source} (Added by ${actorId})`,
    source_type: 'Human-Verified',
    verification_status: 'VERIFIED',
    verified_by: actorId,
    verified_at: new Date().toISOString(),
    is_aar_observation: 0,
    aar_category: null,
    is_protected_tribal_data: 0,
    actor_id: actorId,
  });

  const entryId = hazard.id || createdLog.id;
  addWatchReportDraftEntry(exerciseFlag, {
    id: entryId,
    text: entryText,
    source: hazard.source,
    timestamp,
    verified: true,
    url: entryUrl,
  });

  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: exerciseFlag,
    event_type: 'HAZARD_ADDED_TO_WATCH_REPORT',
    entity_table: 'incident_logs',
    entity_id: createdLog.id,
    actor_id: actorId,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({
      source: hazard.source,
      title: hazard.title,
      url: hazard.url || null,
    }),
  });

  return { logId: createdLog.id, entryId };
}

export interface StagedAdvisoryDraft {
  areaZip: string;
  advisoryType: string;
  impactNotes: string;
  sourceLabel: string;
  stagedAt: string;
}

const ADVISORY_KEY_LIVE = 'cem_v8_staged_advisory_live';
const ADVISORY_KEY_EXERCISE = 'cem_v8_staged_advisory_exercise';
const ADVISORY_EVENT = 'cem:staged-advisory-changed';

export function stagePreIncidentAdvisoryDraft(
  exerciseFlag: 0 | 1,
  draft: StagedAdvisoryDraft
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = exerciseFlag === 1 ? ADVISORY_KEY_EXERCISE : ADVISORY_KEY_LIVE;
    window.localStorage.setItem(key, JSON.stringify(draft));
    window.dispatchEvent(new CustomEvent(ADVISORY_EVENT, { detail: { exerciseFlag, draft } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStagedPreIncidentAdvisory(
  exerciseFlag: 0 | 1
): StagedAdvisoryDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = exerciseFlag === 1 ? ADVISORY_KEY_EXERCISE : ADVISORY_KEY_LIVE;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as StagedAdvisoryDraft) : null;
  } catch {
    return null;
  }
}

const SITREP_DRAFT_KEY_LIVE = 'cem_v8_sitrep_autodraft_live';
const SITREP_DRAFT_KEY_EXERCISE = 'cem_v8_sitrep_autodraft_exercise';

export function stageSitRepAutoDraft(
  exerciseFlag: 0 | 1,
  draft: StagedSitRepAutoDraft
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = exerciseFlag === 1 ? SITREP_DRAFT_KEY_EXERCISE : SITREP_DRAFT_KEY_LIVE;
    window.sessionStorage?.setItem(key, JSON.stringify(draft));
  } catch {
    // Ignore restricted storage contexts
  }
}

export function consumeSitRepAutoDraft(exerciseFlag: 0 | 1): StagedSitRepAutoDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = exerciseFlag === 1 ? SITREP_DRAFT_KEY_EXERCISE : SITREP_DRAFT_KEY_LIVE;
    const raw = window.sessionStorage?.getItem(key);
    if (!raw) return null;
    window.sessionStorage.removeItem(key);
    return JSON.parse(raw) as StagedSitRepAutoDraft;
  } catch {
    return null;
  }
}

export function requestNavigateToModule(moduleId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ moduleId: string }>(NAVIGATE_MODULE_EVENT, { detail: { moduleId } })
  );
}
