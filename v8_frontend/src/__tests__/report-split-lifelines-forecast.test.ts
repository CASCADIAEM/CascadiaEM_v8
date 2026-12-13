import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createDefaultLifelines } from '../modules/sitrep/types/ExecutiveSitRepPayload';
import {
  buildIconDrivenLifelinesReportHtml,
  createIconDrivenDefaultLifelines,
  cycleLifelineEntry,
  getNextLifelineStatus,
  getPreviousLifelineStatus,
  LIFELINE_DEFAULT_NORMAL_NOTE,
} from '../modules/watchOfficer/femaLifelinesModel';
import {
  buildPdfPrintReportHtml,
  buildFormattedEmailReport,
  createDefaultReportSchemaData,
} from '../modules/watchOfficer/reportOutputTemplates';
import { createDefaultMapAttachment } from '../modules/watchOfficer/ics201ReportModel';
import {
  buildSevenDayForecastReportHtml,
  createFallbackSevenDayForecast,
  fetchSevenDayForecastFromNws,
  formatSevenDayForecastPlainText,
  lookupLocalCityOrZip,
  mergeNwsPeriodsAndAlertsIntoSevenDays,
  NWS_FORECAST_USER_AGENT,
  resolveForecastLocation,
} from '../modules/watchOfficer/sevenDayForecastModel';
import watchReportTemplateHtml from '../modules/watchOfficer/templates/watch-report.html?raw';

describe('7-Day Forecast model & NWS api.weather.gov fetcher', () => {
  it('merges NWS 12-hour periods into 7 days and highlights days with overlapping active alerts', () => {
    const periods = [
      {
        name: 'Saturday',
        startTime: '2026-12-12T12:00:00-08:00',
        isDaytime: true,
        temperature: 49,
        windSpeed: '18 to 26 mph',
        windDirection: 'S',
        shortForecast: 'Heavy Rain and Windy',
        probabilityOfPrecipitation: { value: 90 },
      },
      {
        name: 'Saturday Night',
        startTime: '2026-12-12T18:00:00-08:00',
        isDaytime: false,
        temperature: 39,
        windSpeed: '15 mph',
        windDirection: 'SW',
        shortForecast: 'Showers',
      },
      {
        name: 'Sunday',
        startTime: '2026-12-13T08:00:00-08:00',
        isDaytime: true,
        temperature: 47,
        windSpeed: '8 mph',
        windDirection: 'W',
        shortForecast: 'Partly Sunny',
      },
    ];

    const alerts = [
      {
        properties: {
          event: 'High Wind Warning',
          headline: 'High Wind Warning in effect for Puget Sound lowlands',
          onset: '2026-12-12T10:00:00-08:00',
          expires: '2026-12-12T22:00:00-08:00',
        },
      },
    ];

    const days = mergeNwsPeriodsAndAlertsIntoSevenDays(periods, alerts);
    expect(days).toHaveLength(2);
    expect(days[0].highTempF).toBe(49);
    expect(days[0].lowTempF).toBe(39);
    expect(days[0].windDirection).toBe('S');
    expect(days[0].hasAlert).toBe(true);
    expect(days[0].alerts[0].severity).toBe('WARNING');
    expect(days[0].alerts[0].event).toBe('High Wind Warning');
    expect(days[1].hasAlert).toBe(false);
    expect(days[1].icon).toBe('PARTLY_CLOUDY');
  });

  it('sends proper User-Agent header to api.weather.gov and falls back cleanly on network failure', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, headers: (init?.headers || {}) as Record<string, string> });
      if (url.includes('/points/')) {
        return {
          ok: true,
          json: async () => ({
            properties: {
              forecast: 'https://api.weather.gov/gridpoints/SEW/124,74/forecast',
              relativeLocation: { properties: { city: 'Edmonds', state: 'WA' } },
            },
          }),
        } as unknown as Response;
      }
      if (url.includes('/gridpoints/')) {
        return {
          ok: true,
          json: async () => ({
            properties: {
              periods: [
                {
                  name: 'Today',
                  startTime: '2026-12-12T10:00:00-08:00',
                  isDaytime: true,
                  temperature: 48,
                  windSpeed: '12 mph',
                  windDirection: 'S',
                  shortForecast: 'Rain Likely',
                },
              ],
            },
          }),
        } as unknown as Response;
      }
      return {
        ok: true,
        json: async () => ({
          features: [
            {
              properties: {
                event: 'Coastal Flood Advisory',
                headline: 'Coastal Flood Advisory until 6 PM PST',
                onset: '2026-12-12T08:00:00-08:00',
                expires: '2026-12-12T18:00:00-08:00',
              },
            },
          ],
        }),
      } as unknown as Response;
    });

    const liveResult = await fetchSevenDayForecastFromNws({
      lat: 47.8107,
      lon: -122.3774,
      fetchImpl: mockFetch,
    });

    expect(liveResult.isFallback).toBe(false);
    expect(liveResult.locationLabel).toBe('Edmonds, WA');
    expect(liveResult.days[0].hasAlert).toBe(true);
    expect(liveResult.days[0].alerts[0].event).toBe('Coastal Flood Advisory');
    expect(calls.every((c) => c.headers['User-Agent'] === NWS_FORECAST_USER_AGENT)).toBe(true);

    // Offline / failure fallback check
    const failingFetch = vi.fn(async () => {
      throw new Error('Network unreachable');
    });
    const fallbackResult = await fetchSevenDayForecastFromNws({
      lat: 47.8107,
      lon: -122.3774,
      isExerciseMode: true,
      fetchImpl: failingFetch,
    });
    expect(fallbackResult.isFallback).toBe(true);
    expect(fallbackResult.days).toHaveLength(7);
    expect(fallbackResult.days[0].alerts[0].event).toContain('[EXERCISE]');
  });
});

describe('Live Report Preview outputs include FEMA Community Lifelines & 7-Day Forecast', () => {
  it('renders all 8 FEMA Lifelines and 7-day forecast alert highlights into PDF HTML and Email outputs', () => {
    const lifelines = createDefaultLifelines();
    lifelines[3] = {
      name: 'Energy',
      status: 'YELLOW',
      deltaNote: '420 customers impacted along coastal feeder; PUD crews en route.',
    };
    lifelines[5] = {
      name: 'Transportation',
      status: 'RED',
      deltaNote: 'SR-104 slide closure near ferry terminal; detour active.',
    };

    const forecast = createFallbackSevenDayForecast('Edmonds, WA', true, new Date('2026-12-12T16:00:00Z'));

    const pkgInput = {
      reportType: 'DAILY_SA_REPORT' as const,
      reportTitle: 'DSAR: Cascadia Watch Center - 2026-12-12 [INCIDENT MONITORING]',
      urgencyTag: 'INCIDENT MONITORING',
      missionName: 'Cascadia Watch Center',
      missionNumber: 'CEM-2026-001',
      opPeriod: 'OP-1',
      preparedBy: 'Duty Watch Officer',
      isExerciseMode: true,
      header: {
        incidentEventName: 'Cascadia Watch Center',
        reportType: 'DAILY_SA_REPORT' as const,
        reportId: 'DSAR-20261212-01',
        dateTimeIso: '2026-12-12T16:00:00.000Z',
        locationArea: 'Edmonds / South Snohomish County (98026)',
        currentSituationAndImpacts: 'Monitoring coastal wind and feeder outages.',
        initialActionsAndStatus: 'Coordinating with Snohomish PUD and WSDOT.',
        factsVerified: true,
        recordProvenance: 'Human-Verified' as const,
      },
      schema: createDefaultReportSchemaData(),
      map: createDefaultMapAttachment(),
      entries: [],
      femaLifelines: lifelines,
      sevenDayForecast: forecast,
    };

    const pdfHtml = buildPdfPrintReportHtml(pkgInput, watchReportTemplateHtml);
    expect(pdfHtml).toContain('EXERCISE REPORT — DRILL DATA ONLY');
    expect(pdfHtml).toContain('FEMA Community Lifelines');
    expect(pdfHtml).toContain('YELLOW · MONITORING');
    expect(pdfHtml).toContain('RED · CRITICAL');
    expect(pdfHtml).toContain('SR-104 slide closure near ferry terminal');
    expect(pdfHtml).toContain('7-Day Weather Forecast — Edmonds, WA');
    expect(pdfHtml).toContain('[WEATHER ALERT ACTIVE]');

    const email = buildFormattedEmailReport(pkgInput);
    expect(email.plainTextBody).toContain('FEMA COMMUNITY LIFELINES');
    expect(email.plainTextBody).toContain('7-DAY WEATHER FORECAST (Edmonds, WA)');
    expect(email.htmlBody).toContain('FEMA Community Lifelines');
    expect(email.htmlBody).toContain('7-Day Weather Forecast');
  });

  it('enforces zero alert/confirm, zero setInterval, zero CORS proxies, and WCAG attributes', () => {
    const panelSource = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/WatchReportsPanel.tsx'),
      'utf8'
    );
    const editorSource = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/ReportLifelinesAndForecastSection.tsx'),
      'utf8'
    );
    const modelSource = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/sevenDayForecastModel.ts'),
      'utf8'
    );

    for (const src of [panelSource, editorSource, modelSource]) {
      expect(src).not.toMatch(/\b(alert|confirm)\s*\(/);
      expect(src).not.toMatch(/\bsetInterval\s*\(/);
      expect(src).not.toMatch(/corsproxy|allorigins|codetabs/i);
    }

    const mapEditorSource = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/OptionalMapAttachmentEditor.tsx'),
      'utf8'
    );

    expect(panelSource).toContain('cem-report-split-layout');
    expect(panelSource).toContain('cem-report-type-strip flex-nowrap');
    expect(panelSource).toContain('cem-report-page-svg');
    expect(panelSource).toContain('cem-report-preview-scroll');
    expect(panelSource).toContain('syncPreviewIframeHeight');
    expect(panelSource).toContain('useState<boolean>(true)');
    expect(panelSource).toContain('const [includeForecast, setIncludeForecast] = useState<boolean>(true);');
    expect(panelSource).toContain('aria-pressed={previewLayoutMode === \'SPLIT\'}');
    expect(editorSource).toContain('aria-label=');
    expect(editorSource).toContain('handleCycleLifeline');
    expect(editorSource).toContain('cem-lifeline-icon-btn');
    expect(editorSource).toContain('cem-lifeline-ring');
    expect(editorSource).toContain('nonNormalLifelines');
    expect(editorSource).toContain('aria-controls="cem-forecast-7day-body"');
    expect(editorSource).toContain('id="cem-forecast-location"');
    expect(editorSource).not.toContain('id="cem-forecast-lat"');
    expect(editorSource).not.toContain('id="cem-forecast-lon"');
    expect(editorSource).toContain('Live NWS');
    expect(editorSource).toContain('Local Fallback');
    expect(panelSource).toContain('subscribeEocBroadcast');
    expect(panelSource).toContain('unsubscribe()');
    expect(mapEditorSource).toContain('aria-controls="cem-optional-map-body"');
    expect(mapEditorSource).not.toMatch(/\b(alert|confirm)\s*\(/);
    expect(mapEditorSource).not.toMatch(/\bsetInterval\s*\(/);
    expect(modelSource).toContain('User-Agent');
    expect(modelSource).not.toContain('white-space:nowrap');
    expect(watchReportTemplateHtml).toContain('.table-wrap');
    expect(watchReportTemplateHtml).toContain('@media screen and (max-width: 640px)');
    expect(watchReportTemplateHtml).toMatch(/h1\s*\{[^}]*white-space:\s*normal;/);
    expect(watchReportTemplateHtml).toMatch(/h1\s*\{[^}]*overflow-wrap:\s*anywhere;/);
  });

  it('cycles FEMA Community Lifelines across GREEN -> YELLOW -> ORANGE -> RED -> GREY, renders borderless layered icons, and hides comments when stabilized', () => {
    expect(getNextLifelineStatus('GREEN')).toBe('YELLOW');
    expect(getNextLifelineStatus('YELLOW')).toBe('ORANGE');
    expect(getNextLifelineStatus('ORANGE')).toBe('RED');
    expect(getNextLifelineStatus('RED')).toBe('GREY');
    expect(getNextLifelineStatus('GREY')).toBe('GREEN');
    expect(getPreviousLifelineStatus('GREEN')).toBe('GREY');
    expect(getPreviousLifelineStatus('RED')).toBe('ORANGE');

    // Cycling away from normal clears legacy "Normal steady-state" boilerplate
    const cycled = cycleLifelineEntry({
      name: 'Energy',
      status: 'GREEN',
      deltaNote: LIFELINE_DEFAULT_NORMAL_NOTE,
    });
    expect(cycled.status).toBe('YELLOW');
    expect(cycled.deltaNote).toBe('');

    // Cycling to ORANGE preserves operator note
    const toOrange = cycleLifelineEntry({
      name: 'Energy',
      status: 'YELLOW',
      deltaNote: 'Substation load elevated',
    });
    expect(toOrange.status).toBe('ORANGE');
    expect(toOrange.deltaNote).toBe('Substation load elevated');

    // Cycling back to GREEN clears/hides comment
    const backToNormal = cycleLifelineEntry(
      { name: 'Energy', status: 'GREY', deltaNote: 'Evaluating substation feed' },
      'next'
    );
    expect(backToNormal.status).toBe('GREEN');
    expect(backToNormal.deltaNote).toBe('');

    // All-normal preview renders borderless layered icons without outer borders or comment boxes
    const allNormalHtml = buildIconDrivenLifelinesReportHtml(createIconDrivenDefaultLifelines(), {
      Energy: '/assets/lifelines/energy.svg',
    });
    expect(allNormalHtml).toContain('/assets/lifelines/energy.svg');
    expect(allNormalHtml).toContain('<svg width="20" height="20"');
    expect(allNormalHtml).toContain('background:transparent;border:0;');
    expect(allNormalHtml).not.toContain('Non-Normal Lifeline Notes');
    expect(allNormalHtml).not.toContain(LIFELINE_DEFAULT_NORMAL_NOTE);

    // Non-normal preview shows comment ONLY for flagged lifelines (including ORANGE)
    const mixed = createIconDrivenDefaultLifelines();
    mixed[3] = { name: 'Energy', status: 'ORANGE', deltaNote: 'PUD feeder #4 degraded' };
    const mixedHtml = buildIconDrivenLifelinesReportHtml(mixed);
    expect(mixedHtml).toContain('Non-Normal Lifeline Notes (1)');
    expect(mixedHtml).toContain('ORANGE · DEGRADED');
    expect(mixedHtml).toContain('PUD feeder #4 degraded');
    expect(mixedHtml).not.toContain(LIFELINE_DEFAULT_NORMAL_NOTE);
  });

  it('renders 7-day forecast as a compact icon strip and expands alert callout only when an alert is active', () => {
    const baseForecast = createFallbackSevenDayForecast(
      'Edmonds, WA',
      false,
      new Date('2026-12-12T16:00:00Z')
    );

    // 1. Routine forecast (no alerts) -> compact icon strip only, no table, no alert callout
    const routineForecast = {
      ...baseForecast,
      days: baseForecast.days.map((d) => ({ ...d, alerts: [], hasAlert: false })),
    };
    const routineHtml = buildSevenDayForecastReportHtml(routineForecast);
    expect(routineHtml).toContain('<svg width="20" height="20"');
    expect(routineHtml).toContain('grid-template-columns:repeat(auto-fit,minmax(74px,1fr))');
    expect(routineHtml).not.toContain('<table>');
    expect(routineHtml).not.toContain('[WEATHER ALERT ACTIVE]');
    expect(routineHtml).not.toContain('No active alert');

    // 2. Alert-active forecast -> compact icon strip + expanded weather alert callout
    const alertHtml = buildSevenDayForecastReportHtml(baseForecast);
    expect(alertHtml).toContain('<svg width="20" height="20"');
    expect(alertHtml).not.toContain('<table>');
    expect(alertHtml).toContain('[WEATHER ALERT ACTIVE]');
    expect(alertHtml).toContain('Wind Advisory (Monitor)');
  });

  it('resolves PNW cities & ZIPs offline, geocodes arbitrary US cities & ZIPs online, and distinguishes Live NWS vs Local Fallback clearly', async () => {
    // 1. Offline local PNW ZIP lookup (Seattle 98101, Portland 97204)
    const seattleZip = lookupLocalCityOrZip('98101');
    expect(seattleZip).not.toBeNull();
    expect(seattleZip?.label).toBe('Seattle, WA (98101)');
    expect(seattleZip?.lat).toBeCloseTo(47.6062, 3);

    const portlandZip = await resolveForecastLocation({ locationQuery: '97204' });
    expect(portlandZip.resolutionMethod).toBe('LOCAL_DIRECTORY');
    expect(portlandZip.locationLabel).toBe('Portland, OR (97204)');
    expect(portlandZip.lat).toBeCloseTo(45.5152, 3);

    // 2. Offline local PNW city lookup
    const tacoma = await resolveForecastLocation({ locationQuery: 'Tacoma, WA' });
    expect(tacoma.resolutionMethod).toBe('LOCAL_DIRECTORY');
    expect(tacoma.locationLabel).toBe('Tacoma, WA');
    expect(tacoma.lat).toBeCloseTo(47.2529, 3);

    // 3. Arbitrary US ZIP via CORS-friendly Zippopotam + live NWS fetch with User-Agent header
    const nwsHeaders: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const hdrs = (init?.headers || {}) as Record<string, string>;
      if (url.includes('api.weather.gov') && hdrs['User-Agent']) {
        nwsHeaders.push(hdrs['User-Agent']);
      }

      if (url.includes('api.zippopotam.us/us/80202')) {
        return {
          ok: true,
          json: async () => ({
            places: [
              {
                'place name': 'Denver',
                'state abbreviation': 'CO',
                latitude: '39.7525',
                longitude: '-104.9995',
              },
            ],
          }),
        } as unknown as Response;
      }
      if (url.includes('geocoding-api.open-meteo.com')) {
        return {
          ok: true,
          json: async () => ({
            results: [
              {
                name: 'Boise',
                admin1: 'Idaho',
                latitude: 43.615,
                longitude: -116.2023,
              },
            ],
          }),
        } as unknown as Response;
      }
      if (url.includes('/points/39.7525,-104.9995')) {
        return {
          ok: true,
          json: async () => ({
            properties: {
              forecast: 'https://api.weather.gov/gridpoints/BOU/62,60/forecast',
              relativeLocation: { properties: { city: 'Denver', state: 'CO' } },
            },
          }),
        } as unknown as Response;
      }
      if (url.includes('/points/43.6150,-116.2023')) {
        return {
          ok: true,
          json: async () => ({
            properties: {
              forecast: 'https://api.weather.gov/gridpoints/BOI/130,85/forecast',
              relativeLocation: { properties: { city: 'Boise', state: 'ID' } },
            },
          }),
        } as unknown as Response;
      }
      if (url.includes('/gridpoints/BOU/')) {
        return {
          ok: true,
          json: async () => ({
            properties: {
              periods: [
                {
                  name: 'Today',
                  startTime: '2026-12-12T10:00:00-07:00',
                  isDaytime: true,
                  temperature: 34,
                  windSpeed: '10 mph',
                  windDirection: 'N',
                  shortForecast: 'Light Snow',
                },
              ],
            },
          }),
        } as unknown as Response;
      }
      if (url.includes('/gridpoints/BOI/')) {
        return {
          ok: true,
          json: async () => ({
            properties: {
              periods: [
                {
                  name: 'Today',
                  startTime: '2026-12-12T10:00:00-07:00',
                  isDaytime: true,
                  temperature: 41,
                  windSpeed: '7 mph',
                  windDirection: 'NW',
                  shortForecast: 'Sunny',
                },
              ],
            },
          }),
        } as unknown as Response;
      }
      return { ok: true, json: async () => ({ features: [] }) } as unknown as Response;
    });

    const denverZipForecast = await fetchSevenDayForecastFromNws({
      locationQuery: '80202',
      fetchImpl: mockFetch,
    });
    expect(denverZipForecast.isFallback).toBe(false);
    expect(denverZipForecast.locationLabel).toBe('Denver, CO (80202)');
    expect(denverZipForecast.days[0].highTempF).toBe(34);
    expect(denverZipForecast.days[0].icon).toBe('SNOW');

    const boiseForecast = await fetchSevenDayForecastFromNws({
      locationQuery: 'Boise, ID',
      fetchImpl: mockFetch,
    });
    expect(boiseForecast.isFallback).toBe(false);
    expect(boiseForecast.locationLabel).toBe('Boise, ID');
    expect(boiseForecast.lat).toBeCloseTo(43.615, 3);
    expect(boiseForecast.lon).toBeCloseTo(-116.2023, 3);
    expect(nwsHeaders.length).toBeGreaterThan(0);
    expect(nwsHeaders.every((ua) => ua === NWS_FORECAST_USER_AGENT)).toBe(true);

    // Live HTML & Plain Text clearly label Live NWS without exposing raw Coordinates
    const livePreviewHtml = buildSevenDayForecastReportHtml(boiseForecast);
    expect(livePreviewHtml).toContain('7-Day Weather Forecast — Boise, ID');
    expect(livePreviewHtml).toContain('[LIVE NWS]');
    expect(livePreviewHtml).not.toContain('Coordinates:');

    const livePlainText = formatSevenDayForecastPlainText(boiseForecast).join('\n');
    expect(livePlainText).toContain('[LIVE NWS]');
    expect(livePlainText).not.toContain('Coordinates:');

    // Unresolvable city must NOT silently return default Edmonds weather as "Live NWS"
    const emptyFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ results: [] }),
    }) as unknown as Response);
    const unresolvedFallback = await fetchSevenDayForecastFromNws({
      locationQuery: 'Atlantis, ZZ',
      fetchImpl: emptyFetch,
    });
    expect(unresolvedFallback.isFallback).toBe(true);
    expect(unresolvedFallback.locationLabel).toBe('Atlantis, ZZ');
    expect(unresolvedFallback.fallbackReason).toContain('Could not resolve');

    const fallbackHtml = buildSevenDayForecastReportHtml(unresolvedFallback);
    expect(fallbackHtml).toContain('[LOCAL FALLBACK — NOT LIVE]');
    expect(fallbackHtml).toContain('Atlantis, ZZ');
    expect(fallbackHtml).not.toContain('Coordinates:');

    const fallbackPlainText = formatSevenDayForecastPlainText(unresolvedFallback).join('\n');
    expect(fallbackPlainText).toContain('[LOCAL FALLBACK — NOT LIVE]');
  });
});
