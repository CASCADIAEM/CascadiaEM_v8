export type Ics214SourceType = 'Human-Verified' | 'AI-Drafted';

export interface Ics214LogEntry {
  id: string;
  time24h: string;
  isoTimestamp: string;
  narrative: string;
  sourcePosition: string;
  actorId: string;
  sourceType: Ics214SourceType;
  aarFlag: boolean;
  isExercise: boolean;
}

export interface Ics214HeaderInfo {
  incidentName: string;
  operationalPeriod: string;
  unitName: string;
  preparedBy: string;
}

const LIVE_STORAGE_KEY = 'cascadia_ics214_live_v1';
const EXERCISE_STORAGE_KEY = 'cascadia_ics214_exercise_v1';

const memoryStore = new Map<string, string>();

function readRawStorage(key: string): string | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return memoryStore.get(key) ?? null;
}

function writeRawStorage(key: string, value: string): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, value);
    return;
  }
  memoryStore.set(key, value);
}

export function clearIcs214Entries(isExercise: boolean): void {
  const key = getIcs214StorageKey(isExercise);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(key);
  }
  memoryStore.delete(key);
}

export function getIcs214StorageKey(isExercise: boolean): string {
  return isExercise ? EXERCISE_STORAGE_KEY : LIVE_STORAGE_KEY;
}

export function getCurrentPacificTime24h(now: Date = new Date()): string {
  return now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Los_Angeles',
  });
}

export function createIcs214Entry(params: {
  time24h?: string;
  narrative: string;
  sourcePosition: string;
  actorId?: string;
  sourceType?: Ics214SourceType;
  aarFlag?: boolean;
  isExercise: boolean;
  now?: Date;
}): Ics214LogEntry {
  const now = params.now ?? new Date();
  const trimmedNarrative = params.narrative.trim();
  const normalizedPosition = params.sourcePosition.trim().toUpperCase() || 'WATCH-DESK';
  const time24h = (params.time24h ?? '').trim() || getCurrentPacificTime24h(now);
  const id = `ics214-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    time24h,
    isoTimestamp: now.toISOString(),
    narrative: trimmedNarrative,
    sourcePosition: normalizedPosition,
    actorId: params.actorId?.trim() || normalizedPosition,
    sourceType: params.sourceType ?? 'Human-Verified',
    aarFlag: Boolean(params.aarFlag),
    isExercise: params.isExercise,
  };
}

export function loadIcs214Entries(isExercise: boolean): Ics214LogEntry[] {
  try {
    const raw = readRawStorage(getIcs214StorageKey(isExercise));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Ics214LogEntry =>
      Boolean(item && typeof item.id === 'string' && typeof item.narrative === 'string'),
    );
  } catch {
    return [];
  }
}

export function appendIcs214Entry(
  isExercise: boolean,
  entry: Ics214LogEntry,
): Ics214LogEntry[] {
  const existing = loadIcs214Entries(isExercise);
  const next = [...existing, { ...entry, isExercise }];
  writeRawStorage(getIcs214StorageKey(isExercise), JSON.stringify(next));
  return next;
}

export function filterIcs214Entries(
  entries: Ics214LogEntry[],
  searchQuery: string,
  onlyAar: boolean,
): Ics214LogEntry[] {
  const q = searchQuery.trim().toLowerCase();
  return entries.filter((entry) => {
    if (onlyAar && !entry.aarFlag) return false;
    if (!q) return true;
    return (
      entry.narrative.toLowerCase().includes(q) ||
      entry.sourcePosition.toLowerCase().includes(q) ||
      entry.time24h.toLowerCase().includes(q)
    );
  });
}

export function formatIcs214ExportText(
  header: Ics214HeaderInfo,
  entries: Ics214LogEntry[],
  isExercise: boolean,
): string {
  const prefix = isExercise ? '[EXERCISE] ' : '';
  const lines: string[] = [
    `${prefix}ICS FORM 214 — ACTIVITY LOG`,
    `Incident Name: ${header.incidentName || 'Steady State / Watch'}`,
    `Operational Period: ${header.operationalPeriod || 'Current Shift'}`,
    `Unit / Position: ${header.unitName || 'Watch Desk'}`,
    `Prepared By: ${header.preparedBy || 'Duty Officer'}`,
    '------------------------------------------------------------',
    'TIME  | POSITION     | ACTIVITY',
  ];

  for (const entry of entries) {
    const aarTag = entry.aarFlag ? '[AAR-OBSERVATION] ' : '';
    const pos = entry.sourcePosition.padEnd(12, ' ');
    lines.push(`${entry.time24h} | ${pos} | ${aarTag}${entry.narrative} (${entry.sourceType})`);
  }

  lines.push('------------------------------------------------------------');
  lines.push('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');
  return lines.join('\n');
}
