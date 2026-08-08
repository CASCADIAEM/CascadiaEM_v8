// -------------------------------------------------------------
// GIS COP Master Canvas Module Hub (GisModule.tsx)
// -------------------------------------------------------------

import React, { useState, useEffect, useCallback } from 'react';
import { GisMapCanvas } from './components/GisMapCanvas';
import { GisDraggableOverlay } from './components/GisDraggableOverlay';
import { GisLayerConfigPanel } from './components/GisLayerConfigPanel';
import { GisTsunamiBanner } from './components/GisTsunamiBanner';
import { calculateTsunamiThreatMetrics, type TsunamiThreatMetrics } from './utils/tsunamiPhysics';
import { toPacificLon } from './utils/gisGeoUtils';
import { Layers } from 'lucide-react';

export const GisModule: React.FC = () => {
  // Map State
  const [mapStyle, setMapStyle] = useState<'dark' | 'street' | 'topo' | 'satellite'>('dark');
  const [mapInstance, setMapInstance] = useState<any>(null);

  // Layer Toggles
  const [layerUsgs, setLayerUsgs] = useState(true);
  const [layerTsunami, setLayerTsunami] = useState(true);
  const [layerRadar, setLayerRadar] = useState(true);
  const [layerAqi, setLayerAqi] = useState(false);
  const [layerSmoke, setLayerSmoke] = useState(false);
  const [layerWildfire, setLayerWildfire] = useState(true);
  const [layerInfra, setLayerInfra] = useState(false);

  // HUD Window Toggles
  const [showConfig, setShowConfig] = useState(true); // Master control window open by default
  const [overlayTimezones, setOverlayTimezones] = useState(true);
  const [overlayTsunamiBanner, setOverlayTsunamiBanner] = useState(true);

  // System Status & Clocks
  const [globalStatus, setGlobalStatus] = useState<'ONLINE' | 'SYNCING' | 'OFFLINE'>('ONLINE');
  const [lastRefreshTime, setLastRefreshTime] = useState(new Date().toLocaleTimeString());
  const [clocks, setClocks] = useState({ utc: '', et: '', pt: '', akt: '', ht: '' });

  // Live Data Feeds
  const [quakes, setQuakes] = useState<any[]>([]);
  const [tsunamiData] = useState<{
    lat: number | null;
    lon: number | null;
    mag: number | null;
    place: string;
    time: number | null;
    level: string;
  }>({
    lat: 46.5,
    lon: -125.2,
    mag: 7.2,
    place: 'OFFSHORE CASCADIA SUBDUCTION ZONE',
    time: Date.now() - 30 * 60 * 1000,
    level: 'RED',
  });

  const [tsunamiThreat, setTsunamiThreat] = useState<TsunamiThreatMetrics>({
    targetArea: 'PUGET SOUND / SEATTLE, WA',
    travelTime: '0H 25M',
    potentialImpact: 'CRITICAL THREAT',
    countdown: '00:24:50',
    colorClass: 'text-red-500 font-black animate-pulse',
    absoluteEtaTimestamp: Date.now() + 25 * 60 * 1000,
  });

  // 1. Clock Updates
  useEffect(() => {
    const updateClocks = () => {
      const now = new Date();
      const opts: Intl.DateTimeFormatOptions = {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      };
      setClocks({
        utc: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'UTC' }),
        et: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'America/New_York' }),
        pt: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'America/Los_Angeles' }),
        akt: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'America/Anchorage' }),
        ht: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'Pacific/Honolulu' }),
      });
    };
    updateClocks();
    const interval = setInterval(updateClocks, 1000);
    return () => clearInterval(interval);
  }, []);

  // 2. Fetch Live USGS Earthquakes & NOAA Tsunami Telemetry
  const fetchFeeds = useCallback(async () => {
    setGlobalStatus('SYNCING');
    try {
      if (layerUsgs) {
        const res = await fetch(
          `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson?nocache=${Date.now()}`
        );
        if (res.ok) {
          const data = await res.json();
          const seventyTwoHoursAgo = Date.now() - 72 * 60 * 60 * 1000;
          const filtered = (data.features || []).filter(
            (f: any) => f.properties.mag >= 2.5 && f.properties.time >= seventyTwoHoursAgo
          );
          setQuakes(filtered);
        }
      }

      if (layerTsunami && tsunamiData.lat && tsunamiData.lon && tsunamiData.time) {
        const metrics = calculateTsunamiThreatMetrics(
          tsunamiData.lat,
          tsunamiData.lon,
          tsunamiData.time,
          tsunamiData.level as any
        );
        setTsunamiThreat(metrics);
      }

      setGlobalStatus('ONLINE');
      setLastRefreshTime(new Date().toLocaleTimeString());
    } catch {
      setGlobalStatus('OFFLINE');
    }
  }, [layerUsgs, layerTsunami, tsunamiData]);

  useEffect(() => {
    fetchFeeds();
    const interval = setInterval(fetchFeeds, 60000);
    return () => clearInterval(interval);
  }, [fetchFeeds]);

  // Snap map to Washington State sector
  const snapToWashington = () => {
    if (mapInstance) {
      mapInstance.setView([47.3, toPacificLon(-120.5)], 7, { animate: true });
    }
  };

  return (
    <div className="h-full w-full relative bg-slate-950 flex flex-col font-sans overflow-hidden select-none">
      {/* Base Leaflet Map Canvas */}
      <GisMapCanvas
        mapStyle={mapStyle}
        layerUsgs={layerUsgs}
        layerTsunami={layerTsunami}
        layerRadar={layerRadar}
        layerAqi={layerAqi}
        layerSmoke={layerSmoke}
        layerWildfire={layerWildfire}
        layerInfra={layerInfra}
        quakes={quakes}
        tsunamiData={tsunamiData}
        onMapLoaded={setMapInstance}
      />

      {/* Single Unified Action Control Launcher */}
      <div className="absolute top-4 right-4 z-[1000] flex gap-2 items-center pointer-events-auto">
        <button
          onClick={() => setShowConfig(!showConfig)}
          className="bg-[#131B2F]/95 border border-[#1E293B] hover:border-emerald-500 text-emerald-400 px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-black uppercase tracking-wider transition"
        >
          <Layers className="w-4 h-4" /> Master Layers & Control Panel
        </button>
      </div>

      {/* Clock HUD Window */}
      {overlayTimezones && (
        <GisDraggableOverlay style={{ top: '1rem', left: '25%' }}>
          <div className="bg-[#1a1e29]/95 border border-slate-800/80 rounded-xl px-5 py-2.5 shadow-2xl flex items-center gap-6 font-mono text-xs tracking-wider text-white">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-bold">UTC</span>
              <span className="font-black">{clocks.utc}</span>
            </div>
            <div className="w-px h-4 bg-slate-800" />
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-bold">ET</span>
              <span className="font-black">{clocks.et}</span>
            </div>
            <div className="w-px h-4 bg-slate-800" />
            <div className="flex items-center gap-2 bg-[#d97706]/10 border border-[#d97706]/30 px-3 py-1 rounded-lg">
              <span className="text-[#facc15] font-black">PT</span>
              <span className="text-[#facc15] font-black">{clocks.pt}</span>
            </div>
            <div className="w-px h-4 bg-slate-800" />
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-bold">AKT</span>
              <span className="font-black">{clocks.akt}</span>
            </div>
          </div>
        </GisDraggableOverlay>
      )}

      {/* Master Control & Layer Panel Window (Houses Layers, Vector Tools, Address Search, & ICS-201 Exporter) */}
      {showConfig && (
        <GisLayerConfigPanel
          mapStyle={mapStyle}
          setMapStyle={setMapStyle}
          layerUsgs={layerUsgs}
          setLayerUsgs={setLayerUsgs}
          layerTsunami={layerTsunami}
          setLayerTsunami={setLayerTsunami}
          layerRadar={layerRadar}
          setLayerRadar={setLayerRadar}
          layerAqi={layerAqi}
          setLayerAqi={setLayerAqi}
          layerSmoke={layerSmoke}
          setLayerSmoke={setLayerSmoke}
          layerWildfire={layerWildfire}
          setLayerWildfire={setLayerWildfire}
          layerInfra={layerInfra}
          setLayerInfra={setLayerInfra}
          overlayTimezones={overlayTimezones}
          setOverlayTimezones={setOverlayTimezones}
          overlayTsunamiBanner={overlayTsunamiBanner}
          setOverlayTsunamiBanner={setOverlayTsunamiBanner}
          globalStatus={globalStatus}
          lastRefreshTime={lastRefreshTime}
          onRefreshTelemetry={fetchFeeds}
          onSnapToWashington={snapToWashington}
          onClose={() => setShowConfig(false)}
          mapInstance={mapInstance}
        />
      )}

      {/* Tsunami Threat Banner */}
      {overlayTsunamiBanner && (
        <GisTsunamiBanner
          targetArea={tsunamiThreat.targetArea}
          travelTime={tsunamiThreat.travelTime}
          potentialImpact={tsunamiThreat.potentialImpact}
          countdown={tsunamiThreat.countdown}
          colorClass={tsunamiThreat.colorClass}
        />
      )}
    </div>
  );
};
