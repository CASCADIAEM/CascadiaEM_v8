import { describe, expect, it } from 'vitest';
import {
  resolveReportBranding,
  type ClientBrandingProfile,
} from '../config/clientBrandingStore';
import {
  createDefaultMapAttachment,
  type Ics201BriefingHeader,
} from '../modules/watchOfficer/ics201ReportModel';
import {
  buildCombinationReportPackage,
  buildFormattedEmailReport,
  buildPdfPrintReportHtml,
  buildWebAppPushPayload,
  createDefaultReportSchemaData,
  extractStructuredReportSections,
  formatSpotSequenceBadge,
  type WatchReportPackageInput,
} from '../modules/watchOfficer/reportOutputTemplates';
import watchReportTemplateHtml from '../modules/watchOfficer/templates/watch-report.html?raw';

function makeBaseInput(overrides: Partial<WatchReportPackageInput> = {}): WatchReportPackageInput {
  const header: Ics201BriefingHeader = {
    incidentEventName: 'Wind Storm - 2026-12-10',
    reportType: overrides.reportType || 'SPOT_REPORT',
    reportId: 'SPOT-20261210-1745',
    dateTimeIso: '2026-12-10T17:45:00.000Z',
    locationArea: 'Edmonds / South Snohomish County (98026)',
    currentSituationAndImpacts: 'Sustained gusts to 50 mph affecting coastal feeders.',
    initialActionsAndStatus: 'Utility liaison notified; standby crews alerted.',
    factsVerified: true,
  };

  return {
    reportType: 'SPOT_REPORT',
    reportTitle: 'SPOT REPORT: WIND STORM - 2026-12-10-2026-12-10 [INCIDENT MONITORING]',
    urgencyTag: 'INCIDENT MONITORING',
    missionName: 'Wind Storm - 2026-12-10',
    missionNumber: 'CEM-2026-0001',
    opPeriod: 'OP-1',
    preparedBy: 'Michael Fearnehough',
    isExerciseMode: false,
    header,
    schema: createDefaultReportSchemaData('Level 3 — Monitoring'),
    map: createDefaultMapAttachment(),
    entries: [
      {
        id: 'e-1',
        text: 'Wind Advisory for Shoreline / Edmonds (https://forecast.weather.gov/showsigwx.php?warnzone=WAZ313) [Source Link]',
        source: 'NWS Seattle WA',
        timestamp: '2026-12-10T17:30:00.000Z',
        verified: true,
        url: 'https://forecast.weather.gov/showsigwx.php?warnzone=WAZ313',
      },
    ],
    ...overrides,
  };
}

describe('Report Type Schemas (SR / IR / IOR / DSAR), Client Branding & Multi-Format Outputs', () => {
  it('supports distinct NIMS-aligned schemas for SR, standalone IR (ICS-201/202/203), IOR, and DSAR', () => {
    const schema = createDefaultReportSchemaData('Level 2 — Partial Activation');
    schema.spot = {
      sequenceNumber: 2,
      effectiveWindow: '2026-12-10 14:00–22:00 PT',
      briefingSummary: 'Coastal wind gusts peaking at 52 mph along Edmonds waterfront.',
      knownAndProjectedImpacts: '1,400 customers without power; minor tree debris on SR-104.',
      potentialActions: 'Advise residents to avoid downed lines; pre-stage shelter generator.',
    };
    const sr = extractStructuredReportSections(makeBaseInput({ reportType: 'SPOT_REPORT', schema }));
    expect(formatSpotSequenceBadge(2)).toBe('SR #02');
    expect(sr.sectionTitle).toContain('SR #02');
    expect(sr.blocks.flatMap((b) => b.items).map((i) => i.label)).toEqual(
      expect.arrayContaining([
        'Briefing Summary / Current Situation',
        'Timing / Effective Window',
        'Known & Projected Impacts',
        'Potential Actions / Protective Measures',
      ])
    );

    const ir = extractStructuredReportSections(
      makeBaseInput({ reportType: 'INCIDENT_REPORT', schema })
    );
    expect(ir.sectionTitle).toContain('Standalone Operational Action Summary');
    expect(ir.blocks.flatMap((b) => b.items).map((i) => i.label)).toEqual(
      expect.arrayContaining([
        'Team Standby / Activation',
        'Facility & Resource Activation / Staging',
        'Reporting & Staging Timelines',
        'Operational Objectives (ICS-202)',
        'Safety Message (ICS-202)',
        'Organization & Supervisory Assignments (ICS-203)',
        'Planning / Resource References (IAP Input)',
      ])
    );

    const ior = extractStructuredReportSections(
      makeBaseInput({ reportType: 'INITIAL_OPERATING_REPORT', schema })
    );
    expect(ior.blocks.flatMap((b) => b.items).map((i) => i.label)).toEqual(
      expect.arrayContaining([
        'Activation Level / Posture',
        'Activated Teams / Personnel / Roles',
        'Reporting Location, Date & Time',
        'Operational Assignments',
        'Safety Message',
        'Weather & Environmental Conditions',
      ])
    );

    const dsar = extractStructuredReportSections(
      makeBaseInput({ reportType: 'DAILY_SA_REPORT', schema })
    );
    expect(dsar.blocks.flatMap((b) => b.items).map((i) => i.label)).toEqual(
      expect.arrayContaining([
        'Operational Period Context',
        'Active Monitoring & Response Summary',
        'Weather, Seismic & Infrastructure Outlook',
        'Watch Turnover & Next Period Priorities',
      ])
    );
  });

  it('resolves Cascadia Direct, Client Self-Managed, and Cascadia On Behalf Of Client branding cleanly', () => {
    const direct = resolveReportBranding({ operatingMode: 'CASCADIA_DIRECT' });
    expect(direct.headerOrganization).toBe('Cascadia Emergency Management, LLC');
    expect(direct.operatingAuthorityLine).toBe('');
    expect(direct.poc).toBe('Michael B. Fearnehough, Chief');
    expect(direct.copyright).toBe('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');

    const selfManaged = resolveReportBranding({
      operatingMode: 'CLIENT_SELF_MANAGED',
      clientOrganization: 'Snohomish County DEM',
      clientLogoDataUrl: 'data:image/png;base64,CLIENTLOGO',
      clientWebsite: 'www.snohomishcountywa.gov',
      clientEmail: 'dem@snoco.org',
      clientPoc: 'Duty DEM Director',
      clientCopyright: '© 2026 Snohomish County DEM.',
    } satisfies Partial<ClientBrandingProfile>);
    expect(selfManaged.headerOrganization).toBe('Snohomish County DEM');
    expect(selfManaged.logoPath).toBe('data:image/png;base64,CLIENTLOGO');
    expect(selfManaged.operatingAuthorityLine).toBe('');
    expect(selfManaged.poc).toBe('Duty DEM Director');

    const onBehalf = resolveReportBranding({
      operatingMode: 'CASCADIA_ON_BEHALF_OF_CLIENT',
      clientOrganization: 'City of Edmonds, WA — Office of Emergency Management',
      clientShortName: 'City of Edmonds, WA',
      clientWebsite: 'www.edmondswa.gov',
      clientEmail: 'watchcenter@cascadia-em.com',
      clientPoc: 'Michael B. Fearnehough, Chief',
      operatingCenterName: 'Cascadia Watch Center',
    });
    expect(onBehalf.headerOrganization).toBe(
      'City of Edmonds, WA — Office of Emergency Management'
    );
    expect(onBehalf.isOnBehalfOf).toBe(true);
    expect(onBehalf.operatingAuthorityLine).toBe(
      'Issued by Cascadia Watch Center on behalf of City of Edmonds, WA'
    );
    expect(onBehalf.copyright).toContain(
      '© 2026 Cascadia Emergency Management, LLC. All rights reserved.'
    );
  });

  it('generates clean Formatted Email, Web App Push, PDF Print, and Combination outputs with zero raw URLs or unpopulated tokens', () => {
    const onBehalfBranding = resolveReportBranding({
      operatingMode: 'CASCADIA_ON_BEHALF_OF_CLIENT',
      clientOrganization: 'City of Edmonds, WA — Office of Emergency Management',
      clientShortName: 'City of Edmonds, WA',
      operatingCenterName: 'Cascadia Watch Center',
    });

    const mapOn = {
      ...createDefaultMapAttachment(),
      enabled: true,
      title: 'Edmonds Wind Advisory Polygon',
      caption: 'Active wind advisory zone for South Snohomish.',
      sourceAttribution: 'NWS Seattle WA',
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    };

    const input = makeBaseInput({
      branding: onBehalfBranding,
      map: mapOn,
    });

    // 1. Formatted Email
    const email = buildFormattedEmailReport(input);
    expect(email.subject).toBe(
      'SPOT REPORT: WIND STORM | EDMONDS | 0945 HRS PST | 2026-12-10 [INCIDENT MONITORING]'
    );
    expect(email.subject).not.toContain('2026-12-10-2026-12-10');
    expect(email.subject).not.toContain('98026');
    expect(email.subject).not.toContain('South Snohomish');
    expect(email.htmlBody).toContain('SPOT REPORT');
    expect(email.htmlBody).toContain('2026-12-10 09:45 PST');
    expect(email.htmlBody).toContain('City of Edmonds, WA — Office of Emergency Management');
    expect(email.htmlBody).toContain('Issued by Cascadia Watch Center on behalf of City of Edmonds, WA');
    expect(email.htmlBody).toContain('white-space:nowrap');
    expect(email.htmlBody).not.toContain('https://forecast.weather.gov');
    expect(email.htmlBody).not.toContain('[Source Link]');
    expect(email.htmlBody).not.toMatch(/\{\{[A-Z0-9_]+\}\}/);
    expect(email.plainTextBody).toContain(email.subject);
    expect(email.plainTextBody).not.toContain('https://forecast.weather.gov');

    // 2. Web App Push Notification
    const push = buildWebAppPushPayload(input);
    expect(push.title).toBe(
      'SPOT REPORT: WIND STORM | EDMONDS | 0945 HRS PST | 2026-12-10 [INCIDENT MONITORING]'
    );
    expect(push.reportAbbr).toBe('SR');
    expect(push.urgencyTag).toBe('INCIDENT MONITORING');
    expect(push.organization).toBe('City of Edmonds, WA — Office of Emergency Management');
    expect(push.operatingAuthority).toContain('on behalf of City of Edmonds, WA');
    expect(push.actionHref).toContain('SPOT-20261210-1745');

    // 3. PDF Print Report
    const pdfHtml = buildPdfPrintReportHtml(input, watchReportTemplateHtml);
    expect(pdfHtml).toContain('class="report-type-hero">SPOT REPORT</div>');
    expect(pdfHtml).toContain('<h1>WIND STORM</h1>');
    expect(pdfHtml).toContain('2026-12-10 09:45 PST');
    expect(pdfHtml).toContain('class="header-urgency-badge"');
    expect(pdfHtml).toContain('INCIDENT MONITORING');
    expect(pdfHtml).toContain('City of Edmonds, WA — Office of Emergency Management');
    expect(pdfHtml).toContain('Issued by Cascadia Watch Center on behalf of City of Edmonds, WA');
    expect(pdfHtml).toContain('POC: <strong>Michael B. Fearnehough, Chief</strong>');
    expect(pdfHtml).not.toContain('FEMA NIMS Interoperability Compliant');
    expect(pdfHtml).not.toContain('https://forecast.weather.gov');
    expect(pdfHtml).not.toContain('[Source Link]');
    expect(pdfHtml).not.toMatch(/\{\{[A-Z0-9_]+\}\}/);

    // 4. Combination Report Package
    const combo = buildCombinationReportPackage(input, watchReportTemplateHtml);
    expect(combo.subject).toBe(
      'SPOT REPORT: WIND STORM | EDMONDS | 0945 HRS PST | 2026-12-10 [INCIDENT MONITORING]'
    );
    expect(combo.pdfHtml).toContain('Alert / Push Notification Summary');
    expect(combo.pdfHtml).toContain('Email Distribution Subject Line');
    expect(combo.pdfHtml).toContain('data:image/png;base64,iVBORw0KGgo=');
    expect(combo.pdfHtml).not.toMatch(/\{\{[A-Z0-9_]+\}\}/);
  });
});
