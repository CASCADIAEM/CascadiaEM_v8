// -------------------------------------------------------------
// Training & Drill Simulation Templates Accordion Component
// -------------------------------------------------------------

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Radio, Droplets, AlertTriangle, Shield } from 'lucide-react';

interface DrillTemplatesAccordionProps {
  onApplyTemplate: (
    templateType: 'TEST' | 'WILDFIRE_GO' | 'EARTHQUAKE' | 'TSUNAMI' | 'FLOOD' | 'HAZMAT'
  ) => void;
}

export const DrillTemplatesAccordion: React.FC<DrillTemplatesAccordionProps> = ({
  onApplyTemplate,
}) => {
  const [showDrillTemplates, setShowDrillTemplates] = useState(false);

  return (
    <div className="space-y-1.5 bg-black/30 rounded-xl border border-slate-800 overflow-hidden font-sans">
      <button
        type="button"
        onClick={() => setShowDrillTemplates(!showDrillTemplates)}
        className="w-full p-2.5 flex justify-between items-center text-[9px] font-mono font-bold text-slate-400 hover:text-white uppercase tracking-widest bg-slate-900/60 transition"
      >
        <span>🧪 Training & Drill Simulation Templates (Hidden by Default)</span>
        {showDrillTemplates ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {showDrillTemplates && (
        <div className="p-3 pt-1 border-t border-slate-800 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onApplyTemplate('TEST')}
            className="bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 text-[9px] font-black px-2.5 py-1 rounded"
          >
            Reset to TEST MESSAGE
          </button>
          <button
            type="button"
            onClick={() => onApplyTemplate('WILDFIRE_GO')}
            className="bg-amber-950/80 border border-amber-700 hover:bg-amber-900 text-amber-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
          >
            <Flame className="w-3 h-3 text-amber-400" /> Wildfire (Ready/Set/Go)
          </button>
          <button
            type="button"
            onClick={() => onApplyTemplate('TSUNAMI')}
            className="bg-sky-950/80 border border-sky-700 hover:bg-sky-900 text-sky-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
          >
            <Radio className="w-3 h-3 text-sky-400" /> Tsunami Evacuation
          </button>
          <button
            type="button"
            onClick={() => onApplyTemplate('FLOOD')}
            className="bg-cyan-950/80 border border-cyan-700 hover:bg-cyan-900 text-cyan-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
          >
            <Droplets className="w-3 h-3 text-cyan-400" /> Riverine Flooding
          </button>
          <button
            type="button"
            onClick={() => onApplyTemplate('EARTHQUAKE')}
            className="bg-purple-950/80 border border-purple-700 hover:bg-purple-900 text-purple-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
          >
            <AlertTriangle className="w-3 h-3 text-purple-400" /> Cascadia M8.0 Quake
          </button>
          <button
            type="button"
            onClick={() => onApplyTemplate('HAZMAT')}
            className="bg-red-950/80 border border-red-700 hover:bg-red-900 text-red-300 font-black px-2.5 py-1 rounded flex items-center gap-1"
          >
            <Shield className="w-3 h-3 text-red-400" /> HazMat Isolation
          </button>
        </div>
      )}
    </div>
  );
};
