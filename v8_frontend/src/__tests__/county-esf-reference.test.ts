import { describe, expect, it } from 'vitest';
import {
  COUNTY_CEMP_PROFILES,
  filterCountyEsfs,
} from '../modules/runCards/countyEsfModel';

describe('Regional County ESF Reference', () => {
  it('loads Snohomish County DEM (ESF 1–13 & 15, noting ESF 14 absent) and King County OEM', () => {
    const sno = COUNTY_CEMP_PROFILES.find((c) => c.id === 'snohomish');
    const king = COUNTY_CEMP_PROFILES.find((c) => c.id === 'king');
    expect(sno?.loadStatus).toBe('LOADED');
    expect(sno?.esfs.filter((e) => e.status === 'AVAILABLE')).toHaveLength(14);
    expect(sno?.esfs.find((e) => e.number === 'ESF 14')?.status).toBe('NOT_INCLUDED');

    expect(king?.loadStatus).toBe('LOADED');
    expect(king?.esfs.filter((e) => e.status === 'AVAILABLE')).toHaveLength(15);
  });

  it('marks Skagit County OEM as loaded and Pierce County DEM pending upload', () => {
    const pierce = COUNTY_CEMP_PROFILES.find((c) => c.id === 'pierce');
    const skagit = COUNTY_CEMP_PROFILES.find((c) => c.id === 'skagit');
    expect(pierce?.loadStatus).toBe('PENDING_UPLOAD');
    expect(skagit?.loadStatus).toBe('LOADED');
    expect(skagit?.agencyLabel).toBe('Skagit County OEM');
  });

  it('filters ESFs by number, title, or scope keyword', () => {
    const sno = COUNTY_CEMP_PROFILES[0];
    expect(filterCountyEsfs(sno.esfs, 'ESF 8')).toHaveLength(1);
    expect(filterCountyEsfs(sno.esfs, 'shelter')).toHaveLength(1);
    expect(filterCountyEsfs(sno.esfs, '')).toHaveLength(15);
  });
});
