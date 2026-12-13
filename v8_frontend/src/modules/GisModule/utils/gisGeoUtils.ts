// -------------------------------------------------------------
// GIS Geo Utilities & Pacific Longitude Conversion
// -------------------------------------------------------------

export type MapCoordinateMode = 'PACIFIC_180' | 'LOCAL_WEB_MERCATOR';

/**
 * Normalizes any longitude into standard Web Mercator WGS84 range (-180..180).
 */
export const toStandardLon = (lon: number): number => {
  let normalized = lon;
  while (normalized > 180) normalized -= 360;
  while (normalized < -180) normalized += 360;
  return normalized;
};

/**
 * Wraps negative longitudes to Pacific coordinates (0 to 360 degrees)
 * to fix Leaflet tile rendering seam/cut-off across Western Pacific & US West Coast.
 */
export const toPacificLon = (lon: number): number => {
  return lon < 0 ? lon + 360 : lon;
};

/**
 * Isolates wide-area Pacific 180° normalization from local county/district
 * Web Mercator (-180..180) topographic & MBTiles layers.
 */
export const projectLonForMode = (lon: number, mode: MapCoordinateMode): number => {
  const stdLon = toStandardLon(lon);
  return mode === 'PACIFIC_180' ? toPacificLon(stdLon) : stdLon;
};

/**
 * Projects a GeoJSON [lon, lat] coordinate pair into Leaflet [lat, lng]
 * according to the active map coordinate mode.
 */
export const projectGeoJsonCoords = (
  coords: [number, number],
  mode: MapCoordinateMode
): [number, number] => {
  return [coords[1], projectLonForMode(coords[0], mode)];
};

/**
 * Converts a Leaflet map center when toggling between Pacific 180° and
 * Local Web Mercator (-180..180) so the viewport stays locked on the same area.
 */
export const convertCenterForCoordinateMode = (
  lat: number,
  currentLng: number,
  targetMode: MapCoordinateMode
): [number, number] => {
  return [lat, projectLonForMode(currentLng, targetMode)];
};

/**
 * Calculates Haversine distance in kilometers between two lat/lng points.
 */
export const calculateHaversineDistanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Formats lat/lng into clean coordinate display strings.
 */
export const formatCoordinates = (lat: number, lon: number): string => {
  const latStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
};

/**
 * CORS proxy fetch fallback helper for external XML / RSS / Atom feeds.
 */
const PROXIES = ['https://corsproxy.io/?', 'https://api.allorigins.win/raw?url='];

export const fetchXMLWithFallback = async (targetUrl: string): Promise<string> => {
  for (const proxy of PROXIES) {
    try {
      const response = await fetch(proxy + encodeURIComponent(targetUrl));
      if (response.ok) {
        return await response.text();
      }
    } catch {
      continue;
    }
  }
  throw new Error('All CORS proxies failed to fetch target XML.');
};
