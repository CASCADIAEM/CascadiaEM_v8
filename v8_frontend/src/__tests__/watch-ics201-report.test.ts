import { describe, expect, it } from 'vitest';
import {
  buildIcs201BriefingSectionHtml,
  buildOptionalMapSectionHtml,
  buildWatchReportGoogleDocTokens,
  createDefaultMapAttachment,
  generateWatchReportId,
  renderNwsAlertSvgDataUrl,
  REPORT_MAP_PRESETS,
  syncReportTitleForTypeSwitch,
  type Ics201BriefingHeader,
} from '../modules/watchOfficer/ics201ReportModel';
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
});
