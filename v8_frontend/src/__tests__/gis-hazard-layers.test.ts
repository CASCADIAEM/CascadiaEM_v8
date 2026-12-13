import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  buildNifcWildfireQueryUrl,
  buildNwsWebAlertUrl,
  DEFAULT_HAZARD_LAYERS,
  DHS_HIFLD_HOSPITALS_URL,
  filterQuakesByMinMagnitude,
  getWeatherAlertStyle,
  NIFC_WILDFIRE_LOOKBACK_DAYS,
  type HazardLayerToggles,
} from '../modules/GisModule/utils/hazardLayers';
import {
  convertCenterForCoordinateMode,
  projectGeoJsonCoords,
  projectLonForMode,
  toStandardLon,
} from '../modules/GisModule/utils/gisGeoUtils';
import {
  EOC_BROADCAST_CHANNEL_NAME,
  getActiveEocBroadcastSubscriberCount,
  subscribeEocBroadcast,
} from '../modules/GisModule/utils/eocBroadcastChannel';
import { GisMapLegendAndFilters } from '../modules/GisModule/components/GisMapLegendAndFilters';
import {
  extractCoordinatesFromText,
  getTargetLonForMode,
  resolveSignalMapTarget,
} from '../modules/watchOfficer/signalMapTarget';
import { addHazardToWatchCenterReport } from '../modules/watchOfficer/watchReportDraftStore';
import { localLedger } from '../db/localLedger';

describe('All-Hazards Map Layer Configuration & NWS Weather Alert Styling', () => {
  it('exposes all 11 selectable real-time hazard and boundary layers with weather alerts and boundaries enabled by default', () => {
    const keys: Array<keyof HazardLayerToggles> = [
      'weatherAlerts',
      'boundaries',
      'usgs',
      'tsunami',
      'volcanoes',
      'floodGauges',
      'wildfire',
      'radar',
      'aqi',
      'smoke',
      'infra',
    ];

    expect(Object.keys(DEFAULT_HAZARD_LAYERS).sort()).toEqual([...keys].sort());
    expect(DEFAULT_HAZARD_LAYERS.weatherAlerts).toBe(true);
    expect(DEFAULT_HAZARD_LAYERS.boundaries).toBe(true);
    expect(DEFAULT_HAZARD_LAYERS.usgs).toBe(true);
    expect(DEFAULT_HAZARD_LAYERS.tsunami).toBe(true);
    expect(DEFAULT_HAZARD_LAYERS.wildfire).toBe(true);
    expect(DEFAULT_HAZARD_LAYERS.radar).toBe(true);
  });

  it('maps NWS alert severities and event types to distinct polygon styles', () => {
    const extreme = getWeatherAlertStyle('Extreme', 'Tornado Warning');
    const severe = getWeatherAlertStyle('Severe', 'High Wind Warning');
    const moderate = getWeatherAlertStyle('Moderate', 'Wind Advisory');
    const minor = getWeatherAlertStyle('Minor', 'Special Weather Statement');

    expect(extreme.color).toBe('#ef4444');
    expect(severe.color).toBe('#f97316');
    expect(moderate.color).toBe('#FBBF24');
    expect(minor.color).toBe('#38bdf8');
    expect(extreme.fillOpacity).toBeGreaterThan(minor.fillOpacity);
  });

  it('builds human-readable NWS web page URLs instead of raw api.weather.gov CAP/JSON links', () => {
    const windAdvisoryUrl = buildNwsWebAlertUrl({
      event: 'Wind Advisory',
      geocode: { UGC: ['WAZ313'], SAME: ['053061', '053033'] },
      affectedZones: ['https://api.weather.gov/zones/forecast/WAZ313'],
      parameters: { AWIPSidentifier: ['NPWSEW'] },
    });

    expect(windAdvisoryUrl).toBe(
      'https://forecast.weather.gov/showsigwx.php?warnzone=WAZ313&warncounty=WAC061&product1=Wind+Advisory'
    );
    expect(windAdvisoryUrl).not.toContain('api.weather.gov');

    const wfoFallbackUrl = buildNwsWebAlertUrl({
      parameters: { AWIPSidentifier: ['NPWSEW'] },
    });
    expect(wfoFallbackUrl).toBe('https://www.weather.gov/sew/');
  });

  it('adds a map hazard directly to the Watch Center Log with Exercise Mode isolation', () => {
    const beforeCount = localLedger.getSnapshot().incident_logs.filter((l) => l.is_exercise === 1).length;
    const { logId } = addHazardToWatchCenterReport({
      hazard: {
        id: 'nws-test-waz313',
        source: 'NWS Seattle WA',
        title: 'Wind Advisory (Moderate) — Shoreline / Lynnwood / South Everett Area',
        summary: 'South winds 20 to 30 mph with gusts up to 50 mph expected.',
        url: 'https://forecast.weather.gov/showsigwx.php?warnzone=WAZ313&warncounty=WAC061&product1=Wind+Advisory',
      },
      exerciseFlag: 1,
      actorId: 'watch@cascadia-em.local',
    });

    const afterExerciseLogs = localLedger.getSnapshot().incident_logs.filter((l) => l.is_exercise === 1);
    expect(afterExerciseLogs.length).toBe(beforeCount + 1);
    const created = afterExerciseLogs.find((l) => l.id === logId);
    expect(created?.summary).toContain('Wind Advisory');
    expect(created?.verification_status).toBe('VERIFIED');
  });

  it('isolates Pacific 180° longitude normalization cleanly from Local Web Mercator (-180..180) mode', () => {
    expect(toStandardLon(237.59)).toBeCloseTo(-122.41, 4);
    expect(projectLonForMode(-122.41, 'PACIFIC_180')).toBeCloseTo(237.59, 4);
    expect(projectLonForMode(-122.41, 'LOCAL_WEB_MERCATOR')).toBeCloseTo(-122.41, 4);
    expect(projectLonForMode(237.59, 'LOCAL_WEB_MERCATOR')).toBeCloseTo(-122.41, 4);

    // GeoJSON [lon, lat] -> Leaflet [lat, projectedLon]
    const pacPt = projectGeoJsonCoords([-122.33, 47.61], 'PACIFIC_180');
    const localPt = projectGeoJsonCoords([-122.33, 47.61], 'LOCAL_WEB_MERCATOR');
    expect(pacPt[0]).toBe(47.61);
    expect(pacPt[1]).toBeCloseTo(237.67, 4);
    expect(localPt[0]).toBe(47.61);
    expect(localPt[1]).toBeCloseTo(-122.33, 4);

    // Viewport center conversion stays locked on the same geographic spot across mode toggles
    const switchedToLocal = convertCenterForCoordinateMode(47.61, 237.67, 'LOCAL_WEB_MERCATOR');
    const switchedToPacific = convertCenterForCoordinateMode(47.61, -122.33, 'PACIFIC_180');
    expect(switchedToLocal[1]).toBeCloseTo(-122.33, 4);
    expect(switchedToPacific[1]).toBeCloseTo(237.67, 4);
  });

  it('enforces NIFC 90-day rolling time bounds and active services1.arcgis.com DHS HIFLD endpoints', () => {
    const fixedNow = Date.parse('2026-12-12T18:00:00Z');
    const expectedEpoch = fixedNow - NIFC_WILDFIRE_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
    const nifcUrl = buildNifcWildfireQueryUrl(fixedNow);
    expect(decodeURIComponent(nifcUrl)).toContain(`FireDiscoveryDateTime >= ${expectedEpoch}`);
    expect(nifcUrl).toContain('WFIGS_Interagency_Perimeters_Current');

    expect(DHS_HIFLD_HOSPITALS_URL).toContain('services1.arcgis.com');
    expect(DHS_HIFLD_HOSPITALS_URL).not.toContain('hifld-geoplatform.opendata.arcgis.com');
  });

  it('extracts embedded coordinates from signal text and filters earthquakes by minimum magnitude', () => {
    const hemi = extractCoordinatesFromText('Depth: 7.2 km at 47.810°N, 122.410°W. PAGER: GREEN.');
    expect(hemi).toEqual({ lat: 47.81, lon: -122.41 });

    const target = resolveSignalMapTarget({
      id: 'gmail-ens-coords',
      source: 'GMAIL_INTAKE',
      severity: 'WARNING',
      title: 'USGS ENS: M3.9 Earthquake near Edmonds, WA',
      summary: 'Depth: 7.2 km at 47.810°N, 122.410°W. PAGER: GREEN.',
      timestamp: '2026-12-12T18:00:00Z',
      region: 'Edmonds, WA',
    });
    expect(target.hasExactCoordinates).toBe(true);
    expect(getTargetLonForMode(target, 'PACIFIC_180')).toBeCloseTo(237.59, 4);
    expect(getTargetLonForMode(target, 'LOCAL_WEB_MERCATOR')).toBeCloseTo(-122.41, 4);

    const sampleQuakes = [
      { id: 'q1', properties: { mag: 1.8 } },
      { id: 'q2', properties: { mag: 3.2 } },
      { id: 'q3', properties: { mag: 5.7 } },
    ];
    expect(filterQuakesByMinMagnitude(sampleQuakes, 0)).toHaveLength(3);
    expect(filterQuakesByMinMagnitude(sampleQuakes, 2.5)).toHaveLength(2);
    expect(filterQuakesByMinMagnitude(sampleQuakes, 5.5)).toHaveLength(1);
  });

  it('registers and tears down BroadcastChannel("cascadia_eoc") listeners cleanly outside render cycles', () => {
    expect(EOC_BROADCAST_CHANNEL_NAME).toBe('cascadia_eoc');
    const before = getActiveEocBroadcastSubscriberCount();
    const unsub1 = subscribeEocBroadcast(() => {});
    const unsub2 = subscribeEocBroadcast(() => {});
    expect(getActiveEocBroadcastSubscriberCount()).toBe(before + 2);
    unsub1();
    expect(getActiveEocBroadcastSubscriberCount()).toBe(before + 1);
    unsub2();
    expect(getActiveEocBroadcastSubscriberCount()).toBe(before);
  });

  it('renders collapsible WCAG 2.1 AA map legend and magnitude/layer/coordinate filter controls', () => {
    const collapsedHtml = renderToStaticMarkup(
      React.createElement(GisMapLegendAndFilters, {
        minMagnitude: 4.0,
        onChangeMinMagnitude: () => {},
        totalQuakeCount: 18,
        visibleQuakeCount: 4,
        layers: DEFAULT_HAZARD_LAYERS,
        activePreset: 'ALL_ACTIVE',
        onApplyPreset: () => {},
        coordinateMode: 'PACIFIC_180',
        onChangeCoordinateMode: () => {},
        onResetFilters: () => {},
        defaultOpen: false,
      })
    );
    expect(collapsedHtml).toContain('aria-expanded="false"');
    expect(collapsedHtml).toContain('Legend &amp; Filters');
    expect(collapsedHtml).toContain('M4.0+');

    const expandedHtml = renderToStaticMarkup(
      React.createElement(GisMapLegendAndFilters, {
        minMagnitude: 2.5,
        onChangeMinMagnitude: () => {},
        totalQuakeCount: 18,
        visibleQuakeCount: 9,
        layers: DEFAULT_HAZARD_LAYERS,
        activePreset: 'SEISMIC_TSUNAMI',
        onApplyPreset: () => {},
        coordinateMode: 'LOCAL_WEB_MERCATOR',
        onChangeCoordinateMode: () => {},
        onResetFilters: () => {},
        defaultOpen: true,
      })
    );
    expect(expandedHtml).toContain('aria-expanded="true"');
    expect(expandedHtml).toContain('Earthquake Magnitude Filter');
    expect(expandedHtml).toContain('9 / 18 shown');
    expect(expandedHtml).toContain('Coordinate Projection Mode');
    expect(expandedHtml).toContain('Local Web Mercator (-180..180 / Topo &amp; MBTiles)');
    expect(expandedHtml).toContain('Map Symbol Legend');
    expect(expandedHtml).toContain('DHS HIFLD Trauma Hospital');
    expect(expandedHtml).toContain('Focused Watch Center Threat');
  });
});
