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

function slugifyStableKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>()[\]"']+/gi) || [];
  return matches.map((u) => u.replace(/[.,;:]+$/, ''));
}

function extractCoordinatesFromText(text: string): { lat: number | null; lon: number | null } {
  const hemMatch = text.match(
    /(\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])[\s,;]+(\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])/i
  );
  if (hemMatch) {
    const lat = Number.parseFloat(hemMatch[1]) * (hemMatch[2].toUpperCase() === 'S' ? -1 : 1);
    const lon = Number.parseFloat(hemMatch[3]) * (hemMatch[4].toUpperCase() === 'W' ? -1 : 1);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { lat, lon };
    }
  }
  const decMatch = text.match(/\b(-?\d{1,2}\.\d{2,5})\s*,\s*(-?\d{1,3}\.\d{2,5})\b/);
  if (decMatch) {
    const lat = Number.parseFloat(decMatch[1]);
    const lon = Number.parseFloat(decMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { lat, lon };
    }
  }
  return { lat: null, lon: null };
}

function stripInlineUrlsForCardBody(text: string): string {
  return text
    .replace(/\(?\s*https?:\/\/[^\s<>()[\]"']+\s*\)?/gi, '')
    .replace(/\[\s*source\s+link\s*\]/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

/**
 * Triages an incoming Gmail watch message (NWS Seattle, Everbridge KCOEM / WA EMD,
 * USGS ENS, PDC DisasterAWARE, King County / AlertSense, CISA, or field/spot email)
 * into a normalized HazardSignal with authoritative official source recognition,
 * cross-mailbox deduplication ID, clean URL-free body text, and structured link metadata.
 */
export function parseGmailSignalDraft(
  subject: string,
  sender: string,
  body: string,
  options?: {
    location?: string;
    timestampIso?: string;
    corroborated?: boolean;
    messageId?: string;
    threadId?: string;
    eventId?: string;
    messageUrl?: string;
    sourceUrl?: string;
    mailbox?: string;
    deliveredMailboxes?: string[];
    inboxCategory?: string;
  }
): HazardSignal {
  const cleanSubject = subject.trim() || 'Incoming Watch Email';
  const cleanSender = sender.trim() || 'External Partner Email';
  const rawBody = body.trim() || cleanSubject;
  const combinedRaw = `${cleanSubject}\n${cleanSender}\n${rawBody}`;
  const combined = combinedRaw.toLowerCase();
  const senderLower = cleanSender.toLowerCase();

  // Official authoritative source detection (NWS Seattle, Everbridge KCOEM / WA EMD,
  // PDC DisasterAWARE info@pdc.org, and USGS ENS ens@ens.usgs.gov)
  const isNwsSeattleOfficial =
    senderLower.includes('nws.seattle@noaa.gov') ||
    (senderLower.includes('noaa.gov') && combined.includes('nws seattle'));
  const isEverbridgeSender = senderLower.includes('noreply@everbridge.net');
  const isPdcOfficialSender = senderLower.includes('info@pdc.org');
  const isUsgsEnsOfficialSender =
    senderLower.includes('ens@ens.usgs.gov') || senderLower.includes('ens@usgs.gov');
  const isKcoemEverbridge =
    isEverbridgeSender &&
    (combined.includes('kcoem') ||
      combined.includes('king county') ||
      combined.includes('duty officer'));
  const isWaEmdEverbridge =
    isEverbridgeSender &&
    !isKcoemEverbridge &&
    (combined.includes('washington emergency management') ||
      combined.includes('wa emd') ||
      combined.includes('seoc') ||
      combined.includes('alert & warning') ||
      combined.includes('alert and warning') ||
      combined.includes('mil.wa.gov') ||
      true);
  const isAuthoritativeOfficial =
    isNwsSeattleOfficial ||
    isEverbridgeSender ||
    isPdcOfficialSender ||
    isUsgsEnsOfficialSender;

  const detectedAgency: NonNullable<HazardSignal['detectedAgency']> = isNwsSeattleOfficial
    ? 'NWS/NOAA'
    : isUsgsEnsOfficialSender
      ? 'USGS'
      : isPdcOfficialSender
        ? 'PDC'
        : isKcoemEverbridge
          ? 'KING_COUNTY_ALERTSENSE'
          : isWaEmdEverbridge
            ? 'WA_EMD_EVERBRIDGE'
            : combined.includes('usgs') ||
                combined.includes('earthquake.usgs.gov') ||
                combined.includes('ens@')
              ? 'USGS'
              : combined.includes('pdc') ||
                  combined.includes('disasteraware') ||
                  combined.includes('pacific disaster')
                ? 'PDC'
                : combined.includes('everbridge') ||
                    combined.includes('wa emd') ||
                    combined.includes('mil.wa.gov') ||
                    combined.includes('emd.wa.gov') ||
                    combined.includes('wa seoc') ||
                    combined.includes('washington emergency management')
                  ? 'WA_EMD_EVERBRIDGE'
                  : combined.includes('alertsense') ||
                      combined.includes('kingcounty.gov') ||
                      combined.includes('alert king county') ||
                      combined.includes('king county oem') ||
                      combined.includes('king county emergency') ||
                      combined.includes('kcoem')
                    ? 'KING_COUNTY_ALERTSENSE'
                    : combined.includes('nws') ||
                        combined.includes('noaa') ||
                        combined.includes('weather.gov') ||
                        combined.includes('tsunami.gov')
                      ? 'NWS/NOAA'
                      : combined.includes('cisa') || combined.includes('cyber')
                        ? 'CISA'
                        : combined.includes('spot') || combined.includes('field') || combined.includes('pud')
                          ? 'FIELD_EMAIL'
                          : 'OTHER';

  const sourceLabelMap: Record<NonNullable<HazardSignal['detectedAgency']>, string> = {
    USGS: 'Gmail · USGS ENS',
    PDC: 'Gmail · PDC DisasterAWARE',
    WA_EMD_EVERBRIDGE: 'Gmail · WA EMD / Everbridge',
    KING_COUNTY_ALERTSENSE: isKcoemEverbridge
      ? 'Gmail · KCOEM Duty Officer (Everbridge)'
      : 'Gmail · King County / AlertSense',
    'NWS/NOAA': isNwsSeattleOfficial ? 'Gmail · NWS Seattle' : 'Gmail · NWS / NOAA',
    CISA: 'Gmail · CISA',
    FIELD_EMAIL: 'Gmail · Field Report',
    SOCIAL_FACEBOOK: 'Social / Facebook',
    SOCIAL_OTHER: 'Social Lead',
    OTHER: 'Gmail Alert',
  };

  const officialSourceBadge = isNwsSeattleOfficial
    ? 'OFFICIAL · NWS SEATTLE'
    : isKcoemEverbridge
      ? 'OFFICIAL · KCOEM / EVERBRIDGE'
      : isEverbridgeSender
        ? 'OFFICIAL · WA EMD / EVERBRIDGE'
        : isPdcOfficialSender
          ? 'OFFICIAL · PDC DISASTERAWARE'
          : isUsgsEnsOfficialSender
            ? 'OFFICIAL · USGS ENS'
            : undefined;

  const extractedUrls = extractUrlsFromText(combinedRaw);
  const cleanBody = stripInlineUrlsForCardBody(rawBody) || stripInlineUrlsForCardBody(cleanSubject);

  const usgsEventUrl =
    extractedUrls.find((u) => /earthquake\.usgs\.gov\/earthquakes\/eventpage\/[a-z0-9_-]+/i.test(u)) ||
    null;
  const usgsEventIdMatch =
    usgsEventUrl?.match(/eventpage\/([a-z0-9_-]+)/i) ||
    combinedRaw.match(/\b((?:uw|us|nc|ci|ak|hv|nn|mb|uu|ok|tx|nm|pr)\d{6,}[a-z0-9]*)\b/i);
  const usgsEventId = usgsEventIdMatch ? usgsEventIdMatch[1].toLowerCase() : null;

  const pdcIdMatch =
    combinedRaw.match(/hazard[_-]?id[=:\s]+([a-z0-9_-]+)/i) ||
    combinedRaw.match(/\b(PDC[-_]\d{4,})\b/i);
  const pdcEventId = pdcIdMatch ? pdcIdMatch[1].toLowerCase() : null;

  const magMatch =
    cleanSubject.match(/\bM(?:ag(?:nitude)?)?\.?\s*(\d(?:\.\d{1,2})?)\b/i) ||
    rawBody.match(/\bM(?:ag(?:nitude)?)?\.?\s*(\d(?:\.\d{1,2})?)\b/i);
  const parsedMag = magMatch ? Number.parseFloat(magMatch[1]) : undefined;
  const magnitude =
    typeof parsedMag === 'number' && Number.isFinite(parsedMag) && parsedMag >= 0.5 && parsedMag <= 10
      ? parsedMag
      : undefined;

  const depthMatch = combinedRaw.match(/depth[:\s]+(\d+(?:\.\d+)?)\s*km/i);
  const depthKm = depthMatch ? Number.parseFloat(depthMatch[1]) : null;
  const { lat, lon } = extractCoordinatesFromText(combinedRaw);

  const pagerMatch = combinedRaw.match(/\bpager(?:\s+alert|\s+level|\s+status)?[:\s-]+(green|yellow|orange|red)\b/i);
  const pagerAlert = pagerMatch ? pagerMatch[1].toLowerCase() : null;
  const explicitPagerUrl = extractedUrls.find((u) => /\/pager\b/i.test(u)) || null;
  const pagerUrl =
    explicitPagerUrl ||
    (pagerAlert && usgsEventUrl ? `${usgsEventUrl.replace(/\/$/, '')}/pager` : null);

  const tsunamiFlag =
    /\btsunami\s+(warning|advisory|watch|statement|information\s+statement|bulletin|message|alert|threat)\b/i.test(
      combinedRaw
    ) ||
    /\b(warning|advisory|watch|statement)\b[^.]{0,30}\btsunami\b/i.test(combinedRaw);
  const explicitTsunamiUrl =
    extractedUrls.find((u) => /tsunami\.gov|ntwc|ptwc/i.test(u)) || null;
  const tsunamiUrl = explicitTsunamiUrl || (tsunamiFlag ? 'https://www.tsunami.gov/' : null);

  const gmailMessageUrl =
    options?.messageUrl?.trim() ||
    (options?.messageId
      ? `https://mail.google.com/mail/u/0/#inbox/${encodeURIComponent(options.messageId)}`
      : undefined);
  const primaryAlertUrl =
    options?.sourceUrl?.trim() || usgsEventUrl || extractedUrls[0] || gmailMessageUrl;

  const areaMatch = combinedRaw.match(
    /\b(king county|snohomish county|pierce county|skagit county|puget sound|western washington|edmonds|shoreline|seattle|tacoma|olympia|everett|washington state|camp murray)\b/i
  );
  const zipMatch = `${cleanSubject} ${rawBody}`.match(/\b\d{5}\b/);
  const extractedLocation =
    options?.location?.trim() ||
    (zipMatch
      ? `Area ZIP ${zipMatch[0]}`
      : areaMatch
        ? areaMatch[1]
        : isNwsSeattleOfficial
          ? 'Western Washington / Puget Sound'
          : isKcoemEverbridge
            ? 'King County, WA'
            : isEverbridgeSender
              ? 'Washington State (WA EMD / SEOC)'
              : cleanSender);

  // Authoritative official sources (`nws.seattle@noaa.gov` and `noreply@everbridge.net`)
  // are automatically corroborated unless explicitly marked false.
  const corroborated =
    options?.corroborated !== undefined
      ? Boolean(options.corroborated)
      : isAuthoritativeOfficial;

  const isSeocAwcOutageOrImpact =
    /\b(alert\s*(?:&|and)\s*warning\s*center|seoc)\b/i.test(combinedRaw) &&
    /\b(outage|offline|phone\s*outage|phones?\s*(?:down|offline|out)|alternate\s*(?:phone\s*)?numbers?|degraded|unavailable)\b/i.test(
      combinedRaw
    );

  const isMajorWeatherHazard =
    /\b(atmospheric\s*river|landslide|debris\s*flow|storm\s*watch|flood\s*(?:warning|watch)|high\s*wind\s*(?:warning|watch)|winter\s*storm|wind\s*advisory)\b/i.test(
      combinedRaw
    );

  const severity: HazardSignal['severity'] =
    tsunamiFlag ||
    isSeocAwcOutageOrImpact ||
    pagerAlert === 'red' ||
    pagerAlert === 'orange' ||
    combined.includes('earthquake') ||
    combined.includes('tsunami') ||
    combined.includes('evacuat') ||
    combined.includes('cisa')
      ? 'CRITICAL'
      : pagerAlert === 'yellow' ||
          isMajorWeatherHazard ||
          combined.includes('outage') ||
          combined.includes('warning') ||
          combined.includes('flood') ||
          combined.includes('pdc') ||
          combined.includes('everbridge') ||
          combined.includes('alertsense')
        ? 'WARNING'
        : 'ADVISORY';

  const prefix = corroborated ? '' : '[UNCONFIRMED] ';
  const normalizedSubjectCore = cleanSubject
    .replace(/^(?:re|fwd|fw|update|updated|alert)\s*[:-]\s*/i, '')
    .replace(/^\[(?:update|unconfirmed|external)\]\s*/i, '')
    .replace(/\bM\d(?:\.\d{1,2})?\b/gi, 'm-quake');

  const resolvedTimestampIso = options?.timestampIso
    ? new Date(options.timestampIso).toISOString()
    : new Date().toISOString();
  const dayBucket = resolvedTimestampIso.slice(0, 10);

  // Cross-mailbox canonical ID: identical alerts sent to watchcenter@, administrator@, and
  // michael.fearnehough@ collapse to ONE signal card even when each inbox has its own Gmail messageId.
  const stableId = options?.eventId
    ? `gmail-evt-${slugifyStableKey(options.eventId)}`
    : usgsEventId
      ? `gmail-usgs-${usgsEventId}`
      : pdcEventId
        ? `gmail-pdc-${slugifyStableKey(pdcEventId)}`
        : `gmail-${slugifyStableKey(detectedAgency)}-${slugifyStableKey(
            normalizedSubjectCore
          )}-${dayBucket}`;

  const cleanMailbox = options?.mailbox?.trim() || undefined;
  const allMailboxes = Array.from(
    new Set([
      ...(options?.deliveredMailboxes || []).map((m) => m.trim().toLowerCase()).filter(Boolean),
      ...(cleanMailbox ? [cleanMailbox.toLowerCase()] : []),
    ])
  );

  return {
    id: stableId,
    source: 'GMAIL_INTAKE',
    severity,
    title: `${prefix}${cleanSubject}`,
    summary: `What: ${cleanBody.slice(0, 220)} · Where: ${extractedLocation} · Source: ${sourceLabelMap[detectedAgency]} (${cleanSender})`,
    timestamp: resolvedTimestampIso,
    region: extractedLocation,
    url: primaryAlertUrl,
    sourceUrl: primaryAlertUrl || gmailMessageUrl,
    usgsUrl: usgsEventUrl,
    pagerUrl,
    tsunamiUrl,
    magnitude,
    depthKm,
    lat,
    lon,
    pagerAlert,
    tsunamiFlag,
    verified: corroborated,
    isAuthoritativeOfficial,
    officialSourceBadge,
    verificationBadge: corroborated ? undefined : 'UNCONFIRMED · GMAIL',
    sourceLabel: sourceLabelMap[detectedAgency],
    mailbox: allMailboxes[0] || cleanMailbox,
    deliveredMailboxes: allMailboxes.length > 0 ? allMailboxes : undefined,
    inboxCategory: options?.inboxCategory?.trim() || undefined,
    externalMessageId:
      options?.eventId || usgsEventId || pdcEventId || options?.threadId || options?.messageId,
    detectedAgency,
    extractedLocation,
  };
}

export type SocialLeadPlatform = 'FACEBOOK' | 'NEXTDOOR' | 'X_TWITTER' | 'COMMUNITY_OTHER';

/**
 * Captures a small felt earthquake or local hazard lead from Facebook / social media
 * with explicit unverified status (`UNVERIFIED · SOCIAL / FACEBOOK`) until corroborated
 * by an authoritative seismic or emergency management agency.
 */
export function buildSocialLeadSignal(params: {
  platform: SocialLeadPlatform;
  headline: string;
  location: string;
  details: string;
  estimatedMagnitude?: number | null;
  postUrl?: string;
  timestampIso?: string;
  confirmedBySource?: string;
}): HazardSignal {
  const cleanHeadline = params.headline.trim() || 'Reported Felt Earthquake / Community Lead';
  const cleanLocation = params.location.trim() || 'Local Watch Area';
  const cleanDetails = params.details.trim() || cleanHeadline;
  const platformLabels: Record<SocialLeadPlatform, string> = {
    FACEBOOK: 'Social / Facebook',
    NEXTDOOR: 'Social / Nextdoor',
    X_TWITTER: 'Social / X',
    COMMUNITY_OTHER: 'Community Lead',
  };
  const isConfirmed = Boolean(params.confirmedBySource?.trim());
  const verificationBadge = isConfirmed
    ? `CONFIRMED · ${params.confirmedBySource!.trim().toUpperCase()}`
    : params.platform === 'FACEBOOK'
      ? 'UNVERIFIED · SOCIAL / FACEBOOK'
      : `UNVERIFIED · ${platformLabels[params.platform].toUpperCase()}`;

  const cleanMag =
    typeof params.estimatedMagnitude === 'number' &&
    Number.isFinite(params.estimatedMagnitude) &&
    params.estimatedMagnitude >= 0.5 &&
    params.estimatedMagnitude <= 9.5
      ? params.estimatedMagnitude
      : undefined;

  const safeUrl =
    params.postUrl?.trim() && /^https?:\/\//i.test(params.postUrl.trim())
      ? params.postUrl.trim()
      : undefined;

  const magPrefix =
    cleanMag !== undefined && !/\bM\d/i.test(cleanHeadline) ? `M${cleanMag.toFixed(1)} ` : '';
  const displayHeadline = `${magPrefix}${cleanHeadline}`;

  return {
    id: `social-${params.platform.toLowerCase()}-${slugifyStableKey(
      `${cleanHeadline}-${cleanLocation}`
    )}-${Date.now().toString(36).slice(-4)}`,
    source: 'SOCIAL_LEAD',
    severity: 'ADVISORY',
    title: displayHeadline,
    summary: `${verificationBadge}: ${cleanDetails.slice(0, 220)} · Reported Area: ${cleanLocation}`,
    timestamp: params.timestampIso
      ? new Date(params.timestampIso).toISOString()
      : new Date().toISOString(),
    region: cleanLocation,
    url: safeUrl,
    sourceUrl: safeUrl,
    magnitude: cleanMag,
    verified: isConfirmed,
    verificationBadge,
    confirmedBySource: params.confirmedBySource?.trim() || undefined,
    sourceLabel: platformLabels[params.platform],
    detectedAgency: params.platform === 'FACEBOOK' ? 'SOCIAL_FACEBOOK' : 'SOCIAL_OTHER',
    extractedLocation: cleanLocation,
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
