import type { IncidentLogRecord, SourceType } from '../../db/types';
import { formatCoordinates } from '../GisModule/utils/gisGeoUtils';
import type { FemaLifelineEntry, LifelineStatus } from '../sitrep/types/ExecutiveSitRepPayload';
import { formatWatchReportTitle } from './ics201ReportModel';
import type { ReportTypeSchemaData } from './reportOutputTemplates';
import { extractCoordinatesFromText } from './signalMapTarget';
import type { HazardSignal, WatchReportEntry, WatchReportType } from './types';

export type ReportRecordProvenance = SourceType; // 'AI-Drafted' | 'Human-Verified'

export interface AutoPopulatedReportDraft {
  reportType: WatchReportType;
  subject: string;
  formattedTitle: string;
  urgencyTag: string;
  locationArea: string;
  reportDateTimeIso: string;
  sourceAttribution: string;
  keyMetricsLine: string;
  briefingSummary: string;
  knownAndProjectedImpacts: string;
  recommendedActions: string;
  verified: boolean;
  sourceType: ReportRecordProvenance;
  triggeredById: string;
  triggeredAt: string;
}

export interface StagedSitRepAutoDraft {
  sourceId: string;
  sourceTitle: string;
  sourceAttribution: string;
  timestampIso: string;
  verified: boolean;
  sourceType: ReportRecordProvenance;
  suggestedLifelineUpdates: Array<{
    name: FemaLifelineEntry['name'];
    status: LifelineStatus;
    deltaNote: string;
  }>;
  suggestedLineOfEffort: string;
  stagedAt: string;
}

export interface WorkflowCoachTip {
  id: string;
  tone: 'warning' | 'info' | 'ready';
  badge: string;
  label: string;
  detail: string;
  tooltip: string;
}

function cleanSubjectFromSignalTitle(rawTitle: string): string {
  return (
    rawTitle
      .replace(/^\[UNCONFIRMED\]\s*/i, '')
      .replace(/^(USGS ENS|NWS Seattle|WA EMD|KCOEM|PDC DisasterAWARE)\s*[:—-]\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Operational Watch Event'
  );
}

function deriveUrgencyTagFromSignal(signal: HazardSignal): string {
  if (
    signal.tsunamiFlag ||
    signal.pagerAlert === 'red' ||
    signal.pagerAlert === 'orange' ||
    signal.severity === 'CRITICAL'
  ) {
    return 'IMMEDIATE LIFE SAFETY';
  }
  if (signal.severity === 'WARNING' || (signal.magnitude !== undefined && signal.magnitude >= 3.6)) {
    return 'ACTION REQUIRED';
  }
  if (signal.severity === 'ADVISORY') {
    return 'INCIDENT MONITORING';
  }
  return 'ROUTINE / INFORMATIONAL';
}

function formatSignalLocationWithCoords(signal: HazardSignal): string {
  const baseLocation = (signal.extractedLocation || signal.region || '').trim();
  const coords =
    typeof signal.lat === 'number' &&
    typeof signal.lon === 'number' &&
    Number.isFinite(signal.lat) &&
    Number.isFinite(signal.lon)
      ? { lat: signal.lat, lon: signal.lon }
      : extractCoordinatesFromText(
          `${signal.extractedLocation || ''} ${signal.region || ''} ${signal.summary || ''}`
        );

  if (coords) {
    const coordStr = formatCoordinates(coords.lat, coords.lon);
    return baseLocation ? `${baseLocation} (${coordStr})` : coordStr;
  }
  return baseLocation || 'Jurisdiction-Wide / Puget Sound';
}

function buildKeyHazardMetrics(signal: HazardSignal): string {
  const parts: string[] = [];
  if (typeof signal.magnitude === 'number' && Number.isFinite(signal.magnitude)) {
    parts.push(`Magnitude M${signal.magnitude.toFixed(1)}`);
  }
  if (typeof signal.depthKm === 'number' && Number.isFinite(signal.depthKm)) {
    parts.push(`Depth ${signal.depthKm.toFixed(1)} km`);
  }
  if (signal.pagerAlert) {
    parts.push(`PAGER ${signal.pagerAlert.toUpperCase()}`);
  }
  if (typeof signal.feltReports === 'number' && signal.feltReports > 0) {
    parts.push(`${signal.feltReports.toLocaleString()} felt report(s)`);
  }
  if (signal.tsunamiFlag) {
    parts.push('Tsunami Message Issued');
  }
  if (parts.length === 0) {
    parts.push(`Severity ${signal.severity}`);
  }
  return parts.join(' · ');
}

function resolveSignalVerification(signal: HazardSignal): boolean {
  if (signal.verified !== undefined) return signal.verified;
  return (
    signal.source !== 'MANUAL_WATCH' &&
    signal.source !== 'GMAIL_INTAKE' &&
    signal.source !== 'SOCIAL_LEAD'
  );
}

/**
 * Auto-populates Spot / Incident / DSAR / IOR report fields from any Watch Center hazard signal,
 * clearly tagged as AI-Drafted pending human Watch Officer review while preserving [UNCONFIRMED] status.
 */
export function buildAutoPopulatedDraftFromSignal(
  signal: HazardSignal,
  reportType: WatchReportType
): AutoPopulatedReportDraft {
  const verified = resolveSignalVerification(signal);
  const subject = cleanSubjectFromSignalTitle(signal.title);
  const urgencyTag = deriveUrgencyTagFromSignal(signal);
  const reportDateTimeIso = signal.timestamp || new Date().toISOString();
  const locationArea = formatSignalLocationWithCoords(signal);
  const sourceAttribution =
    signal.sourceLabel ||
    signal.officialSourceBadge ||
    signal.detectedAgency ||
    signal.source;
  const keyMetricsLine = buildKeyHazardMetrics(signal);
  const unconfirmedPrefix = verified ? '' : '[UNCONFIRMED] ';

  const cleanSummary = (signal.summary || subject).replace(/\s+/g, ' ').trim();
  const briefingSummary = `${unconfirmedPrefix}${subject} reported at ${locationArea}. ${cleanSummary} (Source: ${sourceAttribution}; Key metrics: ${keyMetricsLine}).`;

  const knownAndProjectedImpacts = signal.tsunamiFlag
    ? `${unconfirmedPrefix}Potential coastal tsunami inundation or strong currents near ${locationArea}. Verify NOAA/NTWC bulletins and coastal siren/evacuation posture.`
    : typeof signal.magnitude === 'number' && signal.magnitude >= 3.6
      ? `${unconfirmedPrefix}Potential localized shaking impacts (${keyMetricsLine}). Check critical lifelines, unreinforced masonry structures, and utility feeders.`
      : `${unconfirmedPrefix}Monitoring localized impacts for ${locationArea} (${keyMetricsLine}). Awaiting partner and field confirmation of lifeline disruptions.`;

  const recommendedActions = verified
    ? `1. Confirm local jurisdictional impacts with ${sourceAttribution} and partner EOCs. 2. Brief duty leadership if thresholds escalate. 3. Log operational updates and any [AAR-OBSERVATION] items.`
    : `1. Cross-check [UNCONFIRMED] report against USGS, NWS, or WA EMD before external dispatch. 2. Keep [UNCONFIRMED] indicator intact until Watch Officer verification is logged.`;

  const formattedTitle = formatWatchReportTitle({
    reportType,
    subject,
    dateIso: reportDateTimeIso,
    urgencyTag,
  });

  return {
    reportType,
    subject,
    formattedTitle,
    urgencyTag,
    locationArea,
    reportDateTimeIso,
    sourceAttribution,
    keyMetricsLine,
    briefingSummary,
    knownAndProjectedImpacts,
    recommendedActions,
    verified,
    sourceType: 'AI-Drafted',
    triggeredById: signal.id,
    triggeredAt: new Date().toISOString(),
  };
}

/**
 * Builds an auto-populated report draft from Watch Center incident log records.
 */
export function buildAutoPopulatedDraftFromWatchLogs(
  logs: IncidentLogRecord[],
  reportType: WatchReportType,
  missionName = 'Watch Center Monitoring'
): AutoPopulatedReportDraft | null {
  if (!logs || logs.length === 0) return null;
  const recent = logs.slice(-5).reverse();
  const latest = recent[0];
  const anyUnconfirmed = recent.some((l) => l.verification_status !== 'VERIFIED');
  const uniqueSources = Array.from(
    new Set(recent.map((l) => l.source_attribution).filter(Boolean))
  ).slice(0, 3);
  const coords = extractCoordinatesFromText(recent.map((l) => l.summary).join(' '));
  const locationArea = coords
    ? `${missionName} (${formatCoordinates(coords.lat, coords.lon)})`
    : missionName;
  const urgencyTag = anyUnconfirmed ? 'INCIDENT MONITORING' : 'ACTION REQUIRED';
  const unconfirmedPrefix = anyUnconfirmed ? '[UNCONFIRMED] ' : '';

  const briefingSummary = `${unconfirmedPrefix}Compiled from ${recent.length} Watch Center log item(s): ${latest.summary}`;
  const knownAndProjectedImpacts = recent
    .slice(0, 3)
    .map((l) => `${l.verification_status === 'VERIFIED' ? '' : '[UNCONFIRMED] '}${l.summary}`)
    .join(' | ');

  return {
    reportType,
    subject: missionName,
    formattedTitle: formatWatchReportTitle({
      reportType,
      subject: missionName,
      dateIso: latest.entry_timestamp,
      urgencyTag,
    }),
    urgencyTag,
    locationArea,
    reportDateTimeIso: latest.entry_timestamp,
    sourceAttribution: uniqueSources.join('; ') || 'Watch Center Log',
    keyMetricsLine: `${recent.length} Watch Center log item(s)`,
    briefingSummary,
    knownAndProjectedImpacts,
    recommendedActions:
      'Review auto-drafted summary against source logs, confirm Human-Verified sign-off, and check Community Lifelines before distribution.',
    verified: !anyUnconfirmed,
    sourceType: 'AI-Drafted',
    triggeredById: latest.id,
    triggeredAt: new Date().toISOString(),
  };
}

/**
 * Merges an auto-populated draft cleanly into the active report schema without losing unrelated report tabs.
 */
export function applyAutoPopulatedDraftToSchema(
  current: ReportTypeSchemaData,
  draft: AutoPopulatedReportDraft
): ReportTypeSchemaData {
  if (draft.reportType === 'SPOT_REPORT') {
    return {
      ...current,
      spot: {
        ...current.spot,
        briefingSummary: draft.briefingSummary,
        knownAndProjectedImpacts: draft.knownAndProjectedImpacts,
        potentialActions: draft.recommendedActions,
      },
    };
  }
  if (draft.reportType === 'INCIDENT_REPORT') {
    return {
      ...current,
      incident: {
        ...current.incident,
        briefingSummary: draft.briefingSummary,
        knownAndProjectedImpacts: draft.knownAndProjectedImpacts,
        ics201InitialActions: draft.recommendedActions,
      },
    };
  }
  if (draft.reportType === 'INITIAL_OPERATING_REPORT') {
    return {
      ...current,
      ior: {
        ...current.ior,
        reportingLocationDateTime: `${draft.locationArea} · ${new Date(draft.reportDateTimeIso).toLocaleString()}`,
        weatherEnvironmentalConditions: draft.briefingSummary,
        assignments: draft.recommendedActions,
      },
    };
  }
  return {
    ...current,
    dsar: {
      ...current.dsar,
      activeMonitoringSummary: draft.briefingSummary,
      weatherAndHazardOutlook: draft.knownAndProjectedImpacts,
      watchTurnoverPriorities: draft.recommendedActions,
    },
  };
}

/**
 * Derives suggested FEMA Community Lifeline status updates and a Line of Effort
 * from a hazard signal or set of watch log summaries (strictly AI-Drafted until human verified).
 */
export function buildSitRepAutoDraftFromSignal(signal: HazardSignal): StagedSitRepAutoDraft {
  const verified = resolveSignalVerification(signal);
  const text = `${signal.title} ${signal.summary} ${signal.region}`.toLowerCase();
  const status: LifelineStatus =
    signal.severity === 'CRITICAL' || signal.tsunamiFlag ? 'RED' : 'YELLOW';
  const unconfirmedTag = verified ? '' : '[UNCONFIRMED] ';
  const location = formatSignalLocationWithCoords(signal);
  const note = `${unconfirmedTag}${cleanSubjectFromSignalTitle(signal.title)} (${location}) — Source: ${
    signal.sourceLabel || signal.detectedAgency || signal.source
  }`;

  const updates: StagedSitRepAutoDraft['suggestedLifelineUpdates'] = [];
  if (/\b(power|outage|substation|feeder|utility|grid|energy|gas)\b/.test(text)) {
    updates.push({ name: 'Energy', status, deltaNote: note });
  }
  if (/\b(phone|nawas|alert\s*(?:&|and)\s*warning|comms|radio|network|cellular|911|dispatch)\b/.test(text)) {
    updates.push({ name: 'Communications', status, deltaNote: note });
  }
  if (/\b(road|highway|bridge|ferry|rail|airport|traffic|landslide|transport)\b/.test(text)) {
    updates.push({ name: 'Transportation', status, deltaNote: note });
  }
  if (/\b(hospital|medical|ems|casualt|injury|smoke|aqi|air\s+quality|shelter)\b/.test(text)) {
    updates.push({ name: 'Health & Medical', status, deltaNote: note });
  }
  if (/\b(water|flood|river|sewer|dam|levee)\b/.test(text)) {
    updates.push({ name: 'Water Systems', status, deltaNote: note });
  }
  if (updates.length === 0) {
    updates.push({ name: 'Safety & Security', status, deltaNote: note });
  }

  return {
    sourceId: signal.id,
    sourceTitle: cleanSubjectFromSignalTitle(signal.title),
    sourceAttribution: signal.sourceLabel || signal.detectedAgency || signal.source,
    timestampIso: signal.timestamp || new Date().toISOString(),
    verified,
    sourceType: 'AI-Drafted',
    suggestedLifelineUpdates: updates,
    suggestedLineOfEffort: `${unconfirmedTag}Verify impacts and coordinate partner response for ${cleanSubjectFromSignalTitle(
      signal.title
    )} (${location}).`,
    stagedAt: new Date().toISOString(),
  };
}

export function isWeakSourceAttribution(source: string | undefined | null): boolean {
  const cleaned = (source || '').trim().toLowerCase();
  return (
    cleaned.length < 3 ||
    cleaned === 'unknown' ||
    cleaned === 'n/a' ||
    cleaned === 'none' ||
    cleaned === 'tbd'
  );
}

/**
 * Concise, plain-language NIMS workflow coaching for Watch Reports (SR / IR / DSAR / IOR).
 */
export function evaluateReportWorkflowCoaching(params: {
  reportType: WatchReportType;
  recordProvenance: ReportRecordProvenance;
  factsVerified: boolean;
  locationArea: string;
  activeSummary: string;
  entries: WatchReportEntry[];
  mapEnabled: boolean;
}): WorkflowCoachTip[] {
  const tips: WorkflowCoachTip[] = [];
  const unconfirmedEntries = params.entries.filter(
    (e) => !e.verified || /\[UNCONFIRMED\]/i.test(e.text)
  );
  const missingSourceEntries = params.entries.filter((e) => isWeakSourceAttribution(e.source));

  if (params.recordProvenance === 'AI-Drafted') {
    tips.push({
      id: 'coach-ai-review',
      tone: 'warning',
      badge: 'REVIEW REQUIRED',
      label: 'AI-Drafted content awaiting human verification',
      detail:
        'Confirm auto-populated location, metrics, and summary, then mark Human-Verified before export or dispatch.',
      tooltip:
        'Auto-populated report fields start as AI-Drafted to keep a human Watch Officer in the loop before publishing.',
    });
  }

  if (!params.factsVerified || unconfirmedEntries.length > 0) {
    const countText =
      unconfirmedEntries.length > 0
        ? `${unconfirmedEntries.length} unconfirmed entry(s)`
        : 'Report marked uncorroborated';
    tips.push({
      id: 'coach-unconfirmed',
      tone: 'warning',
      badge: '[UNCONFIRMED]',
      label: `${countText} — keep [UNCONFIRMED] tags until corroborated`,
      detail:
        'Cross-check with USGS, NWS, or WA EMD before removing [UNCONFIRMED] indicators.',
      tooltip:
        'Plain-language NIMS policy requires uncorroborated claims to stay explicitly marked [UNCONFIRMED].',
    });
  }

  if (missingSourceEntries.length > 0) {
    tips.push({
      id: 'coach-missing-source',
      tone: 'warning',
      badge: 'SOURCE CHECK',
      label: `${missingSourceEntries.length} entry(s) missing clear source attribution`,
      detail: 'Add the originating agency, watch desk, or caller so partners can verify provenance.',
      tooltip: 'Every operational entry should identify who reported the fact and when.',
    });
  }

  if (!params.activeSummary.trim() && params.entries.length === 0) {
    tips.push({
      id: 'coach-autopopulate',
      tone: 'info',
      badge: 'QUICK START',
      label: 'Promote a hazard signal or pull confirmed Watch Logs',
      detail:
        'Promoting any threat card auto-populates title, location/coordinates, metrics, and summary.',
      tooltip: 'Eliminates manual re-typing while keeping you in control of final verification.',
    });
  } else {
    tips.push({
      id: 'coach-next-step',
      tone: 'info',
      badge: 'NEXT CHECK',
      label:
        params.reportType === 'DAILY_SA_REPORT'
          ? 'Review Community Lifelines & capture [AAR-OBSERVATION] items'
          : !params.mapEnabled
            ? 'Consider attaching an operational map & flagging [AAR-OBSERVATION] notes'
            : 'Review lifeline impacts & log any [AAR-OBSERVATION] items for Recovery',
      detail:
        'Confirm affected area accuracy and note coordination lessons in the Watch Center Log for After-Action Review.',
      tooltip:
        'In-flight [AAR-OBSERVATION] tags feed directly into Phase 3 Recovery & After-Action Reporting.',
    });
  }

  return tips.slice(0, 4);
}

/**
 * Concise workflow coaching for Executive Situation Report (SitRepBuilderView).
 */
export function evaluateSitRepWorkflowCoaching(params: {
  provenance: ReportRecordProvenance;
  hasUnconfirmedBullets: boolean;
  missingSourceCount: number;
  allLifelinesGreen: boolean;
  hasWarningOrCriticalLogs: boolean;
  humanReviewed: boolean;
  distributionScope: 'INTERNAL_SOVEREIGN' | 'SHARED_COP';
}): WorkflowCoachTip[] {
  const tips: WorkflowCoachTip[] = [];

  if (params.provenance === 'AI-Drafted' && !params.humanReviewed) {
    tips.push({
      id: 'sitrep-ai-review',
      tone: 'warning',
      badge: 'REVIEW REQUIRED',
      label: 'AI-Drafted SitRep inputs require Human-Verified review',
      detail:
        'Inspect auto-drafted BLUF bullets and lifeline updates, then confirm Human-Verified review before publishing.',
      tooltip: 'Human-in-the-loop sign-off prevents unreviewed auto-drafts from being distributed.',
    });
  }

  if (params.hasUnconfirmedBullets) {
    tips.push({
      id: 'sitrep-unconfirmed',
      tone: 'warning',
      badge: '[UNCONFIRMED]',
      label: 'Uncorroborated BLUF items remain tagged [UNCONFIRMED]',
      detail:
        'Verify pending watch logs or uncheck uncorroborated items if publishing a confirmed-only executive briefing.',
      tooltip: 'Unverified watch logs automatically carry the [UNCONFIRMED] prefix in SitRep outputs.',
    });
  }

  if (params.missingSourceCount > 0) {
    tips.push({
      id: 'sitrep-missing-source',
      tone: 'warning',
      badge: 'SOURCE CHECK',
      label: `${params.missingSourceCount} briefing item(s) missing source attribution`,
      detail: 'Update source attribution in the Watch Center Log so executive facts remain auditable.',
      tooltip: 'SitRep Publisher standards require verifiable source attribution and ISO timestamps.',
    });
  }

  if (params.allLifelinesGreen && params.hasWarningOrCriticalLogs) {
    tips.push({
      id: 'sitrep-lifeline-check',
      tone: 'info',
      badge: 'LIFELINE CHECK',
      label: 'Active hazard logs detected while all 8 FEMA Community Lifelines are GREEN',
      detail:
        'Check whether Energy, Communications, Transportation, Water, or Safety & Security should be YELLOW or RED.',
      tooltip: 'Ensures Community Lifeline statuses match active Watch Center hazard observations.',
    });
  } else {
    tips.push({
      id: 'sitrep-aar-scope',
      tone: 'ready',
      badge: params.distributionScope === 'SHARED_COP' ? 'SHARED COP' : 'AAR CHECK',
      label:
        params.distributionScope === 'SHARED_COP'
          ? 'Shared Partner View active — internal costs & Tribal records auto-redacted'
          : 'Capture coordination lessons with [AAR-OBSERVATION] in Watch Logs',
      detail:
        params.distributionScope === 'SHARED_COP'
          ? 'Verify no sensitive agency-only notes remain in manual lifeline text before sharing.'
          : 'Flag key operational lessons during response to streamline Phase 3 After-Action Review.',
      tooltip: 'Supports NIMS information-sharing hygiene and continuous After-Action improvement.',
    });
  }

  return tips.slice(0, 4);
}

/**
 * Concise workflow coaching for Watch Center Log Composer (LogEntryComposer).
 */
export function evaluateLogEntryCoaching(params: {
  summary: string;
  sourceAttribution: string;
  sourceType: SourceType;
  isAarObservation: boolean;
}): WorkflowCoachTip[] {
  const tips: WorkflowCoachTip[] = [];
  if (params.summary.trim().length > 0 && isWeakSourceAttribution(params.sourceAttribution)) {
    tips.push({
      id: 'log-source-missing',
      tone: 'warning',
      badge: 'SOURCE NEEDED',
      label: 'Add source attribution before appending',
      detail: 'Name the reporting agency, caller, or feed (e.g., WA SEOC, NWS Seattle, Snohomish DEM).',
      tooltip: 'Source attribution is required for auditable Watch Center records.',
    });
  }
  if (params.sourceType === 'AI-Drafted') {
    tips.push({
      id: 'log-ai-unconfirmed',
      tone: 'warning',
      badge: 'AI-DRAFTED',
      label: 'Will be logged as [UNCONFIRMED] pending Watch Officer verification',
      detail: 'Use the Verification Queue to confirm after checking authoritative sources.',
      tooltip: 'AI-Drafted entries always preserve [UNCONFIRMED] status until human verified.',
    });
  }
  if (!params.isAarObservation && /\b(lesson|gap|delay|workaround|outage|backup|after[- ]action)\b/i.test(params.summary)) {
    tips.push({
      id: 'log-aar-hint',
      tone: 'info',
      badge: '[AAR-OBSERVATION]',
      label: 'Looks like an After-Action observation',
      detail: 'Check the [AAR-OBSERVATION] flag below to track this item for Recovery & AAR.',
      tooltip: 'Captures in-flight improvement items without leaving the active Watch Log.',
    });
  }
  return tips;
}
