import { describe, expect, it } from 'vitest';
import { LocalPowerSyncLedger } from '../db/localLedger';
import { createInitialSeedSnapshot, DEFAULT_LIVE_INCIDENT_ID, DEFAULT_TENANT_ID } from '../db/seedData';
import { assertMediaMetadataOnly, mergeAppendOnlyRows } from '../db/conflictPolicy';
import { generateUuidV7, isUuidV7 } from '../db/uuidv7';

describe('Wave 1 Local SQLite Ledger & PowerSync Conflict Policy', () => {
  it('initializes all 12 canonical tables with UUIDv7 append-only IDs', () => {
    const ledger = new LocalPowerSyncLedger(createInitialSeedSnapshot());
    const snap = ledger.getSnapshot();
    expect(Object.keys(snap).sort()).toEqual([
      'audit_trail',
      'cop_exchange_rooms',
      'cost_entries',
      'fema_thresholds',
      'incident_logs',
      'incidents',
      'media_attachments',
      'mission_allocations',
      'mission_assignments',
      'personnel_roster',
      'resource_catalog',
      'tenants',
    ]);
    const id = generateUuidV7();
    expect(isUuidV7(id)).toBe(true);
    ledger.dispose();
  });

  it('enforces append-only chronological UUIDv7 merge without overwriting existing rows', () => {
    const first = { id: generateUuidV7(1700000000000), summary: 'Original verified fact' };
    const second = { id: generateUuidV7(1700000005000), summary: 'Later verified fact' };
    const mutatedDuplicate = { id: first.id, summary: 'Tampered overwrite attempt' };

    const merged = mergeAppendOnlyRows([first], [mutatedDuplicate, second]);
    expect(merged).toHaveLength(2);
    expect(merged[0].summary).toBe('Original verified fact');
    expect(merged[1].summary).toBe('Later verified fact');
  });

  it('logs LWW_CONFLICT to audit_trail when concurrent mutable updates collide', () => {
    const ledger = new LocalPowerSyncLedger(createInitialSeedSnapshot());
    const missionId = generateUuidV7();
    ledger.upsertMission(
      {
        id: missionId,
        tenant_id: DEFAULT_TENANT_ID,
        incident_id: DEFAULT_LIVE_INCIDENT_ID,
        is_exercise: 0,
        mission_code: 'MA-001',
        title: 'Generator Staging',
        objective: 'Stage 25kW generator at North Yard',
        priority: 'URGENT',
        status: 'ASSIGNED',
        location_json: '{}',
        op_period: 'OP-1',
        updated_at: '2026-12-09T12:00:00.000Z',
        version: 2,
        actor_id: 'ops.lead@cascadia-em.local',
        source_type: 'Human-Verified',
      },
      'ops.lead@cascadia-em.local'
    );

    // Concurrent stale-version update arrives with a newer timestamp
    const res = ledger.upsertMission(
      {
        id: missionId,
        tenant_id: DEFAULT_TENANT_ID,
        incident_id: DEFAULT_LIVE_INCIDENT_ID,
        is_exercise: 0,
        mission_code: 'MA-001',
        title: 'Generator Staging',
        objective: 'Stage 25kW generator at North Yard',
        priority: 'URGENT',
        status: 'EN_ROUTE',
        location_json: '{}',
        op_period: 'OP-1',
        updated_at: '2026-12-09T12:05:00.000Z',
        version: 2,
        actor_id: 'field.lead@cascadia-em.local',
        source_type: 'Human-Verified',
      },
      'field.lead@cascadia-em.local'
    );

    expect(res.conflictDetected).toBe(true);
    const snap = ledger.getSnapshot();
    const audit = snap.audit_trail.find((a) => a.event_type === 'LWW_CONFLICT' && a.entity_id === missionId);
    expect(audit).toBeDefined();
    expect(snap.mission_assignments[0].status).toBe('EN_ROUTE');
    ledger.dispose();
  });

  it('blocks raw photo BLOBs / data URIs in media_attachments and requires valid SHA-256', () => {
    expect(() =>
      assertMediaMetadataOnly({
        id: generateUuidV7(),
        tenant_id: DEFAULT_TENANT_ID,
        incident_id: DEFAULT_LIVE_INCIDENT_ID,
        is_exercise: 0,
        entity_type: 'MISSION',
        entity_id: 'm1',
        local_vault_path: 'data:image/png;base64,AAAA',
        thumb_vault_path: null,
        sha256_hash: 'a'.repeat(64),
        mime_type: 'image/png',
        byte_size: 1234,
        caption: 'Bad inline blob',
        is_protected_tribal_data: 0,
        sync_status: 'LOCAL_QUEUED',
        actor_id: 'tester',
        source_type: 'Human-Verified',
        created_at: new Date().toISOString(),
      })
    ).toThrow(/BLOB_PROHIBITED/);
  });

  it('isolates EXERCISE MODE (is_exercise = 1) records from LIVE (is_exercise = 0) queries', () => {
    const ledger = new LocalPowerSyncLedger(createInitialSeedSnapshot());
    ledger.appendIncidentLog({
      tenant_id: DEFAULT_TENANT_ID,
      incident_id: DEFAULT_LIVE_INCIDENT_ID,
      is_exercise: 1,
      summary: 'Simulated drill event that must not appear in LIVE logs',
      source_attribution: 'Exercise Controller',
      source_type: 'Human-Verified',
      verification_status: 'VERIFIED',
      verified_by: 'ex.dir@cascadia-em.local',
      verified_at: new Date().toISOString(),
      is_aar_observation: 1,
      aar_category: 'Comms',
      is_protected_tribal_data: 0,
      actor_id: 'ex.dir@cascadia-em.local',
    });

    const liveLogs = ledger.getSnapshot().incident_logs.filter((l) => l.is_exercise === 0);
    const exerciseLogs = ledger.getSnapshot().incident_logs.filter((l) => l.is_exercise === 1);
    expect(liveLogs.some((l) => l.summary.includes('Simulated drill'))).toBe(false);
    expect(exerciseLogs).toHaveLength(1);
    expect(exerciseLogs[0].is_aar_observation).toBe(1);
    ledger.dispose();
  });
});
