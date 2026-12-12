import { useEffect, useState } from 'react';

export type JurisdictionScopeId =
  | 'MUNICIPAL_EDMONDS_SHORELINE'
  | 'COUNTY_SNOHOMISH_KING'
  | 'REGIONAL_PUGET_CASCADIA';

export type ResponseOverlayId =
  | 'SEARCH_GRIDS_SECTORS'
  | 'HYDRANTS_WATER'
  | 'STAGING_INFRASTRUCTURE'
  | 'HAZARD_POLYGONS'
  | 'MGRS_USNG_GRID';

export type LocalMapAssetKind =
  | 'MBTILES_LOCAL'
  | 'KML_GEOJSON_LAYER'
  | 'TREX_MGRS_TOPO'
  | 'PDF_IMAGE_MAP';

export interface JurisdictionBounds {
  id: JurisdictionScopeId;
  label: string;
  scopeType: 'Municipal' | 'County' | 'Regional';
  description: string;
  mgrsZoneLabel: string;
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface LocalVectorFeature {
  id: string;
  name: string;
  geometryType: 'Point' | 'LineString' | 'Polygon';
  /** Coordinates stored as [lon, lat] pairs */
  coordinates: Array<[number, number]>;
  category?: 'HYDRANT' | 'STAGING' | 'SECTOR' | 'HAZARD' | 'CUSTOM';
  color?: string;
}

export interface LocalMapLibraryItem {
  id: string;
  name: string;
  kind: LocalMapAssetKind;
  jurisdictionId: JurisdictionScopeId;
  fileName?: string;
  mimeType?: string;
  /** Optional local tile template (e.g. http://127.0.0.1:5001/api/v1/maps/mbtiles/<id>/{z}/{x}/{y}.png) */
  tileUrlTemplate?: string;
  /** Optional geographic bounds [minLon, minLat, maxLon, maxLat] for MBTiles / KMZ framing */
  bounds?: [number, number, number, number] | null;
  minZoom?: number;
  maxZoom?: number;
  /** Optional data URL for local PNG/JPG/WebP/SVG/PDF map exports (including T.REX / MGRS exports) */
  imageDataUrl?: string | null;
  /** Parsed local KML/GeoJSON vector geometries */
  vectorFeatures?: LocalVectorFeature[];
  sourceAttribution: string;
  addedAt: string;
  isBuiltIn?: boolean;
}

export interface ResponseOverlaySpec {
  id: ResponseOverlayId;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
}

export const JURISDICTION_PRESETS: JurisdictionBounds[] = [
  {
    id: 'MUNICIPAL_EDMONDS_SHORELINE',
    label: 'Municipal — Edmonds / Shoreline / South Snohomish',
    scopeType: 'Municipal',
    description: 'City & fire-district response bounds covering Edmonds, Shoreline, Lynnwood, and Mountlake Terrace.',
    mgrsZoneLabel: '10T ET',
    minLat: 47.73,
    maxLat: 47.87,
    minLon: -122.43,
    maxLon: -122.27,
  },
  {
    id: 'COUNTY_SNOHOMISH_KING',
    label: 'County — Snohomish & King County Corridor',
    scopeType: 'County',
    description: 'County-level operational picture from Everett through Seattle, Bellevue, Tacoma, and Eastside corridors.',
    mgrsZoneLabel: '10T ET / EU',
    minLat: 47.18,
    maxLat: 48.18,
    minLon: -122.58,
    maxLon: -121.45,
  },
  {
    id: 'REGIONAL_PUGET_CASCADIA',
    label: 'Regional — Washington & Cascadia Priority Zone',
    scopeType: 'Regional',
    description: 'Full Washington State + 75-mile OR/ID/BC border region for state, tribal, and interagency coordination.',
    mgrsZoneLabel: '10T / 11T',
    minLat: 45.45,
    maxLat: 49.35,
    minLon: -124.85,
    maxLon: -116.7,
  },
];

export const RESPONSE_OVERLAY_SPECS: ResponseOverlaySpec[] = [
  {
    id: 'SEARCH_GRIDS_SECTORS',
    label: 'Search Grids / Sectors',
    shortLabel: 'Search Grids',
    description: 'Alpha-numeric field search & damage-assessment sectors (A1–C3) inside the active jurisdiction bounds.',
    accentColor: '#0284c7',
  },
  {
    id: 'HYDRANTS_WATER',
    label: 'Hydrants & Water Supply',
    shortLabel: 'Hydrants',
    description: 'Municipal hydrant points, drafting sites, and water reservoir references.',
    accentColor: '#dc2626',
  },
  {
    id: 'STAGING_INFRASTRUCTURE',
    label: 'Staging & Infrastructure',
    shortLabel: 'Staging / Infra',
    description: 'EOC, ICP, Staging Yards, Shelters, Hospitals, and Emergency Repeater hubs.',
    accentColor: '#d97706',
  },
  {
    id: 'HAZARD_POLYGONS',
    label: 'Hazard & Local Polygons',
    shortLabel: 'Hazard Polygons',
    description: 'Active NWS hazard polygons and imported local KML/GeoJSON operational boundaries.',
    accentColor: '#9333ea',
  },
  {
    id: 'MGRS_USNG_GRID',
    label: 'MGRS / USNG Grid (T.REX Topo)',
    shortLabel: 'MGRS / USNG',
    description: 'Civilian USNG / MGRS reference gridlines and zone identifiers for field navigation and T.REX exports.',
    accentColor: '#0f766e',
  },
];

/** Built-in zero-cost local response reference points (hydrants & staging/infrastructure) */
export const LOCAL_RESPONSE_FEATURES: Record<
  'HYDRANTS_WATER' | 'STAGING_INFRASTRUCTURE',
  Array<{ name: string; code: string; lat: number; lon: number }>
> = {
  HYDRANTS_WATER: [
    { name: 'Hydrant H-101 (Edmonds Bowl)', code: 'H-101', lat: 47.8108, lon: -122.3775 },
    { name: 'Hydrant H-104 (Hwy 99 & 220th)', code: 'H-104', lat: 47.7991, lon: -122.3338 },
    { name: 'Hydrant H-202 (Shoreline 185th)', code: 'H-202', lat: 47.7634, lon: -122.3452 },
    { name: 'Hydrant H-209 (Aurora & 155th)', code: 'H-209', lat: 47.7412, lon: -122.3455 },
    { name: 'Water Reservoir R-1 (Esperance)', code: 'RES-1', lat: 47.7896, lon: -122.3568 },
    { name: 'Everett Port Drafting Point', code: 'DRF-1', lat: 47.9792, lon: -122.2225 },
    { name: 'Seattle SPU Cedar Supply Valve', code: 'WTR-S', lat: 47.552, lon: -122.285 },
    { name: 'Tacoma Tideflats Main Hydrant', code: 'H-TAC', lat: 47.265, lon: -122.412 },
  ],
  STAGING_INFRASTRUCTURE: [
    { name: 'South Snohomish EOC / Watch Center', code: 'EOC', lat: 47.8107, lon: -122.3774 },
    { name: 'North Logistics Staging Yard', code: 'STG-N', lat: 47.8285, lon: -122.315 },
    { name: 'Shoreline Community Shelter Hub', code: 'SHL-1', lat: 47.756, lon: -122.341 },
    { name: 'Swedish Edmonds Medical Center', code: 'HOSP', lat: 47.8035, lon: -122.3365 },
    { name: 'Harborview Regional Trauma Center', code: 'HMC', lat: 47.6042, lon: -122.3241 },
    { name: 'Providence Everett Regional Medical', code: 'PRMC', lat: 47.9974, lon: -122.2089 },
    { name: 'WA SEOC Camp Murray', code: 'SEOC', lat: 47.1155, lon: -122.5625 },
    { name: 'Primary UHF/VHF Repeater (WQZX896)', code: 'COM-1', lat: 47.782, lon: -122.318 },
  ],
};

export const BUILT_IN_LOCAL_MAPS: LocalMapLibraryItem[] = [
  {
    id: 'builtin-pnw-local-topo',
    name: 'Local PNW Geographic & Topo Base (Offline-Safe)',
    kind: 'MBTILES_LOCAL',
    jurisdictionId: 'MUNICIPAL_EDMONDS_SHORELINE',
    tileUrlTemplate: '/maps/tiles/{z}/{x}/{y}.png',
    sourceAttribution: 'Local EOC Map Library (Zero-Cost Topo / Vector Fallback)',
    addedAt: '2026-12-10T00:00:00.000Z',
    isBuiltIn: true,
  },
  {
    id: 'builtin-trex-mgrs-10t',
    name: 'T.REX / MGRS 10T Topographic Grid Reference',
    kind: 'TREX_MGRS_TOPO',
    jurisdictionId: 'COUNTY_SNOHOMISH_KING',
    sourceAttribution: 'Local T.REX / USNG 10T Reference Base',
    addedAt: '2026-12-10T00:00:00.000Z',
    isBuiltIn: true,
  },
  {
    id: 'builtin-regional-cascadia',
    name: 'Cascadia Regional Interagency Base Map (WA + 75-mi Buffer)',
    kind: 'MBTILES_LOCAL',
    jurisdictionId: 'REGIONAL_PUGET_CASCADIA',
    sourceAttribution: 'Cascadia EM Regional Local Map Library',
    addedAt: '2026-12-10T00:00:00.000Z',
    isBuiltIn: true,
  },
];

const STORAGE_KEY = 'cem_v8_local_map_library_items';
const CHANGE_EVENT = 'cem:local-map-library-changed';

export function computeVectorFeaturesBounds(
  features: LocalVectorFeature[]
): [number, number, number, number] | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const feat of features) {
    for (const [lon, lat] of feat.coordinates) {
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }

  if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) return null;
  return [minLon, minLat, maxLon, maxLat];
}

export function getJurisdictionBounds(id: JurisdictionScopeId): JurisdictionBounds {
  return JURISDICTION_PRESETS.find((j) => j.id === id) || JURISDICTION_PRESETS[0];
}

/**
 * Zero-dependency GeoJSON parser extracting Point, LineString, and Polygon/MultiPolygon
 * geometries into LocalVectorFeature entries for offline report map rendering.
 */
export function parseLocalGeoJson(rawText: string, defaultName = 'Imported GeoJSON'): LocalVectorFeature[] {
  const parsed = JSON.parse(rawText) as any;
  const rawFeatures: any[] =
    parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features)
      ? parsed.features
      : parsed?.type === 'Feature'
        ? [parsed]
        : parsed?.type && parsed?.coordinates
          ? [{ type: 'Feature', properties: { name: defaultName }, geometry: parsed }]
          : [];

  const results: LocalVectorFeature[] = [];
  rawFeatures.forEach((feat, idx) => {
    const geom = feat?.geometry;
    if (!geom) return;
    const props = feat?.properties || {};
    const name = String(props.name || props.title || props.label || `${defaultName} #${idx + 1}`);
    const catRaw = String(props.category || props.type || '').toLowerCase();
    const category: LocalVectorFeature['category'] = catRaw.includes('hydrant')
      ? 'HYDRANT'
      : catRaw.includes('stag') || catRaw.includes('eoc') || catRaw.includes('shelter')
        ? 'STAGING'
        : catRaw.includes('sector') || catRaw.includes('grid')
          ? 'SECTOR'
          : catRaw.includes('hazard') || catRaw.includes('alert') || catRaw.includes('evac')
            ? 'HAZARD'
            : 'CUSTOM';

    if (geom.type === 'Point' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
      const lon = Number(geom.coordinates[0]);
      const lat = Number(geom.coordinates[1]);
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        results.push({ id: `gj-${idx}`, name, geometryType: 'Point', coordinates: [[lon, lat]], category });
      }
    } else if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      const coords = geom.coordinates
        .map((c: any) => [Number(c?.[0]), Number(c?.[1])] as [number, number])
        .filter(([lon, lat]: [number, number]) => Number.isFinite(lon) && Number.isFinite(lat));
      if (coords.length >= 2) {
        results.push({ id: `gj-${idx}`, name, geometryType: 'LineString', coordinates: coords, category });
      }
    } else if (geom.type === 'Polygon' && Array.isArray(geom.coordinates?.[0])) {
      const coords = geom.coordinates[0]
        .map((c: any) => [Number(c?.[0]), Number(c?.[1])] as [number, number])
        .filter(([lon, lat]: [number, number]) => Number.isFinite(lon) && Number.isFinite(lat));
      if (coords.length >= 3) {
        results.push({ id: `gj-${idx}`, name, geometryType: 'Polygon', coordinates: coords, category });
      }
    } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
      geom.coordinates.forEach((poly: any, pIdx: number) => {
        if (!Array.isArray(poly?.[0])) return;
        const coords = poly[0]
          .map((c: any) => [Number(c?.[0]), Number(c?.[1])] as [number, number])
          .filter(([lon, lat]: [number, number]) => Number.isFinite(lon) && Number.isFinite(lat));
        if (coords.length >= 3) {
          results.push({
            id: `gj-${idx}-${pIdx}`,
            name,
            geometryType: 'Polygon',
            coordinates: coords,
            category,
          });
        }
      });
    }
  });

  return results;
}

/**
 * Zero-dependency KML parser extracting Placemark Point, LineString, and Polygon coordinates
 * (works in both browser and Node/Vitest without DOMParser dependency).
 */
export function parseLocalKml(rawXml: string, defaultName = 'Imported KML'): LocalVectorFeature[] {
  const results: LocalVectorFeature[] = [];
  const placemarkRegex = /<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  const parseCoordList = (raw: string): Array<[number, number]> =>
    raw
      .trim()
      .split(/\s+/)
      .map((tuple) => {
        const parts = tuple.split(',');
        const lon = Number(parts[0]);
        const lat = Number(parts[1]);
        return [lon, lat] as [number, number];
      })
      .filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat));

  while ((match = placemarkRegex.exec(rawXml)) !== null) {
    const block = match[1];
    const nameMatch = block.match(/<name[^>]*>([\s\S]*?)<\/name>/i);
    const name = nameMatch
      ? nameMatch[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim()
      : `${defaultName} #${idx + 1}`;
    const coordMatch = block.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i);
    if (!coordMatch) continue;
    const coords = parseCoordList(coordMatch[1]);
    if (coords.length === 0) continue;

    const isPolygon = /<Polygon\b/i.test(block);
    const isLine = /<LineString\b/i.test(block);
    const geometryType: LocalVectorFeature['geometryType'] = isPolygon
      ? 'Polygon'
      : isLine || coords.length > 1
        ? 'LineString'
        : 'Point';

    results.push({
      id: `kml-${idx}`,
      name,
      geometryType,
      coordinates: geometryType === 'Point' ? [coords[0]] : coords,
      category: /hydrant/i.test(name)
        ? 'HYDRANT'
        : /staging|eoc|shelter|icp/i.test(name)
          ? 'STAGING'
          : /sector|grid/i.test(name)
            ? 'SECTOR'
            : /hazard|evac|flood|fire|tsunami/i.test(name)
              ? 'HAZARD'
              : 'CUSTOM',
    });
    idx += 1;
  }

  return results;
}

export function loadLocalMapLibrary(): LocalMapLibraryItem[] {
  if (typeof window === 'undefined') return [...BUILT_IN_LOCAL_MAPS];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...BUILT_IN_LOCAL_MAPS];
    const custom = JSON.parse(raw);
    const customList = Array.isArray(custom) ? (custom as LocalMapLibraryItem[]) : [];
    return [...BUILT_IN_LOCAL_MAPS, ...customList];
  } catch {
    return [...BUILT_IN_LOCAL_MAPS];
  }
}

export function saveLocalMapLibraryItem(item: LocalMapLibraryItem): LocalMapLibraryItem[] {
  const existingCustom = loadLocalMapLibrary().filter((i) => !i.isBuiltIn && i.id !== item.id);
  const nextCustom = [{ ...item, isBuiltIn: false }, ...existingCustom].slice(0, 16);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCustom));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    } catch {
      // Ignore storage quota restrictions
    }
  }
  return [...BUILT_IN_LOCAL_MAPS, ...nextCustom];
}

export function removeLocalMapLibraryItem(id: string): LocalMapLibraryItem[] {
  const nextCustom = loadLocalMapLibrary().filter((i) => !i.isBuiltIn && i.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCustom));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    } catch {
      // Ignore storage quota restrictions
    }
  }
  return [...BUILT_IN_LOCAL_MAPS, ...nextCustom];
}

export function useLocalMapLibrary(): LocalMapLibraryItem[] {
  const [items, setItems] = useState<LocalMapLibraryItem[]>(loadLocalMapLibrary);

  useEffect(() => {
    const sync = () => setItems(loadLocalMapLibrary());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return items;
}
