// -------------------------------------------------------------
// Regional All-Hazards Map Hub (GisModule.tsx)
// 100% Real-Time NWS Alerts & Boundaries, USGS Earthquakes & Volcanoes,
// NOAA Flood Gauges & Tsunami Bulletins, NIFC Wildfires, Radar, AQI & Smoke
// -------------------------------------------------------------

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Layers, FileText, CheckCircle2, X } from 'lucide-react';
import { GisMapCanvas, type WaveOriginPoint } from './components/GisMapCanvas';
import { useExercise } from '../../context/ExerciseContext';
import { usePosition } from '../../context/PositionContext';
import { useTheme } from '../../context/ThemeContext';
import { canPerform, getActiveOperatorSession } from '../../services/auth/rbac';
import {
  addHazardToWatchCenterReport,
  type HazardReportPayload,
} from '../watchOfficer/watchReportDraftStore';
import type { LocalMapLibraryItem } from '../watchOfficer/localMapLibraryStore';
import {
  consumePendingSignalMapFlyTo,
  getTargetLonForMode,
  SIGNAL_MAP_FLY_TO_EVENT,
  type SignalMapFlyToTarget,
} from '../watchOfficer/signalMapTarget';
import {
  addDisciplineCopItem,
  DEFAULT_DISCIPLINE_LAYERS,
  removeDisciplineCopItem,
  useDisciplineCopItems,
  type DisciplineCopItem,
  type DisciplineLayerKey,
  type DisciplineLayerToggles,
} from './utils/disciplineCopLayers';
import { GisDraggableOverlay } from './components/GisDraggableOverlay';
import { GisLayerConfigPanel } from './components/GisLayerConfigPanel';
import { GisTsunamiBanner } from './components/GisTsunamiBanner';
import { TsunamiBulletinModal } from './components/TsunamiBulletinModal';
import {
  GisMapLegendAndFilters,
  HAZARD_LAYER_PRESETS,
  type HazardFilterPresetId,
} from './components/GisMapLegendAndFilters';
import {
  calculateTsunamiThreatMetrics,
  PUGET_SOUND_TARGET,
  type TsunamiThreatMetrics,
} from './utils/tsunamiPhysics';
import {
  formatCoordinates,
  projectLonForMode,
  type MapCoordinateMode,
} from './utils/gisGeoUtils';
import {
  publishEocBroadcast,
  subscribeEocBroadcast,
} from './utils/eocBroadcastChannel';
import {
  fetchRealtimeTsunamiBulletin,
  fetchRealtimeUsgsQuakes,
  type TsunamiBulletinData,
} from './utils/liveFeeds';
import {
  DEFAULT_HAZARD_LAYERS,
  fetchPnwCountyBoundaries,
  fetchRealtimeFloodGauges,
  fetchRealtimeNwsWeatherAlerts,
  fetchRealtimeUsgsVolcanoes,
  filterQuakesByMinMagnitude,
  type FloodGaugeFeature,
  type HazardLayerToggles,
  type VolcanoHazardPoint,
  type WeatherAlertFeature,
} from './utils/hazardLayers';

export const GisModule: React.FC = () => {
  const { exerciseFlag, isExerciseMode } = useExercise();
  const { activeIncidentId } = usePosition();
  const { theme } = useTheme();
  const [mapStyle, setMapStyle] = useState<'dark' | 'street' | 'topo' | 'satellite'>(() =>
    theme === 'light' ? 'street' : 'dark'
  );
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [coordinateMode, setCoordinateMode] = useState<MapCoordinateMode>('PACIFIC_180');
  const [minMagnitude, setMinMagnitude] = useState<number>(0);
  const [activePreset, setActivePreset] = useState<HazardFilterPresetId | null>('ALL_ACTIVE');
  const [activeLocalTileLayer, setActiveLocalTileLayer] = useState<LocalMapLibraryItem | null>(null);
  const [focusedTarget, setFocusedTarget] = useState<SignalMapFlyToTarget | null>(null);

  // Keep default dark/street basemap aligned with app Light/Dark mode (preserving manual topo/satellite picks)
  useEffect(() => {
    setMapStyle((prev) => {
      if (prev === 'topo' || prev === 'satellite') return prev;
      return theme === 'light' ? 'street' : 'dark';
    });
  }, [theme]);

  // Selectable All-Hazards Layers & Discipline COP Layers
  const [layers, setLayers] = useState<HazardLayerToggles>(DEFAULT_HAZARD_LAYERS);
  const [disciplineLayers, setDisciplineLayers] =
    useState<DisciplineLayerToggles>(DEFAULT_DISCIPLINE_LAYERS);
  const copItems = useDisciplineCopItems(exerciseFlag);
  const canEditCop = canPerform(getActiveOperatorSession().role, 'MANAGE_COP_LAYERS');

  // HUD & Bulletin Modal Toggles (Layer panel open by default so all hazards are immediately selectable)
  const [showConfig, setShowConfig] = useState(true);
  const [overlayTimezones, setOverlayTimezones] = useState(true);
  const [overlayTsunamiBanner, setOverlayTsunamiBanner] = useState(true);
  const [bulletinModalOpen, setBulletinModalOpen] = useState(false);

  // Status & Clocks
  const [globalStatus, setGlobalStatus] = useState<'ONLINE' | 'SYNCING' | 'OFFLINE'>('SYNCING');
  const [lastRefreshTime, setLastRefreshTime] = useState('Loading...');
  const [clocks, setClocks] = useState({ utc: '', pt: '', akt: '' });

  // 100% Real-Time Hazard Datasets
  const [quakes, setQuakes] = useState<any[]>([]);
  const [weatherAlerts, setWeatherAlerts] = useState<WeatherAlertFeature[]>([]);
  const [countyBoundaries, setCountyBoundaries] = useState<any | null>(null);
  const [volcanoes, setVolcanoes] = useState<VolcanoHazardPoint[]>([]);
  const [floodGauges, setFloodGauges] = useState<FloodGaugeFeature[]>([]);
  const [bulletin, setBulletin] = useState<TsunamiBulletinData | null>(null);
  const [bulletinLoading, setBulletinLoading] = useState(false);
  const [clickedWaveProbe, setClickedWaveProbe] = useState<WaveOriginPoint | null>(null);

  // Local UI Clock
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
        pt: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'America/Los_Angeles' }),
        akt: now.toLocaleTimeString('en-US', { ...opts, timeZone: 'America/Anchorage' }),
      });
    };
    updateClocks();
    const interval = setInterval(updateClocks, 1000);
    return () => clearInterval(interval);
  }, []);

  // Load real-time government hazard feeds on mount or explicit Refresh (zero cloud setInterval polling)
  const fetchFeeds = useCallback(async () => {
    setGlobalStatus('SYNCING');
    setBulletinLoading(true);
    try {
      const [quakesRes, alertsRes, boundsRes, volcRes, floodRes] = await Promise.allSettled([
        fetchRealtimeUsgsQuakes(),
        fetchRealtimeNwsWeatherAlerts('WA,OR,ID'),
        countyBoundaries ? Promise.resolve(countyBoundaries) : fetchPnwCountyBoundaries(),
        fetchRealtimeUsgsVolcanoes(),
        fetchRealtimeFloodGauges(),
      ]);

      const liveQuakes = quakesRes.status === 'fulfilled' ? quakesRes.value : [];
      if (quakesRes.status === 'fulfilled') setQuakes(liveQuakes);
      if (alertsRes.status === 'fulfilled') setWeatherAlerts(alertsRes.value);
      if (boundsRes.status === 'fulfilled' && boundsRes.value) setCountyBoundaries(boundsRes.value);
      if (volcRes.status === 'fulfilled') setVolcanoes(volcRes.value);
      if (floodRes.status === 'fulfilled') setFloodGauges(floodRes.value);

      const liveBulletin = await fetchRealtimeTsunamiBulletin(liveQuakes);
      setBulletin(liveBulletin);

      const anySuccess =
        quakesRes.status === 'fulfilled' || alertsRes.status === 'fulfilled';
      setGlobalStatus(anySuccess ? 'ONLINE' : 'OFFLINE');
      setLastRefreshTime(anySuccess ? new Date().toLocaleTimeString() : 'Offline');
    } catch {
      setGlobalStatus('OFFLINE');
      setLastRefreshTime('Offline');
    } finally {
      setBulletinLoading(false);
    }
  }, [countyBoundaries]);

  useEffect(() => {
    fetchFeeds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleLayer = (key: keyof HazardLayerToggles) => {
    setActivePreset(null);
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSetAllHazards = (enabled: boolean) => {
    setActivePreset(null);
    setLayers({
      weatherAlerts: enabled,
      boundaries: enabled,
      usgs: enabled,
      tsunami: enabled,
      volcanoes: enabled,
      floodGauges: enabled,
      wildfire: enabled,
      radar: enabled,
      aqi: enabled,
      smoke: enabled,
      infra: enabled,
    });
  };

  const handleApplyLayerPreset = (presetId: HazardFilterPresetId) => {
    const preset = HAZARD_LAYER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePreset(presetId);
    setLayers((prev) => ({ ...prev, ...preset.layers }));
  };

  const handleChangeCoordinateMode = useCallback((nextMode: MapCoordinateMode) => {
    setCoordinateMode(nextMode);
    publishEocBroadcast({ type: 'MAP_COORDINATE_MODE', mode: nextMode });
  }, []);

  const handleResetFilters = () => {
    setMinMagnitude(0);
    setActivePreset('ALL_ACTIVE');
    setLayers(DEFAULT_HAZARD_LAYERS);
    setActiveLocalTileLayer(null);
    setFocusedTarget(null);
    handleChangeCoordinateMode('PACIFIC_180');
  };

  const filteredQuakes = useMemo(
    () => filterQuakesByMinMagnitude(quakes, minMagnitude),
    [quakes, minMagnitude]
  );

  const handleToggleDiscipline = (key: DisciplineLayerKey) => {
    setDisciplineLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSetAllDisciplines = (enabled: boolean) => {
    setDisciplineLayers({
      police: enabled,
      fire: enabled,
      publicWorks: enabled,
      cert: enabled,
      esf: enabled,
      partner: enabled,
    });
  };

  const handleAddCopItem = (payload: {
    discipline: DisciplineLayerKey;
    title: string;
    status: DisciplineCopItem['status'];
    keyAttributes: string;
    lat: number;
    lon: number;
  }) => {
    const session = getActiveOperatorSession();
    const created = addDisciplineCopItem({
      exerciseFlag,
      ...payload,
      reportedBy: session.displayName || session.actorId,
    });
    setDisciplineLayers((prev) => ({ ...prev, [payload.discipline]: true }));
    setReportNotice(`Added "${created.title}" (${created.esfCode}) to Common Operating Picture.`);
  };

  const activeWaveOrigin: WaveOriginPoint | null =
    clickedWaveProbe ??
    (bulletin?.epicenter
      ? {
          lat: bulletin.epicenter.lat,
          lon: bulletin.epicenter.lon,
          mag: bulletin.epicenter.mag,
          place: bulletin.epicenter.place,
          time: bulletin.epicenter.time,
          level: bulletin.alertLevel,
          isClickedProbe: false,
        }
      : null);

  const activeMetrics: TsunamiThreatMetrics | null = activeWaveOrigin
    ? calculateTsunamiThreatMetrics(
        activeWaveOrigin.lat,
        activeWaveOrigin.lon,
        activeWaveOrigin.time,
        activeWaveOrigin.level,
        activeWaveOrigin.place,
        activeWaveOrigin.isClickedProbe
      )
    : null;

  const handleMapWaveClick = useCallback((lat: number, lon: number, label?: string, timeMs?: number) => {
    setLayers((prev) => ({ ...prev, tsunami: true }));
    setOverlayTsunamiBanner(true);
    setClickedWaveProbe({
      lat,
      lon,
      mag: null,
      place: label || `Map Point (${formatCoordinates(lat, lon)})`,
      time: timeMs || Date.now(),
      level: 'YELLOW',
      isClickedProbe: true,
    });
  }, []);

  const snapToWashington = () => {
    if (mapInstance) {
      mapInstance.setView([47.3, projectLonForMode(-120.5, coordinateMode)], 7, { animate: true });
    }
  };

  const applySignalMapFlyTo = useCallback(
    (target: SignalMapFlyToTarget) => {
      if (!mapInstance) return;
      const reduceMotion =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      const center: [number, number] = [target.lat, getTargetLonForMode(target, coordinateMode)];

      if (typeof mapInstance.flyTo === 'function' && !reduceMotion) {
        mapInstance.flyTo(center, target.zoom, { animate: true, duration: 0.85 });
      } else if (typeof mapInstance.setView === 'function') {
        mapInstance.setView(center, target.zoom, { animate: false });
      }

      if (target.enableLayers.length > 0) {
        setLayers((prev) => {
          const next = { ...prev };
          for (const key of target.enableLayers) {
            next[key] = true;
          }
          return next;
        });
      }

      setFocusedTarget(target);
      setReportNotice(
        `Focused map on ${target.locationLabel} (${
          target.hasExactCoordinates ? 'exact coordinates' : 'regional view'
        }) — ${target.title}`
      );
    },
    [mapInstance, coordinateMode]
  );

  // Consume pending Watch Center fly-to requests + listen on window & BroadcastChannel('cascadia_eoc')
  useEffect(() => {
    if (!mapInstance) return;
    const pending = consumePendingSignalMapFlyTo();
    if (pending) {
      applySignalMapFlyTo(pending);
    }
    const handleFlyToEvent = (event: Event) => {
      const detail = (event as CustomEvent<SignalMapFlyToTarget>).detail;
      if (detail) {
        consumePendingSignalMapFlyTo();
        applySignalMapFlyTo(detail);
      }
    };
    window.addEventListener(SIGNAL_MAP_FLY_TO_EVENT, handleFlyToEvent);
    const unsubscribeBroadcast = subscribeEocBroadcast((msg) => {
      if (msg.type === 'SIGNAL_MAP_FLY_TO' && msg.target) {
        applySignalMapFlyTo(msg.target);
      } else if (msg.type === 'MAP_COORDINATE_MODE') {
        setCoordinateMode(msg.mode);
      }
    });
    return () => {
      window.removeEventListener(SIGNAL_MAP_FLY_TO_EVENT, handleFlyToEvent);
      unsubscribeBroadcast();
    };
  }, [mapInstance, applySignalMapFlyTo]);

  const handleAddHazardToReport = useCallback(
    (hazard: HazardReportPayload) => {
      const session = getActiveOperatorSession();
      addHazardToWatchCenterReport({
        hazard,
        exerciseFlag,
        incidentId: activeIncidentId,
        actorId: session.actorId,
      });
      setReportNotice(
        `Added "${hazard.title}" to Watch Center Report & Log (${isExerciseMode ? 'Exercise Mode' : 'Live Operations'}).`
      );
    },
    [exerciseFlag, activeIncidentId, isExerciseMode]
  );

  const handleAddBulletinToReport = useCallback(() => {
    if (!bulletin) return;
    handleAddHazardToReport({
      id: `tsunami-bulletin-${bulletin.bulletinId}`,
      source: `NOAA ${bulletin.issuingOffice}`,
      title: bulletin.headline,
      summary: bulletin.bulletinText.replace(/\s+/g, ' ').slice(0, 320),
      timestamp: bulletin.issuedAt,
      url: bulletin.officialPortalUrl,
    });
  }, [bulletin, handleAddHazardToReport]);

  return (
    <div className="h-full w-full min-h-[72dvh] relative bg-[#0B1120] flex flex-col font-sans overflow-hidden rounded-xl border border-[#243454]">
      <GisMapCanvas
        mapStyle={mapStyle}
        coordinateMode={coordinateMode}
        activeLocalTileLayer={activeLocalTileLayer}
        focusedTarget={focusedTarget}
        layers={layers}
        disciplineLayers={disciplineLayers}
        copItems={copItems}
        quakes={filteredQuakes}
        weatherAlerts={weatherAlerts}
        countyBoundaries={countyBoundaries}
        volcanoes={volcanoes}
        floodGauges={floodGauges}
        waveOrigin={activeWaveOrigin}
        onMapLoaded={setMapInstance}
        onMapWaveClick={handleMapWaveClick}
        onOpenBulletin={() => setBulletinModalOpen(true)}
        onAddHazardToReport={handleAddHazardToReport}
      />

      {reportNotice && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-14 left-1/2 -translate-x-1/2 z-[1100] max-w-xl bg-emerald-950/95 border border-emerald-500 text-emerald-100 rounded-lg px-4 py-2.5 shadow-2xl flex items-center gap-2.5 text-xs font-bold"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{reportNotice}</span>
          <button
            type="button"
            onClick={() => setReportNotice(null)}
            aria-label="Dismiss report confirmation"
            className="ml-2 p-1 rounded hover:bg-emerald-900 text-emerald-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Top Right Map Controls */}
      <div className="absolute top-3 right-3 z-[1000] flex flex-wrap gap-2 items-center pointer-events-auto">
        <button
          type="button"
          onClick={() => setBulletinModalOpen(true)}
          className="eoc-button-primary adaptive-control px-3 py-1.5 text-xs shadow-xl"
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Last Tsunami Bulletin</span>
        </button>
        <button
          type="button"
          onClick={() => setShowConfig(!showConfig)}
          className="eoc-button adaptive-control px-3 py-1.5 text-xs shadow-xl"
        >
          <Layers className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
          <span>
            Hazard Layers ({weatherAlerts.length} Alerts · {filteredQuakes.length} Quakes)
          </span>
        </button>
      </div>

      {/* Collapsible WCAG 2.1 AA Map Legend & Filter Controls */}
      <GisMapLegendAndFilters
        minMagnitude={minMagnitude}
        onChangeMinMagnitude={setMinMagnitude}
        totalQuakeCount={quakes.length}
        visibleQuakeCount={filteredQuakes.length}
        layers={layers}
        activePreset={activePreset}
        onApplyPreset={handleApplyLayerPreset}
        coordinateMode={coordinateMode}
        onChangeCoordinateMode={handleChangeCoordinateMode}
        onResetFilters={handleResetFilters}
      />

      {/* Clock HUD Window */}
      {overlayTimezones && (
        <GisDraggableOverlay style={{ top: '3.5rem', left: '1rem' }}>
          <div className="bg-[#0b0f19]/95 border border-[#243454] rounded-xl px-4 py-2 shadow-2xl flex items-center gap-4 text-xs text-[#f8fafc]">
            <div><span className="text-slate-400 font-bold mr-1">UTC</span><strong>{clocks.utc}</strong></div>
            <div className="bg-[#F59E0B]/15 border border-[#FBBF24]/40 px-2.5 py-0.5 rounded text-[#FBBF24] font-extrabold">
              PT {clocks.pt}
            </div>
            <div><span className="text-slate-400 font-bold mr-1">AKT</span><strong>{clocks.akt}</strong></div>
          </div>
        </GisDraggableOverlay>
      )}

      {/* All-Hazards Layer Panel */}
      {showConfig && (
        <GisLayerConfigPanel
          mapStyle={mapStyle}
          setMapStyle={setMapStyle}
          coordinateMode={coordinateMode}
          onChangeCoordinateMode={handleChangeCoordinateMode}
          activeLocalTileLayerId={activeLocalTileLayer?.id || ''}
          onSelectLocalTileLayer={setActiveLocalTileLayer}
          layers={layers}
          onToggleLayer={handleToggleLayer}
          onSetAllHazards={handleSetAllHazards}
          disciplineLayers={disciplineLayers}
          onToggleDiscipline={handleToggleDiscipline}
          onSetAllDisciplines={handleSetAllDisciplines}
          copItems={copItems}
          canEditCop={canEditCop}
          onAddCopItem={handleAddCopItem}
          onRemoveCopItem={(id) => removeDisciplineCopItem(exerciseFlag, id)}
          counts={{
            weatherAlerts: weatherAlerts.length,
            quakes: filteredQuakes.length,
            volcanoes: volcanoes.length,
            floodGauges: floodGauges.length,
          }}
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

      {/* Real-Time Tsunami Status / Clicked Wave Probe Banner */}
      {overlayTsunamiBanner && (
        <GisTsunamiBanner
          targetArea={activeMetrics?.targetArea || PUGET_SOUND_TARGET.name}
          sourceLabel={activeMetrics?.sourceLabel || (bulletin?.issuingOffice || 'NOAA NTWC')}
          distanceKm={activeMetrics?.distanceKm ?? null}
          travelTime={activeMetrics?.travelTime || 'Click map to measure'}
          potentialImpact={
            activeMetrics?.potentialImpact || (bulletin?.eventTitle || 'No Active Tsunami Warning')
          }
          countdown={activeMetrics?.countdown || 'Monitoring Live'}
          colorClass={activeMetrics?.colorClass || 'text-emerald-300 font-bold'}
          hasActiveAlert={Boolean(bulletin?.hasActiveAlert)}
          isClickedProbe={Boolean(clickedWaveProbe)}
          onOpenBulletin={() => setBulletinModalOpen(true)}
          onClearProbe={clickedWaveProbe ? () => setClickedWaveProbe(null) : undefined}
        />
      )}

      <TsunamiBulletinModal
        open={bulletinModalOpen}
        bulletin={bulletin}
        loading={bulletinLoading}
        onRefresh={fetchFeeds}
        onAddToReport={handleAddBulletinToReport}
        onClose={() => setBulletinModalOpen(false)}
      />
    </div>
  );
};
