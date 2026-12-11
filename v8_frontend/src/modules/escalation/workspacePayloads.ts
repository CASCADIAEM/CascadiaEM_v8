import { CEM_BRANDING } from '../../config/branding';
import { deduplicateTitleDateStamp } from '../watchOfficer/ics201ReportModel';
import type { HazardSignal } from '../watchOfficer/types';
import type { ErtBriefingPacket } from './types';

export interface GoogleDocsTokenBundle {
  targetSystem: 'GOOGLE_WORKSPACE_MCP_DOCS';
  templateKind: 'EXECUTIVE_SITREP' | 'SPOT_REPORT' | 'INCIDENT_REPORT' | 'IAP_BASE';
  lockedLayoutPolicy: 'POPULATE_TOKENS_ONLY';
  humanSignOffRequired: true;
  approvedBy: string;
  approvedAt: string;
  isExercise: boolean;
  organization: string;
  tokens: Record<string, string>;
}

/**
 * Generates a strict {{PLACEHOLDER}} token map for Google Docs template population
 * via Google Workspace MCP without modifying logos, fonts, colors, or layout structure.
 */
export function buildGoogleDocsTokenBundle(
  templateKind: GoogleDocsTokenBundle['templateKind'],
  approvedBy: string,
  isExercise: boolean,
  rawTokens: Record<string, string>
): GoogleDocsTokenBundle {
  const normalized: Record<string, string> = {
    '{{BRAND_ORG}}': CEM_BRANDING.organization,
    '{{BRAND_WEBSITE}}': CEM_BRANDING.website,
    '{{BRAND_EMAIL}}': CEM_BRANDING.email,
    '{{BRAND_AUTHORITY}}': CEM_BRANDING.principalAuthority,
    '{{BRAND_COPYRIGHT}}': CEM_BRANDING.copyright,
    '{{BRAND_FRAMEWORK}}': CEM_BRANDING.framework,
  };

  for (const [key, val] of Object.entries(rawTokens)) {
    const tokenKey = key.startsWith('{{') && key.endsWith('}}') ? key : `{{${key}}}`;
    normalized[tokenKey] = val;
  }

  return {
    targetSystem: 'GOOGLE_WORKSPACE_MCP_DOCS',
    templateKind,
    lockedLayoutPolicy: 'POPULATE_TOKENS_ONLY',
    humanSignOffRequired: true,
    approvedBy,
    approvedAt: new Date().toISOString(),
    isExercise,
    organization: CEM_BRANDING.organization,
    tokens: normalized,
  };
}

export interface ErtCalendarMeetPayload {
  targetSystem: 'GOOGLE_WORKSPACE_MCP_CALENDAR_MEET';
  summary: string;
  durationMinutes: number;
  startIso: string;
  googleMeetUrl: string;
  attendees: string[];
  humanApprovedBy: string;
  description: string;
}

/**
 * Builds a structured 30-minute ERT Briefing & Google Meet packet containing
 * What (Spot summary), Who (notification list), Actions (checklist), and P>A>C>E comms.
 */
export function buildErtCalendarMeetPayload(
  packet: ErtBriefingPacket,
  incidentName: string,
  isExercise: boolean
): ErtCalendarMeetPayload {
  const prefix = isExercise ? '[EXERCISE] ' : '';
  const actionsText = packet.actionsChecklist
    .map((item, idx) => `${idx + 1}. [${item.done ? 'x' : ' '}] ${item.text}`)
    .join('\n');

  const description = [
    `${prefix}ERT 30-MINUTE BRIEFING PACKET — ${incidentName}`,
    '',
    'WHAT (Spot Report Summary):',
    packet.whatSummary,
    '',
    'WHO (Team Notification List):',
    packet.whoNotificationList.join(', ') || 'Watch Officer & Duty Leadership',
    '',
    'ACTIONS (Response Checklist):',
    actionsText || '1. Confirm initial status and staffing readiness.',
    '',
    'COMMS PLAN (P>A>C>E):',
    `P (Primary): ${packet.paceComms.primary}`,
    `A (Alternate): ${packet.paceComms.alternate}`,
    `C (Contingency): ${packet.paceComms.contingency}`,
    `E (Emergency): ${packet.paceComms.emergency}`,
    '',
    `Approved for release by: ${packet.humanSignOffBy}`,
    CEM_BRANDING.copyright,
  ].join('\n');

  return {
    targetSystem: 'GOOGLE_WORKSPACE_MCP_CALENDAR_MEET',
    summary: `${prefix}ERT Briefing: ${incidentName}`,
    durationMinutes: packet.meetingSlotMinutes,
    startIso: packet.meetingStartIso,
    googleMeetUrl: packet.googleMeetUrl,
    attendees: packet.whoNotificationList,
    humanApprovedBy: packet.humanSignOffBy,
    description,
  };
}

/**
 * Triages an incoming Gmail watch message (USGS, NWS/NOAA, PDC, CISA, or field/spot email)
 * into a structured HazardSignal extracting what, where/location, timestamp, source attribution,
 * and tagging uncorroborated items [UNCONFIRMED].
 */
export function parseGmailSignalDraft(
  subject: string,
  sender: string,
  body: string,
  options?: {
    location?: string;
    timestampIso?: string;
    corroborated?: boolean;
  }
): HazardSignal {
  const cleanSubject = subject.trim() || 'Incoming Watch Email';
  const cleanSender = sender.trim() || 'External Partner Email';
  const cleanBody = body.trim() || cleanSubject;
  const combined = `${cleanSubject} ${cleanSender} ${cleanBody}`.toLowerCase();

  const detectedAgency: NonNullable<HazardSignal['detectedAgency']> =
    combined.includes('usgs') || combined.includes('earthquake.usgs.gov')
      ? 'USGS'
      : combined.includes('nws') || combined.includes('noaa') || combined.includes('weather.gov')
        ? 'NWS/NOAA'
        : combined.includes('pdc') || combined.includes('pacific disaster')
          ? 'PDC'
          : combined.includes('cisa') || combined.includes('cyber')
            ? 'CISA'
            : combined.includes('spot') || combined.includes('field') || combined.includes('pud')
              ? 'FIELD_EMAIL'
              : 'OTHER';

  const zipMatch = `${cleanSubject} ${cleanBody}`.match(/\b\d{5}\b/);
  const extractedLocation =
    options?.location?.trim() ||
    (zipMatch ? `Area ZIP ${zipMatch[0]}` : cleanSender);

  const corroborated = Boolean(options?.corroborated);
  const severity: HazardSignal['severity'] =
    combined.includes('earthquake') || combined.includes('tsunami') || combined.includes('evacuat') || combined.includes('cisa')
      ? 'CRITICAL'
      : combined.includes('outage') || combined.includes('warning') || combined.includes('flood') || combined.includes('pdc')
        ? 'WARNING'
        : 'ADVISORY';

  const prefix = corroborated ? '' : '[UNCONFIRMED] ';

  return {
    id: `gmail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'GMAIL_INTAKE',
    severity,
    title: `${prefix}${cleanSubject}`,
    summary: `What: ${cleanBody.slice(0, 200)} · Where: ${extractedLocation} · Source: ${detectedAgency} (${cleanSender})`,
    timestamp: options?.timestampIso ? new Date(options.timestampIso).toISOString() : new Date().toISOString(),
    region: extractedLocation,
    verified: corroborated,
    detectedAgency,
    extractedLocation,
  };
}

/**
 * Triages an incoming Google Chat watch space message into a structured HazardSignal.
 */
export function parseGoogleChatSignalDraft(
  spaceLabel: string,
  sender: string,
  message: string
): HazardSignal {
  const cleanSpace = spaceLabel.trim() || 'EOC Watch Center Space';
  const cleanSender = sender.trim() || 'Field Staff';
  const cleanMsg = message.trim() || 'Incoming Google Chat operational update';
  const lower = cleanMsg.toLowerCase();

  const severity: HazardSignal['severity'] =
    lower.includes('evacuat') || lower.includes('earthquake') || lower.includes('tsunami') || lower.includes('urgent')
      ? 'CRITICAL'
      : lower.includes('outage') || lower.includes('closure') || lower.includes('warning')
        ? 'WARNING'
        : 'ADVISORY';

  return {
    id: `gchat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'GOOGLE_CHAT',
    severity,
    title: `Chat Signal (${cleanSpace}) — ${cleanSender}`,
    summary: cleanMsg.slice(0, 240),
    timestamp: new Date().toISOString(),
    region: cleanSpace,
  };
}

/**
 * Triages a Google Calendar / Meet operational briefing or partner call into a Watch Signal.
 */
export function parseCalendarMeetSignalDraft(
  eventTitle: string,
  organizer: string,
  startIso: string,
  meetUrl: string,
  notes: string
): HazardSignal {
  const cleanTitle = eventTitle.trim() || 'Operational Briefing Call';
  const cleanOrg = organizer.trim() || 'Partner Agency';
  const cleanNotes = notes.trim() || 'Scheduled situational awareness coordination call.';

  return {
    id: `gcal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'CALENDAR_MEET',
    severity: 'INFO',
    title: `Briefing: ${cleanTitle}`,
    summary: `${cleanNotes.slice(0, 200)} · Organizer: ${cleanOrg}${meetUrl.trim() ? ` · Meet: ${meetUrl.trim()}` : ''}`,
    timestamp: startIso ? new Date(startIso).toISOString() : new Date().toISOString(),
    region: cleanOrg,
    url: meetUrl.trim() || undefined,
  };
}

export interface SeniorLeadershipBriefing {
  subject: string;
  bodyText: string;
  verifiedFlagLabel: 'VERIFIED' | '[UNCONFIRMED]';
  tokens: Record<string, string>;
}

/**
 * Produces a concise Senior / Leadership Briefing summary from an ERT / Spot Report packet,
 * preserving [UNCONFIRMED] tags when facts are not yet verified.
 */
export function buildSeniorLeadershipBriefing(params: {
  packet: ErtBriefingPacket;
  incidentName: string;
  activationLevelLabel: string;
  activationPhaseLabel: string;
  isExercise: boolean;
  isVerified: boolean;
}): SeniorLeadershipBriefing {
  const prefix = params.isExercise ? '[EXERCISE] ' : '';
  const verifiedFlagLabel = params.isVerified ? 'VERIFIED' : '[UNCONFIRMED]';
  const openActions = params.packet.actionsChecklist
    .filter((a) => !a.done)
    .map((a, idx) => `${idx + 1}. ${a.text}`)
    .join('\n');

  const cleanIncidentName = deduplicateTitleDateStamp(params.incidentName);
  const subject = deduplicateTitleDateStamp(
    `${prefix}Senior Leadership Briefing — ${cleanIncidentName} (${verifiedFlagLabel})`
  );
  const bodyText = [
    `${prefix}SENIOR / LEADERSHIP BRIEFING — ${cleanIncidentName}`,
    `Verification Status: ${verifiedFlagLabel} | Posture: ${params.activationLevelLabel} · ${params.activationPhaseLabel}`,
    '',
    '1. SITUATION & IMPACT (SPOT REPORT):',
    params.isVerified ? params.packet.whatSummary : `[UNCONFIRMED] ${params.packet.whatSummary}`,
    '',
    '2. IMMEDIATE ACTIONS UNDERWAY:',
    openActions || 'All initial response checklist items completed.',
    '',
    '3. NEXT ERT BRIEFING & P>A>C>E COMMS:',
    `30-Min Briefing: ${params.packet.meetingStartIso} | Primary (Meet): ${params.packet.paceComms.primary}`,
    `Alternate: ${params.packet.paceComms.alternate} | Contingency: ${params.packet.paceComms.contingency} | Emergency: ${params.packet.paceComms.emergency}`,
    '',
    `Prepared & Reviewed By: ${params.packet.humanSignOffBy}`,
    CEM_BRANDING.copyright,
  ].join('\n');

  return {
    subject,
    bodyText,
    verifiedFlagLabel,
    tokens: {
      INCIDENT_NAME: params.incidentName,
      VERIFICATION_STATUS: verifiedFlagLabel,
      ACTIVATION_POSTURE: `${params.activationLevelLabel} · ${params.activationPhaseLabel}`,
      SPOT_SUMMARY: params.isVerified
        ? params.packet.whatSummary
        : `[UNCONFIRMED] ${params.packet.whatSummary}`,
      IMMEDIATE_ACTIONS: openActions || 'All initial response checklist items completed.',
      BRIEFING_TIME: params.packet.meetingStartIso,
      GOOGLE_MEET_URL: params.packet.googleMeetUrl,
      PACE_PRIMARY: params.packet.paceComms.primary,
      PACE_ALTERNATE: params.packet.paceComms.alternate,
      PACE_CONTINGENCY: params.packet.paceComms.contingency,
      PACE_EMERGENCY: params.packet.paceComms.emergency,
      APPROVED_BY: params.packet.humanSignOffBy,
    },
  };
}
