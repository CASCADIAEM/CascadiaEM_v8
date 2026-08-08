// -------------------------------------------------------------
// GIS Map Canvas Leaflet Engine with Pacific Longitude Support
// -------------------------------------------------------------

import React, { useEffect, useRef } from 'react';
import { toPacificLon } from '../utils/gisGeoUtils';
import { generateWaveRings } from '../utils/tsunamiPhysics';

declare const L: any;

export interface MapCanvasProps {
  mapStyle: 'dark' | 'street' | 'topo' | 'satellite';
  layerUsgs: boolean;
  layerTsunami: boolean;
  layerRadar: boolean;
  layerAqi: boolean;
  layerSmoke: boolean;
  layerWildfire: boolean;
  layerInfra: boolean;
  quakes: any[];
  tsunamiData: { lat: number | null; lon: number | null; mag: number | null; place: string; time: number | null; level: string };
  onMapLoaded?: (mapInstance: any) => void;
}

export const GisMapCanvas: React.FC<MapCanvasProps> = ({
  mapStyle,
  layerUsgs,
  layerTsunami,
  layerRadar,
  layerAqi,
  layerSmoke,
  layerWildfire,
  layerInfra,
  quakes,
  tsunamiData,
  onMapLoaded,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);

  // Layer groups
  const usgsGroupRef = useRef<any>(null);
  const tsunamiGroupRef = useRef<any>(null);
  const radarGroupRef = useRef<any>(null);
  const aqiGroupRef = useRef<any>(null);
  const smokeGroupRef = useRef<any>(null);
  const wildfireGroupRef = useRef<any>(null);
  const infraGroupRef = useRef<any>(null);

  // 1. Initialize Map Container
  useEffect(() => {
    if (!mapRef.current || typeof L === 'undefined') return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        center: [35.0, 180.0], // Pacific Rim default centered view
        zoom: 4,
        zoomControl: false,
        attributionControl: false,
        worldCopyJump: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      usgsGroupRef.current = L.layerGroup().addTo(map);
      tsunamiGroupRef.current = L.layerGroup().addTo(map);
      radarGroupRef.current = L.layerGroup().addTo(map);
      aqiGroupRef.current = L.layerGroup().addTo(map);
      smokeGroupRef.current = L.layerGroup().addTo(map);
      wildfireGroupRef.current = L.layerGroup().addTo(map);
      infraGroupRef.current = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;
      if (onMapLoaded) onMapLoaded(map);
    }
  }, [onMapLoaded]);

  // 2. Base Tile Layer Switcher
  useEffect(() => {
    if (!mapInstanceRef.current || typeof L === 'undefined') return;
    if (tileLayerRef.current) mapInstanceRef.current.removeLayer(tileLayerRef.current);

    let tileUrl = '';
    switch (mapStyle) {
      case 'satellite':
        tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
        break;
      case 'street':
        tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
        break;
      case 'topo':
        tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';
        break;
      case 'dark':
      default:
        tileUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
        break;
    }

    tileLayerRef.current = L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(mapInstanceRef.current);
  }, [mapStyle]);

  // 3. Render USGS Seismic Markers
  useEffect(() => {
    if (!usgsGroupRef.current || typeof L === 'undefined') return;
    usgsGroupRef.current.clearLayers();

    if (layerUsgs) {
      const fortyEightHoursAgo = Date.now() - 48 * 60 * 60 * 1000;
      quakes.forEach((q) => {
        const mag = q.properties.mag || 0;
        const time = q.properties.time || Date.now();
        const lat = q.geometry.coordinates[1];
        const lon = toPacificLon(q.geometry.coordinates[0]);

        let color = '#facc15';
        let pulseColor = 'rgba(250, 204, 21, 0.4)';
        let baseSize = 12;
        let isMega = false;

        if (mag >= 8.0) {
          color = '#a855f7';
          pulseColor = 'rgba(168, 85, 247, 0.6)';
          baseSize = mag * 11.0;
          isMega = true;
        } else if (mag >= 6.0) {
          color = '#ef4444';
          pulseColor = 'rgba(239, 68, 68, 0.4)';
          baseSize = mag * 6.6;
        } else if (mag >= 4.0) {
          color = '#f97316';
          pulseColor = 'rgba(249, 115, 22, 0.4)';
          baseSize = mag * 4.4;
        } else {
          baseSize = Math.max(11, mag * 3.3);
        }

        const shouldPulse = time >= fortyEightHoursAgo;

        const markerHtml = `
          ${shouldPulse ? `<div class="${isMega ? 'quake-pulse-mega' : 'quake-pulse'}" style="width:${baseSize}px; height:${baseSize}px; background-color:${pulseColor};"></div>` : ''}
          <div class="quake-core" style="width:${baseSize * 0.6}px; height:${baseSize * 0.6}px; background-color:${color}; border-width:${isMega ? '3px' : '1px'}; border-color:#000;"></div>
        `;

        const popupHtml = `
          <div class="text-sm p-3 font-sans min-w-[200px] select-text">
            <div class="font-black text-white uppercase border-b border-slate-700 pb-1.5 mb-1.5 tracking-wider text-xs">
              ⚡ USGS SEISMIC EVENT
            </div>
            <div><span class="text-slate-400 uppercase text-[9px] block font-bold">Magnitude</span><span class="text-white font-mono font-black text-sm">M ${mag.toFixed(1)}</span></div>
            <div><span class="text-slate-400 uppercase text-[9px] block font-bold">Location</span><span class="text-white font-black text-[11px] block">${q.properties.place || 'UNKNOWN'}</span></div>
          </div>
        `;

        const customIcon = L.divIcon({
          className: isMega ? 'quake-container-mega' : 'quake-container',
          html: markerHtml,
          iconSize: [0, 0],
        });

        L.marker([lat, lon], { icon: customIcon }).bindPopup(popupHtml).addTo(usgsGroupRef.current);
      });
    }
  }, [quakes, layerUsgs]);

  // 4. Render NOAA Tsunami Epicenter & Concentric Wave Rings
  useEffect(() => {
    if (!tsunamiGroupRef.current || typeof L === 'undefined') return;
    tsunamiGroupRef.current.clearLayers();

    if (layerTsunami && tsunamiData.lat != null && tsunamiData.lon != null) {
      const shiftedLon = toPacificLon(tsunamiData.lon);

      // Epicenter marker
      L.circleMarker([tsunamiData.lat, shiftedLon], {
        radius: 9,
        fillColor: '#ef4444',
        color: '#fff',
        weight: 2,
        fillOpacity: 0.8,
      }).addTo(tsunamiGroupRef.current);

      // Wave propagation rings
      const rings = generateWaveRings(tsunamiData.lat, shiftedLon);
      rings.forEach((ring) => {
        L.circle([tsunamiData.lat, shiftedLon], {
          radius: ring.radiusMeters,
          color: '#60a5fa',
          weight: 1.5,
          dashArray: '5, 10',
          fill: false,
          opacity: 0.5,
        }).addTo(tsunamiGroupRef.current);

        const labelHtml = `<div class="text-[9px] font-mono font-black text-sky-400 bg-slate-950/80 px-1.5 py-0.5 rounded border border-sky-500/30 whitespace-nowrap uppercase tracking-wider">+${ring.hour} HR ETA</div>`;
        const labelIcon = L.divIcon({ className: 'custom-wave-label', html: labelHtml, iconSize: [0, 0] });
        L.marker([ring.labelLat, ring.labelLon], { icon: labelIcon, interactive: false }).addTo(tsunamiGroupRef.current);
      });
    }
  }, [tsunamiData, layerTsunami]);

  // 5. Render NEXRAD Weather Radar WMS Layer
  useEffect(() => {
    if (!radarGroupRef.current || typeof L === 'undefined') return;
    radarGroupRef.current.clearLayers();

    if (layerRadar) {
      L.tileLayer('https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png', {
        layers: 'nexrad-n0q-900913',
        format: 'image/png',
        transparent: true,
        opacity: 0.55,
      }).addTo(radarGroupRef.current);
    }
  }, [layerRadar]);

  // 6. Render EPA AQI WMS Layer
  useEffect(() => {
    if (!aqiGroupRef.current || typeof L === 'undefined') return;
    aqiGroupRef.current.clearLayers();

    if (layerAqi) {
      L.tileLayer.wms('https://mapservices.epa.gov/arcgis/services/OAR_OAQPS/AirNowLatestContoursCombined/MapServer/WMSServer', {
        layers: '1',
        format: 'image/png',
        transparent: true,
        opacity: 0.6,
      }).addTo(aqiGroupRef.current);
    }
  }, [layerAqi]);

  // 7. Render NESDIS Smoke WMS Layer
  useEffect(() => {
    if (!smokeGroupRef.current || typeof L === 'undefined') return;
    smokeGroupRef.current.clearLayers();

    if (layerSmoke) {
      L.tileLayer.wms('https://mapservices.epa.gov/arcgis/services/OAR_OAQPS/HMS_Smoke/MapServer/WMSServer', {
        layers: '0,1,2',
        format: 'image/png',
        transparent: true,
        opacity: 0.5,
      }).addTo(smokeGroupRef.current);
    }
  }, [layerSmoke]);

  // 8. Render NIFC Wildfire Geometry Layer
  useEffect(() => {
    if (!wildfireGroupRef.current || typeof L === 'undefined') return;
    wildfireGroupRef.current.clearLayers();

    if (layerWildfire) {
      fetch(
        `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query?where=1=1&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=*&f=geojson`
      )
        .then((res) => res.json())
        .then((data) => {
          if (data && data.features) {
            L.geoJSON(data, {
              coordsToLatLng: (coords: [number, number]) => new L.LatLng(coords[1], toPacificLon(coords[0])),
              style: (feature: any) => {
                const pct = feature.properties.poly_PercentContained || feature.properties.PercentContained || 0;
                let color = '#ef4444';
                if (pct === 100) color = '#94a3b8';
                else if (pct >= 50) color = '#f59e0b';
                return { color, weight: 1.5, fillColor: color, fillOpacity: 0.3, dashArray: '3, 5' };
              },
            }).addTo(wildfireGroupRef.current);
          }
        })
        .catch(() => {});
    }
  }, [layerWildfire]);

  // 9. Render HIFLD Infrastructure Layer
  useEffect(() => {
    if (!infraGroupRef.current || typeof L === 'undefined') return;
    infraGroupRef.current.clearLayers();

    if (layerInfra) {
      fetch(
        'https://services1.arcgis.com/Hp6G80Pky0om7QvQ/arcgis/rest/services/Hospitals_1/FeatureServer/0/query?where=TRAUMA NOT LIKE \'NOT AVAILABLE\'&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=NAME,TYPE,TRAUMA,BEDS&f=geojson'
      )
        .then((r) => r.json())
        .then((hospData) => {
          if (hospData && hospData.features) {
            L.geoJSON(hospData, {
              coordsToLatLng: (coords: [number, number]) => new L.LatLng(coords[1], toPacificLon(coords[0])),
              pointToLayer: (_feature: any, latlng: any) => {
                const iconHtml = `<div class="flex items-center justify-center bg-slate-900 border border-blue-500 rounded text-blue-400 shadow-md" style="width:20px; height:20px;"><span class="text-[11px] font-black">H</span></div>`;
                return L.marker(latlng, { icon: L.divIcon({ className: 'infra-marker', html: iconHtml, iconSize: [0, 0] }) });
              },
            }).addTo(infraGroupRef.current);
          }
        })
        .catch(() => {});
    }
  }, [layerInfra]);

  return <div ref={mapRef} className="absolute inset-0 z-0 w-full h-full" />;
};
