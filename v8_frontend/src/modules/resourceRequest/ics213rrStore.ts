export type Ics213rrPriority = 'Urgent' | 'Routine' | 'Low';
export type Ics213rrStatus =
  | 'Draft'
  | 'Submitted'
  | 'Approved'
  | 'Ordered'
  | 'En Route'
  | 'Filled';

export interface Ics213rrRequest {
  id: string;
  requestNumber: string;
  incidentName: string;
  dateTime24h: string;
  priority: Ics213rrPriority;
  quantity: number;
  kindAndType: string;
  description: string;
  deliveryLocation: string;
  requestedBy: string;
  estimatedCostUsd: number;
  status: Ics213rrStatus;
  sourceType: 'Human-Verified' | 'AI-Drafted';
  isExercise: boolean;
}

const LIVE_KEY = 'cascadia_ics213rr_live_v1';
const EXERCISE_KEY = 'cascadia_ics213rr_exercise_v1';
const memoryStore = new Map<string, string>();

export function getIcs213rrStorageKey(isExercise: boolean): string {
  return isExercise ? EXERCISE_KEY : LIVE_KEY;
}

function readRaw(key: string): string | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, value);
    return;
  }
  memoryStore.set(key, value);
}

export function clearIcs213rrRequests(isExercise: boolean): void {
  const key = getIcs213rrStorageKey(isExercise);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(key);
  }
  memoryStore.delete(key);
}

export function loadIcs213rrRequests(isExercise: boolean): Ics213rrRequest[] {
  try {
    const raw = readRaw(getIcs213rrStorageKey(isExercise));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Ics213rrRequest =>
        Boolean(item && typeof item.id === 'string' && typeof item.description === 'string'),
    );
  } catch {
    return [];
  }
}

export function createIcs213rrRequest(params: {
  incidentName: string;
  priority: Ics213rrPriority;
  quantity: number;
  kindAndType: string;
  description: string;
  deliveryLocation: string;
  requestedBy: string;
  estimatedCostUsd?: number;
  isExercise: boolean;
  sequenceNumber?: number;
  now?: Date;
}): Ics213rrRequest {
  const now = params.now ?? new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const seq = String(params.sequenceNumber ?? Math.floor(Math.random() * 900) + 100).padStart(
    3,
    '0',
  );
  const time24h = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Los_Angeles',
  });

  return {
    id: `ics213rr-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    requestNumber: `${params.isExercise ? 'EX-' : ''}RR-${datePart}-${seq}`,
    incidentName: params.incidentName.trim() || 'Active Incident',
    dateTime24h: `${now.toISOString().slice(0, 10)} ${time24h} PST`,
    priority: params.priority,
    quantity: Math.max(1, Math.floor(params.quantity || 1)),
    kindAndType: params.kindAndType.trim() || 'General Resource',
    description: params.description.trim(),
    deliveryLocation: params.deliveryLocation.trim() || 'EOC Staging Area',
    requestedBy: params.requestedBy.trim().toUpperCase() || 'LOGISTICS',
    estimatedCostUsd: Math.max(0, Number(params.estimatedCostUsd) || 0),
    status: 'Submitted',
    sourceType: 'Human-Verified',
    isExercise: params.isExercise,
  };
}

export function appendIcs213rrRequest(
  isExercise: boolean,
  request: Ics213rrRequest,
): Ics213rrRequest[] {
  const existing = loadIcs213rrRequests(isExercise);
  const next = [request, ...existing];
  writeRaw(getIcs213rrStorageKey(isExercise), JSON.stringify(next));
  return next;
}

export function updateIcs213rrStatus(
  isExercise: boolean,
  id: string,
  status: Ics213rrStatus,
): Ics213rrRequest[] {
  const existing = loadIcs213rrRequests(isExercise);
  const next = existing.map((item) => (item.id === id ? { ...item, status } : item));
  writeRaw(getIcs213rrStorageKey(isExercise), JSON.stringify(next));
  return next;
}

export function calculateEstimatedTotalCost(requests: Ics213rrRequest[]): number {
  return requests.reduce((sum, req) => sum + (Number(req.estimatedCostUsd) || 0), 0);
}

export function formatIcs213rrExportText(
  requests: Ics213rrRequest[],
  isExercise: boolean,
): string {
  const prefix = isExercise ? '[EXERCISE] ' : '';
  const lines: string[] = [
    `${prefix}ICS FORM 213RR — RESOURCE REQUEST SUMMARY`,
    `Total Requests: ${requests.length}`,
    `Estimated Cost Total: $${calculateEstimatedTotalCost(requests).toLocaleString('en-US')}`,
    '------------------------------------------------------------',
  ];

  for (const r of requests) {
    lines.push(
      `${r.requestNumber} | ${r.priority.toUpperCase()} | ${r.status.toUpperCase()} | Qty ${r.quantity} x ${r.kindAndType}`,
    );
    lines.push(`  Description: ${r.description}`);
    lines.push(
      `  Deliver To: ${r.deliveryLocation} | Requested By: ${r.requestedBy} | Est. Cost: $${r.estimatedCostUsd.toLocaleString('en-US')}`,
    );
  }

  lines.push('------------------------------------------------------------');
  lines.push('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');
  return lines.join('\n');
}
