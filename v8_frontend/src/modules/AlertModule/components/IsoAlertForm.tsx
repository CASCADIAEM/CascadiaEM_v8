// -------------------------------------------------------------
// ISO 22322 Public Alert Authoring Form & Safe Test Controls
// -------------------------------------------------------------

import React, { useState } from 'react';
import { Send, FileText, AlertTriangle, Shield, Flame, Radio, Droplets, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { formatAlertTimestamp, type IsoAlertData } from './IsoAlertCard';

interface IsoAlertFormProps {
  onSubmitDraft: (alert: IsoAlertData) => void;
  isSimulation: boolean;
}

export const IsoAlertForm: React.FC<IsoAlertFormProps> = ({ onSubmitDraft, isSimulation }) => {
  // Steady State Safe Defaults (TEST MESSAGE by default)
  const [authority, setAuthority] = useState('CASCADIA EMERGENCY MANAGEMENT (STEADY STATE)');
  const [hazardTitle, setHazardTitle] = useState('TEST MESSAGE');
  const [category, setCategory] = useState<IsoAlertData['category']>('GENERAL');
  const [affectedZone, setAffectedZone] = useState('LOCAL TEST ZONE');
  const [protectiveAction, setProtectiveAction] = useState('THIS IS A TEST OF THE EMERGENCY ALERT SYSTEM. NO ACTION IS REQUIRED.');
  const [nextUpdate, setNextUpdate] = useState('ROUTINE TEST ONLY');
  const [severity, setSeverity] = useState<IsoAlertData['severity']>('ADVISORY');
  const [evacuationLevel, setEvacuationLevel] = useState<IsoAlertData['evacuationLevel']>(null);

  // Training & Drill Templates collapsed by default
  const [showDrillTemplates, setShowDrillTemplates] = useState(false);

  // Drill & Exercise Template Switcher
  const applyTemplate = (templateType: 'TEST' | 'WILDFIRE_GO' | 'EARTHQUAKE' | 'TSUNAMI' | 'FLOOD' | 'HAZMAT') => {
    switch (templateType) {
      case 'TEST':
        setCategory('GENERAL');
        setHazardTitle('TEST MESSAGE');
        setAffectedZone('LOCAL TEST ZONE');
        setProtectiveAction('THIS IS A TEST OF THE EMERGENCY ALERT SYSTEM. NO ACTION IS REQUIRED.');
        setSeverity('ADVISORY');
        setEvacuationLevel(null);
        setNextUpdate('ROUTINE TEST ONLY');
        break;
      case 'WILDFIRE_GO':
        setCategory('WILDFIRE');
        setHazardTitle('WILDLAND FIRE EVACUATION ORDER');
        setAffectedZone('OKANOGAN / SKAGIT RURAL SECTORS & FOOTHILLS');
        setProtectiveAction('LEAVE IMMEDIATELY VIA HWY 20 WEST. EVACUATE NOW. LEVEL 3 GO!');
        setSeverity('EXTREME');
        setEvacuationLevel('LEVEL_3_GO');
        setNextUpdate('15 MINUTES OR AS CONDITIONS WARRANT');
        break;
      case 'EARTHQUAKE':
        setCategory('EARTHQUAKE');
        setHazardTitle('CASCADIA M8.0 EARTHQUAKE WARNING');
        setAffectedZone('WESTERN WASHINGTON STATEWIDE SECTOR');
        setProtectiveAction('DROP, COVER, AND HOLD ON. BEWARE AFTERSHOCKS. AVOID BRIDGES AND OVERPASSES.');
        setSeverity('EXTREME');
        setEvacuationLevel(null);
        setNextUpdate('30 MINUTES');
        break;
      case 'TSUNAMI':
        setCategory('TSUNAMI');
        setHazardTitle('PACIFIC COAST & PUGET SOUND TSUNAMI WARNING');
        setAffectedZone('COASTAL WATERWAYS, GRAYS HARBOR, PUGET SOUND LOWLANDS');
        setProtectiveAction('MOVE INLAND OR TO HIGH GROUND AT LEAST 50 FEET ABOVE SEA LEVEL IMMEDIATELY.');
        setSeverity('EXTREME');
        setEvacuationLevel('LEVEL_3_GO');
        setNextUpdate('20 MINUTES');
        break;
      case 'FLOOD':
        setCategory('FLOOD');
        setHazardTitle('RIVERINE FLASH FLOOD WARNING');
        setAffectedZone('SNOHOMISH & SKAGIT RIVER BASINS');
        setProtectiveAction('MOVE TO HIGHER GROUND. NEVER DRIVE ACROSS FLOODED ROADWAYS. TURN AROUND DONT DROWN.');
        setSeverity('SEVERE');
        setEvacuationLevel('LEVEL_2_SET');
        setNextUpdate('1 HOUR');
        break;
      case 'HAZMAT':
        setCategory('HAZMAT');
        setHazardTitle('INDUSTRIAL HAZMAT CHEMICAL SPILL');
        setAffectedZone('PORT OF TACOMA 2-MILE RADIUS');
        setProtectiveAction('SHELTER IN PLACE. CLOSE ALL WINDOWS, DOORS, AND TURN OFF HVAC UNITS IMMEDIATELY.');
        setSeverity('EXTREME');
        setEvacuationLevel('LEVEL_3_GO');
        setNextUpdate('30 MINUTES');
        break;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hazardTitle || !affectedZone || !protectiveAction) return;

    const draftAlert: IsoAlertData = {
      id: `alert_draft_${Date.now()}`,
      authority,
      hazardTitle: isSimulation ? `[EXERCISE] ${hazardTitle}` : hazardTitle,
      category,
      affectedZone,
      protectiveAction: isSimulation ? `*** EXERCISE *** ${protectiveAction}` : protectiveAction,
      nextUpdate,
      severity,
      timestamp: formatAlertTimestamp(new Date()),
      isSimulation,
      evacuationLevel,
    };

    onSubmitDraft(draftAlert);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-[#131B2F]/90 border border-[#1E293B] p-5 rounded-2xl space-y-4 font-sans text-slate-100">
      <div className="flex justify-between items-center border-b border-slate-800 pb-3">
        <span className="text-xs font-mono font-black text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
          <FileText className="w-4 h-4" /> ISO 22322 Alert Authoring Console (Tier 3 Gate)
        </span>
        <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-emerald-400 font-mono text-[9px] font-bold uppercase flex items-center gap-1">
          <Lock className="w-2.5 h-2.5" /> STEADY-STATE SAFE DEFAULTS
        </span>
      </div>

      {/* Hidden Training & Drill Templates Accordion */}
      <div className="space-y-1.5 bg-black/30 rounded-xl border border-slate-800 overflow-hidden">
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
              onClick={() => applyTemplate('TEST')}
              className="bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 text-[9px] font-black px-2.5 py-1 rounded"
            >
              Reset to TEST MESSAGE
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('WILDFIRE_GO')}
              className="bg-amber-950/80 border border-amber-700 hover:bg-amber-900 text-amber-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
            >
              <Flame className="w-3 h-3 text-amber-400" /> Wildfire (Ready/Set/Go)
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('TSUNAMI')}
              className="bg-sky-950/80 border border-sky-700 hover:bg-sky-900 text-sky-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
            >
              <Radio className="w-3 h-3 text-sky-400" /> Tsunami Evacuation
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('FLOOD')}
              className="bg-cyan-950/80 border border-cyan-700 hover:bg-cyan-900 text-cyan-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
            >
              <Droplets className="w-3 h-3 text-cyan-400" /> Riverine Flooding
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('EARTHQUAKE')}
              className="bg-purple-950/80 border border-purple-700 hover:bg-purple-900 text-purple-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
            >
              <AlertTriangle className="w-3 h-3 text-purple-400" /> Cascadia M8.0 Quake
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('HAZMAT')}
              className="bg-red-950/80 border border-red-700 hover:bg-red-900 text-red-300 text-[9px] font-black px-2.5 py-1 rounded flex items-center gap-1"
            >
              <Shield className="w-3 h-3 text-red-400" /> HazMat Isolation
            </button>
          </div>
        )}
      </div>

      {/* Authority & Category */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            1. Issuing Authority
          </label>
          <input
            type="text"
            value={authority}
            onChange={(e) => setAuthority(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
          />
        </div>

        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            Hazard Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
          >
            <option value="GENERAL">GENERAL / ROUTINE TEST</option>
            <option value="WILDFIRE">WILDFIRE</option>
            <option value="TSUNAMI">TSUNAMI</option>
            <option value="FLOOD">FLOOD</option>
            <option value="EARTHQUAKE">EARTHQUAKE</option>
            <option value="HAZMAT">HAZMAT</option>
            <option value="WEATHER">WEATHER</option>
          </select>
        </div>
      </div>

      {/* Hazard Title (TEST MESSAGE by default) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            2. Hazard Title (Default: TEST MESSAGE)
          </label>
          <input
            type="text"
            value={hazardTitle}
            onChange={(e) => setHazardTitle(e.target.value)}
            placeholder="TEST MESSAGE"
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-amber-400 font-black uppercase tracking-wide"
          />
        </div>

        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            Severity Tier
          </label>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as any)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
          >
            <option value="ADVISORY">ADVISORY (SAFE TEST DEFAULT)</option>
            <option value="MODERATE">MODERATE</option>
            <option value="SEVERE">SEVERE</option>
            <option value="EXTREME">EXTREME (CRITICAL LIFE SAFETY)</option>
          </select>
        </div>
      </div>

      {/* Affected Zone */}
      <div className="text-xs">
        <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
          3. Affected Zone / Area
        </label>
        <input
          type="text"
          value={affectedZone}
          onChange={(e) => setAffectedZone(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
        />
      </div>

      {/* Protective Action */}
      <div className="text-xs">
        <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
          4. Protective Action Required
        </label>
        <textarea
          rows={2}
          value={protectiveAction}
          onChange={(e) => setProtectiveAction(e.target.value)}
          className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white font-black py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg transition"
        >
          <Send className="w-3.5 h-3.5" /> Submit Alert Notification
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
        >
          <FileText className="w-3.5 h-3.5 text-amber-400" /> Save as Draft Alert
        </button>
      </div>
    </form>
  );
};
