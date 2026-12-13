// -------------------------------------------------------------
// Collapsible WCAG 2.1 AA Map Legend & Filter Controls
// Non-color-only symbols, keyboard focus, magnitude/layer presets,
// and Pacific 180° vs Local Web Mercator (-180..180) isolation.
// -------------------------------------------------------------

import React, { useId, useState } from 'react';
import { SlidersHorizontal, ChevronDown, ChevronUp, RotateCcw, Compass } from 'lucide-react';
import type { HazardLayerToggles } from '../utils/hazardLayers';
import type { MapCoordinateMode } from '../utils/gisGeoUtils';

export type HazardFilterPresetId = 'ALL_ACTIVE' | 'SEISMIC_TSUNAMI' | 'WEATHER_FLOOD' | 'WILDFIRE_SMOKE';

export const MAGNITUDE_FILTER_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: 'All Magnitudes (M1.0+)' },
  { value: 2.5, label: 'M2.5+ (Local / Felt)' },
  { value: 4.0, label: 'M4.0+ (Significant)' },
  { value: 5.5, label: 'M5.5+ (Major)' },
  { value: 7.0, label: 'M7.0+ (Great / Tsunami Risk)' },
];

export const HAZARD_LAYER_PRESETS: ReadonlyArray<{
  id: HazardFilterPresetId;
  label: string;
  description: string;
  layers: Partial<HazardLayerToggles>;
}> = [
  {
    id: 'ALL_ACTIVE',
    label: 'All Active',
    description: 'Show default regional weather alerts, earthquakes, tsunami, wildfire, radar, and county boundaries',
    layers: {
      weatherAlerts: true,
      boundaries: true,
      usgs: true,
      tsunami: true,
      volcanoes: false,
      floodGauges: false,
      wildfire: true,
      radar: true,
      aqi: false,
      smoke: false,
      infra: false,
    },
  },
  {
    id: 'SEISMIC_TSUNAMI',
    label: 'Seismic & Tsunami',
    description: 'Focus map on USGS earthquakes, NOAA tsunami wave rings, volcanoes, and trauma hospitals',
    layers: {
      weatherAlerts: false,
      boundaries: true,
      usgs: true,
      tsunami: true,
      volcanoes: true,
      floodGauges: false,
      wildfire: false,
      radar: false,
      aqi: false,
      smoke: false,
      infra: true,
    },
  },
  {
    id: 'WEATHER_FLOOD',
    label: 'Weather & Flood',
    description: 'Focus map on NWS active weather alerts, NEXRAD radar, NOAA river flood gauges, and county boundaries',
    layers: {
      weatherAlerts: true,
      boundaries: true,
      usgs: false,
      tsunami: false,
      volcanoes: false,
      floodGauges: true,
      wildfire: false,
      radar: true,
      aqi: false,
      smoke: false,
      infra: false,
    },
  },
  {
    id: 'WILDFIRE_SMOKE',
    label: 'Wildfire & Smoke',
    description: 'Focus map on NIFC 90-day wildfire perimeters, NOAA smoke plumes, and EPA AirNow air quality',
    layers: {
      weatherAlerts: false,
      boundaries: true,
      usgs: false,
      tsunami: false,
      volcanoes: false,
      floodGauges: false,
      wildfire: true,
      radar: false,
      aqi: true,
      smoke: true,
      infra: false,
    },
  },
];

export interface GisMapLegendAndFiltersProps {
  minMagnitude: number;
  onChangeMinMagnitude: (minMag: number) => void;
  totalQuakeCount: number;
  visibleQuakeCount: number;
  layers: HazardLayerToggles;
  activePreset: HazardFilterPresetId | null;
  onApplyPreset: (presetId: HazardFilterPresetId) => void;
  coordinateMode: MapCoordinateMode;
  onChangeCoordinateMode: (mode: MapCoordinateMode) => void;
  onResetFilters: () => void;
  defaultOpen?: boolean;
}

interface LegendItem {
  id: string;
  symbol: 'circle-lg' | 'circle-md' | 'circle-sm' | 'ring-dashed' | 'polygon' | 'triangle' | 'hospital' | 'focus';
  swatchClass: string;
  label: string;
  detail: string;
}

const LEGEND_ITEMS: ReadonlyArray<LegendItem> = [
  {
    id: 'mag-mega',
    symbol: 'circle-lg',
    swatchClass: 'bg-purple-500 border-white',
    label: 'M7.5+ Great Earthquake',
    detail: 'Large pulsing circle',
  },
  {
    id: 'mag-major',
    symbol: 'circle-md',
    swatchClass: 'bg-red-500 border-white',
    label: 'M6.0–7.4 Major Earthquake',
    detail: 'Medium red circle',
  },
  {
    id: 'mag-mod',
    symbol: 'circle-sm',
    swatchClass: 'bg-orange-500 border-white',
    label: 'M4.0–5.9 Moderate / <M4.0 Gold',
    detail: 'Orange or gold dot',
  },
  {
    id: 'tsunami-ring',
    symbol: 'ring-dashed',
    swatchClass: 'border-[#FBBF24]',
    label: 'NOAA Tsunami Wave Rings',
    detail: 'Dashed geodesic rings (30m–4h+)',
  },
  {
    id: 'nws-alert',
    symbol: 'polygon',
    swatchClass: 'bg-amber-500/35 border-[#FBBF24]',
    label: 'NWS Weather Alerts',
    detail: 'Shaded warning / watch polygon',
  },
  {
    id: 'nifc-fire',
    symbol: 'polygon',
    swatchClass: 'bg-red-500/35 border-red-400 border-dashed',
    label: 'NIFC Wildfires (90-Day)',
    detail: 'Dashed fire perimeter',
  },
  {
    id: 'volcano',
    symbol: 'triangle',
    swatchClass: 'border-b-amber-400',
    label: 'USGS Volcano / NOAA Flood Gauge',
    detail: 'Triangle (volcano) · Circle (gauge)',
  },
  {
    id: 'hospital',
    symbol: 'hospital',
    swatchClass: 'border-sky-400 text-sky-300',
    label: 'DHS HIFLD Trauma Hospital',
    detail: 'Square [H] facility marker',
  },
  {
    id: 'focused-threat',
    symbol: 'focus',
    swatchClass: 'border-[#FBBF24] bg-sky-400',
    label: 'Focused Watch Center Threat',
    detail: 'Target ring from Globe fly-to',
  },
];

export const GisMapLegendAndFilters: React.FC<GisMapLegendAndFiltersProps> = ({
  minMagnitude,
  onChangeMinMagnitude,
  totalQuakeCount,
  visibleQuakeCount,
  layers,
  activePreset,
  onApplyPreset,
  coordinateMode,
  onChangeCoordinateMode,
  onResetFilters,
  defaultOpen = false,
}) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const panelId = useId();
  const magSelectId = useId();
  const coordSelectId = useId();

  const activeLayerCount = Object.values(layers).filter(Boolean).length;
  const filterSummary = [
    minMagnitude > 0 ? `M${minMagnitude.toFixed(1)}+` : null,
    coordinateMode === 'LOCAL_WEB_MERCATOR' ? 'Local Mercator' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <aside
      aria-label="Map legend and hazard filters"
      className="absolute top-[6.5rem] left-3 z-[1000] pointer-events-auto max-w-[min(92vw,340px)] font-sans"
    >
      <div className="bg-[#0b0f19]/95 backdrop-blur-md border border-[#355080] rounded-xl shadow-2xl overflow-hidden text-[#f8fafc]">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls={panelId}
          title={
            expanded
              ? 'Collapse map legend and hazard filter controls'
              : 'Expand map legend, magnitude filter, layer presets, and coordinate projection mode'
          }
          className="adaptive-control w-full px-3 py-2 flex items-center justify-between gap-2.5 text-xs font-extrabold text-[#f8fafc] hover:bg-[#162544] transition-colors border-0 bg-transparent cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span className="truncate">Legend &amp; Filters</span>
            <span className="text-[11px] font-bold text-slate-300 shrink-0">
              ({activeLayerCount} layers{filterSummary ? ` · ${filterSummary}` : ''})
            </span>
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
          )}
        </button>

        {expanded && (
          <div
            id={panelId}
            className="border-t border-[#243454] p-3 space-y-3 max-h-[55dvh] overflow-y-auto custom-scroll"
          >
            {/* Magnitude Filter */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={magSelectId}
                  className="text-[11px] font-extrabold uppercase tracking-wide text-[#FBBF24]"
                >
                  Earthquake Magnitude Filter
                </label>
                <span className="text-[11px] font-semibold text-slate-300">
                  {visibleQuakeCount} / {totalQuakeCount} shown
                </span>
              </div>
              <select
                id={magSelectId}
                value={minMagnitude}
                onChange={(e) => onChangeMinMagnitude(Number(e.target.value))}
                className="eoc-input adaptive-control text-xs font-bold py-1.5"
              >
                {MAGNITUDE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Layer Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#FBBF24]">
                  Quick Layer Presets
                </span>
                <button
                  type="button"
                  onClick={onResetFilters}
                  title="Reset magnitude filter, layer presets, and Pacific 180° coordinate mode"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#131B2F] hover:bg-[#1c2847] border border-[#334873] text-[11px] font-bold text-slate-200 hover:text-[#FBBF24] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
              <div
                role="group"
                aria-label="Quick hazard layer filter presets"
                className="grid grid-cols-2 gap-1.5"
              >
                {HAZARD_LAYER_PRESETS.map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      title={preset.description}
                      onClick={() => onApplyPreset(preset.id)}
                      className={`adaptive-control px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer text-left ${
                        isActive
                          ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                          : 'bg-[#131B2F] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]/70'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Isolated Coordinate Projection Mode */}
            <div className="space-y-1 pt-1 border-t border-[#243454]">
              <label
                htmlFor={coordSelectId}
                className="text-[11px] font-extrabold uppercase tracking-wide text-[#FBBF24] inline-flex items-center gap-1"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Coordinate Projection Mode</span>
              </label>
              <select
                id={coordSelectId}
                value={coordinateMode}
                onChange={(e) => onChangeCoordinateMode(e.target.value as MapCoordinateMode)}
                className="eoc-input adaptive-control text-xs font-bold py-1.5"
              >
                <option value="PACIFIC_180">Pacific 180° (Cascadia / Tsunami Continuity)</option>
                <option value="LOCAL_WEB_MERCATOR">Local Web Mercator (-180..180 / Topo &amp; MBTiles)</option>
              </select>
              <p className="text-[11px] text-slate-300 leading-snug m-0">
                {coordinateMode === 'PACIFIC_180'
                  ? 'Normalized to 0–360° longitude for uninterrupted Pacific tsunami wave tracking.'
                  : 'Standard -180° to 180° Web Mercator isolated for county topographic & local MBTiles overlays.'}
              </p>
            </div>

            {/* Non-Color-Only Accessible Map Legend */}
            <div className="space-y-1.5 pt-2 border-t border-[#243454]">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#FBBF24]">
                Map Symbol Legend
              </div>
              <ul className="space-y-1.5 m-0 p-0 list-none" role="list">
                {LEGEND_ITEMS.map((item) => (
                  <li key={item.id} className="flex items-start gap-2 text-[11px] leading-snug">
                    <span
                      aria-hidden="true"
                      className="w-5 h-5 flex items-center justify-center shrink-0 mt-0.5"
                    >
                      {item.symbol === 'circle-lg' && (
                        <span className={`w-4 h-4 rounded-full border ${item.swatchClass}`} />
                      )}
                      {item.symbol === 'circle-md' && (
                        <span className={`w-3.5 h-3.5 rounded-full border ${item.swatchClass}`} />
                      )}
                      {item.symbol === 'circle-sm' && (
                        <span className={`w-2.5 h-2.5 rounded-full border ${item.swatchClass}`} />
                      )}
                      {item.symbol === 'ring-dashed' && (
                        <span className={`w-4 h-4 rounded-full border-2 border-dashed ${item.swatchClass}`} />
                      )}
                      {item.symbol === 'polygon' && (
                        <span className={`w-4 h-3 rounded-xs border ${item.swatchClass}`} />
                      )}
                      {item.symbol === 'triangle' && (
                        <span
                          className={`w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[11px] ${item.swatchClass}`}
                        />
                      )}
                      {item.symbol === 'hospital' && (
                        <span
                          className={`w-4 h-4 rounded-xs border text-[9px] font-black flex items-center justify-center bg-[#0B1120] ${item.swatchClass}`}
                        >
                          H
                        </span>
                      )}
                      {item.symbol === 'focus' && (
                        <span
                          className={`w-3.5 h-3.5 rounded-full border-2 ${item.swatchClass}`}
                        />
                      )}
                    </span>
                    <span className="min-w-0">
                      <strong className="text-slate-100 block">{item.label}</strong>
                      <span className="text-slate-300">{item.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
