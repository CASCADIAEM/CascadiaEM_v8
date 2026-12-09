import React, { useState } from 'react';
import { Sparkles, Check, Trash2, Plus, Shield, Radio, AlertTriangle } from 'lucide-react';

export interface DivisionAssignment {
  id: string;
  divisionName: string;
  supervisorName: string;
  workAssignment: string;
  radioChannel: string;
  hazards: string;
}

interface Step5SOPsProps {
  activeClassData: {
    title: string;
    defaultSop: string[];
  };
  objectives: string[];
  newObjective: string;
  setNewObjective: (val: string) => void;
  handleAddObjective: () => void;
  handleRemoveObjective: (idx: number) => void;
}

export const Step5SOPs: React.FC<Step5SOPsProps> = ({
  activeClassData,
  objectives,
  newObjective,
  setNewObjective,
  handleAddObjective,
  handleRemoveObjective
}) => {
  const [divisions, setDivisions] = useState<DivisionAssignment[]>([
    {
      id: 'div-1',
      divisionName: 'DIV-ALPHA (SECTOR NORTH)',
      supervisorName: 'Capt. Marcus Vance',
      workAssignment: 'Primary search & rescue sweep of grid N-12 through N-18. Report structural damage immediately.',
      radioChannel: 'TAC-2 (155.340 MHz)',
      hazards: 'Downed power lines on 4th Ave. Unstable masonry on west wing.'
    },
    {
      id: 'div-2',
      divisionName: 'DIV-BRAVO (COMMERCIAL CENTER)',
      supervisorName: 'Lt. Sarah Jenkins',
      workAssignment: 'Establish perimeter control, assist shelter evacuation, and manage staging area pool.',
      radioChannel: 'TAC-3 (155.490 MHz)',
      hazards: 'Heavy traffic congestion, gas odor reported near 8th Street.'
    }
  ]);

  const [newDivName, setNewDivName] = useState('');
  const [newDivSup, setNewDivSup] = useState('');
  const [newDivWork, setNewDivWork] = useState('');
  const [newDivComms, setNewDivComms] = useState('');
  const [newDivHazards, setNewDivHazards] = useState('');
  const [showAddDiv, setShowAddDiv] = useState(false);

  const handleAddDivision = () => {
    if (!newDivName.trim()) return;
    const newDiv: DivisionAssignment = {
      id: `div-${Date.now()}`,
      divisionName: newDivName.toUpperCase(),
      supervisorName: newDivSup || 'Unassigned',
      workAssignment: newDivWork || 'Standard operational directives apply.',
      radioChannel: newDivComms || 'TAC-1 (155.160 MHz)',
      hazards: newDivHazards || 'Follow standard PPE protocols.'
    };
    setDivisions([...divisions, newDiv]);
    setNewDivName('');
    setNewDivSup('');
    setNewDivWork('');
    setNewDivComms('');
    setNewDivHazards('');
    setShowAddDiv(false);
  };

  const handleRemoveDivision = (id: string) => {
    setDivisions(divisions.filter(d => d.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 border-b border-zinc-900 pb-3">
        <Sparkles size={18} className="text-amber-500" />
        <h2 className="text-md font-extrabold uppercase text-zinc-100 tracking-wide">
          STEP 5: Objectives & ICS-204 Division Work Assignments
        </h2>
      </div>

      {/* Standardized SOP Checklist */}
      <div className="bg-zinc-950/45 border border-zinc-900 p-4 rounded-xl space-y-2.5">
        <div className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-widest block">
          CLASSIFICATION STANDARDIZED SOP CHECKLIST
        </div>
        <ul className="text-xs space-y-1.5 font-bold text-zinc-300">
          {activeClassData.defaultSop.map((sop, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <Check size={14} className="text-amber-500 shrink-0 mt-0.5" />
              <span>{sop}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Incident SMART Objectives */}
      <div className="space-y-3">
        <label className="text-[10px] font-extrabold uppercase text-amber-500 tracking-widest block">
          1. INCIDENT OPERATIONAL OBJECTIVES ({objectives.length})
        </label>
        <div className="space-y-2">
          {objectives.map((obj, idx) => (
            <div key={idx} className="p-3 bg-zinc-950 border border-zinc-900 rounded-lg flex items-center justify-between gap-3 text-xs font-bold text-zinc-300">
              <span className="leading-normal">{idx + 1}. {obj}</span>
              <button 
                onClick={() => handleRemoveObjective(idx)}
                className="p-1 hover:bg-red-500/10 hover:text-red-500 text-zinc-600 rounded transition-all active:scale-95 cursor-pointer shrink-0"
                title="Remove"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* Objective Input Form */}
        <div className="flex items-center gap-2 pt-1">
          <input 
            type="text" 
            value={newObjective} 
            onChange={e => setNewObjective(e.target.value)} 
            placeholder="Enter custom incident objective..." 
            className="eoc-input flex-1"
            onKeyDown={e => {
              if (e.key === 'Enter') handleAddObjective();
            }}
          />
          <button 
            onClick={handleAddObjective} 
            className="eoc-button-primary px-3 py-3 rounded-lg shrink-0"
            title="Add Objective"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* ICS-204 Division / Group Assignment Sheets */}
      <div className="space-y-3 pt-3 border-t border-zinc-900">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-extrabold uppercase text-amber-500 tracking-widest block">
            2. ICS-204 DIVISION / GROUP ASSIGNMENT SHEETS ({divisions.length})
          </label>
          <button
            onClick={() => setShowAddDiv(!showAddDiv)}
            className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded text-[10px] font-bold text-amber-500 uppercase flex items-center gap-1 cursor-pointer transition-all"
          >
            <Plus size={12} /> Add Division Sheet
          </button>
        </div>

        {/* New Division Form */}
        {showAddDiv && (
          <div className="p-4 bg-zinc-950 border border-amber-500/30 rounded-xl space-y-3 text-left">
            <div className="text-[10px] font-extrabold uppercase text-zinc-300 tracking-wider">
              NEW ICS-204 ASSIGNMENT SHEET
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newDivName}
                onChange={e => setNewDivName(e.target.value)}
                placeholder="Division Name (e.g. DIV-CHARLIE)"
                className="eoc-input"
              />
              <input
                type="text"
                value={newDivSup}
                onChange={e => setNewDivSup(e.target.value)}
                placeholder="Division Supervisor Name"
                className="eoc-input"
              />
            </div>
            <textarea
              value={newDivWork}
              onChange={e => setNewDivWork(e.target.value)}
              placeholder="Tactical Work Instructions / Directives..."
              rows={2}
              className="eoc-input w-full"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newDivComms}
                onChange={e => setNewDivComms(e.target.value)}
                placeholder="Radio Comms (e.g. TAC-4 / 155.820 MHz)"
                className="eoc-input"
              />
              <input
                type="text"
                value={newDivHazards}
                onChange={e => setNewDivHazards(e.target.value)}
                placeholder="Special Hazards / Safety Instructions"
                className="eoc-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setShowAddDiv(false)}
                className="px-3 py-1.5 text-xs text-zinc-500 font-bold hover:text-zinc-300"
              >
                Cancel
              </button>
              <button
                onClick={handleAddDivision}
                className="eoc-button-primary px-4 py-1.5 text-xs font-bold rounded-lg"
              >
                Save Division Sheet
              </button>
            </div>
          </div>
        )}

        {/* Division Cards List */}
        <div className="space-y-3">
          {divisions.map((div) => (
            <div key={div.id} className="p-4 bg-zinc-950/80 border border-zinc-850 rounded-xl space-y-2 text-left relative group">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield size={15} className="text-amber-500" />
                  <span className="font-extrabold text-zinc-100 text-xs tracking-wider">{div.divisionName}</span>
                  <span className="text-[9px] font-mono text-zinc-500 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                    SUPERVISOR: {div.supervisorName}
                  </span>
                </div>
                <button
                  onClick={() => handleRemoveDivision(div.id)}
                  className="text-zinc-600 hover:text-red-500 p-1 rounded transition-colors cursor-pointer"
                  title="Delete Division"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              <div className="text-xs text-zinc-300 leading-normal pl-6">
                <span className="text-[9px] font-mono text-zinc-500 uppercase block font-extrabold">TACTICAL WORK DIRECTIVES:</span>
                {div.workAssignment}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6 pt-1 text-[10px]">
                <div className="flex items-center gap-1.5 text-zinc-400 font-mono">
                  <Radio size={12} className="text-amber-500" />
                  <span className="font-extrabold text-zinc-200">{div.radioChannel}</span>
                </div>
                <div className="flex items-center gap-1.5 text-zinc-400">
                  <AlertTriangle size={12} className="text-amber-500" />
                  <span className="font-semibold text-zinc-300 truncate">{div.hazards}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
