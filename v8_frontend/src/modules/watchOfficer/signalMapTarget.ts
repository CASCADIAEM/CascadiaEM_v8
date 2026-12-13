import {
  formatCoordinates,
  projectLonForMode,
  toPacificLon,
  toStandardLon,
  type MapCoordinateMode,
} from '../GisModule/utils/gisGeoUtils';
import { publishEocBroadcast } from '../GisModule/utils/eocBroadcastChannel';
import type { HazardSignal, HazardSource } from './types';

export type MapLayerHint =
  | 'usgs'
  | 'tsunami'
  | 'weatherAlerts'
  | 'wildfire'
  | 'floodGauges'
  | 'volcanoes';

export interface SignalMapFlyToTarget {
  signalId: string;
  title: string;
  source: HazardSource;
  lat: number;
  /** Standard WGS84 longitude (-180..180) */
  lon: number;
  /** Pacific-centered longitude (0..360) for Cascadia/Pacific 180° map continuity */
  pacificLon: number;
  zoom: number;
  locationLabel: string;
  hasExactCoordinates: boolean;
  enableLayers: MapLayerHint[];
  requestedAt: string;
}

export const SIGNAL_MAP_FLY_TO_EVENT = 'cem:signal-map-fly-to';
const PENDING_MAP_TARGET_KEY = 'cem_v8_pending_map_fly_to_v1';
const PENDING_TARGET_MAX_AGE_MS = 60_000;

interface RegionCenterEntry {
  pattern: RegExp;
  lat: number;
  lon: number;
  zoom: number;
  label: string;
}

/**
 * Ordered from most specific (ZIP/city/county) to broadest (state/region)
 * so every non-coordinate threat card still flies to a sensible operational view.
 */
const REGION_FALLBACK_CENTERS: ReadonlyArray<RegionCenterEntry> = [
  // Specific local communities & ZIPs
  {
    pattern: /\b(edmonds|woodway|shoreline|mountlake\s+terrace|lynnwood|98020|98026|98036|98037)\b/i,
    lat: 47.8107,
    lon: -122.3774,
    zoom: 11,
    label: 'Edmonds / South Snohomish, WA',
  },
  {
    pattern: /\b(camp\s+murray|wa\s*seoc|state\s+eoc|state\s+alert\s*(?:&|and)\s*warning)\b/i,
    lat: 47.112,
    lon: -122.567,
    zoom: 9,
    label: 'Camp Murray / WA SEOC, WA',
  },
  {
    pattern: /\b(everett|marysville|monroe|mukilteo|arlington|snohomish\s+county|snohomish\s+dem|snohomish)\b/i,
    lat: 48.033,
    lon: -121.8339,
    zoom: 10,
    label: 'Snohomish County, WA',
  },
  {
    pattern: /\b(seattle|bellevue|kirkland|redmond|renton|kent|auburn|burien|seatac|king\s+county|kcoem)\b/i,
    lat: 47.548,
    lon: -121.9836,
    zoom: 10,
    label: 'King County / Seattle Metro, WA',
  },
  {
    pattern: /\b(tacoma|puyallup|lakewood|jblm|pierce\s+county|pierce)\b/i,
    lat: 47.175,
    lon: -122.13,
    zoom: 10,
    label: 'Pierce County / Tacoma, WA',
  },
  {
    pattern: /\b(mount\s+vernon|burlington|anacortes|sedro[- ]woolley|skagit\s+county|skagit)\b/i,
    lat: 48.481,
    lon: -121.775,
    zoom: 10,
    label: 'Skagit County, WA',
  },
  {
    pattern: /\b(bellingham|ferndale|lynden|whatcom\s+county|whatcom)\b/i,
    lat: 48.826,
    lon: -121.864,
    zoom: 10,
    label: 'Whatcom County, WA',
  },
  {
    pattern: /\b(bremerton|silverdale|bainbridge|port\s+orchard|poulsbo|kitsap\s+county|kitsap)\b/i,
    lat: 47.647,
    lon: -122.641,
    zoom: 10,
    label: 'Kitsap County, WA',
  },
  {
    pattern: /\b(olympia|lacey|tumwater|thurston\s+county|thurston)\b/i,
    lat: 46.935,
    lon: -122.831,
    zoom: 10,
    label: 'Thurston County / Olympia, WA',
  },
  {
    pattern: /\b(whidbey|camano|oak\s+harbor|island\s+county)\b/i,
    lat: 48.215,
    lon: -122.671,
    zoom: 10,
    label: 'Island County, WA',
  },
  {
    pattern: /\b(san\s+juan\s+county|san\s+juan\s+islands|friday\s+harbor)\b/i,
    lat: 48.532,
    lon: -123.017,
    zoom: 10,
    label: 'San Juan County, WA',
  },
  {
    pattern: /\b(clallam|port\s+angeles|sequim|forks|neah\s+bay|strait\s+of\s+juan\s+de\s+fuca)\b/i,
    lat: 48.097,
    lon: -123.896,
    zoom: 9,
    label: 'Clallam County / Olympic Peninsula, WA',
  },
  {
    pattern: /\b(jefferson\s+county|port\s+townsend)\b/i,
    lat: 47.768,
    lon: -123.516,
    zoom: 9,
    label: 'Jefferson County, WA',
  },
  {
    pattern: /\b(grays\s+harbor|aberdeen|westport|hoquiam|ocean\s+shores)\b/i,
    lat: 47.145,
    lon: -123.781,
    zoom: 9,
    label: 'Grays Harbor / WA Coast',
  },
  {
    pattern: /\b(pacific\s+county|long\s+beach|raymond|willapa)\b/i,
    lat: 46.557,
    lon: -123.702,
    zoom: 9,
    label: 'Pacific County / SW WA Coast',
  },
  {
    pattern: /\b(clark\s+county|vancouver,\s*wa|camas|washougal)\b/i,
    lat: 45.779,
    lon: -122.482,
    zoom: 10,
    label: 'Clark County / Vancouver, WA',
  },
  {
    pattern: /\b(cowlitz|longview|kelso)\b/i,
    lat: 46.192,
    lon: -122.681,
    zoom: 10,
    label: 'Cowlitz County, WA',
  },
  {
    pattern: /\b(spokane\s+county|spokane)\b/i,
    lat: 47.6588,
    lon: -117.426,
    zoom: 10,
    label: 'Spokane County, WA',
  },
  {
    pattern: /\b(yakima\s+county|yakima)\b/i,
    lat: 46.457,
    lon: -120.738,
    zoom: 9,
    label: 'Yakima County, WA',
  },
  {
    pattern: /\b(chelan|wenatchee|okanogan|leavenworth)\b/i,
    lat: 47.869,
    lon: -120.619,
    zoom: 9,
    label: 'North Central Washington',
  },
  {
    pattern: /\b(tri[- ]cities|kennewick|richland|pasco|benton\s+county|franklin\s+county)\b/i,
    lat: 46.2396,
    lon: -119.198,
    zoom: 10,
    label: 'Tri-Cities / South Central WA',
  },
  {
    pattern: /\b(mt\.?\s*rainier|mount\s+rainier)\b/i,
    lat: 46.8523,
    lon: -121.7603,
    zoom: 10,
    label: 'Mount Rainier, WA',
  },
  {
    pattern: /\b(mt\.?\s*st\.?\s*helens|mount\s+st\.?\s*helens)\b/i,
    lat: 46.1914,
    lon: -122.1956,
    zoom: 10,
    label: 'Mount St. Helens, WA',
  },
  {
    pattern: /\b(mt\.?\s*baker|mount\s+baker)\b/i,
    lat: 48.7767,
    lon: -121.8144,
    zoom: 10,
    label: 'Mount Baker, WA',
  },
  // Sub-regions and adjacent states / provinces / Pacific Rim
  {
    pattern: /\b(puget\s+sound|salish\s+sea|nws\s+seattle)\b/i,
    lat: 47.6062,
    lon: -122.3321,
    zoom: 9,
    label: 'Puget Sound, WA',
  },
  {
    pattern: /\b(olympic\s+peninsula|western\s+wa(?:shington)?|wa(?:shington)?\s+coast|coastal\s+wa)\b/i,
    lat: 47.55,
    lon: -123.55,
    zoom: 8,
    label: 'Western Washington & Coast',
  },
  {
    pattern: /\b(eastern\s+wa(?:shington)?|columbia\s+basin)\b/i,
    lat: 47.2,
    lon: -118.9,
    zoom: 8,
    label: 'Eastern Washington',
  },
  {
    pattern: /\b(portland|multnomah|oregon\s+coast|astoria|salem|eugene|oregon|\bor\b)\b/i,
    lat: 44.8,
    lon: -121.8,
    zoom: 7,
    label: 'Oregon / Cascadia South',
  },
  {
    pattern: /\b(british\s+columbia|vancouver\s+island|victoria,\s*bc|fraser\s+valley|\bbc\b)\b/i,
    lat: 49.25,
    lon: -123.1,
    zoom: 8,
    label: 'British Columbia / Salish Sea',
  },
  {
    pattern: /\b(idaho|coeur\s+d'?alene|boise|lewiston)\b/i,
    lat: 46.5,
    lon: -116.5,
    zoom: 7,
    label: 'Idaho / Inland Northwest',
  },
  {
    pattern: /\b(alaska|aleutian|adak|anchorage|kodiak|sitka)\b/i,
    lat: 57.5,
    lon: -152.0,
    zoom: 5,
    label: 'Alaska / Aleutian Region',
  },
  {
    pattern: /\b(california|mendocino|eureka|humboldt|san\s+francisco)\b/i,
    lat: 40.8,
    lon: -124.16,
    zoom: 7,
    label: 'Northern California Coast',
  },
  {
    pattern: /\b(hawaii|oahu|maui|honolulu)\b/i,
    lat: 20.5,
    lon: -157.5,
    zoom: 6,
    label: 'Hawaii / Central Pacific',
  },
  {
    pattern: /\b(japan|honshu|hokkaido|kuril|kamchatka)\b/i,
    lat: 38.5,
    lon: 142.5,
    zoom: 5,
    label: 'Western Pacific / Japan-Kuril Arc',
  },
  {
    pattern: /\b(fiji|tonga|kermadec|vanuatu|new\s+zealand)\b/i,
    lat: -20.0,
    lon: -176.0,
    zoom: 5,
    label: 'South Pacific / Tonga-Fiji Arc',
  },
  {
    pattern: /\b(washington\s+state|wa\s+emd|washington|\bwa\b)\b/i,
    lat: 47.35,
    lon: -120.74,
    zoom: 7,
    label: 'Washington State',
  },
  {
    pattern: /\b(pacific\s+northwest|cascadia|pnw|wa\s*\/\s*or)\b/i,
    lat: 46.85,
    lon: -121.8,
    zoom: 7,
    label: 'Pacific Northwest (WA / OR)',
  },
];

/**
 * Extracts explicit decimal-degree coordinates from signal text when numeric lat/lon
 * fields were not separately populated (e.g., "47.810°N, 122.410°W" or "47.81, -122.41").
 */
export function extractCoordinatesFromText(
  text: string
): { lat: number; lon: number } | null {
  if (!text) return null;

  // Pattern 1: Cardinal hemisphere degrees (e.g., 47.810°N, 122.410°W or 47.81 N 122.41 W)
  const hemiMatch = text.match(
    /\b(\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])\s*[,;/\s]+\s*(\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])\b/i
  );
  if (hemiMatch) {
    const rawLat = Number.parseFloat(hemiMatch[1]);
    const rawLon = Number.parseFloat(hemiMatch[3]);
    if (Number.isFinite(rawLat) && Number.isFinite(rawLon) && rawLat <= 90 && rawLon <= 180) {
      const lat = hemiMatch[2].toUpperCase() === 'S' ? -rawLat : rawLat;
      const lon = hemiMatch[4].toUpperCase() === 'W' ? -rawLon : rawLon;
      return { lat, lon };
    }
  }

  // Pattern 2: Signed decimal pair with at least one decimal place (e.g., 47.810, -122.410)
  const signedMatch = text.match(
    /(?:^|[^\d-])(-?\d{1,2}\.\d{2,})\s*,\s*(-?\d{1,3}\.\d{2,})(?:[^\d]|$)/
  );
  if (signedMatch) {
    const lat = Number.parseFloat(signedMatch[1]);
    const lon = Number.parseFloat(signedMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180
    ) {
      return { lat, lon };
    }
  }

  return null;
}

/**
 * Resolves explicit decimal/hemisphere coordinates or a known PNW/Cascadia/US
 * jurisdiction, city, county, or ZIP string to standard WGS84 coordinates.
 */
export function resolveKnownPlaceCoordinates(
  query: string
): { lat: number; lon: number; label: string; zoom: number; hasExactCoordinates: boolean } | null {
  const trimmed = (query || '').trim();
  if (!trimmed) return null;

  const extracted = extractCoordinatesFromText(trimmed);
  if (extracted) {
    return {
      lat: extracted.lat,
      lon: extracted.lon,
      label: trimmed,
      zoom: 12,
      hasExactCoordinates: true,
    };
  }

  for (const entry of REGION_FALLBACK_CENTERS) {
    if (entry.pattern.test(trimmed)) {
      return {
        lat: entry.lat,
        lon: entry.lon,
        label: trimmed,
        zoom: entry.zoom,
        hasExactCoordinates: false,
      };
    }
  }

  return null;
}

/**
 * Returns the longitude for a resolved fly-to target in the requested coordinate mode
 * (Pacific 180° 0..360 vs Local Web Mercator -180..180).
 */
export function getTargetLonForMode(
  target: SignalMapFlyToTarget,
  mode: MapCoordinateMode
): number {
  return projectLonForMode(target.lon, mode);
}

function inferMapLayerHints(signal: HazardSignal): MapLayerHint[] {
  if (signal.tsunamiFlag) return ['tsunami', 'usgs'];
  if (signal.source === 'USGS' || signal.detectedAgency === 'USGS') return ['usgs'];
  if (signal.source === 'NIFC_WILDFIRE') return ['wildfire'];
  if (
    signal.source === 'NWS_NOAA' ||
    signal.detectedAgency === 'NWS/NOAA' ||
    /\b(flood|wind|storm|weather|rain|snow|coastal)\b/i.test(signal.title)
  ) {
    return ['weatherAlerts', 'floodGauges'];
  }
  return ['weatherAlerts', 'usgs'];
}

/**
 * Resolves a map fly-to target for ANY Watch Center threat card.
 * Uses exact coordinates (numeric or extracted from text, with Pacific 180° normalization)
 * when available, and falls back to the best matching county/city/region view otherwise.
 */
export function resolveSignalMapTarget(signal: HazardSignal): SignalMapFlyToTarget {
  const enableLayers = inferMapLayerHints(signal);
  const requestedAt = new Date().toISOString();

  const explicitCoords =
    typeof signal.lat === 'number' &&
    typeof signal.lon === 'number' &&
    Number.isFinite(signal.lat) &&
    Number.isFinite(signal.lon)
      ? { lat: signal.lat, lon: signal.lon }
      : extractCoordinatesFromText(
          `${signal.extractedLocation || ''} ${signal.region || ''} ${signal.summary || ''} ${
            signal.title || ''
          }`
        );

  if (explicitCoords) {
    const stdLon = toStandardLon(explicitCoords.lon);
    const pacificLon = toPacificLon(stdLon);
    const isPnwArea =
      explicitCoords.lat >= 44 && explicitCoords.lat <= 51 && stdLon >= -127 && stdLon <= -115;
    const zoom = signal.tsunamiFlag
      ? isPnwArea
        ? 7
        : 5
      : isPnwArea
        ? (signal.magnitude ?? 0) >= 5.5
          ? 9
          : 10
        : 6;
    const coordStr = formatCoordinates(explicitCoords.lat, stdLon);
    const placePrefix = (signal.extractedLocation || signal.region || '').trim();
    const locationLabel = placePrefix ? `${placePrefix} (${coordStr})` : coordStr;

    return {
      signalId: signal.id,
      title: signal.title,
      source: signal.source,
      lat: explicitCoords.lat,
      lon: stdLon,
      pacificLon,
      zoom,
      locationLabel,
      hasExactCoordinates: true,
      enableLayers,
      requestedAt,
    };
  }

  const haystack = `${signal.extractedLocation || ''} ${signal.region || ''} ${signal.title || ''} ${
    signal.summary || ''
  }`;
  const matched = REGION_FALLBACK_CENTERS.find((entry) => entry.pattern.test(haystack));
  const fallback = matched ?? {
    lat: 47.6062,
    lon: -122.3321,
    zoom: 8,
    label: 'Puget Sound, WA',
  };

  return {
    signalId: signal.id,
    title: signal.title,
    source: signal.source,
    lat: fallback.lat,
    lon: fallback.lon,
    pacificLon: toPacificLon(fallback.lon),
    zoom: fallback.zoom,
    locationLabel: fallback.label,
    hasExactCoordinates: false,
    enableLayers,
    requestedAt,
  };
}

export function describeSignalMapFlyTo(target: SignalMapFlyToTarget): {
  title: string;
  ariaLabel: string;
} {
  if (target.hasExactCoordinates) {
    return {
      title: `Fly to ${target.locationLabel} on Regional Hazard Map`,
      ariaLabel: `Fly to ${target.locationLabel} on Regional Hazard Map for ${target.title}`,
    };
  }
  return {
    title: `Fly to ${target.locationLabel} region view on Regional Hazard Map`,
    ariaLabel: `Fly to ${target.locationLabel} region view on Regional Hazard Map for ${target.title}`,
  };
}

export function requestSignalMapFlyTo(signal: HazardSignal): SignalMapFlyToTarget {
  const target = resolveSignalMapTarget(signal);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage?.setItem(PENDING_MAP_TARGET_KEY, JSON.stringify(target));
    } catch {
      // Ignore storage quota or restricted storage contexts
    }
    window.dispatchEvent(
      new CustomEvent<SignalMapFlyToTarget>(SIGNAL_MAP_FLY_TO_EVENT, { detail: target })
    );
  }
  publishEocBroadcast({ type: 'SIGNAL_MAP_FLY_TO', target });
  return target;
}

export function consumePendingSignalMapFlyTo(): SignalMapFlyToTarget | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(PENDING_MAP_TARGET_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_MAP_TARGET_KEY);
    const parsed = JSON.parse(raw) as SignalMapFlyToTarget;
    const ageMs = Date.now() - Date.parse(parsed.requestedAt || '');
    if (Number.isFinite(ageMs) && ageMs > PENDING_TARGET_MAX_AGE_MS) {
      return null;
    }
    if (typeof parsed.lat !== 'number' || typeof parsed.pacificLon !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
