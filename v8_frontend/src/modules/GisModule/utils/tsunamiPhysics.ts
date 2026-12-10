// -------------------------------------------------------------
// Accurate Spherical Geodesic Tsunami Propagation Physics
// Uses shallow-water gravity wave equation c = sqrt(g * d)
// at mean Pacific abyssal depth (4,280 m => ~737.6 km/h).
// -------------------------------------------------------------

import { calculateHaversineDistanceKm, toPacificLon } from './gisGeoUtils';

export interface TsunamiThreatMetrics {
  targetArea: string;
  sourceLabel: string;
  distanceKm: number;
  distanceNm: number;
  travelTime: string;
  travelTimeHours: number;
  potentialImpact: string;
  countdown: string;
  colorClass: string;
  absoluteEtaTimestamp: number;
  isClickedProbe: boolean;
}

export interface WaveRingData {
  hours: number;
  label: string;
  distanceKm: number;
  radiusMeters: number;
  points: [number, number][]; // [lat, pacificLon] exact spherical geodesic ring
  labelLat: number;
  labelLon: number;
}

const EARTH_RADIUS_KM = 6371.0088;
const GRAVITY_MS2 = 9.80665;
const PACIFIC_MEAN_DEPTH_M = 4280;
export const TSUNAMI_WAVE_SPEED_KMH =
  Math.round(Math.sqrt(GRAVITY_MS2 * PACIFIC_MEAN_DEPTH_M) * 3.6 * 10) / 10; // 737.5 km/h

export const PUGET_SOUND_TARGET = {
  name: 'Puget Sound / Seattle, WA',
  lat: 47.6062,
  lon: -122.3321,
} as const;

export const NEAH_BAY_TARGET = {
  name: 'WA Outer Coast / Neah Bay',
  lat: 48.368,
  lon: -124.625,
} as const;

/** Normalize any longitude (including Pacific 0..360) back to standard [-180, 180]. */
export function normalizeLon180(lon: number): number {
  let wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && lon > 0) wrapped = 180;
  return wrapped;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Exact spherical initial bearing in degrees [0, 360) from point 1 to point 2. */
export function calculateInitialBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(normalizeLon180(lon2) - normalizeLon180(lon1));
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Exact spherical destination point given start (lat, lon), bearing (deg), and distance (km). */
export function geodesicDestination(
  lat: number,
  lon: number,
  bearingDeg: number,
  distanceKm: number
): { lat: number; lon: number } {
  const angularDist = distanceKm / EARTH_RADIUS_KM;
  const phi1 = toRad(lat);
  const lambda1 = toRad(normalizeLon180(lon));
  const theta = toRad(bearingDeg);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const sinAd = Math.sin(angularDist);
  const cosAd = Math.cos(angularDist);

  const sinPhi2 = sinPhi1 * cosAd + cosPhi1 * sinAd * Math.cos(theta);
  const phi2 = Math.asin(Math.max(-1, Math.min(1, sinPhi2)));
  const y = Math.sin(theta) * sinAd * cosPhi1;
  const x = cosAd - sinPhi1 * Math.sin(phi2);
  const lambda2 = lambda1 + Math.atan2(y, x);

  return {
    lat: Math.max(-85, Math.min(85, toDeg(phi2))),
    lon: normalizeLon180(toDeg(lambda2)),
  };
}

/**
 * Generates an exact 72-vertex spherical Great-Circle ring in Pacific coordinates (0..360)
 * so wavefronts stay geographically accurate across all latitudes and the 180° dateline.
 */
export function generateGeodesicRingPoints(
  centerLat: number,
  centerLon: number,
  distanceKm: number,
  steps = 72
): [number, number][] {
  const stdLon = normalizeLon180(centerLon);
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * 360;
    const dest = geodesicDestination(centerLat, stdLon, bearing, distanceKm);
    pts.push([dest.lat, toPacificLon(dest.lon)]);
  }
  return pts;
}

/** Generates a Great-Circle propagation track in Pacific coordinates (0..360). */
export function generateGreatCircleTrack(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  segments = 48
): [number, number][] {
  const stdLon1 = normalizeLon180(lon1);
  const stdLon2 = normalizeLon180(lon2);
  const totalKm = calculateHaversineDistanceKm(lat1, stdLon1, lat2, stdLon2);
  if (totalKm < 1) return [[lat1, toPacificLon(stdLon1)]];

  const bearing = calculateInitialBearingDeg(lat1, stdLon1, lat2, stdLon2);
  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i += 1) {
    const d = (i / segments) * totalKm;
    const pt = geodesicDestination(lat1, stdLon1, bearing, d);
    pts.push([pt.lat, toPacificLon(pt.lon)]);
  }
  return pts;
}

/**
 * Computes accurate tsunami travel time and ETA from an epicenter (or clicked map probe)
 * to Puget Sound / Seattle, WA.
 */
export const calculateTsunamiThreatMetrics = (
  epicenterLat: number,
  epicenterLon: number,
  originTimestamp: number,
  alertLevel: 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN',
  sourceLabel = 'Live NOAA Monitoring',
  isClickedProbe = false
): TsunamiThreatMetrics => {
  const stdLon = normalizeLon180(epicenterLon);
  const distanceKm = calculateHaversineDistanceKm(
    epicenterLat,
    stdLon,
    PUGET_SOUND_TARGET.lat,
    PUGET_SOUND_TARGET.lon
  );
  const distanceNm = Math.round(distanceKm * 0.539957);
  const travelTimeHours = distanceKm / TSUNAMI_WAVE_SPEED_KMH;

  const hours = Math.floor(travelTimeHours);
  const minutes = Math.round((travelTimeHours - hours) * 60);
  const totalTravelMs = travelTimeHours * 60 * 60 * 1000;
  const absoluteEtaTimestamp = originTimestamp + totalTravelMs;

  const timeRemainingMs = absoluteEtaTimestamp - Date.now();
  let countdownStr = `${hours}h ${String(minutes).padStart(2, '0')}m ETA`;
  let colorClass = 'text-emerald-300 font-bold';

  if (isClickedProbe) {
    countdownStr = `${hours}h ${String(minutes).padStart(2, '0')}m Travel`;
    colorClass = 'text-[#FBBF24] font-extrabold';
  } else if (timeRemainingMs <= 0) {
    countdownStr = 'ARRIVAL WINDOW REACHED';
    colorClass = 'text-red-400 font-extrabold';
  } else {
    const remHours = Math.floor(timeRemainingMs / (1000 * 60 * 60));
    const remMinutes = Math.floor((timeRemainingMs % (1000 * 60 * 60)) / (1000 * 60));
    const remSeconds = Math.floor((timeRemainingMs % (1000 * 60)) / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    countdownStr = `${pad(remHours)}:${pad(remMinutes)}:${pad(remSeconds)}`;
    colorClass = alertLevel === 'RED' ? 'text-red-400 font-extrabold' : 'text-[#FBBF24] font-bold';
  }

  return {
    targetArea: PUGET_SOUND_TARGET.name,
    sourceLabel,
    distanceKm: Math.round(distanceKm),
    distanceNm,
    travelTime: `${hours}h ${String(minutes).padStart(2, '0')}m`,
    travelTimeHours,
    potentialImpact: isClickedProbe
      ? 'WAVE TRAVEL PROBE (MAP CLICK)'
      : alertLevel === 'RED'
        ? 'ACTIVE TSUNAMI WARNING'
        : alertLevel === 'ORANGE'
          ? 'TSUNAMI ADVISORY'
          : alertLevel === 'YELLOW'
            ? 'TSUNAMI WATCH'
            : 'NO ACTIVE TSUNAMI WARNING',
    countdown: countdownStr,
    colorClass,
    absoluteEtaTimestamp,
    isClickedProbe,
  };
};

/**
 * Computes concentric spherical geodesic tsunami wave propagation rings
 * with exact +30m (for near-field) and hourly labels placed along the Great-Circle bearing to Puget Sound.
 */
export const generateWaveRings = (
  epicenterLat: number,
  epicenterLon: number,
  targetLat: number = PUGET_SOUND_TARGET.lat,
  targetLon: number = PUGET_SOUND_TARGET.lon
): WaveRingData[] => {
  const stdLon = normalizeLon180(epicenterLon);
  const stdTargetLon = normalizeLon180(targetLon);
  const distanceKm = calculateHaversineDistanceKm(epicenterLat, stdLon, targetLat, stdTargetLon);
  const travelTimeHours = distanceKm / TSUNAMI_WAVE_SPEED_KMH;
  const maxHours = Math.min(14, Math.max(2, Math.ceil(travelTimeHours) + 1));
  const bearingToTarget = calculateInitialBearingDeg(epicenterLat, stdLon, targetLat, stdTargetLon);

  const hourSteps: number[] = [];
  if (travelTimeHours < 2) {
    hourSteps.push(0.5);
  }
  for (let hr = 1; hr <= maxHours; hr += 1) {
    hourSteps.push(hr);
  }

  return hourSteps.map((hrs) => {
    const ringDistKm = hrs * TSUNAMI_WAVE_SPEED_KMH;
    const labelPoint = geodesicDestination(epicenterLat, stdLon, bearingToTarget, ringDistKm);
    return {
      hours: hrs,
      label: hrs === 0.5 ? '+30 MIN' : `+${hrs} HR`,
      distanceKm: Math.round(ringDistKm),
      radiusMeters: Math.round(ringDistKm * 1000),
      points: generateGeodesicRingPoints(epicenterLat, stdLon, ringDistKm, 72),
      labelLat: labelPoint.lat,
      labelLon: toPacificLon(labelPoint.lon),
    };
  });
};
