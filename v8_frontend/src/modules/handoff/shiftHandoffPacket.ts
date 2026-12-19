import {
  buildUnifiedShiftSnapshot,
  type UnifiedShiftSnapshot,
} from '../../services/unifiedShiftLedger';

export interface ShiftHandoffPacketOptions {
  incidentName: string;
  outgoingOfficer: string;
  incomingOfficer: string;
  isExercise: boolean;
}

/**
 * Generates a single printable/exportable Shift Handoff & AAR Packet bundling:
 * - Current ICS-214 Activity Log
 * - Open ICS-213RR Resource Requests + Estimated Cost Total
 * - Highlighted [AAR-OBSERVATION] items for After-Action Review
 */
export function buildShiftHandoffPacketText(
  options: ShiftHandoffPacketOptions,
  snapshot: UnifiedShiftSnapshot = buildUnifiedShiftSnapshot(options.isExercise),
): string {
  const prefix = options.isExercise ? '[EXERCISE] ' : '';
  const aarEntries = snapshot.ics214Entries.filter((e) => e.aarFlag);
  const openRequests = snapshot.ics213rrRequests.filter((r) => r.status !== 'Filled');

  const lines: string[] = [
    `${prefix}CASCADIA EM v8.0 — SHIFT HANDOFF & AAR BRIEFING PACKET`,
    `Generated: ${snapshot.exportedAt}`,
    `Incident / Posture: ${options.incidentName || 'Steady State / Watch'}`,
    `Outgoing Officer: ${options.outgoingOfficer || 'Watch Officer'} -> Incoming: ${options.incomingOfficer || 'Relieving Officer'}`,
    '============================================================',
    `1. EXECUTIVE SUMMARY`,
    `   - ICS-214 Activity Entries: ${snapshot.ics214Entries.length}`,
    `   - Open ICS-213RR Requests:  ${openRequests.length} (Total Logged: ${snapshot.ics213rrRequests.length})`,
    `   - Estimated Resource Cost:  $${snapshot.estimatedResourceCostUsd.toLocaleString('en-US')}`,
    `   - [AAR-OBSERVATION] Flags:  ${aarEntries.length}`,
    '',
    `2. OPEN RESOURCE REQUESTS (ICS-213RR)`,
  ];

  if (openRequests.length === 0) {
    lines.push('   (None open)');
  } else {
    for (const req of openRequests) {
      lines.push(
        `   - ${req.requestNumber} [${req.priority.toUpperCase()} | ${req.status}] ${req.quantity}x ${req.kindAndType} -> ${req.deliveryLocation} ($${req.estimatedCostUsd.toLocaleString('en-US')})`,
      );
    }
  }

  lines.push('', `3. AFTER-ACTION OBSERVATIONS ([AAR-OBSERVATION])`);
  if (aarEntries.length === 0) {
    lines.push('   (No AAR observations flagged this shift)');
  } else {
    for (const aar of aarEntries) {
      lines.push(`   - ${aar.time24h} (${aar.sourcePosition}): ${aar.narrative}`);
    }
  }

  lines.push('', `4. CHRONOLOGICAL ACTIVITY LOG (ICS-214)`);
  if (snapshot.ics214Entries.length === 0) {
    lines.push('   (No entries logged)');
  } else {
    for (const entry of snapshot.ics214Entries) {
      const tag = entry.aarFlag ? '[AAR-OBSERVATION] ' : '';
      lines.push(`   - ${entry.time24h} | ${entry.sourcePosition} | ${tag}${entry.narrative}`);
    }
  }

  lines.push('============================================================');
  lines.push('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');
  return lines.join('\n');
}
