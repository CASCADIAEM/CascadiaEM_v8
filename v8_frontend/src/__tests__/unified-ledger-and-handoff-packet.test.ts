import { describe, expect, it, beforeEach } from 'vitest';
import {
  clearIcs214Entries,
  createIcs214Entry,
  appendIcs214Entry,
  loadIcs214Entries,
} from '../modules/activityLog/ics214Store';
import {
  clearIcs213rrRequests,
  createIcs213rrRequest,
} from '../modules/resourceRequest/ics213rrStore';
import {
  buildUnifiedShiftSnapshot,
  recordResourceRequestWithAuditLog,
} from '../services/unifiedShiftLedger';
import { buildShiftHandoffPacketText } from '../modules/handoff/shiftHandoffPacket';

describe('Unified Shift Ledger & Shift Handoff Packet', () => {
  beforeEach(() => {
    clearIcs214Entries(false);
    clearIcs214Entries(true);
    clearIcs213rrRequests(false);
    clearIcs213rrRequests(true);
  });

  it('automatically logs an ICS-214 audit entry when an ICS-213RR request is recorded', () => {
    const req = createIcs213rrRequest({
      incidentName: 'Puget Sound Windstorm',
      priority: 'Urgent',
      quantity: 2,
      kindAndType: 'Type 1 Mobile Generator',
      description: 'Backup power for Edmonds shelter.',
      deliveryLocation: 'Edmonds Staging',
      requestedBy: 'LOGISTICS',
      estimatedCostUsd: 3500,
      isExercise: false,
      sequenceNumber: 1,
    });

    const { requests, activityLog } = recordResourceRequestWithAuditLog(false, req);
    expect(requests).toHaveLength(1);
    expect(activityLog).toHaveLength(1);
    expect(activityLog[0].narrative).toContain(req.requestNumber);
    expect(activityLog[0].narrative).toContain('$3,500');
    expect(loadIcs214Entries(true)).toHaveLength(0);
  });

  it('builds a unified Shift Handoff & AAR Packet with Exercise Mode prefix and AAR highlights', () => {
    const req = createIcs213rrRequest({
      incidentName: '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL',
      priority: 'Routine',
      quantity: 1,
      kindAndType: 'VHF Repeater Kit',
      description: 'Simulated field comms relay.',
      deliveryLocation: 'North Sector',
      requestedBy: 'COMMS',
      estimatedCostUsd: 900,
      isExercise: true,
      sequenceNumber: 4,
    });
    recordResourceRequestWithAuditLog(true, req);

    appendIcs214Entry(
      true,
      createIcs214Entry({
        time24h: '14:20',
        narrative: 'Generator fuel vendor contact needed faster escalation.',
        sourcePosition: 'LOGISTICS',
        aarFlag: true,
        isExercise: true,
      }),
    );

    const snapshot = buildUnifiedShiftSnapshot(true);
    expect(snapshot.isExercise).toBe(true);
    expect(snapshot.estimatedResourceCostUsd).toBe(900);
    expect(snapshot.aarObservationsCount).toBe(1);

    const packet = buildShiftHandoffPacketText(
      {
        incidentName: 'Cascadia Readiness Drill',
        outgoingOfficer: 'Watch Officer A',
        incomingOfficer: 'Watch Officer B',
        isExercise: true,
      },
      snapshot,
    );

    expect(packet).toContain('[EXERCISE] CASCADIA EM v8.0 — SHIFT HANDOFF & AAR BRIEFING PACKET');
    expect(packet).toContain('Estimated Resource Cost:  $900');
    expect(packet).toContain('Generator fuel vendor contact needed faster escalation.');
    expect(packet).toContain('Cascadia Emergency Management, LLC');
  });
});
