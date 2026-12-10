import React, { useState } from 'react';
import { Map, Upload, X, Radio, Camera, FileImage } from 'lucide-react';
import {
  renderNwsAlertSvgDataUrl,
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

interface OptionalMapAttachmentEditorProps {
  map: OptionalReportMapAttachment;
  onChange: (next: OptionalReportMapAttachment) => void;
}

export const OptionalMapAttachmentEditor: React.FC<OptionalMapAttachmentEditorProps> = ({
  map,
  onChange,
}) => {
  const savedSnapshots = useSavedReportMapSnapshots();
  const [liveAlerts, setLiveAlerts] = useState<WeatherAlertFeature[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [feedMessage, setFeedMessage] = useState('');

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
          ? `Loaded ${alerts.length} active NWS advisory/warning polygon(s). Select one below to capture its boundary snapshot.`
          : 'No active NWS polygons currently issued for WA/OR/ID.'
      );
    } catch {
      setFeedMessage('Offline or NWS feed unavailable — you can still attach a preset or uploaded map image.');
    } finally {
      setLoadingAlerts(false);
    }
  };

  const handleCaptureNwsAlertSnapshot = (alert: WeatherAlertFeature) => {
    const svgDataUrl = renderNwsAlertSvgDataUrl(alert);
    onChange({
      ...map,
      enabled: true,
      attachmentMode: 'MAP_FEED_SNAPSHOT',
      presetKind: 'NWS_ADVISORY_AREA',
      title: `NWS ${alert.event} — ${alert.areaDesc.slice(0, 60)}`,
      caption: alert.headline || `${alert.event} (${alert.severity}) for ${alert.areaDesc}.`,
      sourceAttribution: `${alert.senderName} (NWS / NOAA)`,
      timestampIso: alert.effective || new Date().toISOString(),
      referenceUrl: alert.alertUrl,
      imageDataUrl: svgDataUrl,
      uploadedFileName: null,
      uploadedFileMime: 'image/svg+xml',
    });
    setFeedMessage(`Captured real NWS polygon snapshot for "${alert.event}".`);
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
            Optional Map Attachment (Snapshot or Uploaded Image)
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
          Map block is omitted. Toggle on to attach either (1) a live Map / Feed Snapshot (such as an active NWS advisory boundary or saved Regional COP snapshot) or (2) an uploaded utility outage/hazard image file.
        </p>
      ) : (
        <div className="space-y-3 pt-1">
          {/* Explicit Dual-Option Selector */}
          <div
            role="tablist"
            aria-label="Choose map attachment source"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={map.attachmentMode === 'MAP_FEED_SNAPSHOT'}
              onClick={() => handleModeChange('MAP_FEED_SNAPSHOT')}
              className={`adaptive-control px-3 py-2 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                map.attachmentMode === 'MAP_FEED_SNAPSHOT'
                  ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                  : 'bg-[#131B2F] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]'
              }`}
            >
              <Camera size={14} aria-hidden="true" />
              <span>Option 1: Map / Feed Snapshot</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={map.attachmentMode === 'UPLOAD_IMAGE_FILE'}
              onClick={() => handleModeChange('UPLOAD_IMAGE_FILE')}
              className={`adaptive-control px-3 py-2 rounded-lg border text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                map.attachmentMode === 'UPLOAD_IMAGE_FILE'
                  ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                  : 'bg-[#131B2F] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]'
              }`}
            >
              <Upload size={14} aria-hidden="true" />
              <span>Option 2: Upload Map Image / File</span>
            </button>
          </div>

          {/* OPTION 1: MAP / FEED SNAPSHOT */}
          {map.attachmentMode === 'MAP_FEED_SNAPSHOT' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="wr-map-preset" className="text-xs font-extrabold text-[#FBBF24]">
                  Select Active Map / Hazard Feed Snapshot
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

              {feedMessage && (
                <p role="status" className="text-xs text-emerald-200 font-semibold">
                  {feedMessage}
                </p>
              )}

              {liveAlerts.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scroll pr-1">
                  {liveAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => handleCaptureNwsAlertSnapshot(alert)}
                      className="w-full text-left p-2 rounded bg-[#0b0f19] border border-[#2c3e66] hover:border-[#FBBF24] text-xs cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-bold text-slate-100">
                        {alert.event} ({alert.severity}) — {alert.areaDesc}
                      </span>
                      <span className="text-[#FBBF24] font-extrabold shrink-0">Capture</span>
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

          {/* OPTION 2: UPLOAD MAP IMAGE / FILE */}
          {map.attachmentMode === 'UPLOAD_IMAGE_FILE' && (
            <div className="p-3 rounded-lg bg-[#131B2F] border border-[#2c3e66] space-y-2.5">
              <div className="text-xs text-slate-200">
                Attach a downloaded utility outage map, regional hazard PNG/JPG graphic, or PDF briefing map from this device.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="eoc-button-primary adaptive-control text-xs cursor-pointer">
                  <Upload size={14} aria-hidden="true" />
                  <span>{map.uploadedFileName ? 'Replace Map Image / File' : 'Choose Map Image / File'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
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

          {/* Live Attached Preview (Image / SVG Snapshot) */}
          {map.imageDataUrl && (
            <div className="rounded-lg overflow-hidden border border-[#355080] bg-[#131B2F] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 px-1">
                <span>
                  {isPreviewableImage
                    ? 'Attached Map Preview (Included in Report)'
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
                  className="inline-flex items-center gap-1 text-red-300 hover:text-red-100 cursor-pointer"
                >
                  <X size={13} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
              {isPreviewableImage && (
                <img
                  src={map.imageDataUrl}
                  alt={map.title}
                  className="max-h-52 w-full object-contain rounded bg-white"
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
                Source Attribution (NWS, Utility, or Uploaded Reference)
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
              placeholder="Explain what this map shows (e.g., active NWS Wind Advisory area or power outage zones)..."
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
