// -------------------------------------------------------------
// Tsunami Threat Banner HUD Component
// -------------------------------------------------------------

import React from 'react';
import { Radio, AlertTriangle } from 'lucide-react';
import { GisDraggableOverlay } from './GisDraggableOverlay';

interface TsunamiBannerProps {
  targetArea: string;
  travelTime: string;
  potentialImpact: string;
  countdown: string;
  colorClass: string;
}

export const GisTsunamiBanner: React.FC<TsunamiBannerProps> = ({
  targetArea,
  travelTime,
  potentialImpact,
  countdown,
  colorClass,
}) => {
  return (
    <GisDraggableOverlay style={{ bottom: '2rem', left: '15%' }}>
      <div className="bg-[#0c101a]/95 backdrop-blur-md border border-slate-800/80 rounded-2xl px-6 py-4 flex items-center justify-between shadow-2xl gap-8 min-w-[750px] text-slate-100 font-sans">
        <div className="flex items-center gap-4 text-left">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 text-xl shadow-inner shrink-0">
            <Radio className="w-6 h-6 text-sky-400 animate-spin" style={{ animationDuration: '10s' }} />
          </div>
          <div>
            <span className="text-slate-500 font-mono text-[9px] font-black tracking-widest block uppercase">
              Tactical Monitoring Threat Zone
            </span>
            <span className="text-white font-black uppercase tracking-wider text-sm block mt-0.5">
              {targetArea}
            </span>
          </div>
        </div>

        <div className="w-px h-8 bg-slate-800 hidden md:block" />

        <div className="text-left hidden md:block">
          <span className="text-slate-500 font-mono text-[9px] font-black tracking-widest block uppercase">
            Wave Travel Time Range
          </span>
          <span className="text-cyan-400 font-mono font-black text-sm block mt-0.5">{travelTime}</span>
        </div>

        <div className="w-px h-8 bg-slate-800 hidden md:block" />

        <div className="text-left">
          <span className="text-slate-500 font-mono text-[9px] font-black tracking-widest block uppercase">
            Potential Impact Tier
          </span>
          <span className="text-emerald-400 font-black tracking-wide text-xs uppercase block mt-0.5 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 inline" /> {potentialImpact}
          </span>
        </div>

        <div className="w-px h-8 bg-slate-800" />

        <div className="text-right">
          <span className="text-slate-500 font-mono text-[9px] font-black tracking-widest block uppercase">
            Countdown Chronology
          </span>
          <span className={`font-mono text-sm block mt-0.5 tracking-widest ${colorClass}`}>
            {countdown}
          </span>
        </div>
      </div>
    </GisDraggableOverlay>
  );
};
