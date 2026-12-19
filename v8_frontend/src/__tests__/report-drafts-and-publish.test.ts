import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultMapAttachment } from '../modules/watchOfficer/ics201ReportModel';
import { createIconDrivenDefaultLifelines } from '../modules/watchOfficer/femaLifelinesModel';
import { createDefaultReportSchemaData } from '../modules/watchOfficer/reportOutputTemplates';
import { createProcedureChecklistState } from '../modules/watchOfficer/reportProcedureChecklistModel';
import {
  clearWorkingReportDraft,
  createUpdateDraftFromPublished,
  deleteSavedReportDraft,
  loadPublishedReports,
  loadSavedReportDrafts,
  loadWorkingReportDraft,
  publishReportSnapshot,
  saveWorkingReportDraft,
  upsertSavedReportDraft,
  type PersistedReportSnapshot,
} from '../modules/watchOfficer/watchReportPersistenceStore';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

function makeBaseSnapshot(
  overrides?: Partial<PersistedReportSnapshot>
): Omit<PersistedReportSnapshot, 'status' | 'isExercise' | 'savedAtIso' | 'snapshotId'> {
  return {
    reportType: 'SPOT_REPORT',
    title: 'WINTER WEATHER ADVISORY',
    hasCustomTitle: true,
    hazardLabel: 'WINTER WEATHER ADVISORY',
    hasCustomHazardLabel: false,
    urgencyTag: 'INCIDENT MONITORING',
    reportId: '261213-WX-01',
    hasManualReportId: false,
    updateNumber: 0,
    reportDateTime: '2026-12-13T23:30:00.000Z',
    reportTimeZone: 'America/Los_Angeles',
    executiveSummary: 'NWS issued a Winter Weather Advisory for eastern King County.',
    executiveSummarySource: 'watch@cascadia-em.local',
    locationArea: 'King County',
    schemaData: createDefaultReportSchemaData('Level 4 — Steady State'),
    femaLifelines: createIconDrivenDefaultLifelines(),
    includeLifelines: true,
    includeForecast: true,
    forecastLocationQuery: 'King County',
    hasCustomForecastLocation: false,
    procedureChecklist: createProcedureChecklistState('ROUTINE_WATCH', false),
    photoAttachments: [],
    mapAttachment: createDefaultMapAttachment(),
    entries: [
      {
        id: 'entry-1',
        text: 'WINTER WEATHER ADVISORY (King County) — Snow accumulation 2-4 inches.',
        source: 'NWS Seattle',
        timestamp: '2026-12-13T23:00:00.000Z',
        verified: true,
        sourceType: 'Human-Verified',
      },
    ],
    ...overrides,
  };
}

describe('Watch Report Working Draft, Saved Drafts & Published Archive Persistence', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      localStorage: storage,
      dispatchEvent: () => true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    };
  });

  it('persists working draft across navigation and strictly isolates Live vs. Exercise Mode', () => {
    saveWorkingReportDraft(0, {
      ...makeBaseSnapshot({ title: 'LIVE WIND STORM', reportId: '261213-WX-01' }),
      snapshotId: 'working',
      status: 'DRAFT',
    });
    saveWorkingReportDraft(1, {
      ...makeBaseSnapshot({ title: 'EXERCISE EARTHQUAKE DRILL', reportId: '261213-EQ-01' }),
      snapshotId: 'working',
      status: 'DRAFT',
    });

    const liveLoaded = loadWorkingReportDraft(0);
    const exLoaded = loadWorkingReportDraft(1);

    expect(liveLoaded?.title).toBe('LIVE WIND STORM');
    expect(liveLoaded?.isExercise).toBe(0);
    expect(exLoaded?.title).toBe('EXERCISE EARTHQUAKE DRILL');
    expect(exLoaded?.isExercise).toBe(1);

    clearWorkingReportDraft(1);
    expect(loadWorkingReportDraft(1)).toBeNull();
    expect(loadWorkingReportDraft(0)?.title).toBe('LIVE WIND STORM');
  });

  it('supports saving multiple named drafts, updating in place, and deleting cleanly', () => {
    const first = upsertSavedReportDraft(0, makeBaseSnapshot({ title: 'WINTER WEATHER ADVISORY' }));
    const second = upsertSavedReportDraft(
      0,
      makeBaseSnapshot({
        reportType: 'DAILY_SA_REPORT',
        title: 'Daily Situational Awareness Report',
        reportId: '261213-OPS-01',
      })
    );

    expect(loadSavedReportDrafts(0)).toHaveLength(2);
    expect(loadSavedReportDrafts(1)).toHaveLength(0);

    // Update first draft in place using its snapshotId
    upsertSavedReportDraft(0, {
      ...makeBaseSnapshot({
        title: 'WINTER WEATHER ADVISORY — UPDATED',
        executiveSummary: 'Updated coastal advisory summary.',
      }),
      snapshotId: first.snapshotId,
    });

    const afterUpdate = loadSavedReportDrafts(0);
    expect(afterUpdate).toHaveLength(2);
    expect(afterUpdate.find((d) => d.snapshotId === first.snapshotId)?.title).toBe(
      'WINTER WEATHER ADVISORY — UPDATED'
    );

    deleteSavedReportDraft(0, second.snapshotId);
    expect(loadSavedReportDrafts(0)).toHaveLength(1);
  });

  it('locks immutable PUBLISHED snapshots and clones clean -02 Update drafts without mutating -01', () => {
    const published = publishReportSnapshot(
      0,
      makeBaseSnapshot({
        title: 'WINTER WEATHER ADVISORY',
        reportId: '261213-WX-01',
        updateNumber: 0,
      }),
      'watch.officer@cascadia-em.com',
      'PDF_PRINT'
    );

    expect(published.status).toBe('PUBLISHED');
    expect(published.publishedBy).toBe('watch.officer@cascadia-em.com');
    expect(published.outputFormat).toBe('PDF_PRINT');
    expect(loadPublishedReports(0)).toHaveLength(1);
    expect(loadPublishedReports(1)).toHaveLength(0);

    const updateDraft = createUpdateDraftFromPublished(published, '2026-12-13T23:55:00.000Z');
    expect(updateDraft.status).toBe('DRAFT');
    expect(updateDraft.parentPublishedId).toBe(published.snapshotId);
    expect(updateDraft.updateNumber).toBe(1);
    expect(updateDraft.reportId).toBe('261213-WX-02');
    expect(updateDraft.entries).toHaveLength(1);

    // Mutating the cloned update draft must never mutate the archived -01 record
    updateDraft.title = 'WINTER WEATHER WARNING';
    updateDraft.executiveSummary = 'Upgraded to Warning.';
    const archived = loadPublishedReports(0)[0];
    expect(archived.reportId).toBe('261213-WX-01');
    expect(archived.title).toBe('WINTER WEATHER ADVISORY');
    expect(archived.status).toBe('PUBLISHED');
  });
});
