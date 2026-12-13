import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInitialSeedSnapshot } from '../db/seedData';
import {
  buildDsarReadinessSummary,
  buildDsarWeatherHazardOutlook,
  DEFAULT_DSAR_WEATHER_PLACEHOLDER,
  evaluateDsarCompleteness,
} from '../modules/watchOfficer/dsarReadinessModel';
import {
  appendHandoffEntry,
  createBaselineHandoffState,
  formatHandoffLogMarkdown,
  removeHandoffEntry,
} from '../modules/handoff/handoffLogStore';

describe('DSAR completeness, freshness, weather outlook & readiness rollup', () => {
  it('flags missing/unconfirmed sections, default weather boilerplate, and Exercise isolation', () => {
    const assessment = evaluateDsarCompleteness({
      dsar: {
        operationalPeriodContext: '24-Hour Daily Watch Cycle',
        activeMonitoringSummary: '',
        weatherAndHazardOutlook: DEFAULT_DSAR_WEATHER_PLACEHOLDER,
        readinessSummary: '',
        watchTurnoverPriorities: 'Brief incoming shift watch officer.',
      },
      entries: [],
      factsVerified: true,
      isExerciseMode: true,
    });

    expect(assessment.totalCount).toBe(6);
    expect(assessment.completedCount).toBe(2);
    expect(assessment.missingCount).toBe(3);
    expect(assessment.unconfirmedCount).toBe(1);
    expect(assessment.isWeatherDefaultOrStale).toBe(true);
    expect(assessment.coachingTips.some((t) => t.id === 'dsar-missing-sections')).toBe(true);
    expect(assessment.coachingTips.some((t) => t.id === 'dsar-weather-refresh')).toBe(true);
    expect(assessment.coachingTips.some((t) => t.id === 'dsar-readiness-missing')).toBe(true);
    expect(assessment.coachingTips.some((t) => t.id === 'dsar-exercise-isolation')).toBe(true);
  });

  it('reports 100% readiness when all DSAR sections are fresh, populated, and verified', () => {
    const nowIso = '2026-12-12T16:30:00.000Z';
    const assessment = evaluateDsarCompleteness({
      dsar: {
        operationalPeriodContext: '24-Hour Daily Watch Cycle (07:00–07:00 Local)',
        activeMonitoringSummary: 'Routine watch across Snohomish & King County feeds; no escalations.',
        weatherAndHazardOutlook: 'Updated 2026-12-12 16:30 UTC (NWS WA): Wind Advisory (Puget Sound).',
        readinessSummary: 'Readiness Snapshot: 2 active units, 2 facilities standby, 12 resources available.',
        watchTurnoverPriorities: 'Monitor wind advisory expiry at 22:00 PT.',
        weatherOutlookRefreshedAt: nowIso,
        readinessRefreshedAt: nowIso,
      },
      entries: [
        {
          id: 'e-1',
          text: 'Verified NWS Wind Advisory for Snohomish County coastal corridor.',
          source: 'NWS Seattle',
          timestamp: nowIso,
          verified: true,
          sourceType: 'Human-Verified',
        },
      ],
      factsVerified: true,
      isExerciseMode: false,
      nowMs: Date.parse(nowIso) + 15 * 60000,
    });

    expect(assessment.percentComplete).toBe(100);
    expect(assessment.missingCount).toBe(0);
    expect(assessment.unconfirmedCount).toBe(0);
    expect(assessment.isWeatherDefaultOrStale).toBe(false);
  });

  it('formats Weather & Hazard Outlook and Readiness Summary with Exercise Mode isolation and unit deduplication', () => {
    const outlook = buildDsarWeatherHazardOutlook({
      nwsHeadlines: ['Wind Advisory (Snohomish County)'],
      usgsSummaries: ['M3.1 8km NNW of Edmonds, WA'],
      localSignals: [
        {
          id: 'sig-1',
          source: 'GMAIL_INTAKE',
          sourceLabel: 'Gmail · Local Dispatch',
          severity: 'ADVISORY',
          title: 'Feeder outage reported near Mukilteo',
          summary: '240 customers affected',
          region: 'Snohomish County',
          timestamp: '2026-12-12T16:10:00.000Z',
          verified: false,
        },
      ],
      isExerciseMode: true,
      refreshedAtIso: '2026-12-12T16:35:00.000Z',
    });

    expect(outlook.outlookText).toContain('[EXERCISE MODE]');
    expect(outlook.outlookText).toContain('Wind Advisory (Snohomish County)');
    expect(outlook.outlookText).toContain('M3.1 8km NNW of Edmonds, WA');
    expect(outlook.outlookText).toContain('[UNCONFIRMED] Feeder outage reported near Mukilteo');
    expect(outlook.usedLiveEndpoints).toBe(true);

    const ledger = createInitialSeedSnapshot();
    const readiness = buildDsarReadinessSummary({
      rawUnits: [
        {
          id: 'U-1',
          code: 'STRI-10',
          name: 'Strike Team Alpha',
          unitClass: 'STRIKE TEAM',
          status: 'DEPLOYED',
          verified: true,
          leaderId: 'P-1',
          members: ['P-1'],
        },
        {
          id: 'U-DUP',
          code: 'STRI-99',
          name: 'Strike Team Alpha',
          unitClass: 'STRIKE TEAM',
          status: 'STAGING AREA POOL',
          verified: false,
        },
        {
          id: 'U-2',
          code: 'TASK-20',
          name: 'Task Force Bravo',
          unitClass: 'TASK FORCE',
          status: 'STAGING AREA POOL',
          verified: false,
        },
      ],
      rawFacilities: [
        { id: 'F-1', name: 'Primary EOC', status: 'ACTIVE' },
        { id: 'F-2', name: 'Shelter North', status: 'STANDBY' },
      ],
      rawIcsResources: [],
      ledgerSnapshot: ledger,
      exerciseFlag: 1,
      refreshedAtIso: '2026-12-12T16:35:00.000Z',
    });

    expect(readiness.teamsTotal).toBe(2); // Duplicate Strike Team Alpha collapsed
    expect(readiness.teamsDeployed).toBe(1);
    expect(readiness.teamsStaging).toBe(1);
    expect(readiness.teamsMissingLeader).toBe(1);
    expect(readiness.facilitiesActive).toBe(1);
    expect(readiness.facilitiesStandby).toBe(1);
    expect(readiness.summaryText).toContain('[EXERCISE MODE]');
    expect(readiness.summaryText).toContain('Teams/Units: 2 active');
    expect(readiness.summaryText).toContain('Facilities: 2 tracked');
  });
});

describe('Build & Change Handoff Log store and guardrails', () => {
  it('maintains Git, local backup/vault, protected host files, entry mutations, and Markdown fallback export', () => {
    const baseline = createBaselineHandoffState();
    expect(baseline.meta.gitCommitSha).toBe('1b64012');
    expect(baseline.meta.protectedHostFiles).toEqual(['dashboard.py', 'backup.sh', '.token_meta']);
    expect(baseline.entries.length).toBeGreaterThanOrEqual(4);

    const added = appendHandoffEntry(baseline, {
      version: 'v8.0.0-rc.5',
      buildStamp: '2026.12.12-r5',
      category: 'NEXT_IN_DEV',
      title: 'Run host NVMe backup verification',
      details: 'Confirm backup.sh writes encrypted snapshot to /vault/media/.',
      gitRef: 'origin/main',
      backupRef: 'backup.sh / ./local_vault',
      author: 'watch.lead@cascadia-em.local',
    });

    expect(added.entries).toHaveLength(baseline.entries.length + 1);
    expect(added.meta.currentVersion).toBe('v8.0.0-rc.5');

    const md = formatHandoffLogMarkdown(added, {
      branch: 'main',
      commit: '1b64012',
      dirtyCount: 3,
    });
    expect(md).toContain('# Cascadia EM v8.0 — Build & Change Handoff Log');
    expect(md).toContain('Run host NVMe backup verification');
    expect(md).toContain('dashboard.py, backup.sh, .token_meta');
    expect(md).toContain('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');

    const trimmed = removeHandoffEntry(added, added.entries[0].id);
    expect(trimmed.entries).toHaveLength(baseline.entries.length);
  });

  it('enforces zero alert/confirm, zero setInterval, and BroadcastChannel teardown in BuildHandoffLogView', () => {
    const viewSource = readFileSync(
      resolve(__dirname, '../modules/handoff/BuildHandoffLogView.tsx'),
      'utf8'
    );
    const modelSource = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/dsarReadinessModel.ts'),
      'utf8'
    );

    expect(viewSource).not.toMatch(/\b(alert|confirm)\s*\(/);
    expect(viewSource).not.toMatch(/\bsetInterval\s*\(/);
    expect(modelSource).not.toMatch(/\bsetInterval\s*\(/);
    expect(viewSource).toContain('subscribeEocBroadcast');
    expect(viewSource).toContain('unsubscribe()');
    expect(viewSource).toContain('aria-label=');
  });
});
