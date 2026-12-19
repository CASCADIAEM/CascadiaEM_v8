import { describe, expect, it } from 'vitest';
import {
  COUNTY_CEMP_PROFILES,
  WA_EMD_LIBRARY_FOLDERS,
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

  it('marks both Skagit County OEM and Pierce County DEM (15/15 ESFs) as loaded', () => {
    const pierce = COUNTY_CEMP_PROFILES.find((c) => c.id === 'pierce');
    const skagit = COUNTY_CEMP_PROFILES.find((c) => c.id === 'skagit');
    expect(pierce?.loadStatus).toBe('LOADED');
    expect(pierce?.esfs.filter((e) => e.status === 'AVAILABLE')).toHaveLength(15);
    expect(pierce?.agencyLabel).toBe('Pierce County DEM');
    expect(skagit?.loadStatus).toBe('LOADED');
    expect(skagit?.agencyLabel).toBe('Skagit County OEM');
  });

  it('includes WA State EMD with all 12 Drive subfolders indexed', () => {
    const waEmd = COUNTY_CEMP_PROFILES.find((c) => c.id === 'wa-emd');
    expect(waEmd?.loadStatus).toBe('LOADED');
    expect(waEmd?.agencyLabel).toBe('WA State EMD');
    expect(WA_EMD_LIBRARY_FOLDERS).toHaveLength(12);
    expect(WA_EMD_LIBRARY_FOLDERS.filter((f) => f.status === 'READY')).toHaveLength(11);
    expect(WA_EMD_LIBRARY_FOLDERS.find((f) => f.folder === 'Coordination Plan')?.status).toBe('EMPTY');
  });

  it('filters ESFs by number, title, or scope keyword', () => {
    const sno = COUNTY_CEMP_PROFILES[0];
    expect(filterCountyEsfs(sno.esfs, 'ESF 8')).toHaveLength(1);
    expect(filterCountyEsfs(sno.esfs, 'shelter')).toHaveLength(1);
    expect(filterCountyEsfs(sno.esfs, '')).toHaveLength(15);
  });
});
