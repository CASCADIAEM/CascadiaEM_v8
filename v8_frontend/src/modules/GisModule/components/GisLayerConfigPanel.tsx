// -------------------------------------------------------------
// GIS Master Operational Control & All-Hazards Layer Panel
// -------------------------------------------------------------

import React, { useState } from 'react';
import {
  Crosshair,
  RefreshCw,
  Radio,
  Shield,
  Flame,
  Activity,
  CloudRain,
  Wind,
  Layers,
  Navigation,
  Camera,
  AlertTriangle,
  Map as MapIcon,
  Mountain,
  Waves,
} from 'lucide-react';
import { GisDraggableOverlay } from './GisDraggableOverlay';
import { GisVectorDrawer } from './GisVectorDrawer';
import { GisIcsExporter } from './GisIcsExporter';
import { GisDisciplineCopTab } from './GisDisciplineCopTab';
import { HelpTip } from '../../../components/ui/HelpTip';
import type { HazardLayerToggles } from '../utils/hazardLayers';
import type { MapCoordinateMode } from '../utils/gisGeoUtils';
import {
  useLocalMapLibrary,
  type LocalMapLibraryItem,
} from '../../watchOfficer/localMapLibraryStore';
import type {
  DisciplineCopItem,
  DisciplineLayerKey,
  DisciplineLayerToggles,
} from '../utils/disciplineCopLayers';

interface LayerCounts {
  weatherAlerts: number;
  quakes: number;
  volcanoes: number;
  floodGauges: number;
}

interface LayerConfigPanelProps {
  mapStyle: 'dark' | 'street' | 'topo' | 'satellite';
  setMapStyle: (style: 'dark' | 'street' | 'topo' | 'satellite') => void;
  coordinateMode: MapCoordinateMode;
  onChangeCoordinateMode: (mode: MapCoordinateMode) => void;
  activeLocalTileLayerId: string;
  onSelectLocalTileLayer: (item: LocalMapLibraryItem | null) => void;
  layers: HazardLayerToggles;
  onToggleLayer: (key: keyof HazardLayerToggles) => void;
  onSetAllHazards: (enabled: boolean) => void;
  disciplineLayers: DisciplineLayerToggles;
  onToggleDiscipline: (key: DisciplineLayerKey) => void;
  onSetAllDisciplines: (enabled: boolean) => void;
  copItems: DisciplineCopItem[];
  canEditCop: boolean;
  onAddCopItem: (payload: {
    discipline: DisciplineLayerKey;
    title: string;
    status: DisciplineCopItem['status'];
    keyAttributes: string;
    lat: number;
    lon: number;
  }) => void;
  onRemoveCopItem: (id: string) => void;
  counts: LayerCounts;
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

interface LayerRowSpec {
  key: keyof HazardLayerToggles;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  badge?: string;
}

export const GisLayerConfigPanel: React.FC<LayerConfigPanelProps> = ({
  mapStyle,
  setMapStyle,
  coordinateMode,
  onChangeCoordinateMode,
  activeLocalTileLayerId,
  onSelectLocalTileLayer,
  layers,
  onToggleLayer,
  onSetAllHazards,
  disciplineLayers,
  onToggleDiscipline,
  onSetAllDisciplines,
  copItems,
  canEditCop,
  onAddCopItem,
  onRemoveCopItem,
  counts,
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
  const [activeTab, setActiveTab] = useState<'layers' | 'cop' | 'vector' | 'ics'>('layers');
  const localMapLibrary = useLocalMapLibrary();
  const localTileMaps = localMapLibrary.filter((item) => Boolean(item.tileUrlTemplate));

  const layerGroups: { title: string; items: LayerRowSpec[] }[] = [
    {
      title: 'Weather Alerts & Jurisdictional Boundaries',
      items: [
        {
          key: 'weatherAlerts',
          label: 'NWS Active Weather Alerts',
          icon: AlertTriangle,
          iconColor: 'text-[#FBBF24]',
          badge: `${counts.weatherAlerts}`,
        },
        {
          key: 'boundaries',
          label: 'County Boundaries (WA / OR / ID)',
          icon: MapIcon,
          iconColor: 'text-slate-300',
        },
        {
          key: 'radar',
          label: 'NWS NEXRAD Weather Radar',
          icon: CloudRain,
          iconColor: 'text-sky-400',
        },
      ],
    },
    {
      title: 'Geologic & Coastal Hazards',
      items: [
        {
          key: 'usgs',
          label: 'USGS Earthquakes (72h Live)',
          icon: Activity,
          iconColor: 'text-orange-400',
          badge: `${counts.quakes}`,
        },
        {
          key: 'tsunami',
          label: 'NOAA Tsunami & Geodesic Waves',
          icon: Radio,
          iconColor: 'text-red-400',
        },
        {
          key: 'volcanoes',
          label: 'USGS Monitored Volcanoes',
          icon: Mountain,
          iconColor: 'text-amber-400',
          badge: counts.volcanoes > 0 ? `${counts.volcanoes}` : undefined,
        },
      ],
    },
    {
      title: 'Wildfire, Hydrology & Air Quality',
      items: [
        {
          key: 'wildfire',
          label: 'NIFC Active Wildfires (90d)',
          icon: Flame,
          iconColor: 'text-red-400',
        },
        {
          key: 'floodGauges',
          label: 'NOAA River Flood Gauges',
          icon: Waves,
          iconColor: 'text-cyan-400',
          badge: counts.floodGauges > 0 ? `${counts.floodGauges}` : undefined,
        },
        {
          key: 'smoke',
          label: 'NOAA Wildfire Smoke Plumes',
          icon: Wind,
          iconColor: 'text-slate-300',
        },
        {
          key: 'aqi',
          label: 'EPA Air Quality (AirNow)',
          icon: Wind,
          iconColor: 'text-teal-400',
        },
      ],
    },
    {
      title: 'Critical Infrastructure',
      items: [
        {
          key: 'infra',
          label: 'DHS HIFLD Trauma Hospitals',
          icon: Shield,
          iconColor: 'text-sky-400',
        },
      ],
    },
  ];

  return (
    <GisDraggableOverlay style={{ top: '3.75rem', right: '0.75rem' }}>
      <div className="bg-[#0b0f19]/95 backdrop-blur-md border border-[#F59E0B]/40 p-4 rounded-xl shadow-2xl w-[380px] max-w-[92vw] text-left space-y-4 max-h-[80dvh] overflow-y-auto custom-scroll text-[#f8fafc] font-sans">
        {/* Tabs */}
        <div className="flex border-b border-[#243454] pb-2 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('layers')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'layers'
                ? 'bg-[#FBBF24] text-[#05070a]'
                : 'bg-[#131B2F] border border-[#243454] text-slate-200 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hazards</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cop')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'cop'
                ? 'bg-[#FBBF24] text-[#05070a]'
                : 'bg-[#131B2F] border border-[#243454] text-slate-200 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            <span>COP ({copItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vector')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'vector'
                ? 'bg-[#FBBF24] text-[#05070a]'
                : 'bg-[#131B2F] border border-[#243454] text-slate-200 hover:text-white'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Draw</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ics')}
            className={`flex-1 py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'ics'
                ? 'bg-[#FBBF24] text-[#05070a]'
                : 'bg-[#131B2F] border border-[#243454] text-slate-200 hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hazard layer panel"
            className="text-slate-300 hover:text-white px-2 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* TAB 1: ALL-HAZARDS LAYERS & LIVE FEEDS */}
        {activeTab === 'layers' && (
          <div className="space-y-4">
            {/* Feed Status & Quick Actions */}
            <div className="space-y-2 bg-[#131B2F] p-3 rounded-lg border border-[#243454]">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-200">Live Feeds Status:</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded border ${
                    globalStatus === 'ONLINE'
                      ? 'bg-emerald-950/90 border-emerald-600 text-emerald-200'
                      : 'bg-amber-950/80 border-[#FBBF24] text-[#FBBF24]'
                  }`}
                >
                  {globalStatus} · {lastRefreshTime}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onRefreshTelemetry}
                  className="eoc-button adaptive-control text-xs py-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                  <span>Refresh Feeds</span>
                </button>
                <button
                  type="button"
                  onClick={onSnapToWashington}
                  className="eoc-button adaptive-control text-xs py-1.5"
                >
                  <Crosshair className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Snap to WA</span>
                </button>
              </div>
            </div>

            {/* Base Map Selector (Consolidated Pull-Down) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="gis-basemap-select"
                  className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]"
                >
                  Base Map Style (Keyless)
                </label>
                <HelpTip
                  label="Map Help"
                  text="Tap or click anywhere on the map to plot exact spherical geodesic tsunami wave travel rings. Click any alert or earthquake to add it straight to the Watch Center Report."
                />
              </div>
              <select
                id="gis-basemap-select"
                value={mapStyle}
                onChange={(e) => setMapStyle(e.target.value as 'dark' | 'street' | 'topo' | 'satellite')}
                className="eoc-input adaptive-control text-xs font-bold"
              >
                <option value="dark">Dark Navy (EOC Night View)</option>
                <option value="street">Street Map (Daylight OpenStreetMap)</option>
                <option value="topo">Topographic Terrain (Esri World Topo)</option>
                <option value="satellite">Satellite Imagery (Esri World Imagery)</option>
              </select>
            </div>

            {/* Optional Local Map Library MBTiles Overlay (Isolated to Local Web Mercator) */}
            {localTileMaps.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="gis-local-mbtiles-select"
                  className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24] block"
                >
                  Local Topo / MBTiles Overlay
                </label>
                <select
                  id="gis-local-mbtiles-select"
                  value={activeLocalTileLayerId}
                  onChange={(e) => {
                    const selected = localTileMaps.find((m) => m.id === e.target.value) || null;
                    onSelectLocalTileLayer(selected);
                    if (selected && coordinateMode !== 'LOCAL_WEB_MERCATOR') {
                      onChangeCoordinateMode('LOCAL_WEB_MERCATOR');
                    }
                  }}
                  className="eoc-input adaptive-control text-xs font-bold"
                >
                  <option value="">None (Live / Offline Grid Base Only)</option>
                  {localTileMaps.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* All-Hazards Quick Toggle */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
                Selectable Hazard Layers
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetAllHazards(true)}
                  className="px-2 py-1 rounded bg-[#131B2F] hover:bg-[#1c2847] border border-[#334873] text-xs font-bold text-slate-100 cursor-pointer"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => onSetAllHazards(false)}
                  className="px-2 py-1 rounded bg-[#131B2F] hover:bg-[#1c2847] border border-[#334873] text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Categorized Hazard Layers */}
            <div className="space-y-3">
              {layerGroups.map((group) => (
                <div key={group.title} className="bg-[#131B2F]/80 border border-[#243454] rounded-lg p-2.5 space-y-1">
                  <div className="text-xs font-bold text-slate-300 border-b border-[#243454] pb-1 mb-1">
                    {group.title}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <label
                        key={item.key}
                        className="flex justify-between items-center py-1.5 px-1 rounded hover:bg-[#1a2540] cursor-pointer"
                      >
                        <span className="text-xs font-bold text-slate-100 flex items-center gap-2">
                          <Icon className={`w-3.5 h-3.5 ${item.iconColor}`} />
                          <span>{item.label}</span>
                          {item.badge !== undefined && (
                            <span className="px-1.5 py-0.5 rounded bg-[#0b0f19] border border-[#334873] text-[11px] text-[#FBBF24] font-bold">
                              {item.badge}
                            </span>
                          )}
                        </span>
                        <input
                          type="checkbox"
                          checked={layers[item.key]}
                          onChange={() => onToggleLayer(item.key)}
                          className="accent-[#FBBF24] w-4 h-4 cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* HUD Toggles */}
            <div className="space-y-1 bg-[#131B2F]/70 p-2.5 rounded-lg border border-[#243454]">
              <div className="text-xs font-bold text-slate-300 border-b border-[#243454] pb-1 mb-1">
                Map Display Overlays
              </div>
              <label className="flex justify-between items-center py-1 cursor-pointer">
                <span className="text-xs font-bold text-slate-100">Multi-Zone Clock HUD</span>
                <input
                  type="checkbox"
                  checked={overlayTimezones}
                  onChange={(e) => setOverlayTimezones(e.target.checked)}
                  className="accent-[#FBBF24] w-4 h-4"
                />
              </label>
              <label className="flex justify-between items-center py-1 cursor-pointer">
                <span className="text-xs font-bold text-slate-100">Tsunami Monitoring Banner</span>
                <input
                  type="checkbox"
                  checked={overlayTsunamiBanner}
                  onChange={(e) => setOverlayTsunamiBanner(e.target.checked)}
                  className="accent-[#FBBF24] w-4 h-4"
                />
              </label>
            </div>
          </div>
        )}

        {/* TAB 2: DISCIPLINE & ESF COMMON OPERATING PICTURE (COP) */}
        {activeTab === 'cop' && (
          <GisDisciplineCopTab
            disciplineLayers={disciplineLayers}
            onToggleDiscipline={onToggleDiscipline}
            onSetAllDisciplines={onSetAllDisciplines}
            copItems={copItems}
            canEditCop={canEditCop}
            mapInstance={mapInstance}
            onAddCopItem={onAddCopItem}
            onRemoveCopItem={onRemoveCopItem}
          />
        )}

        {/* TAB 3: VECTOR DRAWING & ADDRESS SEARCH */}
        {activeTab === 'vector' && (
          <GisVectorDrawer mapInstance={mapInstance} coordinateMode={coordinateMode} />
        )}

        {/* TAB 4: MAP SNAPSHOT EXPORTER */}
        {activeTab === 'ics' && <GisIcsExporter mapInstance={mapInstance} />}
      </div>
    </GisDraggableOverlay>
  );
};
