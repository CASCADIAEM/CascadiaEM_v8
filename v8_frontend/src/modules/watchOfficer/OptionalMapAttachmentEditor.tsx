import React, { useMemo, useState } from 'react';
import {
  Map,
  Upload,
  X,
  Radio,
  Camera,
  FileImage,
  Layers,
  FolderOpen,
  Trash2,
} from 'lucide-react';
import {
  renderLocalLibraryMapSnapshotDataUrl,
  renderNwsAlertMapSnapshotDataUrl,
  REPORT_MAP_PRESETS,
  type OptionalReportMapAttachment,
  type ReportMapAttachmentMode,
  type ReportMapPresetKind,
} from './ics201ReportModel';
import {
  fetchRealtimeNwsWeatherAlerts,
  type WeatherAlertFeature,
} from '../GisModule/utils/hazardLayers';
import { useSavedReportMapSnapshots } from './reportMapSnapshotStore';
import {
  getJurisdictionBounds,
  JURISDICTION_PRESETS,
  parseLocalGeoJson,
  parseLocalKml,
  removeLocalMapLibraryItem,
  RESPONSE_OVERLAY_SPECS,
  saveLocalMapLibraryItem,
  useLocalMapLibrary,
  type JurisdictionScopeId,
  type LocalMapAssetKind,
  type LocalMapLibraryItem,
  type LocalVectorFeature,
  type ResponseOverlayId,
} from './localMapLibraryStore';

interface OptionalMapAttachmentEditorProps {
  map: OptionalReportMapAttachment;
  onChange: (next: OptionalReportMapAttachment) => void;
}

export const OptionalMapAttachmentEditor: React.FC<OptionalMapAttachmentEditorProps> = ({
  map,
  onChange,
}) => {
  const savedSnapshots = useSavedReportMapSnapshots();
  const localMapLibrary = useLocalMapLibrary();
  const [liveAlerts, setLiveAlerts] = useState<WeatherAlertFeature[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [capturingId, setCapturingId] = useState<string | null>(null);
  const [feedMessage, setFeedMessage] = useState('');

  const [jurisdictionId, setJurisdictionId] = useState<JurisdictionScopeId>(
    'MUNICIPAL_EDMONDS_SHORELINE'
  );
  const [activeOverlays, setActiveOverlays] = useState<ResponseOverlayId[]>([
    'HAZARD_POLYGONS',
    'STAGING_INFRASTRUCTURE',
  ]);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>(
    localMapLibrary[0]?.id || 'builtin-pnw-local-topo'
  );

  const selectedLibraryItem = useMemo(
    () => localMapLibrary.find((item) => item.id === selectedLibraryId) || localMapLibrary[0],
    [localMapLibrary, selectedLibraryId]
  );

  const allImportedVectors = useMemo<LocalVectorFeature[]>(
    () => localMapLibrary.flatMap((item) => item.vectorFeatures || []),
    [localMapLibrary]
  );

  const toggleOverlay = (id: ResponseOverlayId) => {
    setActiveOverlays((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleModeChange = (mode: ReportMapAttachmentMode) => {
    onChange({
      ...map,
      attachmentMode: mode,
      presetKind: mode === 'UPLOAD_IMAGE_FILE' ? 'CUSTOM_UPLOAD' : map.presetKind,
    });
  };

  const handleSelectPreset = (kind: ReportMapPresetKind) => {
    const spec = REPORT_MAP_PRESETS.find((p) => p.kind === kind) || REPORT_MAP_PRESETS[0];
    onChange({
      ...map,
      attachmentMode: 'MAP_FEED_SNAPSHOT',
      presetKind: kind,
      title: spec.defaultTitle,
      caption: spec.defaultCaption,
      sourceAttribution: spec.defaultSource,
      referenceUrl: spec.defaultReferenceUrl,
      timestampIso: new Date().toISOString(),
      uploadedFileName: null,
      uploadedFileMime: null,
    });
  };

  const handleLoadActiveNwsAdvisories = async () => {
    setLoadingAlerts(true);
    setFeedMessage('');
    try {
      const alerts = await fetchRealtimeNwsWeatherAlerts('WA,OR,ID');
      setLiveAlerts(alerts.slice(0, 12));
      setFeedMessage(
        alerts.length > 0
          ? `Loaded ${alerts.length} active NWS advisory/warning polygon(s). Select one below to capture over a geographic base map.`
          : 'No active NWS polygons currently issued for WA/OR/ID.'
      );
    } catch {
      setFeedMessage('Offline or NWS feed unavailable — you can still attach a Local Map Library snapshot or uploaded file.');
    } finally {
      setLoadingAlerts(false);
    }
  };

  const handleCaptureNwsAlertSnapshot = async (alert: WeatherAlertFeature) => {
    setCapturingId(alert.id);
    setFeedMessage(`Rendering geographic base map & overlays for "${alert.event}"...`);
    try {
      const rendered = await renderNwsAlertMapSnapshotDataUrl(alert, {
        jurisdictionId,
        activeOverlays,
        customVectorFeatures: allImportedVectors,
        localTileUrlTemplate: selectedLibraryItem?.tileUrlTemplate,
      });
      onChange({
        ...map,
        enabled: true,
        attachmentMode: 'MAP_FEED_SNAPSHOT',
        presetKind: 'NWS_ADVISORY_AREA',
        title: `NWS ${alert.event} — ${alert.areaDesc.slice(0, 60)}`,
        caption: alert.headline || `${alert.event} (${alert.severity}) for ${alert.areaDesc}.`,
        sourceAttribution: `${alert.senderName} (NWS / NOAA · ${rendered.baseSourceLabel})`,
        timestampIso: alert.effective || new Date().toISOString(),
        referenceUrl: alert.alertUrl,
        imageDataUrl: rendered.dataUrl,
        uploadedFileName: null,
        uploadedFileMime: rendered.mimeType,
      });
      setFeedMessage(
        `Captured NWS polygon over ${rendered.baseSourceLabel} for "${alert.event}".`
      );
    } finally {
      setCapturingId(null);
    }
  };

  const handleAttachLocalLibraryMap = async (item: LocalMapLibraryItem) => {
    const scope = getJurisdictionBounds(jurisdictionId);
    const overlaysLabel = activeOverlays
      .map((id) => RESPONSE_OVERLAY_SPECS.find((s) => s.id === id)?.shortLabel)
      .filter(Boolean)
      .join(', ');

    // Direct local PNG/JPG/WebP/SVG/PDF map export (e.g. T.REX / MGRS / local image)
    if (item.imageDataUrl) {
      onChange({
        ...map,
        enabled: true,
        attachmentMode: 'LOCAL_MAP_LIBRARY',
        presetKind: 'REGIONAL_COP_SNAPSHOT',
        title: item.name,
        caption: `${scope.label}${overlaysLabel ? ` · Active Overlays: ${overlaysLabel}` : ''}.`,
        sourceAttribution: item.sourceAttribution,
        timestampIso: new Date().toISOString(),
        referenceUrl: '',
        imageDataUrl: item.imageDataUrl,
        uploadedFileName: item.fileName || null,
        uploadedFileMime: item.mimeType || 'image/png',
      });
      setFeedMessage(`Attached local map asset "${item.name}" to this report.`);
      return;
    }

    setCapturingId(item.id);
    setFeedMessage(`Composing ${scope.scopeType} local map snapshot with selected overlays...`);
    try {
      const effectiveOverlays: ResponseOverlayId[] =
        item.kind === 'TREX_MGRS_TOPO' && !activeOverlays.includes('MGRS_USNG_GRID')
          ? [...activeOverlays, 'MGRS_USNG_GRID']
          : activeOverlays;

      const vectors = [
        ...(item.vectorFeatures || []),
        ...allImportedVectors.filter(
          (v) => !(item.vectorFeatures || []).some((iv) => iv.id === v.id)
        ),
      ];

      const rendered = await renderLocalLibraryMapSnapshotDataUrl({
        jurisdictionId,
        activeOverlays: effectiveOverlays,
        customVectorFeatures: vectors,
        localTileUrlTemplate: item.tileUrlTemplate,
        customTitle: `${item.name.toUpperCase()} · ${scope.mgrsZoneLabel}`,
        customSubtitle: `${scope.label}${overlaysLabel ? ` · ${overlaysLabel}` : ''}`,
      });

      onChange({
        ...map,
        enabled: true,
        attachmentMode: 'LOCAL_MAP_LIBRARY',
        presetKind: 'REGIONAL_COP_SNAPSHOT',
        title: `${item.name} (${scope.scopeType})`,
        caption: `${scope.description}${overlaysLabel ? ` Layers: ${overlaysLabel}.` : ''}`,
        sourceAttribution: `${item.sourceAttribution} (${rendered.baseSourceLabel})`,
        timestampIso: new Date().toISOString(),
        referenceUrl: '',
        imageDataUrl: rendered.dataUrl,
        uploadedFileName: item.fileName || null,
        uploadedFileMime: rendered.mimeType,
      });
      setFeedMessage(`Attached "${item.name}" (${rendered.baseSourceLabel}) to this report.`);
    } finally {
      setCapturingId(null);
    }
  };

  const handleImportToLocalLibrary = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    const baseName = file.name.replace(/\.[^.]+$/, '');

    if (lower.endsWith('.kml') || lower.endsWith('.geojson') || lower.endsWith('.json')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        try {
          const features = lower.endsWith('.kml')
            ? parseLocalKml(reader.result, baseName)
            : parseLocalGeoJson(reader.result, baseName);
          const created: LocalMapLibraryItem = {
            id: `local-vec-${Date.now()}`,
            name: baseName,
            kind: 'KML_GEOJSON_LAYER',
            jurisdictionId,
            fileName: file.name,
            mimeType: file.type || 'application/geo+json',
            vectorFeatures: features,
            sourceAttribution: `Local Vector Layer (${file.name})`,
            addedAt: new Date().toISOString(),
          };
          saveLocalMapLibraryItem(created);
          setSelectedLibraryId(created.id);
          if (!activeOverlays.includes('HAZARD_POLYGONS')) {
            setActiveOverlays((prev) => [...prev, 'HAZARD_POLYGONS']);
          }
          setFeedMessage(
            `Imported ${features.length} feature(s) from "${file.name}" into Local Map Library.`
          );
        } catch {
          setFeedMessage(`Could not parse "${file.name}" as valid KML or GeoJSON.`);
        }
      };
      reader.readAsText(file);
      return;
    }

    if (lower.endsWith('.mbtiles') || lower.endsWith('.pmtiles')) {
      const created: LocalMapLibraryItem = {
        id: `local-tiles-${Date.now()}`,
        name: `${baseName} (Local Tile Archive)`,
        kind: 'MBTILES_LOCAL',
        jurisdictionId,
        fileName: file.name,
        mimeType: 'application/vnd.mapbox-vector-tile',
        tileUrlTemplate: `/maps/${encodeURIComponent(baseName)}/{z}/{x}/{y}.png`,
        sourceAttribution: `Local Tile Archive (${file.name})`,
        addedAt: new Date().toISOString(),
      };
      saveLocalMapLibraryItem(created);
      setSelectedLibraryId(created.id);
      setFeedMessage(
        `Registered "${file.name}" in Local Map Library (auto-falls back to local vector base if tile server is offline).`
      );
      return;
    }

    // Image / T.REX export / PDF map file
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const kind: LocalMapAssetKind = /trex|t\.rex|mgrs|usng|topo/i.test(file.name)
        ? 'TREX_MGRS_TOPO'
        : 'PDF_IMAGE_MAP';
      const created: LocalMapLibraryItem = {
        id: `local-img-${Date.now()}`,
        name: baseName,
        kind,
        jurisdictionId,
        fileName: file.name,
        mimeType: file.type || 'image/png',
        imageDataUrl: reader.result,
        sourceAttribution: `Local Map Library (${file.name})`,
        addedAt: new Date().toISOString(),
      };
      saveLocalMapLibraryItem(created);
      setSelectedLibraryId(created.id);
      setFeedMessage(`Saved "${file.name}" to Local Map Library. Click "Render & Attach" to include in report.`);
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          ...map,
          enabled: true,
          attachmentMode: 'UPLOAD_IMAGE_FILE',
          presetKind: 'CUSTOM_UPLOAD',
          title: map.title || file.name.replace(/\.[^.]+$/, ''),
          sourceAttribution: map.sourceAttribution || `Uploaded File (${file.name})`,
          imageDataUrl: reader.result,
          uploadedFileName: file.name,
          uploadedFileMime: file.type || 'application/octet-stream',
          timestampIso: new Date().toISOString(),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const isPreviewableImage = Boolean(
    map.imageDataUrl &&
      (map.imageDataUrl.startsWith('data:image/') || map.uploadedFileMime?.startsWith('image/'))
  );

  return (
    <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Map size={17} className="text-[#FBBF24]" aria-hidden="true" />
          <span className="text-sm font-extrabold text-[#FBBF24]">
            Optional Map Attachment (Base Map, Local Library &amp; Overlays)
          </span>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-100 cursor-pointer">
          <input
            type="checkbox"
            checked={map.enabled}
            onChange={(e) => onChange({ ...map, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#FBBF24]"
          />
          <span>{map.enabled ? 'Map Included in Report' : 'Include Optional Map Block'}</span>
        </label>
      </div>

      {!map.enabled ? (
        <p className="text-xs text-slate-300">
          Map block is omitted. Toggle on to attach a live NWS/COP snapshot, a zero-cost Local Map Library asset (KML, GeoJSON, .mbtiles, T.REX/MGRS topo, response overlays), or an uploaded image/PDF.
        </p>
      ) : (
        <div className="space-y-3 pt-1">
          {/* 3-Option Source Selector */}
          <div
            role="tablist"
            aria-label="Choose map attachment source"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={map.attachmentMode === 'MAP_FEED_SNAPSHOT'}
              onClick={() => handleModeChange('MAP_FEED_SNAPSHOT')}
              className={`adaptive-control px-2.5 py-2 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                map.attachmentMode === 'MAP_FEED_SNAPSHOT'
                  ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                  : 'bg-[#131B2F] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]'
              }`}
            >
              <Camera size={14} aria-hidden="true" />
              <span>Feed Snapshot</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={map.attachmentMode === 'LOCAL_MAP_LIBRARY'}
              onClick={() => handleModeChange('LOCAL_MAP_LIBRARY')}
              className={`adaptive-control px-2.5 py-2 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                map.attachmentMode === 'LOCAL_MAP_LIBRARY'
                  ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                  : 'bg-[#131B2F] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]'
              }`}
            >
              <FolderOpen size={14} aria-hidden="true" />
              <span>Local Map Library</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={map.attachmentMode === 'UPLOAD_IMAGE_FILE'}
              onClick={() => handleModeChange('UPLOAD_IMAGE_FILE')}
              className={`adaptive-control px-2.5 py-2 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                map.attachmentMode === 'UPLOAD_IMAGE_FILE'
                  ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                  : 'bg-[#131B2F] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]'
              }`}
            >
              <Upload size={14} aria-hidden="true" />
              <span>Upload File</span>
            </button>
          </div>

          {/* Shared Response-Specific Overlay Toggles (for Feed Snapshot & Local Map Library) */}
          {map.attachmentMode !== 'UPLOAD_IMAGE_FILE' && (
            <div className="p-2.5 rounded-lg bg-[#0d182e] border border-[#243454] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FBBF24]">
                  <Layers size={13} aria-hidden="true" />
                  <span>Response-Specific Overlays</span>
                </span>
                <select
                  aria-label="Select jurisdiction map bounds"
                  value={jurisdictionId}
                  onChange={(e) => setJurisdictionId(e.target.value as JurisdictionScopeId)}
                  className="eoc-input py-1 px-2 text-xs font-bold w-full sm:w-auto"
                >
                  {JURISDICTION_PRESETS.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RESPONSE_OVERLAY_SPECS.map((spec) => {
                  const active = activeOverlays.includes(spec.id);
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => toggleOverlay(spec.id)}
                      aria-pressed={active}
                      title={spec.description}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold cursor-pointer transition-colors border ${
                        active
                          ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                          : 'bg-[#131B2F] text-slate-200 border-[#2e4570] hover:border-[#FBBF24]'
                      }`}
                    >
                      {spec.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* OPTION 1: MAP / FEED SNAPSHOT */}
          {map.attachmentMode === 'MAP_FEED_SNAPSHOT' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="wr-map-preset" className="text-xs font-extrabold text-[#FBBF24]">
                  Active Map / Hazard Feed Snapshot
                </label>
                <button
                  type="button"
                  disabled={loadingAlerts}
                  onClick={handleLoadActiveNwsAdvisories}
                  className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                >
                  <Radio size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>{loadingAlerts ? 'Loading NWS...' : 'Capture Active NWS Advisory Polygon'}</span>
                </button>
              </div>

              <select
                id="wr-map-preset"
                value={map.presetKind}
                onChange={(e) => handleSelectPreset(e.target.value as ReportMapPresetKind)}
                className="eoc-input adaptive-control text-xs"
              >
                {REPORT_MAP_PRESETS.filter((p) => p.kind !== 'CUSTOM_UPLOAD').map((p) => (
                  <option key={p.kind} value={p.kind}>
                    {p.label}
                  </option>
                ))}
              </select>

              {liveAlerts.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scroll pr-1">
                  {liveAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      disabled={capturingId !== null}
                      onClick={() => handleCaptureNwsAlertSnapshot(alert)}
                      className="w-full text-left p-2 rounded bg-[#0b0f19] border border-[#2c3e66] hover:border-[#FBBF24] text-xs cursor-pointer flex items-center justify-between gap-2 disabled:opacity-60"
                    >
                      <span className="truncate font-bold text-slate-100">
                        {alert.event} ({alert.severity}) — {alert.areaDesc}
                      </span>
                      <span className="text-[#FBBF24] font-extrabold shrink-0">
                        {capturingId === alert.id ? 'Rendering...' : 'Capture'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {savedSnapshots.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-[#243454]">
                  <div className="text-[11px] font-extrabold uppercase text-slate-300">
                    Saved Regional COP Map Snapshots ({savedSnapshots.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {savedSnapshots.map((snap) => (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...map,
                            enabled: true,
                            attachmentMode: 'MAP_FEED_SNAPSHOT',
                            presetKind: 'REGIONAL_COP_SNAPSHOT',
                            title: snap.title,
                            caption: snap.caption,
                            sourceAttribution: snap.sourceAttribution,
                            timestampIso: snap.timestampIso,
                            referenceUrl: snap.referenceUrl,
                            imageDataUrl: snap.imageDataUrl,
                            uploadedFileName: null,
                            uploadedFileMime: 'image/png',
                          })
                        }
                        className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                      >
                        <Camera size={13} className="text-[#FBBF24]" aria-hidden="true" />
                        <span>Use: {snap.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* OPTION 2: LOCAL MAP LIBRARY (.mbtiles, KML/GeoJSON, T.REX/MGRS, PDF/Images) */}
          {map.attachmentMode === 'LOCAL_MAP_LIBRARY' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#FBBF24]">
                  Local Map Library (Zero Subscription Cost)
                </span>
                <label className="eoc-button adaptive-control px-2.5 py-1 text-xs cursor-pointer">
                  <Upload size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Import KML / GeoJSON / .mbtiles / T.REX / PDF</span>
                  <input
                    type="file"
                    accept=".kml,.geojson,.json,.mbtiles,.pmtiles,image/png,image/jpeg,image/webp,image/svg+xml,application/pdf"
                    onChange={handleImportToLocalLibrary}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scroll pr-1">
                {localMapLibrary.map((item) => {
                  const isSelected = selectedLibraryItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-2 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#0b0f19] border-[#FBBF24]'
                          : 'bg-[#0b0f19]/75 border-[#2c3e66]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLibraryId(item.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer bg-transparent border-0 p-0"
                      >
                        <div className="font-extrabold text-slate-100 truncate">{item.name}</div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {item.kind.replaceAll('_', ' ')}
                          {item.vectorFeatures ? ` · ${item.vectorFeatures.length} vector features` : ''}
                          {item.fileName ? ` · ${item.fileName}` : ''}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={capturingId !== null}
                          onClick={() => handleAttachLocalLibraryMap(item)}
                          className="eoc-button-primary px-2.5 py-1 text-[11px] disabled:opacity-60"
                        >
                          {capturingId === item.id ? 'Rendering...' : 'Render & Attach'}
                        </button>
                        {!item.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => removeLocalMapLibraryItem(item.id)}
                            aria-label={`Remove ${item.name} from Local Map Library`}
                            title="Remove from Local Map Library"
                            className="p-1.5 rounded border-0 bg-transparent hover:bg-red-900/70 text-slate-300 hover:text-red-100 cursor-pointer"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* OPTION 3: UPLOAD MAP IMAGE / FILE */}
          {map.attachmentMode === 'UPLOAD_IMAGE_FILE' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="text-xs text-slate-200">
                Attach a downloaded utility outage map, T.REX/MGRS topo graphic, regional hazard PNG/JPG, or PDF briefing map from this device.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="eoc-button-primary adaptive-control text-xs cursor-pointer">
                  <Upload size={14} aria-hidden="true" />
                  <span>{map.uploadedFileName ? 'Replace Map Image / File' : 'Choose Map Image / File'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>

                {map.uploadedFileName && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                    <FileImage size={14} aria-hidden="true" />
                    <span>{map.uploadedFileName}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {feedMessage && (
            <p role="status" className="text-xs text-emerald-200 font-semibold">
              {feedMessage}
            </p>
          )}

          {/* Full-Width Live Attached Preview */}
          {map.imageDataUrl && (
            <div className="rounded-lg overflow-hidden border border-[#355080] bg-[#131B2F] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 px-1">
                <span>
                  {isPreviewableImage
                    ? 'Attached Map Preview (Full-Width in Report)'
                    : `Attached File: ${map.uploadedFileName || 'Map Document'}`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...map,
                      imageDataUrl: null,
                      uploadedFileName: null,
                      uploadedFileMime: null,
                    })
                  }
                  className="inline-flex items-center gap-1 text-red-300 hover:text-red-100 cursor-pointer border-0 bg-transparent"
                >
                  <X size={13} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
              {isPreviewableImage && (
                <img
                  src={map.imageDataUrl}
                  alt={map.title}
                  className="w-full h-auto block rounded bg-white"
                />
              )}
            </div>
          )}

          {/* Plain-Language Map Metadata Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="wr-map-title" className="block text-xs font-bold text-slate-100 mb-1">
                Map Title
              </label>
              <input
                id="wr-map-title"
                value={map.title}
                onChange={(e) => onChange({ ...map, title: e.target.value })}
                className="eoc-input adaptive-control text-xs"
              />
            </div>
            <div>
              <label htmlFor="wr-map-source" className="block text-xs font-bold text-slate-100 mb-1">
                Source Attribution (NWS, Local Map Library, or Uploaded Reference)
              </label>
              <input
                id="wr-map-source"
                value={map.sourceAttribution}
                onChange={(e) => onChange({ ...map, sourceAttribution: e.target.value })}
                className="eoc-input adaptive-control text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wr-map-caption" className="block text-xs font-bold text-slate-100 mb-1">
              Plain-Language Caption
            </label>
            <textarea
              id="wr-map-caption"
              rows={2}
              value={map.caption}
              onChange={(e) => onChange({ ...map, caption: e.target.value })}
              placeholder="Explain what this map shows (e.g., active NWS advisory area, search sectors, or staging hubs)..."
              className="eoc-input text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="wr-map-time" className="block text-xs font-bold text-slate-100 mb-1">
                Map Timestamp
              </label>
              <input
                id="wr-map-time"
                type="datetime-local"
                value={map.timestampIso.slice(0, 16)}
                onChange={(e) =>
                  onChange({
                    ...map,
                    timestampIso: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : new Date().toISOString(),
                  })
                }
                className="eoc-input adaptive-control text-xs"
              />
            </div>
            <div>
              <label htmlFor="wr-map-url" className="block text-xs font-bold text-slate-100 mb-1">
                Reference URL (Optional)
              </label>
              <input
                id="wr-map-url"
                type="url"
                value={map.referenceUrl}
                onChange={(e) => onChange({ ...map, referenceUrl: e.target.value })}
                placeholder="https://www.weather.gov/sew/"
                className="eoc-input adaptive-control text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
