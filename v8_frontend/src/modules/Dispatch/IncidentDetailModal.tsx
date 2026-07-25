import React, { useState } from 'react';
import type { Incident, TacticalUnit } from './types';
import { X, RefreshCw } from 'lucide-react';
import { updateDoc, doc } from 'firebase/firestore';
import { db } from '../../services/Firebase';

interface Props {
  incident: Incident;
  activeTeams: TacticalUnit[];
  onClose: () => void;
  onRecallTeam: (teamId: string) => void;
  onCycleStatus: (teamId: string) => void;
  onResolve: (id: string, label: string, notes: string) => void;
}

export const IncidentDetailModal: React.FC<Props> = ({
  incident,
  activeTeams,
  onClose,
  onRecallTeam,
  onCycleStatus,
  onResolve
}) => {
  const [narrativeInput, setNarrativeUpdate] = useState('');
  const [selectedTeamsToAssign, setSelectedTeamsToAssign] = useState<string[]>([]);
  const assignedUnits = activeTeams.filter(t => t.targetId === incident.id);
  const unassignedUnits = activeTeams.filter(t => t.targetId === 'staging' || !t.targetId);

  const handleAppendNarrative = async () => {
    if (!narrativeInput.trim()) return;
    try {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const currentDesc = incident.description || '';
      const addition = `[${nowTime}] ${narrativeInput.toUpperCase().trim()}`;
      const newDesc = currentDesc ? `${currentDesc}\n${addition}` : addition;

      await updateDoc(doc(db, 'tactical_locations', incident.id), {
        description: newDesc
      });
      setNarrativeUpdate('');
    } catch (e) {
      console.error(e);
    }
  };

  const handleAssignSelectedUnits = async () => {
    if (selectedTeamsToAssign.length === 0) return;
    try {
      const updatedUnitsAssigned = [...(incident.unitsAssigned || [])];

      for (const teamId of selectedTeamsToAssign) {
        const team = activeTeams.find(t => t.id === teamId);
        if (!team) continue;

        await updateDoc(doc(db, 'tactical_units', team.id), {
          targetId: incident.id,
          currentStep: 'deployed'
        });

        const teamLabel = `${team.name} (${team.type})`.toUpperCase();
        if (!updatedUnitsAssigned.includes(teamLabel)) {
          updatedUnitsAssigned.push(teamLabel);
        }
      }

      await updateDoc(doc(db, 'tactical_locations', incident.id), {
        unitsAssigned: updatedUnitsAssigned
      });
      setSelectedTeamsToAssign([]);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden shadow-2xl">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800/80 bg-zinc-900/60">
          <div className="flex flex-col">
            <span className="text-xs text-amber-500 font-extrabold uppercase tracking-widest font-mono">🚨 Incident Command Node</span>
            <h2 className="text-sm font-black text-white uppercase tracking-wider font-mono mt-0.5">{incident.incidentTitle || incident.label}</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 flex flex-col gap-5 overflow-y-auto font-mono text-xs select-none">
          <div className="flex flex-col gap-1 bg-zinc-900/40 border border-zinc-800 p-3.5 rounded-lg">
            <span className="text-[10px] text-zinc-500 font-black uppercase tracking-wider">Chronological Operations Log:</span>
            <pre className="text-[10px] text-zinc-300 font-sans leading-relaxed whitespace-pre-wrap mt-1.5 uppercase font-mono max-h-[140px] overflow-y-auto">
              {incident.description || 'AWAITING DISPATCH ENTRIES...'}
            </pre>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] text-zinc-500 font-black uppercase tracking-wider">Append Narrative Entry:</span>
            <div className="flex gap-2">
              <input
                type="text"
                value={narrativeInput}
                onChange={(e) => setNarrativeUpdate(e.target.value)}
                placeholder="INPUT OPERATIONAL REACTION OR RESCUE ACTION..."
                className="flex-grow bg-zinc-900 border border-zinc-800 focus:border-blue-500 text-xs font-bold rounded-lg p-2 outline-none uppercase placeholder-zinc-700"
              />
              <button 
                onClick={handleAppendNarrative}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-black rounded-lg uppercase tracking-wider transition-all"
              >
                APPEND
              </button>
            </div>
          </div>

          {/* Deployed Units Area */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] text-zinc-500 font-black uppercase tracking-wider">Assigned Tactical Teams ({assignedUnits.length}):</span>
            {assignedUnits.length === 0 ? (
              <div className="text-zinc-600 italic py-3 text-center border border-dashed border-zinc-800 rounded-lg">
                No tactical assets currently attached. Use options below.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {assignedUnits.map(unit => (
                  <div key={unit.id} className="bg-zinc-900/40 border border-zinc-800 p-3 rounded-lg flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="font-extrabold text-white uppercase">{unit.name} ({unit.type})</span>
                      <span className="text-[9px] text-zinc-500 uppercase mt-0.5">
                        {unit.timeArrivedScene ? `ON-SCENE @ ${unit.timeArrivedScene}` : 'DISPATCHED'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onCycleStatus(unit.id)}
                        className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:border-amber-500 text-zinc-300 hover:text-amber-400 transition-colors"
                        title="Cycle Team Incident State"
                      >
                        <RefreshCw size={14} />
                      </button>
                      <button
                        onClick={() => onRecallTeam(unit.id)}
                        className="px-2.5 py-1.5 bg-red-950/20 hover:bg-red-900/20 border border-red-900/60 hover:border-red-500 text-red-400 font-extrabold text-[10px] rounded-lg uppercase transition-all"
                      >
                        RECALL
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Deploy Additional Units Section */}
          <div className="flex flex-col gap-2 border-t border-zinc-900 pt-4">
            <span className="text-[10px] text-zinc-500 font-black uppercase tracking-wider">Attach Additional Staged Teams:</span>
            {unassignedUnits.length === 0 ? (
              <div className="text-zinc-600 italic text-center">No available teams in the Staging Pool.</div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5 max-h-[80px] overflow-y-auto">
                  {unassignedUnits.map(unit => {
                    const isSelected = selectedTeamsToAssign.includes(unit.id);
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setSelectedTeamsToAssign(prev =>
                          isSelected ? prev.filter(id => id !== unit.id) : [...prev, unit.id]
                        )}
                        className={`px-3 py-2 rounded-lg border text-[10px] font-black uppercase tracking-wider transition-all ${
                          isSelected
                            ? 'bg-blue-600/20 border-blue-500 text-blue-400 font-black'
                            : 'bg-zinc-900/40 border-zinc-800 text-zinc-500 hover:border-zinc-700'
                        }`}
                      >
                        {unit.name}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={handleAssignSelectedUnits}
                  disabled={selectedTeamsToAssign.length === 0}
                  className="w-full py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 disabled:opacity-50 text-zinc-200 font-extrabold text-[10px] tracking-widest rounded-lg uppercase transition-all"
                >
                  DEPLOY SELECTED ASSETS
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-zinc-800/80 bg-zinc-900/40 flex gap-3">
          <button
            onClick={() => onResolve(incident.id, incident.label, narrativeInput)}
            className="flex-1 py-3 bg-[#ffd700] hover:bg-[#ffe033] text-zinc-950 font-black text-xs rounded-lg uppercase tracking-widest transition-all"
          >
            RESOLVE & ARCHIVE INCIDENT UNIT NET
          </button>
        </div>

      </div>
    </div>
  );
};
