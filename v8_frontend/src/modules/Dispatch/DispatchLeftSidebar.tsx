import React, { useState } from 'react';
import { synthService } from '../../services/SynthService';
import { CanvaUnitBadge } from '../../components/DesignSandbox';
import type { TacticalUnit } from './types';
import { Shield, Building2, Plus, Trash2, Check } from 'lucide-react';

interface Props {
  activeTeams: TacticalUnit[];
  selectedTeamIds: string[];
  setSelectedTeamIds: React.Dispatch<React.SetStateAction<string[]>>;
  selectedAgencyIds: string[];
  setSelectedAgencyIds: React.Dispatch<React.SetStateAction<string[]>>;
  customAgencies: { id: string; name: string }[];
  setCustomAgencies: React.Dispatch<React.SetStateAction<{ id: string; name: string }[]>>;
}

const MUTUAL_AID_OPTIONS = [
  { id: 'OSHO_FD', name: 'OSHOOT FD' },
  { id: 'COAST_GUARD', name: 'US COAST GUARD' },
  { id: 'TRIBAL_POLICE', name: 'TRIBAL POLICE' },
  { id: 'STATE_PATROL', name: 'WA STATE PATROL' }
];

export const DispatchLeftSidebar: React.FC<Props> = ({
  activeTeams,
  selectedTeamIds,
  setSelectedTeamIds,
  selectedAgencyIds,
  setSelectedAgencyIds,
  customAgencies,
  setCustomAgencies
}) => {
  const [customAgencyInput, setCustomAgencyInput] = useState('');

  const handleAddCustomAgency = () => {
    if (!customAgencyInput.trim()) return;
    synthService.playDropletSound();
    const id = `CUSTOM_${Date.now()}`;
    const newAgency = { id, name: customAgencyInput.trim().toUpperCase() };
    setCustomAgencies(prev => [...prev, newAgency]);
    setSelectedAgencyIds(prev => [...prev, id]);
    setCustomAgencyInput('');
  };

  const getTeamStatus = (team: TacticalUnit) => {
    if (team.timeAvailable) return 'RELEASED';
    if (team.timeArrivedScene) return 'ON SCENE';
    if (team.targetId && team.targetId !== 'staging') return 'ASSIGNED';
    return 'STAGED';
  };

  const allAgencies = [...MUTUAL_AID_OPTIONS, ...customAgencies];

  return (
    <div className="flex flex-col space-y-6 h-full font-mono text-xs select-none">
      
      {/* Active NIMS Teams */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800">
          <label className="text-zinc-300 font-extrabold uppercase tracking-wider flex items-center gap-1.5">
            <Shield size={14} className="text-[#ffd700]" /> Deploy Active NIMS Teams
          </label>
          <span className="text-[10px] text-amber-500 font-black">
            {selectedTeamIds.length} SELECTED
          </span>
        </div>

        {activeTeams.length === 0 ? (
          <div className="text-zinc-500 italic py-4 text-center border border-dashed border-zinc-800 rounded-lg">
            No active Teams found in matrix.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 max-h-[220px] overflow-y-auto pr-1 custom-scroll">
            {activeTeams.map(team => {
              const status = getTeamStatus(team);
              const isAssigned = !!(team.targetId && team.targetId !== 'staging');
              const isChecked = selectedTeamIds.includes(team.id);

              return (
                <CanvaUnitBadge
                  key={team.id}
                  name={team.name}
                  status={status}
                  isDisabled={isAssigned}
                  isSelected={isChecked && !isAssigned}
                  onClick={isAssigned ? undefined : () => {
                    synthService.playDropletSound();
                    setSelectedTeamIds(prev => 
                      prev.includes(team.id) ? prev.filter(id => id !== team.id) : [...prev, team.id]
                    );
                  }}
                  className="w-full text-left"
                >
                  {isChecked && !isAssigned && (
                    <Check size={12} className="text-amber-500 stroke-[3] font-black mr-1" />
                  )}
                </CanvaUnitBadge>
              );
            })}
          </div>
        )}
      </div>

      {/* Mutual Aid Agencies */}
      <div className="space-y-3 p-4 rounded-xl border border-zinc-800/80 bg-zinc-950/40">
        <div className="flex items-center justify-between pb-1.5 border-b border-zinc-800">
          <span className="text-zinc-300 font-extrabold uppercase flex items-center gap-1.5">
            <Building2 size={14} className="text-[#ffd700]" /> Mutual-Aid Agencies
          </span>
          <span className="text-[10px] text-amber-500 font-black">
            {selectedAgencyIds.length} ON SCENE
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {allAgencies.map(agency => {
            const isChecked = selectedAgencyIds.includes(agency.id);
            const isCustom = agency.id.startsWith('CUSTOM_');

            return (
              <div
                key={agency.id}
                onClick={() => {
                  synthService.playDropletSound();
                  setSelectedAgencyIds(prev =>
                    isChecked ? prev.filter(id => id !== agency.id) : [...prev, agency.id]
                  );
                }}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-all text-[10px] font-bold uppercase cursor-pointer ${
                  isChecked
                    ? 'bg-[#ffd700]/10 border-[#ffd700] text-[#ffd700]'
                    : 'bg-zinc-900/40 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'
                }`}
              >
                <span>{agency.name}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        synthService.playDropletSound();
                        setCustomAgencies(prev => prev.filter(a => a.id !== agency.id));
                        setSelectedAgencyIds(prev => prev.filter(id => id !== agency.id));
                      }}
                      className="p-1 rounded text-zinc-600 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                  <div className={`w-3 h-3 rounded border flex items-center justify-center ${
                    isChecked ? 'border-[#ffd700] bg-[#ffd700]' : 'border-zinc-700 bg-zinc-950'
                  }`}>
                    {isChecked && <Check size={8} className="text-zinc-950 stroke-[3]" />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-1 pt-1">
          <div className="flex gap-2">
            <input
              type="text"
              value={customAgencyInput}
              onChange={(e) => setCustomAgencyInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomAgency();
                }
              }}
              placeholder="ENTER OTHER AGENCY..."
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-[10px] text-white placeholder-zinc-700 uppercase focus:outline-none focus:border-amber-500 font-bold"
            />
            <button
              type="button"
              onClick={handleAddCustomAgency}
              className="p-1.5 bg-zinc-900 border border-zinc-800 hover:border-[#ffd700] text-zinc-400 hover:text-[#ffd700] rounded-lg transition-all"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};
