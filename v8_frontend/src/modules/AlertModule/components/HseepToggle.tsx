// -------------------------------------------------------------
// HSEEP Simulation & Exercise Mode Toggle Component
// -------------------------------------------------------------

import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface HseepToggleProps {
  isSimulation: boolean;
  setIsSimulation: (val: boolean) => void;
}

export const HseepToggle: React.FC<HseepToggleProps> = ({ isSimulation, setIsSimulation }) => {
  return (
    <div
      className={`p-3.5 rounded-xl border font-sans text-xs flex items-center justify-between transition-all ${
        isSimulation
          ? 'bg-amber-950/80 border-amber-600 text-amber-200 shadow-lg shadow-amber-950/50'
          : 'bg-slate-900 border-slate-800 text-slate-400'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <ShieldAlert
          className={`w-5 h-5 ${isSimulation ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`}
        />
        <div>
          <span className="font-mono font-black text-xs uppercase tracking-wider block">
            {isSimulation ? '*** EXERCISE SIMULATION MODE ACTIVE ***' : 'LIVE OPERATIONAL BROADCAST MODE'}
          </span>
          <span className="text-[10px] text-slate-400 block">
            {isSimulation
              ? 'Database writes routed to /exercise_data/. Outbound alerts wrapped in *** EXERCISE ***.'
              : 'Live safety alerts will be broadcast to public channels.'}
          </span>
        </div>
      </div>

      <label className="relative inline-flex items-center cursor-pointer ml-4 shrink-0">
        <input
          type="checkbox"
          checked={isSimulation}
          onChange={(e) => setIsSimulation(e.target.checked)}
          className="sr-only peer"
        />
        <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
      </label>
    </div>
  );
};
