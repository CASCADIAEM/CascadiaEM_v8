import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TRIAGE_SETTINGS,
  DEFAULT_WATCH_LOCATION,
  evaluateSignalTriage,
  WATCH_LOCATION_PRESETS,
} from '../modules/watchOfficer/signalTriageEngine';
import {
  classifyEmailAgeBucket,
  classifySignalLane,
  collectIncomingSenderOptions,
  computeDistanceMilesFromWatch,
  groupIncomingSignalsByAge,
  isSignalInWashington,
  matchesFeedAreaFilter,
  resolveFeedTopBanner,
  resolveIncomingSenderGroup,
  resolveWeatherTopBanner,
  sortColumnSignals,
  sortIncomingAlertSignals,
} from '../modules/watchOfficer/signalColumnHelpers';
import { isPlaceholderSeedSignal } from '../modules/watchOfficer/gmailSignalsStore';
import { HazardSignalsPanel } from '../modules/watchOfficer/HazardSignalsPanel';
import { parseGmailSignalDraft } from '../modules/escalation/workspacePayloads';
import type { HazardSignal } from '../modules/watchOfficer/types';

describe('Two-Column Signal Feeds (Earthquakes & Weather), Full-Width Emails & Distance Sorting', () => {
  const edmondsQuake: HazardSignal = {
    id: 'eq-edmonds',
    source: 'USGS',
    severity: 'ADVISORY',
    title: 'M2.9 Earthquake — 3 km W of Edmonds, WA',
    summary: 'Depth 7.1 km near Edmonds.',
    timestamp: '2026-12-13T18:00:00Z',
    region: '3 km W of Edmonds, WA',
    magnitude: 2.9,
    depthKm: 7.1,
    lat: 47.81,
    lon: -122.41,
  };

  const spokaneQuake: HazardSignal = {
    id: 'eq-spokane',
    source: 'USGS',
    severity: 'WARNING',
    title: 'M3.8 Earthquake — 10 km E of Spokane, WA',
    summary: 'Depth 12 km near Spokane.',
    timestamp: '2026-12-13T18:10:00Z',
    region: '10 km E of Spokane, WA',
    magnitude: 3.8,
    depthKm: 12,
    lat: 47.66,
    lon: -117.3,
  };

  const guamQuake: HazardSignal = {
    id: 'eq-guam',
    source: 'USGS',
    severity: 'WARNING',
    title: 'M5.0 Earthquake — 212 km ESE of Yigo Village, Guam',
    summary: 'Distant Pacific earthquake.',
    timestamp: '2026-12-13T18:15:00Z',
    region: '212 km ESE of Yigo Village, Guam',
    magnitude: 5.0,
    depthKm: 35,
    lat: 13.0,
    lon: 146.5,
  };

  const waWeather: HazardSignal = {
    id: 'wx-king',
    source: 'NWS_NOAA',
    severity: 'WARNING',
    title: 'Flood Watch',
    summary: 'Heavy rainfall expected in King County.',
    timestamp: '2026-12-13T18:05:00Z',
    region: 'King County; Seattle Metro',
    extractedLocation: 'King County; Seattle Metro (WA)',
  };

  const oregonWeather: HazardSignal = {
    id: 'wx-oregon',
    source: 'NWS_NOAA',
    severity: 'ADVISORY',
    title: 'Winter Weather Advisory',
    summary: 'Snow in Northern Blue Mountains of Oregon.',
    timestamp: '2026-12-13T18:20:00Z',
    region: 'Northern Blue Mountains of Oregon',
    extractedLocation: 'Northern Blue Mountains of Oregon',
  };

  const gmailAlert = parseGmailSignalDraft(
    'WA EMD Alert & Warning Center — Phone Disruption',
    'Washington Emergency Management Division <noreply@everbridge.net>',
    'Primary phone disruption at WA SEOC Alert & Warning Center.',
    { mailbox: 'watchcenter@cascadia-em.com' }
  );

  it('classifies incoming emails into full-width INCOMING_ALERT and separates public USGS vs NWS into EARTHQUAKE and WEATHER lanes', () => {
    expect(classifySignalLane(evaluateSignalTriage(gmailAlert, DEFAULT_TRIAGE_SETTINGS))).toBe(
      'INCOMING_ALERT'
    );
    expect(classifySignalLane(evaluateSignalTriage(edmondsQuake, DEFAULT_TRIAGE_SETTINGS))).toBe(
      'EARTHQUAKE'
    );
    expect(classifySignalLane(evaluateSignalTriage(waWeather, DEFAULT_TRIAGE_SETTINGS))).toBe(
      'WEATHER'
    );
  });

  it('filters WA_ONLY accurately for both earthquakes and weather alerts while keeping distant alerts accessible under ALL', () => {
    const evEdmonds = evaluateSignalTriage(edmondsQuake, DEFAULT_TRIAGE_SETTINGS);
    const evGuam = evaluateSignalTriage(guamQuake, DEFAULT_TRIAGE_SETTINGS);
    const evWaWx = evaluateSignalTriage(waWeather, DEFAULT_TRIAGE_SETTINGS);
    const evOrWx = evaluateSignalTriage(oregonWeather, DEFAULT_TRIAGE_SETTINGS);

    expect(isSignalInWashington(evEdmonds)).toBe(true);
    expect(isSignalInWashington(evGuam)).toBe(false);
    expect(isSignalInWashington(evWaWx)).toBe(true);
    expect(isSignalInWashington(evOrWx)).toBe(false);

    expect(matchesFeedAreaFilter(evEdmonds, 'WA_ONLY', DEFAULT_WATCH_LOCATION, 0)).toBe(true);
    expect(matchesFeedAreaFilter(evGuam, 'WA_ONLY', DEFAULT_WATCH_LOCATION, 0)).toBe(false);
    expect(matchesFeedAreaFilter(evGuam, 'ALL', DEFAULT_WATCH_LOCATION, 0)).toBe(true);
    expect(matchesFeedAreaFilter(evWaWx, 'WA_ONLY', DEFAULT_WATCH_LOCATION, 0)).toBe(true);
    expect(matchesFeedAreaFilter(evOrWx, 'WA_ONLY', DEFAULT_WATCH_LOCATION, 0)).toBe(false);

    // Distance radius cap filters out Spokane (~237 mi from Edmonds) when set to 50 mi
    const evSpokane = evaluateSignalTriage(spokaneQuake, DEFAULT_TRIAGE_SETTINGS);
    expect(matchesFeedAreaFilter(evSpokane, 'WA_ONLY', DEFAULT_WATCH_LOCATION, 50)).toBe(false);
    expect(matchesFeedAreaFilter(evEdmonds, 'WA_ONLY', DEFAULT_WATCH_LOCATION, 50)).toBe(true);
  });

  it('sorts columns by Distance relative to the configured Watch Center Reference Location', () => {
    const evEdmonds = evaluateSignalTriage(edmondsQuake, DEFAULT_TRIAGE_SETTINGS);
    const evSpokane = evaluateSignalTriage(spokaneQuake, DEFAULT_TRIAGE_SETTINGS);

    // From Edmonds (default), Edmonds quake (~1.5 mi) ranks ahead of Spokane (~237 mi)
    const fromEdmonds = sortColumnSignals([evSpokane, evEdmonds], 'DISTANCE', DEFAULT_WATCH_LOCATION);
    expect(fromEdmonds[0].signal.id).toBe('eq-edmonds');
    expect(computeDistanceMilesFromWatch(edmondsQuake, DEFAULT_WATCH_LOCATION)).toBeLessThan(5);

    // Switching reference location to Spokane flips nearest-first order!
    const spokaneRef = WATCH_LOCATION_PRESETS.find((p) => p.label.includes('Spokane'))!;
    const fromSpokane = sortColumnSignals([evEdmonds, evSpokane], 'DISTANCE', spokaneRef);
    expect(fromSpokane[0].signal.id).toBe('eq-spokane');
    expect(computeDistanceMilesFromWatch(spokaneQuake, spokaneRef)).toBeLessThan(15);

    // Severity sort puts M3.8 Spokane (ORANGE) ahead of M2.9 Edmonds (YELLOW)
    const bySeverity = sortColumnSignals([evEdmonds, evSpokane], 'SEVERITY', DEFAULT_WATCH_LOCATION);
    expect(bySeverity[0].signal.id).toBe('eq-spokane');
  });

  it('renders full-width Incoming Alerts & Emails above the two dedicated Earthquakes and Weather columns', () => {
    const html = renderToStaticMarkup(
      React.createElement(HazardSignalsPanel, {
        addedReportSignalIds: [],
        initialSignals: [gmailAlert, edmondsQuake, waWeather, oregonWeather],
        onLogSignal: () => {},
        onPullIntoReport: () => {},
        onPromoteToAdvisory: () => {},
      })
    );

    expect(html).toContain('Incoming Alerts &amp; Emails (1)');
    expect(html).toContain('Earthquakes &amp; Tsunami (1)');
    expect(html).toContain('Weather Alerts (1)');
    expect(html).toContain('King County; Seattle Metro');
    expect(html).toContain('Show 1 outside WA (switch to PNW)');
    expect(html).toContain('aria-label="Filter earthquakes by region"');
    expect(html).toContain('aria-label="Filter weather alerts by region"');
    expect(html).toContain('aria-label="Sort earthquakes"');
    expect(html).toContain('aria-label="Sort weather alerts"');
  });

  it('replaces corner HIGH/MODERATE pills on weather cards with top-edge WARNING / yellow ADVISORY banners and calm gray containers for moderate/info alerts', () => {
    const stormWarning: HazardSignal = {
      id: 'wx-warn-1',
      source: 'NWS_NOAA',
      severity: 'WARNING',
      title: 'Winter Storm Warning',
      summary: 'Heavy snow expected.',
      timestamp: '2026-12-13T18:00:00Z',
      region: 'East Slopes of the Washington Cascades',
      extractedLocation: 'East Slopes of the Washington Cascades (WA)',
    };
    const windAdvisory: HazardSignal = {
      id: 'wx-adv-1',
      source: 'NWS_NOAA',
      severity: 'ADVISORY',
      title: 'Wind Advisory',
      summary: 'Gusts to 45 mph.',
      timestamp: '2026-12-13T18:05:00Z',
      region: 'King County; Edmonds, WA',
      extractedLocation: 'King County; Edmonds, WA (WA)',
    };
    const infoStmt: HazardSignal = {
      id: 'wx-info-1',
      source: 'NWS_NOAA',
      severity: 'INFO',
      title: 'Special Weather Statement',
      summary: 'Minor river rises expected.',
      timestamp: '2026-12-13T18:10:00Z',
      region: 'Snohomish County, WA',
      extractedLocation: 'Snohomish County, WA (WA)',
    };

    const warnBanner = resolveWeatherTopBanner(
      evaluateSignalTriage(stormWarning, DEFAULT_TRIAGE_SETTINGS)
    );
    expect(warnBanner?.label).toBe('WARNING');
    expect(warnBanner?.useMutedGrayContainer).toBe(false);

    const advBanner = resolveWeatherTopBanner(
      evaluateSignalTriage(windAdvisory, DEFAULT_TRIAGE_SETTINGS)
    );
    expect(advBanner?.label).toBe('ADVISORY');
    expect(advBanner?.bannerClass).toBe('cem-signal-top-banner--advisory');
    expect(advBanner?.useMutedGrayContainer).toBe(true);

    const infoBanner = resolveWeatherTopBanner(
      evaluateSignalTriage(infoStmt, DEFAULT_TRIAGE_SETTINGS)
    );
    expect(infoBanner?.label).toBe('INFORMATION');
    expect(infoBanner?.useMutedGrayContainer).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(HazardSignalsPanel, {
        addedReportSignalIds: [],
        initialSignals: [stormWarning, windAdvisory, infoStmt],
        onLogSignal: () => {},
        onPullIntoReport: () => {},
        onPromoteToAdvisory: () => {},
      })
    );

    expect(html).toContain('data-signal-top-banner="WARNING"');
    expect(html).toContain('data-signal-top-banner="ADVISORY"');
    expect(html).toContain('data-signal-top-banner="INFORMATION"');
    expect(html).toContain('cem-signal-card--muted-gray');
    expect(html).not.toContain('data-signal-tag="severity"');
  });

  it('applies the same top-edge WARNING / ELEVATED / yellow ADVISORY banner and gray container standard to USGS earthquakes', () => {
    const majorQuake: HazardSignal = {
      ...edmondsQuake,
      id: 'eq-major-46',
      severity: 'CRITICAL',
      title: 'M4.6 Earthquake — 6 km W of Edmonds, WA',
      magnitude: 4.6,
    };

    const warnBanner = resolveFeedTopBanner(
      evaluateSignalTriage(majorQuake, DEFAULT_TRIAGE_SETTINGS)
    );
    expect(warnBanner?.label).toBe('WARNING');
    expect(warnBanner?.bannerClass).toBe('cem-signal-top-banner--warning');
    expect(warnBanner?.useMutedGrayContainer).toBe(false);

    const elevatedBanner = resolveFeedTopBanner(
      evaluateSignalTriage(spokaneQuake, DEFAULT_TRIAGE_SETTINGS)
    );
    expect(elevatedBanner?.label).toBe('ELEVATED');
    expect(elevatedBanner?.useMutedGrayContainer).toBe(false);

    const advisoryBanner = resolveFeedTopBanner(
      evaluateSignalTriage(edmondsQuake, DEFAULT_TRIAGE_SETTINGS)
    );
    expect(advisoryBanner?.label).toBe('ADVISORY');
    expect(advisoryBanner?.bannerClass).toBe('cem-signal-top-banner--advisory');
    expect(advisoryBanner?.useMutedGrayContainer).toBe(true);
  });

  it('purges seeded Dec 10 placeholders, groups emails into Last 24h / 24-48h / Older, and filters/sorts by sender (WA SEOC, King County OEM, NWS, PDC)', () => {
    const nowMs = Date.parse('2026-12-14T02:00:00Z');
    expect(
      isPlaceholderSeedSignal({
        ...gmailAlert,
        id: 'cem-bridge-usgs-edmonds-m31',
        title: 'USGS ENS: M3.1 Earthquake — 5 km NE of Edmonds, WA',
      })
    ).toBe(true);
    expect(
      isPlaceholderSeedSignal({
        ...gmailAlert,
        id: '1a2719bdd459ee06',
        title: 'NWS Seattle: Active Weather Continues This Week',
      })
    ).toBe(false);

    const kcoem24 = evaluateSignalTriage(
      {
        ...gmailAlert,
        id: 'live-kcoem',
        title: 'NWS Seattle: Active Weather Continues This Week',
        sourceLabel: 'Gmail · KCOEM Duty Officer (Everbridge)',
        detectedAgency: 'KING_COUNTY_ALERTSENSE',
        timestamp: '2026-12-13T22:52:49Z',
      },
      DEFAULT_TRIAGE_SETTINGS
    );
    const seoc36 = evaluateSignalTriage(
      {
        ...gmailAlert,
        id: 'live-seoc',
        title: 'WA SEOC Winter Storm Watch Notice',
        sourceLabel: 'Gmail · WA EMD / SEOC',
        detectedAgency: 'WA_EMD_EVERBRIDGE',
        timestamp: '2026-12-12T18:00:00Z',
      },
      DEFAULT_TRIAGE_SETTINGS
    );
    const pdc72 = evaluateSignalTriage(
      {
        ...gmailAlert,
        id: 'live-pdc',
        title: 'PDC Coastal Wind Advisory',
        sourceLabel: 'Gmail · PDC DisasterAWARE',
        officialSourceBadge: 'PDC DisasterAWARE',
        detectedAgency: 'PDC',
        timestamp: '2026-12-11T00:00:00Z',
      },
      DEFAULT_TRIAGE_SETTINGS
    );

    expect(classifyEmailAgeBucket(kcoem24.signal.timestamp, nowMs)).toBe('LAST_24H');
    expect(classifyEmailAgeBucket(seoc36.signal.timestamp, nowMs)).toBe('LAST_48H');
    expect(classifyEmailAgeBucket(pdc72.signal.timestamp, nowMs)).toBe('OLDER');

    const buckets = groupIncomingSignalsByAge([kcoem24, seoc36, pdc72], nowMs);
    expect(buckets.map((b) => b.id)).toEqual(['LAST_24H', 'LAST_48H', 'OLDER']);
    expect(buckets.map((b) => b.label)).toEqual([
      'Last 24 Hours',
      '24 – 48 Hours',
      'Older Than 48 Hours',
    ]);

    expect(resolveIncomingSenderGroup(kcoem24.signal)).toBe('King County OEM (KCOEM)');
    expect(resolveIncomingSenderGroup(seoc36.signal)).toBe('WA SEOC / EMD');
    expect(resolveIncomingSenderGroup(pdc72.signal)).toBe('PDC DisasterAWARE');

    const senderOptions = collectIncomingSenderOptions([kcoem24, seoc36, pdc72]);
    expect(senderOptions.map((o) => o.label)).toEqual([
      'King County OEM (KCOEM)',
      'PDC DisasterAWARE',
      'WA SEOC / EMD',
    ]);

    const sortedBySender = sortIncomingAlertSignals([seoc36, pdc72, kcoem24], 'SENDER');
    expect(sortedBySender.map((s) => s.signal.id)).toEqual(['live-kcoem', 'live-pdc', 'live-seoc']);
  });
});
