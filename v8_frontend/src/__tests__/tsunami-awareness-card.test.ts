import { describe, expect, it } from 'vitest';
import {
  CASCADIA_TSUNAMI_ZONES,
  TSUNAMI_ALERT_GUIDANCE,
  formatArrivalWindow,
  getTsunamiZoneById,
} from '../modules/weather/tsunamiAwarenessModel';

describe('Tsunami Situational Awareness Model', () => {
  it('provides Cascadia outer coast, Strait, and Puget Sound reference zones', () => {
    expect(CASCADIA_TSUNAMI_ZONES.length).toBeGreaterThanOrEqual(6);
    const regions = new Set(CASCADIA_TSUNAMI_ZONES.map((z) => z.region));
    expect(regions.has('Outer Coast')).toBe(true);
    expect(regions.has('Strait of Juan de Fuca')).toBe(true);
    expect(regions.has('Puget Sound')).toBe(true);
  });

  it('resolves zones by id and formats CSZ arrival windows', () => {
    const edmonds = getTsunamiZoneById('edmonds');
    expect(edmonds.name).toContain('Edmonds');
    expect(formatArrivalWindow(edmonds)).toBe('120–140 min post-CSZ M9.0');

    const fallback = getTsunamiZoneById('unknown-zone');
    expect(fallback.id).toBe('edmonds');
  });

  it('defines plain NIMS protective action guidance for all 4 NTWC alert tiers', () => {
    expect(TSUNAMI_ALERT_GUIDANCE.INFORMATION.label).toBe('INFORMATION STATEMENT');
    expect(TSUNAMI_ALERT_GUIDANCE.WATCH.label).toBe('TSUNAMI WATCH');
    expect(TSUNAMI_ALERT_GUIDANCE.ADVISORY.label).toBe('TSUNAMI ADVISORY');
    expect(TSUNAMI_ALERT_GUIDANCE.WARNING.label).toBe('TSUNAMI WARNING');
    expect(TSUNAMI_ALERT_GUIDANCE.WARNING.action).toContain('evacuation');
  });
});
