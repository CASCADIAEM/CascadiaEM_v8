// -------------------------------------------------------------
// Tsunami Propagation Physics & Wave Ring Calculator
// -------------------------------------------------------------

import { calculateHaversineDistanceKm } from './gisGeoUtils';

export interface TsunamiThreatMetrics {
  targetArea: string;
  travelTime: string;
  potentialImpact: string;
  countdown: string;
  colorClass: string;
  absoluteEtaTimestamp: number;
}

export interface WaveRingData {
  hour: number;
  radiusMeters: number;
  labelLat: number;
  labelLon: number;
}

const TSUNAMI_WAVE_SPEED_KMH = 800; // Open ocean tsunami speed (~800 km/h)

/**
 * Calculates wave travel time and ETA metrics targeting Puget Sound / Seattle from an epicenter.
 */
export const calculateTsunamiThreatMetrics = (
  epicenterLat: number,
  epicenterLon: number,
  originTimestamp: number,
  alertLevel: 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN'
): TsunamiThreatMetrics => {
  const targetLat = 47.6062; // Seattle / Puget Sound Baseline
  const targetLon = -122.3321;

  const distanceKm = calculateHaversineDistanceKm(epicenterLat, epicenterLon, targetLat, targetLon);
  const travelTimeHours = distanceKm / TSUNAMI_WAVE_SPEED_KMH;

  const hours = Math.floor(travelTimeHours);
  const minutes = Math.floor((travelTimeHours - hours) * 60);
  const totalTravelMs = travelTimeHours * 60 * 60 * 1000;
  const absoluteEtaTimestamp = originTimestamp + totalTravelMs;

  const timeRemainingMs = absoluteEtaTimestamp - Date.now();
  let countdownStr = 'MONITORING';
  let colorClass = 'text-emerald-400 font-bold';

  if (timeRemainingMs <= 0) {
    countdownStr = 'IMPACT WINDOW ACTIVE';
    colorClass = 'text-red-500 font-black animate-pulse';
  } else {
    const remHours = Math.floor(timeRemainingMs / (1000 * 60 * 60));
    const remMinutes = Math.floor((timeRemainingMs % (1000 * 60 * 60)) / (1000 * 60));
    const remSeconds = Math.floor((timeRemainingMs % (1000 * 60)) / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    countdownStr = `${pad(remHours)}:${pad(remMinutes)}:${pad(remSeconds)}`;
    colorClass = alertLevel === 'RED' ? 'text-red-500 font-black animate-pulse' : 'text-amber-400 font-bold';
  }

  return {
    targetArea: 'PUGET SOUND / SEATTLE, WA',
    travelTime: `${hours}H ${minutes}M`,
    potentialImpact: alertLevel === 'RED' ? 'CRITICAL THREAT' : 'MONITORING BOUNDS',
    countdown: countdownStr,
    colorClass,
    absoluteEtaTimestamp,
  };
};

/**
 * Computes concentric wave propagation ring radii and vector label coordinates.
 */
export const generateWaveRings = (
  epicenterLat: number,
  epicenterLon: number,
  targetLat: number = 47.6062,
  targetLon: number = -122.3321
): WaveRingData[] => {
  const distanceKm = calculateHaversineDistanceKm(epicenterLat, epicenterLon, targetLat, targetLon);
  const travelTimeHours = distanceKm / TSUNAMI_WAVE_SPEED_KMH;
  const maxRingsRequired = Math.min(12, Math.ceil(travelTimeHours) + 1);

  const vectorLat = targetLat - epicenterLat;
  const vectorLon = targetLon - epicenterLon;
  const magV = Math.sqrt(vectorLat * vectorLat + vectorLon * vectorLon);
  const uLat = magV === 0 ? 1 : vectorLat / magV;
  const uLon = magV === 0 ? 0 : vectorLon / magV;

  const rings: WaveRingData[] = [];
  for (let hr = 1; hr <= maxRingsRequired; hr++) {
    const radiusMeters = hr * TSUNAMI_WAVE_SPEED_KMH * 1000;
    const radiusDegrees = radiusMeters / 111111;
    const labelLat = epicenterLat + uLat * radiusDegrees;
    const labelLon = epicenterLon + uLon * radiusDegrees;

    rings.push({ hour: hr, radiusMeters, labelLat, labelLon });
  }

  return rings;
};
