import { calculateHaversineDistanceKm } from '../GisModule/utils/gisGeoUtils';
import { evaluatePnwPriorityZoneCoords } from './pnwGeoZone';
import { resolveSignalMapTarget } from './signalMapTarget';
import type {
  ColumnSortMode,
  EvaluatedSignal,
  FeedAreaFilter,
  SignalSeverityTier,
  WatchReferenceLocation,
} from './signalTriageEngine';
import type { HazardSignal } from './types';

export type SignalLane = 'INCOMING_ALERT' | 'EARTHQUAKE' | 'WEATHER';

const KM_TO_MILES = 0.621371;

const WA_EXPLICIT_PATTERN =
  /\b(washington|wa\s+coast|wa\s+emd|wa\s+seoc|puget\s+sound|seattle|tacoma|bellevue|everett|olympia|edmonds|shoreline|lynnwood|spokane|yakima|bellingham|bremerton|vancouver,\s*wa|wenatchee|tri[- ]cities|kennewick|richland|pasco|walla\s+walla|pullman|longview|aberdeen|port\s+angeles|sequim|forks|king\s+county|snohomish|pierce\s+county|thurston|kitsap|skagit|whatcom|clallam|jefferson\s+county|grays\s+harbor|mason|lewis\s+county|clark\s+county|cowlitz|chelan|okanogan|kittitas|benton\s+county|franklin\s+county|whitman|stevens\s+county|pend\s+oreille|island\s+county|san\s+juan\s+county|pacific\s+county|wahkiakum|skamania|klickitat|douglas\s+county|grant\s+county|adams\s+county|lincoln\s+county|ferry\s+county|asotin|garfield|columbia\s+county|cascades\s+of\s+(whatcom|skagit|snohomish|king|pierce|lewis)|east\s+slopes\s+of\s+the\s+washington|northeast\s+blue\s+mountains|northwest\s+blue\s+mountains|upper\s+slopes\s+of\s+the\s+eastern\s+washington|,\s*wa\b|\bwaz\d{3}\b|\bwac\d{3}\b)\b/i;

const NON_WA_ONLY_PATTERN =
  /\b(oregon|idaho|california|alaska|hawaii|guam|montana|nevada|utah|british\s+columbia|china|japan|indonesia|tonga|fiji|kermadec|chile|mexico|,\s*or\b|,\s*id\b|,\s*ca\b|,\s*ak\b)\b/i;

/**
 * Classifies each signal into its operational display lane:
 * - INCOMING_ALERT (full-width top section): Gmail, Chat, Calendar, Social, Manual watch notices
 * - EARTHQUAKE (left column): USGS seismic feed & public tsunami alerts
 * - WEATHER (right column): NWS/NOAA weather alerts & NIFC wildfire feed
 */
export function classifySignalLane(item: EvaluatedSignal): SignalLane {
  const src = item.signal.source;
  if (
    src === 'GMAIL_INTAKE' ||
    src === 'GOOGLE_CHAT' ||
    src === 'CALENDAR_MEET' ||
    src === 'SOCIAL_LEAD' ||
    src === 'MANUAL_WATCH'
  ) {
    return 'INCOMING_ALERT';
  }
  if (src === 'USGS' || item.hasTsunamiMessage) {
    return 'EARTHQUAKE';
  }
  return 'WEATHER';
}

/**
 * Computes great-circle distance in statute miles from the operator's configured
 * Watch Center Reference Location to the signal's coordinates (exact for quakes,
 * county/region centroid for polygon weather alerts).
 */
export function computeDistanceMilesFromWatch(
  sig: HazardSignal,
  refLoc: WatchReferenceLocation
): number {
  const target = resolveSignalMapTarget(sig);
  const km = calculateHaversineDistanceKm(refLoc.lat, refLoc.lon, target.lat, target.lon);
  const miles = km * KM_TO_MILES;
  if (!Number.isFinite(miles)) return 99999;
  return miles < 10 ? Math.round(miles * 10) / 10 : Math.round(miles);
}

/**
 * Formats distance for calm, scannable signal metadata (e.g., "4.2 mi" or "~18 mi").
 */
export function formatDistanceMiles(sig: HazardSignal, refLoc: WatchReferenceLocation): string {
  const target = resolveSignalMapTarget(sig);
  const miles = computeDistanceMilesFromWatch(sig, refLoc);
  const prefix = target.hasExactCoordinates ? '' : '~';
  return `${prefix}${miles} mi`;
}

/**
 * Determines whether a signal falls inside Washington State (used by the WA Only filter).
 * Uses exact polygon coordinates when available (USGS) and WA counties/zones/text for NWS alerts.
 */
export function isSignalInWashington(item: EvaluatedSignal): boolean {
  if (item.inWashingtonState || item.isLocalPugetSound) return true;

  const sig = item.signal;
  const hasExplicitCoords =
    typeof sig.lat === 'number' &&
    typeof sig.lon === 'number' &&
    Number.isFinite(sig.lat) &&
    Number.isFinite(sig.lon);

  if (hasExplicitCoords) {
    // Explicit coordinates already checked against WA polygon above
    return false;
  }

  const locationText = `${sig.region || ''} ${sig.extractedLocation || ''} ${sig.title || ''}`;
  if (WA_EXPLICIT_PATTERN.test(locationText)) {
    return true;
  }
  if (NON_WA_ONLY_PATTERN.test(locationText)) {
    return false;
  }

  const target = resolveSignalMapTarget(sig);
  return evaluatePnwPriorityZoneCoords(target.lat, target.lon).inWashingtonState;
}

/**
 * Filters a public feed signal (Earthquake or Weather) by area scope and optional max distance.
 * Urgent tsunami messages are always preserved so life-safety alerts are never hidden.
 */
export function matchesFeedAreaFilter(
  item: EvaluatedSignal,
  areaFilter: FeedAreaFilter,
  refLoc: WatchReferenceLocation,
  maxDistanceMiles = 0
): boolean {
  if (item.hasTsunamiMessage) return true;

  let areaMatches = true;
  if (areaFilter === 'WA_ONLY') {
    areaMatches = isSignalInWashington(item);
  } else if (areaFilter === 'PNW_PRIORITY') {
    areaMatches = item.isPnwPriorityZone || isSignalInWashington(item);
  }

  if (!areaMatches) return false;

  if (maxDistanceMiles > 0) {
    const miles = computeDistanceMilesFromWatch(item.signal, refLoc);
    return miles <= maxDistanceMiles;
  }

  return true;
}

const TIER_RANK: Record<SignalSeverityTier, number> = {
  RED: 4,
  ORANGE: 3,
  YELLOW: 2,
  NEUTRAL: 1,
};

/**
 * Sorts a column's signals by Severity, Distance (nearest to Watch Center), or Most Recent.
 */
export function sortColumnSignals(
  items: EvaluatedSignal[],
  sortBy: ColumnSortMode,
  refLoc: WatchReferenceLocation
): EvaluatedSignal[] {
  return [...items].sort((a, b) => {
    const distA = computeDistanceMilesFromWatch(a.signal, refLoc);
    const distB = computeDistanceMilesFromWatch(b.signal, refLoc);
    const timeA = Date.parse(a.signal.timestamp || '') || 0;
    const timeB = Date.parse(b.signal.timestamp || '') || 0;

    if (sortBy === 'DISTANCE') {
      if (distA !== distB) return distA - distB;
      const tierDiff = TIER_RANK[b.tier] - TIER_RANK[a.tier];
      return tierDiff !== 0 ? tierDiff : timeB - timeA;
    }

    if (sortBy === 'NEWEST') {
      return timeB - timeA || TIER_RANK[b.tier] - TIER_RANK[a.tier];
    }

    // Default: SEVERITY (Highest severity -> operational priority -> nearest -> newest)
    const tierDiff = TIER_RANK[b.tier] - TIER_RANK[a.tier];
    if (tierDiff !== 0) return tierDiff;
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    if (distA !== distB) return distA - distB;
    return timeB - timeA;
  });
}

export interface FeedTopBannerSpec {
  kind: 'WARNING' | 'WATCH' | 'ADVISORY' | 'INFORMATION';
  label: string;
  bannerClass: string;
  useMutedGrayContainer: boolean;
}

export type WeatherTopBannerSpec = FeedTopBannerSpec;

/**
 * Resolves the top-edge alert banner and calm gray container styling for BOTH public feeds
 * (NWS Weather Alerts and USGS Earthquakes):
 * - WARNING (true red) for Weather Warnings/Emergencies & Critical/Tsunami/M>4.0 Earthquakes
 * - WATCH / ELEVATED (amber) for Weather Watches & Elevated M3.6-4.0 Earthquakes
 * - ADVISORY (yellow + calm gray container) for Weather Advisories & M2.0-3.5 Spot-Review Earthquakes
 * - INFORMATION (slate gray + calm gray container) for Statements / Outlooks / Minor (<M2.0) events
 */
export function resolveFeedTopBanner(item: EvaluatedSignal): FeedTopBannerSpec | null {
  const sig = item.signal;

  if (sig.source === 'NWS_NOAA') {
    const title = sig.title || '';
    if (/\b(warning|emergency)\b/i.test(title) || item.tier === 'RED') {
      return {
        kind: 'WARNING',
        label: 'WARNING',
        bannerClass:
          item.tier === 'RED'
            ? 'cem-signal-top-banner--warning-critical'
            : 'cem-signal-top-banner--warning',
        useMutedGrayContainer: false,
      };
    }

    if (/\bwatch\b/i.test(title)) {
      return {
        kind: 'WATCH',
        label: 'WATCH',
        bannerClass: 'cem-signal-top-banner--watch',
        useMutedGrayContainer: item.tier === 'YELLOW' || item.tier === 'NEUTRAL',
      };
    }

    if (/\badvisory\b/i.test(title)) {
      return {
        kind: 'ADVISORY',
        label: 'ADVISORY',
        bannerClass: 'cem-signal-top-banner--advisory',
        useMutedGrayContainer: true,
      };
    }

    return {
      kind: 'INFORMATION',
      label: 'INFORMATION',
      bannerClass: 'cem-signal-top-banner--info',
      useMutedGrayContainer: true,
    };
  }

  if (sig.source === 'USGS') {
    if (item.hasTsunamiMessage || item.tier === 'RED') {
      return {
        kind: 'WARNING',
        label: item.hasTsunamiMessage ? 'WARNING · TSUNAMI' : 'WARNING',
        bannerClass: item.hasTsunamiMessage
          ? 'cem-signal-top-banner--warning-critical'
          : 'cem-signal-top-banner--warning',
        useMutedGrayContainer: false,
      };
    }

    if (item.tier === 'ORANGE') {
      return {
        kind: 'WATCH',
        label: 'ELEVATED',
        bannerClass: 'cem-signal-top-banner--watch',
        useMutedGrayContainer: false,
      };
    }

    if (item.tier === 'YELLOW') {
      return {
        kind: 'ADVISORY',
        label: 'ADVISORY',
        bannerClass: 'cem-signal-top-banner--advisory',
        useMutedGrayContainer: true,
      };
    }

    return {
      kind: 'INFORMATION',
      label: 'INFORMATION',
      bannerClass: 'cem-signal-top-banner--info',
      useMutedGrayContainer: true,
    };
  }

  return null;
}

export type IncomingEmailSortMode = 'NEWEST' | 'SENDER' | 'SEVERITY';
export type EmailAgeBucketId = 'LAST_24H' | 'LAST_48H' | 'OLDER';

export interface EmailAgeBucket {
  id: EmailAgeBucketId;
  label: string;
  items: EvaluatedSignal[];
}

/**
 * Resolves a clean, scannable agency/sender label for Incoming Alerts & Emails
 * so Watch Officers can filter or sort by sender (WA SEOC, King County OEM, NWS, PDC, etc.).
 */
export function resolveIncomingSenderGroup(sig: HazardSignal): string {
  const combined = `${sig.sourceLabel || ''} ${sig.officialSourceBadge || ''} ${sig.detectedAgency || ''}`.toLowerCase();
  if (/kcoem|king_county|king\s*county|king\s*oem|regionalintegrationteam@kingcounty/.test(combined)) {
    return 'King County OEM (KCOEM)';
  }
  if (/wa_emd|wa\s*emd|wa\s*seoc|\bseoc\b|washington\s+emergency\s+management/.test(combined)) {
    return 'WA SEOC / EMD';
  }
  if (
    /\bfema\b|national\s+watch\s+center|daily\s+operations\s+briefing/.test(
      `${combined} ${(sig.title || '').toLowerCase()}`
    )
  ) {
    return 'FEMA (Briefings & Bulletins)';
  }
  if (/auburn/.test(`${combined} ${(sig.title || '').toLowerCase()}`)) {
    return 'Auburn EOC';
  }
  if (/nws|noaa|national\s+weather/.test(combined)) {
    return 'NWS Seattle / NOAA';
  }
  if (/pdc|disasteraware/.test(combined)) {
    return 'PDC DisasterAWARE';
  }
  if (/usgs|pnsn|ntwc|tsunami/.test(combined)) {
    return 'USGS / Tsunami';
  }
  if (
    /epa\.gov|\bepa\b|airnow|tribal\s+air/.test(
      `${combined} ${(sig.title || '').toLowerCase()} ${(sig.summary || '').slice(0, 300).toLowerCase()}`
    )
  ) {
    return 'EPA / Air Quality';
  }
  if (/cisa|dhs/.test(combined)) {
    return 'CISA / Cyber';
  }
  if (/snohomish/.test(combined)) {
    return 'Snohomish County DEM';
  }
  if (/pierce/.test(combined)) {
    return 'Pierce County DEM';
  }
  const fallback = (sig.sourceLabel || sig.officialSourceBadge || sig.detectedAgency || 'Other Senders')
    .replace(/^Gmail\s*·\s*/i, '')
    .replace(/<[^>]+>/g, '')
    .trim();
  return fallback || 'Other Senders';
}

export type SenderGroupCategory =
  | 'HAZARD_ALERTS'
  | 'FEDERAL_REPORTS'
  | 'JURISDICTIONS'
  | 'OTHER';

export const SENDER_GROUP_CATEGORY_META: Array<{
  key: SenderGroupCategory;
  label: string;
}> = [
  { key: 'HAZARD_ALERTS', label: 'Hazard Feeds & Alerts' },
  { key: 'FEDERAL_REPORTS', label: 'Federal Reports & Cyber' },
  { key: 'JURISDICTIONS', label: 'Local & State Jurisdictions' },
  { key: 'OTHER', label: 'Other Senders' },
];

export function resolveIncomingSenderCategory(groupLabel: string): SenderGroupCategory {
  if (
    groupLabel === 'NWS Seattle / NOAA' ||
    groupLabel === 'USGS / Tsunami' ||
    groupLabel === 'PDC DisasterAWARE' ||
    groupLabel === 'EPA / Air Quality'
  ) {
    return 'HAZARD_ALERTS';
  }
  if (
    groupLabel === 'FEMA (Briefings & Bulletins)' ||
    groupLabel === 'CISA / Cyber'
  ) {
    return 'FEDERAL_REPORTS';
  }
  if (
    groupLabel === 'King County OEM (KCOEM)' ||
    groupLabel === 'WA SEOC / EMD' ||
    groupLabel === 'Snohomish County DEM' ||
    groupLabel === 'Pierce County DEM' ||
    groupLabel === 'Auburn EOC'
  ) {
    return 'JURISDICTIONS';
  }
  return 'OTHER';
}

export function collectIncomingSenderOptions(
  items: EvaluatedSignal[]
): Array<{ label: string; count: number; category: SenderGroupCategory }> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const label = resolveIncomingSenderGroup(item.signal);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({
      label,
      count,
      category: resolveIncomingSenderCategory(label),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function sortIncomingAlertSignals(
  items: EvaluatedSignal[],
  sortBy: IncomingEmailSortMode
): EvaluatedSignal[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.signal.timestamp || '') || 0;
    const timeB = Date.parse(b.signal.timestamp || '') || 0;

    if (sortBy === 'SENDER') {
      const senderCmp = resolveIncomingSenderGroup(a.signal).localeCompare(
        resolveIncomingSenderGroup(b.signal)
      );
      if (senderCmp !== 0) return senderCmp;
      return timeB - timeA;
    }

    if (sortBy === 'SEVERITY') {
      const tierDiff = TIER_RANK[b.tier] - TIER_RANK[a.tier];
      if (tierDiff !== 0) return tierDiff;
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      return timeB - timeA;
    }

    // Default: NEWEST first
    return timeB - timeA || TIER_RANK[b.tier] - TIER_RANK[a.tier];
  });
}

export function classifyEmailAgeBucket(
  timestampIso: string,
  nowMs: number = Date.now()
): EmailAgeBucketId {
  const ts = Date.parse(timestampIso || '');
  if (!Number.isFinite(ts)) return 'OLDER';
  const ageHours = Math.max(0, (nowMs - ts) / (1000 * 60 * 60));
  if (ageHours <= 24) return 'LAST_24H';
  if (ageHours <= 48) return 'LAST_48H';
  return 'OLDER';
}

export function groupIncomingSignalsByAge(
  items: EvaluatedSignal[],
  nowMs: number = Date.now()
): EmailAgeBucket[] {
  const buckets: Record<EmailAgeBucketId, EvaluatedSignal[]> = {
    LAST_24H: [],
    LAST_48H: [],
    OLDER: [],
  };
  for (const item of items) {
    buckets[classifyEmailAgeBucket(item.signal.timestamp, nowMs)].push(item);
  }
  const ordered: EmailAgeBucket[] = [
    { id: 'LAST_24H', label: 'Last 24 Hours', items: buckets.LAST_24H },
    { id: 'LAST_48H', label: '24 – 48 Hours', items: buckets.LAST_48H },
    { id: 'OLDER', label: 'Older Than 48 Hours', items: buckets.OLDER },
  ];
  return ordered.filter((b) => b.items.length > 0);
}

export const resolveWeatherTopBanner = resolveFeedTopBanner;

