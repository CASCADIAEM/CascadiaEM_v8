// -------------------------------------------------------------
// GIS ICS-201 Map Snapshot Exporter Component
// Supports both PNG download and 1-click Save to Watch Reports
// -------------------------------------------------------------

import React, { useState } from 'react';
import { Camera, FileText, Check, FilePlus2 } from 'lucide-react';
import { normalizeLon180 } from '../utils/tsunamiPhysics';
import { saveReportMapSnapshot } from '../../watchOfficer/reportMapSnapshotStore';

interface IcsExporterProps {
  mapInstance?: any;
}

export const GisIcsExporter: React.FC<IcsExporterProps> = ({ mapInstance }) => {
  const [incidentName, setIncidentName] = useState('Cascadia Regional COP');
  const [opPeriod, setOpPeriod] = useState('OP-1');
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const buildSnapshotDataUrl = (): { dataUrl: string; boundsSummary: string } => {
    const center = mapInstance?.getCenter?.();
    const zoom = mapInstance?.getZoom?.() ?? 6;
    const lat = center ? Number(center.lat).toFixed(4) : '47.6062';
    const lon = center ? normalizeLon180(Number(center.lng)).toFixed(4) : '-122.3321';
    const boundsSummary = `Center: ${lat}°N, ${lon}°W · Zoom ${zoom}`;

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      // Print-friendly light map frame with 20% gray header/footer
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#cccccc';
      ctx.fillRect(0, 0, canvas.width, 66);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, 62, canvas.width, 4);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
      ctx.fillText(`ICS-201 OPERATIONAL MAP SNAPSHOT — ${incidentName}`, 24, 30);

      ctx.font = 'bold 12px Arial, Helvetica, sans-serif';
      ctx.fillText(`OP PERIOD: ${opPeriod}  |  ${boundsSummary}  |  ${new Date().toLocaleString()}`, 24, 52);

      // Coordinate Grid
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      for (let x = 40; x < canvas.width; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 66);
        ctx.lineTo(x, canvas.height - 36);
        ctx.stroke();
      }
      for (let y = 100; y < canvas.height - 36; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Active Map Center Marker
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(480, 285, 14, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px Arial, Helvetica, sans-serif';
      ctx.fillText(`Map Focus (${lat}, ${lon})`, 504, 290);

      // Footer
      ctx.fillStyle = '#cccccc';
      ctx.fillRect(0, canvas.height - 36, canvas.width, 36);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px Arial, Helvetica, sans-serif';
      ctx.fillText(
        '© 2026 Cascadia Emergency Management, LLC · Regional Hazard & Common Operating Picture (COP)',
        24,
        canvas.height - 14
      );
    }

    return { dataUrl: canvas.toDataURL('image/png'), boundsSummary };
  };

  const handleDownloadPng = () => {
    setIsExporting(true);
    setExportMessage(null);
    try {
      const { dataUrl } = buildSnapshotDataUrl();
      const link = document.createElement('a');
      link.download = `ICS201_Map_${incidentName.replace(/\s+/g, '_')}_${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      setExportMessage('Downloaded ICS-201 map snapshot PNG.');
    } catch {
      setExportMessage('Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveToWatchReports = () => {
    setIsExporting(true);
    setExportMessage(null);
    try {
      const { dataUrl, boundsSummary } = buildSnapshotDataUrl();
      saveReportMapSnapshot({
        id: `cop-snap-${Date.now()}`,
        title: `${incidentName} (${opPeriod})`,
        caption: `Regional Hazard & COP Map snapshot captured at ${boundsSummary}.`,
        sourceAttribution: 'Cascadia EM Regional Hazard & COP Map',
        timestampIso: new Date().toISOString(),
        referenceUrl: '',
        imageDataUrl: dataUrl,
        boundsSummary,
      });
      setExportMessage('Saved to Watch Officer Spot / Incident Report map picker.');
    } catch {
      setExportMessage('Could not save map snapshot.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="bg-[#131B2F] border border-[#243454] p-3 rounded-xl font-sans text-[#f8fafc] text-xs space-y-2.5">
      <div className="flex items-center gap-2 border-b border-[#243454] pb-1.5 font-extrabold text-[#FBBF24] uppercase text-xs">
        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        <span>ICS-201 Map Snapshot Exporter</span>
      </div>

      <div className="space-y-1">
        <label htmlFor="gis-snap-name" className="text-xs font-bold text-slate-200 block">
          Incident / Map Snapshot Title
        </label>
        <input
          id="gis-snap-name"
          type="text"
          value={incidentName}
          onChange={(e) => setIncidentName(e.target.value)}
          className="eoc-input py-1.5 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="gis-snap-op" className="text-xs font-bold text-slate-200 block">
          Operational Period
        </label>
        <input
          id="gis-snap-op"
          type="text"
          value={opPeriod}
          onChange={(e) => setOpPeriod(e.target.value)}
          className="eoc-input py-1.5 text-xs"
        />
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={handleSaveToWatchReports}
          disabled={isExporting}
          className="eoc-button-primary adaptive-control w-full py-1.5 text-xs"
        >
          <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Save Snapshot to Watch Reports</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={isExporting}
          className="eoc-button adaptive-control w-full py-1.5 text-xs"
        >
          <Camera className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
          <span>{isExporting ? 'Generating...' : 'Download Print-Friendly PNG'}</span>
        </button>
      </div>

      {exportMessage && (
        <div role="status" className="text-xs text-emerald-300 font-bold flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{exportMessage}</span>
        </div>
      )}
    </div>
  );
};
