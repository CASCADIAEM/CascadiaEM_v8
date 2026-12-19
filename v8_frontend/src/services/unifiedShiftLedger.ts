import {
  appendIcs214Entry,
  createIcs214Entry,
  loadIcs214Entries,
  type Ics214LogEntry,
} from '../modules/activityLog/ics214Store';
import {
  appendIcs213rrRequest,
  calculateEstimatedTotalCost,
  loadIcs213rrRequests,
  type Ics213rrRequest,
} from '../modules/resourceRequest/ics213rrStore';

export interface UnifiedShiftSnapshot {
  schemaVersion: '1.0';
  exportedAt: string;
  isExercise: boolean;
  ics214Entries: Ics214LogEntry[];
  ics213rrRequests: Ics213rrRequest[];
  estimatedResourceCostUsd: number;
  aarObservationsCount: number;
}

/**
 * Records an ICS-213RR resource request AND automatically appends a linked
 * chronological audit entry into the ICS-214 Activity Log (same Live/Exercise plane).
 */
export function recordResourceRequestWithAuditLog(
  isExercise: boolean,
  request: Ics213rrRequest,
): { requests: Ics213rrRequest[]; activityLog: Ics214LogEntry[] } {
  const requests = appendIcs213rrRequest(isExercise, request);

  const linkedLog = createIcs214Entry({
    narrative: `Resource Request ${request.requestNumber} (${request.priority}): ${request.quantity}x ${request.kindAndType} for ${request.deliveryLocation} [Est. $${request.estimatedCostUsd.toLocaleString('en-US')}]`,
    sourcePosition: request.requestedBy,
    actorId: request.requestedBy,
    sourceType: request.sourceType,
    aarFlag: false,
    isExercise,
  });

  const activityLog = appendIcs214Entry(isExercise, linkedLog);
  return { requests, activityLog };
}

/**
 * Builds a complete, portable JSON snapshot of the active shift's local ledger.
 */
export function buildUnifiedShiftSnapshot(isExercise: boolean): UnifiedShiftSnapshot {
  const ics214Entries = loadIcs214Entries(isExercise);
  const ics213rrRequests = loadIcs213rrRequests(isExercise);
  return {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    isExercise,
    ics214Entries,
    ics213rrRequests,
    estimatedResourceCostUsd: calculateEstimatedTotalCost(ics213rrRequests),
    aarObservationsCount: ics214Entries.filter((e) => e.aarFlag).length,
  };
}
