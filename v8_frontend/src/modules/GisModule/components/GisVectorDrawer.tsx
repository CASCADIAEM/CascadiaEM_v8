// -------------------------------------------------------------
// GIS Vector Drawing & Address Lookup Suite Component
// -------------------------------------------------------------

import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Upload, Navigation, Trash2, Hexagon, Check } from 'lucide-react';
import { projectLonForMode, type MapCoordinateMode } from '../utils/gisGeoUtils';
import { extractKmzArchive } from '../../watchOfficer/kmzExtractor';
import {
  computeVectorFeaturesBounds,
  parseLocalGeoJson,
  parseLocalKml,
  type LocalVectorFeature,
} from '../../watchOfficer/localMapLibraryStore';

interface VectorDrawerProps {
  mapInstance: any;
  coordinateMode?: MapCoordinateMode;
  onClose?: () => void;
}

export const GisVectorDrawer: React.FC<VectorDrawerProps> = ({
  mapInstance,
  coordinateMode = 'PACIFIC_180',
  onClose: _onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<string | null>(null);

  // Polygon Drawing State
  const [isDrawingPolygon, setIsDrawingPolygon] = useState(false);
  const polygonPointsRef = useRef<[number, number][]>([]);
  const tempPolylineRef = useRef<any>(null);
  const vectorLayerGroupRef = useRef<any>(null);

  // Initialize Custom Vector Layer Group on Map
  useEffect(() => {
    if (!mapInstance || typeof (window as any).L === 'undefined') return;
    const L = (window as any).L;

    if (!vectorLayerGroupRef.current) {
      const group = L.layerGroup().addTo(mapInstance);
      vectorLayerGroupRef.current = group;
    }
  }, [mapInstance]);

  // Polygon Click Handler on Map
  useEffect(() => {
    if (!mapInstance || !isDrawingPolygon || typeof (window as any).L === 'undefined') return;
    const L = (window as any).L;

    const handleMapClick = (e: any) => {
      const { lat, lng } = e.latlng;
      polygonPointsRef.current.push([lat, lng]);

      // Remove previous draft polyline
      if (tempPolylineRef.current) {
        mapInstance.removeLayer(tempPolylineRef.current);
      }

      // Draw active draft polyline
      if (polygonPointsRef.current.length > 1) {
        tempPolylineRef.current = L.polyline(polygonPointsRef.current, {
          color: '#38bdf8',
          weight: 3,
          dashArray: '5, 5',
        }).addTo(mapInstance);
      }
    };

    mapInstance.on('click', handleMapClick);
    return () => {
      mapInstance.off('click', handleMapClick);
    };
  }, [mapInstance, isDrawingPolygon]);

  // Finish Polygon Drawing
  const finishPolygon = () => {
    if (!mapInstance || typeof (window as any).L === 'undefined') return;
    const L = (window as any).L;

    if (tempPolylineRef.current) {
      mapInstance.removeLayer(tempPolylineRef.current);
      tempPolylineRef.current = null;
    }

    if (polygonPointsRef.current.length >= 3) {
      const polygon = L.polygon(polygonPointsRef.current, {
        color: '#0284c7',
        fillColor: '#38bdf8',
        fillOpacity: 0.35,
        weight: 2,
      }).bindPopup(`<div class="font-black text-xs uppercase p-1">CUSTOM INCIDENT POLYGON ZONE</div>`);

      if (vectorLayerGroupRef.current) {
        polygon.addTo(vectorLayerGroupRef.current);
      } else {
        polygon.addTo(mapInstance);
      }
      setSearchResult(`POLYGON ZONE CREATED (${polygonPointsRef.current.length} VERTICES)`);
    } else {
      setSearchResult('POLYGON REQUIRES AT LEAST 3 POINTS');
    }

    polygonPointsRef.current = [];
    setIsDrawingPolygon(false);
  };

  // Clear All Custom Vector Shapes & Markers
  const clearAllShapes = () => {
    if (vectorLayerGroupRef.current) {
      vectorLayerGroupRef.current.clearLayers();
    }
    if (tempPolylineRef.current && mapInstance) {
      mapInstance.removeLayer(tempPolylineRef.current);
      tempPolylineRef.current = null;
    }
    polygonPointsRef.current = [];
    setIsDrawingPolygon(false);
    setSearchResult('ALL CUSTOM VECTOR SHAPES CLEARED');
  };

  // Address Geocoding Search (OSM Nominatim)
  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !mapInstance) return;

    setIsSearching(true);
    setSearchResult(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const first = data[0];
        const lat = parseFloat(first.lat);
        const lon = parseFloat(first.lon);
        const projectedLon = projectLonForMode(lon, coordinateMode);

        mapInstance.setView([lat, projectedLon], 14, { animate: true });

        if (typeof (window as any).L !== 'undefined') {
          const L = (window as any).L;
          const marker = L.marker([lat, projectedLon], { draggable: true })
            .bindPopup(
              `<div class="p-2 font-black text-xs">${first.display_name}<br/><span class="text-[11px] text-sky-400 font-normal">Movable Incident Pin</span></div>`
            )
            .openPopup();

          if (vectorLayerGroupRef.current) {
            marker.addTo(vectorLayerGroupRef.current);
          } else {
            marker.addTo(mapInstance);
          }
        }
        setSearchResult(`Found: ${first.display_name.substring(0, 48)}`);
      } else {
        setSearchResult('No address results found.');
      }
    } catch {
      setSearchResult('Address search service unreachable (offline).');
    } finally {
      setIsSearching(false);
    }
  };

  // Render parsed KML / KMZ / GeoJSON LocalVectorFeatures cleanly onto the active map coordinate mode
  const renderImportedVectorFeatures = (features: LocalVectorFeature[]) => {
    if (!mapInstance || typeof (window as any).L === 'undefined' || features.length === 0) return;
    const L = (window as any).L;
    const targetGroup = vectorLayerGroupRef.current || mapInstance;

    for (const feat of features) {
      const color = feat.color || '#38bdf8';
      if (feat.geometryType === 'Point' && feat.coordinates[0]) {
        const [lon, lat] = feat.coordinates[0];
        L.circleMarker([lat, projectLonForMode(lon, coordinateMode)], {
          radius: 7,
          fillColor: color,
          color: '#ffffff',
          weight: 2,
          fillOpacity: 0.9,
        })
          .bindPopup(`<div class="font-bold text-xs p-1">${feat.name}</div>`)
          .addTo(targetGroup);
      } else if (feat.geometryType === 'LineString' && feat.coordinates.length >= 2) {
        const latlngs = feat.coordinates.map(([lon, lat]) => [
          lat,
          projectLonForMode(lon, coordinateMode),
        ]);
        L.polyline(latlngs, { color, weight: 3, opacity: 0.9 })
          .bindPopup(`<div class="font-bold text-xs p-1">${feat.name}</div>`)
          .addTo(targetGroup);
      } else if (feat.geometryType === 'Polygon' && feat.coordinates.length >= 3) {
        const latlngs = feat.coordinates.map(([lon, lat]) => [
          lat,
          projectLonForMode(lon, coordinateMode),
        ]);
        L.polygon(latlngs, { color, fillColor: color, fillOpacity: 0.25, weight: 2 })
          .bindPopup(`<div class="font-bold text-xs p-1">${feat.name}</div>`)
          .addTo(targetGroup);
      }
    }

    const bounds = computeVectorFeaturesBounds(features);
    if (bounds && typeof mapInstance.fitBounds === 'function') {
      const [minLon, minLat, maxLon, maxLat] = bounds;
      mapInstance.fitBounds(
        [
          [minLat, projectLonForMode(minLon, coordinateMode)],
          [maxLat, projectLonForMode(maxLon, coordinateMode)],
        ],
        { padding: [24, 24], maxZoom: 14 }
      );
    }
  };

  // KML / KMZ / GeoJSON File Upload Parser
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !mapInstance || typeof (window as any).L === 'undefined') return;
    const lowerName = file.name.toLowerCase();

    try {
      if (lowerName.endsWith('.kmz')) {
        const buffer = await file.arrayBuffer();
        const extracted = await extractKmzArchive(buffer);
        const features = extracted.kmlTexts.flatMap((kml) => parseLocalKml(kml, file.name));
        if (features.length > 0) {
          renderImportedVectorFeatures(features);
          setSearchResult(`Loaded KMZ: ${file.name} (${features.length} feature(s))`);
        } else {
          setSearchResult(`KMZ extracted (${file.name}), no vector geometries found.`);
        }
      } else if (lowerName.endsWith('.kml')) {
        const text = await file.text();
        const features = parseLocalKml(text, file.name);
        if (features.length > 0) {
          renderImportedVectorFeatures(features);
          setSearchResult(`Loaded KML: ${file.name} (${features.length} feature(s))`);
        } else {
          setSearchResult(`KML parsed (${file.name}), no vector geometries found.`);
        }
      } else if (lowerName.endsWith('.geojson') || lowerName.endsWith('.json')) {
        const text = await file.text();
        const features = parseLocalGeoJson(text, file.name);
        if (features.length > 0) {
          renderImportedVectorFeatures(features);
          setSearchResult(`Loaded GeoJSON: ${file.name} (${features.length} feature(s))`);
        } else {
          setSearchResult(`GeoJSON parsed (${file.name}), no geometries found.`);
        }
      } else {
        setSearchResult(`Unsupported file format: ${file.name}`);
      }
    } catch {
      setSearchResult('Failed to parse overlay file (.kml, .kmz, or .geojson).');
    } finally {
      e.target.value = '';
    }
  };

  // Quick Movable Incident Facility / Resource Pin Drop (Plain NIMS Terminology)
  const addIncidentPin = (type: 'ICP' | 'STAGING' | 'WATER' | 'HELIPAD') => {
    if (!mapInstance || typeof (window as any).L === 'undefined') return;
    const center = mapInstance.getCenter();
    const L = (window as any).L;

    const colors: Record<string, string> = {
      ICP: '#ef4444',
      STAGING: '#3b82f6',
      WATER: '#06b6d4',
      HELIPAD: '#a855f7',
    };

    const labels: Record<string, string> = {
      ICP: 'Incident Command Post (ICP)',
      STAGING: 'Staging Area',
      WATER: 'Water Supply Point',
      HELIPAD: 'Helipad / Landing Zone',
    };

    const marker = L.circleMarker([center.lat, center.lng], {
      radius: 9,
      fillColor: colors[type] || '#f59e0b',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 0.95,
      draggable: true,
    }).bindPopup(
      `<div class="font-bold text-xs p-1">ICS Facility: ${labels[type] || type}<br/><span class="text-[11px] text-slate-300 font-normal">Movable Incident Map Pin</span></div>`
    );

    if (vectorLayerGroupRef.current) {
      marker.addTo(vectorLayerGroupRef.current);
    } else {
      marker.addTo(mapInstance);
    }
  };

  // Add Blast/Evacuation Radius Circle
  const addEvacuationRing = (radiusMiles: number) => {
    if (!mapInstance || typeof (window as any).L === 'undefined') return;
    const center = mapInstance.getCenter();
    const L = (window as any).L;
    const radiusMeters = radiusMiles * 1609.34;

    const circle = L.circle([center.lat, center.lng], {
      radius: radiusMeters,
      color: '#ef4444',
      weight: 2,
      dashArray: '4, 8',
      fillColor: '#ef4444',
      fillOpacity: 0.15,
    }).bindPopup(`<div class="font-black text-xs uppercase p-1">${radiusMiles} MILE ISOLATION ZONE</div>`);

    if (vectorLayerGroupRef.current) {
      circle.addTo(vectorLayerGroupRef.current);
    } else {
      circle.addTo(mapInstance);
    }
  };

  return (
    <div className="space-y-4 text-slate-100 font-sans">
      <div className="flex justify-between items-center border-b border-[#1E293B]/60 pb-2">
        <span className="text-[10px] font-mono font-black uppercase text-cyan-400 flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5" /> Vector Drawing & Geocoding Suite
        </span>
        <button
          onClick={clearAllShapes}
          className="bg-red-950/80 border border-red-800 text-red-400 hover:bg-red-900 px-2 py-1 rounded text-[9px] font-bold uppercase flex items-center gap-1 transition"
          title="Clear all custom vector shapes & markers"
        >
          <Trash2 className="w-3 h-3" /> Clear Shapes
        </button>
      </div>

      {/* Polygon Drawing Tool */}
      <div className="space-y-1.5 bg-black/30 p-2.5 rounded-xl border border-slate-800">
        <span className="text-[9px] font-bold text-slate-300 uppercase tracking-wider block">
          Custom Polygon Tool
        </span>
        <div className="flex gap-2">
          {!isDrawingPolygon ? (
            <button
              onClick={() => {
                setIsDrawingPolygon(true);
                polygonPointsRef.current = [];
                setSearchResult('CLICK MAP TO DRAW POLYGON VERTICES');
              }}
              className="flex-1 bg-cyan-950/80 border border-cyan-700 hover:bg-cyan-900 text-cyan-300 py-1.5 rounded text-[9px] font-black uppercase flex items-center justify-center gap-1 transition"
            >
              <Hexagon className="w-3.5 h-3.5 text-cyan-400" /> Start Polygon
            </button>
          ) : (
            <button
              onClick={finishPolygon}
              className="flex-1 bg-emerald-950/80 border border-emerald-700 hover:bg-emerald-900 text-emerald-300 py-1.5 rounded text-[9px] font-black uppercase flex items-center justify-center gap-1 transition animate-pulse"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400" /> Finish Polygon
            </button>
          )}
        </div>
      </div>

      {/* Address Search */}
      <form onSubmit={handleAddressSearch} className="space-y-1.5">
        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
          Address / Landmark Search
        </label>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="e.g. 701 5th Ave, Seattle..."
            className="flex-grow bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
        {searchResult && (
          <div className="text-[9px] font-mono text-cyan-400 font-bold bg-cyan-950/40 p-1.5 rounded border border-cyan-800/40 mt-1">
            {searchResult}
          </div>
        )}
      </form>

      {/* Movable Incident Facility Pins */}
      <div className="space-y-1.5 border-t border-slate-800/60 pt-2">
        <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
          Drop Incident Map Pins
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => addIncidentPin('ICP')}
            title="Place an Incident Command Post (ICP) marker at the map center"
            className="bg-red-950/60 border border-red-800/60 hover:bg-red-900 text-red-200 py-1.5 px-2 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-red-300 shrink-0" aria-hidden="true" />
            <span>ICP Command</span>
          </button>
          <button
            type="button"
            onClick={() => addIncidentPin('STAGING')}
            title="Place a Staging Area marker at the map center"
            className="bg-blue-950/60 border border-blue-800/60 hover:bg-blue-900 text-blue-200 py-1.5 px-2 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-blue-300 shrink-0" aria-hidden="true" />
            <span>Staging Area</span>
          </button>
          <button
            type="button"
            onClick={() => addIncidentPin('WATER')}
            title="Place a Water Supply Point marker at the map center"
            className="bg-cyan-950/60 border border-cyan-800/60 hover:bg-cyan-900 text-cyan-200 py-1.5 px-2 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>Water Supply</span>
          </button>
          <button
            type="button"
            onClick={() => addIncidentPin('HELIPAD')}
            title="Place a Helipad / Landing Zone marker at the map center"
            className="bg-purple-950/60 border border-purple-800/60 hover:bg-purple-900 text-purple-200 py-1.5 px-2 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-purple-300 shrink-0" aria-hidden="true" />
            <span>Helipad / LZ</span>
          </button>
        </div>
      </div>

      {/* Evacuation Radius Rings */}
      <div className="space-y-1.5 border-t border-slate-800/60 pt-2">
        <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
          Evacuation / Isolation Rings
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => addEvacuationRing(0.5)}
            title="Draw a 0.5-mile isolation radius around the map center"
            className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 py-1.5 rounded text-[11px] font-bold text-white cursor-pointer"
          >
            0.5 Mile
          </button>
          <button
            type="button"
            onClick={() => addEvacuationRing(1.0)}
            title="Draw a 1.0-mile isolation radius around the map center"
            className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 py-1.5 rounded text-[11px] font-bold text-white cursor-pointer"
          >
            1.0 Mile
          </button>
          <button
            type="button"
            onClick={() => addEvacuationRing(5.0)}
            title="Draw a 5.0-mile isolation radius around the map center"
            className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 py-1.5 rounded text-[11px] font-bold text-white cursor-pointer"
          >
            5.0 Miles
          </button>
        </div>
      </div>

      {/* File Upload Overlay Parser (KML / KMZ / GeoJSON) */}
      <div className="space-y-1.5 border-t border-slate-800/60 pt-2">
        <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
          Import KML / KMZ / GeoJSON Layer
        </span>
        <label className="w-full bg-slate-900 border border-dashed border-slate-600 hover:border-cyan-400 rounded-lg p-2.5 flex items-center justify-center gap-2 cursor-pointer transition">
          <Upload className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold text-slate-200">Choose .kml, .kmz, or .geojson</span>
          <input
            type="file"
            accept=".kml,.kmz,.geojson,.json"
            onChange={handleFileUpload}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
};
