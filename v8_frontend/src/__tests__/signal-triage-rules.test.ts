import { describe, expect, it } from 'vitest';
import {
  dedupeSignals,
  DEFAULT_TRIAGE_SETTINGS,
  evaluateSignalTriage,
  selectPrioritizedNwsAlerts,
  selectPrioritizedUsgsQuakes,
  sortEvaluatedSignals,
} from '../modules/watchOfficer/signalTriageEngine';
import type { HazardSignal } from '../modules/watchOfficer/types';

describe('Hazard Signal Sorting, Full-Card Severity & Puget Sound / Client Triage Rules', () => {
  it('assigns exact earthquake magnitude brackets: 2.0–3.5 Yellow, 3.6–4.0 Orange, >4.0 Red', () => {
    const qYellow: HazardSignal = {
      id: 'eq-y',
      source: 'USGS',
      severity: 'ADVISORY',
      title: 'M2.8 Earthquake — 10 km W of Bellingham, WA',
      summary: 'M2.8',
      timestamp: '2026-12-10T18:00:00Z',
      region: 'Bellingham, WA',
      magnitude: 2.8,
      depthKm: 18,
      lat: 48.75,
      lon: -122.48,
    };
    const qOrange: HazardSignal = {
      ...qYellow,
      id: 'eq-o',
      title: 'M3.8 Earthquake — 12 km E of Olympia, WA',
      magnitude: 3.8,
      depthKm: 22,
      lat: 47.04,
      lon: -122.75,
    };
    const qRed: HazardSignal = {
      ...qYellow,
      id: 'eq-r',
      title: 'M4.4 Earthquake — 8 km NW of Seattle, WA',
      magnitude: 4.4,
      depthKm: 14,
      lat: 47.65,
      lon: -122.4,
    };

    expect(evaluateSignalTriage(qYellow, DEFAULT_TRIAGE_SETTINGS).tier).toBe('YELLOW');
    expect(evaluateSignalTriage(qOrange, DEFAULT_TRIAGE_SETTINGS).tier).toBe('ORANGE');
    expect(evaluateSignalTriage(qRed, DEFAULT_TRIAGE_SETTINGS).tier).toBe('RED');
  });

  it('auto-flags shallow (<10 km) earthquakes near major Puget Sound metros for Watch Officer / media inquiry review', () => {
    const shallowSeattle: HazardSignal = {
      id: 'eq-seattle-shallow',
      source: 'USGS',
      severity: 'ADVISORY',
      title: 'M3.1 Earthquake — 4 km S of Seattle, WA',
      summary: 'Depth 6.2 km; no damage reported.',
      timestamp: '2026-12-10T19:00:00Z',
      region: 'Seattle, WA',
      magnitude: 3.1,
      depthKm: 6.2,
      lat: 47.57,
      lon: -122.33,
    };

    const evaluated = evaluateSignalTriage(shallowSeattle, DEFAULT_TRIAGE_SETTINGS);
    expect(evaluated.isLocalPugetSound).toBe(true);
    expect(evaluated.tier).toBe('YELLOW');
    expect(evaluated.flags.some((f) => f.code === 'SHALLOW_METRO_INQUIRY')).toBe(true);
    expect(evaluated.isImmediateLifeSafety).toBe(false);
  });

  it('does NOT over-elevate non-volcanic Mount Rainier summit events for Puget Sound urban centers', () => {
    const rainierGlacial: HazardSignal = {
      id: 'eq-rainier-summit',
      source: 'USGS',
      severity: 'WARNING',
      title: 'M3.6 Earthquake — 3 km N of Mount Rainier, WA',
      summary: 'Shallow ice/rock event near summit.',
      timestamp: '2026-12-10T19:10:00Z',
      region: 'Mount Rainier, WA',
      magnitude: 3.6,
      depthKm: 1.5,
      lat: 46.86,
      lon: -121.75,
    };

    const evalNormal = evaluateSignalTriage(rainierGlacial, DEFAULT_TRIAGE_SETTINGS);
    expect(evalNormal.isRainierNonVolcanic).toBe(true);
    expect(evalNormal.tier).toBe('YELLOW');
    expect(evalNormal.flags.some((f) => f.code === 'RAINIER_NON_VOLCANIC')).toBe(true);
    expect(evalNormal.flags.some((f) => f.code === 'SHALLOW_METRO_INQUIRY')).toBe(false);
    expect(evalNormal.flags.some((f) => f.code === 'URM_STRUCTURAL_REVIEW')).toBe(false);

    // If volcanic/lahar indicators DO apply, do not suppress elevation
    const rainierLahar: HazardSignal = {
      ...rainierGlacial,
      id: 'eq-rainier-lahar',
      title: 'Mount Rainier Lahar Warning — Puyallup River Basin',
      summary: 'Volcanic debris flow / lahar sensors triggered.',
    };
    const evalLahar = evaluateSignalTriage(rainierLahar, DEFAULT_TRIAGE_SETTINGS);
    expect(evalLahar.isRainierNonVolcanic).toBe(false);
    expect(evalLahar.isImmediateLifeSafety).toBe(true);
  });

  it('supports toggleable Tribal client older-dwelling and URM older-urban structural review flags', () => {
    const tacomaQuake: HazardSignal = {
      id: 'eq-tacoma-32',
      source: 'USGS',
      severity: 'ADVISORY',
      title: 'M3.2 Earthquake — Tacoma / Pioneer Square corridor',
      summary: 'Moderate shaking reported near older urban district.',
      timestamp: '2026-12-10T19:20:00Z',
      region: 'Tacoma, WA',
      magnitude: 3.2,
      depthKm: 8.5,
      lat: 47.26,
      lon: -122.44,
    };

    const enabled = evaluateSignalTriage(tacomaQuake, {
      tribalClientReview: true,
      urmDistrictReview: true,
      lifeSafetyPulseEnabled: true,
    });
    expect(enabled.flags.some((f) => f.code === 'TRIBAL_DWELLING_CHECK')).toBe(true);
    expect(enabled.flags.some((f) => f.code === 'URM_STRUCTURAL_REVIEW')).toBe(true);

    const disabled = evaluateSignalTriage(tacomaQuake, {
      tribalClientReview: false,
      urmDistrictReview: false,
      lifeSafetyPulseEnabled: false,
    });
    expect(disabled.flags.some((f) => f.code === 'TRIBAL_DWELLING_CHECK')).toBe(false);
    expect(disabled.flags.some((f) => f.code === 'URM_STRUCTURAL_REVIEW')).toBe(false);
  });

  it('deduplicates stacked signals and ranks local/higher-priority events first by default', () => {
    const distant: HazardSignal = {
      id: 'eq-distant',
      source: 'USGS',
      severity: 'ADVISORY',
      title: 'M3.1 Earthquake — 40 km S of Kodiak, AK',
      summary: 'Distant minor quake.',
      timestamp: '2026-12-10T19:30:00Z',
      region: 'Kodiak, AK',
      magnitude: 3.1,
      depthKm: 30,
      lat: 57.4,
      lon: -152.4,
    };
    const localShallow: HazardSignal = {
      id: 'eq-local',
      source: 'USGS',
      severity: 'ADVISORY',
      title: 'M3.1 Earthquake — 5 km N of Everett, WA',
      summary: 'Shallow metro quake.',
      timestamp: '2026-12-10T19:25:00Z',
      region: 'Everett, WA',
      magnitude: 3.1,
      depthKm: 5.0,
      lat: 48.01,
      lon: -122.2,
    };
    const duplicateLocal: HazardSignal = { ...localShallow, id: 'eq-local-dup' };

    const deduped = dedupeSignals([distant, localShallow, duplicateLocal]);
    expect(deduped).toHaveLength(2);

    const ranked = sortEvaluatedSignals(
      deduped.map((s) => evaluateSignalTriage(s, DEFAULT_TRIAGE_SETTINGS)),
      'PRIORITY'
    );
    expect(ranked[0].signal.id).toBe('eq-local');
    expect(ranked[1].signal.id).toBe('eq-distant');
  });

  it('retains Pacific Northwest and shallow Puget Sound M>=2.0 quakes before applying the USGS display cap', () => {
    const busyGlobalSwarm = Array.from({ length: 25 }, (_, i) => ({
      id: `global-${i}`,
      geometry: { coordinates: [-155.2, 19.4, 25] as [number, number, number] },
      properties: {
        mag: 2.9,
        place: `15 km S of Pahala, Hawaii (#${i})`,
        time: 1_765_400_000_000 + i * 1000,
      },
    }));
    const microBelowThreshold = {
      id: 'pnw-micro',
      geometry: { coordinates: [-122.33, 47.61, 4.0] as [number, number, number] },
      properties: { mag: 1.8, place: '2 km E of Seattle, WA', time: 1_765_400_999_000 },
    };
    const shallowSeattle = {
      id: 'pnw-seattle-shallow',
      geometry: { coordinates: [-122.34, 47.62, 5.2] as [number, number, number] },
      properties: { mag: 2.3, place: '3 km NW of Seattle, WA', time: 1_765_390_000_000 },
    };
    const pnwOregon = {
      id: 'pnw-oregon',
      geometry: { coordinates: [-123.1, 44.1, 16.0] as [number, number, number] },
      properties: { mag: 2.6, place: '12 km W of Eugene, OR', time: 1_765_380_000_000 },
    };
    const globalMajor = {
      id: 'global-major',
      geometry: { coordinates: [142.5, 38.2, 35.0] as [number, number, number] },
      properties: { mag: 5.4, place: 'Off the east coast of Honshu, Japan', time: 1_765_370_000_000 },
    };

    const selected = selectPrioritizedUsgsQuakes(
      [...busyGlobalSwarm, microBelowThreshold, shallowSeattle, pnwOregon, globalMajor],
      18
    );

    expect(selected).toHaveLength(18);
    const ids = selected.map((f) => f.id);
    expect(ids).toContain('pnw-seattle-shallow');
    expect(ids).toContain('pnw-oregon');
    expect(ids).toContain('global-major');
    expect(ids).not.toContain('pnw-micro');
    // Shallow Puget Sound metro quake must be ranked ahead of the newest Hawaii swarm quake
    expect(ids.indexOf('pnw-seattle-shallow')).toBeLessThan(ids.indexOf('global-24'));
  });

  it('prioritizes Extreme/Severe and Puget Sound NWS alerts before applying the display cap', () => {
    const distantMinorAlerts = Array.from({ length: 15 }, (_, i) => ({
      id: `minor-${i}`,
      properties: {
        severity: 'Minor',
        urgency: 'Future',
        event: 'Special Weather Statement',
        headline: `Minor advisory #${i}`,
        areaDesc: 'Malheur County, OR',
        sent: `2026-12-10T20:${String(i).padStart(2, '0')}:00Z`,
      },
    }));
    const pugetSevere = {
      id: 'puget-severe',
      properties: {
        severity: 'Severe',
        urgency: 'Expected',
        event: 'High Wind Warning',
        headline: 'High Wind Warning for Seattle and Edmonds',
        areaDesc: 'Seattle and Vicinity; Shoreline / Edmonds',
        sent: '2026-12-10T18:00:00Z',
      },
    };
    const coastalExtreme = {
      id: 'coastal-extreme',
      properties: {
        severity: 'Extreme',
        urgency: 'Immediate',
        event: 'Tsunami Warning',
        headline: 'Tsunami Warning for Washington Coast',
        areaDesc: 'North Coast WA',
        sent: '2026-12-10T17:30:00Z',
      },
    };

    const selected = selectPrioritizedNwsAlerts(
      [...distantMinorAlerts, pugetSevere, coastalExtreme],
      12
    );
    expect(selected).toHaveLength(12);
    expect(selected[0].id).toBe('coastal-extreme');
    expect(selected[1].id).toBe('puget-severe');
  });
});
