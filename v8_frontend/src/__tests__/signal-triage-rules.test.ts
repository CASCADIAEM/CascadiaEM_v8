import { describe, expect, it } from 'vitest';
import {
  classifySeismicRegion,
  dedupeSignals,
  DEFAULT_TRIAGE_SETTINGS,
  evaluateSignalTriage,
  mergeSignalsInPlace,
  selectPrioritizedNwsAlerts,
  selectPrioritizedUsgsQuakes,
  sortEvaluatedSignals,
} from '../modules/watchOfficer/signalTriageEngine';
import { evaluatePnwPriorityZoneCoords } from '../modules/watchOfficer/pnwGeoZone';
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

  it('groups US and Canadian earthquakes together and separates International earthquakes', () => {
    const base: Omit<HazardSignal, 'id' | 'title' | 'region' | 'lat' | 'lon'> = {
      source: 'USGS',
      severity: 'WARNING',
      summary: 'Seismic event',
      timestamp: '2026-12-10T18:00:00Z',
      magnitude: 4.5,
      depthKm: 15,
    };

    expect(
      classifySeismicRegion({
        ...base,
        id: 'us-ak',
        title: 'M4.9 Earthquake — 269 km ESE of Attu Station, Alaska',
        region: '269 km ESE of Attu Station, Alaska',
        lat: 52.1,
        lon: 176.8,
      })
    ).toBe('US_CANADA');

    expect(
      classifySeismicRegion({
        ...base,
        id: 'ca-bc',
        title: 'M4.6 Earthquake — 120 km W of Port Hardy, Canada',
        region: '120 km W of Port Hardy, Canada',
        lat: 50.7,
        lon: -129.1,
      })
    ).toBe('US_CANADA');

    expect(
      classifySeismicRegion({
        ...base,
        id: 'ca-vi',
        title: 'M3.9 Earthquake — Vancouver Island, BC',
        region: 'Vancouver Island, BC',
        lat: 49.4,
        lon: -126.2,
      })
    ).toBe('US_CANADA');

    expect(
      classifySeismicRegion({
        ...base,
        id: 'intl-ec',
        title: 'M4.9 Earthquake — 110 km E of Gualaquiza, Ecuador',
        region: '110 km E of Gualaquiza, Ecuador',
        lat: -3.4,
        lon: -77.6,
      })
    ).toBe('INTERNATIONAL');

    expect(
      classifySeismicRegion({
        ...base,
        id: 'intl-baja',
        title: 'M4.3 Earthquake — 40 km S of Ensenada, Baja California, Mexico',
        region: 'Baja California, Mexico',
        lat: 31.5,
        lon: -116.6,
      })
    ).toBe('INTERNATIONAL');

    expect(
      classifySeismicRegion({
        ...base,
        id: 'us-nm',
        title: 'M3.2 Earthquake — 15 km N of Carlsbad, New Mexico',
        region: 'Carlsbad, New Mexico',
        lat: 32.5,
        lon: -104.2,
      })
    ).toBe('US_CANADA');
  });

  it('flags any incident generating a tsunami message as URGENT with top priority', () => {
    const tsunamiQuake: HazardSignal = {
      id: 'eq-tsunami',
      source: 'USGS',
      severity: 'WARNING',
      title: 'M7.4 Earthquake — 110 km SE of Sand Point, Alaska',
      summary: 'USGS M7.4 near Sand Point, Alaska · Depth: 20.0 km · TSUNAMI MESSAGE ISSUED.',
      timestamp: '2026-12-10T20:00:00Z',
      region: 'Sand Point, Alaska',
      magnitude: 7.4,
      depthKm: 20,
      lat: 54.6,
      lon: -159.4,
      tsunamiFlag: true,
    };

    const evaluated = evaluateSignalTriage(tsunamiQuake, DEFAULT_TRIAGE_SETTINGS);
    expect(evaluated.hasTsunamiMessage).toBe(true);
    expect(evaluated.tier).toBe('RED');
    expect(evaluated.tierLabel).toContain('CRITICAL');
    expect(evaluated.tierLabel).toContain('TSUNAMI');
    expect(evaluated.isImmediateLifeSafety).toBe(true);
    expect(evaluated.flags[0].code).toBe('TSUNAMI_URGENT');
  });

  it('computes WA State + 75-mile OR/ID/BC border buffer from Washington boundary geometry', () => {
    // Inside Washington State (Seattle & Spokane)
    const seattle = evaluatePnwPriorityZoneCoords(47.6062, -122.3321);
    expect(seattle.inWashingtonState).toBe(true);
    expect(seattle.inPnwPriorityZone).toBe(true);
    expect(seattle.distanceToWaBorderMiles).toBe(0);

    const spokane = evaluatePnwPriorityZoneCoords(47.6588, -117.426);
    expect(spokane.inWashingtonState).toBe(true);
    expect(spokane.inPnwPriorityZone).toBe(true);

    // Within 75 miles of WA borders with OR, ID, and BC
    const portlandOr = evaluatePnwPriorityZoneCoords(45.5152, -122.6784);
    expect(portlandOr.inWashingtonState).toBe(false);
    expect(portlandOr.inPnwPriorityZone).toBe(true);

    const coeurDaleneId = evaluatePnwPriorityZoneCoords(47.6777, -116.7805);
    expect(coeurDaleneId.inWashingtonState).toBe(false);
    expect(coeurDaleneId.inPnwPriorityZone).toBe(true);

    const vancouverBc = evaluatePnwPriorityZoneCoords(49.2827, -123.1207);
    expect(vancouverBc.inWashingtonState).toBe(false);
    expect(vancouverBc.inPnwPriorityZone).toBe(true);

    const victoriaBc = evaluatePnwPriorityZoneCoords(48.4284, -123.3656);
    expect(victoriaBc.inWashingtonState).toBe(false);
    expect(victoriaBc.inPnwPriorityZone).toBe(true);

    // Outside 75-mile WA border buffer
    const eugeneOr = evaluatePnwPriorityZoneCoords(44.0521, -123.0868);
    expect(eugeneOr.inPnwPriorityZone).toBe(false);

    const boiseId = evaluatePnwPriorityZoneCoords(43.615, -116.2023);
    expect(boiseId.inPnwPriorityZone).toBe(false);
  });

  it('suppresses offshore/international <= M6.0 quakes unless Tsunami or PAGER Yellow/Orange/Red is issued', () => {
    const routineOffshore: HazardSignal = {
      id: 'usgs-fiji-58',
      source: 'USGS',
      severity: 'CRITICAL',
      title: 'M5.8 Earthquake — 289 km ESE of Levuka, Fiji',
      summary: 'USGS M5.8 offshore Fiji.',
      timestamp: '2026-12-10T18:00:00Z',
      region: '289 km ESE of Levuka, Fiji',
      magnitude: 5.8,
      depthKm: 540,
      lat: -18.5,
      lon: -178.1,
    };

    const suppressed = evaluateSignalTriage(routineOffshore, DEFAULT_TRIAGE_SETTINGS);
    expect(suppressed.isPnwPriorityZone).toBe(false);
    expect(suppressed.isOffshoreOrInternational).toBe(true);
    expect(suppressed.isFilteredLowPriority).toBe(true);
    expect(suppressed.tier).toBe('NEUTRAL');
    expect(suppressed.isImmediateLifeSafety).toBe(false);

    // PAGER Yellow overrides suppression -> ORANGE
    const withPagerYellow = evaluateSignalTriage(
      { ...routineOffshore, id: 'usgs-fiji-py', pagerAlert: 'yellow' },
      DEFAULT_TRIAGE_SETTINGS
    );
    expect(withPagerYellow.isFilteredLowPriority).toBe(false);
    expect(withPagerYellow.tier).toBe('ORANGE');
    expect(withPagerYellow.pagerTier).toBe('yellow');
    expect(withPagerYellow.flags.some((f) => f.code === 'PAGER_REPORT')).toBe(true);

    // PAGER Orange overrides suppression -> RED
    const withPagerOrange = evaluateSignalTriage(
      { ...routineOffshore, id: 'usgs-fiji-po', pagerAlert: 'orange' },
      DEFAULT_TRIAGE_SETTINGS
    );
    expect(withPagerOrange.isFilteredLowPriority).toBe(false);
    expect(withPagerOrange.tier).toBe('RED');
    expect(withPagerOrange.isImmediateLifeSafety).toBe(true);

    // Magnitude > 6.0 overrides suppression -> RED
    const majorOffshore = evaluateSignalTriage(
      { ...routineOffshore, id: 'usgs-fiji-64', magnitude: 6.4 },
      DEFAULT_TRIAGE_SETTINGS
    );
    expect(majorOffshore.isFilteredLowPriority).toBe(false);
    expect(majorOffshore.tier).toBe('RED');
  });

  it('updates existing events in place without duplicating alerts on feed refresh', () => {
    const initial: HazardSignal[] = [
      {
        id: 'usgs-us7000abcd',
        source: 'USGS',
        severity: 'WARNING',
        title: 'M3.8 Earthquake — 10 km W of Bellingham, WA',
        summary: 'Initial preliminary magnitude.',
        timestamp: '2026-12-10T18:00:00Z',
        region: '10 km W of Bellingham, WA',
        magnitude: 3.8,
        depthKm: 15,
        lat: 48.75,
        lon: -122.6,
      },
    ];
    const revised: HazardSignal[] = [
      {
        ...initial[0],
        severity: 'CRITICAL',
        title: 'M4.2 Earthquake — 10 km W of Bellingham, WA',
        summary: 'Reviewed magnitude M4.2 · PAGER: GREEN.',
        magnitude: 4.2,
        depthKm: 12.4,
        pagerAlert: 'green',
        pagerUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000abcd/pager',
      },
    ];

    const merged = mergeSignalsInPlace(initial, revised);
    expect(merged).toHaveLength(1);
    expect(merged[0].magnitude).toBe(4.2);
    expect(merged[0].depthKm).toBe(12.4);
    expect(merged[0].pagerAlert).toBe('green');
    expect(merged[0].pagerUrl).toContain('/pager');
    expect(merged[0].updatedAt).toBeTruthy();
  });
});
