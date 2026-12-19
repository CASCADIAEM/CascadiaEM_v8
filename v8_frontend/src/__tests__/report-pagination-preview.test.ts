import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createIconDrivenDefaultLifelines } from '../modules/watchOfficer/femaLifelinesModel';
import {
  createDefaultMapAttachment,
  extractAssembledTitleSubject,
  extractSubjectJurisdiction,
  formatIncidentIdentifier,
  formatReportDateTime24h,
} from '../modules/watchOfficer/ics201ReportModel';
import {
  buildFormattedEmailReport,
  buildPaginatedPdfPrintReport,
  createDefaultReportSchemaData,
  resolveCleanReportSubject,
  type WatchReportPackageInput,
} from '../modules/watchOfficer/reportOutputTemplates';
import {
  createFallbackSevenDayForecast,
  lookupLocalCityOrZip,
} from '../modules/watchOfficer/sevenDayForecastModel';
import {
  formatSubjectJurisdictionUpper,
  matchPugetSoundJurisdiction,
  PUGET_SOUND_JURISDICTION_GROUPS,
} from '../modules/watchOfficer/pugetSoundJurisdictions';
import watchReportTemplateHtml from '../modules/watchOfficer/templates/watch-report.html?raw';

function createBasePackage(overrides: Partial<WatchReportPackageInput> = {}): WatchReportPackageInput {
  return {
    reportType: 'SPOT_REPORT',
    reportTitle: 'SR: Puget Sound Wind Storm - 2026-12-12 [INCIDENT MONITORING]',
    urgencyTag: 'INCIDENT MONITORING',
    missionName: 'Puget Sound Wind Storm',
    missionNumber: 'CEM-2026-014',
    opPeriod: 'OP-1',
    preparedBy: 'Duty Watch Officer',
    isExerciseMode: false,
    header: {
      incidentEventName: 'Puget Sound Wind Storm',
      reportType: 'SPOT_REPORT',
      reportId: 'SR-20261212-01',
      dateTimeIso: '2026-12-12T19:00:00.000Z',
      locationArea: 'Edmonds / South Snohomish County (98026)',
      currentSituationAndImpacts: 'Monitoring southerly gusts along Puget Sound corridors.',
      initialActionsAndStatus: 'Coordinating with Snohomish PUD and WSDOT.',
      factsVerified: true,
      recordProvenance: 'Human-Verified',
    },
    schema: createDefaultReportSchemaData('Level 4 — Steady State'),
    map: createDefaultMapAttachment(),
    entries: [],
    ...overrides,
  };
}

describe('Paginated Document Preview & Print Parity Engine', () => {
  it('renders a compact report as a single Letter page sheet with Page 1 of 1 footer and no page divider', () => {
    const result = buildPaginatedPdfPrintReport(createBasePackage(), watchReportTemplateHtml);

    expect(result.pageCount).toBe(1);
    expect(result.pages).toHaveLength(1);
    expect(result.html).toContain('data-paginated-document="true"');
    expect(result.html).toContain('data-page-number="1" data-total-pages="1"');
    expect(result.html).toContain('Page 1 of 1');
    expect(result.html).not.toContain('class="report-page-divider"');
    expect(result.html).toContain('data-locked-slot="agency-seal"');
    expect(result.html).toContain('data-locked-slot="cem-footer"');
  });

  it('paginates long operational entry tables cleanly across multiple sheets with repeated <thead> headers and intact atomic blocks', () => {
    const manyEntries = Array.from({ length: 22 }, (_, idx) => ({
      id: `entry-${idx + 1}`,
      timestamp: `2026-12-12T18:${String(idx % 60).padStart(2, '0')}:00.000Z`,
      text: `Operational Update #${idx + 1}: Field inspection along corridor segment ${idx + 1} verified utility pole clearance, storm drain capacity, and unobstructed emergency access routes.`,
      source: `Field Unit ${idx + 1}`,
      verified: idx % 4 !== 0,
      sourceType: 'Human-Verified' as const,
    }));

    const result = buildPaginatedPdfPrintReport(
      createBasePackage({
        isExerciseMode: true,
        femaLifelines: createIconDrivenDefaultLifelines(),
        sevenDayForecast: createFallbackSevenDayForecast(
          'Edmonds, WA',
          true,
          new Date('2026-12-12T19:00:00Z')
        ),
        entries: manyEntries,
      }),
      watchReportTemplateHtml
    );

    expect(result.pageCount).toBeGreaterThanOrEqual(2);
    expect(result.pages).toHaveLength(result.pageCount);
    expect(result.html).toContain('EXERCISE REPORT — DRILL DATA ONLY');
    expect(result.html).toContain(`data-page-count="${result.pageCount}"`);
    expect(result.html).toContain(`Page 1 of ${result.pageCount}`);
    expect(result.html).toContain(`Page ${result.pageCount} of ${result.pageCount}`);
    expect(result.html).toContain('class="report-page-divider"');

    // Atomic compact blocks remain protected from awkward mid-block splits
    expect(result.html).toContain('class="report-atomic-block"');
    expect(result.html).toContain('FEMA Community Lifelines');
    expect(result.html).toContain('7-Day Weather Forecast — Edmonds, WA');

    // Entry table splits cleanly between rows and repeats <thead> headers on continuation pages
    expect(result.html).toContain('Operational Report Entries (22)');
    expect(result.html).toContain('Operational Report Entries (Continued — 22 Total)');
    const theadMatches = result.html.match(/<thead>/g) || [];
    expect(theadMatches.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces @media print page-break parity, WCAG navigation controls, and safety guardrails', () => {
    const panelSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/WatchReportsPanel.tsx'),
      'utf8'
    );
    const engineSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/reportPaginationEngine.ts'),
      'utf8'
    );

    for (const src of [panelSrc, engineSrc]) {
      expect(src).not.toMatch(/\b(alert|confirm)\s*\(/);
      expect(src).not.toMatch(/\bsetInterval\s*\(/);
      expect(src).not.toMatch(/corsproxy|allorigins|codetabs/i);
    }

    expect(engineSrc).not.toMatch(/\btactical\b/i);
    expect(panelSrc).toContain('Paginated report preview navigation');
    expect(panelSrc).toContain('Jump to previous report page');
    expect(panelSrc).toContain('Jump to next report page');
    expect(panelSrc).toContain('Page {activePreviewPage} of {paginatedReport.pageCount}');
    expect(panelSrc).toContain('subscribeEocBroadcast');
    expect(panelSrc).toContain('unsubscribe()');

    expect(watchReportTemplateHtml).toContain('.report-page:not(:last-child)');
    expect(watchReportTemplateHtml).toContain('break-after: page;');
    expect(watchReportTemplateHtml).toContain('.report-page-divider');
    expect(watchReportTemplateHtml).toContain('display: table-header-group;');
  });

  it('consolidates the upper header with Report Type, upper-right urgency badge, prominent Hazard Alert Title, and Report ID | Date / Time while keeping org attribution and Prepared By in the footer', () => {
    const pkg = createBasePackage({
      preparedBy: 'Duty Watch Officer — Shift A',
    });
    const result = buildPaginatedPdfPrintReport(pkg, watchReportTemplateHtml);

    const headerMatch = result.html.match(/<header\s+class="doc-header"[\s\S]*?<\/header>/i);
    const footerMatch = result.html.match(/<footer\s+class="doc-footer"[\s\S]*?<\/footer>/i);
    expect(headerMatch).not.toBeNull();
    expect(footerMatch).not.toBeNull();

    const headerHtml = headerMatch![0];
    const footerHtml = footerMatch![0];

    expect(headerHtml).not.toContain('SPOT REPORT (SR)');
    expect(headerHtml).not.toContain('Spot Report (SR)');
    expect(headerHtml).not.toContain('Cascadia Emergency Management, LLC</div>');
    expect(headerHtml).not.toContain('Incident / Event:');
    expect(headerHtml).not.toContain('Location / Area:');
    expect(headerHtml).not.toContain('Prepared By:');
    expect(headerHtml).toContain('class="header-title-row"');
    expect(headerHtml).toContain('class="report-type-hero">SPOT REPORT</div>');
    expect(headerHtml).toContain('class="header-urgency-badge"');
    expect(headerHtml).toContain('INCIDENT MONITORING');
    expect(headerHtml).toContain('<h1>Puget Sound Wind Storm</h1>');
    expect(headerHtml).toContain('class="header-incident-line"');
    expect(headerHtml).toContain('<strong>Report ID:</strong>');
    expect(headerHtml).toContain('class="header-meta-divider"');
    expect(headerHtml).toContain('<strong>Date / Time:</strong>');
    expect(headerHtml.indexOf('header-urgency-badge')).toBeLessThan(headerHtml.indexOf('<h1>'));
    expect(headerHtml.indexOf('<h1>')).toBeLessThan(headerHtml.indexOf('header-incident-line'));

    expect(footerHtml).toContain('<strong>Prepared By:</strong> Duty Watch Officer — Shift A');
    expect(footerHtml).toContain('Cascadia Emergency Management, LLC');
    expect(footerHtml).toContain('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');

    // Formatted email also mirrors consolidated header and places org + Prepared By in the footer
    const email = buildFormattedEmailReport(pkg);
    expect(email.htmlBody).not.toContain('Spot Report (SR)');
    expect(email.htmlBody).not.toContain('Incident / Event:');
    expect(email.htmlBody).toContain('Report ID:');
    expect(email.htmlBody).toContain('Date / Time:');
    expect(email.plainTextBody).toContain('Report ID:');
    expect(email.plainTextBody).toContain('| Date / Time:');
    expect(email.plainTextBody.indexOf('Prepared By: Duty Watch Officer — Shift A')).toBeGreaterThan(
      email.plainTextBody.indexOf('OPERATIONAL REPORT ENTRIES')
    );
  });

  it('orders FEMA Community Lifelines as Item 1 ahead of SUMMARY, removes Op Period and Sequence labels, and renders a single-paragraph Watch Officer or AI summary with attribution and [UNCONFIRMED] tagging', () => {
    const pkg = createBasePackage({
      femaLifelines: createIconDrivenDefaultLifelines(),
      executiveSummary:
        'Line one of Watch Officer summary.\n\nLine two confirming utility liaisons are monitoring coastal gusts.',
      executiveSummarySource: 'Watch Officer Desk (AI-Assisted)',
      header: {
        ...createBasePackage().header,
        factsVerified: false,
        recordProvenance: 'AI-Drafted',
      },
    });

    const result = buildPaginatedPdfPrintReport(pkg, watchReportTemplateHtml);
    const lifelinesPos = result.html.indexOf('1. FEMA Community Lifelines');
    const summaryPos = result.html.indexOf('2. SUMMARY');

    expect(lifelinesPos).toBeGreaterThan(-1);
    expect(summaryPos).toBeGreaterThan(lifelinesPos);

    // No Op Period or Sequence SR #01 labels in rendered report
    expect(result.html).not.toContain('Op Period:');
    expect(result.html).not.toContain('Sequence:');
    expect(result.html).not.toContain('SR #01');

    // Single-paragraph summary with [UNCONFIRMED] tagging and no provenance/source/updated footer clutter
    expect(result.html).toContain('class="executive-summary-box');
    expect(result.html).toContain(
      '[UNCONFIRMED] Line one of Watch Officer summary. Line two confirming utility liaisons are monitoring coastal gusts.'
    );
    expect(result.html).not.toContain('executive-summary-meta');
    expect(result.html).not.toContain('AI-DRAFTED SUMMARY');
    expect(result.html).not.toContain('WATCH OFFICER SUMMARY');
    expect(result.html).not.toContain('<strong>Updated:</strong>');

    // Formatted email preserves same Item 1 Lifelines -> Item 2 SUMMARY order without Op Period
    const email = buildFormattedEmailReport(pkg);
    expect(email.htmlBody.indexOf('1. FEMA Community Lifelines')).toBeLessThan(
      email.htmlBody.indexOf('2. SUMMARY')
    );
    expect(email.htmlBody).not.toContain('Op Period:');
    expect(email.plainTextBody.indexOf('1. FEMA COMMUNITY LIFELINES')).toBeLessThan(
      email.plainTextBody.indexOf('2. SUMMARY')
    );
    expect(email.plainTextBody).not.toContain('Op Period:');
    expect(email.plainTextBody).toContain('[UNCONFIRMED] Line one of Watch Officer summary.');
  });

  it('formats 24-hour date/time with explicit cross-country time zones (PT/ET/UTC), {hazard}-{HHMM}{TZ}-{YYYYMMDD}[-UPD#] IDs, and combined email subjects', () => {
    expect(
      formatReportDateTime24h('2026-12-12T19:29:00-08:00', 'America/Los_Angeles')
    ).toBe('2026-12-12 19:29 PST');

    expect(
      formatReportDateTime24h('2026-12-12T19:29:00-08:00', 'America/New_York')
    ).toBe('2026-12-12 22:29 EST');

    expect(formatReportDateTime24h('2026-12-12T19:29:00-08:00', 'UTC')).toBe(
      '2026-12-13 03:29 UTC'
    );

    expect(
      formatIncidentIdentifier({
        hazard: 'Wind Storm',
        dateTimeIso: '2026-12-12T19:29:00-08:00',
        timeZone: 'America/Los_Angeles',
      })
    ).toBe('261212-WX-01');

    expect(
      formatIncidentIdentifier({
        hazard: 'Wind Storm | Coastal',
        dateTimeIso: '2026-12-12T19:29:00-08:00',
        timeZone: 'America/New_York',
        updateNumber: 1,
      })
    ).toBe('261212-WX-02');

    expect(
      formatIncidentIdentifier({
        hazard: 'M4.2 Earthquake — Edmonds',
        dateTimeIso: '2026-12-13T15:30:00-08:00',
        timeZone: 'America/Los_Angeles',
      })
    ).toBe('261213-EQ-01');

    expect(
      formatIncidentIdentifier({
        hazard: 'Tsunami Warning',
        dateTimeIso: '2026-12-13T15:30:00-08:00',
        timeZone: 'America/Los_Angeles',
        updateNumber: 2,
      })
    ).toBe('261213-TSU-03');

    expect(extractAssembledTitleSubject('Puget Sound Feeder Outages')).toBe(
      'Puget Sound Feeder Outages'
    );
    expect(
      extractAssembledTitleSubject('SPOT REPORT: Puget Sound Feeder Outages - 2026-12-12 [ACTION REQUIRED]')
    ).toBe('Puget Sound Feeder Outages');

    const incidentId = formatIncidentIdentifier({
      hazard: 'Wind Storm',
      dateTimeIso: '2026-12-12T19:29:00-08:00',
      timeZone: 'America/New_York',
      updateNumber: 1,
    });
    const pkg = createBasePackage({
      reportType: 'INCIDENT_REPORT',
      reportTitle: 'Coastal Feeder Outages',
      urgencyTag: 'ACTION REQUIRED',
      timeZone: 'America/New_York',
      header: {
        ...createBasePackage().header,
        reportType: 'INCIDENT_REPORT',
        dateTimeIso: '2026-12-12T19:29:00-08:00',
        reportId: incidentId,
      },
    });

    const pdf = buildPaginatedPdfPrintReport(pkg, watchReportTemplateHtml);
    expect(pdf.html).toContain('class="report-type-hero">INCIDENT REPORT</div>');
    expect(pdf.html).toContain('<h1>Coastal Feeder Outages</h1>');
    expect(pdf.html).toContain('<strong>Date / Time:</strong> 2026-12-12 22:29 EST');
    expect(pdf.html).toContain(`<strong>Report ID:</strong> ${incidentId}`);
    expect(pdf.html).toContain('ACTION REQUIRED');
    expect(pdf.html).not.toMatch(/\b(AM|PM)\b/);

    const email = buildFormattedEmailReport(pkg);
    expect(email.subject).toBe(
      'INCIDENT REPORT: Coastal Feeder Outages | EDMONDS | 2229 HRS EST | 2026-12-12 | UPDATE 1 [ACTION REQUIRED]'
    );
    expect(incidentId).not.toMatch(/[\s|]/);

    // Grouped Puget Sound jurisdictions catalog includes Tribal Nations (incl. Muckleshoot) and cities (incl. Edmonds)
    const tribalGroup = PUGET_SOUND_JURISDICTION_GROUPS.find((g) => g.id === 'TRIBAL_NATIONS');
    const citiesGroup = PUGET_SOUND_JURISDICTION_GROUPS.find((g) => g.id === 'PUGET_SOUND_CITIES');
    expect(tribalGroup?.items.some((i) => i.name === 'Muckleshoot Indian Tribe')).toBe(true);
    expect(citiesGroup?.items.some((i) => i.name === 'Edmonds')).toBe(true);
    expect(matchPugetSoundJurisdiction('Muckleshoot')?.subjectLabel).toBe(
      'MUCKLESHOOT INDIAN TRIBE'
    );
    expect(formatSubjectJurisdictionUpper('Edmonds / South Snohomish County (98026)')).toBe(
      'EDMONDS'
    );
    expect(lookupLocalCityOrZip('Muckleshoot Indian Tribe')?.lat).toBeCloseTo(47.2747, 3);

    // Jurisdiction-only extraction strips `/` sub-areas and ZIP codes cleanly
    expect(extractSubjectJurisdiction('Edmonds / South Snohomish County (98026)')).toBe('Edmonds');
    expect(extractSubjectJurisdiction('King County (98104)')).toBe('King County');
    expect(extractSubjectJurisdiction('Seattle, WA 98101')).toBe('Seattle, WA');
    expect(extractSubjectJurisdiction('Shoreline / Edmonds / ZIP 98026')).toBe('Shoreline');

    // Compact pipe-delimited subject line with ALL CAPS jurisdiction, Tribal Nation support, Exercise Mode, and blank omission
    const windStormEmail = buildFormattedEmailReport(
      createBasePackage({
        reportType: 'SPOT_REPORT',
        reportTitle: 'WIND STORM',
        urgencyTag: 'INCIDENT MONITORING',
        timeZone: 'America/Los_Angeles',
        isExerciseMode: false,
        header: {
          ...createBasePackage().header,
          locationArea: 'Edmonds / South Snohomish County (98026)',
          dateTimeIso: '2026-12-10T19:30:00-08:00',
          reportId: 'WINDSTORM-1930PST-20261210',
        },
      })
    );
    expect(windStormEmail.subject).toBe(
      'SPOT REPORT: WIND STORM | EDMONDS | 1930 HRS PST | 2026-12-10 [INCIDENT MONITORING]'
    );

    const muckleshootEmail = buildFormattedEmailReport(
      createBasePackage({
        reportType: 'SPOT_REPORT',
        reportTitle: 'WIND STORM',
        urgencyTag: 'INCIDENT MONITORING',
        timeZone: 'America/Los_Angeles',
        isExerciseMode: false,
        header: {
          ...createBasePackage().header,
          locationArea: 'Muckleshoot Indian Tribe',
          dateTimeIso: '2026-12-10T19:30:00-08:00',
          reportId: 'WINDSTORM-1930PST-20261210',
        },
      })
    );
    expect(muckleshootEmail.subject).toBe(
      'SPOT REPORT: WIND STORM | MUCKLESHOOT INDIAN TRIBE | 1930 HRS PST | 2026-12-10 [INCIDENT MONITORING]'
    );

    const exerciseEmail = buildFormattedEmailReport(
      createBasePackage({
        reportType: 'SPOT_REPORT',
        reportTitle: 'WIND STORM',
        urgencyTag: 'INCIDENT MONITORING',
        timeZone: 'America/Los_Angeles',
        isExerciseMode: true,
        header: {
          ...createBasePackage().header,
          locationArea: 'Edmonds / South Snohomish County (98026)',
          dateTimeIso: '2026-12-10T19:30:00-08:00',
          reportId: 'WINDSTORM-1930PST-20261210',
        },
      })
    );
    expect(exerciseEmail.subject).toBe(
      '[EXERCISE] SPOT REPORT: WIND STORM | EDMONDS | 1930 HRS PST | 2026-12-10 [INCIDENT MONITORING]'
    );

    const sparseEmail = buildFormattedEmailReport(
      createBasePackage({
        reportType: 'SPOT_REPORT',
        reportTitle: 'WIND WARNING',
        urgencyTag: '',
        timeZone: 'America/Los_Angeles',
        isExerciseMode: false,
        header: {
          ...createBasePackage().header,
          locationArea: '',
          dateTimeIso: '2026-12-12T19:30:00-08:00',
          reportId: 'WINDWARNING-1930PST-20261212',
        },
      })
    );
    expect(sparseEmail.subject).toBe('SPOT REPORT: WIND WARNING | 1930 HRS PST | 2026-12-12');
    expect(sparseEmail.subject).not.toContain(' |  | ');
    expect(sparseEmail.subject).not.toContain('[]');

    // Messy leading/trailing dashes & sub-areas produce clean ALL CAPS jurisdiction pipe-delimited subject with exact parity
    const messyPkg = createBasePackage({
      reportType: 'SPOT_REPORT',
      reportTitle: '  WIND WARNING  -  ',
      urgencyTag: '  INFORMATION ONLY  ',
      timeZone: 'America/Los_Angeles',
      isExerciseMode: false,
      header: {
        ...createBasePackage().header,
        locationArea: ' - King County / North Sector (98104) - ',
        dateTimeIso: '2026-12-12T19:30:00-08:00',
      },
    });
    const resolvedSubject = resolveCleanReportSubject(messyPkg);
    expect(resolvedSubject).toBe(
      'SPOT REPORT: WIND WARNING | KING COUNTY | 1930 HRS PST | 2026-12-12 [INFORMATION ONLY]'
    );
    expect(resolvedSubject).not.toMatch(/\s{2,}/);
    expect(buildFormattedEmailReport(messyPkg).subject).toBe(resolvedSubject);

    // WatchReportsPanel wires grouped Puget Sound pull-down, read-only live preview, and omits token/sequence UI clutter
    const panelSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/WatchReportsPanel.tsx'),
      'utf8'
    );
    const schemaFieldsSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/ReportTypeSchemaFields.tsx'),
      'utf8'
    );
    expect(panelSrc).toContain('id="wr-jurisdiction"');
    expect(panelSrc).toContain('PUGET_SOUND_JURISDICTION_GROUPS');
    expect(panelSrc).toContain('<optgroup');
    expect(panelSrc).toContain('resolveCleanReportSubject(reportPackageInput)');
    expect(panelSrc).toContain('id="wr-live-email-subject"');
    expect(panelSrc).toContain('aria-live="polite"');
    expect(panelSrc).toContain('Live Email Subject Preview (Read-Only)');
    expect(panelSrc).not.toContain('{hazard}-{time}-{date}[-UPD#]');
    expect(schemaFieldsSrc).not.toContain('id="sr-seq"');
    expect(schemaFieldsSrc).not.toContain('Spot Report Sequence');
  });
});
