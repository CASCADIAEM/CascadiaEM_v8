import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import type { FemaLifelineEntry, LifelineStatus } from '../sitrep/types/ExecutiveSitRepPayload';
import {
  extractCoordinatesFromText,
  resolveKnownPlaceCoordinates,
} from './signalMapTarget';
import { DEFAULT_REPORT_TIME_ZONE, formatReportDateTime24h } from './ics201ReportModel';
import { matchPugetSoundJurisdiction } from './pugetSoundJurisdictions';

export type WeatherIconKind =
  | 'SUN'
  | 'PARTLY_CLOUDY'
  | 'CLOUDY'
  | 'RAIN'
  | 'STORM'
  | 'SNOW'
  | 'WIND'
  | 'FOG';

export type ForecastAlertSeverity = 'WARNING' | 'WATCH' | 'ADVISORY' | 'STATEMENT';

export interface SevenDayForecastAlert {
  event: string;
  severity: ForecastAlertSeverity;
  headline: string;
  onset?: string;
  expires?: string;
}

export interface SevenDayForecastDay {
  id: string;
  dayLabel: string;
  dateIso: string;
  shortForecast: string;
  icon: WeatherIconKind;
  highTempF: number | null;
  lowTempF: number | null;
  windSpeed: string;
  windDirection: string;
  precipitationChancePct: number | null;
  alerts: SevenDayForecastAlert[];
  hasAlert: boolean;
}

export interface SevenDayForecastState {
  locationLabel: string;
  lat: number;
  lon: number;
  fetchedAtIso: string;
  sourceLabel: string;
  isFallback: boolean;
  fallbackReason?: string;
  days: SevenDayForecastDay[];
}

export interface LocalCityZipEntry {
  label: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  zips: ReadonlyArray<string>;
  aliases?: ReadonlyArray<string>;
}

/**
 * Offline-first PNW & regional city/ZIP directory so common Cascadia locations resolve
 * deterministically behind the scenes even when WAN geocoding is unavailable.
 */
export const PNW_CITY_AND_ZIP_DIRECTORY: ReadonlyArray<LocalCityZipEntry> = [
  {
    label: 'Edmonds, WA',
    city: 'edmonds',
    state: 'WA',
    lat: 47.8107,
    lon: -122.3774,
    zips: ['98020', '98026'],
    aliases: ['south snohomish', 'edmonds / south snohomish county'],
  },
  {
    label: 'Lynnwood, WA',
    city: 'lynnwood',
    state: 'WA',
    lat: 47.8209,
    lon: -122.3151,
    zips: ['98036', '98037', '98087'],
  },
  {
    label: 'Mountlake Terrace, WA',
    city: 'mountlake terrace',
    state: 'WA',
    lat: 47.7882,
    lon: -122.3087,
    zips: ['98043'],
  },
  {
    label: 'Shoreline, WA',
    city: 'shoreline',
    state: 'WA',
    lat: 47.7557,
    lon: -122.3415,
    zips: ['98133', '98155', '98177'],
  },
  {
    label: 'Seattle, WA',
    city: 'seattle',
    state: 'WA',
    lat: 47.6062,
    lon: -122.3321,
    zips: [
      '98101', '98102', '98103', '98104', '98105', '98106', '98107', '98108',
      '98109', '98112', '98115', '98116', '98117', '98118', '98119', '98121',
      '98122', '98125', '98126', '98134', '98136', '98144', '98154', '98164',
      '98174', '98195', '98199',
    ],
  },
  {
    label: 'Bellevue, WA',
    city: 'bellevue',
    state: 'WA',
    lat: 47.6101,
    lon: -122.2015,
    zips: ['98004', '98005', '98006', '98007', '98008'],
  },
  {
    label: 'Redmond, WA',
    city: 'redmond',
    state: 'WA',
    lat: 47.674,
    lon: -122.1215,
    zips: ['98052', '98053'],
  },
  {
    label: 'Kirkland, WA',
    city: 'kirkland',
    state: 'WA',
    lat: 47.6769,
    lon: -122.206,
    zips: ['98033', '98034'],
  },
  {
    label: 'Bothell, WA',
    city: 'bothell',
    state: 'WA',
    lat: 47.7623,
    lon: -122.2054,
    zips: ['98011', '98012', '98021'],
  },
  {
    label: 'Renton, WA',
    city: 'renton',
    state: 'WA',
    lat: 47.4829,
    lon: -122.2171,
    zips: ['98055', '98056', '98057', '98058', '98059'],
  },
  {
    label: 'Kent, WA',
    city: 'kent',
    state: 'WA',
    lat: 47.3809,
    lon: -122.2348,
    zips: ['98030', '98031', '98032', '98042'],
  },
  {
    label: 'Federal Way, WA',
    city: 'federal way',
    state: 'WA',
    lat: 47.3223,
    lon: -122.3126,
    zips: ['98003', '98023'],
  },
  {
    label: 'Everett, WA',
    city: 'everett',
    state: 'WA',
    lat: 47.979,
    lon: -122.2021,
    zips: ['98201', '98203', '98204', '98208'],
  },
  {
    label: 'Mukilteo, WA',
    city: 'mukilteo',
    state: 'WA',
    lat: 47.9445,
    lon: -122.3046,
    zips: ['98275'],
  },
  {
    label: 'Marysville, WA',
    city: 'marysville',
    state: 'WA',
    lat: 48.0518,
    lon: -122.1771,
    zips: ['98270', '98271'],
  },
  {
    label: 'Snohomish, WA',
    city: 'snohomish',
    state: 'WA',
    lat: 47.9129,
    lon: -122.0982,
    zips: ['98290', '98296'],
  },
  {
    label: 'Monroe, WA',
    city: 'monroe',
    state: 'WA',
    lat: 47.8554,
    lon: -121.971,
    zips: ['98272'],
  },
  {
    label: 'Arlington, WA',
    city: 'arlington',
    state: 'WA',
    lat: 48.1987,
    lon: -122.1251,
    zips: ['98223'],
  },
  {
    label: 'Tacoma, WA',
    city: 'tacoma',
    state: 'WA',
    lat: 47.2529,
    lon: -122.4443,
    zips: ['98401', '98402', '98403', '98404', '98405', '98406', '98407', '98408', '98409', '98421', '98422'],
  },
  {
    label: 'Puyallup, WA',
    city: 'puyallup',
    state: 'WA',
    lat: 47.1854,
    lon: -122.2929,
    zips: ['98371', '98372', '98373', '98374', '98375'],
  },
  {
    label: 'Olympia, WA',
    city: 'olympia',
    state: 'WA',
    lat: 47.0379,
    lon: -122.9007,
    zips: ['98501', '98502', '98506', '98512', '98513', '98516'],
  },
  {
    label: 'Bellingham, WA',
    city: 'bellingham',
    state: 'WA',
    lat: 48.7519,
    lon: -122.4787,
    zips: ['98225', '98226', '98229'],
  },
  {
    label: 'Mount Vernon, WA',
    city: 'mount vernon',
    state: 'WA',
    lat: 48.4212,
    lon: -122.334,
    zips: ['98273', '98274'],
  },
  {
    label: 'Anacortes, WA',
    city: 'anacortes',
    state: 'WA',
    lat: 48.5126,
    lon: -122.6127,
    zips: ['98221'],
  },
  {
    label: 'Oak Harbor, WA',
    city: 'oak harbor',
    state: 'WA',
    lat: 48.2932,
    lon: -122.6432,
    zips: ['98277'],
  },
  {
    label: 'Bremerton, WA',
    city: 'bremerton',
    state: 'WA',
    lat: 47.5673,
    lon: -122.6326,
    zips: ['98310', '98311', '98312', '98337'],
  },
  {
    label: 'Port Angeles, WA',
    city: 'port angeles',
    state: 'WA',
    lat: 48.1181,
    lon: -123.4307,
    zips: ['98362', '98363'],
  },
  {
    label: 'Forks, WA',
    city: 'forks',
    state: 'WA',
    lat: 47.9504,
    lon: -124.3855,
    zips: ['98331'],
  },
  {
    label: 'Aberdeen, WA',
    city: 'aberdeen',
    state: 'WA',
    lat: 46.9754,
    lon: -123.8157,
    zips: ['98520'],
  },
  {
    label: 'Longview, WA',
    city: 'longview',
    state: 'WA',
    lat: 46.1382,
    lon: -122.9382,
    zips: ['98632'],
  },
  {
    label: 'Vancouver, WA',
    city: 'vancouver',
    state: 'WA',
    lat: 45.6387,
    lon: -122.6615,
    zips: ['98660', '98661', '98662', '98663', '98664', '98665', '98682', '98683', '98684'],
  },
  {
    label: 'Spokane, WA',
    city: 'spokane',
    state: 'WA',
    lat: 47.6588,
    lon: -117.426,
    zips: ['99201', '99202', '99203', '99204', '99205', '99207', '99208', '99212', '99217'],
  },
  {
    label: 'Yakima, WA',
    city: 'yakima',
    state: 'WA',
    lat: 46.6021,
    lon: -120.5059,
    zips: ['98901', '98902', '98908'],
  },
  {
    label: 'Wenatchee, WA',
    city: 'wenatchee',
    state: 'WA',
    lat: 47.4235,
    lon: -120.3103,
    zips: ['98801'],
  },
  {
    label: 'Kennewick, WA',
    city: 'kennewick',
    state: 'WA',
    lat: 46.2112,
    lon: -119.1372,
    zips: ['99336', '99337', '99338'],
    aliases: ['tri-cities'],
  },
  {
    label: 'Richland, WA',
    city: 'richland',
    state: 'WA',
    lat: 46.2857,
    lon: -119.2845,
    zips: ['99352', '99354'],
  },
  {
    label: 'Pasco, WA',
    city: 'pasco',
    state: 'WA',
    lat: 46.2396,
    lon: -119.1006,
    zips: ['99301'],
  },
  {
    label: 'Portland, OR',
    city: 'portland',
    state: 'OR',
    lat: 45.5152,
    lon: -122.6784,
    zips: ['97201', '97202', '97204', '97205', '97209', '97210', '97211', '97212', '97214', '97219', '97220', '97232'],
  },
  {
    label: 'Astoria, OR',
    city: 'astoria',
    state: 'OR',
    lat: 46.1879,
    lon: -123.8313,
    zips: ['97103'],
  },
  {
    label: 'Salem, OR',
    city: 'salem',
    state: 'OR',
    lat: 44.9429,
    lon: -123.0351,
    zips: ['97301', '97302', '97304'],
  },
  {
    label: 'Eugene, OR',
    city: 'eugene',
    state: 'OR',
    lat: 44.0521,
    lon: -123.0868,
    zips: ['97401', '97402', '97404', '97405'],
  },
  {
    label: 'Bend, OR',
    city: 'bend',
    state: 'OR',
    lat: 44.0582,
    lon: -121.3153,
    zips: ['97701', '97702', '97703'],
  },
  {
    label: 'Medford, OR',
    city: 'medford',
    state: 'OR',
    lat: 42.3265,
    lon: -122.8756,
    zips: ['97501', '97504'],
  },
  {
    label: "Coeur d'Alene, ID",
    city: "coeur d'alene",
    state: 'ID',
    lat: 47.6777,
    lon: -116.7805,
    zips: ['83814', '83815'],
  },
  {
    label: 'Anchorage, AK',
    city: 'anchorage',
    state: 'AK',
    lat: 61.2181,
    lon: -149.9003,
    zips: ['99501', '99502', '99503', '99504', '99507', '99508'],
  },
  {
    label: 'Juneau, AK',
    city: 'juneau',
    state: 'AK',
    lat: 58.3019,
    lon: -134.4197,
    zips: ['99801'],
  },
];

const US_STATE_ABBR_TO_NAME: Record<string, string> = {
  AL: 'alabama', AK: 'alaska', AZ: 'arizona', AR: 'arkansas', CA: 'california',
  CO: 'colorado', CT: 'connecticut', DE: 'delaware', FL: 'florida', GA: 'georgia',
  HI: 'hawaii', ID: 'idaho', IL: 'illinois', IN: 'indiana', IA: 'iowa',
  KS: 'kansas', KY: 'kentucky', LA: 'louisiana', ME: 'maine', MD: 'maryland',
  MA: 'massachusetts', MI: 'michigan', MN: 'minnesota', MS: 'mississippi', MO: 'missouri',
  MT: 'montana', NE: 'nebraska', NV: 'nevada', NH: 'new hampshire', NJ: 'new jersey',
  NM: 'new mexico', NY: 'new york', NC: 'north carolina', ND: 'north dakota', OH: 'ohio',
  OK: 'oklahoma', OR: 'oregon', PA: 'pennsylvania', RI: 'rhode island', SC: 'south carolina',
  SD: 'south dakota', TN: 'tennessee', TX: 'texas', UT: 'utah', VT: 'vermont',
  VA: 'virginia', WA: 'washington', WV: 'west virginia', WI: 'wisconsin', WY: 'wyoming',
  DC: 'district of columbia',
};

const US_STATE_NAME_TO_ABBR: Record<string, string> = Object.fromEntries(
  Object.entries(US_STATE_ABBR_TO_NAME).map(([abbr, name]) => [name, abbr])
);

function extractUsZipCode(text: string): string | null {
  const match = text.match(/\b(\d{5})(?:-\d{4})?\b/);
  return match ? match[1] : null;
}

/**
 * Looks up a city name or 5-digit US ZIP code against the built-in offline PNW directory.
 */
export function lookupLocalCityOrZip(
  query: string
): { lat: number; lon: number; label: string; matchedBy: 'LOCAL_ZIP' | 'LOCAL_CITY' } | null {
  const trimmed = (query || '').trim();
  if (!trimmed) return null;

  const zip = extractUsZipCode(trimmed);
  if (zip) {
    const zipEntry = PNW_CITY_AND_ZIP_DIRECTORY.find((e) => e.zips.includes(zip));
    if (zipEntry) {
      const displayLabel = /^\d{5}(?:-\d{4})?$/.test(trimmed)
        ? `${zipEntry.label} (${zip})`
        : trimmed;
      return {
        lat: zipEntry.lat,
        lon: zipEntry.lon,
        label: displayLabel,
        matchedBy: 'LOCAL_ZIP',
      };
    }
  }

  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ');
  // Extract optional trailing state abbreviation (e.g. "Portland, OR" or "Seattle WA")
  const stateMatch = normalized.match(/(?:,\s*|\s+)([a-z]{2})$/);
  const requestedState =
    stateMatch && US_STATE_ABBR_TO_NAME[stateMatch[1].toUpperCase()]
      ? stateMatch[1].toUpperCase()
      : null;
  const cityPart = requestedState
    ? normalized.slice(0, normalized.length - stateMatch![0].length).trim()
    : normalized;

  // Exact city / alias match first
  for (const entry of PNW_CITY_AND_ZIP_DIRECTORY) {
    if (requestedState && entry.state !== requestedState) continue;
    const candidates = [entry.city, ...(entry.aliases || [])];
    if (candidates.includes(cityPart)) {
      return {
        lat: entry.lat,
        lon: entry.lon,
        label: entry.label,
        matchedBy: 'LOCAL_CITY',
      };
    }
  }

  // Substring word-boundary match for descriptive report areas like "Edmonds / South Snohomish County"
  for (const entry of PNW_CITY_AND_ZIP_DIRECTORY) {
    if (requestedState && entry.state !== requestedState) continue;
    const escaped = entry.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(normalized)) {
      return {
        lat: entry.lat,
        lon: entry.lon,
        label: trimmed,
        matchedBy: 'LOCAL_CITY',
      };
    }
  }

  // Check Puget Sound Tribal Nations, Cities, and Counties catalog for instant offline lookup
  const catalogMatch = matchPugetSoundJurisdiction(trimmed);
  if (catalogMatch) {
    return {
      lat: catalogMatch.lat,
      lon: catalogMatch.lon,
      label: `${catalogMatch.name}, WA`,
      matchedBy: 'LOCAL_CITY',
    };
  }

  return null;
}

export const NWS_FORECAST_USER_AGENT =
  'CascadiaEM/8.0 (Cascadia Emergency Management, LLC; operations@cascadia-em.local)';

export const DEFAULT_FORECAST_COORDS = {
  lat: 47.8107,
  lon: -122.3774,
  locationLabel: 'Edmonds / South Snohomish County, WA',
};

export const LIFELINE_STATUS_META: Record<
  LifelineStatus,
  { label: string; shortLabel: string; symbol: string; description: string }
> = {
  GREEN: {
    label: 'Stabilized',
    shortLabel: 'GREEN · STABILIZED',
    symbol: '[OK]',
    description: 'Lifeline is operating normally or stabilized with no critical shortfalls.',
  },
  YELLOW: {
    label: 'Monitoring / Minor Impact',
    shortLabel: 'YELLOW · MONITORING',
    symbol: '[!]',
    description: 'Minor localized impacts or active advisories under watch.',
  },
  ORANGE: {
    label: 'Degraded / Significant Strain',
    shortLabel: 'ORANGE · DEGRADED',
    symbol: '[▲]',
    description: 'Significant partial disruption or degraded lifeline capacity.',
  },
  RED: {
    label: 'Critical / Disrupted',
    shortLabel: 'RED · CRITICAL',
    symbol: '[X]',
    description: 'Severe disruption impacting life safety or essential community services.',
  },
  GREY: {
    label: 'Unknown / Assessing',
    shortLabel: 'GREY · ASSESSING',
    symbol: '[?]',
    description: 'Status has not yet been confirmed; awaiting partner or field verification.',
  },
};

export function classifyWeatherIcon(shortForecast: string): WeatherIconKind {
  const text = (shortForecast || '').toLowerCase();
  if (/\b(thunder|storm|lightning|squall|tornado)\b/.test(text)) return 'STORM';
  if (/\b(snow|sleet|blizzard|ice|freezing|flurr)\b/.test(text)) return 'SNOW';
  if (/\b(rain|shower|drizzle|wet)\b/.test(text)) return 'RAIN';
  if (/\b(wind|breezy|gust|gale|blustery)\b/.test(text)) return 'WIND';
  if (/\b(fog|mist|haze|smoke)\b/.test(text)) return 'FOG';
  if (/\b(partly|mostly sunny|mostly clear|sun and clouds)\b/.test(text)) return 'PARTLY_CLOUDY';
  if (/\b(cloud|overcast)\b/.test(text)) return 'CLOUDY';
  return 'SUN';
}

export function weatherIconSymbol(icon: WeatherIconKind): string {
  switch (icon) {
    case 'SUN':
      return '☀';
    case 'PARTLY_CLOUDY':
      return '⛅';
    case 'CLOUDY':
      return '☁';
    case 'RAIN':
      return '🌧';
    case 'STORM':
      return '⛈';
    case 'SNOW':
      return '❄';
    case 'WIND':
      return '💨';
    case 'FOG':
      return '🌫';
  }
}

export function classifyAlertSeverity(eventText: string): ForecastAlertSeverity {
  const upper = (eventText || '').toUpperCase();
  if (upper.includes('WARNING') || upper.includes('EMERGENCY')) return 'WARNING';
  if (upper.includes('WATCH')) return 'WATCH';
  if (upper.includes('ADVISORY')) return 'ADVISORY';
  return 'STATEMENT';
}

export interface RawNwsPeriod {
  name?: string;
  startTime?: string;
  endTime?: string;
  isDaytime?: boolean;
  temperature?: number;
  windSpeed?: string;
  windDirection?: string;
  shortForecast?: string;
  probabilityOfPrecipitation?: { value?: number | null } | null;
}

export interface RawNwsAlertFeature {
  properties?: {
    event?: string;
    headline?: string;
    onset?: string;
    effective?: string;
    expires?: string;
    ends?: string;
  };
}

function toLocalDateKey(iso: string): string {
  // Preserve the local calendar date from NWS offset-aware ISO timestamps (e.g. -08:00)
  // so Pacific evening "Tonight / Saturday Night" periods stay on the same local day.
  const localMatch = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  if (localMatch) return localMatch[1];
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso.slice(0, 10);
  return new Date(parsed).toISOString().slice(0, 10);
}

function alertOverlapsDateKey(alert: SevenDayForecastAlert, dateKey: string): boolean {
  const onsetKey = alert.onset ? toLocalDateKey(alert.onset) : dateKey;
  const expiresKey = alert.expires ? toLocalDateKey(alert.expires) : onsetKey;
  if (/^\d{4}-\d{2}-\d{2}$/.test(onsetKey) && /^\d{4}-\d{2}-\d{2}$/.test(expiresKey)) {
    return onsetKey <= dateKey && expiresKey >= dateKey;
  }

  const dayStartMs = Date.parse(`${dateKey}T00:00:00.000Z`);
  const dayEndMs = Date.parse(`${dateKey}T23:59:59.999Z`);
  if (!Number.isFinite(dayStartMs) || !Number.isFinite(dayEndMs)) return false;

  const onsetMs = alert.onset ? Date.parse(alert.onset) : dayStartMs;
  const expiresMs = alert.expires ? Date.parse(alert.expires) : onsetMs + 12 * 3600 * 1000;
  if (!Number.isFinite(onsetMs) || !Number.isFinite(expiresMs)) return false;

  return onsetMs <= dayEndMs && expiresMs >= dayStartMs;
}

/**
 * Merges NWS 12-hour forecast periods and active NWS alerts into a structured 7-day forecast,
 * automatically flagging every day that overlaps an active Warning, Watch, or Advisory.
 */
export function mergeNwsPeriodsAndAlertsIntoSevenDays(
  periods: ReadonlyArray<RawNwsPeriod>,
  alertFeatures: ReadonlyArray<RawNwsAlertFeature>
): SevenDayForecastDay[] {
  const parsedAlerts: SevenDayForecastAlert[] = alertFeatures
    .map((f) => f.properties)
    .filter((p): p is NonNullable<RawNwsAlertFeature['properties']> => Boolean(p?.event))
    .map((p) => ({
      event: String(p.event),
      severity: classifyAlertSeverity(String(p.event)),
      headline: String(p.headline || p.event),
      onset: p.onset || p.effective,
      expires: p.expires || p.ends,
    }));

  const byDate = new Map<
    string,
    {
      dayLabel: string;
      dateIso: string;
      shortForecast: string;
      highTempF: number | null;
      lowTempF: number | null;
      windSpeed: string;
      windDirection: string;
      precipitationChancePct: number | null;
    }
  >();

  for (const period of periods) {
    if (!period.startTime) continue;
    const dateKey = toLocalDateKey(period.startTime);
    const existing = byDate.get(dateKey);
    const temp = typeof period.temperature === 'number' ? Math.round(period.temperature) : null;
    const precip =
      typeof period.probabilityOfPrecipitation?.value === 'number'
        ? Math.round(period.probabilityOfPrecipitation.value)
        : null;
    const isDay = period.isDaytime !== false;

    if (!existing) {
      byDate.set(dateKey, {
        dayLabel: (period.name || dateKey).replace(/\s+Night$/i, ''),
        dateIso: dateKey,
        shortForecast: period.shortForecast || 'Conditions unavailable',
        highTempF: isDay ? temp : null,
        lowTempF: !isDay ? temp : null,
        windSpeed: period.windSpeed || 'Calm',
        windDirection: period.windDirection || 'VRB',
        precipitationChancePct: precip,
      });
    } else {
      if (isDay) {
        if (temp !== null) {
          existing.highTempF =
            existing.highTempF === null ? temp : Math.max(existing.highTempF, temp);
        }
        if (period.shortForecast) existing.shortForecast = period.shortForecast;
        if (period.windSpeed) existing.windSpeed = period.windSpeed;
        if (period.windDirection) existing.windDirection = period.windDirection;
        if (period.name) existing.dayLabel = period.name.replace(/\s+Night$/i, '');
      } else if (temp !== null) {
        existing.lowTempF =
          existing.lowTempF === null ? temp : Math.min(existing.lowTempF, temp);
      }
      if (precip !== null) {
        existing.precipitationChancePct =
          existing.precipitationChancePct === null
            ? precip
            : Math.max(existing.precipitationChancePct, precip);
      }
    }

    if (byDate.size >= 7 && !isDay) {
      // Continue only if populating lowTemp for the 7th day
    }
  }

  const days: SevenDayForecastDay[] = [];
  for (const [dateKey, entry] of Array.from(byDate.entries()).slice(0, 7)) {
    const matchedAlerts = parsedAlerts.filter((a) => alertOverlapsDateKey(a, dateKey));
    const textImpliesAlert = /\b(warning|watch|advisory|hazardous|severe|flood|gale)\b/i.test(
      entry.shortForecast
    );
    if (matchedAlerts.length === 0 && textImpliesAlert) {
      matchedAlerts.push({
        event: 'Weather Advisory Noted in Forecast',
        severity: classifyAlertSeverity(entry.shortForecast),
        headline: entry.shortForecast,
      });
    }

    days.push({
      id: `day-${dateKey}`,
      dayLabel: entry.dayLabel,
      dateIso: entry.dateIso,
      shortForecast: entry.shortForecast,
      icon: classifyWeatherIcon(entry.shortForecast),
      highTempF: entry.highTempF,
      lowTempF: entry.lowTempF,
      windSpeed: entry.windSpeed,
      windDirection: entry.windDirection,
      precipitationChancePct: entry.precipitationChancePct,
      alerts: matchedAlerts,
      hasAlert: matchedAlerts.length > 0,
    });
  }

  return days;
}

/**
 * Deterministic PNW fallback 7-day forecast when offline or api.weather.gov is unavailable.
 */
export function createFallbackSevenDayForecast(
  locationLabel = DEFAULT_FORECAST_COORDS.locationLabel,
  isExerciseMode = false,
  baseDate = new Date(),
  coords?: { lat?: number; lon?: number },
  fallbackReason?: string
): SevenDayForecastState {
  const templates: Array<{
    shortForecast: string;
    icon: WeatherIconKind;
    high: number;
    low: number;
    windSpeed: string;
    windDirection: string;
    precip: number;
    alert?: SevenDayForecastAlert;
  }> = [
    {
      shortForecast: 'Showers and breezy',
      icon: 'RAIN',
      high: 48,
      low: 39,
      windSpeed: '14 to 22 mph',
      windDirection: 'S',
      precip: 75,
      alert: {
        event: isExerciseMode ? '[EXERCISE] Wind Advisory' : 'Wind Advisory (Monitor)',
        severity: 'ADVISORY',
        headline: isExerciseMode
          ? `[EXERCISE] Simulated gusty southerly winds across ${locationLabel}.`
          : `Local Fallback (Not Live NWS) — refresh live NWS feed when online to verify active alerts for ${locationLabel}.`,
      },
    },
    {
      shortForecast: 'Mostly cloudy, light rain',
      icon: 'RAIN',
      high: 47,
      low: 38,
      windSpeed: '8 to 14 mph',
      windDirection: 'SSW',
      precip: 60,
    },
    {
      shortForecast: 'Partly sunny, patchy morning fog',
      icon: 'PARTLY_CLOUDY',
      high: 49,
      low: 36,
      windSpeed: '5 to 9 mph',
      windDirection: 'SE',
      precip: 20,
    },
    {
      shortForecast: 'Cloudy with afternoon showers',
      icon: 'CLOUDY',
      high: 46,
      low: 37,
      windSpeed: '10 to 15 mph',
      windDirection: 'S',
      precip: 55,
    },
    {
      shortForecast: 'Rain likely, gusty coastal winds',
      icon: 'WIND',
      high: 45,
      low: 36,
      windSpeed: '15 to 24 mph',
      windDirection: 'SW',
      precip: 80,
    },
    {
      shortForecast: 'Scattered showers',
      icon: 'RAIN',
      high: 46,
      low: 35,
      windSpeed: '8 to 12 mph',
      windDirection: 'W',
      precip: 50,
    },
    {
      shortForecast: 'Partly cloudy and cool',
      icon: 'PARTLY_CLOUDY',
      high: 48,
      low: 35,
      windSpeed: '6 to 10 mph',
      windDirection: 'NW',
      precip: 25,
    },
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days: SevenDayForecastDay[] = templates.map((tpl, idx) => {
    const dt = new Date(baseDate.getTime() + idx * 86400000);
    const dateIso = dt.toISOString().slice(0, 10);
    const dayLabel = idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : dayNames[dt.getUTCDay()];
    const alerts = tpl.alert ? [tpl.alert] : [];
    return {
      id: `fallback-${dateIso}`,
      dayLabel,
      dateIso,
      shortForecast: tpl.shortForecast,
      icon: tpl.icon,
      highTempF: tpl.high,
      lowTempF: tpl.low,
      windSpeed: tpl.windSpeed,
      windDirection: tpl.windDirection,
      precipitationChancePct: tpl.precip,
      alerts,
      hasAlert: alerts.length > 0,
    };
  });

  const lat =
    typeof coords?.lat === 'number' && Number.isFinite(coords.lat)
      ? coords.lat
      : DEFAULT_FORECAST_COORDS.lat;
  const lon =
    typeof coords?.lon === 'number' && Number.isFinite(coords.lon)
      ? coords.lon
      : DEFAULT_FORECAST_COORDS.lon;

  return {
    locationLabel,
    lat,
    lon,
    fetchedAtIso: baseDate.toISOString(),
    sourceLabel: isExerciseMode
      ? 'Local Fallback (Exercise Baseline — Not Live NWS)'
      : 'Local Fallback (Offline / Unreachable — Not Live NWS)',
    isFallback: true,
    fallbackReason,
    days,
  };
}

export interface ResolvedForecastLocation {
  lat: number;
  lon: number;
  locationLabel: string;
  resolutionMethod:
    | 'EXPLICIT_COORDS'
    | 'LOCAL_DIRECTORY'
    | 'KNOWN_REGION'
    | 'GEOCODED'
    | 'DEFAULT';
  unresolvedQuery?: boolean;
}

function parseOptionalCoord(raw: number | string | undefined, maxAbs: number): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && Math.abs(raw) <= maxAbs ? raw : null;
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number.parseFloat(raw.trim());
    return Number.isFinite(parsed) && Math.abs(parsed) <= maxAbs ? parsed : null;
  }
  return null;
}

/**
 * Resolves an operator's City or ZIP Code input behind the scenes (local offline PNW
 * city/ZIP directory, known regions, or CORS-friendly on-demand US geocoding) for api.weather.gov.
 */
export async function resolveForecastLocation(params: {
  locationQuery?: string;
  lat?: number | string;
  lon?: number | string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}): Promise<ResolvedForecastLocation> {
  const query = (params.locationQuery || '').trim();
  const explicitLat = parseOptionalCoord(params.lat, 90);
  const explicitLon = parseOptionalCoord(params.lon, 180);

  if (explicitLat !== null && explicitLon !== null) {
    return {
      lat: explicitLat,
      lon: explicitLon,
      locationLabel: query || `${explicitLat.toFixed(4)}, ${explicitLon.toFixed(4)}`,
      resolutionMethod: 'EXPLICIT_COORDS',
    };
  }

  if (query) {
    const embedded = extractCoordinatesFromText(query);
    if (embedded) {
      return {
        lat: embedded.lat,
        lon: embedded.lon,
        locationLabel: query,
        resolutionMethod: 'EXPLICIT_COORDS',
      };
    }

    // 1. Instant local/offline PNW & regional city/ZIP directory
    const localHit = lookupLocalCityOrZip(query);
    if (localHit) {
      return {
        lat: localHit.lat,
        lon: localHit.lon,
        locationLabel: localHit.label,
        resolutionMethod: 'LOCAL_DIRECTORY',
      };
    }

    // 2. Specific county/city targets from signalMapTarget (excluding broad state-level fallbacks)
    const known = resolveKnownPlaceCoordinates(query);
    if (known && (known.hasExactCoordinates || known.zoom >= 10)) {
      return {
        lat: known.lat,
        lon: known.lon,
        locationLabel: query,
        resolutionMethod: known.hasExactCoordinates ? 'EXPLICIT_COORDS' : 'KNOWN_REGION',
      };
    }

    // 3. On-demand CORS-friendly live US geocoding (no public CORS proxies)
    const fetcher = params.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
    if (fetcher && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      // 3a. Exact 5-digit US ZIP lookup via Zippopotam (CORS-enabled simple GET)
      const usZip = extractUsZipCode(query);
      if (usZip) {
        try {
          const zipRes = await fetcher(`https://api.zippopotam.us/us/${usZip}`, {
            signal: params.signal,
          });
          if (zipRes.ok) {
            const zipJson = (await zipRes.json()) as {
              places?: Array<{
                'place name'?: string;
                'state abbreviation'?: string;
                latitude?: string;
                longitude?: string;
              }>;
            };
            const firstPlace = zipJson.places?.[0];
            const zLat = firstPlace?.latitude ? Number.parseFloat(firstPlace.latitude) : NaN;
            const zLon = firstPlace?.longitude ? Number.parseFloat(firstPlace.longitude) : NaN;
            if (Number.isFinite(zLat) && Number.isFinite(zLon)) {
              const cityState =
                firstPlace?.['place name'] && firstPlace?.['state abbreviation']
                  ? `${firstPlace['place name']}, ${firstPlace['state abbreviation']} (${usZip})`
                  : query;
              return {
                lat: zLat,
                lon: zLon,
                locationLabel: cityState,
                resolutionMethod: 'GEOCODED',
              };
            }
          }
        } catch {
          // Fall through to Open-Meteo / Nominatim
        }
      }

      // 3b. Open-Meteo US city geocoding (CORS-enabled simple GET)
      try {
        const cleaned = query.replace(/\([^)]*\)/g, '').trim();
        const stateMatch = cleaned.match(/(?:,\s*|\s+)([A-Za-z]{2})$/);
        const stateAbbr =
          stateMatch && US_STATE_ABBR_TO_NAME[stateMatch[1].toUpperCase()]
            ? stateMatch[1].toUpperCase()
            : null;
        const citySearch = stateAbbr
          ? cleaned.slice(0, cleaned.length - stateMatch![0].length).trim()
          : cleaned;

        if (citySearch.length >= 2) {
          const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            citySearch
          )}&count=6&language=en&format=json&countryCode=US`;
          const omRes = await fetcher(omUrl, { signal: params.signal });
          if (omRes.ok) {
            const omJson = (await omRes.json()) as {
              results?: Array<{
                name?: string;
                admin1?: string;
                latitude?: number;
                longitude?: number;
              }>;
            };
            const results = omJson.results || [];
            const targetStateName = stateAbbr ? US_STATE_ABBR_TO_NAME[stateAbbr] : null;
            const matched =
              (targetStateName
                ? results.find(
                    (r) => (r.admin1 || '').toLowerCase() === targetStateName
                  )
                : null) || results[0];
            if (
              matched &&
              typeof matched.latitude === 'number' &&
              typeof matched.longitude === 'number' &&
              Number.isFinite(matched.latitude) &&
              Number.isFinite(matched.longitude)
            ) {
              const matchedStateAbbr = matched.admin1
                ? US_STATE_NAME_TO_ABBR[matched.admin1.toLowerCase()] || stateAbbr
                : stateAbbr;
              const label =
                matched.name && matchedStateAbbr
                  ? `${matched.name}, ${matchedStateAbbr}`
                  : matched.name || query;
              return {
                lat: matched.latitude,
                lon: matched.longitude,
                locationLabel: label,
                resolutionMethod: 'GEOCODED',
              };
            }
          }
        }
      } catch {
        // Fall through to Nominatim
      }

      // 3c. Nominatim US fallback
      try {
        const geocodeUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(
          query
        )}`;
        const geoRes = await fetcher(geocodeUrl, {
          headers: { Accept: 'application/json' },
          signal: params.signal,
        });
        if (geoRes.ok) {
          const rows = (await geoRes.json()) as Array<{
            lat?: string;
            lon?: string;
            display_name?: string;
          }>;
          const first = rows?.[0];
          const gLat = first?.lat ? Number.parseFloat(first.lat) : NaN;
          const gLon = first?.lon ? Number.parseFloat(first.lon) : NaN;
          if (Number.isFinite(gLat) && Number.isFinite(gLon)) {
            return {
              lat: gLat,
              lon: gLon,
              locationLabel: query,
              resolutionMethod: 'GEOCODED',
            };
          }
        }
      } catch {
        // Fall through cleanly to regional fallback or unresolved default
      }
    }

    if (known) {
      return {
        lat: known.lat,
        lon: known.lon,
        locationLabel: query,
        resolutionMethod: 'KNOWN_REGION',
      };
    }

    return {
      lat: DEFAULT_FORECAST_COORDS.lat,
      lon: DEFAULT_FORECAST_COORDS.lon,
      locationLabel: query,
      resolutionMethod: 'DEFAULT',
      unresolvedQuery: true,
    };
  }

  return {
    lat: DEFAULT_FORECAST_COORDS.lat,
    lon: DEFAULT_FORECAST_COORDS.lon,
    locationLabel: DEFAULT_FORECAST_COORDS.locationLabel,
    resolutionMethod: 'DEFAULT',
  };
}

/**
 * Operator-triggered live 7-day forecast fetch from api.weather.gov with proper User-Agent header,
 * 8s AbortController timeout, zero CORS proxies, zero setInterval loops, and graceful offline fallback.
 */
export async function fetchSevenDayForecastFromNws(params: {
  lat?: number | string;
  lon?: number | string;
  locationLabel?: string;
  locationQuery?: string;
  isExerciseMode?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<SevenDayForecastState> {
  const isExerciseMode = Boolean(params.isExerciseMode);
  const fetcher = params.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  const requestedQuery = (params.locationQuery ?? params.locationLabel ?? '').trim();

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), 8000)
      : null;

  try {
    const resolved = await resolveForecastLocation({
      locationQuery: requestedQuery,
      lat: params.lat,
      lon: params.lon,
      fetchImpl: fetcher || undefined,
      signal: controller?.signal,
    });

    const { lat, lon, locationLabel } = resolved;

    // Never silently fetch default coordinates and present them as live weather for an unresolved city/ZIP
    if (resolved.unresolvedQuery) {
      return createFallbackSevenDayForecast(
        locationLabel,
        isExerciseMode,
        new Date(),
        { lat, lon },
        `Could not resolve "${locationLabel}" to coordinates — showing local fallback instead of live NWS.`
      );
    }

    if (!fetcher || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return createFallbackSevenDayForecast(
        locationLabel,
        isExerciseMode,
        new Date(),
        { lat, lon },
        'Browser is offline — showing local fallback outlook.'
      );
    }

    const headers: Record<string, string> = {
      Accept: 'application/geo+json',
      'User-Agent': NWS_FORECAST_USER_AGENT,
    };

    const pointUrl = `https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`;
    const pointRes = await fetcher(pointUrl, { headers, signal: controller?.signal });
    if (!pointRes.ok) {
      return createFallbackSevenDayForecast(
        locationLabel,
        isExerciseMode,
        new Date(),
        { lat, lon },
        `NWS gridpoint request returned HTTP ${pointRes.status}.`
      );
    }

    const pointJson = (await pointRes.json()) as {
      properties?: {
        forecast?: string;
        relativeLocation?: { properties?: { city?: string; state?: string } };
      };
    };

    const forecastUrl = pointJson.properties?.forecast;
    if (!forecastUrl) {
      return createFallbackSevenDayForecast(
        locationLabel,
        isExerciseMode,
        new Date(),
        { lat, lon },
        'NWS gridpoint did not return a forecast endpoint.'
      );
    }

    const resolvedCity = pointJson.properties?.relativeLocation?.properties?.city;
    const resolvedState = pointJson.properties?.relativeLocation?.properties?.state;
    const nwsCityState =
      resolvedCity && resolvedState ? `${resolvedCity}, ${resolvedState}` : null;
    const enteredZipOnly = /^\d{5}(?:-\d{4})?$/.test(requestedQuery);
    const displayLocation = enteredZipOnly
      ? nwsCityState
        ? `${nwsCityState} (${requestedQuery.slice(0, 5)})`
        : locationLabel
      : locationLabel &&
          !extractCoordinatesFromText(locationLabel) &&
          locationLabel !== DEFAULT_FORECAST_COORDS.locationLabel
        ? locationLabel
        : nwsCityState || locationLabel;

    const alertsUrl = `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`;
    const [forecastRes, alertsRes] = await Promise.all([
      fetcher(forecastUrl, { headers, signal: controller?.signal }),
      fetcher(alertsUrl, { headers, signal: controller?.signal }).catch(() => null),
    ]);

    if (!forecastRes.ok) {
      return createFallbackSevenDayForecast(
        displayLocation,
        isExerciseMode,
        new Date(),
        { lat, lon },
        `NWS 7-day forecast request returned HTTP ${forecastRes.status}.`
      );
    }

    const forecastJson = (await forecastRes.json()) as {
      properties?: { periods?: RawNwsPeriod[] };
    };
    const alertsJson =
      alertsRes && alertsRes.ok
        ? ((await alertsRes.json()) as { features?: RawNwsAlertFeature[] })
        : { features: [] };

    const days = mergeNwsPeriodsAndAlertsIntoSevenDays(
      forecastJson.properties?.periods || [],
      alertsJson.features || []
    );

    if (days.length === 0) {
      return createFallbackSevenDayForecast(
        displayLocation,
        isExerciseMode,
        new Date(),
        { lat, lon },
        'NWS returned no forecast periods.'
      );
    }

    return {
      locationLabel: displayLocation,
      lat,
      lon,
      fetchedAtIso: new Date().toISOString(),
      sourceLabel: 'Live NWS (api.weather.gov)',
      isFallback: false,
      days,
    };
  } catch {
    return createFallbackSevenDayForecast(
      requestedQuery || DEFAULT_FORECAST_COORDS.locationLabel,
      isExerciseMode,
      new Date(),
      undefined,
      'Live NWS request failed or timed out — showing local fallback.'
    );
  } finally {
    if (timeoutId !== null && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
  }
}

/**
 * Builds WCAG 2.1 AA printable/preview HTML for the 8 FEMA Community Lifelines.
 */
export function buildLifelinesReportHtml(lifelines: ReadonlyArray<FemaLifelineEntry>): string {
  if (!lifelines || lifelines.length === 0) return '';

  const badgeStyle = (status: LifelineStatus): string => {
    if (status === 'RED')
      return 'background:#fee2e2;color:#7f1d1d;border:1px solid #b91c1c;';
    if (status === 'ORANGE')
      return 'background:#ffedd5;color:#7c2d12;border:1px solid #c2410c;';
    if (status === 'YELLOW')
      return 'background:#fef3c7;color:#78350f;border:1px solid #b45309;';
    if (status === 'GREEN')
      return 'background:#dcfce7;color:#14532d;border:1px solid #15803d;';
    return 'background:#e2e8f0;color:#1e293b;border:1px solid #475569;';
  };

  const rowsHtml = lifelines
    .map((item) => {
      const meta = LIFELINE_STATUS_META[item.status] || LIFELINE_STATUS_META.GREY;
      return `<tr>
        <td style="font-weight:700;">${escapeTemplateText(item.name)}</td>
        <td>
          <span style="display:inline-block;max-width:100%;box-sizing:border-box;white-space:normal;overflow-wrap:break-word;line-height:1.25;padding:2px 6px;border-radius:4px;font-size:8pt;font-weight:800;${badgeStyle(item.status)}">
            ${escapeTemplateText(meta.symbol)} ${escapeTemplateText(meta.shortLabel)}
          </span>
        </td>
        <td>${escapeTemplateText(item.deltaNote || 'No reported changes.')}</td>
      </tr>`;
    })
    .join('\n');

  return `<section aria-labelledby="lifelines-report-heading" style="margin: 14px 0; page-break-inside: avoid; break-inside: avoid; max-width: 100%; box-sizing: border-box;">
    <h2 id="lifelines-report-heading">FEMA Community Lifelines Status (8 Lifelines)</h2>
    <div class="table-wrap">
    <table>
      <caption>FEMA Community Lifelines Assessment</caption>
      <thead>
        <tr>
          <th scope="col" style="width: 26%;">Lifeline</th>
          <th scope="col" style="width: 28%;">Status</th>
          <th scope="col">Delta / Operational Note</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
    </div>
  </section>`;
}

export function weatherIconSvgMarkup(icon: WeatherIconKind, color = '#0f172a'): string {
  switch (icon) {
    case 'SUN':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#b45309;"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'PARTLY_CLOUDY':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#b45309;"><path d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M17 7l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M9 11a4 4 0 0 1 6.7-2.9" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M7 19h10a4 4 0 0 0 .5-7.9A5 5 0 0 0 8 10.5 3.5 3.5 0 0 0 7 19z" fill="#e2e8f0" stroke="#334155" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    case 'CLOUDY':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#334155;"><path d="M7 18h10a4 4 0 0 0 .5-7.9A5.5 5.5 0 0 0 7.2 9.5 3.8 3.8 0 0 0 7 18z" fill="#e2e8f0" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`;
    case 'RAIN':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#0369a1;"><path d="M6.5 14.5h11a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.1 7 3.5 3.5 0 0 0 6.5 14.5z" fill="#e0f2fe" stroke="#334155" stroke-width="1.8"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'STORM':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#b91c1c;"><path d="M6.5 13.5h11a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.1 6 3.5 3.5 0 0 0 6.5 13.5z" fill="#fee2e2" stroke="#7f1d1d" stroke-width="1.8"/><path d="M13 13.5l-2.5 4.5h2.2L11 22l4.5-5.5h-2.2l1.2-3z" fill="currentColor"/></svg>`;
    case 'SNOW':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#0369a1;"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`;
    case 'WIND':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:#b45309;"><path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12h15a2.5 2.5 0 1 1-2.5 2.5M3 16h8a2 2 0 1 1-2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'FOG':
      return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:${color};"><path d="M4 9h16M3 13h18M5 17h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
}

/**
 * Builds WCAG 2.1 AA printable/preview HTML for the 7-Day Weather Forecast:
 * - Compact 7-day icon/tile strip matching the composer (no bulky multi-row table)
 * - Expands into an Alert Callout block ONLY when an active Watch, Warning, or Advisory applies
 */
export function buildSevenDayForecastReportHtml(
  forecast: SevenDayForecastState | null,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE,
  options?: { suppressInlineAlertCallout?: boolean }
): string {
  if (!forecast || forecast.days.length === 0) return '';

  const alertDays = forecast.days.filter((d) => d.hasAlert);

  const tilesHtml = forecast.days
    .map((day) => {
      const shortDate = day.dateIso.length >= 10 ? day.dateIso.slice(5) : day.dateIso;
      const highText = day.highTempF !== null ? `${day.highTempF}°` : '--';
      const lowText = day.lowTempF !== null ? `${day.lowTempF}°` : '--';
      const windCompact = `${day.windDirection} ${day.windSpeed.replace(/\s*mph/i, '')}`.trim();
      const hasWarning = day.alerts.some((a) => a.severity === 'WARNING');
      const tileStyle = day.hasAlert
        ? hasWarning
          ? 'border:2px solid #b91c1c;background:#fef2f2;'
          : 'border:2px solid #b45309;background:#fffbeb;'
        : 'border:1px solid #cbd5e1;background:#f8fafc;';
      const alertChip = day.hasAlert
        ? `<div style="margin-top:3px;padding:1px 4px;border-radius:3px;font-size:6.75pt;font-weight:900;text-transform:uppercase;line-height:1.15;${
            hasWarning
              ? 'background:#b91c1c;color:#ffffff;'
              : 'background:#b45309;color:#ffffff;'
          }">${escapeTemplateText(day.alerts[0].severity === 'WARNING' ? '▲ WARNING' : `! ${day.alerts[0].severity}`)}</div>`
        : '';

      return `<div style="${tileStyle}border-radius:6px;padding:6px 4px;text-align:center;box-sizing:border-box;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:3px;" title="${escapeTemplateText(`${day.dayLabel} (${day.dateIso}): ${day.shortForecast} · Wind ${day.windDirection} ${day.windSpeed}`)}">
        <div style="font-size:7.75pt;font-weight:800;color:#0f172a;line-height:1.15;">${escapeTemplateText(day.dayLabel)}</div>
        <div style="font-size:6.75pt;color:#475569;line-height:1;">${escapeTemplateText(shortDate)}</div>
        <div style="margin:2px 0;">${weatherIconSvgMarkup(day.icon)}</div>
        <div style="font-size:8.25pt;font-weight:800;color:#0f172a;line-height:1.1;">${escapeTemplateText(highText)} <span style="font-weight:600;color:#475569;">/ ${escapeTemplateText(lowText)}</span></div>
        <div style="font-size:6.75pt;color:#334155;line-height:1.15;overflow-wrap:break-word;">${escapeTemplateText(windCompact)}</div>
        ${alertChip}
      </div>`;
    })
    .join('\n');

  const alertCalloutHtml =
    options?.suppressInlineAlertCallout || alertDays.length === 0
      ? ''
      : `<div role="note" aria-label="Active Weather Alerts" style="margin-top:8px;padding:8px 10px;border:1.5px solid #b45309;border-left:5px solid #b91c1c;background:#fffbeb;color:#0f172a;border-radius:6px;box-sizing:border-box;">
          <div style="font-size:8.25pt;font-weight:900;color:#78350f;text-transform:uppercase;letter-spacing:0.03em;margin-bottom:4px;">
            [WEATHER ALERT ACTIVE] ${alertDays.length} Forecast Day(s) Impacted
          </div>
          <ul style="margin:0;padding-left:16px;font-size:8.5pt;line-height:1.4;color:#111827;">
            ${alertDays
              .flatMap((day) =>
                day.alerts.map((a) => {
                  const badgeStyle =
                    a.severity === 'WARNING'
                      ? 'background:#b91c1c;color:#ffffff;'
                      : 'background:#b45309;color:#ffffff;';
                  return `<li style="margin-bottom:3px;overflow-wrap:break-word;">
                    <span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.25pt;font-weight:800;margin-right:4px;${badgeStyle}">[${escapeTemplateText(a.severity)}]</span>
                    <strong>${escapeTemplateText(day.dayLabel)} (${escapeTemplateText(day.dateIso)}) — ${escapeTemplateText(a.event)}:</strong> ${escapeTemplateText(a.headline)}
                  </li>`;
                })
              )
              .join('\n')}
          </ul>
        </div>`;

  const dataStatusBadgeHtml = forecast.isFallback
    ? `<span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:7.5pt;font-weight:800;background:#fef3c7;color:#78350f;border:1px solid #b45309;margin-right:6px;">[LOCAL FALLBACK — NOT LIVE]</span>`
    : `<span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:7.5pt;font-weight:800;background:#dcfce7;color:#14532d;border:1px solid #15803d;margin-right:6px;">[LIVE NWS]</span>`;

  return `<section aria-labelledby="forecast-7day-heading" style="margin: 14px 0; page-break-inside: avoid; break-inside: avoid; max-width: 100%; box-sizing: border-box;">
    <h2 id="forecast-7day-heading">7-Day Weather Forecast — ${escapeTemplateText(forecast.locationLabel)}</h2>
    <p style="margin:0 0 6px 0;font-size:8pt;color:#334155;overflow-wrap:break-word;line-height:1.5;">
      ${dataStatusBadgeHtml}<strong>Location:</strong> ${escapeTemplateText(forecast.locationLabel)} · <strong>Source:</strong> ${escapeTemplateText(forecast.sourceLabel)} · <strong>Updated:</strong> ${escapeTemplateText(
        formatReportDateTime24h(forecast.fetchedAtIso, timeZone)
      )}
    </p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:6px;max-width:100%;">
      ${tilesHtml}
    </div>
    ${alertCalloutHtml}
  </section>`;
}

export function formatLifelinesPlainText(lifelines: ReadonlyArray<FemaLifelineEntry>): string[] {
  if (!lifelines || lifelines.length === 0) return [];
  const lines = ['FEMA COMMUNITY LIFELINES (8 LIFELINES)', '-------------------------------------'];
  for (const l of lifelines) {
    const meta = LIFELINE_STATUS_META[l.status] || LIFELINE_STATUS_META.GREY;
    lines.push(`- ${l.name}: ${meta.symbol} ${meta.shortLabel} — ${l.deltaNote}`);
  }
  lines.push('');
  return lines;
}

export function formatSevenDayForecastPlainText(
  forecast: SevenDayForecastState | null,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE,
  options?: { suppressInlineAlerts?: boolean }
): string[] {
  if (!forecast || forecast.days.length === 0) return [];
  const alertDays = forecast.days.filter((d) => d.hasAlert);
  const compactStrip = forecast.days
    .map((day) => {
      const highLow = `${day.highTempF ?? '--'}F/${day.lowTempF ?? '--'}F`;
      const marker = day.hasAlert ? ' [!]' : '';
      return `${day.dayLabel}${marker} ${highLow} (${day.windDirection} ${day.windSpeed})`;
    })
    .join(' | ');

  const statusTag = forecast.isFallback ? '[LOCAL FALLBACK — NOT LIVE]' : '[LIVE NWS]';

  const lines = [
    `7-DAY WEATHER FORECAST (${forecast.locationLabel}) ${statusTag}`,
    '--------------------------------------------------',
    `Status: ${statusTag} | Location: ${forecast.locationLabel} | Source: ${forecast.sourceLabel} (Updated ${formatReportDateTime24h(forecast.fetchedAtIso, timeZone)})`,
    compactStrip,
  ];

  if (!options?.suppressInlineAlerts && alertDays.length > 0) {
    lines.push('ACTIVE WEATHER ALERTS:');
    for (const day of alertDays) {
      for (const a of day.alerts) {
        lines.push(`- [${a.severity}] ${day.dayLabel} (${day.dateIso}) — ${a.event}: ${a.headline}`);
      }
    }
  }
  lines.push('');
  return lines;
}
