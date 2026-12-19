import { describe, expect, it } from 'vitest';
import {
  WA_FIRE_WEATHER_ZONES,
  WILDLAND_DANGER_SPECS,
  getWildlandDangerSpec,
} from '../modules/weather/wildlandFireDangerModel';

describe('Wildland Fire Danger Level Model', () => {
  it('defines all 5 NWCG / NFDRS danger tiers with non-color codes', () => {
    expect(Object.keys(WILDLAND_DANGER_SPECS)).toEqual([
      'LOW',
      'MODERATE',
      'HIGH',
      'VERY_HIGH',
      'EXTREME',
    ]);
    expect(getWildlandDangerSpec('LOW').nfdrsCode).toBe('NFDRS-1');
    expect(getWildlandDangerSpec('EXTREME').nfdrsCode).toBe('NFDRS-5');
    expect(getWildlandDangerSpec('EXTREME').burnGuidance).toContain('Total burn ban');
  });

  it('includes Washington fire weather zones for Cascadia / Puget Sound', () => {
    expect(WA_FIRE_WEATHER_ZONES.length).toBeGreaterThanOrEqual(5);
    expect(WA_FIRE_WEATHER_ZONES.some((z) => z.includes('Puget Sound'))).toBe(true);
  });
});
