import { describe, expect, it } from 'vitest';
import {
  buildNwsWebAlertUrl,
  DEFAULT_HAZARD_LAYERS,
  getWeatherAlertStyle,
  type HazardLayerToggles,
} from '../modules/GisModule/utils/hazardLayers';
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
});
