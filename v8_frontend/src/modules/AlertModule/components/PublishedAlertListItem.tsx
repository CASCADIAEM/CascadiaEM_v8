// -------------------------------------------------------------
// Published Alert Compact List Item with Click-to-Expand Details
// -------------------------------------------------------------

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Radio, MapPin, Clock, Shield } from 'lucide-react';
import { IsoAlertCard, type IsoAlertData } from './IsoAlertCard';

interface PublishedAlertListItemProps {
  alert: IsoAlertData;
}

export const PublishedAlertListItem: React.FC<PublishedAlertListItemProps> = ({ alert }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const getSeverityStyle = () => {
    switch (alert.severity) {
      case 'EXTREME':
        return 'text-red-400 border-red-800 bg-red-950/40';
      case 'SEVERE':
        return 'text-amber-400 border-amber-800 bg-amber-950/40';
      case 'MODERATE':
        return 'text-cyan-400 border-cyan-800 bg-cyan-950/40';
      default:
        return 'text-slate-300 border-slate-700 bg-slate-900/60';
    }
  };

  return (
    <div className="bg-[#131B2F]/90 border border-[#1E293B] rounded-xl overflow-hidden font-sans transition-all shadow-md">
      {/* Compact 2-Line Header (Click to Expand) */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-3 cursor-pointer hover:bg-slate-800/50 transition flex items-center justify-between gap-3 text-xs"
      >
        <div className="flex-grow space-y-1 overflow-hidden">
          {/* Line 1: Title | Severity | Evacuation Level | Authority | Time */}
          <div className="flex items-center gap-2 flex-wrap text-slate-100">
            <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0 animate-pulse" />
            <span className="font-black uppercase tracking-wide text-white">{alert.hazardTitle}</span>
            <span className={`px-2 py-0.5 rounded text-[9px] font-black border uppercase ${getSeverityStyle()}`}>
              {alert.severity}
            </span>
            {alert.evacuationLevel && (
              <span className="px-2 py-0.5 rounded text-[9px] font-black bg-red-600 text-white uppercase">
                {alert.evacuationLevel.replace(/_/g, ' ')}
              </span>
            )}
            <span className="text-[10px] font-mono text-slate-400 ml-auto flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-500" /> {alert.timestamp}
            </span>
          </div>

          {/* Line 2: Zone | Protective Action Preview */}
          <div className="flex items-center gap-3 text-[11px] text-slate-300 font-mono">
            <span className="text-cyan-400 font-bold flex items-center gap-1 truncate max-w-[200px]">
              <MapPin className="w-3 h-3 text-cyan-400 shrink-0" /> {alert.affectedZone}
            </span>
            <span className="text-slate-400 truncate flex-grow flex items-center gap-1">
              <Shield className="w-3 h-3 text-slate-500 shrink-0" /> {alert.protectiveAction}
            </span>
          </div>
        </div>

        {/* Expand / Collapse Icon */}
        <div className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-white shrink-0">
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      {/* Expanded Details Drawer */}
      {isExpanded && (
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 animate-in slide-in-from-top-2">
          <IsoAlertCard alert={alert} />
        </div>
      )}
    </div>
  );
};
