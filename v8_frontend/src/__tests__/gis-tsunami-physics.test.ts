import { describe, expect, it } from 'vitest';
import { calculateHaversineDistanceKm } from '../modules/GisModule/utils/gisGeoUtils';
import {
  calculateTsunamiThreatMetrics,
  generateGeodesicRingPoints,
  generateWaveRings,
  normalizeLon180,
  PUGET_SOUND_TARGET,
  TSUNAMI_WAVE_SPEED_KMH,
} from '../modules/GisModule/utils/tsunamiPhysics';

describe('Spherical Geodesic Tsunami Wave Physics & Coordinate Normalization', () => {
  it('uses exact shallow-water wave speed c = sqrt(g * d) for mean Pacific depth (4,280m)', () => {
    expect(TSUNAMI_WAVE_SPEED_KMH).toBeCloseTo(737.5, 1);
  });

  it('normalizes Pacific (0..360) and standard (-180..180) longitudes identically', () => {
    expect(normalizeLon180(234.8)).toBeCloseTo(-125.2, 6);
    expect(normalizeLon180(-125.2)).toBeCloseTo(-125.2, 6);

    const ringsStd = generateWaveRings(46.5, -125.2);
    const ringsPac = generateWaveRings(46.5, 234.8);
    expect(ringsStd.length).toBe(ringsPac.length);
    expect(ringsStd[0].label).toBe('+30 MIN');
    expect(ringsStd[0].labelLat).toBeCloseTo(ringsPac[0].labelLat, 6);
    expect(ringsStd[0].labelLon).toBeCloseTo(ringsPac[0].labelLon, 6);
  });

  it('generates true spherical geodesic rings equidistant at all 72 azimuth bearings', () => {
    const centerLat = 55.0;
    const centerLon = -160.0; // Alaska Peninsula / Aleutian Trench
    const expectedKm = TSUNAMI_WAVE_SPEED_KMH * 2; // 2-hour wavefront
    const pts = generateGeodesicRingPoints(centerLat, centerLon, expectedKm, 72);

    expect(pts).toHaveLength(73);
    for (const [lat, pacLon] of pts) {
      const actualKm = calculateHaversineDistanceKm(centerLat, centerLon, lat, normalizeLon180(pacLon));
      expect(Math.abs(actualKm - expectedKm)).toBeLessThan(0.5);
    }
  });

  it('computes accurate Great-Circle travel time and places wave labels toward Puget Sound', () => {
    // Aleutian Trench (~3,000 km NW of Seattle) -> ~4 hours travel time
    const metrics = calculateTsunamiThreatMetrics(54.5, -160.0, Date.now(), 'YELLOW', 'Aleutian Probe', true);
    const expectedKm = calculateHaversineDistanceKm(54.5, -160.0, PUGET_SOUND_TARGET.lat, PUGET_SOUND_TARGET.lon);
    expect(Math.abs(metrics.distanceKm - expectedKm)).toBeLessThan(1.5);
    expect(metrics.travelTimeHours).toBeCloseTo(expectedKm / TSUNAMI_WAVE_SPEED_KMH, 4);
    expect(metrics.isClickedProbe).toBe(true);
    expect(metrics.potentialImpact).toBe('WAVE TRAVEL PROBE (MAP CLICK)');

    const rings = generateWaveRings(54.5, -160.0);
    // First hourly label should lie strictly closer to Puget Sound than the origin
    const labelDistToTarget = calculateHaversineDistanceKm(
      rings[0].labelLat,
      normalizeLon180(rings[0].labelLon),
      PUGET_SOUND_TARGET.lat,
      PUGET_SOUND_TARGET.lon
    );
    expect(labelDistToTarget).toBeLessThan(expectedKm);
  });
});
