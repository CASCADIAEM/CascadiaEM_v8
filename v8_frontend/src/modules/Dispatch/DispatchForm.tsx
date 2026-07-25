import React, { useState } from 'react';
import { collection, addDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../services/Firebase';
import { synthService } from '../../services/SynthService';
import { dataBus } from '../../services/DataBus';
import { getPTMilitaryTime } from '../../components/DesignSandbox';
import { useAdminEngine } from '../../services/AdminEngineService';
import type { TacticalUnit } from './types';
import { Shield, AlertTriangle, MapPin, Trash2 } from 'lucide-react';

interface Props {
  activeTeams: TacticalUnit[];
  selectedTeamIds: string[];
  setSelectedTeamIds: React.Dispatch<React.SetStateAction<string[]>>;
  selectedAgencyIds: string[];
  setSelectedAgencyIds: React.Dispatch<React.SetStateAction<string[]>>;
  customAgencies: { id: string; name: string }[];
}

const DEFAULT_INCIDENT_TYPES: Record<string, string[]> = {
  medical: ['HEAT EXHAUSTION', 'PATRON COLLAPSE', 'MINOR LACERATION', 'CARDIAC EMERGENCY', 'ALLERGIC REACTION'],
  security: ['CONFRONTATION', 'TRESPASS', 'UNAUTHORIZED RE-ENTRY', 'THEFT', 'CROWD SURGE'],
  safety: ['TRIP HAZARD', 'OVERHEAD LINE EXPOSED', 'SLIPPERY DECK', 'EGRESS BLOCKED', 'STRUCTURE STABILITY'],
  fire: ['BRUSH SPARK', 'ELECTRICAL ODOR', 'EQUIPMENT SMOKE', 'PROPANE LEAK'],
  general: ['SUSPICIOUS INDIVIDUAL', 'PROPERTY DAMAGE', 'ASSISTANCE REQUIRED']
};

const DEFAULT_CLASSIFICATIONS = [
  { id: 'medical', label: 'EVENT MEDICAL', icon: '🩺' },
  { id: 'security', label: 'EVENT SECURITY', icon: '🛡️' },
  { id: 'safety', label: 'EVENT SAFETY', icon: '⚠️' },
  { id: 'fire', label: 'FIRE / EMS', icon: '🔥' },
  { id: 'general', label: 'LAW ENFORCEMENT', icon: '🚔' }
];

export const DispatchForm: React.FC<Props> = ({
  activeTeams,
  selectedTeamIds,
  setSelectedTeamIds,
  selectedAgencyIds,
  setSelectedAgencyIds,
  customAgencies
}) => {
  const { isAdminMode } = useAdminEngine();

  // Load customizable dropdown menus
  const [incidentTypes, setIncidentTypes] = useState<Record<string, string[]>>(() => {
    const saved = localStorage.getItem('cem_custom_incident_types');
    return saved ? JSON.parse(saved) : DEFAULT_INCIDENT_TYPES;
  });

  const [classifications] = useState(() => {
    const saved = localStorage.getItem('cem_custom_classifications');
    return saved ? JSON.parse(saved) : DEFAULT_CLASSIFICATIONS;
  });

  const [nature, setNature] = useState<'medical' | 'security' | 'safety' | 'fire' | 'general'>('medical');
  const [priority, setPriority] = useState<'routine' | 'priority' | 'life-safety' | '911'>('routine');
  const [incidentType, setIncidentType] = useState('');
  const [incidentTitle, setIncidentTitle] = useState('');
  const [description, setDescription] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [is911Required, setIs911Required] = useState(false);
  const [eapDesignator, setEapDesignator] = useState('EOC-2026-ACTIVE');

  // Admin Customizer States
  const [newOptionInput, setNewOptionInput] = useState('');

  const saveCustomTypes = (updated: Record<string, string[]>) => {
    setIncidentTypes(updated);
    localStorage.setItem('cem_custom_incident_types', JSON.stringify(updated));
  };

  const handleAddIncidentType = () => {
    if (!newOptionInput.trim()) return;
    synthService.playDropletSound();
    const currentList = incidentTypes[nature] || [];
    if (!currentList.includes(newOptionInput.trim().toUpperCase())) {
      const updated = {
        ...incidentTypes,
        [nature]: [...currentList, newOptionInput.trim().toUpperCase()]
      };
      saveCustomTypes(updated);
      setNewOptionInput('');
    }
  };

  const handleDeleteIncidentType = (typeToDelete: string) => {
    synthService.playDropletSound();
    const updated = {
      ...incidentTypes,
      [nature]: (incidentTypes[nature] || []).filter(t => t !== typeToDelete)
    };
    saveCustomTypes(updated);
    if (incidentType === typeToDelete) {
      setIncidentType('');
      setIncidentTitle('');
    }
  };

  const executeDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    synthService.playDropletSound();

    if (!physicalAddress.trim() || !incidentTitle.trim()) {
      alert("PLEASE COMPLETE REQUIRED FIELDS: ADDRESS & NOTATION.");
      return;
    }

    try {
      const timeStr = getPTMilitaryTime();
      const serial = `CAD-${Math.floor(1000 + Math.random() * 9000)}`;
      const lat = 47.6062 + (Math.random() - 0.5) * 0.01;
      const lng = -122.3321 + (Math.random() - 0.5) * 0.01;

      const assignedTeams = activeTeams.filter(t => selectedTeamIds.includes(t.id));
      const assignedTeamNames = assignedTeams.map(t => `${t.name} (${t.type})`.toUpperCase());
      const selectedAgencies = customAgencies
        .filter(a => selectedAgencyIds.includes(a.id))
        .map(a => a.name.toUpperCase());

      const newIncident = {
        label: `${serial} | ${incidentTitle.toUpperCase()}`,
        lat,
        lng,
        nature,
        priority,
        description: `[${timeStr}] DISPATCH INITIATED // ${description.toUpperCase()}`,
        is911Required,
        unitsAssigned: assignedTeamNames,
        presentAgencies: selectedAgencies,
        timestamp: new Date().toISOString(),
        serialId: serial,
        incidentTitle: incidentTitle.toUpperCase(),
        incidentType: incidentType || 'GENERAL',
        eapDesignator: eapDesignator.toUpperCase()
      };

      const docRef = await addDoc(collection(db, 'tactical_locations'), newIncident);
      const incidentId = docRef.id;

      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      for (const team of assignedTeams) {
        await updateDoc(doc(db, 'tactical_units', team.id), {
          targetId: incidentId,
          currentStep: 'assigned',
          timeUnitAssigned: nowTime,
          timeArrivedScene: null,
          timeAvailable: null
        });
      }

      dataBus.broadcast({
        type: 'SYSTEM',
        origin: 'TACTICAL_DISPATCH_ENGINE',
        severity: priority === '911' || priority === 'life-safety' ? 'high' : 'medium',
        payload: { message: `🚨 [INCIDENT CREATED] ${serial} - ${incidentTitle.toUpperCase()}` }
      });

      setIncidentType('');
      setIncidentTitle('');
      setDescription('');
      setPhysicalAddress('');
      setIs911Required(false);
      setSelectedTeamIds([]);
      setSelectedAgencyIds([]);
    } catch (err: any) {
      console.error("🚨 [DISPATCH FORM]: Failed to dispatch", err);
    }
  };

  return (
    <form onSubmit={executeDispatch} className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-6 flex flex-col gap-5 backdrop-blur-sm shadow-2xl h-full font-mono text-xs select-none">
      
      {/* EAP Banner */}
      <div className="flex items-center justify-between p-3.5 bg-zinc-900 border border-zinc-800/80 rounded-lg shrink-0">
        <span className="text-[10px] font-black text-[#ffd700] tracking-wider uppercase">📋 ACTIVE EAP DESIGNATOR:</span>
        <input
          type="text"
          required
          value={eapDesignator}
          onChange={(e) => setEapDesignator(e.target.value.toUpperCase())}
          className="bg-transparent border-b border-zinc-800 text-xs font-mono font-black text-white text-right focus:outline-none focus:border-blue-500 w-[180px]"
        />
      </div>

      {/* Classifications */}
      <div className="flex flex-col gap-2 shrink-0">
        <label className="text-xs text-zinc-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
          <Shield size={14} className="text-[#ffd700]" /> Incident Classification
        </label>
        <div className="grid grid-cols-5 gap-2">
          {classifications.map((opt: any) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setNature(opt.id);
                setIncidentType('');
                setIncidentTitle('');
                synthService.playDropletSound();
              }}
              className={`py-3.5 rounded-lg border transition-all text-center flex flex-col items-center justify-center gap-1 text-[9px] font-black tracking-wider ${
                nature === opt.id
                  ? 'bg-[#ffd700]/10 border-[#ffd700] text-[#ffd700] ring-1 ring-[#ffd700]/20'
                  : 'bg-zinc-900/40 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-400'
              }`}
            >
              <span className="text-lg">{opt.icon}</span>
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Priority */}
      <div className="flex flex-col gap-2 shrink-0">
        <label className="text-xs text-zinc-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
          <AlertTriangle size={14} className="text-[#ffd700]" /> Incident Priority
        </label>
        <div className="grid grid-cols-4 gap-2">
          {(['routine', 'priority', 'life-safety', '911'] as const).map(pr => (
            <button
              key={pr}
              type="button"
              onClick={() => {
                setPriority(pr);
                setIs911Required(pr === '911');
                synthService.playDropletSound();
              }}
              className={`py-2.5 rounded-lg border text-center text-xs font-black tracking-widest transition-all ${
                priority === pr
                  ? pr === '911'
                    ? 'bg-red-600 border-red-500 text-white shadow-[0_0_12px_rgba(220,38,38,0.4)] font-black'
                    : pr === 'life-safety'
                    ? 'bg-orange-600/20 border-orange-500 text-orange-400'
                    : pr === 'priority'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                    : 'bg-blue-600/20 border-blue-500 text-blue-400'
                  : 'bg-zinc-900/40 border-zinc-800 text-zinc-500 hover:border-zinc-700'
              }`}
            >
              {pr.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Customizable Dropdown Selection & Notation Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-zinc-400 font-bold uppercase tracking-widest flex justify-between items-center">
            <span>Incident Type</span>
            {isAdminMode && (
              <span className="text-[9px] text-[#ffd700] font-black animate-pulse">[ADMIN MODE]</span>
            )}
          </label>
          <div className="flex gap-2">
            <select
              value={incidentType}
              onChange={(e) => {
                setIncidentType(e.target.value);
                setIncidentTitle(e.target.value);
                synthService.playDropletSound();
              }}
              className="flex-1 bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 rounded-lg p-2.5 outline-none focus:border-blue-500 uppercase cursor-pointer"
            >
              <option value="">-- SELECT INCIDENT TYPE --</option>
              {(incidentTypes[nature] || []).map(type => (
                <option key={type} value={type} className="bg-zinc-950 text-slate-200">{type}</option>
              ))}
            </select>
            {isAdminMode && incidentType && (
              <button
                type="button"
                onClick={() => handleDeleteIncidentType(incidentType)}
                className="px-3 bg-red-950/40 border border-red-500 hover:bg-red-500 text-red-400 hover:text-white rounded-lg transition-all"
                title="Delete Selected Option"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          
          {/* Admin Add Option Overlay */}
          {isAdminMode && (
            <div className="mt-1 flex gap-2 border border-dashed border-[#ffd700]/30 p-2 rounded bg-[#ffd700]/5">
              <input
                type="text"
                value={newOptionInput}
                onChange={(e) => setNewOptionInput(e.target.value.toUpperCase())}
                placeholder="NEW CAD OPTION..."
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[9px] text-[#ffd700] uppercase placeholder-zinc-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddIncidentType}
                className="px-2.5 py-1 bg-[#ffd700] text-zinc-950 rounded text-[9px] font-black hover:bg-yellow-400"
              >
                + ADD
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1.5 justify-end">
          <label className="text-xs text-zinc-400 font-bold uppercase tracking-widest">Notation & Characterization</label>
          <input
            type="text"
            required
            value={incidentTitle}
            onChange={(e) => setIncidentTitle(e.target.value)}
            placeholder="e.g. HEAT EXHAUSTION IN BLEACHERS"
            className="w-full bg-zinc-900 border border-zinc-800 focus:border-blue-500 text-xs font-bold rounded-lg p-2.5 outline-none uppercase placeholder-zinc-700"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5 shrink-0">
        <label className="text-xs text-zinc-400 font-bold uppercase tracking-widest">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="ENTER REPORTED CONDITIONS, INJURIES, SCENE SAFETY FACTORS AND DEPLOYMENT ACTIONS..."
          rows={2}
          className="w-full bg-zinc-900 border border-zinc-800 focus:border-blue-500 text-xs font-bold rounded-lg p-2.5 outline-none resize-none uppercase placeholder-zinc-700"
        />
      </div>

      <div className="flex flex-col gap-1.5 shrink-0">
        <label className="text-xs text-zinc-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
          <MapPin size={14} className="text-[#ffd700]" /> 911 Incident Address
        </label>
        <input
          type="text"
          required
          value={physicalAddress}
          onChange={(e) => setPhysicalAddress(e.target.value)}
          placeholder="ENTER TARGET INCIDENT LOCATION..."
          className="w-full bg-zinc-900 border border-zinc-800 focus:border-blue-500 text-xs font-bold rounded-lg p-2.5 outline-none uppercase placeholder-zinc-700"
        />
      </div>

      <div className="flex items-center justify-between p-3.5 bg-zinc-900 border border-zinc-800/80 rounded-lg shrink-0">
        <div className="flex flex-col">
          <span className="text-xs font-bold text-zinc-300 uppercase tracking-wide flex items-center gap-1.5">
            🚨 Couple Municipal 911 Dispatch?
          </span>
          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">
            Auto-ping cellular/pager webhooks during incident dispatch.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setIs911Required(!is911Required);
            synthService.playDropletSound();
          }}
          className={`w-12 h-6 rounded-full border p-0.5 transition-all duration-300 relative shrink-0 ${
            is911Required ? 'bg-red-950/40 border-red-500' : 'bg-zinc-950 border-zinc-800'
          }`}
        >
          <div className={`w-4.5 h-4.5 rounded-full transition-all duration-300 ${
            is911Required ? 'bg-red-500 translate-x-5.5' : 'bg-zinc-700 translate-x-0'
          }`} />
        </button>
      </div>

      <button
        type="submit"
        className="w-full py-3.5 bg-[#ffd700] text-zinc-950 hover:bg-[#ffe033] font-black text-xs rounded-lg shadow-lg tracking-widest uppercase transition-all flex items-center justify-center gap-2 active:scale-[0.98] shrink-0"
      >
        🛰️ EXECUTE SECURE DISPATCH DISPOSITION
      </button>
    </form>
  );
};
