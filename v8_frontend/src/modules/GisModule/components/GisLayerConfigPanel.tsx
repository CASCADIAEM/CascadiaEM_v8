// -------------------------------------------------------------
// GIS Master Operational Control & Layer Panel Component
// -------------------------------------------------------------

import React, { useState } from 'react';
import { Crosshair, RefreshCw, Radio, Shield, Flame, Activity, CloudRain, Wind, Layers, Navigation, Camera } from 'lucide-react';
import { GisDraggableOverlay } from './GisDraggableOverlay';
import { GisVectorDrawer } from './GisVectorDrawer';
import { GisIcsExporter } from './GisIcsExporter';

interface LayerConfigPanelProps {
  mapStyle: 'dark' | 'street' | 'topo' | 'satellite';
  setMapStyle: (style: 'dark' | 'street' | 'topo' | 'satellite') => void;
  layerUsgs: boolean;
  setLayerUsgs: (val: boolean) => void;
  layerTsunami: boolean;
  setLayerTsunami: (val: boolean) => void;
  layerRadar: boolean;
  setLayerRadar: (val: boolean) => void;
  layerAqi: boolean;
  setLayerAqi: (val: boolean) => void;
  layerSmoke: boolean;
  setLayerSmoke: (val: boolean) => void;
  layerWildfire: boolean;
  setLayerWildfire: (val: boolean) => void;
  layerInfra: boolean;
  setLayerInfra: (val: boolean) => void;
  overlayTimezones: boolean;
  setOverlayTimezones: (val: boolean) => void;
  overlayTsunamiBanner: boolean;
  setOverlayTsunamiBanner: (val: boolean) => void;
  globalStatus: string;
  lastRefreshTime: string;
  onRefreshTelemetry: () => void;
  onSnapToWashington: () => void;
  onClose: () => void;
  mapInstance: any;
}

export const GisLayerConfigPanel: React.FC<LayerConfigPanelProps> = ({
  mapStyle,
  setMapStyle,
  layerUsgs,
  setLayerUsgs,
  layerTsunami,
  setLayerTsunami,
  layerRadar,
  setLayerRadar,
  layerAqi,
  setLayerAqi,
  layerSmoke,
  setLayerSmoke,
  layerWildfire,
  setLayerWildfire,
  layerInfra,
  setLayerInfra,
  overlayTimezones,
  setOverlayTimezones,
  overlayTsunamiBanner,
  setOverlayTsunamiBanner,
  globalStatus,
  lastRefreshTime,
  onRefreshTelemetry,
  onSnapToWashington,
  onClose,
  mapInstance,
}) => {
  const [activeTab, setActiveTab] = useState<'layers' | 'vector' | 'ics'>('layers');

  return (
    <GisDraggableOverlay style={{ top: '4rem', right: '1rem' }}>
      <div className="bg-[#131B2F]/95 backdrop-blur-md border border-[#1E293B] p-4 rounded-xl shadow-2xl w-[370px] text-left space-y-4 max-h-[85vh] overflow-y-auto custom-scroll text-slate-100 font-sans">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 pb-2 gap-1">
          <button
            onClick={() => setActiveTab('layers')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[9px] font-black uppercase tracking-wider transition flex items-center justify-center gap-1 ${
              activeTab === 'layers'
                ? 'bg-emerald-950/80 border border-emerald-700 text-emerald-400'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3 h-3" /> Layers
          </button>
          <button
            onClick={() => setActiveTab('vector')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[9px] font-black uppercase tracking-wider transition flex items-center justify-center gap-1 ${
              activeTab === 'vector'
                ? 'bg-cyan-950/80 border border-cyan-700 text-cyan-400'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Navigation className="w-3 h-3" /> Vector & Address
          </button>
          <button
            onClick={() => setActiveTab('ics')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[9px] font-black uppercase tracking-wider transition flex items-center justify-center gap-1 ${
              activeTab === 'ics'
                ? 'bg-sky-950/80 border border-sky-700 text-sky-400'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Camera className="w-3 h-3" /> ICS-201
          </button>
          <button onClick={onClose} className="text-slate-500 hover:text-white px-1.5 text-xs">
            ✕
          </button>
        </div>

        {/* TAB 1: LAYERS & TELEMETRY */}
        {activeTab === 'layers' && (
          <div className="space-y-4">
            {/* Telemetry Header */}
            <div className="space-y-2 bg-black/30 p-3 rounded-xl border border-slate-800">
              <div className="flex justify-between items-center border-b border-[#1E293B]/40 pb-1">
                <span className="text-[8px] font-mono text-slate-400 block tracking-widest uppercase">
                  Data Telemetry Monitor
                </span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-[10px] font-black text-slate-300 uppercase">Stream Link Status:</span>
                <span
                  className={`font-mono text-[9px] font-black px-2 py-0.5 rounded border ${
                    globalStatus === 'ONLINE'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                      : 'bg-red-500/10 border-red-500/40 text-red-400 animate-pulse'
                  }`}
                >
                  {globalStatus}
                </span>
              </div>
              <div className="flex justify-between items-center text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                <span>Last Sync:</span>
                <span className="font-mono text-slate-300">{lastRefreshTime}</span>
              </div>
              <button
                type="button"
                onClick={onRefreshTelemetry}
                className="w-full bg-transparent border border-slate-600/60 text-white hover:bg-slate-800/50 py-1.5 rounded-full text-center flex justify-center items-center gap-1.5 font-bold uppercase tracking-widest text-[9px] transition-all shadow-md mt-1"
              >
                <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
                Force Connection Refresh
              </button>
            </div>

            {/* Operational Sector Lock */}
            <div className="space-y-1.5">
              <span className="text-[8px] font-mono text-slate-500 block tracking-widest uppercase border-b border-[#1E293B]/40 pb-1">
                Operational Sector Lock
              </span>
              <button
                type="button"
                onClick={onSnapToWashington}
                className="w-full bg-transparent border border-slate-600/60 text-white hover:bg-slate-800/50 py-2 rounded-full text-center flex justify-center items-center gap-2 font-bold uppercase tracking-widest text-[10px] transition-all shadow-md"
              >
                <Crosshair className="w-3.5 h-3.5 text-emerald-400" /> Snap to Washington State
              </button>
            </div>

            {/* HUD Toggles */}
            <div className="space-y-1.5 bg-black/20 p-2.5 rounded-xl border border-slate-800/60">
              <span className="text-[8px] font-mono text-slate-500 block tracking-widest uppercase border-b border-[#1E293B]/40 pb-1 mb-2">
                HUD Overlay Toggles
              </span>
              <label className="flex justify-between items-center py-1 cursor-pointer group">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-300 group-hover:text-white transition">
                  Multi-Zone Clock HUD
                </span>
                <input
                  type="checkbox"
                  checked={overlayTimezones}
                  onChange={(e) => setOverlayTimezones(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>
              <label className="flex justify-between items-center py-1 cursor-pointer group">
                <span className="text-[10px] font-black uppercase tracking-wide text-slate-300 group-hover:text-white transition">
                  Tsunami Threat Banner
                </span>
                <input
                  type="checkbox"
                  checked={overlayTsunamiBanner}
                  onChange={(e) => setOverlayTsunamiBanner(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>
            </div>

            {/* Base Map Skins */}
            <div className="space-y-1.5">
              <span className="text-[8px] font-mono text-slate-500 block tracking-widest uppercase border-b border-[#1E293B]/40 pb-1">
                Base Map Skin Matrix
              </span>
              <div className="grid grid-cols-2 gap-1.5 text-[9px] font-black text-center uppercase">
                {(['dark', 'street', 'topo', 'satellite'] as const).map((style) => (
                  <button
                    key={style}
                    onClick={() => setMapStyle(style)}
                    className={`py-2 rounded-lg border transition ${
                      mapStyle === style
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#0B1120] border-[#1E293B] text-slate-400 hover:text-white'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Vector Telemetry Layers */}
            <div className="space-y-1.5">
              <span className="text-[8px] font-mono text-slate-500 block tracking-widest uppercase border-b border-[#1E293B]/40 pb-1 mb-2">
                Live Telemetry Layers
              </span>

              <label className="flex justify-between items-center py-1.5 cursor-pointer border-b border-slate-800/40">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-orange-400" /> USGS Seismic (72h)
                </span>
                <input
                  type="checkbox"
                  checked={layerUsgs}
                  onChange={(e) => setLayerUsgs(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              <label className="flex justify-between items-center py-1.5 cursor-pointer border-b border-slate-800/40">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <Radio className="w-3 h-3 text-red-400" /> NOAA Tsunami Wave
                </span>
                <input
                  type="checkbox"
                  checked={layerTsunami}
                  onChange={(e) => setLayerTsunami(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              <label className="flex justify-between items-center py-1.5 cursor-pointer border-b border-slate-800/40">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <CloudRain className="w-3 h-3 text-sky-400" /> NWS NEXRAD Radar
                </span>
                <input
                  type="checkbox"
                  checked={layerRadar}
                  onChange={(e) => setLayerRadar(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              <label className="flex justify-between items-center py-1.5 cursor-pointer border-b border-slate-800/40">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <Wind className="w-3 h-3 text-teal-400" /> EPA Air Quality (AQI)
                </span>
                <input
                  type="checkbox"
                  checked={layerAqi}
                  onChange={(e) => setLayerAqi(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              <label className="flex justify-between items-center py-1.5 cursor-pointer border-b border-slate-800/40">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <Wind className="w-3 h-3 text-purple-400" /> NESDIS Smoke Dispersion
                </span>
                <input
                  type="checkbox"
                  checked={layerSmoke}
                  onChange={(e) => setLayerSmoke(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              <label className="flex justify-between items-center py-1.5 cursor-pointer border-b border-slate-800/40">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <Flame className="w-3 h-3 text-amber-500" /> NIFC Wildfire Geometry
                </span>
                <input
                  type="checkbox"
                  checked={layerWildfire}
                  onChange={(e) => setLayerWildfire(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              <label className="flex justify-between items-center py-1.5 cursor-pointer">
                <span className="text-[10px] font-black uppercase text-slate-300 flex items-center gap-1.5">
                  <Shield className="w-3 h-3 text-blue-400" /> HIFLD Infrastructure
                </span>
                <input
                  type="checkbox"
                  checked={layerInfra}
                  onChange={(e) => setLayerInfra(e.target.checked)}
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>
            </div>
          </div>
        )}

        {/* TAB 2: VECTOR & ADDRESS SUITE */}
        {activeTab === 'vector' && (
          <GisVectorDrawer mapInstance={mapInstance} onClose={() => setActiveTab('layers')} />
        )}

        {/* TAB 3: ICS-201 EXPORTER */}
        {activeTab === 'ics' && <GisIcsExporter mapInstance={mapInstance} />}
      </div>
    </GisDraggableOverlay>
  );
};
