import {
  resolveReportBranding,
  type ResolvedReportBranding,
} from '../../config/clientBrandingStore';
import { escapeTemplateText, populateLockedTemplate } from '../sitrep/lockedTemplateEngine';
import type { FemaLifelineEntry } from '../sitrep/types/ExecutiveSitRepPayload';
import {
  DEFAULT_REPORT_TIME_ZONE,
  extractAssembledTitleSubject,
  formatIncidentIdentifier,
  formatReportDateIsoZoned,
  formatReportDateTime24h,
  formatReportTime24hHrsTz,
  normalizeSingleLineText,
  type Ics201BriefingHeader,
  type OptionalReportMapAttachment,
} from './ics201ReportModel';
import { formatSubjectJurisdictionUpper } from './pugetSoundJurisdictions';
import {
  buildIconDrivenLifelinesReportHtml,
  formatIconDrivenLifelinesPlainText,
  type LifelineIconAssetMap,
} from './femaLifelinesModel';
import {
  buildSevenDayForecastReportHtml,
  formatSevenDayForecastPlainText,
  type SevenDayForecastState,
} from './sevenDayForecastModel';
import {
  buildProcedureChecklistReportHtml,
  formatProcedureChecklistPlainText,
  type ReportProcedureChecklistState,
} from './reportProcedureChecklistModel';
import {
  buildPhotoAttachmentsReportHtml,
  formatPhotoAttachmentsPlainText,
  type ReportPhotoAttachment,
} from './reportAttachmentsModel';
import {
  buildRegionalEocStatusReportHtml,
  buildSpecialNotesAndGeneralMessagesReportHtml,
  buildWeatherAlertsBelowForecastHtml,
  formatRegionalEocStatusPlainText,
  formatSpecialNotesAndGeneralMessagesPlainText,
  formatWeatherAlertsBelowForecastPlainText,
  type ReportWeatherAlertItem,
} from './reportSupplementalSections';
import type { JurisdictionEocBoardState } from './jurisdictionEocStatusStore';
import type { GeneralNoticeRecord } from '../eocOperations/eocOpsStore';
import {
  buildPaginatedReportDocument,
  type PaginatedReportResult,
} from './reportPaginationEngine';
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
  readinessSummary?: string;
  watchTurnoverPriorities: string;
  weatherOutlookRefreshedAt?: string;
  readinessRefreshedAt?: string;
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
  femaLifelines?: FemaLifelineEntry[];
  lifelineIconAssets?: LifelineIconAssetMap;
  sevenDayForecast?: SevenDayForecastState | null;
  procedureChecklist?: ReportProcedureChecklistState | null;
  photoAttachments?: ReportPhotoAttachment[];
  /** Concise single-paragraph Watch Officer or AI summary rendered inside the SUMMARY section */
  executiveSummary?: string;
  /** Optional attribution label for the executive summary (defaults to preparedBy / AI-Drafted) */
  executiveSummarySource?: string;
  /** IANA time zone for 24-hour cross-country timestamps (e.g. America/Los_Angeles, America/New_York, UTC) */
  timeZone?: string;
  /** Optional update/revision sequence number (>= 1 appends UPDATE N in the email subject) */
  updateNumber?: number;
  /** Regional EOC Status board pulled from the Report Composer */
  eocStatus?: JurisdictionEocBoardState | null;
  /** Active NWS weather alerts rendered directly below the 7-Day Forecast */
  weatherAlerts?: ReportWeatherAlertItem[] | null;
  /** Watch Officer Special Notes / General Message rendered at the end of the report */
  specialNotes?: string;
  /** Active EOC General Message Notices rendered at the end of the report */
  generalMessages?: GeneralNoticeRecord[];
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
      readinessSummary: '',
      watchTurnoverPriorities: 'Continue routine feed verification and brief incoming shift Watch Officer.',
      weatherOutlookRefreshedAt: '',
      readinessRefreshedAt: '',
    },
  };
}

export function formatSpotSequenceBadge(seq: number): string {
  const safeNum = Number.isFinite(seq) && seq >= 1 ? Math.floor(seq) : 1;
  return `SR #${String(safeNum).padStart(2, '0')}`;
}

/**
 * Returns the clean assembled report headline from Watch Officer inputs without requiring
 * the report type ("Spot Report") or urgency brackets to be typed into the title.
 */
export function resolveAssembledReportTitle(input: WatchReportPackageInput): string {
  return extractAssembledTitleSubject(input.reportTitle, input.missionName);
}

export function resolveEffectiveIncidentId(input: WatchReportPackageInput): string {
  const existing = normalizeSingleLineText(input.header.reportId || '').replace(/[\s|]+/g, '-');
  if (existing) return existing;
  return formatIncidentIdentifier({
    hazard: input.missionName || input.reportTitle || 'INCIDENT',
    dateTimeIso: input.header.dateTimeIso,
    timeZone: input.timeZone || DEFAULT_REPORT_TIME_ZONE,
  });
}

function resolveUpdateRevisionNumber(input: WatchReportPackageInput): number {
  if (
    typeof input.updateNumber === 'number' &&
    Number.isFinite(input.updateNumber) &&
    input.updateNumber >= 1
  ) {
    return Math.floor(input.updateNumber);
  }
  const idMatch = (input.header.reportId || '').match(/(?:^|[-_\s])UPD(\d+)\b/i);
  if (idMatch) {
    const parsed = Number.parseInt(idMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1) return parsed;
  }
  const compactMatch = (input.header.reportId || '').trim().match(/^\d{6}-[A-Z0-9]{2,6}-(\d{2,3})$/i);
  if (compactMatch) {
    const version = Number.parseInt(compactMatch[1], 10);
    if (Number.isFinite(version) && version >= 2) return version - 1;
  }
  return 0;
}

/**
 * Formats a compact pipe-delimited single-line email subject from structured report fields:
 * `[EXERCISE ]{REPORT TYPE}: {HAZARD/SUBJECT} | {JURISDICTION IN ALL CAPS} | {HHMM HRS TZ} | {YYYY-MM-DD}[ | UPDATE N] [{CONCERN LEVEL}]`
 * Example: `SPOT REPORT: WIND STORM | EDMONDS | 1930 HRS PST | 2026-12-10 [INCIDENT MONITORING]`
 * Jurisdiction strips `/` sub-areas and ZIP codes and renders in ALL CAPS; blank segments are omitted cleanly without stray `|` delimiters.
 */
export function resolveCleanReportSubject(input: WatchReportPackageInput): string {
  const typeUpper = WATCH_REPORT_LABELS[input.reportType].title.toUpperCase();

  const trimEdgePunctuation = (raw: string): string =>
    normalizeSingleLineText(raw)
      .replace(/^[\s\-–—|:]+/, '')
      .replace(/[\s\-–—|:]+$/, '')
      .trim();

  const rawAssembled =
    input.reportTitle.trim() || input.missionName.trim()
      ? extractAssembledTitleSubject(input.reportTitle, input.missionName)
      : '';
  const cleanSubject = trimEdgePunctuation(splitEntryTextAndUrl(rawAssembled).cleanText);

  const jurisdictionUpper = formatSubjectJurisdictionUpper(input.header.locationArea || '');
  const cleanJurisdiction =
    jurisdictionUpper &&
    (!cleanSubject || !cleanSubject.toUpperCase().includes(jurisdictionUpper))
      ? jurisdictionUpper
      : '';

  const effectiveTz = input.timeZone || DEFAULT_REPORT_TIME_ZONE;
  const hasTimestamp = Boolean(input.header.dateTimeIso?.trim());
  const timeSegment = hasTimestamp
    ? formatReportTime24hHrsTz(input.header.dateTimeIso, effectiveTz)
    : '';
  const dateSegment = hasTimestamp
    ? formatReportDateIsoZoned(input.header.dateTimeIso, effectiveTz)
    : '';

  const updateNum = resolveUpdateRevisionNumber(input);
  const updateTag = updateNum >= 1 ? `UPDATE ${updateNum}` : '';

  const urgencyUpper = normalizeSingleLineText(input.urgencyTag || '').toUpperCase();

  const segments = [
    cleanSubject,
    cleanJurisdiction,
    timeSegment,
    dateSegment,
    updateTag,
  ].filter(Boolean);
  const core = segments.length > 0 ? `${typeUpper}: ${segments.join(' | ')}` : typeUpper;
  const withUrgency = urgencyUpper ? `${core} [${urgencyUpper}]` : core;
  const withExercise = input.isExerciseMode ? `[EXERCISE] ${withUrgency}` : withUrgency;
  return normalizeSingleLineText(withExercise);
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
                `${header.locationArea || 'Primary EOC'} — ${formatReportDateTime24h(header.dateTimeIso, input.timeZone)}`,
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
            label: 'Readiness Summary (Teams, Facilities & Resources)',
            value: cleanTextValue(
              schema.dsar.readinessSummary || '',
              'Standard watch readiness; insert current Teams, Facilities & Resources snapshot prior to shift handoff.',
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

export interface SingleParagraphExecutiveSummary {
  paragraph: string;
  provenanceLabel: string;
  sourceAttribution: string;
  timestampDisplay: string;
  isAiDrafted: boolean;
  isUnconfirmed: boolean;
}

/**
 * Builds a concise single-paragraph Watch Officer or AI summary with explicit provenance,
 * source/timestamp attribution, and automatic [UNCONFIRMED] tagging when unverified.
 */
export function buildSingleParagraphExecutiveSummary(
  input: WatchReportPackageInput
): SingleParagraphExecutiveSummary {
  const isAiDrafted = input.header.recordProvenance === 'AI-Drafted';
  const isUnconfirmed = !input.header.factsVerified;
  const timestampDisplay = formatReportDateTime24h(
    input.header.dateTimeIso,
    input.timeZone || DEFAULT_REPORT_TIME_ZONE
  );

  const collapseToSingleParagraph = (raw: string): string =>
    splitEntryTextAndUrl(raw || '')
      .cleanText.replace(/[\r\n]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

  const explicit = collapseToSingleParagraph(input.executiveSummary || '');
  let coreText = explicit;

  if (!coreText) {
    const parts: string[] = [];
    if (input.reportType === 'SPOT_REPORT') {
      parts.push(
        collapseToSingleParagraph(
          input.schema.spot.briefingSummary || input.header.currentSituationAndImpacts
        )
      );
      if (input.schema.spot.knownAndProjectedImpacts.trim()) {
        parts.push(collapseToSingleParagraph(input.schema.spot.knownAndProjectedImpacts));
      }
      if (input.schema.spot.potentialActions.trim()) {
        parts.push(collapseToSingleParagraph(input.schema.spot.potentialActions));
      }
    } else if (input.reportType === 'INCIDENT_REPORT') {
      parts.push(
        collapseToSingleParagraph(
          input.schema.incident.briefingSummary || input.header.currentSituationAndImpacts
        )
      );
      if (input.schema.incident.knownAndProjectedImpacts.trim()) {
        parts.push(collapseToSingleParagraph(input.schema.incident.knownAndProjectedImpacts));
      }
      if (input.schema.incident.ics201InitialActions.trim()) {
        parts.push(collapseToSingleParagraph(input.schema.incident.ics201InitialActions));
      }
    } else if (input.reportType === 'INITIAL_OPERATING_REPORT') {
      parts.push(
        collapseToSingleParagraph(
          input.schema.ior.activationLevelPosture
            ? `Posture: ${input.schema.ior.activationLevelPosture}.`
            : ''
        )
      );
      parts.push(
        collapseToSingleParagraph(
          input.schema.ior.assignments || input.header.initialActionsAndStatus
        )
      );
      parts.push(
        collapseToSingleParagraph(
          input.schema.ior.weatherEnvironmentalConditions ||
            input.header.currentSituationAndImpacts
        )
      );
    } else {
      parts.push(
        collapseToSingleParagraph(
          input.schema.dsar.activeMonitoringSummary || input.header.currentSituationAndImpacts
        )
      );
      if (input.schema.dsar.weatherAndHazardOutlook.trim()) {
        parts.push(collapseToSingleParagraph(input.schema.dsar.weatherAndHazardOutlook));
      }
    }

    const filtered = parts.filter(Boolean);
    coreText =
      filtered.join(' ') ||
      'Watch Center is actively monitoring official weather, seismic, and partner agency feeds with no unaddressed escalations reported at this time.';
  }

  const normalizedParagraph =
    isUnconfirmed && !coreText.toUpperCase().startsWith('[UNCONFIRMED]')
      ? `[UNCONFIRMED] ${coreText}`
      : coreText;

  const provenanceLabel = isAiDrafted
    ? 'AI-Drafted Summary · Pending Review'
    : 'Watch Officer Summary · Human-Verified';
  const sourceAttribution =
    (input.executiveSummarySource || '').trim() ||
    (isAiDrafted
      ? 'Cascadia Watch Center Automated Draft'
      : input.preparedBy || 'Duty Watch Officer');

  return {
    paragraph: normalizedParagraph,
    provenanceLabel,
    sourceAttribution,
    timestampDisplay,
    isAiDrafted,
    isUnconfirmed,
  };
}

export function buildExecutiveSummaryBoxHtml(input: WatchReportPackageInput): string {
  const summary = buildSingleParagraphExecutiveSummary(input);
  return `<div class="executive-summary-box report-atomic-block" aria-label="Executive Summary">
      <p class="executive-summary-text">${escapeTemplateText(summary.paragraph)}</p>
    </div>`;
}

export function buildReportSchemaSectionHtml(input: WatchReportPackageInput): string {
  const structured = extractStructuredReportSections(input);
  const hasLifelines = Boolean(input.femaLifelines && input.femaLifelines.length > 0);
  const summaryHeading = hasLifelines ? '2. SUMMARY' : 'SUMMARY';
  const summaryBoxHtml = buildExecutiveSummaryBoxHtml(input);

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
    <h2 id="report-schema-heading">${escapeTemplateText(summaryHeading)}</h2>
    ${summaryBoxHtml}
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
  const reportTypeHero = meta.title.toUpperCase();
  const assembledTitle = resolveAssembledReportTitle(input);
  const incidentId = resolveEffectiveIncidentId(input);
  const urgencyUpper = normalizeSingleLineText(input.urgencyTag || 'INCIDENT MONITORING').toUpperCase();
  const subject = resolveCleanReportSubject(input);
  const structured = extractStructuredReportSections(input);
  const effectiveTz = input.timeZone || DEFAULT_REPORT_TIME_ZONE;
  const preparedAtDisplay = formatReportDateTime24h(input.header.dateTimeIso, effectiveTz);

  const cleanEntries = input.entries.map((entry) => {
    const { cleanText } = splitEntryTextAndUrl(entry.text, entry.url);
    return {
      timestamp: formatReportDateTime24h(entry.timestamp, effectiveTz),
      status: entry.verified ? 'Confirmed' : '[UNCONFIRMED]',
      text: cleanText,
      source: entry.source,
    };
  });

  const provenanceLabel =
    input.header.recordProvenance === 'AI-Drafted'
      ? 'AI-Drafted (Pending Review)'
      : 'Human-Verified';
  const verificationLine = input.header.factsVerified
    ? provenanceLabel
    : `[UNCONFIRMED] · ${provenanceLabel}`;

  // Plain text email
  const plainLines: string[] = [];
  if (input.isExerciseMode) {
    plainLines.push('*** EXERCISE REPORT — DRILL DATA ONLY ***', '');
  }
  plainLines.push(subject);
  plainLines.push('='.repeat(Math.min(subject.length, 84)));
  plainLines.push(`Report Type: ${reportTypeHero} | Concern / Urgency: ${urgencyUpper}`);
  plainLines.push(`Hazard / Alert: ${assembledTitle}`);
  plainLines.push(`Report ID: ${incidentId} | Date / Time: ${preparedAtDisplay}`);
  if (brand.operatingAuthorityLine) {
    plainLines.push(`Operating Authority: ${brand.operatingAuthorityLine}`);
  }
  plainLines.push(`Provenance: ${verificationLine}`);
  plainLines.push('');

  const execSummary = buildSingleParagraphExecutiveSummary(input);

  if (input.femaLifelines && input.femaLifelines.length > 0) {
    plainLines.push(...formatIconDrivenLifelinesPlainText(input.femaLifelines));
  }

  plainLines.push(input.femaLifelines && input.femaLifelines.length > 0 ? '2. SUMMARY' : 'SUMMARY');
  plainLines.push('----------');
  plainLines.push(execSummary.paragraph);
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

  const hasExplicitWeatherAlerts =
    input.weatherAlerts !== undefined && input.weatherAlerts !== null;

  if (input.sevenDayForecast && input.sevenDayForecast.days.length > 0) {
    plainLines.push(
      ...formatSevenDayForecastPlainText(input.sevenDayForecast, effectiveTz, {
        suppressInlineAlerts: hasExplicitWeatherAlerts,
      })
    );
  }

  if (hasExplicitWeatherAlerts && input.weatherAlerts) {
    plainLines.push(
      ...formatWeatherAlertsBelowForecastPlainText(input.weatherAlerts, effectiveTz)
    );
  }

  if (input.eocStatus) {
    plainLines.push(...formatRegionalEocStatusPlainText(input.eocStatus, effectiveTz));
  }

  if (input.procedureChecklist?.includeInReport) {
    plainLines.push(
      ...formatProcedureChecklistPlainText(input.procedureChecklist, input.isExerciseMode)
    );
  }

  if (input.photoAttachments && input.photoAttachments.length > 0) {
    plainLines.push(...formatPhotoAttachmentsPlainText(input.photoAttachments, effectiveTz));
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

  const specialNotesPlain = formatSpecialNotesAndGeneralMessagesPlainText({
    specialNotes: input.specialNotes,
    generalMessages: input.generalMessages,
    timeZone: effectiveTz,
  });
  if (specialNotesPlain.length > 0) {
    plainLines.push('', ...specialNotesPlain);
  }

  plainLines.push('', '---');
  plainLines.push(`Prepared By: ${input.preparedBy}`);
  plainLines.push(brand.footerContactLine);
  plainLines.push(brand.copyright);

  // Clean inline-styled HTML email
  const sectionsHtml = structured.blocks
    .map((block) => {
      const rows = block.items
        .map(
          (item) =>
            `<p style="margin:0 0 8px 0;font-size:13px;line-height:1.45;color:#111827;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;"><strong>${escapeTemplateText(item.label)}:</strong> ${escapeTemplateText(item.value)}</p>`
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
              `<li style="margin-bottom:6px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;"><strong>[${escapeTemplateText(e.status)}]</strong> ${escapeTemplateText(e.text)} <span style="color:#475569;">(${escapeTemplateText(e.source)} · ${escapeTemplateText(e.timestamp)})</span></li>`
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

  const lifelinesEmailHtml =
    input.femaLifelines && input.femaLifelines.length > 0
      ? buildIconDrivenLifelinesReportHtml(input.femaLifelines, input.lifelineIconAssets)
      : '';
  const forecastEmailHtml =
    input.sevenDayForecast && input.sevenDayForecast.days.length > 0
      ? buildSevenDayForecastReportHtml(input.sevenDayForecast, effectiveTz, {
          suppressInlineAlertCallout: hasExplicitWeatherAlerts,
        })
      : '';
  const weatherAlertsEmailHtml =
    hasExplicitWeatherAlerts && input.weatherAlerts
      ? buildWeatherAlertsBelowForecastHtml(input.weatherAlerts, effectiveTz)
      : '';
  const eocStatusEmailHtml = input.eocStatus
    ? buildRegionalEocStatusReportHtml(input.eocStatus, effectiveTz)
    : '';
  const specialNotesEmailHtml = buildSpecialNotesAndGeneralMessagesReportHtml({
    specialNotes: input.specialNotes,
    generalMessages: input.generalMessages,
    timeZone: effectiveTz,
  });
  const checklistEmailHtml = input.procedureChecklist?.includeInReport
    ? buildProcedureChecklistReportHtml(input.procedureChecklist, input.isExerciseMode)
    : '';
  const photosEmailHtml =
    input.photoAttachments && input.photoAttachments.length > 0
      ? buildPhotoAttachmentsReportHtml(input.photoAttachments, effectiveTz)
      : '';

  const hasEmailLifelines = Boolean(input.femaLifelines && input.femaLifelines.length > 0);
  const emailSummaryHeading = hasEmailLifelines ? '2. SUMMARY' : 'SUMMARY';
  const emailSummaryBoxHtml = `<div style="margin:0 0 12px 0;padding:10px 12px;border:1px solid #94a3b8;border-left:4px solid #b45309;border-radius:4px;background:#f8fafc;">
      <div style="font-size:12px;font-weight:800;text-transform:uppercase;color:#0f172a;margin-bottom:6px;">${escapeTemplateText(emailSummaryHeading)}</div>
      <p style="margin:0;font-size:13px;line-height:1.48;color:#111827;overflow-wrap:anywhere;word-break:break-word;">${escapeTemplateText(execSummary.paragraph)}</p>
    </div>`;

  const htmlBody = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeTemplateText(subject)}</title>
  <style>
    @media screen and (max-width: 600px) {
      .email-subject-title {
        white-space: normal !important;
        overflow: visible !important;
        text-overflow: clip !important;
        overflow-wrap: anywhere !important;
      }
    }
  </style>
</head>
<body style="margin:0;padding:12px 12px 24px 12px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#111827;box-sizing:border-box;max-width:100%;overflow-x:hidden;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;table-layout:fixed;">
    ${
      input.isExerciseMode
        ? `<tr><td style="background:#fef3c7;color:#78350f;font-weight:800;text-align:center;padding:8px 14px;border-bottom:2px solid #b45309;font-size:12px;">EXERCISE REPORT — DRILL DATA ONLY</td></tr>`
        : ''
    }
    <tr>
      <td style="background:#0B1120;color:#f8fafc;padding:12px 16px;border-bottom:4px solid #F59E0B;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="vertical-align:top;">
              <div style="font-size:13px;font-weight:900;letter-spacing:0.05em;text-transform:uppercase;color:#FBBF24;line-height:1.2;">${escapeTemplateText(reportTypeHero)}</div>
            </td>
            <td align="right" style="vertical-align:top;padding-left:10px;">
              <span style="display:inline-block;padding:2px 8px;border-radius:4px;background:#0f172a;color:#fef3c7;border:1.5px solid #F59E0B;font-size:10px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;white-space:nowrap;">${escapeTemplateText(urgencyUpper)}</span>
            </td>
          </tr>
        </table>
        <div class="email-subject-title" style="margin-top:3px;font-size:17px;font-weight:900;color:#ffffff;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">${escapeTemplateText(assembledTitle)}</div>
        <div style="margin-top:4px;font-size:11px;font-weight:600;color:#e2e8f0;line-height:1.35;min-width:0;overflow-wrap:anywhere;">
          <strong style="color:#ffffff;">Report ID:</strong> ${escapeTemplateText(incidentId)}
          <span style="margin:0 6px;color:#94a3b8;" aria-hidden="true">|</span>
          <strong style="color:#ffffff;">Date / Time:</strong> ${escapeTemplateText(preparedAtDisplay)}
        </div>
        ${
          brand.operatingAuthorityLine
            ? `<div style="font-size:11px;font-weight:700;color:#cbd5e1;margin-top:2px;">${escapeTemplateText(brand.operatingAuthorityLine)}</div>`
            : ''
        }
      </td>
    </tr>
    <tr>
      <td style="padding:14px 18px;">
        ${lifelinesEmailHtml}
        ${emailSummaryBoxHtml}
        ${sectionsHtml}
        ${mapEmailBlock}
        ${forecastEmailHtml}
        ${weatherAlertsEmailHtml}
        ${eocStatusEmailHtml}
        ${checklistEmailHtml}
        ${photosEmailHtml}
        <div style="margin:0 0 6px 0;">
          <h3 style="margin:0 0 6px 0;font-size:12px;font-weight:800;text-transform:uppercase;color:#0f172a;">Operational Entries (${cleanEntries.length})</h3>
          ${entriesHtml}
        </div>
        ${specialNotesEmailHtml}
      </td>
    </tr>
    <tr>
      <td style="background:#e2e8f0;padding:10px 18px;border-top:2px solid #b45309;font-size:11px;color:#111827;line-height:1.5;">
        <div style="padding-bottom:4px;margin-bottom:4px;border-bottom:1px solid #94a3b8;"><strong>Prepared By:</strong> ${escapeTemplateText(input.preparedBy)}</div>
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

export function buildPaginatedPdfPrintReport(
  input: WatchReportPackageInput,
  templateHtml: string,
  options?: { includeCombinationBlocks?: boolean }
): PaginatedReportResult {
  const brand = input.branding ?? resolveReportBranding();
  const meta = WATCH_REPORT_LABELS[input.reportType];
  const reportTypeHero = meta.title.toUpperCase();
  const assembledTitle = resolveAssembledReportTitle(input);
  const incidentId = resolveEffectiveIncidentId(input);
  const urgencyUpper = normalizeSingleLineText(input.urgencyTag || 'INCIDENT MONITORING').toUpperCase();
  const combinedSubject = resolveCleanReportSubject(input);
  const cleanOp = input.opPeriod.trim() || 'OP-1';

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
      <div class="subject-line">${escapeTemplateText(combinedSubject)}</div>
      <div style="margin-top:4px;"><strong>Action Link Reference:</strong> ${escapeTemplateText(push.actionLabel)} (${escapeTemplateText(push.actionHref)})</div>
    </section>`;
  }

  const effectiveTz = input.timeZone || DEFAULT_REPORT_TIME_ZONE;

  // Run populateLockedTemplate first to honor every locked branding, seal, and copyright slot
  const populatedLockedHtml = populateLockedTemplate(
    templateHtml,
    {
      REPORT_TITLE: assembledTitle,
      REPORT_TYPE_LABEL: reportTypeHero,
      REPORT_ID: incidentId,
      URGENCY_TAG: urgencyUpper,
      MISSION_NAME: input.missionName,
      MISSION_NUMBER: input.missionNumber,
      OPERATIONAL_PERIOD: cleanOp,
      LOCATION_AREA: input.header.locationArea,
      PREPARED_BY: input.preparedBy,
      PREPARED_AT: formatReportDateTime24h(input.header.dateTimeIso, effectiveTz),
      ENTRY_COUNT: String(input.entries.length),
    },
    {
      EXERCISE_BANNER: input.isExerciseMode
        ? '<div class="exercise-banner" role="alert">EXERCISE REPORT — DRILL DATA ONLY</div>'
        : '',
      COMBINATION_ALERT_SECTION: combinationAlertHtml,
      ICS201_BRIEFING_SECTION: '',
      MAP_SECTION: '',
      SUMMARY_SECTION: '',
      REPORT_ROWS: '',
      COMBINATION_DISTRIBUTION_SECTION: combinationDistributionHtml,
    },
    brand
  );

  const structured = extractStructuredReportSections(input);

  return buildPaginatedReportDocument({
    input: {
      ...input,
      header: {
        ...input.header,
        reportId: incidentId,
      },
    },
    populatedLockedHtml,
    structured,
    brand,
    cleanTitle: assembledTitle,
    combinationAlertHtml,
    combinationDistributionHtml,
  });
}

export function buildPdfPrintReportHtml(
  input: WatchReportPackageInput,
  templateHtml: string,
  options?: { includeCombinationBlocks?: boolean }
): string {
  return buildPaginatedPdfPrintReport(input, templateHtml, options).html;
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
