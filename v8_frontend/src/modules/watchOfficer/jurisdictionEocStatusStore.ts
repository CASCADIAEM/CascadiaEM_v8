import { useEffect, useState } from 'react';
import type { HazardSignal } from './types';

export type TrackedJurisdictionId = 'SEOC' | 'SNOHOMISH' | 'KING' | 'PIERCE' | 'SKAGIT';

export type JurisdictionEocStatus = 'UNREPORTED' | 'MONITORING' | 'STANDBY' | 'ACTIVATED';

export type StatusUpdateChannel =
  | 'AWAITING_REPORT'
  | 'SEOC_REPORT'
  | 'GMAIL_ALERT'
  | 'PHONE'
  | 'RADIO'
  | 'WATCH_OFFICER';

export interface JurisdictionEocRecord {
  id: TrackedJurisdictionId;
  name: string;
  shortName: string;
  status: JurisdictionEocStatus;
  note: string;
  sourceChannel: StatusUpdateChannel;
  sourceLabel: string;
  updatedAt: string | null;
  updatedBy: string;
  verified: boolean;
}

export type SeocAwcCondition = 'NORMAL' | 'OUTAGE' | 'DEGRADED_IMPACT' | 'RESTORED';

export interface SeocAlertWarningCenterStatus {
  condition: SeocAwcCondition;
  headline: string;
  detail: string;
  sourceLabel: string;
  updatedAt: string | null;
  updatedBy: string;
  acknowledged: boolean;
}

export interface JurisdictionEocBoardState {
  jurisdictions: Record<TrackedJurisdictionId, JurisdictionEocRecord>;
  seocAwc: SeocAlertWarningCenterStatus;
}

export const TRACKED_JURISDICTION_ORDER: TrackedJurisdictionId[] = [
  'SEOC',
  'SNOHOMISH',
  'KING',
  'PIERCE',
  'SKAGIT',
];

export const EOC_STATUS_LABELS: Record<JurisdictionEocStatus, string> = {
  UNREPORTED: 'Unreported / Awaiting Report',
  MONITORING: 'Monitoring',
  STANDBY: 'Standby',
  ACTIVATED: 'Activated',
};

export const STATUS_STALE_THRESHOLD_MS = 12 * 60 * 60 * 1000; // 12 hours

const STORAGE_KEY = 'cem_v8_jurisdiction_eoc_status_v1';
const CHANGE_EVENT = 'cem:jurisdiction-eoc-status-changed';

export function createDefaultJurisdictionEocState(): JurisdictionEocBoardState {
  const makeDefault = (
    id: TrackedJurisdictionId,
    name: string,
    shortName: string
  ): JurisdictionEocRecord => ({
    id,
    name,
    shortName,
    status: 'UNREPORTED',
    note: 'Awaiting incoming SEOC/county report or Watch Officer update.',
    sourceChannel: 'AWAITING_REPORT',
    sourceLabel: 'No report received',
    updatedAt: null,
    updatedBy: '',
    verified: false,
  });

  return {
    jurisdictions: {
      SEOC: makeDefault('SEOC', 'WA State EOC (SEOC)', 'WA SEOC'),
      SNOHOMISH: makeDefault('SNOHOMISH', 'Snohomish County EOC', 'Snohomish'),
      KING: makeDefault('KING', 'King County EOC', 'King'),
      PIERCE: makeDefault('PIERCE', 'Pierce County EOC', 'Pierce'),
      SKAGIT: makeDefault('SKAGIT', 'Skagit County EOC', 'Skagit'),
    },
    seocAwc: {
      condition: 'NORMAL',
      headline: 'SEOC Alert & Warning Center — No Reported Disruptions',
      detail: 'No outage, degradation, or restoration notice reported.',
      sourceLabel: 'Awaiting report',
      updatedAt: null,
      updatedBy: '',
      acknowledged: false,
    },
  };
}

export function isJurisdictionStatusStale(
  record: JurisdictionEocRecord,
  nowMs = Date.now()
): boolean {
  if (record.status === 'UNREPORTED' || !record.updatedAt) return false;
  const parsed = Date.parse(record.updatedAt);
  if (Number.isNaN(parsed)) return true;
  return nowMs - parsed > STATUS_STALE_THRESHOLD_MS;
}

export function loadJurisdictionEocState(): JurisdictionEocBoardState {
  const fallback = createDefaultJurisdictionEocState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<JurisdictionEocBoardState>;
    const mergedJurisdictions = { ...fallback.jurisdictions };
    if (parsed.jurisdictions) {
      for (const id of TRACKED_JURISDICTION_ORDER) {
        if (parsed.jurisdictions[id]) {
          mergedJurisdictions[id] = {
            ...fallback.jurisdictions[id],
            ...parsed.jurisdictions[id],
            id,
          };
        }
      }
    }
    const rawAwc = {
      ...fallback.seocAwc,
      ...(parsed.seocAwc || {}),
    };
    const isDec10PlaceholderAwc =
      /wa emd alert & warning center — phone disruption/i.test(rawAwc.headline || '') &&
      typeof rawAwc.updatedAt === 'string' &&
      rawAwc.updatedAt.startsWith('2026-12-10');

    return {
      jurisdictions: mergedJurisdictions,
      seocAwc: isDec10PlaceholderAwc ? fallback.seocAwc : rawAwc,
    };
  } catch {
    return fallback;
  }
}

export function saveJurisdictionEocState(
  next: JurisdictionEocBoardState
): JurisdictionEocBoardState {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
    } catch {
      // Ignore storage quota / SSR errors cleanly
    }
  }
  return next;
}

export function updateJurisdictionEocRecord(
  jurisdictionId: TrackedJurisdictionId,
  patch: {
    status: JurisdictionEocStatus;
    note?: string;
    sourceChannel?: StatusUpdateChannel;
    sourceLabel?: string;
    updatedBy?: string;
    updatedAt?: string | null;
    verified?: boolean;
  }
): JurisdictionEocBoardState {
  const current = loadJurisdictionEocState();
  const prev = current.jurisdictions[jurisdictionId];
  const isUnreported = patch.status === 'UNREPORTED';
  const nextRecord: JurisdictionEocRecord = {
    ...prev,
    status: patch.status,
    note:
      patch.note?.trim() ||
      (isUnreported
        ? 'Awaiting incoming SEOC/county report or Watch Officer update.'
        : prev.note),
    sourceChannel: patch.sourceChannel || (isUnreported ? 'AWAITING_REPORT' : 'WATCH_OFFICER'),
    sourceLabel:
      patch.sourceLabel?.trim() ||
      (isUnreported ? 'No report received' : 'Watch Officer Update'),
    updatedAt: patch.updatedAt !== undefined ? patch.updatedAt : new Date().toISOString(),
    updatedBy: patch.updatedBy?.trim() || prev.updatedBy || 'Watch Officer',
    verified: patch.verified !== undefined ? patch.verified : !isUnreported,
  };

  return saveJurisdictionEocState({
    ...current,
    jurisdictions: {
      ...current.jurisdictions,
      [jurisdictionId]: nextRecord,
    },
  });
}

export function updateSeocAwcStatus(
  patch: Partial<SeocAlertWarningCenterStatus>
): JurisdictionEocBoardState {
  const current = loadJurisdictionEocState();
  const nextAwc: SeocAlertWarningCenterStatus = {
    ...current.seocAwc,
    ...patch,
    updatedAt:
      patch.updatedAt !== undefined ? patch.updatedAt : new Date().toISOString(),
    acknowledged: patch.acknowledged !== undefined ? patch.acknowledged : false,
  };
  return saveJurisdictionEocState({
    ...current,
    seocAwc: nextAwc,
  });
}

const JURISDICTION_PATTERNS: Array<{ id: TrackedJurisdictionId; pattern: RegExp }> = [
  { id: 'SEOC', pattern: /\b(wa\s*seoc|state\s*eoc|seoc|wa\s*emd|washington\s*emd)\b/i },
  { id: 'SNOHOMISH', pattern: /\b(snohomish\s*county|snohomish\s*dem|snohomish\s*eoc|snoco\s*eoc)\b/i },
  { id: 'KING', pattern: /\b(king\s*county|king\s*county\s*oem|king\s*county\s*eoc|kcoem)\b/i },
  { id: 'PIERCE', pattern: /\b(pierce\s*county|pierce\s*county\s*dem|pierce\s*county\s*eoc)\b/i },
  { id: 'SKAGIT', pattern: /\b(skagit\s*county|skagit\s*county\s*dem|skagit\s*county\s*eoc)\b/i },
];

export const SEOC_AWC_PATTERN =
  /\b(seoc\s*alert\s*(?:&|and)\s*warning\s*center|state\s*alert\s*(?:&|and)\s*warning\s*center|wa\s*emd\s*alert\s*(?:&|and)\s*warning|alert\s*(?:&|and)\s*warning\s*center|\bawc\b[^.]{0,55}\b(seoc|emd|nawas|ipaws|eas|phone|alternate\s*number|outage|restored|degraded|impact))\b/i;

export interface ExtractedJurisdictionSignalUpdate {
  jurisdictionUpdates: Array<{
    id: TrackedJurisdictionId;
    status: JurisdictionEocStatus;
    note: string;
    sourceChannel: StatusUpdateChannel;
    sourceLabel: string;
    timestamp: string;
    verified: boolean;
  }>;
  seocAwcUpdate: Omit<SeocAlertWarningCenterStatus, 'acknowledged'> | null;
}

/**
 * Extracts report-driven EOC posture updates (SEOC, Snohomish, King, Pierce, Skagit) and
 * SEOC Alert & Warning Center outage/impact/restoration alerts from incoming signals/emails.
 */
export function extractJurisdictionUpdatesFromSignal(
  signal: HazardSignal
): ExtractedJurisdictionSignalUpdate {
  const text = `${signal.title} ${signal.summary} ${signal.region || ''}`;
  const jurisdictionUpdates: ExtractedJurisdictionSignalUpdate['jurisdictionUpdates'] = [];

  // Only infer EOC posture when operational/EOC wording is present (avoid falsely marking from routine weather)
  const hasEocContext =
    /\b(eoc|seoc|activation|activated|standby|monitoring|steady\s*state|level\s*[1-4]|watch\s*desk|operations\s*center|unreported|awaiting\s*report)\b/i.test(
      text
    );

  if (hasEocContext) {
    let detectedStatus: JurisdictionEocStatus | null = null;
    if (
      /\b(activated|full\s*activation|partial\s*activation|eoc\s*open|level\s*[12]\b|activating)\b/i.test(
        text
      )
    ) {
      detectedStatus = 'ACTIVATED';
    } else if (
      /\b(standby|enhanced\s*readiness|preparing\s*to\s*activate|on\s*standby)\b/i.test(text)
    ) {
      detectedStatus = 'STANDBY';
    } else if (
      /\b(monitoring|level\s*[34]\b|steady\s*state|enhanced\s*monitoring|watch\s*desk\s*active)\b/i.test(
        text
      )
    ) {
      detectedStatus = 'MONITORING';
    } else if (/\b(unreported|no\s*report|awaiting\s*report)\b/i.test(text)) {
      detectedStatus = 'UNREPORTED';
    }

    if (detectedStatus) {
      const channel: StatusUpdateChannel =
        signal.source === 'GMAIL_INTAKE'
          ? 'GMAIL_ALERT'
          : signal.detectedAgency === 'WA_EMD_EVERBRIDGE'
            ? 'SEOC_REPORT'
            : 'WATCH_OFFICER';

      for (const { id, pattern } of JURISDICTION_PATTERNS) {
        if (pattern.test(text)) {
          jurisdictionUpdates.push({
            id,
            status: detectedStatus,
            note: `${signal.title.replace(/^\[UNCONFIRMED\]\s*/i, '')}: ${signal.summary}`.slice(
              0,
              200
            ),
            sourceChannel: channel,
            sourceLabel: signal.sourceLabel || signal.source,
            timestamp: signal.timestamp || new Date().toISOString(),
            verified: signal.verified !== false,
          });
        }
      }
    }
  }

  let seocAwcUpdate: Omit<SeocAlertWarningCenterStatus, 'acknowledged'> | null = null;
  if (SEOC_AWC_PATTERN.test(text)) {
    const presentText = text.replace(/\b(?:until|pending|awaiting)\s+[^.,;]{0,40}/gi, '');
    let condition: SeocAwcCondition = 'DEGRADED_IMPACT';
    if (
      /\b(restored|back\s*online|resolved|resumed\s*normal|fully\s*operational|service\s*restoration\s*(?:complete|confirmed)|phones?\s*(?:are\s*)?restored)\b/i.test(
        presentText
      )
    ) {
      condition = 'RESTORED';
    } else if (
      /\b(outage|offline|unavailable|down|failure|inoperable|unable\s*to\s*issue|phone\s*outage|phones?\s*(?:are\s*)?(?:down|out|offline)|alternate\s*(?:phone\s*)?numbers?)\b/i.test(
        presentText
      )
    ) {
      condition = 'OUTAGE';
    } else if (
      /\b(degraded|impact|impacted|disruption|delayed|intermittent|limited)\b/i.test(presentText)
    ) {
      condition = 'DEGRADED_IMPACT';
    }

    seocAwcUpdate = {
      condition,
      headline: signal.title.replace(/^\[UNCONFIRMED\]\s*/i, ''),
      detail: signal.summary.slice(0, 240),
      sourceLabel: signal.sourceLabel || signal.source,
      updatedAt: signal.timestamp || new Date().toISOString(),
      updatedBy: signal.sourceLabel || 'Incoming Report',
    };

    // Ensure SEOC jurisdiction status also reflects Alert & Warning Center outage/restoration notices
    const alreadyHasSeoc = jurisdictionUpdates.some((u) => u.id === 'SEOC');
    if (!alreadyHasSeoc) {
      jurisdictionUpdates.push({
        id: 'SEOC',
        status: 'MONITORING',
        note: `SEOC Alert & Warning Center (${condition.replace('_', ' ')}): ${signal.title.replace(/^\[UNCONFIRMED\]\s*/i, '')}`.slice(
          0,
          200
        ),
        sourceChannel: signal.source === 'GMAIL_INTAKE' ? 'GMAIL_ALERT' : 'SEOC_REPORT',
        sourceLabel: signal.sourceLabel || signal.source,
        timestamp: signal.timestamp || new Date().toISOString(),
        verified: signal.verified !== false,
      });
    }
  }

  return { jurisdictionUpdates, seocAwcUpdate };
}

/**
 * Applies report-driven EOC status updates from one or more signals without overwriting
 * newer manual Watch Officer updates with older timestamps.
 */
export function applySignalsToJurisdictionEocState(
  signals: HazardSignal[],
  baseState?: JurisdictionEocBoardState
): { state: JurisdictionEocBoardState; changed: boolean } {
  const working: JurisdictionEocBoardState = baseState
    ? {
        jurisdictions: { ...baseState.jurisdictions },
        seocAwc: { ...baseState.seocAwc },
      }
    : loadJurisdictionEocState();

  let changed = false;

  for (const sig of signals) {
    const extracted = extractJurisdictionUpdatesFromSignal(sig);
    for (const upd of extracted.jurisdictionUpdates) {
      const existing = working.jurisdictions[upd.id];
      const existingMs = existing.updatedAt ? Date.parse(existing.updatedAt) : 0;
      const incomingMs = Date.parse(upd.timestamp) || Date.now();
      if (incomingMs >= existingMs) {
        working.jurisdictions[upd.id] = {
          ...existing,
          status: upd.status,
          note: upd.note,
          sourceChannel: upd.sourceChannel,
          sourceLabel: upd.sourceLabel,
          updatedAt: upd.timestamp,
          updatedBy: upd.sourceLabel,
          verified: upd.verified,
        };
        changed = true;
      }
    }

    if (extracted.seocAwcUpdate) {
      const existingAwcMs = working.seocAwc.updatedAt
        ? Date.parse(working.seocAwc.updatedAt)
        : 0;
      const incomingAwcMs = extracted.seocAwcUpdate.updatedAt
        ? Date.parse(extracted.seocAwcUpdate.updatedAt)
        : Date.now();
      if (incomingAwcMs >= existingAwcMs) {
        working.seocAwc = {
          ...extracted.seocAwcUpdate,
          acknowledged: false,
        };
        changed = true;
      }
    }
  }

  if (changed && !baseState) {
    saveJurisdictionEocState(working);
  }

  return { state: working, changed };
}

export function useJurisdictionEocStatus(): {
  state: JurisdictionEocBoardState;
  updateJurisdiction: typeof updateJurisdictionEocRecord;
  updateAwc: typeof updateSeocAwcStatus;
  ingestSignals: (signals: HazardSignal[]) => void;
} {
  const [state, setState] = useState<JurisdictionEocBoardState>(loadJurisdictionEocState);

  useEffect(() => {
    const sync = () => setState(loadJurisdictionEocState());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return {
    state,
    updateJurisdiction: (id, patch) => {
      const next = updateJurisdictionEocRecord(id, patch);
      setState(next);
      return next;
    },
    updateAwc: (patch) => {
      const next = updateSeocAwcStatus(patch);
      setState(next);
      return next;
    },
    ingestSignals: (signals) => {
      const { state: next, changed } = applySignalsToJurisdictionEocState(signals);
      if (changed) setState(next);
    },
  };
}

const DISMISSED_SWARMS_STORAGE_KEY = 'cem_v8_dismissed_swarm_ids_v1';
const MAX_DISMISSED_SWARMS = 100;

export function loadDismissedSwarmIds(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_SWARMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    ).slice(-MAX_DISMISSED_SWARMS);
  } catch {
    return [];
  }
}

export function saveDismissedSwarmIds(ids: string[]): string[] {
  const unique = Array.from(
    new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0))
  ).slice(-MAX_DISMISSED_SWARMS);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DISMISSED_SWARMS_STORAGE_KEY, JSON.stringify(unique));
    } catch {
      // Ignore storage quota / SSR errors cleanly
    }
  }
  return unique;
}

export function dismissSwarmIds(currentIds: string[], idsToDismiss: string[]): string[] {
  return saveDismissedSwarmIds([...currentIds, ...idsToDismiss]);
}

export function clearDismissedSwarmIds(): string[] {
  return saveDismissedSwarmIds([]);
}

export function filterDismissedSwarms<T extends { id: string }>(
  swarms: T[],
  dismissedIds: string[]
): T[] {
  if (dismissedIds.length === 0) return swarms;
  const dismissedSet = new Set(dismissedIds);
  return swarms.filter((s) => !dismissedSet.has(s.id));
}
