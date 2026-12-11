import { generateUuidV7 } from './uuidv7';
import {
  APPEND_ONLY_TABLES,
  assertMediaMetadataOnly,
  mergeAppendOnlyRows,
  resolveLwwWithAudit,
} from './conflictPolicy';
import { createInitialSeedSnapshot, DEFAULT_LIVE_INCIDENT_ID, DEFAULT_TENANT_ID } from './seedData';
import type {
  AuditTrailRecord,
  CostEntryRecord,
  FemaThresholdRecord,
  IncidentLogRecord,
  MediaAttachmentRecord,
  MissionAllocationRecord,
  MissionAssignmentRecord,
  PersonnelRosterRecord,
  ResourceCatalogRecord,
  Wave1DatabaseSnapshot,
  Wave1TableName,
} from './types';

const IDB_NAME = 'eoc_persistent_db';
const IDB_STORE = 'ledger_snapshots';
const SNAPSHOT_KEY = 'wave1_v1';
const LOCAL_STORAGE_FALLBACK = 'cem_v8_eoc_persistent_snapshot';

// BroadcastChannel declared strictly outside React component render cycles (gis-and-feeds.md)
const eocChannel: BroadcastChannel | null =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cascadia_eoc') : null;

type LedgerListener = (snapshot: Wave1DatabaseSnapshot) => void;

function persistToIndexedDb(snapshot: Wave1DatabaseSnapshot): void {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const tx = req.result.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(snapshot, SNAPSHOT_KEY);
    };
  } catch {
    // Fallback to localStorage already persisted synchronously
  }
}

export class LocalPowerSyncLedger {
  private snapshot: Wave1DatabaseSnapshot;
  private listeners = new Set<LedgerListener>();
  private channelHandler: ((event: MessageEvent) => void) | null = null;

  constructor(initial?: Wave1DatabaseSnapshot) {
    this.snapshot = initial ? structuredClone(initial) : this.loadInitialSnapshot();
    if (eocChannel) {
      this.channelHandler = (event: MessageEvent) => {
        if (event.data?.type === 'LEDGER_UPDATED' && event.data?.snapshot) {
          this.snapshot = event.data.snapshot as Wave1DatabaseSnapshot;
          this.notify();
        }
      };
      eocChannel.addEventListener('message', this.channelHandler);
    }
  }

  public dispose(): void {
    if (eocChannel && this.channelHandler) {
      eocChannel.removeEventListener('message', this.channelHandler);
      this.channelHandler = null;
    }
    this.listeners.clear();
  }

  private loadInitialSnapshot(): Wave1DatabaseSnapshot {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(LOCAL_STORAGE_FALLBACK);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Wave1DatabaseSnapshot>;
          if (parsed.tenants && parsed.fema_thresholds && parsed.incidents) {
            const merged = { ...createInitialSeedSnapshot(), ...parsed } as Wave1DatabaseSnapshot;
            merged.incidents = merged.incidents.map((inc) =>
              inc.id === DEFAULT_LIVE_INCIDENT_ID &&
              inc.name === 'Cascadia Watch Center — Steady State Monitoring'
                ? { ...inc, name: 'Cascadia Watch Center' }
                : inc
            );
            return merged;
          }
        }
      } catch {
        // Fall through to clean seed
      }
    }
    return createInitialSeedSnapshot();
  }

  private commit(): void {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCAL_STORAGE_FALLBACK, JSON.stringify(this.snapshot));
      } catch {
        // Quota errors are handled by IndexedDB persistence
      }
    }
    persistToIndexedDb(this.snapshot);
    eocChannel?.postMessage({ type: 'LEDGER_UPDATED', snapshot: this.snapshot });
    this.notify();
  }

  private notify(): void {
    const view = this.getSnapshot();
    this.listeners.forEach((listener) => listener(view));
  }

  public subscribe(listener: LedgerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): Wave1DatabaseSnapshot {
    return this.snapshot;
  }

  public appendAudit(entry: Omit<AuditTrailRecord, 'id' | 'created_at'>): AuditTrailRecord {
    const full: AuditTrailRecord = {
      ...entry,
      id: generateUuidV7(),
      created_at: new Date().toISOString(),
    };
    this.snapshot = {
      ...this.snapshot,
      audit_trail: mergeAppendOnlyRows(this.snapshot.audit_trail, [full]),
    };
    this.commit();
    return full;
  }

  public appendIncidentLog(
    log: Omit<IncidentLogRecord, 'id' | 'entry_timestamp'> & { entry_timestamp?: string }
  ): IncidentLogRecord {
    const record: IncidentLogRecord = {
      ...log,
      id: generateUuidV7(),
      entry_timestamp: log.entry_timestamp || new Date().toISOString(),
    };
    this.snapshot = {
      ...this.snapshot,
      incident_logs: mergeAppendOnlyRows(this.snapshot.incident_logs, [record]),
    };
    this.commit();
    return record;
  }

  public updateIncidentLogVerification(
    logId: string,
    updates: Partial<Pick<IncidentLogRecord, 'verification_status' | 'verified_by' | 'verified_at' | 'is_aar_observation' | 'aar_category'>>,
    actorId: string
  ): void {
    const existing = this.snapshot.incident_logs.find((l) => l.id === logId);
    if (!existing) return;
    const updated: IncidentLogRecord = { ...existing, ...updates };
    this.snapshot = {
      ...this.snapshot,
      incident_logs: this.snapshot.incident_logs.map((l) => (l.id === logId ? updated : l)),
      audit_trail: mergeAppendOnlyRows(this.snapshot.audit_trail, [
        {
          id: generateUuidV7(),
          tenant_id: existing.tenant_id,
          is_exercise: existing.is_exercise,
          event_type: 'LOG_VERIFICATION_UPDATE',
          entity_table: 'incident_logs',
          entity_id: logId,
          actor_id: actorId,
          source_type: 'Human-Verified',
          before_json: JSON.stringify(existing),
          after_json: JSON.stringify(updated),
          created_at: new Date().toISOString(),
        },
      ]),
    };
    this.commit();
  }

  public appendMediaAttachment(record: Omit<MediaAttachmentRecord, 'id' | 'created_at'>): MediaAttachmentRecord {
    const full: MediaAttachmentRecord = {
      ...record,
      id: generateUuidV7(),
      created_at: new Date().toISOString(),
    };
    assertMediaMetadataOnly(full);
    this.snapshot = {
      ...this.snapshot,
      media_attachments: mergeAppendOnlyRows(this.snapshot.media_attachments, [full]),
    };
    this.commit();
    return full;
  }

  public appendCostEntry(entry: Omit<CostEntryRecord, 'id' | 'recorded_at'>): CostEntryRecord {
    const full: CostEntryRecord = {
      ...entry,
      id: generateUuidV7(),
      recorded_at: new Date().toISOString(),
    };
    this.snapshot = {
      ...this.snapshot,
      cost_entries: mergeAppendOnlyRows(this.snapshot.cost_entries, [full]),
    };
    this.commit();
    return full;
  }

  public upsertMutable<
    K extends 'fema_thresholds' | 'incidents' | 'personnel_roster' | 'resource_catalog' | 'mission_assignments' | 'mission_allocations'
  >(table: K, incoming: Wave1DatabaseSnapshot[K][number], actorId: string): { conflictDetected: boolean } {
    const list = this.snapshot[table] as Array<{ id: string; updated_at: string; version?: number }>;
    const existing = list.find((row) => row.id === incoming.id);
    const { winner, conflictDetected, auditEntry } = resolveLwwWithAudit(
      table as Wave1TableName,
      existing,
      incoming as { id: string; updated_at: string; version?: number },
      actorId
    );

    const nextRows = existing
      ? list.map((row) => (row.id === incoming.id ? winner : row))
      : [...list, winner];

    const nextAudit = auditEntry
      ? mergeAppendOnlyRows(this.snapshot.audit_trail, [auditEntry])
      : this.snapshot.audit_trail;

    this.snapshot = {
      ...this.snapshot,
      [table]: nextRows,
      audit_trail: nextAudit,
    } as Wave1DatabaseSnapshot;
    this.commit();
    return { conflictDetected };
  }

  public upsertFemaThreshold(record: Omit<FemaThresholdRecord, 'id' | 'updated_at'> & { id?: string }): FemaThresholdRecord {
    const full: FemaThresholdRecord = {
      ...record,
      id: record.id || generateUuidV7(),
      updated_at: new Date().toISOString(),
    };
    this.upsertMutable('fema_thresholds', full, record.actor_id);
    return full;
  }

  public upsertPersonnel(record: PersonnelRosterRecord, actorId: string): void {
    this.upsertMutable('personnel_roster', record, actorId);
  }

  public upsertResource(record: ResourceCatalogRecord, actorId: string): void {
    this.upsertMutable('resource_catalog', record, actorId);
  }

  public upsertMission(record: MissionAssignmentRecord, actorId: string): { conflictDetected: boolean } {
    return this.upsertMutable('mission_assignments', record, actorId);
  }

  public upsertIncident(record: Wave1DatabaseSnapshot['incidents'][number], actorId: string): { conflictDetected: boolean } {
    return this.upsertMutable('incidents', record, actorId);
  }

  public upsertAllocation(record: MissionAllocationRecord, actorId: string): void {
    this.upsertMutable('mission_allocations', record, actorId);
  }

  public syncRemoteBatch(table: Wave1TableName, rows: Array<Record<string, unknown>>, actorId: string): number {
    let conflicts = 0;
    if (APPEND_ONLY_TABLES.has(table)) {
      const current = this.snapshot[table] as Array<{ id: string }>;
      const merged = mergeAppendOnlyRows(current, rows as Array<{ id: string }>);
      this.snapshot = { ...this.snapshot, [table]: merged } as Wave1DatabaseSnapshot;
      this.commit();
      return 0;
    }
    for (const row of rows) {
      if (
        table === 'fema_thresholds' ||
        table === 'personnel_roster' ||
        table === 'resource_catalog' ||
        table === 'mission_assignments' ||
        table === 'mission_allocations'
      ) {
        const res = this.upsertMutable(table, row as never, actorId);
        if (res.conflictDetected) conflicts += 1;
      }
    }
    return conflicts;
  }

  public getTenantId(): string {
    return this.snapshot.tenants[0]?.id || DEFAULT_TENANT_ID;
  }
}

export const localLedger = new LocalPowerSyncLedger();
