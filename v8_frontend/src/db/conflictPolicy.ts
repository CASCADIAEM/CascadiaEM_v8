import { generateUuidV7 } from './uuidv7';
import type { AuditTrailRecord, MediaAttachmentRecord, Wave1TableName } from './types';

export const APPEND_ONLY_TABLES: ReadonlySet<Wave1TableName> = new Set([
  'incident_logs',
  'cost_entries',
  'media_attachments',
  'audit_trail',
]);

export const LWW_MUTABLE_TABLES: ReadonlySet<Wave1TableName> = new Set([
  'tenants',
  'fema_thresholds',
  'incidents',
  'personnel_roster',
  'resource_catalog',
  'mission_assignments',
  'mission_allocations',
  'cop_exchange_rooms',
]);

export interface LwwMergeResult<T extends { id: string; updated_at: string; version?: number }> {
  winner: T;
  conflictDetected: boolean;
  auditEntry: AuditTrailRecord | null;
}

/**
 * Append-only chronological UUIDv7 merge:
 * Existing rows are never overwritten; incoming rows are merged by ID and sorted chronologically.
 */
export function mergeAppendOnlyRows<T extends { id: string }>(
  existing: readonly T[],
  incoming: readonly T[]
): T[] {
  const byId = new Map<string, T>();
  for (const row of existing) {
    byId.set(row.id, row);
  }
  for (const row of incoming) {
    if (!byId.has(row.id)) {
      byId.set(row.id, row);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Last-Write-Wins (LWW) merge for mutable status tables with automatic conflict logging to audit_trail.
 */
export function resolveLwwWithAudit<
  T extends { id: string; updated_at: string; version?: number; tenant_id?: string; is_exercise?: 0 | 1; actor_id?: string }
>(
  table: Wave1TableName,
  existing: T | undefined,
  incoming: T,
  actorId: string
): LwwMergeResult<T> {
  if (!existing) {
    return { winner: incoming, conflictDetected: false, auditEntry: null };
  }

  const samePayload = JSON.stringify(existing) === JSON.stringify(incoming);
  if (samePayload) {
    return { winner: existing, conflictDetected: false, auditEntry: null };
  }

  const existingTime = Date.parse(existing.updated_at) || 0;
  const incomingTime = Date.parse(incoming.updated_at) || 0;
  const existingVer = existing.version ?? 1;
  const incomingVer = incoming.version ?? 1;

  const isConcurrentConflict =
    existing.updated_at !== incoming.updated_at &&
    (incomingVer <= existingVer || existingTime > incomingTime);

  const incomingWins = incomingTime >= existingTime;
  const winner: T = incomingWins
    ? { ...incoming, version: Math.max(existingVer, incomingVer) + (isConcurrentConflict ? 1 : 0) }
    : existing;

  if (!isConcurrentConflict) {
    return { winner, conflictDetected: false, auditEntry: null };
  }

  const auditEntry: AuditTrailRecord = {
    id: generateUuidV7(),
    tenant_id: incoming.tenant_id || existing.tenant_id || 'tenant-cascadia-default',
    is_exercise: incoming.is_exercise ?? existing.is_exercise ?? 0,
    event_type: 'LWW_CONFLICT',
    entity_table: table,
    entity_id: incoming.id,
    actor_id: actorId || incoming.actor_id || 'system',
    source_type: 'Human-Verified',
    before_json: JSON.stringify(existing),
    after_json: JSON.stringify(winner),
    created_at: new Date().toISOString(),
  };

  return { winner, conflictDetected: true, auditEntry };
}

/**
 * Enforces zero raw photo BLOBs or data URIs in media_attachments SQLite rows.
 */
export function assertMediaMetadataOnly(record: MediaAttachmentRecord): void {
  const pathVal = record.local_vault_path || '';
  if (pathVal.startsWith('data:') || pathVal.length > 512) {
    throw new Error('BLOB_PROHIBITED: media_attachments must store an NVMe vault path, never a data URI or raw BLOB.');
  }
  if (!/^[a-f0-9]{64}$/i.test(record.sha256_hash)) {
    throw new Error('INVALID_SHA256: media_attachments requires a valid 64-character hex SHA-256 hash.');
  }
  const extra = record as unknown as Record<string, unknown>;
  if ('blob' in extra || 'data_uri' in extra || 'base64' in extra) {
    throw new Error('BLOB_PROHIBITED: raw binary or base64 properties are forbidden in SQLite media_attachments.');
  }
}
