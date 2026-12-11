import { calculateHaversineDistanceKm } from '../GisModule/utils/gisGeoUtils';

export const PNW_PRIORITY_BUFFER_MILES = 75;
const KM_PER_MILE = 1.609344;

export interface PnwZoneEvaluation {
  inWashingtonState: boolean;
  inPnwPriorityZone: boolean;
  distanceToWaBorderMiles: number | null;
}

/**
 * Washington State perimeter polygon [lat, lon] (clockwise) covering:
 * - WA–BC northern border (Strait of Juan de Fuca, Salish Sea, Haro Strait, 49th parallel)
 * - WA–ID eastern border (Panhandle meridian & Snake River)
 * - WA–OR southern border (46th parallel & Columbia River to Pacific mouth)
 * - Pacific coast (Cape Disappointment to Cape Flattery)
 */
export const WASHINGTON_BORDER_POLYGON: ReadonlyArray<readonly [number, number]> = [
  // Pacific Coast & Strait of Juan de Fuca (NW corner -> NE corner along WA–BC border)
  [48.383, -124.733], // Cape Flattery
  [48.315, -124.16],  // Strait of Juan de Fuca west
  [48.29, -123.56],   // Strait of Juan de Fuca central
  [48.46, -123.16],   // Haro Strait south
  [48.72, -123.19],   // Haro Strait / San Juan Islands
  [48.999, -123.29],  // Strait of Georgia / 49th parallel
  [49.0, -123.09],    // Point Roberts
  [49.0, -122.76],    // Blaine / Peace Arch
  [49.0, -121.0],     // North Cascades / 49th parallel
  [49.0, -119.0],     // Okanogan / 49th parallel
  [49.0, -117.031],   // NE corner (WA–BC–ID tripoint)
  // WA–ID Eastern Border (north -> south)
  [48.0, -117.038],   // Pend Oreille / Bonner border
  [47.65, -117.04],   // Spokane / Coeur d'Alene border
  [46.73, -117.04],   // Pullman / Moscow border
  [46.42, -117.04],   // Snake River entry
  [46.2, -116.93],    // Clarkston / Lewiston Snake River
  [46.0, -116.916],   // SE corner (WA–ID–OR tripoint)
  // WA–OR Southern Border (east -> west along 46°N & Columbia River)
  [46.0, -118.0],     // Blue Mountains / 46th parallel
  [46.0, -118.99],    // Wallula / Columbia River entry
  [45.93, -119.35],   // McNary / Umatilla
  [45.84, -119.86],   // Boardman / Paterson
  [45.69, -120.7],    // Biggs / Maryhill
  [45.65, -121.18],   // The Dalles
  [45.72, -121.52],   // Hood River / White Salmon
  [45.58, -122.25],   // Cascade Locks / Washougal
  [45.62, -122.68],   // Vancouver / Portland
  [45.86, -122.79],   // Ridgefield / St. Helens
  [46.12, -122.95],   // Longview / Kelso / Rainier
  [46.24, -123.43],   // Cathlamet / Puget Island
  [46.26, -124.06],   // Cape Disappointment / Astoria mouth
  // Western Pacific Coast (south -> north)
  [46.65, -124.08],   // Long Beach / Willapa Bay
  [46.97, -124.18],   // Grays Harbor / Westport
  [47.55, -124.37],   // Queets / Kalaloch
  [47.91, -124.64],   // La Push / Quillayute
];

/**
 * Ray-casting point-in-polygon check against Washington State boundary.
 */
export function isPointInsideWashington(lat: number, lon: number): boolean {
  let inside = false;
  const n = WASHINGTON_BORDER_POLYGON.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [yi, xi] = WASHINGTON_BORDER_POLYGON[i];
    const [yj, xj] = WASHINGTON_BORDER_POLYGON[j];
    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Minimum spherical distance (km) from a point to a boundary segment [A, B],
 * projecting in local equirectangular tangent space then evaluating Haversine distance.
 */
function distancePointToSegmentKm(
  lat: number,
  lon: number,
  a: readonly [number, number],
  b: readonly [number, number]
): number {
  const avgLatRad = (((a[0] + b[0]) / 2) * Math.PI) / 180;
  const cosLat = Math.cos(avgLatRad);

  const ax = a[1] * cosLat;
  const ay = a[0];
  const bx = b[1] * cosLat;
  const by = b[0];
  const px = lon * cosLat;
  const py = lat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  let t = 0;
  if (lenSq > 0) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }

  const closestLat = a[0] + t * (b[0] - a[0]);
  const closestLon = a[1] + t * (b[1] - a[1]);
  return calculateHaversineDistanceKm(lat, lon, closestLat, closestLon);
}

/**
 * Evaluates whether a coordinate lies inside Washington State or within the 75-mile
 * border buffer around WA's coastal, Salish Sea, river, and land borders (OR, ID, BC).
 */
export function evaluatePnwPriorityZoneCoords(
  lat: number | null | undefined,
  lon: number | null | undefined
): PnwZoneEvaluation {
  if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
    return {
      inWashingtonState: false,
      inPnwPriorityZone: false,
      distanceToWaBorderMiles: null,
    };
  }

  // Fast reject far-away coordinates (> ~10 degrees outside WA bounding box)
  if (lat < 36 || lat > 58 || lon < -136 || lon > -106) {
    const roughMiles =
      calculateHaversineDistanceKm(lat, lon, 47.4, -120.7) / KM_PER_MILE;
    return {
      inWashingtonState: false,
      inPnwPriorityZone: false,
      distanceToWaBorderMiles: Math.round(roughMiles),
    };
  }

  if (isPointInsideWashington(lat, lon)) {
    return {
      inWashingtonState: true,
      inPnwPriorityZone: true,
      distanceToWaBorderMiles: 0,
    };
  }

  let minKm = Infinity;
  const n = WASHINGTON_BORDER_POLYGON.length;
  for (let i = 0; i < n; i++) {
    const a = WASHINGTON_BORDER_POLYGON[i];
    const b = WASHINGTON_BORDER_POLYGON[(i + 1) % n];
    const d = distancePointToSegmentKm(lat, lon, a, b);
    if (d < minKm) minKm = d;
  }

  const miles = minKm / KM_PER_MILE;
  return {
    inWashingtonState: false,
    inPnwPriorityZone: miles <= PNW_PRIORITY_BUFFER_MILES,
    distanceToWaBorderMiles: Math.round(miles * 10) / 10,
  };
}
