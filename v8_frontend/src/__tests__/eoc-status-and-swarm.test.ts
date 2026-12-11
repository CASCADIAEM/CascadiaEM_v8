import { describe, expect, it } from 'vitest';
import {
  applySignalsToJurisdictionEocState,
  clearDismissedSwarmIds,
  createDefaultJurisdictionEocState,
  dismissSwarmIds,
  EOC_STATUS_LABELS,
  extractJurisdictionUpdatesFromSignal,
  filterDismissedSwarms,
  isJurisdictionStatusStale,
  STATUS_STALE_THRESHOLD_MS,
  TRACKED_JURISDICTION_ORDER,
} from '../modules/watchOfficer/jurisdictionEocStatusStore';
import {
  DEFAULT_TRIAGE_SETTINGS,
  detectEarthquakeSwarms,
  detectRawUsgsSwarmClusters,
  evaluateSignalTriage,
} from '../modules/watchOfficer/signalTriageEngine';
import { parseGmailSignalDraft } from '../modules/escalation/workspacePayloads';
import type { HazardSignal } from '../modules/watchOfficer/types';

describe('Report-Driven Jurisdiction EOC Status, SEOC AWC Alerting & Earthquake Swarm Detection', () => {
  it('defaults SEOC, Snohomish, King, Pierce, and Skagit to Unreported / Awaiting Report and detects stale updates', () => {
    const state = createDefaultJurisdictionEocState();
    expect(TRACKED_JURISDICTION_ORDER).toEqual([
      'SEOC',
      'SNOHOMISH',
      'KING',
      'PIERCE',
      'SKAGIT',
    ]);

    for (const id of TRACKED_JURISDICTION_ORDER) {
      expect(state.jurisdictions[id].status).toBe('UNREPORTED');
      expect(state.jurisdictions[id].updatedAt).toBeNull();
      expect(EOC_STATUS_LABELS[state.jurisdictions[id].status]).toBe(
        'Unreported / Awaiting Report'
      );
      expect(isJurisdictionStatusStale(state.jurisdictions[id])).toBe(false);
    }

    const now = Date.parse('2026-12-10T20:00:00Z');
    const freshRecord = {
      ...state.jurisdictions.SNOHOMISH,
      status: 'MONITORING' as const,
      updatedAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    };
    const staleRecord = {
      ...state.jurisdictions.SNOHOMISH,
      status: 'MONITORING' as const,
      updatedAt: new Date(now - STATUS_STALE_THRESHOLD_MS - 60_000).toISOString(),
    };
    expect(isJurisdictionStatusStale(freshRecord, now)).toBe(false);
    expect(isJurisdictionStatusStale(staleRecord, now)).toBe(true);
  });

  it('updates tracked jurisdiction EOC status from incoming reports without overwriting newer manual Watch Officer updates', () => {
    const base = createDefaultJurisdictionEocState();

    const seocEmail = parseGmailSignalDraft(
      'WA SEOC Daily Briefing — Snohomish County EOC Standby; King County EOC Activated',
      'noreply@everbridge.net',
      'WA SEOC is in Monitoring posture. King County EOC is in Partial Activation for coastal windstorm.',
      {
        corroborated: true,
        timestampIso: '2026-12-10T18:00:00Z',
        location: 'Washington State',
      }
    );

    const { state: afterEmail, changed } = applySignalsToJurisdictionEocState([seocEmail], base);
    expect(changed).toBe(true);
    expect(afterEmail.jurisdictions.SEOC.status).toBe('ACTIVATED');
    expect(afterEmail.jurisdictions.KING.status).toBe('ACTIVATED');
    expect(afterEmail.jurisdictions.SKAGIT.status).toBe('UNREPORTED');
    expect(afterEmail.jurisdictions.PIERCE.status).toBe('UNREPORTED');

    // Manual update at a newer timestamp must NOT be overwritten by an older incoming email
    const manualNewer = {
      ...afterEmail,
      jurisdictions: {
        ...afterEmail.jurisdictions,
        SNOHOMISH: {
          ...afterEmail.jurisdictions.SNOHOMISH,
          status: 'STANDBY' as const,
          note: 'Snohomish DEM Duty Officer confirmed Standby via radio.',
          sourceChannel: 'RADIO' as const,
          sourceLabel: 'Radio',
          updatedAt: '2026-12-10T19:30:00Z',
          updatedBy: 'Watch Officer',
          verified: true,
        },
      },
    };
    const olderEmail = parseGmailSignalDraft(
      'Snohomish County EOC Monitoring Update',
      'alerts@everbridge.net',
      'Snohomish County EOC Level 4 Steady State Monitoring.',
      { corroborated: true, timestampIso: '2026-12-10T16:00:00Z' }
    );
    const { state: afterOlder } = applySignalsToJurisdictionEocState([olderEmail], manualNewer);
    expect(afterOlder.jurisdictions.SNOHOMISH.status).toBe('STANDBY');
    expect(afterOlder.jurisdictions.SNOHOMISH.sourceChannel).toBe('RADIO');
  });

  it('prominently flags SEOC Alert & Warning Center outages, impacts, and restorations', () => {
    const outageSignal = parseGmailSignalDraft(
      'SEOC Alert & Warning Center Outage — NAWAS Circuit Unavailable',
      'noreply@everbridge.net',
      'State Alert & Warning Center primary alerting circuit is offline; use backup radio and email channels.',
      { corroborated: true, timestampIso: '2026-12-10T19:00:00Z', location: 'Camp Murray, WA' }
    );

    const extracted = extractJurisdictionUpdatesFromSignal(outageSignal);
    expect(extracted.seocAwcUpdate).not.toBeNull();
    expect(extracted.seocAwcUpdate?.condition).toBe('OUTAGE');

    const evaluated = evaluateSignalTriage(outageSignal, DEFAULT_TRIAGE_SETTINGS);
    expect(evaluated.tier).toBe('RED');
    expect(evaluated.flags.some((f) => f.code === 'SEOC_AWC_ALERT')).toBe(true);

    const restoredSignal = parseGmailSignalDraft(
      'SEOC Alert & Warning Center Restored — Normal Operations Resumed',
      'noreply@everbridge.net',
      'WA EMD Alert & Warning Center circuits are back online and fully operational.',
      { corroborated: true, timestampIso: '2026-12-10T19:45:00Z', location: 'Camp Murray, WA' }
    );
    const extractedRestore = extractJurisdictionUpdatesFromSignal(restoredSignal);
    expect(extractedRestore.seocAwcUpdate?.condition).toBe('RESTORED');
    const evaluatedRestore = evaluateSignalTriage(restoredSignal, DEFAULT_TRIAGE_SETTINGS);
    expect(evaluatedRestore.flags.some((f) => f.code === 'SEOC_AWC_ALERT')).toBe(true);
  });

  it('detects clustered PNW small earthquake swarms in time and space while ignoring scattered distant quakes', () => {
    const baseTime = Date.parse('2026-12-10T18:00:00Z');
    const pnwSwarmSignals: HazardSignal[] = [
      {
        id: 'usgs-sw1',
        source: 'USGS',
        severity: 'ADVISORY',
        title: 'M1.6 Earthquake — 3 km W of Edmonds, WA',
        summary: 'Small quake',
        timestamp: new Date(baseTime).toISOString(),
        region: '3 km W of Edmonds, WA',
        magnitude: 1.6,
        lat: 47.811,
        lon: -122.412,
      },
      {
        id: 'usgs-sw2',
        source: 'USGS',
        severity: 'ADVISORY',
        title: 'M2.1 Earthquake — 4 km W of Edmonds, WA',
        summary: 'Small quake',
        timestamp: new Date(baseTime + 45 * 60 * 1000).toISOString(),
        region: '4 km W of Edmonds, WA',
        magnitude: 2.1,
        lat: 47.815,
        lon: -122.418,
      },
      {
        id: 'usgs-sw3',
        source: 'USGS',
        severity: 'ADVISORY',
        title: 'M1.9 Earthquake — 3 km SW of Edmonds, WA',
        summary: 'Small quake',
        timestamp: new Date(baseTime + 2 * 60 * 60 * 1000).toISOString(),
        region: '3 km SW of Edmonds, WA',
        magnitude: 1.9,
        lat: 47.805,
        lon: -122.405,
      },
      // Distant unrelated single quake
      {
        id: 'usgs-far',
        source: 'USGS',
        severity: 'INFO',
        title: 'M2.4 Earthquake — Fiji Region',
        summary: 'Distant quake',
        timestamp: new Date(baseTime + 30 * 60 * 1000).toISOString(),
        region: 'Fiji Region',
        magnitude: 2.4,
        lat: -18.1,
        lon: 178.4,
      },
    ];

    const swarms = detectEarthquakeSwarms(pnwSwarmSignals);
    expect(swarms).toHaveLength(1);
    expect(swarms[0].eventCount).toBe(3);
    expect(swarms[0].isPnwPriorityZone).toBe(true);
    expect(swarms[0].minMag).toBe(1.6);
    expect(swarms[0].maxMag).toBe(2.1);

    // Also verify raw USGS GeoJSON feature swarm detection catches M1.0-M1.9 micro-swarms
    const rawSwarms = detectRawUsgsSwarmClusters([
      {
        id: 'uw1',
        geometry: { coordinates: [-121.76, 46.85, 3.2] },
        properties: { mag: 1.3, place: '2 km NE of Mt Rainier, WA', time: baseTime },
      },
      {
        id: 'uw2',
        geometry: { coordinates: [-121.75, 46.86, 3.0] },
        properties: { mag: 1.5, place: '3 km NE of Mt Rainier, WA', time: baseTime + 20 * 60 * 1000 },
      },
      {
        id: 'uw3',
        geometry: { coordinates: [-121.77, 46.84, 3.5] },
        properties: { mag: 1.2, place: '1 km E of Mt Rainier, WA', time: baseTime + 55 * 60 * 1000 },
      },
    ]);
    expect(rawSwarms).toHaveLength(1);
    expect(rawSwarms[0].eventCount).toBe(3);
    expect(rawSwarms[0].isPnwPriorityZone).toBe(true);
  });

  it('suppresses distant non-PNW swarms <= M4.0 without tsunami alert (e.g., Adak, Alaska) while keeping tsunami or > M4.0 swarms and supporting dismissal', () => {
    const baseTime = Date.parse('2026-12-10T18:00:00Z');
    const adakLowMagFeatures = [
      {
        id: 'ak1',
        geometry: { coordinates: [-176.65, 51.88, 25.0] as [number, number, number] },
        properties: { mag: 3.4, place: '45 km SE of Adak, Alaska', time: baseTime, tsunami: 0 },
      },
      {
        id: 'ak2',
        geometry: { coordinates: [-176.62, 51.89, 22.0] as [number, number, number] },
        properties: { mag: 4.0, place: '43 km SE of Adak, Alaska', time: baseTime + 15 * 60 * 1000, tsunami: 0 },
      },
      {
        id: 'ak3',
        geometry: { coordinates: [-176.68, 51.87, 24.0] as [number, number, number] },
        properties: { mag: 3.1, place: '47 km SE of Adak, Alaska', time: baseTime + 35 * 60 * 1000, tsunami: 0 },
      },
    ];
    expect(detectRawUsgsSwarmClusters(adakLowMagFeatures)).toHaveLength(0);

    // If a distant non-PNW swarm exceeds M4.0 (or has a tsunami alert), it surfaces and can be dismissed per ID
    const significantDistant = detectRawUsgsSwarmClusters([
      ...adakLowMagFeatures,
      {
        id: 'ak4',
        geometry: { coordinates: [-176.64, 51.88, 21.0] as [number, number, number] },
        properties: { mag: 4.4, place: '44 km SE of Adak, Alaska', time: baseTime + 50 * 60 * 1000, tsunami: 0 },
      },
    ]);
    expect(significantDistant).toHaveLength(1);
    expect(significantDistant[0].isPnwPriorityZone).toBe(false);

    const dismissed = dismissSwarmIds([], [significantDistant[0].id]);
    expect(filterDismissedSwarms(significantDistant, dismissed)).toHaveLength(0);
    expect(filterDismissedSwarms(significantDistant, clearDismissedSwarmIds())).toHaveLength(1);
  });
});
