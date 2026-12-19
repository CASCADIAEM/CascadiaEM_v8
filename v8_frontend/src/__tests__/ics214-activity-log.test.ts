import { describe, expect, it, beforeEach } from 'vitest';
import {
  appendIcs214Entry,
  clearIcs214Entries,
  createIcs214Entry,
  filterIcs214Entries,
  formatIcs214ExportText,
  getIcs214StorageKey,
  loadIcs214Entries,
} from '../modules/activityLog/ics214Store';
import { EOC_MODULE_REGISTRY } from '../registry/ModuleRegistry';
import { DEFAULT_ACTIVE_MODULE_IDS } from '../components/shell/sidebarTreeConfig';

describe('ICS-214 Chronological Activity Log', () => {
  beforeEach(() => {
    clearIcs214Entries(false);
    clearIcs214Entries(true);
  });

  it('creates append-only entries with normalized position and provenance', () => {
    const entry = createIcs214Entry({
      time24h: '19:45',
      narrative: 'Watch Desk verified NWS Wind Advisory for Puget Sound.',
      sourcePosition: 'watch-desk',
      aarFlag: true,
      isExercise: false,
    });

    expect(entry.time24h).toBe('19:45');
    expect(entry.sourcePosition).toBe('WATCH-DESK');
    expect(entry.sourceType).toBe('Human-Verified');
    expect(entry.aarFlag).toBe(true);
    expect(entry.isExercise).toBe(false);
  });

  it('isolates Exercise Mode storage keys from Live storage keys', () => {
    expect(getIcs214StorageKey(false)).not.toBe(getIcs214StorageKey(true));

    const liveEntry = createIcs214Entry({
      time24h: '08:00',
      narrative: 'Live operational check-in completed.',
      sourcePosition: 'EOC-MANAGER',
      isExercise: false,
    });
    const exerciseEntry = createIcs214Entry({
      time24h: '08:05',
      narrative: '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL entry.',
      sourcePosition: 'PLANNING',
      isExercise: true,
    });

    appendIcs214Entry(false, liveEntry);
    appendIcs214Entry(true, exerciseEntry);

    expect(loadIcs214Entries(false)).toHaveLength(1);
    expect(loadIcs214Entries(true)).toHaveLength(1);
    expect(loadIcs214Entries(false)[0].narrative).toContain('Live operational');
    expect(loadIcs214Entries(true)[0].narrative).toContain('DIAGNOSTIC DRILL');
  });

  it('filters entries by keyword and AAR-only flag', () => {
    const entries = [
      createIcs214Entry({
        time24h: '09:00',
        narrative: 'Opened regional watch log.',
        sourcePosition: 'WATCH-DESK',
        aarFlag: false,
        isExercise: false,
      }),
      createIcs214Entry({
        time24h: '09:15',
        narrative: 'Radio check delayed due to repeater switch.',
        sourcePosition: 'OPERATIONS',
        aarFlag: true,
        isExercise: false,
      }),
    ];

    expect(filterIcs214Entries(entries, 'radio', false)).toHaveLength(1);
    expect(filterIcs214Entries(entries, '', true)).toHaveLength(1);
    expect(filterIcs214Entries(entries, 'watch', true)).toHaveLength(0);
  });

  it('formats ICS-214 export text with Exercise prefix and AAR tag', () => {
    const entries = [
      createIcs214Entry({
        time24h: '10:30',
        narrative: 'Confirmed shelter readiness with county liaison.',
        sourcePosition: 'LIAISON',
        aarFlag: true,
        isExercise: true,
      }),
    ];

    const output = formatIcs214ExportText(
      {
        incidentName: 'Cascadia Readiness Drill',
        operationalPeriod: 'OP 01 (PST)',
        unitName: 'LIAISON',
        preparedBy: 'Duty Officer',
      },
      entries,
      true,
    );

    expect(output).toContain('[EXERCISE] ICS FORM 214 — ACTIVITY LOG');
    expect(output).toContain('[AAR-OBSERVATION]');
    expect(output).toContain('Cascadia Emergency Management, LLC');
  });

  it('is registered in EOC_MODULE_REGISTRY and DEFAULT_ACTIVE_MODULE_IDS', () => {
    expect(EOC_MODULE_REGISTRY.some((m) => m.id === 'ics-214-activity-log')).toBe(true);
    expect(DEFAULT_ACTIVE_MODULE_IDS).toContain('ics-214-activity-log');
  });
});
