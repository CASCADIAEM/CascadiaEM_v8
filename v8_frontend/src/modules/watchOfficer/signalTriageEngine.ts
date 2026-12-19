import { useEffect, useState } from 'react';
import { calculateHaversineDistanceKm } from '../GisModule/utils/gisGeoUtils';
import { SEOC_AWC_PATTERN } from './jurisdictionEocStatusStore';
import { evaluatePnwPriorityZoneCoords } from './pnwGeoZone';
import type { HazardSignal } from './types';

export type SignalSeverityTier = 'RED' | 'ORANGE' | 'YELLOW' | 'NEUTRAL';
export type SignalSortMode = 'PRIORITY' | 'NEWEST' | 'SEVERITY' | 'LOCAL_FIRST';
export type FeedAreaFilter = 'WA_ONLY' | 'PNW_PRIORITY' | 'ALL';
export type ColumnSortMode = 'SEVERITY' | 'DISTANCE' | 'NEWEST';
export type SeismicRegionGroup = 'US_CANADA' | 'INTERNATIONAL';
export type PagerTier = 'green' | 'yellow' | 'orange' | 'red';
export type TsunamiMessageLevel = 'WARNING_ADVISORY_WATCH' | 'STATEMENT';

export interface WatchReferenceLocation {
  label: string;
  lat: number;
  lon: number;
}

export const WATCH_LOCATION_PRESETS: WatchReferenceLocation[] = [
  { label: 'Edmonds / South Snohomish (98026)', lat: 47.8107, lon: -122.3774 },
  { label: 'Seattle / King County', lat: 47.6062, lon: -122.3321 },
  { label: 'Tacoma / Pierce County', lat: 47.2529, lon: -122.4443 },
  { label: 'Everett / Snohomish County', lat: 47.979, lon: -122.2021 },
  { label: 'Olympia / WA SEOC (Camp Murray)', lat: 47.112, lon: -122.567 },
  { label: 'Bellingham / Whatcom County', lat: 48.7519, lon: -122.4787 },
  { label: 'Spokane / Eastern WA', lat: 47.6588, lon: -117.426 },
];

export const DEFAULT_WATCH_LOCATION: WatchReferenceLocation = WATCH_LOCATION_PRESETS[0];

export interface TriageProfileSettings {
  tribalClientReview: boolean;
  urmDistrictReview: boolean;
  lifeSafetyPulseEnabled: boolean;
  defaultFeedAreaFilter?: FeedAreaFilter;
  watchReferenceLocation?: WatchReferenceLocation;
  distanceFilterMaxMiles?: number;
}

export interface TriageFlag {
  code:
    | 'TSUNAMI_URGENT'
    | 'SEOC_AWC_ALERT'
    | 'OFFICIAL_AUTHORITATIVE_SOURCE'
    | 'EARTHQUAKE_SWARM'
    | 'PAGER_REPORT'
    | 'PNW_PRIORITY_ZONE'
    | 'SPOT_ELIGIBLE'
    | 'SHALLOW_METRO_INQUIRY'
    | 'RAINIER_NON_VOLCANIC'
    | 'TRIBAL_DWELLING_CHECK'
    | 'URM_STRUCTURAL_REVIEW'
    | 'IMMEDIATE_LIFE_SAFETY'
    | 'UNVERIFIED_SOCIAL_LEAD'
    | 'LOW_PRIORITY_SUPPRESSED';
  label: string;
  detail: string;
  tone: 'red' | 'orange' | 'yellow' | 'info';
}

export interface EarthquakeSwarmCluster {
  id: string;
  regionLabel: string;
  eventIds: string[];
  eventCount: number;
  minMag: number;
  maxMag: number;
  centerLat: number;
  centerLon: number;
  windowHours: number;
  earliestTimestamp: string;
  latestTimestamp: string;
  isPnwPriorityZone: boolean;
  summary: string;
}

export interface EvaluatedSignal {
  signal: HazardSignal;
  tier: SignalSeverityTier;
  tierLabel: string;
  priorityScore: number;
  inWashingtonState: boolean;
  isPnwPriorityZone: boolean;
  distanceToWaBorderMiles: number | null;
  isLocalPugetSound: boolean;
  isRainierNonVolcanic: boolean;
  isImmediateLifeSafety: boolean;
  hasTsunamiMessage: boolean;
  tsunamiLevel: TsunamiMessageLevel | null;
  pagerTier: PagerTier | null;
  isOffshoreOrInternational: boolean;
  isFilteredLowPriority: boolean;
  seismicRegionGroup: SeismicRegionGroup | null;
  nearestMetro: string | null;
  flags: TriageFlag[];
}

const TRIAGE_STORAGE_KEY = 'cem_v8_triage_profile_settings';
const TRIAGE_CHANGE_EVENT = 'cem:triage-profile-changed';

export const DEFAULT_TRIAGE_SETTINGS: TriageProfileSettings = {
  tribalClientReview: true,
  urmDistrictReview: true,
  lifeSafetyPulseEnabled: true,
  defaultFeedAreaFilter: 'WA_ONLY',
  watchReferenceLocation: DEFAULT_WATCH_LOCATION,
  distanceFilterMaxMiles: 0,
};

export function resolveWatchReferenceLocation(
  settings?: TriageProfileSettings | null
): WatchReferenceLocation {
  const loc = settings?.watchReferenceLocation;
  if (
    loc &&
    typeof loc.lat === 'number' &&
    typeof loc.lon === 'number' &&
    Number.isFinite(loc.lat) &&
    Number.isFinite(loc.lon)
  ) {
    return loc;
  }
  return DEFAULT_WATCH_LOCATION;
}

export function resolveDefaultFeedAreaFilter(
  settings?: TriageProfileSettings | null
): FeedAreaFilter {
  const val = settings?.defaultFeedAreaFilter;
  if (val === 'WA_ONLY' || val === 'PNW_PRIORITY' || val === 'ALL') return val;
  return 'WA_ONLY';
}

export function loadTriageSettings(): TriageProfileSettings {
  if (typeof window === 'undefined') return DEFAULT_TRIAGE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(TRIAGE_STORAGE_KEY);
    if (!raw) return DEFAULT_TRIAGE_SETTINGS;
    return { ...DEFAULT_TRIAGE_SETTINGS, ...(JSON.parse(raw) as Partial<TriageProfileSettings>) };
  } catch {
    return DEFAULT_TRIAGE_SETTINGS;
  }
}

export function saveTriageSettings(next: TriageProfileSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(TRIAGE_CHANGE_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useTriageSettings(): {
  settings: TriageProfileSettings;
  updateSettings: (patch: Partial<TriageProfileSettings>) => void;
} {
  const [settings, setSettings] = useState<TriageProfileSettings>(loadTriageSettings);

  useEffect(() => {
    const sync = () => setSettings(loadTriageSettings());
    window.addEventListener(TRIAGE_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(TRIAGE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const updateSettings = (patch: Partial<TriageProfileSettings>) => {
    const next = { ...loadTriageSettings(), ...patch };
    saveTriageSettings(next);
    setSettings(next);
  };

  return { settings, updateSettings };
}

const PUGET_SOUND_METROS: { name: string; lat: number; lon: number; hasHistoricUrm: boolean }[] = [
  { name: 'Seattle', lat: 47.6062, lon: -122.3321, hasHistoricUrm: true },
  { name: 'Tacoma', lat: 47.2529, lon: -122.4443, hasHistoricUrm: true },
  { name: 'Bellevue', lat: 47.6101, lon: -122.2015, hasHistoricUrm: false },
  { name: 'Everett', lat: 47.979, lon: -122.2021, hasHistoricUrm: true },
  { name: 'Olympia', lat: 47.0379, lon: -122.9007, hasHistoricUrm: true },
  { name: 'Edmonds / Shoreline', lat: 47.8107, lon: -122.3774, hasHistoricUrm: true },
  { name: 'Bremerton', lat: 47.5673, lon: -122.6326, hasHistoricUrm: true },
  { name: 'Kent / Auburn', lat: 47.3809, lon: -122.2348, hasHistoricUrm: true },
];

const MT_RAINIER_SUMMIT = { lat: 46.8523, lon: -121.7603 };

const VOLCANIC_LAHAR_PATTERN =
  /volcan|lahar|harmonic tremor|eruption|debris flow|ashfall|ash advisory|puyallup|nisqually|orting|mudflow/i;

const LIFE_SAFETY_PATTERN =
  /tsunami warning|tornado warning|flash flood emergency|evacuation|immediate life|lahar warning|extreme wind warning|civil danger/i;

const TSUNAMI_WARNING_WATCH_PATTERN =
  /\btsunami\s+(warning|advisory|watch)\b|\b(warning|advisory|watch)\b[^.]{0,30}\btsunami\b/i;

const TSUNAMI_STATEMENT_PATTERN =
  /\btsunami\s+(information\s+statement|statement|message|alert|bulletin|threat)\b|\b(statement|message|alert|bulletin)\b[^.]{0,30}\btsunami\b/i;

const PUGET_TEXT_PATTERN =
  /seattle|tacoma|bellevue|everett|olympia|edmonds|shoreline|lynnwood|snohomish|king county|pierce county|thurston|kitsap|puget sound|bremerton|kent|auburn|98026|98020|981\d\d|984\d\d/i;

const PNW_BORDER_TEXT_PATTERN =
  /washington|,\s*wa\b|puget sound|salish sea|strait of juan de fuca|spokane|yakima|bellingham|tri-cities|kennewick|richland|pasco|wenatchee|walla walla|vancouver,\s*(wa|bc)|portland,\s*or|astoria,\s*or|hood river,\s*or|the dalles,\s*or|pendleton,\s*or|salem,\s*or|coeur d'alene|moscow,\s*id|lewiston,\s*id|sandpoint,\s*id|victoria,\s*bc|surrey,\s*bc|abbotsford,\s*bc|kelowna,\s*bc/i;

const URM_DISTRICT_PATTERN =
  /pioneer square|ballard|georgetown|downtown seattle|tacoma|olympia|everett|bellingham|port townsend|unreinforced masonry|\burm\b/i;

const TRIBAL_TEXT_PATTERN =
  /tribal|tribe|reservation|tulalip|muckleshoot|puyallup|nisqually|suquamish|swinomish|lummi|quinault|makah|snoqualmie|stillaguamish|sauk-suiattle|skokomish|chehalis|cowlitz/i;

const US_FULL_STATES_AND_TERRITORIES_PATTERN =
  /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|district of columbia|puerto rico|u\.?s\.?\s*virgin islands|guam|american samoa|northern mariana|united states|\bu\.s\.a?\b|aleutian|fox islands|andreanof islands|rat islands|near islands|kodiak|unimak|adak|attu|gulf of alaska|cascadia|juan de fuca|gorda ridge|blanco fracture|mendocino|off the coast of (washington|oregon|california|northern california))\b/i;

const US_STATE_ABBR_PATTERN =
  /,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|PR|VI|GU|AS|MP)\b/;

const CANADA_PATTERN =
  /\b(canada|british columbia|alberta|saskatchewan|manitoba|ontario|quebec|québec|new brunswick|nova scotia|prince edward island|newfoundland|labrador|yukon|northwest territories|nunavut|haida gwaii|queen charlotte|vancouver island|strait of georgia|explorer plate|off the coast of british columbia)\b|,\s*(BC|AB|SK|MB|ON|QC|NB|NS|PE|PEI|NL|YT|NT|NWT|NU)\b/i;

const OFFSHORE_OVERSEAS_PATTERN =
  /\b(offshore|off the (east |west |north |south )?coast|ocean|sea|ridge|trench|fracture zone|rise|strait|channel|islands?|atoll|pacific|atlantic|indian|arctic|antarctic|kermadec|tonga|fiji|mariana|kuril|aleutian|attu|adak|unimak|kodiak|south sandwich|scotia|caribbean|mediterranean|aegean|banda|molucca|philippine|ryukyu|izu|bonin|samoa|vanuatu|solomon|loyalty|macquarie|balleny|reykjanes|mid-atlantic|east pacific|southeast indian|southwest indian|carlsberg|chagos)\b/i;

export function normalizePagerTier(raw: string | null | undefined): PagerTier | null {
  const value = (raw || '').trim().toLowerCase();
  if (value === 'green' || value === 'yellow' || value === 'orange' || value === 'red') {
    return value;
  }
  return null;
}

/**
 * Classifies seismic signals into US/Canada vs. International.
 * Canadian earthquakes stay grouped with US earthquakes; only non-US/Canada quakes are separated.
 */
export function classifySeismicRegion(signal: HazardSignal): SeismicRegionGroup | null {
  const isSeismic = signal.source === 'USGS' || typeof signal.magnitude === 'number';
  if (!isSeismic) return null;

  const placeText = `${signal.region || ''} ${signal.title || ''} ${signal.extractedLocation || ''}`;
  const hasCoords = typeof signal.lat === 'number' && typeof signal.lon === 'number';

  // Exclude Baja California / Mexico (except New Mexico) before checking US state names
  if (/\bbaja california\b/i.test(placeText)) {
    return 'INTERNATIONAL';
  }
  if (/\bmexico\b/i.test(placeText) && !/\bnew mexico\b/i.test(placeText)) {
    return 'INTERNATIONAL';
  }

  // Handle "Georgia" disambiguation (US state has western longitude, country is eastern)
  if (/\bgeorgia\b/i.test(placeText) && !/\bstrait of georgia\b/i.test(placeText)) {
    if (hasCoords && signal.lon! > 0) return 'INTERNATIONAL';
    return 'US_CANADA';
  }

  if (
    US_FULL_STATES_AND_TERRITORIES_PATTERN.test(placeText) ||
    US_STATE_ABBR_PATTERN.test(placeText) ||
    CANADA_PATTERN.test(placeText)
  ) {
    return 'US_CANADA';
  }

  return 'INTERNATIONAL';
}

export interface UsgsRawFeatureLike {
  id?: string;
  geometry?: { coordinates?: [number, number, number] };
  properties?: Record<string, any>;
}

export interface NwsRawFeatureLike {
  id?: string;
  properties?: Record<string, any>;
}

const REGIONAL_PNW_FALLBACK_BOUNDS = {
  minLat: 42,
  maxLat: 51,
  minLon: -127,
  maxLon: -115,
};

function isInsideRegionalPnwBounds(lat: number | null, lon: number | null): boolean {
  return (
    lat !== null &&
    lon !== null &&
    lat >= REGIONAL_PNW_FALLBACK_BOUNDS.minLat &&
    lat <= REGIONAL_PNW_FALLBACK_BOUNDS.maxLat &&
    lon >= REGIONAL_PNW_FALLBACK_BOUNDS.minLon &&
    lon <= REGIONAL_PNW_FALLBACK_BOUNDS.maxLon
  );
}

/**
 * Prioritizes USGS M >= 2.0 earthquakes BEFORE slicing to a display cap so busy global
 * seismic days never drop WA / 75-mile PNW Priority Zone, Tsunami, PAGER, or shallow urban quakes.
 */
export function selectPrioritizedUsgsQuakes<T extends UsgsRawFeatureLike>(
  features: T[],
  maxCount = 24
): T[] {
  const qualifying = features.filter((f) => Number(f.properties?.mag ?? 0) >= 2.0);

  const scored = qualifying.map((f) => {
    const mag = Number(f.properties?.mag ?? 0);
    const place = String(f.properties?.place || '');
    const pager = normalizePagerTier(f.properties?.alert);
    const hasTsunami = Number(f.properties?.tsunami ?? 0) === 1;
    const coords = f.geometry?.coordinates;
    const lon = typeof coords?.[0] === 'number' ? coords[0] : null;
    const lat = typeof coords?.[1] === 'number' ? coords[1] : null;
    const depthKm = typeof coords?.[2] === 'number' ? coords[2] : null;
    const eventTime = Number(f.properties?.time ?? 0);

    const hasCoords = lat !== null && lon !== null;
    const pnwZone = evaluatePnwPriorityZoneCoords(lat, lon);
    const inPnwPriority = pnwZone.inPnwPriorityZone || (!hasCoords && PNW_BORDER_TEXT_PATTERN.test(place));
    const inRegionalPnw = isInsideRegionalPnwBounds(lat, lon);
    const inPugetText = PUGET_TEXT_PATTERN.test(place);

    const distToRainier = hasCoords
      ? calculateHaversineDistanceKm(lat!, lon!, MT_RAINIER_SUMMIT.lat, MT_RAINIER_SUMMIT.lon)
      : Infinity;
    const mentionsRainier = /mount rainier|mt\.?\s*rainier|paradise,\s*wa|ashford,\s*wa/i.test(place);
    const isRainierNonVolcanic =
      (distToRainier <= 15 || mentionsRainier) &&
      !VOLCANIC_LAHAR_PATTERN.test(place) &&
      mag < 4.0;

    let nearestMetroDistKm = Infinity;
    if (hasCoords) {
      for (const hub of PUGET_SOUND_METROS) {
        const d = calculateHaversineDistanceKm(lat!, lon!, hub.lat, hub.lon);
        if (d < nearestMetroDistKm) nearestMetroDistKm = d;
      }
    }

    const nearPugetMetro = !isRainierNonVolcanic && (nearestMetroDistKm <= 35 || inPugetText);
    const inPugetJurisdiction = !isRainierNonVolcanic && (nearestMetroDistKm <= 75 || inPugetText);
    const isShallowMetro = nearPugetMetro && depthKm !== null && depthKm < 10;

    const isOffshoreOrIntl =
      !inPnwPriority &&
      (OFFSHORE_OVERSEAS_PATTERN.test(place) ||
        classifySeismicRegion({
          id: String(f.id || ''),
          source: 'USGS',
          severity: 'INFO',
          title: place,
          summary: '',
          timestamp: '',
          region: place,
          magnitude: mag,
          lat,
          lon,
        }) === 'INTERNATIONAL');

    const isSuppressedLow =
      isOffshoreOrIntl &&
      mag <= 6.0 &&
      !hasTsunami &&
      pager !== 'yellow' &&
      pager !== 'orange' &&
      pager !== 'red';

    let score = 0;
    if (hasTsunami) score += 1200;
    if (pager === 'red') score += 950;
    else if (pager === 'orange') score += 850;
    else if (pager === 'yellow') score += 650;
    else if (pager === 'green') score += 260;

    if (inPnwPriority) {
      if (mag >= 4.0) score += 700;
      else if (mag >= 3.6) score += 520;
      else score += 340;
    } else if (mag > 6.0) {
      score += 620;
    } else if (!isSuppressedLow && mag >= 5.0) {
      score += 420;
    } else if (!isSuppressedLow && mag >= 4.0) {
      score += 240;
    }

    if (isShallowMetro) score += 320;
    if (inPugetJurisdiction) score += 220;
    else if (inPnwPriority) score += isRainierNonVolcanic ? 60 : 180;
    else if (inRegionalPnw) score += 130;

    score += mag * 10;
    return { feature: f, score, eventTime };
  });

  scored.sort((a, b) => b.score - a.score || b.eventTime - a.eventTime);
  return scored.slice(0, maxCount).map((entry) => entry.feature);
}

/**
 * Prioritizes active NWS alerts BEFORE slicing to a display cap so Tsunami, Extreme/Severe warnings,
 * and Puget Sound / WA alerts are always retained ahead of minor or distant advisories.
 */
export function selectPrioritizedNwsAlerts<T extends NwsRawFeatureLike>(
  features: T[],
  maxCount = 12
): T[] {
  const scored = features.map((f) => {
    const props = f.properties || {};
    const sev = String(props.severity || '').toLowerCase();
    const urgency = String(props.urgency || '').toLowerCase();
    const text = `${props.event || ''} ${props.headline || ''} ${props.areaDesc || ''}`;
    const eventTime = Date.parse(String(props.sent || props.effective || '')) || 0;

    let score = 0;
    if (sev === 'extreme') score += 420;
    else if (sev === 'severe') score += 310;
    else if (sev === 'moderate') score += 160;
    else score += 60;

    if (/\btsunami\b/i.test(text)) score += 1000;
    if (LIFE_SAFETY_PATTERN.test(text)) score += 260;
    if (PUGET_TEXT_PATTERN.test(text) || PNW_BORDER_TEXT_PATTERN.test(text)) score += 220;
    if (urgency === 'immediate') score += 60;
    else if (urgency === 'expected') score += 30;

    return { feature: f, score, eventTime };
  });

  scored.sort((a, b) => b.score - a.score || b.eventTime - a.eventTime);
  return scored.slice(0, maxCount).map((entry) => entry.feature);
}

function buildDedupeSignature(sig: HazardSignal): string {
  const normTitle = sig.title.trim().toLowerCase().replace(/\s+/g, ' ');
  const minuteBucket = (sig.timestamp || '').slice(0, 16);
  return `${sig.source}::${normTitle}::${minuteBucket}`;
}

/**
 * Merges incoming signal refreshes into existing records IN PLACE when an event ID matches
 * (updating magnitude, depth, location, PAGER, tsunami flag, and links without duplicating alerts).
 */
export function mergeSignalsInPlace(
  existing: HazardSignal[],
  incoming: HazardSignal[]
): HazardSignal[] {
  const byId = new Map<string, HazardSignal>();
  const order: string[] = [];

  for (const sig of existing) {
    byId.set(sig.id, sig);
    order.push(sig.id);
  }

  for (const next of incoming) {
    const prev = byId.get(next.id);
    if (prev) {
      const changed =
        prev.magnitude !== next.magnitude ||
        prev.depthKm !== next.depthKm ||
        prev.region !== next.region ||
        prev.pagerAlert !== next.pagerAlert ||
        prev.tsunamiFlag !== next.tsunamiFlag ||
        prev.severity !== next.severity ||
        prev.summary !== next.summary;

      const mergedMailboxes = Array.from(
        new Set([
          ...(prev.deliveredMailboxes || (prev.mailbox ? [prev.mailbox] : [])),
          ...(next.deliveredMailboxes || (next.mailbox ? [next.mailbox] : [])),
        ])
      );

      byId.set(next.id, {
        ...prev,
        ...next,
        usgsUrl: next.usgsUrl ?? prev.usgsUrl,
        pagerUrl: next.pagerUrl ?? prev.pagerUrl,
        tsunamiUrl: next.tsunamiUrl ?? prev.tsunamiUrl,
        sourceUrl: next.sourceUrl ?? prev.sourceUrl,
        sourceLabel: next.sourceLabel ?? prev.sourceLabel,
        mailbox: next.mailbox ?? prev.mailbox,
        deliveredMailboxes: mergedMailboxes.length > 0 ? mergedMailboxes : undefined,
        inboxCategory: next.inboxCategory ?? prev.inboxCategory,
        isAuthoritativeOfficial: next.isAuthoritativeOfficial ?? prev.isAuthoritativeOfficial,
        officialSourceBadge: next.officialSourceBadge ?? prev.officialSourceBadge,
        verificationBadge: next.verificationBadge ?? prev.verificationBadge,
        updatedAt: changed ? new Date().toISOString() : prev.updatedAt,
      });
    } else {
      byId.set(next.id, next);
      order.push(next.id);
    }
  }

  return dedupeSignals(order.map((id) => byId.get(id)!).filter(Boolean));
}

/**
 * Deduplicates incoming signals by ID (updating in place when newer/richer) and normalized
 * source+title+minute signature so cards never stack or render twice across feed refreshes.
 */
export function dedupeSignals(signals: HazardSignal[]): HazardSignal[] {
  const byId = new Map<string, HazardSignal>();
  const sigKeyToId = new Map<string, string>();
  const order: string[] = [];

  for (const sig of signals) {
    if (byId.has(sig.id)) {
      const prev = byId.get(sig.id)!;
      const mergedMailboxes = Array.from(
        new Set([
          ...(prev.deliveredMailboxes || (prev.mailbox ? [prev.mailbox] : [])),
          ...(sig.deliveredMailboxes || (sig.mailbox ? [sig.mailbox] : [])),
        ])
      );
      byId.set(sig.id, {
        ...prev,
        ...sig,
        usgsUrl: sig.usgsUrl ?? prev.usgsUrl,
        pagerUrl: sig.pagerUrl ?? prev.pagerUrl,
        tsunamiUrl: sig.tsunamiUrl ?? prev.tsunamiUrl,
        sourceUrl: sig.sourceUrl ?? prev.sourceUrl,
        deliveredMailboxes: mergedMailboxes.length > 0 ? mergedMailboxes : undefined,
        isAuthoritativeOfficial: sig.isAuthoritativeOfficial ?? prev.isAuthoritativeOfficial,
        officialSourceBadge: sig.officialSourceBadge ?? prev.officialSourceBadge,
      });
      continue;
    }

    const sigKey = buildDedupeSignature(sig);
    const existingId = sigKeyToId.get(sigKey);
    if (existingId && byId.has(existingId)) {
      const prev = byId.get(existingId)!;
      byId.set(existingId, {
        ...prev,
        ...sig,
        id: prev.id,
        pagerUrl: sig.pagerUrl ?? prev.pagerUrl,
        tsunamiUrl: sig.tsunamiUrl ?? prev.tsunamiUrl,
        sourceUrl: sig.sourceUrl ?? prev.sourceUrl,
      });
      continue;
    }

    byId.set(sig.id, sig);
    sigKeyToId.set(sigKey, sig.id);
    order.push(sig.id);
  }

  return order.map((id) => byId.get(id)!);
}

/**
 * Evaluates a signal against:
 * 1. Washington State + 75-mile OR/ID/BC border geometry (PNW Priority Zone)
 * 2. Offshore / International <= M6.0 noise suppression
 * 3. Mandatory TSUNAMI and PAGER flags
 * 4. PNW magnitude brackets, shallow Puget Sound metro inquiry, Mt. Rainier summit guardrails,
 *    and toggleable Tribal / URM vulnerability review profiles.
 */
export function evaluateSignalTriage(
  signal: HazardSignal,
  settings: TriageProfileSettings
): EvaluatedSignal {
  const combinedText = `${signal.title} ${signal.summary} ${signal.region} ${signal.extractedLocation || ''}`;
  const hasCoords = typeof signal.lat === 'number' && typeof signal.lon === 'number';
  const mag = typeof signal.magnitude === 'number' ? signal.magnitude : null;
  const depth = typeof signal.depthKm === 'number' ? signal.depthKm : null;
  const isSeismic = signal.source === 'USGS' || mag !== null;

  // 1. WA State + 75-mile OR/ID/BC border geometry check
  const pnwZone = evaluatePnwPriorityZoneCoords(signal.lat, signal.lon);
  const inWashingtonState = pnwZone.inWashingtonState;
  const isPnwPriorityZone =
    pnwZone.inPnwPriorityZone ||
    (!hasCoords && (PNW_BORDER_TEXT_PATTERN.test(combinedText) || PUGET_TEXT_PATTERN.test(combinedText)));
  const distanceToWaBorderMiles = pnwZone.distanceToWaBorderMiles;

  // 2. Mount Rainier summit / high-elevation non-volcanic guardrail
  const distToRainier = hasCoords
    ? calculateHaversineDistanceKm(signal.lat!, signal.lon!, MT_RAINIER_SUMMIT.lat, MT_RAINIER_SUMMIT.lon)
    : Infinity;
  const mentionsRainier = /mount rainier|mt\.?\s*rainier|paradise,\s*wa|ashford,\s*wa/i.test(combinedText);
  const hasVolcanicOrBasinHazard = VOLCANIC_LAHAR_PATTERN.test(combinedText);
  const isRainierNonVolcanic =
    mag !== null &&
    (distToRainier <= 15 || mentionsRainier) &&
    !hasVolcanicOrBasinHazard &&
    mag < 4.0;

  // 3. Proximity to major Puget Sound population centers
  let nearestMetro: string | null = null;
  let nearestMetroDistKm = Infinity;
  if (hasCoords) {
    for (const hub of PUGET_SOUND_METROS) {
      const d = calculateHaversineDistanceKm(signal.lat!, signal.lon!, hub.lat, hub.lon);
      if (d < nearestMetroDistKm) {
        nearestMetroDistKm = d;
        nearestMetro = hub.name;
      }
    }
  }
  const nearMetroByCoords = nearestMetroDistKm <= 35;
  const inPugetJurisdictionByCoords = nearestMetroDistKm <= 75;
  const inPugetByText = PUGET_TEXT_PATTERN.test(combinedText);
  const isLocalPugetSound = !isRainierNonVolcanic && (inPugetJurisdictionByCoords || inPugetByText);

  // 4. Mandatory special flags: TSUNAMI & PAGER
  const pagerTier = normalizePagerTier(signal.pagerAlert);
  const hasElevatedPager = pagerTier === 'yellow' || pagerTier === 'orange' || pagerTier === 'red';
  const hasTsunamiWarningWatch = TSUNAMI_WARNING_WATCH_PATTERN.test(combinedText);
  const hasTsunamiStatement = TSUNAMI_STATEMENT_PATTERN.test(combinedText);
  const hasTsunamiMessage =
    Boolean(signal.tsunamiFlag) || hasTsunamiWarningWatch || hasTsunamiStatement;
  const tsunamiLevel: TsunamiMessageLevel | null = hasTsunamiWarningWatch
    ? 'WARNING_ADVISORY_WATCH'
    : hasTsunamiMessage
      ? 'STATEMENT'
      : null;

  // 5. Seismic region & offshore/international suppression evaluation
  const seismicRegionGroup = classifySeismicRegion(signal);
  const isOffshoreOrInternational =
    isSeismic &&
    !isPnwPriorityZone &&
    (seismicRegionGroup === 'INTERNATIONAL' || OFFSHORE_OVERSEAS_PATTERN.test(combinedText));

  const isSuppressedOffshoreIntl =
    signal.source !== 'GMAIL_INTAKE' &&
    isOffshoreOrInternational &&
    mag !== null &&
    mag <= 6.0 &&
    !hasTsunamiMessage &&
    !hasElevatedPager;

  const isRoutineNonPnwNoise =
    isSeismic &&
    signal.source !== 'SOCIAL_LEAD' &&
    signal.source !== 'GMAIL_INTAKE' &&
    !isPnwPriorityZone &&
    mag !== null &&
    mag < 4.0 &&
    !hasTsunamiMessage &&
    !pagerTier;

  const isFilteredLowPriority = isSuppressedOffshoreIntl || isRoutineNonPnwNoise;

  // 6. Determine Full-Card Severity Tier per Directive § 4
  let tier: SignalSeverityTier = 'NEUTRAL';
  let tierLabel = 'LOW';
  const flags: TriageFlag[] = [];

  if (hasTsunamiMessage) {
    tier = 'RED';
    tierLabel =
      tsunamiLevel === 'WARNING_ADVISORY_WATCH'
        ? mag !== null
          ? `CRITICAL · TSUNAMI WARNING (M${mag.toFixed(1)})`
          : 'CRITICAL · TSUNAMI WARNING'
        : mag !== null
          ? `CRITICAL · TSUNAMI STATEMENT (M${mag.toFixed(1)})`
          : 'CRITICAL · TSUNAMI STATEMENT';
  } else if (pagerTier === 'red' || pagerTier === 'orange') {
    tier = 'RED';
    tierLabel = `CRITICAL · PAGER ${pagerTier.toUpperCase()}${mag !== null ? ` (M${mag.toFixed(1)})` : ''}`;
  } else if (isFilteredLowPriority) {
    tier = 'NEUTRAL';
    tierLabel = mag !== null ? `LOW · FILTERED (M${mag.toFixed(1)})` : 'LOW · FILTERED';
    flags.push({
      code: 'LOW_PRIORITY_SUPPRESSED',
      label: isSuppressedOffshoreIntl
        ? 'Filtered Offshore / International (≤ M6.0)'
        : 'Low-Relevance Distant Background Event',
      detail:
        'Outside the WA + 75-mile PNW Priority Zone with no Tsunami statement and no elevated PAGER alert. Routed to Filtered / Archive.',
      tone: 'info',
    });
  } else if (mag !== null) {
    if (isPnwPriorityZone) {
      if (mag >= 4.0) {
        tier = 'RED';
        tierLabel = `CRITICAL · RED (M${mag.toFixed(1)})`;
      } else if (mag >= 3.6) {
        tier = 'ORANGE';
        tierLabel = `HIGH · ORANGE (M${mag.toFixed(1)})`;
      } else if (mag >= 2.0) {
        tier = 'YELLOW';
        tierLabel = `MODERATE · YELLOW (M${mag.toFixed(1)})`;
        if (!isRainierNonVolcanic) {
          flags.push({
            code: 'SPOT_ELIGIBLE',
            label: 'Spot Report Eligible (M2.0–3.5)',
            detail: 'Within 2.0–3.5 PNW magnitude bracket; eligible for Watch Officer Spot Report review.',
            tone: 'yellow',
          });
        }
      } else {
        tier = 'NEUTRAL';
        tierLabel = `LOW · MINOR (M${mag.toFixed(1)})`;
      }
    } else {
      // Non-PNW earthquakes that passed suppression (M > 6.0, PAGER Yellow/Green, or inland >= 4.0)
      if (mag > 6.0) {
        tier = 'RED';
        tierLabel = `CRITICAL · MAJOR (M${mag.toFixed(1)})`;
      } else if (pagerTier === 'yellow') {
        tier = 'ORANGE';
        tierLabel = `HIGH · PAGER YELLOW (M${mag.toFixed(1)})`;
      } else if (pagerTier === 'green' || mag >= 4.0) {
        tier = 'YELLOW';
        tierLabel = pagerTier === 'green'
          ? `MODERATE · PAGER GREEN (M${mag.toFixed(1)})`
          : `MODERATE · YELLOW (M${mag.toFixed(1)})`;
      } else {
        tier = 'NEUTRAL';
        tierLabel = `LOW (M${mag.toFixed(1)})`;
      }
    }
  } else {
    // Non-seismic signals (NWS / NOAA, NIFC Wildfire, Workspace / Manual)
    if (signal.severity === 'CRITICAL') {
      tier = 'RED';
      tierLabel = 'CRITICAL · RED';
    } else if (signal.severity === 'WARNING') {
      tier = 'ORANGE';
      tierLabel = 'HIGH · ORANGE';
    } else if (signal.severity === 'ADVISORY') {
      tier = 'YELLOW';
      tierLabel = 'MODERATE · YELLOW';
    } else {
      tier = 'NEUTRAL';
      tierLabel = 'LOW';
    }
  }

  // Ensure PAGER Yellow elevates at least to ORANGE if not already RED
  if (pagerTier === 'yellow' && tier !== 'RED') {
    tier = 'ORANGE';
    tierLabel = `HIGH · PAGER YELLOW${mag !== null ? ` (M${mag.toFixed(1)})` : ''}`;
  }

  // 7. Mount Rainier non-volcanic summit guardrail (prevent urban over-elevation)
  if (isRainierNonVolcanic && !hasTsunamiMessage && pagerTier !== 'red' && pagerTier !== 'orange') {
    if (tier === 'ORANGE') {
      tier = 'YELLOW';
      tierLabel = `MT. RAINIER SUMMIT · YELLOW (M${mag!.toFixed(1)})`;
    }
    flags.push({
      code: 'RAINIER_NON_VOLCANIC',
      label: 'Mt. Rainier Non-Volcanic Summit',
      detail:
        'Non-volcanic high-elevation Mount Rainier event; held at normal urban priority unless volcanic/lahar or basin impacts develop.',
      tone: 'info',
    });
  }

  // 8. PNW Priority Zone detail note (for earthquakes inside WA or within 75-mi border buffer)
  if (isSeismic && isPnwPriorityZone && !isRainierNonVolcanic) {
    flags.push({
      code: 'PNW_PRIORITY_ZONE',
      label: inWashingtonState
        ? 'PNW Priority Zone — Washington State'
        : `PNW Priority Zone — ${distanceToWaBorderMiles !== null ? `${distanceToWaBorderMiles} mi` : '≤ 75 mi'} from WA Border`,
      detail:
        'Located within Washington State or the 75-mile OR/ID/BC border buffer. Prioritized ahead of distant events.',
      tone: tier === 'RED' ? 'red' : tier === 'ORANGE' ? 'orange' : 'yellow',
    });
  }

  // 9. Shallow (< 10 km) earthquake near major Puget Sound population centers
  const isShallowMetroQuake =
    mag !== null &&
    mag >= 2.0 &&
    depth !== null &&
    depth < 10 &&
    !isRainierNonVolcanic &&
    (nearMetroByCoords || inPugetByText);

  if (isShallowMetroQuake) {
    const hubLabel = nearestMetro && nearMetroByCoords ? nearestMetro : 'Puget Sound Metro';
    flags.push({
      code: 'SHALLOW_METRO_INQUIRY',
      label: `Shallow <10 km near ${hubLabel} — Media / Public Inquiry Review`,
      detail: `Depth ${depth.toFixed(1)} km near ${hubLabel}. Flagged for Watch Officer & Spot Report review due to immediate media and public inquiry potential even without reported damage.`,
      tone: tier === 'RED' ? 'red' : 'orange',
    });
  }

  // 10. Toggleable Tribal Client vulnerability review flag
  if (settings.tribalClientReview && !isRainierNonVolcanic && !isFilteredLowPriority) {
    const tribalRelevant =
      TRIBAL_TEXT_PATTERN.test(combinedText) ||
      (isLocalPugetSound &&
        ((mag !== null && mag >= 2.5) ||
          signal.severity === 'ADVISORY' ||
          signal.severity === 'WARNING' ||
          signal.severity === 'CRITICAL'));
    if (tribalRelevant) {
      flags.push({
        code: 'TRIBAL_DWELLING_CHECK',
        label: 'Tribal Client — Older Dwelling & Construction Check',
        detail:
          'Verify no structural, foundation, chimney, or utility impacts on older dwellings or older construction standards.',
        tone: 'yellow',
      });
    }
  }

  // 11. Toggleable Older Urban District / Unreinforced Masonry (URM) review flag
  if (settings.urmDistrictReview && !isRainierNonVolcanic && !isFilteredLowPriority) {
    const urmRelevant =
      URM_DISTRICT_PATTERN.test(combinedText) ||
      (mag !== null && mag >= 3.0 && (nearestMetroDistKm <= 45 || inPugetByText));
    if (urmRelevant) {
      flags.push({
        code: 'URM_STRUCTURAL_REVIEW',
        label: 'Older Urban District — URM Structural / Collapse-Risk Review',
        detail:
          'Flagged for unreinforced masonry (URM) district inspection and structural safety assessment.',
        tone: mag !== null && mag >= 4.0 ? 'red' : 'orange',
      });
    }
  }

  // 12. Mandatory PAGER report flag
  if (pagerTier) {
    flags.unshift({
      code: 'PAGER_REPORT',
      label: `USGS PAGER: ${pagerTier.toUpperCase()}`,
      detail: `USGS PAGER impact assessment issued at ${pagerTier.toUpperCase()} alert level. Use the PAGER icon to open the full report.`,
      tone:
        pagerTier === 'red'
          ? 'red'
          : pagerTier === 'orange'
            ? 'orange'
            : pagerTier === 'yellow'
              ? 'yellow'
              : 'info',
    });
  }

  // 13. Immediate life-safety condition (NEVER triggered on suppressed offshore/international <= M6.0
  // or unverified social/Facebook leads prior to authoritative agency corroboration)
  const isUnverifiedSocialLead = signal.source === 'SOCIAL_LEAD' && signal.verified !== true;

  if (isUnverifiedSocialLead) {
    if (tier === 'RED' || tier === 'ORANGE') {
      tier = 'YELLOW';
      tierLabel = 'UNVERIFIED SOCIAL LEAD · VERIFY WITH USGS / WA EMD';
    }
    flags.unshift({
      code: 'UNVERIFIED_SOCIAL_LEAD',
      label: signal.verificationBadge || 'UNVERIFIED · SOCIAL / FACEBOOK',
      detail:
        'Community/social lead is unverified. Cross-check USGS, PNSN, NWS, or WA EMD before treating as an official agency event or issuing public alerts.',
      tone: 'yellow',
    });
  }

  const isImmediateLifeSafety =
    !isFilteredLowPriority &&
    !isUnverifiedSocialLead &&
    (hasTsunamiMessage ||
      pagerTier === 'red' ||
      pagerTier === 'orange' ||
      (isPnwPriorityZone && mag !== null && mag >= 5.0) ||
      (!isPnwPriorityZone && mag !== null && mag > 6.0) ||
      LIFE_SAFETY_PATTERN.test(combinedText));

  if (isImmediateLifeSafety) {
    flags.unshift({
      code: 'IMMEDIATE_LIFE_SAFETY',
      label: 'IMMEDIATE LIFE-SAFETY CONDITION',
      detail: 'Immediate life-safety indicator present; prioritize Watch Commander & ERT verification.',
      tone: 'red',
    });
  }

  if (hasTsunamiMessage) {
    flags.unshift({
      code: 'TSUNAMI_URGENT',
      label:
        tsunamiLevel === 'WARNING_ADVISORY_WATCH'
          ? 'URGENT — TSUNAMI WARNING / ADVISORY / WATCH'
          : 'URGENT — TSUNAMI STATEMENT GENERATED',
      detail:
        'Incident has generated an official tsunami message. Verify NTWC/PTWC bulletins immediately and initiate coastal Watch Officer & ERT notification.',
      tone: 'red',
    });
  }

  // 13b. SEOC Alert & Warning Center outage / phone outage / degradation / restoration prominence
  const isSeocAwcSignal = SEOC_AWC_PATTERN.test(combinedText);
  if (isSeocAwcSignal) {
    const presentText = combinedText.replace(/\b(?:until|pending|awaiting)\s+[^.,;]{0,40}/gi, '');
    const isRestored =
      /\b(restored|back\s*online|resolved|resumed\s*normal|fully\s*operational|service\s*restoration\s*(?:complete|confirmed)|phones?\s*(?:are\s*)?restored)\b/i.test(
        presentText
      );
    const isOutage =
      /\b(outage|offline|unavailable|down|failure|inoperable|unable\s*to\s*issue|phone\s*outage|phones?\s*(?:are\s*)?(?:down|out|offline)|alternate\s*(?:phone\s*)?numbers?)\b/i.test(
        presentText
      );
    if (isOutage && !isRestored) {
      tier = 'RED';
      tierLabel = 'CRITICAL · SEOC AWC OUTAGE';
    } else if (!isRestored && tier !== 'RED') {
      tier = 'ORANGE';
      tierLabel = 'HIGH · SEOC AWC IMPACT';
    } else if (isRestored && tier === 'NEUTRAL') {
      tier = 'YELLOW';
      tierLabel = 'NOTICE · SEOC AWC RESTORED';
    }
    flags.unshift({
      code: 'SEOC_AWC_ALERT',
      label: isRestored
        ? 'SEOC ALERT & WARNING CENTER — RESTORED'
        : isOutage
          ? 'SEOC ALERT & WARNING CENTER — OUTAGE'
          : 'SEOC ALERT & WARNING CENTER — IMPACT / DEGRADED',
      detail: isRestored
        ? 'SEOC Alert & Warning Center operations reported restored. Verify partner alerting channels.'
        : 'SEOC Alert & Warning Center impact/outage reported. Verify alternate phone numbers/PACE comms and monitor WA EMD updates.',
      tone: isRestored ? 'info' : isOutage ? 'red' : 'orange',
    });
  }

  // 13c. Authoritative Official Source Trigger (NWS Seattle & Everbridge KCOEM / WA EMD)
  if (signal.isAuthoritativeOfficial) {
    if (tier === 'NEUTRAL') {
      tier = 'YELLOW';
      tierLabel = 'OFFICIAL · ADVISORY / BRIEFING';
    }
    flags.push({
      code: 'OFFICIAL_AUTHORITATIVE_SOURCE',
      label: signal.officialSourceBadge || 'AUTHORITATIVE OFFICIAL SOURCE',
      detail:
        'Verified official source (NWS Seattle or Everbridge WA EMD / KCOEM). Elevated in watch queue for rapid Spot/Incident Report inclusion.',
      tone: 'info',
    });
  }

  // 14. Operational Priority Score (Flagged/Tier -> Local PNW -> Magnitude/Impact -> Flags)
  const baseTierWeight = tier === 'RED' ? 4000 : tier === 'ORANGE' ? 3000 : tier === 'YELLOW' ? 2000 : 500;
  let priorityScore = baseTierWeight;
  if (hasTsunamiMessage) priorityScore += 1200;
  if (isSeocAwcSignal) priorityScore += 900;
  if (signal.isAuthoritativeOfficial) priorityScore += 450;
  if (pagerTier === 'red') priorityScore += 600;
  else if (pagerTier === 'orange') priorityScore += 450;
  else if (pagerTier === 'yellow') priorityScore += 250;
  else if (pagerTier === 'green') priorityScore += 80;
  if (isImmediateLifeSafety) priorityScore += 300;
  if (isPnwPriorityZone) priorityScore += 220;
  if (isLocalPugetSound) priorityScore += 140;
  if (isShallowMetroQuake) priorityScore += 110;
  if (mag !== null) priorityScore += Math.round(mag * 15);
  if (isRainierNonVolcanic) priorityScore -= 120;
  if (isFilteredLowPriority) priorityScore = 100 + (mag !== null ? Math.round(mag * 5) : 0);

  return {
    signal,
    tier,
    tierLabel,
    priorityScore,
    inWashingtonState,
    isPnwPriorityZone,
    distanceToWaBorderMiles,
    isLocalPugetSound,
    isRainierNonVolcanic,
    isImmediateLifeSafety,
    hasTsunamiMessage,
    tsunamiLevel,
    pagerTier,
    isOffshoreOrInternational,
    isFilteredLowPriority,
    seismicRegionGroup,
    nearestMetro: nearMetroByCoords ? nearestMetro : null,
    flags,
  };
}

function impactSeverityRank(item: EvaluatedSignal): number {
  if (typeof item.signal.magnitude === 'number') {
    return item.signal.magnitude;
  }
  switch (item.signal.severity) {
    case 'CRITICAL':
      return 6;
    case 'WARNING':
      return 4;
    case 'ADVISORY':
      return 2.5;
    default:
      return 1;
  }
}

export function sortEvaluatedSignals(
  items: EvaluatedSignal[],
  mode: SignalSortMode
): EvaluatedSignal[] {
  const tierRank: Record<SignalSeverityTier, number> = { RED: 4, ORANGE: 3, YELLOW: 2, NEUTRAL: 1 };

  return [...items].sort((a, b) => {
    const timeA = new Date(a.signal.timestamp).getTime() || 0;
    const timeB = new Date(b.signal.timestamp).getTime() || 0;

    if (mode === 'NEWEST') {
      return timeB - timeA;
    }

    if (mode === 'SEVERITY') {
      const tierDiff = tierRank[b.tier] - tierRank[a.tier];
      if (tierDiff !== 0) return tierDiff;
      const magDiff = impactSeverityRank(b) - impactSeverityRank(a);
      if (magDiff !== 0) return magDiff;
      return timeB - timeA;
    }

    if (mode === 'LOCAL_FIRST') {
      if (a.isPnwPriorityZone !== b.isPnwPriorityZone) {
        return a.isPnwPriorityZone ? -1 : 1;
      }
      if (a.isLocalPugetSound !== b.isLocalPugetSound) {
        return a.isLocalPugetSound ? -1 : 1;
      }
      const tierDiff = tierRank[b.tier] - tierRank[a.tier];
      if (tierDiff !== 0) return tierDiff;
      const magDiff = impactSeverityRank(b) - impactSeverityRank(a);
      if (magDiff !== 0) return magDiff;
      return timeB - timeA;
    }

    // Default: Flagged / Priority Tier -> Local PNW -> Magnitude / Impact Severity -> Recency (newest first)
    if (a.hasTsunamiMessage !== b.hasTsunamiMessage) {
      return a.hasTsunamiMessage ? -1 : 1;
    }
    const tierDiff = tierRank[b.tier] - tierRank[a.tier];
    if (tierDiff !== 0) return tierDiff;
    if (a.isPnwPriorityZone !== b.isPnwPriorityZone) {
      return a.isPnwPriorityZone ? -1 : 1;
    }
    const scoreDiff = b.priorityScore - a.priorityScore;
    if (scoreDiff !== 0) return scoreDiff;
    const magDiff = impactSeverityRank(b) - impactSeverityRank(a);
    if (magDiff !== 0) return magDiff;
    return timeB - timeA;
  });
}

interface SwarmPointInput {
  id: string;
  lat: number;
  lon: number;
  mag: number;
  timeMs: number;
  place: string;
  tsunamiFlag?: boolean;
}

function clusterSwarmPoints(
  points: SwarmPointInput[],
  options?: { radiusKm?: number; windowHours?: number; minEvents?: number }
): EarthquakeSwarmCluster[] {
  const radiusKm = options?.radiusKm ?? 15;
  const windowHours = options?.windowHours ?? 24;
  const minEvents = options?.minEvents ?? 3;
  const windowMs = windowHours * 60 * 60 * 1000;

  if (points.length < minEvents) return [];

  const visited = new Set<number>();
  const clusters: EarthquakeSwarmCluster[] = [];

  for (let i = 0; i < points.length; i++) {
    if (visited.has(i)) continue;
    const queue = [i];
    visited.add(i);
    const component: SwarmPointInput[] = [];

    while (queue.length > 0) {
      const idx = queue.shift()!;
      const cur = points[idx];
      component.push(cur);

      for (let j = 0; j < points.length; j++) {
        if (visited.has(j)) continue;
        const cand = points[j];
        if (Math.abs(cur.timeMs - cand.timeMs) > windowMs) continue;
        const dist = calculateHaversineDistanceKm(cur.lat, cur.lon, cand.lat, cand.lon);
        if (dist <= radiusKm) {
          visited.add(j);
          queue.push(j);
        }
      }
    }

    if (component.length < minEvents) continue;

    const times = component.map((p) => p.timeMs);
    const earliestMs = Math.min(...times);
    const latestMs = Math.max(...times);
    const spanHours = Math.max(0.1, Number(((latestMs - earliestMs) / (60 * 60 * 1000)).toFixed(1)));
    const mags = component.map((p) => p.mag);
    const minMag = Math.min(...mags);
    const maxMag = Math.max(...mags);
    const centerLat = component.reduce((sum, p) => sum + p.lat, 0) / component.length;
    const centerLon = component.reduce((sum, p) => sum + p.lon, 0) / component.length;
    const pnwCheck = evaluatePnwPriorityZoneCoords(centerLat, centerLon);
    const largestEvent = component.reduce((best, p) => (p.mag > best.mag ? p : best), component[0]);
    const isPnwPriorityZone =
      pnwCheck.inPnwPriorityZone || PNW_BORDER_TEXT_PATTERN.test(largestEvent.place);
    const hasTsunamiAlert = component.some((p) => Boolean(p.tsunamiFlag));

    // Suppress distant non-PNW low-magnitude swarms (<= M4.0 with no tsunami alert)
    // so distant clusters (e.g., Adak, Alaska) do not crowd active PNW/WA monitoring.
    if (!isPnwPriorityZone && !hasTsunamiAlert && maxMag <= 4.0) continue;

    const cleanRegion = largestEvent.place || `${centerLat.toFixed(2)}°N, ${Math.abs(centerLon).toFixed(2)}°W`;
    clusters.push({
      id: `swarm-${centerLat.toFixed(2)}-${centerLon.toFixed(2)}-${component.length}`,
      regionLabel: cleanRegion,
      eventIds: component.map((p) => p.id),
      eventCount: component.length,
      minMag,
      maxMag,
      centerLat,
      centerLon,
      windowHours: spanHours,
      earliestTimestamp: new Date(earliestMs).toISOString(),
      latestTimestamp: new Date(latestMs).toISOString(),
      isPnwPriorityZone,
      summary: `Earthquake swarm detected near ${cleanRegion}: ${component.length} earthquakes (M${minMag.toFixed(1)}–M${maxMag.toFixed(1)}) within ${radiusKm} km over ${spanHours} hr.`,
    });
  }

  return clusters.sort(
    (a, b) =>
      Number(b.isPnwPriorityZone) - Number(a.isPnwPriorityZone) ||
      b.eventCount - a.eventCount ||
      b.maxMag - a.maxMag
  );
}

/**
 * Detects clustered small earthquake swarms in time and space from normalized HazardSignals.
 */
export function detectEarthquakeSwarms(
  signals: HazardSignal[],
  options?: { radiusKm?: number; windowHours?: number; minEvents?: number }
): EarthquakeSwarmCluster[] {
  const points: SwarmPointInput[] = [];
  for (const sig of signals) {
    if (sig.source !== 'USGS' && typeof sig.magnitude !== 'number') continue;
    if (typeof sig.lat !== 'number' || typeof sig.lon !== 'number') continue;
    const timeMs = Date.parse(sig.timestamp);
    if (Number.isNaN(timeMs)) continue;
    points.push({
      id: sig.id,
      lat: sig.lat,
      lon: sig.lon,
      mag: typeof sig.magnitude === 'number' ? sig.magnitude : 1.0,
      timeMs,
      place: sig.region || sig.title,
      tsunamiFlag: Boolean(sig.tsunamiFlag),
    });
  }
  return clusterSwarmPoints(points, options);
}

/**
 * Detects clustered small earthquake swarms directly from raw USGS GeoJSON features
 * (including M1.0–M1.9 PNW micro-quakes below the M2.0 individual card cutoff).
 */
export function detectRawUsgsSwarmClusters(
  features: UsgsRawFeatureLike[],
  options?: { radiusKm?: number; windowHours?: number; minEvents?: number }
): EarthquakeSwarmCluster[] {
  const points: SwarmPointInput[] = [];
  for (const f of features) {
    const coords = f.geometry?.coordinates;
    const lon = typeof coords?.[0] === 'number' ? coords[0] : null;
    const lat = typeof coords?.[1] === 'number' ? coords[1] : null;
    const mag = Number(f.properties?.mag ?? NaN);
    const timeMs = Number(f.properties?.time ?? NaN);
    if (lat === null || lon === null || Number.isNaN(mag) || Number.isNaN(timeMs)) continue;
    if (mag < 1.0) continue;
    points.push({
      id: `usgs-${String(f.id || `${lat}-${lon}-${timeMs}`)}`,
      lat,
      lon,
      mag,
      timeMs,
      place: String(f.properties?.place || ''),
      tsunamiFlag: Number(f.properties?.tsunami ?? 0) === 1,
    });
  }
  return clusterSwarmPoints(points, options);
}
