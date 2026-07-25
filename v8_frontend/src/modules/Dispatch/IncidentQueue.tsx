import React from 'react';
import type { Incident, TacticalUnit } from './types';
import { Clock, Users } from 'lucide-react';

interface Props {
  incidents: Incident[];
  activeTeams: TacticalUnit[];
  onSelectIncident: (inc: Incident) => void;
}

export const IncidentQueue: React.FC<Props> = ({ incidents, activeTeams, onSelectIncident }) => {
  const getPriorityColor = (priority?: string) => {
    switch (priority) {
      case '911': return 'border-red-600 text-red-500 bg-red-950/20';
      case 'life-safety': return 'border-orange-500 text-orange-400 bg-orange-950/20';
      case 'priority': return 'border-amber-500 text-amber-400 bg-amber-950/20';
      default: return 'border-blue-500 text-blue-400 bg-blue-950/10';
    }
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800/80">
        <label className="text-xs text-zinc-400 font-extrabold uppercase tracking-widest">
          Active Incidents Ledger ({incidents.length})
        </label>
      </div>

      {incidents.length === 0 ? (
        <div className="text-zinc-500 italic py-8 text-center text-xs bg-zinc-900/10 border border-dashed border-zinc-800 rounded-lg">
          No active incidents reported on this net.
        </div>
      ) : (
        <div className="flex flex-col gap-3 overflow-y-auto max-h-[500px] pr-1 custom-scroll">
          {incidents.map(inc => {
            const assignedUnits = activeTeams.filter(t => t.targetId === inc.id);
            const formattedTime = inc.timestamp 
              ? new Date(inc.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
              : 'N/A';

            return (
              <div
                key={inc.id}
                onClick={() => onSelectIncident(inc)}
                className={`border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-900/60 p-4 rounded-lg flex flex-col gap-2.5 transition-all cursor-pointer relative overflow-hidden group`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-zinc-900 pb-1.5">
                  <span className="text-xs font-black text-white uppercase truncate flex-1 tracking-wider group-hover:text-[#ffd700] transition-colors">
                    {inc.incidentTitle || inc.label}
                  </span>
                  <span className={`text-[9px] font-extrabold tracking-widest px-2 py-0.5 rounded border uppercase shrink-0 ${getPriorityColor(inc.priority)}`}>
                    {inc.priority || 'ROUTINE'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <Clock size={12} className="text-zinc-500" />
                    <span>TIMING: {formattedTime}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users size={12} className="text-zinc-500" />
                    <span>UNITS: {assignedUnits.length} ASSIGNED</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 mt-1">
                  {assignedUnits.map(unit => (
                    <span 
                      key={unit.id}
                      className="text-[8px] font-black tracking-widest px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded uppercase"
                    >
                      {unit.name}
                    </span>
                  ))}
                  {assignedUnits.length === 0 && (
                    <span className="text-[8px] font-black tracking-widest text-zinc-600 uppercase italic">
                      ⚠️ Awaiting Unit Deployment
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
