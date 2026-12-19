import { describe, expect, it, vi } from 'vitest';
import { WATCH_REPORT_LABELS } from '../modules/watchOfficer/types';
import {
  addWatchReportDraftEntry,
  getWatchReportDraftEntries,
  splitEntryTextAndUrl,
  updateWatchReportDraftEntry,
} from '../modules/watchOfficer/watchReportDraftStore';
import {
  buildIcs201BriefingSectionHtml,
  buildOptionalMapSectionHtml,
  buildWatchReportGoogleDocTokens,
  createDefaultMapAttachment,
  deduplicateTitleDateStamp,
  formatWatchReportTitle,
  generateWatchReportId,
  renderLocalLibraryMapSnapshotDataUrl,
  renderLocalLibrarySvgDataUrl,
  renderNwsAlertMapSnapshotDataUrl,
  renderNwsAlertSvgDataUrl,
  REPORT_MAP_PRESETS,
  REPORT_URGENCY_GROUPS,
  REPORT_URGENCY_TAGS,
  resolveDefaultReportHazardTitle,
  stripDateStampsFromSubject,
  syncReportTitleForTypeSwitch,
  syncReportTitleUrgencyAndDate,
  type Ics201BriefingHeader,
} from '../modules/watchOfficer/ics201ReportModel';
import {
  JURISDICTION_PRESETS,
  parseLocalGeoJson,
  parseLocalKml,
  RESPONSE_OVERLAY_SPECS,
} from '../modules/watchOfficer/localMapLibraryStore';
import watchReportTemplateHtml from '../modules/watchOfficer/templates/watch-report.html?raw';
import { buildLockedGoogleDocCopyWorkflow } from '../services/googleWorkspace/workspaceConnectorClient';
import { DEFAULT_GOOGLE_WORKSPACE_CONFIG } from '../services/googleWorkspace/workspaceConfigStore';

describe('ICS-201 Style Spot/Incident Report Header & Optional Map Attachment', () => {
  const sampleHeader: Ics201BriefingHeader = {
    incidentEventName: 'South Snohomish Wind Storm',
    reportType: 'SPOT_REPORT',
    reportId: 'SPOT-20261210-1145',
    dateTimeIso: '2026-12-10T19:45:00.000Z',
    locationArea: 'Edmonds / Shoreline / ZIP 98026',
    currentSituationAndImpacts: 'Gusts to 50 mph causing feeder outages across 1,400 customers.',
    initialActionsAndStatus: 'Standby generators staged; ERT briefing scheduled.',
    factsVerified: false,
  };

  it('renders ICS-201 style header fields upfront and flags unverified facts [UNCONFIRMED]', () => {
    const html = buildIcs201BriefingSectionHtml(sampleHeader);
    expect(html).toContain('ICS-201 Incident Briefing Summary');
    expect(html).toContain('South Snohomish Wind Storm');
    expect(html).toContain('SPOT-20261210-1145');
    expect(html).toContain('Edmonds / Shoreline / ZIP 98026');
    expect(html).toContain('[UNCONFIRMED]');
    expect(html).toContain('Standby generators staged; ERT briefing scheduled.');
    expect(generateWatchReportId('INCIDENT_REPORT')).toMatch(/^INCIDENT-\d{8}-\d{4}$/);
  });

  it('cleanly omits the map block in HTML and Google Docs tokens when map toggle is OFF', () => {
    const mapOff = createDefaultMapAttachment();
    expect(mapOff.enabled).toBe(false);
    expect(buildOptionalMapSectionHtml(mapOff)).toBe('');

    const tokens = buildWatchReportGoogleDocTokens({
      header: sampleHeader,
      map: mapOff,
      entries: [],
      reportTitle: 'Spot Report — South Snohomish Wind Storm',
      missionNumber: 'CEM-2026-0001',
      opPeriod: 'OP-1',
      preparedBy: 'watch@cascadia-em.local',
    });

    expect(tokens.MAP_SECTION_INCLUDED).toBe('OMITTED');
    expect(tokens.MAP_TITLE).toBe('');
    expect(tokens.MAP_CAPTION).toBe('');
    expect(tokens.MAP_SOURCE).toBe('');
  });

  it('includes NWS Advisory / Outage map block and passes tokens cleanly into Locked Google Docs copy workflow when ON', () => {
    const nwsPreset = REPORT_MAP_PRESETS.find((p) => p.kind === 'NWS_ADVISORY_AREA')!;
    const mapOn = {
      ...createDefaultMapAttachment(),
      enabled: true,
      presetKind: nwsPreset.kind,
      title: nwsPreset.defaultTitle,
      caption: 'Active Wind Advisory polygon for Shoreline / Lynnwood / Edmonds (WAZ313).',
      sourceAttribution: nwsPreset.defaultSource,
      referenceUrl: 'https://forecast.weather.gov/showsigwx.php?warnzone=WAZ313&product1=Wind+Advisory',
    };

    const html = buildOptionalMapSectionHtml(mapOn);
    expect(html).toContain('Attached Operational Map');
    expect(html).toContain('Active Wind Advisory polygon for Shoreline / Lynnwood / Edmonds (WAZ313).');
    expect(html).toContain('National Weather Service (NWS Seattle / NOAA)');

    const tokens = buildWatchReportGoogleDocTokens({
      header: { ...sampleHeader, factsVerified: true },
      map: mapOn,
      entries: [],
      reportTitle: 'Spot Report — South Snohomish Wind Storm',
      missionNumber: 'CEM-2026-0001',
      opPeriod: 'OP-1',
      preparedBy: 'watch@cascadia-em.local',
    });

    const workflow = buildLockedGoogleDocCopyWorkflow({
      templateKind: 'SPOT_REPORT',
      documentTitle: 'Spot Report — South Snohomish Wind Storm',
      approvedBy: 'watch@cascadia-em.local',
      isExercise: false,
      rawTokens: tokens,
      config: DEFAULT_GOOGLE_WORKSPACE_CONFIG,
    });

    expect(workflow.tokens['{{MAP_SECTION_INCLUDED}}']).toBe('YES');
    expect(workflow.tokens['{{MAP_CAPTION}}']).toContain('WAZ313');
    expect(workflow.tokens['{{MAP_SOURCE}}']).toBe('National Weather Service (NWS Seattle / NOAA)');
    expect(workflow.tokens['{{REPORT_ID}}']).toBe('SPOT-20261210-1145');
    expect(workflow.preservesFormatting.logosAndSealsUntouched).toBe(true);
    expect(workflow.preservesFormatting.typography).toBe('Arial, Helvetica, sans-serif');
  });

  it('generates print-safe SVG polygon snapshots from live NWS GeoJSON alerts and supports uploaded map image/file mode', () => {
    const svgUrl = renderNwsAlertSvgDataUrl({
      id: 'nws-waz313',
      event: 'Wind Advisory',
      severity: 'Moderate',
      urgency: 'Expected',
      certainty: 'Likely',
      headline: 'Wind Advisory for Shoreline / Lynnwood / South Everett Area',
      description: 'Gusts up to 50 mph expected.',
      instruction: 'Secure outdoor objects.',
      areaDesc: 'Shoreline / Lynnwood / South Everett Area',
      senderName: 'NWS Seattle WA',
      effective: '2026-12-10T05:54:00Z',
      expires: '2026-12-10T18:00:00Z',
      alertUrl: 'https://forecast.weather.gov/showsigwx.php?warnzone=WAZ313&product1=Wind+Advisory',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-122.42, 47.76],
            [-122.25, 47.76],
            [-122.25, 47.92],
            [-122.42, 47.92],
            [-122.42, 47.76],
          ],
        ],
      },
    });
    expect(svgUrl.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(svgUrl)).toContain('<polygon');
    expect(decodeURIComponent(svgUrl)).toContain('Wind Advisory');

    const uploadedMap = {
      ...createDefaultMapAttachment(),
      enabled: true,
      attachmentMode: 'UPLOAD_IMAGE_FILE' as const,
      presetKind: 'CUSTOM_UPLOAD' as const,
      title: 'Snohomish PUD Outage Map',
      caption: 'Downloaded utility feeder outage graphic at 11:30 PT.',
      sourceAttribution: 'Snohomish PUD Outage Portal',
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      uploadedFileName: 'snopud-outages-1130.png',
      uploadedFileMime: 'image/png',
    };
    const html = buildOptionalMapSectionHtml(uploadedMap);
    expect(html).toContain('data:image/png;base64,iVBORw0KGgo=');
    expect(html).toContain('Snohomish PUD Outage Portal');

    const tokens = buildWatchReportGoogleDocTokens({
      header: sampleHeader,
      map: uploadedMap,
      entries: [],
      reportTitle: 'Incident Report — Wind Storm',
      missionNumber: 'CEM-2026-0001',
      opPeriod: 'OP-1',
      preparedBy: 'watch@cascadia-em.local',
    });
    expect(tokens.MAP_ATTACHMENT_MODE).toBe('UPLOAD_IMAGE_FILE');
    expect(tokens.MAP_UPLOADED_FILE).toBe('snopud-outages-1130.png');
    expect(tokens.MAP_IMAGE_ATTACHED).toBe('IMAGE_SNAPSHOT_ATTACHED');
  });

  it('syncs report title prefix cleanly on signal promotion while preserving custom operator edits', () => {
    expect(
      syncReportTitleForTypeSwitch(
        'Spot Report — South Snohomish Wind Storm',
        'SPOT_REPORT',
        'INCIDENT_REPORT',
        'South Snohomish Wind Storm'
      )
    ).toBe('Incident Report — South Snohomish Wind Storm');

    expect(
      syncReportTitleForTypeSwitch(
        'Spot Report — Custom Edmonds Feeder Outage',
        'SPOT_REPORT',
        'INCIDENT_REPORT',
        'Steady State Monitoring'
      )
    ).toBe('Incident Report — Custom Edmonds Feeder Outage');

    expect(
      syncReportTitleForTypeSwitch(
        'Edmonds Waterfront Special Update',
        'SPOT_REPORT',
        'INCIDENT_REPORT',
        'Steady State Monitoring'
      )
    ).toBe('Edmonds Waterfront Special Update');
  });

  it('updates an added report draft entry in place without reordering or duplicating', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      dispatchEvent: () => true,
    });
    vi.stubGlobal('CustomEvent', class {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    });

    try {
      addWatchReportDraftEntry(0, {
        id: 'entry-1',
        text: 'Winter Storm Warning by NWS Portland OR (https://forecast.weather.gov/showsigwx.php?warnzone=ORZ126)',
        source: 'NWS',
        timestamp: '2026-12-10T18:00:00Z',
        verified: true,
      });
      addWatchReportDraftEntry(0, {
        id: 'entry-2',
        text: 'Feeder outage in NW sector',
        source: 'Watch Officer Desk',
        timestamp: '2026-12-10T18:05:00Z',
        verified: true,
      });

      const initialEntries = getWatchReportDraftEntries(0);
      expect(initialEntries[1].text).toBe('Winter Storm Warning by NWS Portland OR');
      expect(initialEntries[1].url).toBe('https://forecast.weather.gov/showsigwx.php?warnzone=ORZ126');

      const updated = updateWatchReportDraftEntry(0, 'entry-1', {
        text: 'Corrected wind advisory — peak gusts 52 mph',
      });
      expect(updated).toHaveLength(2);
      expect(updated.map((e) => e.id)).toEqual(['entry-2', 'entry-1']);
      expect(updated[1].text).toBe('Corrected wind advisory — peak gusts 52 mph');
      expect(updated[1].url).toBe('https://forecast.weather.gov/showsigwx.php?warnzone=ORZ126');
      expect(getWatchReportDraftEntries(0)[1].text).toBe(
        'Corrected wind advisory — peak gusts 52 mph'
      );

      const bareExtract = splitEntryTextAndUrl(
        'Flood Warning for Mason WA https://alerts.weather.gov/cap/wwacapget.php?x=123.'
      );
      expect(bareExtract.cleanText).toBe('Flood Warning for Mason WA');
      expect(bareExtract.url).toBe('https://alerts.weather.gov/cap/wwacapget.php?x=123');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders NWS polygons over a high-DPI geographic base map with offline fallback and clean PDF styling', async () => {
    const alert = {
      id: 'nws-geo-test',
      event: 'Wind Advisory',
      severity: 'Moderate',
      urgency: 'Expected',
      certainty: 'Likely',
      headline: 'Wind Advisory for Puget Sound lowlands',
      description: 'South winds 25 to 35 mph with gusts up to 50 mph expected.',
      instruction: 'Secure outdoor objects and expect scattered limb outages.',
      areaDesc: 'Seattle and Vicinity; Tacoma Area; Edmonds / Shoreline',
      senderName: 'NWS Seattle WA',
      effective: '2026-12-10T18:00:00Z',
      expires: '2026-12-11T04:00:00Z',
      alertUrl: 'https://www.weather.gov/sew/',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [-122.45, 47.45],
            [-122.15, 47.45],
            [-122.15, 47.85],
            [-122.45, 47.85],
            [-122.45, 47.45],
          ],
        ],
      },
    };

    const svgDataUrl = renderNwsAlertSvgDataUrl(alert);
    const decodedSvg = decodeURIComponent(svgDataUrl);
    expect(decodedSvg).toContain('viewBox="0 0 1280 640"');
    expect(decodedSvg).toContain('<polyline');
    expect(decodedSvg).toContain('Seattle');
    expect(decodedSvg).toContain('<polygon');
    expect(decodedSvg).not.toContain('stroke-dasharray="4 4"');

    const rendered = await renderNwsAlertMapSnapshotDataUrl(alert);
    expect(rendered.dataUrl).toContain('data:image/svg+xml');
    expect(rendered.usedLiveTiles).toBe(false);

    expect(watchReportTemplateHtml).toContain('width: 100%;');
    expect(watchReportTemplateHtml).toContain('height: auto;');
    expect(watchReportTemplateHtml).toContain('overflow: visible;');
    expect(watchReportTemplateHtml).toContain('table-layout: fixed;');
    expect(watchReportTemplateHtml).toContain('overflow-wrap: break-word;');
  });

  it('parses local KML/GeoJSON layers and renders Local Map Library jurisdictions with response overlays', async () => {
    expect(JURISDICTION_PRESETS.map((j) => j.scopeType)).toEqual([
      'Municipal',
      'County',
      'Regional',
    ]);
    expect(RESPONSE_OVERLAY_SPECS.map((s) => s.id)).toEqual(
      expect.arrayContaining([
        'SEARCH_GRIDS_SECTORS',
        'HYDRANTS_WATER',
        'STAGING_INFRASTRUCTURE',
        'HAZARD_POLYGONS',
        'MGRS_USNG_GRID',
      ])
    );

    const kmlSample = `<?xml version="1.0" encoding="UTF-8"?>
      <kml xmlns="http://www.opengis.net/kml/2.2">
        <Document>
          <Placemark>
            <name>Evacuation Sector Alpha</name>
            <Polygon><outerBoundaryIs><LinearRing><coordinates>
              -122.39,47.80,0 -122.34,47.80,0 -122.34,47.83,0 -122.39,47.83,0 -122.39,47.80,0
            </coordinates></LinearRing></outerBoundaryIs></Polygon>
          </Placemark>
          <Placemark>
            <name>Hydrant Westgate</name>
            <Point><coordinates>-122.371,47.805,0</coordinates></Point>
          </Placemark>
        </Document>
      </kml>`;
    const kmlFeatures = parseLocalKml(kmlSample);
    expect(kmlFeatures).toHaveLength(2);
    expect(kmlFeatures[0].geometryType).toBe('Polygon');
    expect(kmlFeatures[1].geometryType).toBe('Point');
    expect(kmlFeatures[1].category).toBe('HYDRANT');

    const geoJsonSample = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Mobile Staging ICP', category: 'staging' },
          geometry: { type: 'Point', coordinates: [-122.35, 47.81] },
        },
      ],
    });
    const gjFeatures = parseLocalGeoJson(geoJsonSample);
    expect(gjFeatures).toHaveLength(1);
    expect(gjFeatures[0].category).toBe('STAGING');

    const svgUrl = renderLocalLibrarySvgDataUrl({
      jurisdictionId: 'MUNICIPAL_EDMONDS_SHORELINE',
      activeOverlays: [
        'SEARCH_GRIDS_SECTORS',
        'HYDRANTS_WATER',
        'STAGING_INFRASTRUCTURE',
        'HAZARD_POLYGONS',
        'MGRS_USNG_GRID',
      ],
      customVectorFeatures: [...kmlFeatures, ...gjFeatures],
    });
    const decoded = decodeURIComponent(svgUrl);
    expect(decoded).toContain('SECTOR A1');
    expect(decoded).toContain('10T ET');
    expect(decoded).toContain('H-101');
    expect(decoded).toContain('EOC');
    expect(decoded).toContain('Mobile Staging ICP');

    const asyncSnap = await renderLocalLibraryMapSnapshotDataUrl({
      jurisdictionId: 'COUNTY_SNOHOMISH_KING',
      activeOverlays: ['SEARCH_GRIDS_SECTORS', 'MGRS_USNG_GRID'],
    });
    expect(asyncSnap.dataUrl).toContain('data:image/svg+xml');
    expect(asyncSnap.baseSourceLabel).toBe('Offline Vector PNW Base');
  });

  it('formats report titles as [REPORT TYPE]: [SUBJECT] - [YYYY-MM-DD] [[URGENCY]] and verifies print polish', () => {
    expect(REPORT_URGENCY_TAGS).toEqual([
      'INFORMATION ONLY',
      'INCIDENT MONITORING',
      'ACTION REQUIRED',
      'IMMEDIATE LIFE SAFETY',
      'EOC ACTIVATION',
    ]);
    expect(REPORT_URGENCY_TAGS).not.toContain('ROUTINE / INFORMATIONAL');
    expect(REPORT_URGENCY_GROUPS).toEqual([
      ['INFORMATION ONLY'],
      ['INCIDENT MONITORING'],
      ['ACTION REQUIRED', 'IMMEDIATE LIFE SAFETY'],
      ['EOC ACTIVATION'],
    ]);

    const formatted = formatWatchReportTitle({
      reportType: 'SPOT_REPORT',
      subject: 'Wind Storm',
      dateIso: '2026-12-10T18:00:00Z',
      urgencyTag: 'INCIDENT MONITORING',
    });
    expect(formatted).toBe('SPOT REPORT: WIND STORM - 2026-12-10 [INCIDENT MONITORING]');

    const switched = syncReportTitleForTypeSwitch(
      formatted,
      'SPOT_REPORT',
      'INCIDENT_REPORT',
      'Wind Storm'
    );
    expect(switched).toBe('INCIDENT REPORT: WIND STORM - 2026-12-10 [INCIDENT MONITORING]');

    const updatedUrgency = syncReportTitleUrgencyAndDate(
      switched,
      'INCIDENT_REPORT',
      'Wind Storm',
      '2026-12-11T09:00:00Z',
      'EOC ACTIVATION'
    );
    expect(updatedUrgency).toBe('INCIDENT REPORT: WIND STORM - 2026-12-11 [EOC ACTIVATION]');

    // Print margins, POC footer cleanup, and row break rules
    expect(watchReportTemplateHtml).toContain('margin: 0.7in 0.65in;');
    expect(watchReportTemplateHtml).toContain('POC: <strong>{{BRAND_AUTHORITY}}</strong>');
    expect(watchReportTemplateHtml).not.toContain('Principal Authority:');
    expect(watchReportTemplateHtml).not.toContain('{{BRAND_FRAMEWORK}}');
    expect(watchReportTemplateHtml).toContain('break-inside: avoid;');
  });

  it('deduplicates embedded or repeated date stamps, enforces single-line title/subject, and fits header emblem cleanly', () => {
    expect(stripDateStampsFromSubject('Wind Storm - 2026-12-10')).toBe('Wind Storm');
    expect(stripDateStampsFromSubject('2026-12-10 Wind Storm (12/10/2026)')).toBe('Wind Storm');
    expect(stripDateStampsFromSubject('Wind Storm - 2026-12-10-2026-12-10')).toBe('Wind Storm');

    expect(
      formatWatchReportTitle({
        reportType: 'SPOT_REPORT',
        subject: 'Wind Storm - 2026-12-10',
        dateIso: '2026-12-10T18:00:00Z',
        urgencyTag: 'INCIDENT MONITORING',
      })
    ).toBe('SPOT REPORT: WIND STORM - 2026-12-10 [INCIDENT MONITORING]');

    expect(
      formatWatchReportTitle({
        reportType: 'SPOT_REPORT',
        subject: '2026-12-10 Wind Storm\n2026-12-10-2026-12-10',
        dateIso: '2026-12-10',
        urgencyTag: 'ACTION REQUIRED',
      })
    ).toBe('SPOT REPORT: WIND STORM - 2026-12-10 [ACTION REQUIRED]');

    expect(
      deduplicateTitleDateStamp(
        'SPOT REPORT: WIND STORM - 2026-12-10-2026-12-10\n[INCIDENT MONITORING]'
      )
    ).toBe('SPOT REPORT: WIND STORM - 2026-12-10 [INCIDENT MONITORING]');

    expect(
      syncReportTitleUrgencyAndDate(
        'SPOT REPORT: WIND STORM - 2026-12-10-2026-12-10 [INCIDENT MONITORING]',
        'SPOT_REPORT',
        'Wind Storm - 2026-12-10',
        '2026-12-10T18:00:00Z',
        'EOC ACTIVATION'
      )
    ).toBe('SPOT REPORT: WIND STORM - 2026-12-10 [EOC ACTIVATION]');

    const tokens = buildWatchReportGoogleDocTokens({
      header: sampleHeader,
      map: createDefaultMapAttachment(),
      entries: [],
      reportTitle: 'SPOT REPORT: WIND STORM - 2026-12-10-2026-12-10 [INCIDENT MONITORING]',
      missionNumber: 'CEM-2026-0001',
      opPeriod: 'OP-1',
      preparedBy: 'watch@cascadia-em.local',
    });
    expect(tokens.REPORT_TITLE).toBe('SPOT REPORT: WIND STORM - 2026-12-10 [INCIDENT MONITORING]');

    // Consolidated header title row and unclipped emblem container on page 1
    expect(watchReportTemplateHtml).toContain('white-space: nowrap;');
    expect(watchReportTemplateHtml).toContain('class="header-title-row"');
    expect(watchReportTemplateHtml).toContain('width: 76px;');
    expect(watchReportTemplateHtml).toContain('width: 60px;');
    expect(watchReportTemplateHtml).toContain('max-width: 60px;');
  });

  it('supports all four report types (SR, IR, DSAR, IOR) with clean single-line deduplicated titles and IDs', () => {
    expect(WATCH_REPORT_LABELS.SPOT_REPORT.abbr).toBe('SR');
    expect(WATCH_REPORT_LABELS.INCIDENT_REPORT.abbr).toBe('IR');
    expect(WATCH_REPORT_LABELS.DAILY_SA_REPORT.abbr).toBe('DSAR');
    expect(WATCH_REPORT_LABELS.INITIAL_OPERATING_REPORT.abbr).toBe('IOR');

    expect(generateWatchReportId('INITIAL_OPERATING_REPORT')).toMatch(/^IOR-\d{8}-\d{4}$/);

    const iorTitle = formatWatchReportTitle({
      reportType: 'INITIAL_OPERATING_REPORT',
      subject: 'Cascadia Wind Storm - 2026-12-10',
      dateIso: '2026-12-10T18:00:00Z',
      urgencyTag: 'EOC ACTIVATION',
    });
    expect(iorTitle).toBe(
      'INITIAL OPERATING REPORT: CASCADIA WIND STORM - 2026-12-10 [EOC ACTIVATION]'
    );

    // Generic steady-state "Cascadia Watch Center" never leaks into header hazard title
    expect(
      resolveDefaultReportHazardTitle('Cascadia Watch Center', 'SPOT_REPORT', [
        { text: 'WINTER WEATHER ADVISORY (King County) — Snow above 1500 ft' },
      ])
    ).toBe('WINTER WEATHER ADVISORY');
    expect(
      resolveDefaultReportHazardTitle('Cascadia Watch Center', 'SPOT_REPORT', [])
    ).toBe('Spot Report');
    expect(
      resolveDefaultReportHazardTitle('Cascadia Watch Center', 'DAILY_SA_REPORT', [])
    ).toBe('Daily Situational Awareness Report');
    expect(
      resolveDefaultReportHazardTitle('WIND STORM | 2026-12-10', 'SPOT_REPORT', [])
    ).toBe('WIND STORM');

    const switchedToDsar = syncReportTitleForTypeSwitch(
      iorTitle,
      'INITIAL_OPERATING_REPORT',
      'DAILY_SA_REPORT',
      'Cascadia Wind Storm'
    );
    expect(switchedToDsar).toBe(
      'DAILY SITUATIONAL AWARENESS REPORT: CASCADIA WIND STORM - 2026-12-10 [EOC ACTIVATION]'
    );
  });
});
