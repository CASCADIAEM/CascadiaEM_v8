import { describe, expect, it, beforeEach } from 'vitest';
import {
  EDMONDS_DAILY_INDICATORS,
  EDMONDS_PHASED_STEPS,
  EDMONDS_SPOT_TRIGGERS,
  clearEdmondsState,
  formatMeshCoreSpotRep,
  getEdmondsStorageKey,
  loadEdmondsState,
  nextEdmondsStatus,
  saveEdmondsState,
} from '../modules/runCards/edmondsReadinessModel';

describe('City of Edmonds Readiness Baseline', () => {
  beforeEach(() => {
    clearEdmondsState(false);
    clearEdmondsState(true);
  });

  it('includes 5 daily 8:30 AM indicators, Spot Report triggers, and 30-day launch steps', () => {
    expect(EDMONDS_DAILY_INDICATORS).toHaveLength(5);
    expect(EDMONDS_SPOT_TRIGGERS.length).toBeGreaterThanOrEqual(5);
    expect(EDMONDS_PHASED_STEPS.length).toBeGreaterThanOrEqual(7);
  });

  it('cycles status cleanly GREEN -> AMBER -> RED -> GREEN', () => {
    expect(nextEdmondsStatus('GREEN')).toBe('AMBER');
    expect(nextEdmondsStatus('AMBER')).toBe('RED');
    expect(nextEdmondsStatus('RED')).toBe('GREEN');
  });

  it('isolates Exercise Mode state from Live state', () => {
    expect(getEdmondsStorageKey(false)).not.toBe(getEdmondsStorageKey(true));

    const exState = {
      ...loadEdmondsState(true),
      completedStepIds: ['phase-w1-roster'],
    };
    saveEdmondsState(true, exState);

    expect(loadEdmondsState(false).completedStepIds).toHaveLength(0);
    expect(loadEdmondsState(true).completedStepIds).toEqual(['phase-w1-roster']);
  });

  it('formats compact MeshCore SPOTREP messages within the 140-character limit', () => {
    const result = formatMeshCoreSpotRep({
      unit: 'PW-WATCH',
      location: '7110-210TH-SW',
      status: 'AMBER',
      summary: 'PW GENERATOR ONLINE, SR-104 BLOCKED AT 5TH, NEED TREE CREW',
      isExercise: false,
    });

    expect(result.message).toBe(
      'SPOTREP | PW-WATCH | 7110-210TH-SW | A | PW GENERATOR ONLINE, SR-104 BLOCKED AT 5TH, NEED TREE CREW',
    );
    expect(result.withinLimit).toBe(true);

    const exResult = formatMeshCoreSpotRep({
      unit: 'PW-WATCH',
      location: '7110-210TH-SW',
      status: 'RED',
      summary: 'DRILL TEST',
      isExercise: true,
    });
    expect(exResult.message.startsWith('EX-SPOTREP |')).toBe(true);
  });
});
