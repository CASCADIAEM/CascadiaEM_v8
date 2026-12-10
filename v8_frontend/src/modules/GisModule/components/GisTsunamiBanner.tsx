// -------------------------------------------------------------
// Real-Time Tsunami Status & Wave Probe HUD Banner
// -------------------------------------------------------------

import React from 'react';
import { Radio, AlertTriangle, CheckCircle2, FileText, X } from 'lucide-react';
import { GisDraggableOverlay } from './GisDraggableOverlay';

interface TsunamiBannerProps {
  targetArea: string;
  sourceLabel: string;
  distanceKm: number | null;
  travelTime: string;
  potentialImpact: string;
  countdown: string;
  colorClass: string;
  hasActiveAlert: boolean;
  isClickedProbe: boolean;
  onOpenBulletin: () => void;
  onClearProbe?: () => void;
}

export const GisTsunamiBanner: React.FC<TsunamiBannerProps> = ({
  targetArea,
  sourceLabel,
  distanceKm,
  travelTime,
  potentialImpact,
  countdown,
  colorClass,
  hasActiveAlert,
  isClickedProbe,
  onOpenBulletin,
  onClearProbe,
}) => {
  return (
    <GisDraggableOverlay style={{ bottom: '1.5rem', left: '5%' }}>
      <div className="bg-[#0b0f19]/95 backdrop-blur-md border border-[#F59E0B]/45 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between shadow-2xl gap-5 max-w-[92vw] text-[#f8fafc] font-sans">
        <div className="flex items-center gap-3.5 text-left">
          <div className="w-10 h-10 rounded-lg bg-[#131B2F] border border-[#FBBF24]/50 flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 text-[#FBBF24]" aria-hidden="true" />
          </div>
          <div>
            <span className="text-slate-300 text-xs font-bold block">
              {isClickedProbe ? 'Clicked Map Wave Probe' : 'Real-Time NOAA Tsunami Status'}
            </span>
            <span className="text-[#f8fafc] font-extrabold text-sm block mt-0.5">
              {sourceLabel} → {targetArea}
            </span>
          </div>
        </div>

        <div className="text-left">
          <span className="text-slate-300 text-xs font-bold block">
            {distanceKm !== null ? `Great-Circle Distance (${distanceKm.toLocaleString()} km)` : 'Coastal Monitoring'}
          </span>
          <span className="text-[#FBBF24] font-extrabold text-sm block mt-0.5">{travelTime}</span>
        </div>

        <div className="text-left">
          <span className="text-slate-300 text-xs font-bold block">Status</span>
          <span className="font-extrabold text-xs block mt-0.5 inline-flex items-center gap-1.5 text-slate-100">
            {hasActiveAlert ? (
              <AlertTriangle className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            )}
            <span>{potentialImpact}</span>
          </span>
        </div>

        <div className="text-left">
          <span className="text-slate-300 text-xs font-bold block">Wave ETA / Status</span>
          <span className={`text-sm block mt-0.5 ${colorClass}`}>{countdown}</span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenBulletin();
            }}
            className="eoc-button-primary adaptive-control px-3 py-1.5 text-xs"
          >
            <FileText size={14} aria-hidden="true" />
            <span>Last Tsunami Bulletin</span>
          </button>

          {isClickedProbe && onClearProbe && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearProbe();
              }}
              aria-label="Clear clicked wave probe"
              className="eoc-button adaptive-control px-2.5 py-1.5 text-xs"
            >
              <X size={14} aria-hidden="true" />
              <span>Clear Waves</span>
            </button>
          )}
        </div>
      </div>
    </GisDraggableOverlay>
  );
};
