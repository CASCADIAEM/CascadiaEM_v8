// -------------------------------------------------------------
// GIS Map Canvas Leaflet Engine — All-Hazards Real-Time Map
// Real NWS Weather Alerts + Boundaries, USGS Quakes & Volcanoes,
// NOAA Flood Gauges & Geodesic Tsunami Waves, NIFC Wildfires (90d),
// NEXRAD Radar, EPA AirNow, NOAA Smoke, and Active DHS HIFLD Hospitals
// -------------------------------------------------------------

import React, { useEffect, useRef, useState } from 'react';
import {
  convertCenterForCoordinateMode,
  formatCoordinates,
  projectLonForMode,
  type MapCoordinateMode,
} from '../utils/gisGeoUtils';
import {
  calculateTsunamiThreatMetrics,
  generateGreatCircleTrack,
  generateWaveRings,
  normalizeLon180,
  PUGET_SOUND_TARGET,
  TSUNAMI_WAVE_SPEED_KMH,
} from '../utils/tsunamiPhysics';
import {
  attachTileHealthListeners,
  createOfflineGridLayer,
  ESRI_SATELLITE_TILE_URL,
  ESRI_TOPO_TILE_URL,
  OSM_KEYLESS_TILE_URL,
  type MapTileHealth,
} from '../utils/mapTiles';
import {
  buildNifcWildfireQueryUrl,
  DHS_HIFLD_HOSPITALS_URL,
  getWeatherAlertStyle,
  type FloodGaugeFeature,
  type HazardLayerToggles,
  type VolcanoHazardPoint,
  type WeatherAlertFeature,
} from '../utils/hazardLayers';
import {
  DISCIPLINE_LAYERS_META,
  type DisciplineCopItem,
  type DisciplineLayerToggles,
} from '../utils/disciplineCopLayers';
import type { HazardReportPayload } from '../../watchOfficer/watchReportDraftStore';
import type { LocalMapLibraryItem } from '../../watchOfficer/localMapLibraryStore';
import type { SignalMapFlyToTarget } from '../../watchOfficer/signalMapTarget';

declare const L: any;

export interface WaveOriginPoint {
  lat: number;
  lon: number;
  mag: number | null;
  place: string;
  time: number;
  level: 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN';
  isClickedProbe: boolean;
}

export interface MapCanvasProps {
  mapStyle: 'dark' | 'street' | 'topo' | 'satellite';
  coordinateMode?: MapCoordinateMode;
  activeLocalTileLayer?: LocalMapLibraryItem | null;
  focusedTarget?: SignalMapFlyToTarget | null;
  layers: HazardLayerToggles;
  disciplineLayers: DisciplineLayerToggles;
  copItems: DisciplineCopItem[];
  quakes: any[];
  weatherAlerts: WeatherAlertFeature[];
  countyBoundaries: any | null;
  volcanoes: VolcanoHazardPoint[];
  floodGauges: FloodGaugeFeature[];
  waveOrigin: WaveOriginPoint | null;
  onMapLoaded?: (mapInstance: any) => void;
  onMapWaveClick?: (lat: number, lon: number, label?: string, timeMs?: number) => void;
  onOpenBulletin?: () => void;
  onAddHazardToReport?: (hazard: HazardReportPayload) => void;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderAddToReportButton(payload: {
  id: string;
  source: string;
  title: string;
  summary: string;
  timestamp?: string;
  url?: string;
}): string {
  return `<button type="button" data-action="add-to-watch-report"
    data-report-id="${escapeHtml(payload.id)}"
    data-report-source="${escapeHtml(payload.source)}"
    data-report-title="${escapeHtml(payload.title)}"
    data-report-summary="${escapeHtml(payload.summary)}"
    data-report-time="${escapeHtml(payload.timestamp || new Date().toISOString())}"
    data-report-url="${escapeHtml(payload.url || '')}"
    style="width:100%;background:#131B2F;color:#FBBF24;border:1.5px solid #F59E0B;font-weight:800;font-size:12px;padding:7px 10px;border-radius:6px;cursor:pointer;text-align:center;">
    + Add to Watch Center Report
  </button>`;
}

export const GisMapCanvas: React.FC<MapCanvasProps> = ({
  mapStyle,
  coordinateMode = 'PACIFIC_180',
  activeLocalTileLayer = null,
  focusedTarget = null,
  layers,
  disciplineLayers,
  copItems,
  quakes,
  weatherAlerts,
  countyBoundaries,
  volcanoes,
  floodGauges,
  waveOrigin,
  onMapLoaded,
  onMapWaveClick,
  onOpenBulletin,
  onAddHazardToReport,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const localTileLayerRef = useRef<any>(null);
  const offlineGridRef = useRef<any>(null);
  const prevCoordinateModeRef = useRef<MapCoordinateMode>(coordinateMode);
  const [tileHealth, setTileHealth] = useState<MapTileHealth>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE_GRID' : 'LIVE_TILES'
  );

  const onMapWaveClickRef = useRef(onMapWaveClick);
  const onOpenBulletinRef = useRef(onOpenBulletin);
  const onAddHazardToReportRef = useRef(onAddHazardToReport);
  useEffect(() => {
    onMapWaveClickRef.current = onMapWaveClick;
    onOpenBulletinRef.current = onOpenBulletin;
    onAddHazardToReportRef.current = onAddHazardToReport;
  }, [onMapWaveClick, onOpenBulletin, onAddHazardToReport]);

  // Layer groups
  const boundariesGroupRef = useRef<any>(null);
  const weatherAlertsGroupRef = useRef<any>(null);
  const usgsGroupRef = useRef<any>(null);
  const tsunamiGroupRef = useRef<any>(null);
  const volcanoGroupRef = useRef<any>(null);
  const floodGroupRef = useRef<any>(null);
  const radarGroupRef = useRef<any>(null);
  const aqiGroupRef = useRef<any>(null);
  const smokeGroupRef = useRef<any>(null);
  const wildfireGroupRef = useRef<any>(null);
  const infraGroupRef = useRef<any>(null);
  const copGroupRef = useRef<any>(null);
  const focusedTargetGroupRef = useRef<any>(null);

  // 1. Initialize Map Container & Map-Click Geodesic Tsunami Wave Probe
  useEffect(() => {
    if (!mapRef.current || typeof L === 'undefined') return;
    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        center: [46.5, projectLonForMode(-122.0, coordinateMode)],
        zoom: 6,
        zoomControl: false,
        attributionControl: true,
        worldCopyJump: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);
      offlineGridRef.current = createOfflineGridLayer(L).addTo(map);

      boundariesGroupRef.current = L.layerGroup().addTo(map);
      weatherAlertsGroupRef.current = L.layerGroup().addTo(map);
      radarGroupRef.current = L.layerGroup().addTo(map);
      aqiGroupRef.current = L.layerGroup().addTo(map);
      smokeGroupRef.current = L.layerGroup().addTo(map);
      wildfireGroupRef.current = L.layerGroup().addTo(map);
      floodGroupRef.current = L.layerGroup().addTo(map);
      volcanoGroupRef.current = L.layerGroup().addTo(map);
      infraGroupRef.current = L.layerGroup().addTo(map);
      tsunamiGroupRef.current = L.layerGroup().addTo(map);
      usgsGroupRef.current = L.layerGroup().addTo(map);
      copGroupRef.current = L.layerGroup().addTo(map);
      focusedTargetGroupRef.current = L.layerGroup().addTo(map);

      map.on('click', (e: any) => {
        if (!e?.latlng) return;
        onMapWaveClickRef.current?.(Number(e.latlng.lat), normalizeLon180(Number(e.latlng.lng)));
      });

      map.on('popupopen', (e: any) => {
        const container = e?.popup?.getElement?.();
        if (!container) return;
        const waveBtn = container.querySelector('[data-action="plot-quake-waves"]');
        if (waveBtn) {
          waveBtn.addEventListener('click', () => {
            onMapWaveClickRef.current?.(
              Number(waveBtn.getAttribute('data-lat')),
              Number(waveBtn.getAttribute('data-lon')),
              waveBtn.getAttribute('data-label') || 'Selected Earthquake',
              Number(waveBtn.getAttribute('data-time')) || Date.now()
            );
          });
        }
        const bulletinBtn = container.querySelector('[data-action="open-tsunami-bulletin"]');
        if (bulletinBtn) {
          bulletinBtn.addEventListener('click', () => onOpenBulletinRef.current?.());
        }
        const reportBtn = container.querySelector('[data-action="add-to-watch-report"]') as HTMLButtonElement | null;
        if (reportBtn) {
          reportBtn.addEventListener('click', (evt) => {
            evt.stopPropagation();
            onAddHazardToReportRef.current?.({
              id: reportBtn.getAttribute('data-report-id') || `map-hazard-${Date.now()}`,
              source: reportBtn.getAttribute('data-report-source') || 'Regional Hazard Map',
              title: reportBtn.getAttribute('data-report-title') || 'Hazard Alert',
              summary: reportBtn.getAttribute('data-report-summary') || '',
              timestamp: reportBtn.getAttribute('data-report-time') || new Date().toISOString(),
              url: reportBtn.getAttribute('data-report-url') || undefined,
            });
            reportBtn.textContent = '✓ Added to Watch Center Report';
            reportBtn.style.background = '#065f46';
            reportBtn.style.color = '#ecfdf5';
            reportBtn.style.borderColor = '#10b981';
          });
        }
      });

      mapInstanceRef.current = map;
      if (onMapLoaded) onMapLoaded(map);
    }
  }, [onMapLoaded]);

  // 2. Keyless Base Tile Layer Switcher
  useEffect(() => {
    if (!mapInstanceRef.current || typeof L === 'undefined') return;
    if (tileLayerRef.current) mapInstanceRef.current.removeLayer(tileLayerRef.current);

    let tileUrl = OSM_KEYLESS_TILE_URL;
    let attribution = '© OpenStreetMap contributors';
    if (mapStyle === 'satellite') {
      tileUrl = ESRI_SATELLITE_TILE_URL;
      attribution = '© Esri World Imagery';
    } else if (mapStyle === 'topo') {
      tileUrl = ESRI_TOPO_TILE_URL;
      attribution = '© Esri World Topo';
    }

    const layer = L.tileLayer(tileUrl, { maxZoom: 19, attribution, zIndex: 1 }).addTo(mapInstanceRef.current);
    tileLayerRef.current = layer;
    return attachTileHealthListeners(layer, setTileHealth);
  }, [mapStyle]);

  // 2b. Re-project current map center cleanly when toggling Pacific 180° vs Local Web Mercator
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || prevCoordinateModeRef.current === coordinateMode) return;
    prevCoordinateModeRef.current = coordinateMode;
    const center = map.getCenter?.();
    const zoom = map.getZoom?.() ?? 6;
    if (center && typeof map.setView === 'function') {
      const nextCenter = convertCenterForCoordinateMode(center.lat, center.lng, coordinateMode);
      map.setView(nextCenter, zoom, { animate: false });
    }
  }, [coordinateMode]);

  // 2c. Optional Local Map Library MBTiles / Topographic Overlay (Standard Web Mercator -180..180)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || typeof L === 'undefined') return;
    if (localTileLayerRef.current) {
      map.removeLayer(localTileLayerRef.current);
      localTileLayerRef.current = null;
    }
    if (activeLocalTileLayer?.tileUrlTemplate) {
      const overlay = L.tileLayer(activeLocalTileLayer.tileUrlTemplate, {
        minZoom: activeLocalTileLayer.minZoom ?? 0,
        maxZoom: activeLocalTileLayer.maxZoom ?? 19,
        opacity: 0.92,
        zIndex: 4,
        attribution: activeLocalTileLayer.sourceAttribution || 'Local MBTiles Vault',
      }).addTo(map);
      localTileLayerRef.current = overlay;

      if (activeLocalTileLayer.bounds && activeLocalTileLayer.bounds.length === 4) {
        const [minLon, minLat, maxLon, maxLat] = activeLocalTileLayer.bounds;
        const sw = [minLat, projectLonForMode(minLon, coordinateMode)];
        const ne = [maxLat, projectLonForMode(maxLon, coordinateMode)];
        if (typeof map.fitBounds === 'function') {
          map.fitBounds([sw, ne], { padding: [24, 24], maxZoom: activeLocalTileLayer.maxZoom ?? 15 });
        }
      }
    }
    return () => {
      if (localTileLayerRef.current && mapInstanceRef.current) {
        mapInstanceRef.current.removeLayer(localTileLayerRef.current);
        localTileLayerRef.current = null;
      }
    };
  }, [activeLocalTileLayer, coordinateMode]);

  // 3. Render Real-World County Boundaries (U.S. Census TIGERweb)
  useEffect(() => {
    if (!boundariesGroupRef.current || typeof L === 'undefined') return;
    boundariesGroupRef.current.clearLayers();
    if (layers.boundaries && countyBoundaries?.features) {
      L.geoJSON(countyBoundaries, {
        coordsToLatLng: (coords: [number, number]) =>
          new L.LatLng(coords[1], projectLonForMode(coords[0], coordinateMode)),
        style: {
          color: '#94a3b8',
          weight: 1.25,
          dashArray: '4, 4',
          fillColor: '#131B2F',
          fillOpacity: 0.04,
        },
        onEachFeature: (feature: any, layer: any) => {
          const name = feature?.properties?.NAME;
          if (name) {
            layer.bindTooltip(`${name} County`, { sticky: true });
          }
        },
      }).addTo(boundariesGroupRef.current);
    }
  }, [countyBoundaries, layers.boundaries, coordinateMode]);

  // 4. Render Real-World NWS Active Weather Alert Polygons & Zone Boundaries
  useEffect(() => {
    if (!weatherAlertsGroupRef.current || typeof L === 'undefined') return;
    weatherAlertsGroupRef.current.clearLayers();
    if (layers.weatherAlerts && weatherAlerts.length > 0) {
      weatherAlerts.forEach((alert) => {
        const style = getWeatherAlertStyle(alert.severity, alert.event);
        const geoFeature = { type: 'Feature', geometry: alert.geometry, properties: alert };
        const popupHtml = `
          <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:12px;border-radius:8px;min-width:265px;max-width:330px;border:1.5px solid ${style.color};">
            <div style="font-size:11px;font-weight:800;color:${style.color};text-transform:uppercase;border-bottom:1px solid #243454;padding-bottom:6px;margin-bottom:8px;">
              NWS ${escapeHtml(alert.severity)} · ${escapeHtml(alert.event)}
            </div>
            <div style="font-size:12px;font-weight:800;margin-bottom:6px;">${escapeHtml(alert.headline)}</div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.45;margin-bottom:8px;">
              <div><strong style="color:#f8fafc;">Area:</strong> ${escapeHtml(alert.areaDesc)}</div>
              <div><strong style="color:#f8fafc;">Office:</strong> ${escapeHtml(alert.senderName)}</div>
              <div><strong style="color:#f8fafc;">Expires:</strong> ${escapeHtml(alert.expires ? new Date(alert.expires).toLocaleString() : 'See NWS')}</div>
            </div>
            ${alert.instruction ? `<div style="font-size:11px;background:#131B2F;border-left:3px solid #FBBF24;padding:6px 8px;margin-bottom:8px;color:#f8fafc;">${escapeHtml(alert.instruction)}</div>` : ''}
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${renderAddToReportButton({
                id: `nws-map-${alert.id}`,
                source: `NWS ${alert.senderName}`,
                title: `${alert.event} (${alert.severity}) — ${alert.areaDesc}`,
                summary: `${alert.headline}${alert.instruction ? ` Action: ${alert.instruction}` : ''}`,
                timestamp: alert.effective || new Date().toISOString(),
                url: alert.alertUrl,
              })}
              <a href="${escapeHtml(alert.alertUrl)}" target="_blank" rel="noopener noreferrer"
                 style="display:block;text-align:center;background:#FBBF24;color:#05070a;font-weight:800;font-size:12px;padding:6px 10px;border-radius:6px;text-decoration:none;">
                Open Official NWS Web Page ↗
              </a>
            </div>
          </div>
        `;
        L.geoJSON(geoFeature, {
          coordsToLatLng: (coords: [number, number]) =>
            new L.LatLng(coords[1], projectLonForMode(coords[0], coordinateMode)),
          style: {
            color: style.color,
            weight: 2,
            fillColor: style.fillColor,
            fillOpacity: style.fillOpacity,
          },
        })
          .bindPopup(popupHtml, { maxWidth: 340 })
          .addTo(weatherAlertsGroupRef.current);
      });
    }
  }, [weatherAlerts, layers.weatherAlerts, coordinateMode]);

  // 5. Render Real-Time USGS Earthquakes with Full Data & Official USGS Event Links
  useEffect(() => {
    if (!usgsGroupRef.current || typeof L === 'undefined') return;
    usgsGroupRef.current.clearLayers();
    if (layers.usgs) {
      const fortyEightHoursAgo = Date.now() - 48 * 60 * 60 * 1000;
      quakes.forEach((q) => {
        const props = q.properties || {};
        const coords = q.geometry?.coordinates || [0, 0, 0];
        const mag = Number(props.mag ?? 0);
        const time = Number(props.time ?? Date.now());
        const lat = Number(coords[1]);
        const rawLon = normalizeLon180(Number(coords[0]));
        const lon = projectLonForMode(rawLon, coordinateMode);
        const depthKm = Number(coords[2] ?? 0);

        let color = '#FBBF24';
        let pulseColor = 'rgba(251, 191, 36, 0.4)';
        let baseSize = Math.max(10, mag * 3.2);
        let isMega = false;
        if (mag >= 7.5) {
          color = '#a855f7';
          pulseColor = 'rgba(168, 85, 247, 0.55)';
          baseSize = Math.min(44, mag * 5.2);
          isMega = true;
        } else if (mag >= 6.0) {
          color = '#ef4444';
          pulseColor = 'rgba(239, 68, 68, 0.45)';
          baseSize = mag * 4.6;
        } else if (mag >= 4.0) {
          color = '#f97316';
          pulseColor = 'rgba(249, 115, 22, 0.4)';
          baseSize = mag * 3.8;
        }

        const shouldPulse = time >= fortyEightHoursAgo;
        const markerHtml = `
          ${shouldPulse ? `<div class="${isMega ? 'quake-pulse-mega' : 'quake-pulse'}" style="width:${baseSize}px; height:${baseSize}px; background-color:${pulseColor};"></div>` : ''}
          <div class="quake-core" style="width:${baseSize * 0.65}px; height:${baseSize * 0.65}px; background-color:${color}; border:1.5px solid #05070a; border-radius:9999px;"></div>
        `;
        const usgsUrl =
          typeof props.url === 'string' && props.url.startsWith('https://')
            ? props.url
            : 'https://earthquake.usgs.gov/earthquakes/map/';
        const placeLabel = escapeHtml(props.place || 'Unspecified Location');

        const popupHtml = `
          <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:12px;border-radius:8px;min-width:265px;max-width:320px;border:1px solid #F59E0B;">
            <div style="font-size:11px;font-weight:800;color:#FBBF24;text-transform:uppercase;border-bottom:1px solid #243454;padding-bottom:6px;margin-bottom:8px;">
              USGS Real-Time Earthquake · M ${mag.toFixed(1)}
            </div>
            <div style="font-size:13px;font-weight:800;margin-bottom:8px;">${placeLabel}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;margin-bottom:10px;color:#cbd5e1;">
              <div><strong style="color:#f8fafc;">Depth:</strong> ${depthKm.toFixed(1)} km</div>
              <div><strong style="color:#f8fafc;">Status:</strong> ${escapeHtml(props.status || 'reviewed')}</div>
              <div><strong style="color:#f8fafc;">PAGER:</strong> ${props.alert ? escapeHtml(String(props.alert).toUpperCase()) : 'None'}</div>
              <div><strong style="color:#f8fafc;">MMI / Felt:</strong> ${typeof props.mmi === 'number' ? props.mmi.toFixed(1) : 'N/A'} / ${typeof props.felt === 'number' ? props.felt.toLocaleString() : '0'}</div>
              <div style="grid-column:span 2;"><strong style="color:#f8fafc;">Coords:</strong> ${escapeHtml(formatCoordinates(lat, rawLon))}</div>
              <div style="grid-column:span 2;"><strong style="color:#f8fafc;">Origin (UTC):</strong> ${escapeHtml(new Date(time).toUTCString())}</div>
              <div style="grid-column:span 2;"><strong style="color:#f8fafc;">Local Time:</strong> ${escapeHtml(new Date(time).toLocaleString())}</div>
              <div style="grid-column:span 2;"><strong style="color:#f8fafc;">Tsunami Flag:</strong> ${props.tsunami === 1 ? 'YES — Tsunami Flag Issued' : 'No tsunami flag'}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${renderAddToReportButton({
                id: `usgs-map-${q.id || time}`,
                source: 'USGS Seismic Feed',
                title: `M${mag.toFixed(1)} Earthquake — ${props.place || 'Unspecified Location'}`,
                summary: `Depth ${depthKm.toFixed(1)} km · Coords ${formatCoordinates(lat, rawLon)} · PAGER ${props.alert ? String(props.alert).toUpperCase() : 'None'} · Felt ${typeof props.felt === 'number' ? props.felt : 0} · Tsunami Flag: ${props.tsunami === 1 ? 'YES' : 'No'}.`,
                timestamp: new Date(time).toISOString(),
                url: usgsUrl,
              })}
              <a href="${escapeHtml(usgsUrl)}" target="_blank" rel="noopener noreferrer"
                 style="display:block;text-align:center;background:#FBBF24;color:#05070a;font-weight:800;font-size:12px;padding:7px 10px;border-radius:6px;text-decoration:none;">
                Open Official USGS Event Page ↗
              </a>
              <button type="button" data-action="plot-quake-waves" data-lat="${lat}" data-lon="${rawLon}" data-time="${time}" data-label="M${mag.toFixed(1)} ${placeLabel}"
                 style="background:#131B2F;color:#f8fafc;border:1px solid #334873;font-weight:700;font-size:11px;padding:6px 10px;border-radius:6px;cursor:pointer;">
                Plot Geodesic Tsunami Wave Rings
              </button>
            </div>
          </div>
        `;
        const customIcon = L.divIcon({
          className: isMega ? 'quake-container-mega' : 'quake-container',
          html: markerHtml,
          iconSize: [0, 0],
        });
        L.marker([lat, lon], { icon: customIcon }).bindPopup(popupHtml, { maxWidth: 340 }).addTo(usgsGroupRef.current);
      });
    }
  }, [quakes, layers.usgs, coordinateMode]);

  // 6. Render Accurate Spherical Geodesic Tsunami Wave Rings & Great-Circle Track
  useEffect(() => {
    if (!tsunamiGroupRef.current || typeof L === 'undefined') return;
    tsunamiGroupRef.current.clearLayers();
    if (layers.tsunami && waveOrigin) {
      const stdLon = normalizeLon180(waveOrigin.lon);
      const shiftedLon = projectLonForMode(stdLon, coordinateMode);
      const targetShiftedLon = projectLonForMode(PUGET_SOUND_TARGET.lon, coordinateMode);
      const metrics = calculateTsunamiThreatMetrics(
        waveOrigin.lat,
        stdLon,
        waveOrigin.time,
        waveOrigin.level,
        waveOrigin.place,
        waveOrigin.isClickedProbe
      );

      const originPopup = `
        <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:12px;border-radius:8px;min-width:255px;border:1px solid #FBBF24;">
          <div style="font-size:11px;font-weight:800;color:#FBBF24;text-transform:uppercase;border-bottom:1px solid #243454;padding-bottom:6px;margin-bottom:8px;">
            ${waveOrigin.isClickedProbe ? 'Geodesic Tsunami Wave Probe' : 'Real-Time Tsunami Epicenter'}
          </div>
          <div style="font-size:13px;font-weight:800;margin-bottom:6px;">${escapeHtml(waveOrigin.place)}</div>
          <div style="font-size:11px;color:#cbd5e1;line-height:1.5;margin-bottom:10px;">
            <div><strong style="color:#f8fafc;">Coords:</strong> ${escapeHtml(formatCoordinates(waveOrigin.lat, stdLon))}</div>
            <div><strong style="color:#f8fafc;">Distance to Puget Sound:</strong> ${metrics.distanceKm.toLocaleString()} km (${metrics.distanceNm.toLocaleString()} nm)</div>
            <div><strong style="color:#f8fafc;">Wave Speed (c = √gd, 4,280m):</strong> ${TSUNAMI_WAVE_SPEED_KMH} km/h</div>
            <div><strong style="color:#FBBF24;">Estimated Travel Time:</strong> ${escapeHtml(metrics.travelTime)}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${renderAddToReportButton({
              id: `tsunami-probe-${waveOrigin.lat.toFixed(3)}-${stdLon.toFixed(3)}`,
              source: 'NOAA Geodesic Tsunami Model',
              title: `${waveOrigin.isClickedProbe ? 'Tsunami Wave Travel Estimate' : 'Tsunami Epicenter'} — ${waveOrigin.place}`,
              summary: `Coords ${formatCoordinates(waveOrigin.lat, stdLon)} · Distance to Puget Sound: ${metrics.distanceKm.toLocaleString()} km (${metrics.distanceNm.toLocaleString()} nm) · Est. Travel Time: ${metrics.travelTime} at ${TSUNAMI_WAVE_SPEED_KMH} km/h.`,
              timestamp: new Date(waveOrigin.time).toISOString(),
              url: 'https://www.tsunami.gov/',
            })}
            <button type="button" data-action="open-tsunami-bulletin"
              style="width:100%;background:#FBBF24;color:#05070a;font-weight:800;font-size:12px;padding:7px 10px;border-radius:6px;border:none;cursor:pointer;">
              View Latest Official NOAA Tsunami Bulletin
            </button>
          </div>
        </div>
      `;

      const originMarker = L.circleMarker([waveOrigin.lat, shiftedLon], {
        radius: 9,
        fillColor: waveOrigin.isClickedProbe ? '#FBBF24' : '#ef4444',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.9,
      })
        .bindPopup(originPopup, { maxWidth: 320 })
        .addTo(tsunamiGroupRef.current);

      if (waveOrigin.isClickedProbe) originMarker.openPopup();

      L.circleMarker([PUGET_SOUND_TARGET.lat, targetShiftedLon], {
        radius: 6,
        fillColor: '#38bdf8',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.9,
      })
        .bindTooltip(PUGET_SOUND_TARGET.name, { direction: 'top' })
        .addTo(tsunamiGroupRef.current);

      const trackPoints = generateGreatCircleTrack(
        waveOrigin.lat,
        stdLon,
        PUGET_SOUND_TARGET.lat,
        PUGET_SOUND_TARGET.lon,
        48
      ).map(([ptLat, ptLon]): [number, number] => [ptLat, projectLonForMode(ptLon, coordinateMode)]);
      L.polyline(trackPoints, { color: '#FBBF24', weight: 2, dashArray: '6, 6', opacity: 0.85 }).addTo(tsunamiGroupRef.current);

      generateWaveRings(waveOrigin.lat, stdLon).forEach((ring) => {
        const ringPoints = ring.points.map(([ptLat, ptLon]): [number, number] => [
          ptLat,
          projectLonForMode(ptLon, coordinateMode),
        ]);
        L.polygon(ringPoints, {
          color: ring.hours <= 1 ? '#FBBF24' : '#38bdf8',
          weight: ring.hours <= 1 ? 2 : 1.5,
          dashArray: ring.hours === 0.5 ? '3, 5' : '6, 8',
          fill: false,
          opacity: 0.8,
          interactive: false,
        }).addTo(tsunamiGroupRef.current);

        const labelHtml = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:800;color:#f8fafc;background:rgba(11,17,32,0.92);padding:2px 6px;border-radius:4px;border:1px solid ${ring.hours <= 1 ? '#FBBF24' : '#38bdf8'};white-space:nowrap;">${ring.label} (${ring.distanceKm.toLocaleString()} km)</div>`;
        L.marker([ring.labelLat, projectLonForMode(ring.labelLon, coordinateMode)], {
          icon: L.divIcon({ className: 'custom-wave-label', html: labelHtml, iconSize: [0, 0] }),
          interactive: false,
        }).addTo(tsunamiGroupRef.current);
      });
    }
  }, [waveOrigin, layers.tsunami, coordinateMode]);

  // 7. Render Live USGS Volcano Hazards
  useEffect(() => {
    if (!volcanoGroupRef.current || typeof L === 'undefined') return;
    volcanoGroupRef.current.clearLayers();
    if (layers.volcanoes) {
      volcanoes.forEach((v) => {
        const elevated = v.alertLevel !== 'NORMAL';
        const color = elevated ? '#ef4444' : '#F59E0B';
        const iconHtml = `<div style="width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:14px solid ${color};filter:drop-shadow(0 0 2px #05070a);"></div>`;
        const popupHtml = `
          <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:10px;border-radius:8px;min-width:230px;border:1px solid ${color};">
            <div style="font-size:11px;font-weight:800;color:#FBBF24;text-transform:uppercase;margin-bottom:4px;">USGS Volcano Monitor</div>
            <div style="font-size:13px;font-weight:800;margin-bottom:6px;">${escapeHtml(v.name)}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-bottom:8px;">
              <div><strong>Alert Level:</strong> ${escapeHtml(v.alertLevel)} (${escapeHtml(v.colorCode)})</div>
              <div><strong>Observatory:</strong> ${escapeHtml(v.observatory)}</div>
              <div><strong>Coords:</strong> ${escapeHtml(formatCoordinates(v.lat, v.lon))}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${renderAddToReportButton({
                id: `volcano-map-${v.id}`,
                source: `USGS ${v.observatory}`,
                title: `${v.name} Volcano — ${v.alertLevel} (${v.colorCode})`,
                summary: `Monitored volcano status: ${v.alertLevel} / Aviation Color Code ${v.colorCode} at ${formatCoordinates(v.lat, v.lon)}.`,
                url: v.url,
              })}
              <a href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer"
                 style="display:block;text-align:center;background:#FBBF24;color:#05070a;font-weight:800;font-size:11px;padding:6px;border-radius:6px;text-decoration:none;">
                Open USGS Volcano Status ↗
              </a>
            </div>
          </div>
        `;
        L.marker([v.lat, projectLonForMode(v.lon, coordinateMode)], {
          icon: L.divIcon({ className: 'volcano-marker', html: iconHtml, iconSize: [16, 14] }),
        })
          .bindPopup(popupHtml)
          .addTo(volcanoGroupRef.current);
      });
    }
  }, [volcanoes, layers.volcanoes, coordinateMode]);

  // 8. Render Live NOAA River Flood Gauges
  useEffect(() => {
    if (!floodGroupRef.current || typeof L === 'undefined') return;
    floodGroupRef.current.clearLayers();
    if (layers.floodGauges) {
      floodGauges.forEach((g) => {
        const fill =
          g.status === 'MAJOR' ? '#a855f7' : g.status === 'MODERATE' ? '#ef4444' : g.status === 'MINOR' ? '#f97316' : '#FBBF24';
        const popupHtml = `
          <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:10px;border-radius:8px;min-width:230px;border:1px solid ${fill};">
            <div style="font-size:11px;font-weight:800;color:${fill};text-transform:uppercase;margin-bottom:4px;">NOAA River Flood Gauge · ${escapeHtml(g.status)}</div>
            <div style="font-size:13px;font-weight:800;margin-bottom:6px;">${escapeHtml(g.location)} ${escapeHtml(g.state)}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-bottom:8px;">
              <div><strong>Observed Stage:</strong> ${escapeHtml(g.observed)} ${escapeHtml(g.units)}</div>
              <div><strong>Flood Stage:</strong> ${escapeHtml(g.floodStage)} ${escapeHtml(g.units)}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${renderAddToReportButton({
                id: `flood-map-${g.id}`,
                source: 'NOAA River Flood Gauge',
                title: `${g.location} ${g.state} — ${g.status} Flood Stage`,
                summary: `Observed river stage: ${g.observed} ${g.units} (Flood stage: ${g.floodStage} ${g.units}).`,
                url: g.url,
              })}
              <a href="${escapeHtml(g.url)}" target="_blank" rel="noopener noreferrer"
                 style="display:block;text-align:center;background:#FBBF24;color:#05070a;font-weight:800;font-size:11px;padding:6px;border-radius:6px;text-decoration:none;">
                Open NOAA Water Prediction ↗
              </a>
            </div>
          </div>
        `;
        L.circleMarker([g.lat, projectLonForMode(g.lon, coordinateMode)], {
          radius: 7,
          fillColor: fill,
          color: '#05070a',
          weight: 2,
          fillOpacity: 0.9,
        })
          .bindPopup(popupHtml)
          .addTo(floodGroupRef.current);
      });
    }
  }, [floodGauges, layers.floodGauges, coordinateMode]);

  // 9. NEXRAD Radar, EPA AQI, NOAA Smoke WMS/Tile Layers
  useEffect(() => {
    if (!radarGroupRef.current || typeof L === 'undefined') return;
    radarGroupRef.current.clearLayers();
    if (layers.radar) {
      L.tileLayer('https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png', {
        transparent: true,
        opacity: 0.55,
      }).addTo(radarGroupRef.current);
    }
  }, [layers.radar]);

  useEffect(() => {
    if (!aqiGroupRef.current || typeof L === 'undefined') return;
    aqiGroupRef.current.clearLayers();
    if (layers.aqi) {
      L.tileLayer.wms('https://mapservices.epa.gov/arcgis/services/OAR_OAQPS/AirNowLatestContoursCombined/MapServer/WMSServer', {
        layers: '1',
        format: 'image/png',
        transparent: true,
        opacity: 0.6,
      }).addTo(aqiGroupRef.current);
    }
  }, [layers.aqi]);

  useEffect(() => {
    if (!smokeGroupRef.current || typeof L === 'undefined') return;
    smokeGroupRef.current.clearLayers();
    if (layers.smoke) {
      L.tileLayer.wms('https://mapservices.epa.gov/arcgis/services/OAR_OAQPS/HMS_Smoke/MapServer/WMSServer', {
        layers: '0,1,2',
        format: 'image/png',
        transparent: true,
        opacity: 0.5,
      }).addTo(smokeGroupRef.current);
    }
  }, [layers.smoke]);

  // 10. NIFC Active Wildfire Perimeters (Mandatory 90-Day Rolling Filter + Fallback Field Parsing)
  useEffect(() => {
    if (!wildfireGroupRef.current || typeof L === 'undefined') return;
    wildfireGroupRef.current.clearLayers();
    if (layers.wildfire) {
      fetch(buildNifcWildfireQueryUrl())
        .then((res) => res.json())
        .then((data) => {
          if (data?.features) {
            L.geoJSON(data, {
              coordsToLatLng: (coords: [number, number]) =>
                new L.LatLng(coords[1], projectLonForMode(coords[0], coordinateMode)),
              style: (feature: any) => {
                const p = feature.properties || {};
                const pct = p.poly_PercentContained || p.PercentContained || 0;
                const color = pct === 100 ? '#94a3b8' : pct >= 50 ? '#F59E0B' : '#ef4444';
                return { color, weight: 2, fillColor: color, fillOpacity: 0.3, dashArray: '4, 4' };
              },
              onEachFeature: (feature: any, layer: any) => {
                const p = feature.properties || {};
                const name = p.poly_IncidentName || p.IncidentName || 'Active Wildfire';
                const acres = p.GISAcres || p.poly_GISAcres || p.IncidentSize || p.DailyAcres || 0;
                const pct = p.poly_PercentContained || p.PercentContained || 0;
                layer.bindPopup(
                  `<div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:10px;border-radius:8px;border:1px solid #ef4444;min-width:220px;">
                    <div style="font-size:11px;font-weight:800;color:#FBBF24;text-transform:uppercase;">NIFC Active Wildfire (90d)</div>
                    <div style="font-size:13px;font-weight:800;margin:4px 0;">${escapeHtml(name)}</div>
                    <div style="font-size:11px;color:#cbd5e1;margin-bottom:8px;"><strong>Size:</strong> ${Math.round(Number(acres)).toLocaleString()} acres · <strong>Contained:</strong> ${pct}%</div>
                    ${renderAddToReportButton({
                      id: `wildfire-map-${name}-${Math.round(Number(acres))}`,
                      source: 'NIFC Wildfire Perimeter',
                      title: `${name} Wildfire (${Math.round(Number(acres)).toLocaleString()} acres)`,
                      summary: `Active NIFC wildfire perimeter: ${Math.round(Number(acres)).toLocaleString()} acres, ${pct}% contained.`,
                    })}
                  </div>`
                );
              },
            }).addTo(wildfireGroupRef.current);
          }
        })
        .catch(() => {});
    }
  }, [layers.wildfire, coordinateMode]);

  // 11. Active DHS HIFLD Hospital Infrastructure Layer (services1.arcgis.com)
  useEffect(() => {
    if (!infraGroupRef.current || typeof L === 'undefined') return;
    infraGroupRef.current.clearLayers();
    if (layers.infra) {
      fetch(DHS_HIFLD_HOSPITALS_URL)
        .then((r) => r.json())
        .then((hospData) => {
          if (hospData?.features) {
            L.geoJSON(hospData, {
              coordsToLatLng: (coords: [number, number]) =>
                new L.LatLng(coords[1], projectLonForMode(coords[0], coordinateMode)),
              pointToLayer: (feature: any, latlng: any) => {
                const p = feature.properties || {};
                const iconHtml = `<div style="display:flex;align-items:center;justify-content:center;background:#0B1120;border:1.5px solid #38bdf8;border-radius:4px;color:#38bdf8;width:20px;height:20px;font-weight:800;font-size:11px;">H</div>`;
                return L.marker(latlng, { icon: L.divIcon({ className: 'infra-marker', html: iconHtml, iconSize: [20, 20] }) })
                  .bindPopup(`<div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:8px;border-radius:6px;border:1px solid #38bdf8;"><strong>${escapeHtml(p.NAME || 'Hospital')}</strong><br/><span style="font-size:11px;color:#cbd5e1;">Trauma: ${escapeHtml(p.TRAUMA || 'N/A')} · Beds: ${escapeHtml(p.BEDS || 'N/A')}</span></div>`);
              },
            }).addTo(infraGroupRef.current);
          }
        })
        .catch(() => {});
    }
  }, [layers.infra, coordinateMode]);

  // 12. Render Unified Common Operating Picture (COP) Discipline & ESF Markers
  useEffect(() => {
    if (!copGroupRef.current || typeof L === 'undefined') return;
    copGroupRef.current.clearLayers();
    copItems.forEach((item) => {
      if (!disciplineLayers[item.discipline]) return;
      const meta =
        DISCIPLINE_LAYERS_META.find((m) => m.key === item.discipline) || DISCIPLINE_LAYERS_META[0];
      const iconHtml = `<div style="display:flex;align-items:center;justify-content:center;background:${meta.color};border:2px solid #ffffff;border-radius:6px;color:#ffffff;padding:2px 5px;font-family:Arial,Helvetica,sans-serif;font-weight:800;font-size:10px;box-shadow:0 2px 6px rgba(0,0,0,0.65);white-space:nowrap;">${escapeHtml(meta.badge)}</div>`;
      const popupHtml = `
        <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:10px;border-radius:8px;min-width:240px;max-width:310px;border:1.5px solid ${meta.color};">
          <div style="font-size:11px;font-weight:800;color:#FBBF24;text-transform:uppercase;border-bottom:1px solid #243454;padding-bottom:5px;margin-bottom:6px;">
            COP · ${escapeHtml(meta.label)} (${escapeHtml(item.esfCode)})
          </div>
          <div style="font-size:13px;font-weight:800;margin-bottom:6px;">${escapeHtml(item.title)}</div>
          <div style="font-size:11px;color:#cbd5e1;line-height:1.45;margin-bottom:8px;">
            <div><strong style="color:#f8fafc;">Status:</strong> ${escapeHtml(item.status)}</div>
            <div><strong style="color:#f8fafc;">Attributes:</strong> ${escapeHtml(item.keyAttributes)}</div>
            <div><strong style="color:#f8fafc;">Coords:</strong> ${escapeHtml(formatCoordinates(item.lat, item.lon))}</div>
            <div><strong style="color:#f8fafc;">Reported By:</strong> ${escapeHtml(item.reportedBy)}</div>
          </div>
          ${renderAddToReportButton({
            id: `cop-item-${item.id}`,
            source: `COP · ${meta.label} (${item.esfCode})`,
            title: `${item.title} [${item.status}]`,
            summary: `${item.keyAttributes} · Coords: ${formatCoordinates(item.lat, item.lon)} (Reported by ${item.reportedBy}).`,
            timestamp: item.updatedAt,
          })}
        </div>
      `;
      L.marker([item.lat, projectLonForMode(item.lon, coordinateMode)], {
        icon: L.divIcon({ className: 'cop-discipline-marker', html: iconHtml, iconSize: [34, 20] }),
      })
        .bindPopup(popupHtml, { maxWidth: 320 })
        .addTo(copGroupRef.current);
    });
  }, [copItems, disciplineLayers, coordinateMode]);

  // 13. Focused Watch Center Threat Fly-To Marker & Highlight Ring
  useEffect(() => {
    if (!focusedTargetGroupRef.current || typeof L === 'undefined') return;
    focusedTargetGroupRef.current.clearLayers();
    if (!focusedTarget) return;

    const lon = projectLonForMode(focusedTarget.lon, coordinateMode);
    const latlng: [number, number] = [focusedTarget.lat, lon];

    L.circleMarker(latlng, {
      radius: 16,
      color: '#FBBF24',
      weight: 2.5,
      dashArray: '4, 4',
      fillColor: '#FBBF24',
      fillOpacity: 0.14,
      interactive: false,
    }).addTo(focusedTargetGroupRef.current);

    const popupHtml = `
      <div style="font-family:Arial,Helvetica,sans-serif;background:#0B1120;color:#f8fafc;padding:12px;border-radius:8px;min-width:250px;max-width:320px;border:1.5px solid #FBBF24;">
        <div style="font-size:11px;font-weight:800;color:#FBBF24;text-transform:uppercase;border-bottom:1px solid #243454;padding-bottom:5px;margin-bottom:6px;">
          Watch Center Focused Threat · ${focusedTarget.hasExactCoordinates ? 'Exact Coordinates' : 'Regional View'}
        </div>
        <div style="font-size:13px;font-weight:800;margin-bottom:6px;">${escapeHtml(focusedTarget.title)}</div>
        <div style="font-size:11px;color:#cbd5e1;line-height:1.45;margin-bottom:8px;">
          <div><strong style="color:#f8fafc;">Focus Area:</strong> ${escapeHtml(focusedTarget.locationLabel)}</div>
          <div><strong style="color:#f8fafc;">Coords:</strong> ${escapeHtml(formatCoordinates(focusedTarget.lat, focusedTarget.lon))}</div>
        </div>
        ${renderAddToReportButton({
          id: `focus-threat-${focusedTarget.signalId}`,
          source: `Watch Center (${focusedTarget.source})`,
          title: focusedTarget.title,
          summary: `Focused map view at ${focusedTarget.locationLabel} (${formatCoordinates(focusedTarget.lat, focusedTarget.lon)}).`,
          timestamp: focusedTarget.requestedAt,
        })}
      </div>
    `;

    const pin = L.circleMarker(latlng, {
      radius: 7,
      fillColor: '#38bdf8',
      color: '#ffffff',
      weight: 2.5,
      fillOpacity: 0.95,
    })
      .bindPopup(popupHtml, { maxWidth: 330 })
      .addTo(focusedTargetGroupRef.current);

    pin.openPopup();
  }, [focusedTarget, coordinateMode]);

  const coordModeBadge =
    coordinateMode === 'PACIFIC_180' ? 'Pacific 180° Mode' : 'Local Web Mercator (-180..180)';

  return (
    <div className={`absolute inset-0 z-0 w-full h-full cem-offline-map-grid ${mapStyle === 'dark' ? 'cem-osm-dark-tiles' : ''}`}>
      <div ref={mapRef} className="w-full h-full" />
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none absolute top-3 left-3 z-[400] px-3 py-1.5 rounded-md border text-xs font-bold shadow-lg ${
          tileHealth === 'LIVE_TILES'
            ? 'bg-[#0b0f19]/95 border-emerald-600 text-emerald-200'
            : 'bg-[#0b0f19]/95 border-[#FBBF24] text-[#FBBF24]'
        }`}
      >
        {tileHealth === 'LIVE_TILES'
          ? `Real-Time All-Hazards Map · ${coordModeBadge}`
          : `Offline Local Coordinate Grid · ${coordModeBadge}`}
        {activeLocalTileLayer ? ` · Overlay: ${activeLocalTileLayer.name}` : ''}
      </div>
    </div>
  );
};
