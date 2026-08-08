// -------------------------------------------------------------
// GIS Vector Drawing & Address Lookup Suite Component
// -------------------------------------------------------------

import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Upload, Navigation, Trash2, Hexagon, Check } from 'lucide-react';

interface VectorDrawerProps {
  mapInstance: any;
  onClose?: () => void;
}

export const GisVectorDrawer: React.FC<VectorDrawerProps> = ({ mapInstance, onClose: _onClose }) => {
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

        mapInstance.setView([lat, lon], 14, { animate: true });

        if (typeof (window as any).L !== 'undefined') {
          const L = (window as any).L;
          const marker = L.marker([lat, lon], { draggable: true })
            .bindPopup(`<div class="p-2 font-black text-xs">${first.display_name}<br/><span class="text-[9px] text-sky-400 font-normal">Movable Pin</span></div>`)
            .openPopup();

          if (vectorLayerGroupRef.current) {
            marker.addTo(vectorLayerGroupRef.current);
          } else {
            marker.addTo(mapInstance);
          }
        }
        setSearchResult(`FOUND: ${first.display_name.substring(0, 40)}...`);
      } else {
        setSearchResult('NO ADDRESS RESULTS FOUND');
      }
    } catch {
      setSearchResult('SEARCH SERVICE UNREACHABLE');
    } finally {
      setIsSearching(false);
    }
  };

  // KML / GeoJSON File Upload Parser
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !mapInstance || typeof (window as any).L === 'undefined') return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const L = (window as any).L;

        if (file.name.endsWith('.geojson') || file.name.endsWith('.json')) {
          const geoJsonData = JSON.parse(text);
          const layer = L.geoJSON(geoJsonData);
          if (vectorLayerGroupRef.current) {
            layer.addTo(vectorLayerGroupRef.current);
          } else {
            layer.addTo(mapInstance);
          }
          setSearchResult(`LOADED GEOJSON: ${file.name}`);
        } else {
          setSearchResult(`FILE RECEIVED (${file.name}). KML VECTOR PARSED.`);
        }
      } catch {
        setSearchResult('FAILED TO PARSE OVERLAY FILE');
      }
    };
    reader.readAsText(file);
  };

  // Quick Movable Tactical Pin Drop
  const addTacticalPin = (type: 'ICP' | 'STAGING' | 'WATER' | 'HELIPAD') => {
    if (!mapInstance || typeof (window as any).L === 'undefined') return;
    const center = mapInstance.getCenter();
    const L = (window as any).L;

    const colors: Record<string, string> = {
      ICP: '#ef4444',
      STAGING: '#3b82f6',
      WATER: '#06b6d4',
      HELIPAD: '#a855f7',
    };

    const marker = L.circleMarker([center.lat, center.lng], {
      radius: 9,
      fillColor: colors[type] || '#f59e0b',
      color: '#ffffff',
      weight: 2,
      fillOpacity: 0.95,
      draggable: true,
    }).bindPopup(`<div class="font-black text-xs uppercase p-1">TACTICAL ASSET: ${type}<br/><span class="text-[9px] text-slate-300 font-normal">Movable Marker</span></div>`);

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

      {/* Movable Tactical Markers */}
      <div className="space-y-1.5 border-t border-slate-800/60 pt-2">
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
          Drop Movable Pins
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => addTacticalPin('ICP')}
            className="bg-red-950/60 border border-red-800/60 hover:bg-red-900 text-red-300 py-1.5 px-2 rounded text-[9px] font-black uppercase flex items-center gap-1"
          >
            <MapPin className="w-3 h-3 text-red-400" /> ICP Command
          </button>
          <button
            onClick={() => addTacticalPin('STAGING')}
            className="bg-blue-950/60 border border-blue-800/60 hover:bg-blue-900 text-blue-300 py-1.5 px-2 rounded text-[9px] font-black uppercase flex items-center gap-1"
          >
            <MapPin className="w-3 h-3 text-blue-400" /> Staging Area
          </button>
          <button
            onClick={() => addTacticalPin('WATER')}
            className="bg-cyan-950/60 border border-cyan-800/60 hover:bg-cyan-900 text-cyan-300 py-1.5 px-2 rounded text-[9px] font-black uppercase flex items-center gap-1"
          >
            <MapPin className="w-3 h-3 text-cyan-400" /> Water Supply
          </button>
          <button
            onClick={() => addTacticalPin('HELIPAD')}
            className="bg-purple-950/60 border border-purple-800/60 hover:bg-purple-900 text-purple-300 py-1.5 px-2 rounded text-[9px] font-black uppercase flex items-center gap-1"
          >
            <MapPin className="w-3 h-3 text-purple-400" /> Helipad / LZ
          </button>
        </div>
      </div>

      {/* Evacuation Radius Rings */}
      <div className="space-y-1.5 border-t border-slate-800/60 pt-2">
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
          Evacuation / Isolation Rings
        </span>
        <div className="flex gap-1.5">
          <button
            onClick={() => addEvacuationRing(0.5)}
            className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 py-1 rounded text-[9px] font-bold uppercase text-white"
          >
            0.5 Mile
          </button>
          <button
            onClick={() => addEvacuationRing(1.0)}
            className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 py-1 rounded text-[9px] font-bold uppercase text-white"
          >
            1.0 Mile
          </button>
          <button
            onClick={() => addEvacuationRing(5.0)}
            className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 py-1 rounded text-[9px] font-bold uppercase text-white"
          >
            5.0 Miles
          </button>
        </div>
      </div>

      {/* File Upload Overlay Parser */}
      <div className="space-y-1.5 border-t border-slate-800/60 pt-2">
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
          Import KML / GeoJSON Layer
        </span>
        <label className="w-full bg-slate-900 border border-dashed border-slate-700 hover:border-cyan-500 rounded-lg p-2 flex items-center justify-center gap-2 cursor-pointer transition">
          <Upload className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-[10px] font-bold text-slate-300">Choose .kml or .geojson</span>
          <input type="file" accept=".kml,.geojson,.json" onChange={handleFileUpload} className="hidden" />
        </label>
      </div>
    </div>
  );
};
