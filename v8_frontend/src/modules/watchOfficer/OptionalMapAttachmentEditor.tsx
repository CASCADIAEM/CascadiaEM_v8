import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  CheckCircle2,
  HardDrive,
  ChevronDown,
  ChevronUp,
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
  computeVectorFeaturesBounds,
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
import { extractKmzArchive } from './kmzExtractor';
import {
  fetchVaultMbtilesList,
  rasterizePdfMapViaBackend,
  uploadMbtilesToVault,
  type VaultMbtilesInfo,
} from './localMapBackendClient';

interface OptionalMapAttachmentEditorProps {
  map: OptionalReportMapAttachment;
  onChange: (next: OptionalReportMapAttachment) => void;
}

type ActiveRenderSource =
  | { kind: 'PRESET'; presetKind: ReportMapPresetKind }
  | { kind: 'NWS_ALERT'; alert: WeatherAlertFeature }
  | { kind: 'LOCAL_ITEM'; item: LocalMapLibraryItem }
  | { kind: 'STATIC' };

export const OptionalMapAttachmentEditor: React.FC<OptionalMapAttachmentEditorProps> = ({
  map,
  onChange,
}) => {
  const savedSnapshots = useSavedReportMapSnapshots();
  const localMapLibrary = useLocalMapLibrary();
  const [vaultMbtiles, setVaultMbtiles] = useState<VaultMbtilesInfo[]>([]);
  const [vaultMapsDir, setVaultMapsDir] = useState<string | null>(null);
  const [liveAlerts, setLiveAlerts] = useState<WeatherAlertFeature[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [capturingId, setCapturingId] = useState<string | null>(null);
  const [feedMessage, setFeedMessage] = useState('');
  const [isContainerExpanded, setIsContainerExpanded] = useState<boolean>(true);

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

  const mapRef = useRef(map);
  mapRef.current = map;
  const activeSourceRef = useRef<ActiveRenderSource>({
    kind: 'PRESET',
    presetKind: map.presetKind,
  });

  // Merge vault-discovered .mbtiles files into the Local Map Library list (deduped by fileName/id)
  const combinedLibrary = useMemo<LocalMapLibraryItem[]>(() => {
    const existingKeys = new Set(
      localMapLibrary.map((i) => (i.fileName || i.id).toLowerCase())
    );
    const vaultItems: LocalMapLibraryItem[] = vaultMbtiles
      .filter((m) => !existingKeys.has(m.fileName.toLowerCase()) && !existingKeys.has(m.id.toLowerCase()))
      .map((m) => ({
        id: `vault-mbtiles-${m.id}`,
        name: `${m.name} (Vault MBTiles · Z${m.minzoom}–${m.maxzoom})`,
        kind: 'MBTILES_LOCAL',
        jurisdictionId: 'MUNICIPAL_EDMONDS_SHORELINE',
        fileName: m.fileName,
        mimeType: 'application/vnd.sqlite3',
        tileUrlTemplate: m.tileUrlTemplate,
        bounds: m.bounds,
        minZoom: m.minzoom,
        maxZoom: m.maxzoom,
        sourceAttribution: `Local NVMe Vault MBTiles (${m.fileName})`,
        addedAt: new Date().toISOString(),
        isBuiltIn: true,
      }));
    return [...vaultItems, ...localMapLibrary];
  }, [vaultMbtiles, localMapLibrary]);

  const selectedLibraryItem = useMemo(
    () => combinedLibrary.find((item) => item.id === selectedLibraryId) || combinedLibrary[0],
    [combinedLibrary, selectedLibraryId]
  );

  const allImportedVectors = useMemo<LocalVectorFeature[]>(
    () => combinedLibrary.flatMap((item) => item.vectorFeatures || []),
    [combinedLibrary]
  );

  useEffect(() => {
    if (!map.enabled) return;
    let active = true;
    fetchVaultMbtilesList().then((res) => {
      if (!active) return;
      setVaultMbtiles(res.maps);
      setVaultMapsDir(res.vaultMapsDir);
    });
    return () => {
      active = false;
    };
  }, [map.enabled]);

  const renderAndAttachPreset = useCallback(
    async (
      kind: ReportMapPresetKind,
      nextJurisdiction = jurisdictionId,
      nextOverlays = activeOverlays
    ) => {
      const spec = REPORT_MAP_PRESETS.find((p) => p.kind === kind) || REPORT_MAP_PRESETS[0];
      const scope = getJurisdictionBounds(nextJurisdiction);
      activeSourceRef.current = { kind: 'PRESET', presetKind: kind };
      setCapturingId(`preset-${kind}`);
      setFeedMessage(`Rendering ${spec.label} (${scope.scopeType})...`);
      try {
        const rendered = await renderLocalLibraryMapSnapshotDataUrl({
          jurisdictionId: nextJurisdiction,
          activeOverlays: nextOverlays,
          customVectorFeatures: allImportedVectors,
          localTileUrlTemplate: selectedLibraryItem?.tileUrlTemplate,
          customTitle: `${spec.defaultTitle.toUpperCase()} · ${scope.mgrsZoneLabel}`,
          customSubtitle: `${scope.label}`,
        });
        onChange({
          ...mapRef.current,
          enabled: true,
          attachmentMode: 'MAP_FEED_SNAPSHOT',
          presetKind: kind,
          title: spec.defaultTitle,
          caption: spec.defaultCaption,
          sourceAttribution: `${spec.defaultSource} (${rendered.baseSourceLabel})`,
          referenceUrl: spec.defaultReferenceUrl,
          timestampIso: new Date().toISOString(),
          imageDataUrl: rendered.dataUrl,
          uploadedFileName: null,
          uploadedFileMime: rendered.mimeType,
        });
        setFeedMessage(`Attached "${spec.defaultTitle}" (${rendered.baseSourceLabel}) to this report.`);
      } finally {
        setCapturingId(null);
      }
    },
    [jurisdictionId, activeOverlays, allImportedVectors, selectedLibraryItem, onChange]
  );

  const handleCaptureNwsAlertSnapshot = useCallback(
    async (
      alert: WeatherAlertFeature,
      nextJurisdiction = jurisdictionId,
      nextOverlays = activeOverlays
    ) => {
      activeSourceRef.current = { kind: 'NWS_ALERT', alert };
      setCapturingId(alert.id);
      setFeedMessage(`Rendering geographic base map & overlays for "${alert.event}"...`);
      try {
        const rendered = await renderNwsAlertMapSnapshotDataUrl(alert, {
          jurisdictionId: nextJurisdiction,
          activeOverlays: nextOverlays,
          customVectorFeatures: allImportedVectors,
          localTileUrlTemplate: selectedLibraryItem?.tileUrlTemplate,
        });
        onChange({
          ...mapRef.current,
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
          `Attached NWS polygon over ${rendered.baseSourceLabel} for "${alert.event}".`
        );
      } finally {
        setCapturingId(null);
      }
    },
    [jurisdictionId, activeOverlays, allImportedVectors, selectedLibraryItem, onChange]
  );

  const handleAttachLocalLibraryMap = useCallback(
    async (
      item: LocalMapLibraryItem,
      nextJurisdiction = jurisdictionId,
      nextOverlays = activeOverlays
    ) => {
      setSelectedLibraryId(item.id);
      const scope = getJurisdictionBounds(nextJurisdiction);
      const overlaysLabel = nextOverlays
        .map((id) => RESPONSE_OVERLAY_SPECS.find((s) => s.id === id)?.shortLabel)
        .filter(Boolean)
        .join(', ');

      // Direct local PNG/JPG/WebP/SVG map export (or pre-rasterized PDF / KMZ GroundOverlay)
      if (item.imageDataUrl && item.imageDataUrl.startsWith('data:image/')) {
        activeSourceRef.current = { kind: 'STATIC' };
        onChange({
          ...mapRef.current,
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
        setFeedMessage(`Attached local map image "${item.name}" to this report.`);
        return;
      }

      activeSourceRef.current = { kind: 'LOCAL_ITEM', item };
      setCapturingId(item.id);
      setFeedMessage(`Rendering "${item.name}" with active overlays...`);
      try {
        const effectiveOverlays: ResponseOverlayId[] =
          item.kind === 'TREX_MGRS_TOPO' && !nextOverlays.includes('MGRS_USNG_GRID')
            ? [...nextOverlays, 'MGRS_USNG_GRID']
            : nextOverlays;

        const vectors = [
          ...(item.vectorFeatures || []),
          ...allImportedVectors.filter(
            (v) => !(item.vectorFeatures || []).some((iv) => iv.id === v.id)
          ),
        ];

        const customBounds =
          item.bounds ||
          (item.vectorFeatures && item.vectorFeatures.length > 0
            ? computeVectorFeaturesBounds(item.vectorFeatures)
            : null);

        const rendered = await renderLocalLibraryMapSnapshotDataUrl({
          jurisdictionId: nextJurisdiction,
          activeOverlays: effectiveOverlays,
          customVectorFeatures: vectors,
          localTileUrlTemplate: item.tileUrlTemplate,
          customBounds,
          minZoom: item.minZoom,
          maxZoom: item.maxZoom,
          customTitle: `${item.name.toUpperCase()} · ${scope.mgrsZoneLabel}`,
          customSubtitle: `${scope.label}${overlaysLabel ? ` · ${overlaysLabel}` : ''}`,
        });

        onChange({
          ...mapRef.current,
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
    },
    [jurisdictionId, activeOverlays, allImportedVectors, onChange]
  );

  const rerenderActiveIfDynamic = (
    nextJurisdiction: JurisdictionScopeId,
    nextOverlays: ResponseOverlayId[]
  ) => {
    if (!mapRef.current.enabled) return;
    const src = activeSourceRef.current;
    if (src.kind === 'NWS_ALERT') {
      void handleCaptureNwsAlertSnapshot(src.alert, nextJurisdiction, nextOverlays);
    } else if (src.kind === 'LOCAL_ITEM') {
      void handleAttachLocalLibraryMap(src.item, nextJurisdiction, nextOverlays);
    } else if (src.kind === 'PRESET' && mapRef.current.attachmentMode === 'MAP_FEED_SNAPSHOT') {
      void renderAndAttachPreset(src.presetKind, nextJurisdiction, nextOverlays);
    }
  };

  const toggleOverlay = (id: ResponseOverlayId) => {
    const nextOverlays = activeOverlays.includes(id)
      ? activeOverlays.filter((item) => item !== id)
      : [...activeOverlays, id];
    setActiveOverlays(nextOverlays);
    rerenderActiveIfDynamic(jurisdictionId, nextOverlays);
  };

  const handleJurisdictionChange = (nextJurisdiction: JurisdictionScopeId) => {
    setJurisdictionId(nextJurisdiction);
    rerenderActiveIfDynamic(nextJurisdiction, activeOverlays);
  };

  const handleToggleEnabled = (enabled: boolean) => {
    if (!enabled) {
      onChange({ ...map, enabled: false });
      return;
    }
    onChange({ ...map, enabled: true });
    if (!map.imageDataUrl) {
      if (map.attachmentMode === 'LOCAL_MAP_LIBRARY' && selectedLibraryItem) {
        void handleAttachLocalLibraryMap(selectedLibraryItem);
      } else if (map.attachmentMode === 'MAP_FEED_SNAPSHOT') {
        void renderAndAttachPreset(map.presetKind);
      }
    }
  };

  const handleModeChange = (mode: ReportMapAttachmentMode) => {
    onChange({
      ...map,
      attachmentMode: mode,
      presetKind: mode === 'UPLOAD_IMAGE_FILE' ? 'CUSTOM_UPLOAD' : map.presetKind,
    });
  };

  const handleSelectPreset = (kind: ReportMapPresetKind) => {
    void renderAndAttachPreset(kind);
  };

  const handleLoadActiveNwsAdvisories = async () => {
    setLoadingAlerts(true);
    setFeedMessage('');
    try {
      const alerts = await fetchRealtimeNwsWeatherAlerts('WA,OR,ID');
      setLiveAlerts(alerts.slice(0, 12));
      setFeedMessage(
        alerts.length > 0
          ? `Loaded ${alerts.length} active NWS advisory/warning polygon(s). Click any alert below to capture & attach.`
          : 'No active NWS polygons currently issued for WA/OR/ID.'
      );
    } catch {
      setFeedMessage('Offline or NWS feed unavailable — you can still attach a Local Map Library snapshot or uploaded file.');
    } finally {
      setLoadingAlerts(false);
    }
  };

  const processImportedFile = async (file: File, saveToLibrary: boolean) => {
    const lower = file.name.toLowerCase();
    const baseName = file.name.replace(/\.[^.]+$/, '');

    // 1. KMZ (zipped KML + optional GroundOverlay raster image)
    if (lower.endsWith('.kmz')) {
      setCapturingId('import-kmz');
      setFeedMessage(`Extracting KMZ archive "${file.name}"...`);
      try {
        const buffer = await file.arrayBuffer();
        const extracted = await extractKmzArchive(buffer);
        const features = extracted.kmlTexts.flatMap((kml) => parseLocalKml(kml, baseName));

        if (features.length === 0 && extracted.embeddedImageDataUrl) {
          const created: LocalMapLibraryItem = {
            id: `local-kmz-${Date.now()}`,
            name: `${baseName} (KMZ Overlay)`,
            kind: 'PDF_IMAGE_MAP',
            jurisdictionId,
            fileName: file.name,
            mimeType: 'image/png',
            imageDataUrl: extracted.embeddedImageDataUrl,
            sourceAttribution: `Imported KMZ Overlay (${file.name})`,
            addedAt: new Date().toISOString(),
          };
          if (saveToLibrary) saveLocalMapLibraryItem(created);
          await handleAttachLocalLibraryMap(created);
          return;
        }

        if (features.length === 0) {
          setFeedMessage(`"${file.name}" did not contain recognizable KML placemarks or overlay images.`);
          return;
        }

        const nextOverlays = activeOverlays.includes('HAZARD_POLYGONS')
          ? activeOverlays
          : ([...activeOverlays, 'HAZARD_POLYGONS'] as ResponseOverlayId[]);
        setActiveOverlays(nextOverlays);

        const created: LocalMapLibraryItem = {
          id: `local-kmz-${Date.now()}`,
          name: `${baseName} (KMZ)`,
          kind: 'KML_GEOJSON_LAYER',
          jurisdictionId,
          fileName: file.name,
          mimeType: 'application/vnd.google-earth.kmz',
          vectorFeatures: features,
          bounds: computeVectorFeaturesBounds(features),
          sourceAttribution: `Local KMZ Layer (${file.name})`,
          addedAt: new Date().toISOString(),
        };
        if (saveToLibrary) saveLocalMapLibraryItem(created);
        await handleAttachLocalLibraryMap(created, jurisdictionId, nextOverlays);
      } catch (err) {
        setFeedMessage(
          `Could not read KMZ "${file.name}": ${err instanceof Error ? err.message : 'Invalid archive'}`
        );
      } finally {
        setCapturingId(null);
      }
      return;
    }

    // 2. KML / GeoJSON vector files
    if (lower.endsWith('.kml') || lower.endsWith('.geojson') || lower.endsWith('.json')) {
      setCapturingId('import-vector');
      try {
        const text = await file.text();
        const features = lower.endsWith('.kml')
          ? parseLocalKml(text, baseName)
          : parseLocalGeoJson(text, baseName);
        const nextOverlays = activeOverlays.includes('HAZARD_POLYGONS')
          ? activeOverlays
          : ([...activeOverlays, 'HAZARD_POLYGONS'] as ResponseOverlayId[]);
        setActiveOverlays(nextOverlays);

        const created: LocalMapLibraryItem = {
          id: `local-vec-${Date.now()}`,
          name: baseName,
          kind: 'KML_GEOJSON_LAYER',
          jurisdictionId,
          fileName: file.name,
          mimeType: file.type || 'application/geo+json',
          vectorFeatures: features,
          bounds: computeVectorFeaturesBounds(features),
          sourceAttribution: `Local Vector Layer (${file.name})`,
          addedAt: new Date().toISOString(),
        };
        if (saveToLibrary) saveLocalMapLibraryItem(created);
        await handleAttachLocalLibraryMap(created, jurisdictionId, nextOverlays);
      } catch {
        setFeedMessage(`Could not parse "${file.name}" as valid KML or GeoJSON.`);
      } finally {
        setCapturingId(null);
      }
      return;
    }

    // 3. MBTiles / PMTiles archive — upload to local SQLite tile server in v8_backend
    if (lower.endsWith('.mbtiles') || lower.endsWith('.pmtiles')) {
      setCapturingId('import-mbtiles');
      setFeedMessage(`Uploading "${file.name}" to local NVMe tile server...`);
      try {
        const res = lower.endsWith('.mbtiles')
          ? await uploadMbtilesToVault(file)
          : { ok: false, error: 'PMTiles registered with vector fallback.' };

        const created: LocalMapLibraryItem = {
          id: `local-tiles-${Date.now()}`,
          name: res.ok && res.map ? res.map.name : `${baseName} (Local Tile Archive)`,
          kind: 'MBTILES_LOCAL',
          jurisdictionId,
          fileName: file.name,
          mimeType: 'application/vnd.sqlite3',
          tileUrlTemplate:
            res.ok && res.map
              ? res.map.tileUrlTemplate
              : `/maps/${encodeURIComponent(baseName)}/{z}/{x}/{y}.png`,
          bounds: res.ok && res.map ? res.map.bounds : null,
          minZoom: res.ok && res.map ? res.map.minzoom : undefined,
          maxZoom: res.ok && res.map ? res.map.maxzoom : undefined,
          sourceAttribution:
            res.ok && res.map
              ? `Local Vault MBTiles (${res.map.fileName} · Z${res.map.minzoom}–${res.map.maxzoom})`
              : `Local Tile Archive (${file.name})`,
          addedAt: new Date().toISOString(),
        };
        if (saveToLibrary) saveLocalMapLibraryItem(created);
        if (res.ok && res.map) {
          setVaultMbtiles((prev) => [
            res.map!,
            ...prev.filter((m) => m.id !== res.map!.id),
          ]);
        }
        await handleAttachLocalLibraryMap(created);
        if (!res.ok && res.error) {
          setFeedMessage(`${res.error} Attached fallback map for "${file.name}".`);
        }
      } finally {
        setCapturingId(null);
      }
      return;
    }

    // 4. PDF map — rasterize Page 1 to crisp PNG via local backend (sips / pdftoppm)
    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      setCapturingId('import-pdf');
      setFeedMessage(`Converting PDF map "${file.name}" (Page 1) to print-ready PNG...`);
      try {
        const res = await rasterizePdfMapViaBackend(file);
        if (res.ok && res.dataUrl) {
          const kind: LocalMapAssetKind = /trex|t\.rex|mgrs|usng|topo/i.test(file.name)
            ? 'TREX_MGRS_TOPO'
            : 'PDF_IMAGE_MAP';
          const created: LocalMapLibraryItem = {
            id: `local-pdf-${Date.now()}`,
            name: baseName,
            kind,
            jurisdictionId,
            fileName: file.name,
            mimeType: 'image/png',
            imageDataUrl: res.dataUrl,
            sourceAttribution: `PDF Map Sheet (${file.name})`,
            addedAt: new Date().toISOString(),
          };
          if (saveToLibrary) saveLocalMapLibraryItem(created);
          activeSourceRef.current = { kind: 'STATIC' };
          onChange({
            ...mapRef.current,
            enabled: true,
            attachmentMode: saveToLibrary ? 'LOCAL_MAP_LIBRARY' : 'UPLOAD_IMAGE_FILE',
            presetKind: saveToLibrary ? 'REGIONAL_COP_SNAPSHOT' : 'CUSTOM_UPLOAD',
            title: baseName,
            caption: `Page 1 map sheet rendered from ${file.name}.`,
            sourceAttribution: `PDF Map Sheet (${file.name})`,
            imageDataUrl: res.dataUrl,
            uploadedFileName: file.name,
            uploadedFileMime: 'image/png',
            timestampIso: new Date().toISOString(),
          });
          setFeedMessage(`Rendered Page 1 of "${file.name}" and attached it to this report.`);
        } else {
          setFeedMessage(
            res.error ||
              `Could not rasterize "${file.name}". Make sure the local backend (127.0.0.1:5001) is running or export the map as PNG/JPG.`
          );
        }
      } finally {
        setCapturingId(null);
      }
      return;
    }

    // 5. Standard raster/SVG map image (PNG, JPG, WebP, GIF, SVG)
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const kind: LocalMapAssetKind = /trex|t\.rex|mgrs|usng|topo/i.test(file.name)
        ? 'TREX_MGRS_TOPO'
        : 'PDF_IMAGE_MAP';
      if (saveToLibrary) {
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
      }
      activeSourceRef.current = { kind: 'STATIC' };
      onChange({
        ...mapRef.current,
        enabled: true,
        attachmentMode: saveToLibrary ? 'LOCAL_MAP_LIBRARY' : 'UPLOAD_IMAGE_FILE',
        presetKind: saveToLibrary ? 'REGIONAL_COP_SNAPSHOT' : 'CUSTOM_UPLOAD',
        title: baseName,
        caption: mapRef.current.caption || `Operational map attached from ${file.name}.`,
        sourceAttribution: `Uploaded Map (${file.name})`,
        imageDataUrl: reader.result,
        uploadedFileName: file.name,
        uploadedFileMime: file.type || 'image/png',
        timestampIso: new Date().toISOString(),
      });
      setFeedMessage(`Attached "${file.name}" directly to this report.`);
    };
    reader.readAsDataURL(file);
  };

  const handleImportToLocalLibrary = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void processImportedFile(file, true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void processImportedFile(file, false);
  };

  const isPreviewableImage = Boolean(
    map.imageDataUrl &&
      (map.imageDataUrl.startsWith('data:image/') || map.uploadedFileMime?.startsWith('image/'))
  );

  return (
    <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Map size={17} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
          <span className="text-sm font-extrabold text-[#FBBF24]">
            Optional Map Attachment (Base Map, Local Library &amp; Overlays)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-100 cursor-pointer"
            title="Include or omit the optional map block in the live preview and exported report"
          >
            <input
              type="checkbox"
              checked={map.enabled}
              onChange={(e) => handleToggleEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24] cursor-pointer"
            />
            <span>{map.enabled ? 'Map Included in Report' : 'Include Optional Map Block'}</span>
          </label>
          <button
            type="button"
            onClick={() => setIsContainerExpanded((v) => !v)}
            aria-expanded={isContainerExpanded}
            aria-controls="cem-optional-map-body"
            aria-label={
              isContainerExpanded
                ? 'Hide Optional Map Attachment container'
                : 'Show Optional Map Attachment container'
            }
            title={
              isContainerExpanded
                ? 'Hide Optional Map Attachment container (keeps map inclusion setting and contents intact)'
                : 'Show Optional Map Attachment container'
            }
            className="cem-teams-btn-secondary px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            {isContainerExpanded ? (
              <>
                <ChevronUp size={13} aria-hidden="true" />
                <span>Hide</span>
              </>
            ) : (
              <>
                <ChevronDown size={13} aria-hidden="true" />
                <span>Show</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isContainerExpanded && (
        <div id="cem-optional-map-body">
          {!map.enabled ? (
            <p className="text-xs text-slate-300 m-0">
              Map block is omitted. Toggle on to attach a live NWS/COP snapshot, a Local Map Library asset (.mbtiles, .kmz, .kml, GeoJSON, T.REX/MGRS topo, response overlays), or a PDF / image map.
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
                  onChange={(e) =>
                    handleJurisdictionChange(e.target.value as JurisdictionScopeId)
                  }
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
                className="eoc-input adaptive-control text-base"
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
                      onClick={() => void handleCaptureNwsAlertSnapshot(alert)}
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
                        onClick={() => {
                          activeSourceRef.current = { kind: 'STATIC' };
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
                          });
                          setFeedMessage(`Attached saved COP snapshot "${snap.title}" to this report.`);
                        }}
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

          {/* OPTION 2: LOCAL MAP LIBRARY (.mbtiles, .kmz, .kml, GeoJSON, T.REX/MGRS, PDF/Images) */}
          {map.attachmentMode === 'LOCAL_MAP_LIBRARY' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#FBBF24]">
                  Local Map Library — Click Any Map to Render &amp; Attach
                </span>
                <label className="eoc-button adaptive-control px-2.5 py-1 text-xs cursor-pointer">
                  <Upload size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Import KMZ / KML / GeoJSON / .mbtiles / PDF / Image</span>
                  <input
                    type="file"
                    accept=".kmz,.kml,.geojson,.json,.mbtiles,.pmtiles,image/png,image/jpeg,image/webp,image/svg+xml,application/pdf"
                    onChange={handleImportToLocalLibrary}
                    className="sr-only"
                  />
                </label>
              </div>

              {vaultMapsDir && (
                <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                  <HardDrive size={12} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Offline MBTiles vault folder: <code className="text-sky-200">{vaultMapsDir}</code>
                  </span>
                </div>
              )}

              <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scroll pr-1">
                {combinedLibrary.map((item) => {
                  const isSelected = selectedLibraryItem?.id === item.id;
                  const isAttachedInReport =
                    isSelected &&
                    map.attachmentMode === 'LOCAL_MAP_LIBRARY' &&
                    Boolean(map.imageDataUrl);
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
                        disabled={capturingId !== null}
                        onClick={() => void handleAttachLocalLibraryMap(item)}
                        className="text-left min-w-0 flex-1 cursor-pointer bg-transparent border-0 p-0 disabled:opacity-60"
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
                          onClick={() => void handleAttachLocalLibraryMap(item)}
                          className={`px-2.5 py-1 text-[11px] rounded font-extrabold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1 ${
                            isAttachedInReport
                              ? 'bg-emerald-950 border border-emerald-500 text-emerald-100'
                              : 'eoc-button-primary'
                          }`}
                        >
                          {capturingId === item.id ? (
                            <span>Rendering...</span>
                          ) : isAttachedInReport ? (
                            <>
                              <CheckCircle2 size={12} aria-hidden="true" />
                              <span>Attached</span>
                            </>
                          ) : (
                            <span>Attach Map</span>
                          )}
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

          {/* OPTION 3: UPLOAD MAP IMAGE / PDF / KMZ / MBTILES */}
          {map.attachmentMode === 'UPLOAD_IMAGE_FILE' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="text-xs text-slate-200">
                Attach a local PDF map sheet (Page 1 auto-renders to PNG), PNG/JPG graphic, KMZ/KML overlay, or `.mbtiles` pack from this device.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="eoc-button-primary adaptive-control text-xs cursor-pointer">
                  <Upload size={14} aria-hidden="true" />
                  <span>
                    {capturingId
                      ? 'Processing Map File...'
                      : map.uploadedFileName
                        ? 'Replace Map File'
                        : 'Choose Map File (PDF, PNG/JPG, KMZ, MBTiles)'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf,.kmz,.kml,.geojson,.json,.mbtiles"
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
                    ? 'Attached Map Preview (Embedded Full-Width in Report)'
                    : `Attached File: ${map.uploadedFileName || 'Map Document'}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    activeSourceRef.current = { kind: 'STATIC' };
                    onChange({
                      ...map,
                      imageDataUrl: null,
                      uploadedFileName: null,
                      uploadedFileMime: null,
                    });
                    setFeedMessage('Cleared attached map image.');
                  }}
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
              <label htmlFor="wr-map-title" className="block text-sm font-bold text-slate-100 mb-1.5">
                Map Title
              </label>
              <input
                id="wr-map-title"
                value={map.title}
                onChange={(e) => onChange({ ...map, title: e.target.value })}
                className="eoc-input adaptive-control text-base"
              />
            </div>
            <div>
              <label htmlFor="wr-map-source" className="block text-sm font-bold text-slate-100 mb-1.5">
                Source Attribution (NWS, Local Map Library, or Uploaded Reference)
              </label>
              <input
                id="wr-map-source"
                value={map.sourceAttribution}
                onChange={(e) => onChange({ ...map, sourceAttribution: e.target.value })}
                className="eoc-input adaptive-control text-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wr-map-caption" className="block text-sm font-bold text-slate-100 mb-1.5">
              Plain-Language Caption
            </label>
            <textarea
              id="wr-map-caption"
              rows={3}
              value={map.caption}
              onChange={(e) => onChange({ ...map, caption: e.target.value })}
              placeholder="Explain what this map shows (e.g., active NWS advisory area, search sectors, or staging hubs)..."
              className="eoc-input text-base leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="wr-map-time" className="block text-sm font-bold text-slate-100 mb-1.5">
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
                className="eoc-input adaptive-control text-base"
              />
            </div>
            <div>
              <label htmlFor="wr-map-url" className="block text-sm font-bold text-slate-100 mb-1.5">
                Reference URL (Optional)
              </label>
              <input
                id="wr-map-url"
                type="url"
                value={map.referenceUrl}
                onChange={(e) => onChange({ ...map, referenceUrl: e.target.value })}
                placeholder="https://www.weather.gov/sew/"
                className="eoc-input adaptive-control text-base"
              />
            </div>
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
};
