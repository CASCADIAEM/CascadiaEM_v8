import { describe, expect, it, beforeEach } from 'vitest';
import {
  LIFELINE_COLORS,
  LIFELINE_ORDER,
  nextLifelineStatus,
} from '../modules/runCards/lifelineColors';
import { SCENARIO_RUN_CARDS, TIMELINE_MILESTONES } from '../modules/runCards/runCardsModel';
import { POSITION_GUIDES } from '../modules/runCards/positionGuidesModel';
import {
  clearRunCardsState,
  getCompletionStats,
  getRunCardsStorageKey,
  loadRunCardsState,
  saveRunCardsState,
  toggleRunCardAction,
} from '../modules/runCards/runCardsStore';
import { EOC_MODULE_REGISTRY } from '../registry/ModuleRegistry';
import { DEFAULT_ACTIVE_MODULE_IDS } from '../components/shell/sidebarTreeConfig';

describe('Run Cards & Position Guides Module', () => {
  beforeEach(() => {
    clearRunCardsState(false);
    clearRunCardsState(true);
  });

  it('provides official FEMA colors for all 8 Community Lifelines (incl. Water Systems) and cycles statuses', () => {
    expect(LIFELINE_ORDER).toHaveLength(8);
    expect(LIFELINE_ORDER).toContain('water');
    expect(LIFELINE_COLORS.RED.hex).toBe('#C52038');
    expect(LIFELINE_COLORS.GREEN.hex).toBe('#5E9C42');
    expect(LIFELINE_COLORS.ORANGE.hex).toBe('#F36C21');
    expect(LIFELINE_COLORS.BLUE.hex).toBe('#015287');
    expect(nextLifelineStatus('GREEN')).toBe('YELLOW');
    expect(nextLifelineStatus('YELLOW')).toBe('ORANGE');
    expect(nextLifelineStatus('ORANGE')).toBe('RED');
    expect(nextLifelineStatus('RED')).toBe('GREY');
    expect(nextLifelineStatus('GREY')).toBe('GREEN');
  });

  it('includes Cascadia EQ-12, Hurricane, Snohomish/Edmonds Snowstorm & Cyber scenarios with coaching', () => {
    expect(SCENARIO_RUN_CARDS.some((s) => s.code === 'RC-RX-EQ12')).toBe(true);
    expect(SCENARIO_RUN_CARDS.some((s) => s.code === 'RC-RIV-HM04')).toBe(true);
    const winter = SCENARIO_RUN_CARDS.find((s) => s.code === 'RC-EDM-WS01');
    const cyber = SCENARIO_RUN_CARDS.find((s) => s.code === 'RC-EDM-CY01');
    expect(winter).toBeDefined();
    expect(cyber).toBeDefined();
    expect(winter?.capabilities[0].cirs[0].coachingWhy).toBeTruthy();
    expect(winter?.capabilities[0].cirs[0].successLooksLike).toBeTruthy();
    expect(cyber?.capabilities[0].cirs[0].whenToAct).toBeTruthy();
    expect(POSITION_GUIDES.length).toBeGreaterThanOrEqual(9);
    expect(TIMELINE_MILESTONES.length).toBeGreaterThanOrEqual(6);
  });

  it('isolates Exercise Mode checklist progress from Live state', () => {
    expect(getRunCardsStorageKey(false)).not.toBe(getRunCardsStorageKey(true));

    const exState = toggleRunCardAction(loadRunCardsState(true), 'rstl-1');
    saveRunCardsState(true, exState);

    expect(loadRunCardsState(false).completedActionIds).toHaveLength(0);
    expect(loadRunCardsState(true).completedActionIds).toEqual(['rstl-1']);

    const stats = getCompletionStats(['rstl-1', 'rstl-2', 'rstl-3', 'rstl-4'], exState.completedActionIds);
    expect(stats).toEqual({ done: 1, total: 4, pct: 25 });
  });

  it('is registered as an independently toggleable module in registry and sidebar', () => {
    expect(EOC_MODULE_REGISTRY.some((m) => m.id === 'run-cards-guides')).toBe(true);
    expect(DEFAULT_ACTIVE_MODULE_IDS).toContain('run-cards-guides');
  });
});
