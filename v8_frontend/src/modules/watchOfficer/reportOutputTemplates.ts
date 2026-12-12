import {
  resolveReportBranding,
  type ResolvedReportBranding,
} from '../../config/clientBrandingStore';
import { escapeTemplateText, populateLockedTemplate } from '../sitrep/lockedTemplateEngine';
import {
  buildOptionalMapSectionHtml,
  deduplicateTitleDateStamp,
  formatWatchReportTitle,
  normalizeSingleLineText,
  type Ics201BriefingHeader,
  type OptionalReportMapAttachment,
} from './ics201ReportModel';
import { WATCH_REPORT_LABELS, type WatchReportEntry, type WatchReportType } from './types';
import { splitEntryTextAndUrl } from './watchReportDraftStore';

export type ReportOutputFormat =
  | 'PDF_PRINT'
  | 'FORMATTED_EMAIL'
  | 'WEB_APP_PUSH'
  | 'COMBINATION_PACKAGE';

export interface SpotReportSchemaFields {
  sequenceNumber: number;
  effectiveWindow: string;
  briefingSummary: string;
  knownAndProjectedImpacts: string;
  potentialActions: string;
}

export interface IncidentReportSchemaFields {
  /** Carries forward SR situational summary & timing */
  effectiveWindow: string;
  briefingSummary: string;
  knownAndProjectedImpacts: string;
  /** Active operational response & staging */
  teamStandbyOrActivation: string;
  facilityAndResourceStaging: string;
  reportingAndStagingTimelines: string;
  /** NIMS ICS-201 / ICS-202 / ICS-203 aligned fields (standalone IR; informs formal IAP) */
  ics201InitialActions: string;
  ics202Objectives: string;
  ics202SafetyMessage: string;
  ics203OrgAssignments: string;
  iapInputReferences: string;
}

export interface InitialOperatingReportSchemaFields {
  activationLevelPosture: string;
  activatedTeamsPersonnelRoles: string;
  reportingLocationDateTime: string;
  assignments: string;
  safetyMessage: string;
  weatherEnvironmentalConditions: string;
}

export interface DailySaReportSchemaFields {
  operationalPeriodContext: string;
  activeMonitoringSummary: string;
  weatherAndHazardOutlook: string;
  watchTurnoverPriorities: string;
}

export interface ReportTypeSchemaData {
  spot: SpotReportSchemaFields;
  incident: IncidentReportSchemaFields;
  ior: InitialOperatingReportSchemaFields;
  dsar: DailySaReportSchemaFields;
}

export interface WatchReportPackageInput {
  reportType: WatchReportType;
  reportTitle: string;
  urgencyTag: string;
  missionName: string;
  missionNumber: string;
  opPeriod: string;
  preparedBy: string;
  isExerciseMode: boolean;
  header: Ics201BriefingHeader;
  schema: ReportTypeSchemaData;
  map: OptionalReportMapAttachment;
  entries: WatchReportEntry[];
  branding?: ResolvedReportBranding;
}

export interface FormattedEmailOutput {
  subject: string;
  htmlBody: string;
  plainTextBody: string;
}

export interface WebAppPushPayload {
  title: string;
  reportType: WatchReportType;
  reportAbbr: string;
  urgencyTag: string;
  organization: string;
  operatingAuthority: string;
  locationArea: string;
  keyImpact: string;
  timestampIso: string;
  reportId: string;
  actionLabel: string;
  actionHref: string;
  isExercise: boolean;
  body: string;
}

export interface CombinationReportPackage {
  subject: string;
  pdfHtml: string;
  email: FormattedEmailOutput;
  pushPayload: WebAppPushPayload;
}

export function createDefaultReportSchemaData(
  activationLevelLabel = 'Level 4 — Steady State'
): ReportTypeSchemaData {
  return {
    spot: {
      sequenceNumber: 1,
      effectiveWindow: 'Current Operational Period (Until Further Notice)',
      briefingSummary: '',
      knownAndProjectedImpacts: '',
      potentialActions: '',
    },
    incident: {
      effectiveWindow: 'Current Operational Period',
      briefingSummary: '',
      knownAndProjectedImpacts: '',
      teamStandbyOrActivation: 'Duty Watch Officer active; Response Teams on standby pending verification.',
      facilityAndResourceStaging: 'Primary EOC in monitoring posture; backup power & comms verified.',
      reportingAndStagingTimelines: 'Next status update in 60 minutes or upon threshold escalation.',
      ics201InitialActions: '',
      ics202Objectives: '1. Protect life safety and verify local impacts. 2. Maintain partner communications.',
      ics202SafetyMessage: 'Use standard PPE, verify roadway/utility hazards before field deployment.',
      ics203OrgAssignments: 'IC / Watch Lead: Duty Watch Officer · Ops/Planning/Logistics: Standby',
      iapInputReferences: 'Standalone Incident Report — feeds ICS-201/202/203 inputs if formal IAP is initiated.',
    },
    ior: {
      activationLevelPosture: activationLevelLabel,
      activatedTeamsPersonnelRoles: 'Watch Officer Desk active; EOC Command & General Staff notified.',
      reportingLocationDateTime: 'Primary EOC / Virtual Watch Bridge — Immediate / Per Callout',
      assignments: 'Establish situational awareness, verify critical lifelines, open operational log.',
      safetyMessage: 'Account for all personnel on check-in; monitor local weather and roadway advisories.',
      weatherEnvironmentalConditions: 'Reviewing active NWS Seattle/NOAA forecasts and regional seismic feeds.',
    },
    dsar: {
      operationalPeriodContext: '24-Hour Daily Watch Cycle (07:00–07:00 Local)',
      activeMonitoringSummary: '',
      weatherAndHazardOutlook: 'Monitoring NWS weather advisories, USGS PNW seismic feeds, and local utilities.',
      watchTurnoverPriorities: 'Continue routine feed verification and brief incoming shift Watch Officer.',
    },
  };
}

export function formatSpotSequenceBadge(seq: number): string {
  const safeNum = Number.isFinite(seq) && seq >= 1 ? Math.floor(seq) : 1;
  return `SR #${String(safeNum).padStart(2, '0')}`;
}

export function resolveCleanReportSubject(input: WatchReportPackageInput): string {
  const baseTitle =
    deduplicateTitleDateStamp(input.reportTitle) ||
    formatWatchReportTitle({
      reportType: input.reportType,
      subject: input.missionName,
      dateIso: input.header.dateTimeIso,
      urgencyTag: input.urgencyTag,
    });
  const prefixed =
    input.isExerciseMode && !baseTitle.toUpperCase().startsWith('[EXERCISE]')
      ? `[EXERCISE] ${baseTitle}`
      : baseTitle;
  return normalizeSingleLineText(prefixed);
}

interface StructuredReportBlock {
  heading: string;
  items: Array<{ label: string; value: string }>;
}

function cleanTextValue(raw: string, fallback: string, verified: boolean, applyUnconfirmed = false): string {
  const cleaned = splitEntryTextAndUrl(raw || '').cleanText.trim();
  const base = cleaned || fallback;
  if (applyUnconfirmed && !verified && !base.startsWith('[UNCONFIRMED]')) {
    return `[UNCONFIRMED] ${base}`;
  }
  return base;
}

export function extractStructuredReportSections(
  input: WatchReportPackageInput
): { sectionTitle: string; metadataBadges: Array<{ label: string; value: string }>; blocks: StructuredReportBlock[] } {
  const { reportType, header, schema } = input;
  const verified = header.factsVerified;

  if (reportType === 'SPOT_REPORT') {
    const seqBadge = formatSpotSequenceBadge(schema.spot.sequenceNumber);
    const situation = cleanTextValue(
      schema.spot.briefingSummary || header.currentSituationAndImpacts,
      'See verified operational entries below.',
      verified,
      true
    );
    const impacts = cleanTextValue(
      schema.spot.knownAndProjectedImpacts,
      'Monitoring for localized utility, transportation, and community lifeline impacts.',
      verified,
      true
    );
    const actions = cleanTextValue(
      schema.spot.potentialActions || header.initialActionsAndStatus,
      'Watch Center monitoring official feeds and preparing partner notifications.',
      true
    );

    return {
      sectionTitle: `1. Spot Report Briefing (${seqBadge})`,
      metadataBadges: [
        { label: 'Sequence', value: seqBadge },
        { label: 'Effective Window', value: schema.spot.effectiveWindow.trim() || 'Current Operational Period' },
        { label: 'Location / Area', value: header.locationArea || 'Jurisdiction-Wide' },
      ],
      blocks: [
        {
          heading: 'Situational Update & Timing',
          items: [
            { label: 'Briefing Summary / Current Situation', value: situation },
            { label: 'Timing / Effective Window', value: schema.spot.effectiveWindow.trim() || 'Current Operational Period' },
          ],
        },
        {
          heading: 'Impacts & Protective Measures',
          items: [
            { label: 'Known & Projected Impacts', value: impacts },
            { label: 'Potential Actions / Protective Measures', value: actions },
          ],
        },
      ],
    };
  }

  if (reportType === 'INCIDENT_REPORT') {
    const situation = cleanTextValue(
      schema.incident.briefingSummary || header.currentSituationAndImpacts,
      'Developing operational incident; field verification underway.',
      verified,
      true
    );
    const impacts = cleanTextValue(
      schema.incident.knownAndProjectedImpacts,
      'Assessing life-safety, infrastructure, and service-delivery impacts.',
      verified,
      true
    );
    const initialActions = cleanTextValue(
      schema.incident.ics201InitialActions || header.initialActionsAndStatus,
      'Watch Center coordinating initial response notifications and verification.',
      true
    );

    return {
      sectionTitle: '1. Incident Report — Standalone Operational Action Summary (ICS-201 / 202 / 203 Aligned)',
      metadataBadges: [
        { label: 'Report Scope', value: 'Standalone Incident Report (Informs Formal IAP)' },
        { label: 'Effective Window', value: schema.incident.effectiveWindow.trim() || 'Current Operational Period' },
        { label: 'Location / Area', value: header.locationArea || 'Jurisdiction-Wide' },
      ],
      blocks: [
        {
          heading: 'Situation Carried Forward & Active Response (ICS-201)',
          items: [
            { label: 'Briefing Summary / Current Situation', value: situation },
            { label: 'Known & Projected Impacts', value: impacts },
            { label: 'Initial Actions & Operational Status (ICS-201)', value: initialActions },
          ],
        },
        {
          heading: 'Activation, Staging & Timelines',
          items: [
            {
              label: 'Team Standby / Activation',
              value: cleanTextValue(
                schema.incident.teamStandbyOrActivation,
                'Watch Officer active; response teams on standby.',
                true
              ),
            },
            {
              label: 'Facility & Resource Activation / Staging',
              value: cleanTextValue(
                schema.incident.facilityAndResourceStaging,
                'Primary EOC monitoring; resources staged as needed.',
                true
              ),
            },
            {
              label: 'Reporting & Staging Timelines',
              value: cleanTextValue(
                schema.incident.reportingAndStagingTimelines,
                'Next update at operational checkpoint or threshold change.',
                true
              ),
            },
          ],
        },
        {
          heading: 'Objectives, Safety & Organization (ICS-202 / ICS-203)',
          items: [
            {
              label: 'Operational Objectives (ICS-202)',
              value: cleanTextValue(
                schema.incident.ics202Objectives,
                'Protect life safety, verify local conditions, and coordinate partner communications.',
                true
              ),
            },
            {
              label: 'Safety Message (ICS-202)',
              value: cleanTextValue(
                schema.incident.ics202SafetyMessage,
                'Maintain scene safety, PPE compliance, and accountability check-ins.',
                true
              ),
            },
            {
              label: 'Organization & Supervisory Assignments (ICS-203)',
              value: cleanTextValue(
                schema.incident.ics203OrgAssignments,
                'IC / Watch Lead assigned; Section Chiefs notified.',
                true
              ),
            },
            {
              label: 'Planning / Resource References (IAP Input)',
              value: cleanTextValue(
                schema.incident.iapInputReferences,
                'Standalone Incident Report data ready to inform formal IAP if escalated.',
                true
              ),
            },
          ],
        },
      ],
    };
  }

  if (reportType === 'INITIAL_OPERATING_REPORT') {
    return {
      sectionTitle: '1. Initial Operating Report (IOR) — EOC / Team Activation Notice',
      metadataBadges: [
        {
          label: 'Activation Level / Posture',
          value: schema.ior.activationLevelPosture.trim() || 'Active Monitoring / EOC Notification',
        },
        {
          label: 'Reporting Location & Time',
          value: schema.ior.reportingLocationDateTime.trim() || 'Primary EOC / Immediate',
        },
        { label: 'Location / Area', value: header.locationArea || 'Jurisdiction-Wide' },
      ],
      blocks: [
        {
          heading: 'Activation Posture & Personnel Mobilization',
          items: [
            {
              label: 'Activation Level / Posture',
              value: cleanTextValue(
                schema.ior.activationLevelPosture,
                'Level 3 — Enhanced Monitoring / Partial Activation',
                true
              ),
            },
            {
              label: 'Activated Teams / Personnel / Roles',
              value: cleanTextValue(
                schema.ior.activatedTeamsPersonnelRoles,
                'Watch Officer Desk and notified EOC Command & General Staff.',
                true
              ),
            },
            {
              label: 'Reporting Location, Date & Time',
              value: cleanTextValue(
                schema.ior.reportingLocationDateTime,
                `${header.locationArea || 'Primary EOC'} — ${new Date(header.dateTimeIso).toLocaleString()}`,
                true
              ),
            },
          ],
        },
        {
          heading: 'Assignments, Safety & Environmental Conditions',
          items: [
            {
              label: 'Operational Assignments',
              value: cleanTextValue(
                schema.ior.assignments || header.initialActionsAndStatus,
                'Establish operational picture, verify lifelines, and open ICS check-in.',
                true
              ),
            },
            {
              label: 'Safety Message',
              value: cleanTextValue(
                schema.ior.safetyMessage,
                'Confirm personnel accountability on check-in and observe all local hazard advisories.',
                true
              ),
            },
            {
              label: 'Weather & Environmental Conditions',
              value: cleanTextValue(
                schema.ior.weatherEnvironmentalConditions || header.currentSituationAndImpacts,
                'Monitoring current NWS weather and regional seismic conditions.',
                verified,
                true
              ),
            },
          ],
        },
      ],
    };
  }

  // DAILY_SA_REPORT (DSAR)
  return {
    sectionTitle: '1. Daily Situational Awareness Report (DSAR)',
    metadataBadges: [
      {
        label: 'Operational Period Context',
        value: schema.dsar.operationalPeriodContext.trim() || '24-Hour Daily Watch Cycle',
      },
      { label: 'Location / Area', value: header.locationArea || 'Jurisdiction-Wide' },
      { label: 'Report ID', value: header.reportId },
    ],
    blocks: [
      {
        heading: 'Daily Operational Summary & Outlook',
        items: [
          {
            label: 'Operational Period Context',
            value: cleanTextValue(
              schema.dsar.operationalPeriodContext,
              '24-Hour Daily Watch Cycle',
              true
            ),
          },
          {
            label: 'Active Monitoring & Response Summary',
            value: cleanTextValue(
              schema.dsar.activeMonitoringSummary || header.currentSituationAndImpacts,
              'Routine watch monitoring across active regional weather, seismic, and partner feeds.',
              verified,
              true
            ),
          },
          {
            label: 'Weather, Seismic & Infrastructure Outlook',
            value: cleanTextValue(
              schema.dsar.weatherAndHazardOutlook,
              'No major unaddressed escalations; monitoring active advisories.',
              true
            ),
          },
          {
            label: 'Watch Turnover & Next Period Priorities',
            value: cleanTextValue(
              schema.dsar.watchTurnoverPriorities || header.initialActionsAndStatus,
              'Maintain shift turnover verification and monitor incoming agency bulletins.',
              true
            ),
          },
        ],
      },
    ],
  };
}

export function buildReportSchemaSectionHtml(input: WatchReportPackageInput): string {
  const structured = extractStructuredReportSections(input);
  const verifiedBadge = input.header.factsVerified
    ? '<span class="status-badge status-verified">VERIFIED</span>'
    : '<span class="status-badge status-unconfirmed">[UNCONFIRMED]</span>';

  const metaHtml = structured.metadataBadges
    .map(
      (b) => `<div><strong>${escapeTemplateText(b.label)}:</strong> ${escapeTemplateText(b.value)}</div>`
    )
    .join('\n      ');

  const blocksHtml = structured.blocks
    .map((block) => {
      const itemsHtml = block.items
        .map(
          (item) =>
            `<p style="margin: 0 0 6px 0;"><strong>${escapeTemplateText(item.label)}:</strong> ${escapeTemplateText(item.value)}</p>`
        )
        .join('\n        ');
      return `<div class="ics201-box">
        <h3>${escapeTemplateText(block.heading)}</h3>
        ${itemsHtml}
      </div>`;
    })
    .join('\n      ');

  return `<section aria-labelledby="report-schema-heading" class="ics201-section">
    <h2 id="report-schema-heading">${escapeTemplateText(structured.sectionTitle)}</h2>
    <div class="ics201-grid">
      ${metaHtml}
      <div><strong>Verification Status:</strong> ${verifiedBadge}</div>
    </div>
    <div class="ics201-blocks" style="grid-template-columns: 1fr;">
      ${blocksHtml}
    </div>
  </section>`;
}

export function buildWebAppPushPayload(input: WatchReportPackageInput): WebAppPushPayload {
  const brand = input.branding ?? resolveReportBranding();
  const meta = WATCH_REPORT_LABELS[input.reportType];
  const subject = resolveCleanReportSubject(input);
  const structured = extractStructuredReportSections(input);
  const firstNarrative = structured.blocks[0]?.items[0]?.value || 'Operational update issued.';
  const cleanImpact =
    firstNarrative.length > 175 ? `${firstNarrative.slice(0, 172).trimEnd()}...` : firstNarrative;

  const seqText =
    input.reportType === 'SPOT_REPORT'
      ? `${formatSpotSequenceBadge(input.schema.spot.sequenceNumber)} · `
      : '';
  const authoritySuffix = brand.operatingAuthorityLine ? ` (${brand.operatingAuthorityLine})` : '';
  const body = `${seqText}${input.header.locationArea || 'Jurisdiction-Wide'}: ${cleanImpact}${authoritySuffix}`;

  return {
    title: subject,
    reportType: input.reportType,
    reportAbbr: meta.abbr,
    urgencyTag: input.urgencyTag,
    organization: brand.headerOrganization,
    operatingAuthority: brand.operatingAuthorityLine,
    locationArea: input.header.locationArea || 'Jurisdiction-Wide',
    keyImpact: cleanImpact,
    timestampIso: input.header.dateTimeIso,
    reportId: input.header.reportId,
    actionLabel: `Open ${meta.abbr} (${input.header.reportId})`,
    actionHref: `#/watch-officer/reports/${encodeURIComponent(input.header.reportId)}`,
    isExercise: input.isExerciseMode,
    body,
  };
}

export function buildFormattedEmailReport(input: WatchReportPackageInput): FormattedEmailOutput {
  const brand = input.branding ?? resolveReportBranding();
  const meta = WATCH_REPORT_LABELS[input.reportType];
  const subject = resolveCleanReportSubject(input);
  const structured = extractStructuredReportSections(input);
  const preparedAtDisplay = new Date(input.header.dateTimeIso).toLocaleString();

  const cleanEntries = input.entries.map((entry) => {
    const { cleanText } = splitEntryTextAndUrl(entry.text, entry.url);
    return {
      timestamp: new Date(entry.timestamp).toLocaleString(),
      status: entry.verified ? 'Confirmed' : '[UNCONFIRMED]',
      text: cleanText,
      source: entry.source,
    };
  });

  // Plain text email
  const plainLines: string[] = [];
  if (input.isExerciseMode) {
    plainLines.push('*** EXERCISE REPORT — DRILL DATA ONLY ***', '');
  }
  plainLines.push(subject);
  plainLines.push('='.repeat(Math.min(subject.length, 84)));
  plainLines.push(`Organization: ${brand.headerOrganization}`);
  if (brand.operatingAuthorityLine) {
    plainLines.push(`Operating Authority: ${brand.operatingAuthorityLine}`);
  }
  plainLines.push(
    `Report Type: ${meta.title} (${meta.abbr}) | Report ID: ${input.header.reportId} | Op Period: ${input.opPeriod || 'OP-1'}`
  );
  plainLines.push(
    `Location / Area: ${input.header.locationArea || 'Jurisdiction-Wide'} | Prepared By: ${input.preparedBy} | Time: ${preparedAtDisplay}`
  );
  plainLines.push('');

  for (const block of structured.blocks) {
    plainLines.push(block.heading.toUpperCase());
    plainLines.push('-'.repeat(block.heading.length));
    for (const item of block.items) {
      plainLines.push(`${item.label}: ${item.value}`);
    }
    plainLines.push('');
  }

  if (input.map.enabled) {
    plainLines.push('ATTACHED OPERATIONAL MAP');
    plainLines.push('------------------------');
    plainLines.push(`Title: ${input.map.title}`);
    plainLines.push(`Caption: ${input.map.caption}`);
    plainLines.push(`Source: ${input.map.sourceAttribution}`);
    if (input.map.referenceUrl?.trim()) {
      plainLines.push(`Reference URL: ${input.map.referenceUrl.trim()}`);
    }
    plainLines.push('');
  }

  plainLines.push(`OPERATIONAL REPORT ENTRIES (${cleanEntries.length})`);
  plainLines.push('--------------------------------');
  if (cleanEntries.length === 0) {
    plainLines.push('No additional operational entries attached.');
  } else {
    cleanEntries.forEach((entry, idx) => {
      plainLines.push(
        `${idx + 1}. [${entry.status}] ${entry.text} — ${entry.source} (${entry.timestamp})`
      );
    });
  }

  plainLines.push('', '---');
  plainLines.push(brand.footerContactLine);
  plainLines.push(brand.copyright);

  // Clean inline-styled HTML email
  const sectionsHtml = structured.blocks
    .map((block) => {
      const rows = block.items
        .map(
          (item) =>
            `<p style="margin:0 0 8px 0;font-size:13px;line-height:1.45;color:#111827;"><strong>${escapeTemplateText(item.label)}:</strong> ${escapeTemplateText(item.value)}</p>`
        )
        .join('');
      return `<div style="margin:0 0 12px 0;padding:10px 12px;border:1px solid #cbd5e1;border-left:4px solid #b45309;border-radius:4px;background:#f8fafc;">
        <h3 style="margin:0 0 6px 0;font-size:12px;font-weight:800;text-transform:uppercase;color:#0f172a;">${escapeTemplateText(block.heading)}</h3>
        ${rows}
      </div>`;
    })
    .join('');

  const entriesHtml =
    cleanEntries.length === 0
      ? '<p style="margin:0;font-size:13px;color:#334155;">No additional operational entries attached.</p>'
      : `<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.45;color:#111827;">${cleanEntries
          .map(
            (e) =>
              `<li style="margin-bottom:6px;"><strong>[${escapeTemplateText(e.status)}]</strong> ${escapeTemplateText(e.text)} <span style="color:#475569;">(${escapeTemplateText(e.source)} · ${escapeTemplateText(e.timestamp)})</span></li>`
          )
          .join('')}</ul>`;

  const mapEmailBlock = input.map.enabled
    ? `<div style="margin:0 0 14px 0;padding:10px 12px;border:1px solid #cbd5e1;border-radius:4px;background:#ffffff;">
        <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:#78350f;margin-bottom:4px;">Attached Operational Map — ${escapeTemplateText(input.map.title)}</div>
        ${
          input.map.imageDataUrl
            ? `<img src="${escapeTemplateText(input.map.imageDataUrl)}" alt="${escapeTemplateText(input.map.title)}" style="display:block;width:100%;height:auto;border:1px solid #94a3b8;border-radius:4px;margin-bottom:6px;" />`
            : ''
        }
        <div style="font-size:12px;color:#1e293b;"><strong>Caption:</strong> ${escapeTemplateText(input.map.caption)} · <strong>Source:</strong> ${escapeTemplateText(input.map.sourceAttribution)}${
          input.map.referenceUrl?.trim()
            ? ` · <strong>Reference:</strong> ${escapeTemplateText(input.map.referenceUrl.trim())}`
            : ''
        }</div>
      </div>`
    : '';

  const htmlBody = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeTemplateText(subject)}</title>
</head>
<body style="margin:0;padding:16px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
    ${
      input.isExerciseMode
        ? `<tr><td style="background:#fef3c7;color:#78350f;font-weight:800;text-align:center;padding:8px 14px;border-bottom:2px solid #b45309;font-size:12px;">EXERCISE REPORT — DRILL DATA ONLY</td></tr>`
        : ''
    }
    <tr>
      <td style="background:#0B1120;color:#f8fafc;padding:14px 18px;border-bottom:4px solid #F59E0B;">
        <div style="font-size:11px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;color:#FBBF24;">${escapeTemplateText(brand.headerOrganization)} · ${escapeTemplateText(meta.title)} (${escapeTemplateText(meta.abbr)})</div>
        ${
          brand.operatingAuthorityLine
            ? `<div style="font-size:11px;font-weight:700;color:#cbd5e1;margin-top:2px;">${escapeTemplateText(brand.operatingAuthorityLine)}</div>`
            : ''
        }
        <div style="margin-top:6px;font-size:14px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeTemplateText(subject)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 18px;">
        <p style="margin:0 0 12px 0;font-size:12px;color:#334155;">
          <strong>Report ID:</strong> ${escapeTemplateText(input.header.reportId)} ·
          <strong>Op Period:</strong> ${escapeTemplateText(input.opPeriod || 'OP-1')} ·
          <strong>Area:</strong> ${escapeTemplateText(input.header.locationArea || 'Jurisdiction-Wide')} ·
          <strong>Prepared By:</strong> ${escapeTemplateText(input.preparedBy)} (${escapeTemplateText(preparedAtDisplay)})
        </p>
        ${sectionsHtml}
        ${mapEmailBlock}
        <div style="margin:0 0 6px 0;">
          <h3 style="margin:0 0 6px 0;font-size:12px;font-weight:800;text-transform:uppercase;color:#0f172a;">Operational Entries (${cleanEntries.length})</h3>
          ${entriesHtml}
        </div>
      </td>
    </tr>
    <tr>
      <td style="background:#e2e8f0;padding:10px 18px;border-top:2px solid #b45309;font-size:11px;color:#111827;line-height:1.5;">
        <div><strong>${escapeTemplateText(brand.headerOrganization)}</strong> (${escapeTemplateText(brand.website)} | ${escapeTemplateText(brand.email)}) · POC: <strong>${escapeTemplateText(brand.poc)}</strong></div>
        <div>${escapeTemplateText(brand.copyright)}</div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    htmlBody,
    plainTextBody: plainLines.join('\n'),
  };
}

export function buildPdfPrintReportHtml(
  input: WatchReportPackageInput,
  templateHtml: string,
  options?: { includeCombinationBlocks?: boolean }
): string {
  const brand = input.branding ?? resolveReportBranding();
  const meta = WATCH_REPORT_LABELS[input.reportType];
  const cleanTitle = resolveCleanReportSubject(input);
  const cleanOp = input.opPeriod.trim() || 'OP-1';

  const rowsHtml = input.entries
    .map((item) => {
      const { cleanText } = splitEntryTextAndUrl(item.text, item.url);
      return `<tr>
          <td>${escapeTemplateText(new Date(item.timestamp).toLocaleString())}</td>
          <td>${item.verified ? 'Confirmed' : '[UNCONFIRMED]'}</td>
          <td>${escapeTemplateText(cleanText)}</td>
          <td>${escapeTemplateText(item.source)}</td>
        </tr>`;
    })
    .join('\n');

  const schemaSectionHtml = buildReportSchemaSectionHtml(input);
  const mapHtml = buildOptionalMapSectionHtml(input.map);

  let combinationAlertHtml = '';
  let combinationDistributionHtml = '';
  if (options?.includeCombinationBlocks) {
    const push = buildWebAppPushPayload(input);
    combinationAlertHtml = `<section aria-label="Notification Summary" class="combo-alert-box">
      <div class="combo-alert-kicker">Alert / Push Notification Summary · ${escapeTemplateText(push.reportAbbr)} · ${escapeTemplateText(push.urgencyTag)}</div>
      <p class="combo-alert-body">${escapeTemplateText(push.body)}</p>
    </section>`;
    combinationDistributionHtml = `<section aria-label="Distribution Metadata" class="combo-email-meta">
      <div><strong>Email Distribution Subject Line:</strong></div>
      <div class="subject-line">${escapeTemplateText(cleanTitle)}</div>
      <div style="margin-top:4px;"><strong>Action Link Reference:</strong> ${escapeTemplateText(push.actionLabel)} (${escapeTemplateText(push.actionHref)})</div>
    </section>`;
  }

  return populateLockedTemplate(
    templateHtml,
    {
      REPORT_TITLE: cleanTitle,
      REPORT_TYPE_LABEL: `${meta.title} (${meta.abbr})`,
      REPORT_ID: input.header.reportId,
      MISSION_NAME: input.missionName,
      MISSION_NUMBER: input.missionNumber,
      OPERATIONAL_PERIOD: cleanOp,
      LOCATION_AREA: input.header.locationArea,
      PREPARED_BY: input.preparedBy,
      PREPARED_AT: new Date(input.header.dateTimeIso).toLocaleString(),
      ENTRY_COUNT: String(input.entries.length),
    },
    {
      EXERCISE_BANNER: input.isExerciseMode
        ? '<div class="exercise-banner" role="alert">EXERCISE REPORT — DRILL DATA ONLY</div>'
        : '',
      COMBINATION_ALERT_SECTION: combinationAlertHtml,
      ICS201_BRIEFING_SECTION: schemaSectionHtml,
      MAP_SECTION: mapHtml,
      SUMMARY_SECTION: '',
      REPORT_ROWS: rowsHtml || '<tr><td colspan="4">No entries attached.</td></tr>',
      COMBINATION_DISTRIBUTION_SECTION: combinationDistributionHtml,
    },
    brand
  );
}

export function buildCombinationReportPackage(
  input: WatchReportPackageInput,
  templateHtml: string
): CombinationReportPackage {
  const subject = resolveCleanReportSubject(input);
  const pdfHtml = buildPdfPrintReportHtml(input, templateHtml, {
    includeCombinationBlocks: true,
  });
  const email = buildFormattedEmailReport(input);
  const pushPayload = buildWebAppPushPayload(input);
  return {
    subject,
    pdfHtml,
    email,
    pushPayload,
  };
}
