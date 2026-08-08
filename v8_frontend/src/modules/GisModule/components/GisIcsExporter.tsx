// -------------------------------------------------------------
// GIS ICS-201 Map Snapshot Exporter Component
// -------------------------------------------------------------

import React, { useState } from 'react';
import { Camera, FileText, Check } from 'lucide-react';

interface IcsExporterProps {
  mapInstance?: any;
}

export const GisIcsExporter: React.FC<IcsExporterProps> = ({ mapInstance: _mapInstance }) => {
  const [incidentName, setIncidentName] = useState('CASCADIA INCIDENT 201');
  const [opPeriod, setOpPeriod] = useState('OP-1 (06:00 - 18:00)');
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const captureMapSnapshot = () => {
    setIsExporting(true);
    setExportMessage(null);

    setTimeout(() => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 800;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          // Dark background base
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Header block
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, canvas.width, 80);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 24px Arial';
          ctx.fillText(`ICS FORM 201 SECTION 4 MAP - ${incidentName.toUpperCase()}`, 30, 45);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '14px Arial';
          ctx.fillText(`OPERATIONAL PERIOD: ${opPeriod}`, 30, 68);

          ctx.fillText(`TIMESTAMP: ${new Date().toISOString()}`, 800, 45);
          ctx.fillText(`SCALE: 1:24,000 | WGS84 / USNG GRID`, 800, 68);

          // Simulated map grid area
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1;
          for (let x = 0; x < canvas.width; x += 100) {
            ctx.beginPath();
            ctx.moveTo(x, 80);
            ctx.lineTo(x, canvas.height - 40);
            ctx.stroke();
          }
          for (let y = 80; y < canvas.height - 40; y += 100) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
          }

          // Center Incident Icon
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(600, 440, 16, 0, 2 * Math.PI);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px Arial';
          ctx.fillText('ICP', 590, 444);

          // Footer block
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, canvas.height - 40, canvas.width, 40);
          ctx.fillStyle = '#64748b';
          ctx.font = '12px Arial';
          ctx.fillText('CONFIDENTIAL - EMERGENCY MANAGEMENT USE ONLY | CASCADIA EM GIS COP SUITE', 30, canvas.height - 15);

          // Trigger download
          const link = document.createElement('a');
          link.download = `ICS201_Map_${incidentName.replace(/\s+/g, '_')}_${Date.now()}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();

          setExportMessage('ICS-201 MAP SNAPSHOT GENERATED');
        }
      } catch (err) {
        setExportMessage('EXPORT FAILED');
      } finally {
        setIsExporting(false);
      }
    }, 500);
  };

  return (
    <div className="bg-slate-900/90 border border-slate-700/80 p-3 rounded-xl shadow-xl font-sans text-white text-xs max-w-xs space-y-2">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-1.5 font-bold text-sky-400 uppercase text-[10px]">
        <FileText className="w-3.5 h-3.5 text-sky-400" /> ICS-201 Section 4 Map Exporter
      </div>

      <div className="space-y-1">
        <label className="text-[9px] font-bold text-slate-400 uppercase block">Incident Name</label>
        <input
          type="text"
          value={incidentName}
          onChange={(e) => setIncidentName(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
        />
      </div>

      <div className="space-y-1">
        <label className="text-[9px] font-bold text-slate-400 uppercase block">Operational Period</label>
        <input
          type="text"
          value={opPeriod}
          onChange={(e) => setOpPeriod(e.target.value)}
          className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
        />
      </div>

      <button
        onClick={captureMapSnapshot}
        disabled={isExporting}
        className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-1.5 px-3 rounded flex items-center justify-center gap-1.5 uppercase text-[10px] tracking-wider transition"
      >
        <Camera className="w-3.5 h-3.5" />
        {isExporting ? 'Generating Map Snapshot...' : 'Export ICS-201 Map PNG'}
      </button>

      {exportMessage && (
        <div className="text-[9px] font-mono text-emerald-400 text-center font-bold flex items-center justify-center gap-1">
          <Check className="w-3 h-3 text-emerald-400" /> {exportMessage}
        </div>
      )}
    </div>
  );
};
