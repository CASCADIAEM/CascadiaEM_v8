// -------------------------------------------------------------
// ISO 22322 Public Alert Authoring Form & Safe Test Controls
// -------------------------------------------------------------

import React, { useState } from 'react';
import { Send, FileText, Lock } from 'lucide-react';
import { formatAlertTimestamp, type IsoAlertData } from './IsoAlertCard';
import { DrillTemplatesAccordion } from './DrillTemplatesAccordion';

interface IsoAlertFormProps {
  onSubmitDraft: (alert: IsoAlertData) => void;
  isSimulation: boolean;
}

export const IsoAlertForm: React.FC<IsoAlertFormProps> = ({ onSubmitDraft, isSimulation }) => {
  // Steady State Safe Defaults (TEST MESSAGE by default)
  const [authority, setAuthority] = useState('CASCADIA EMERGENCY MANAGEMENT');
  const [hazardTitle, setHazardTitle] = useState('TEST MESSAGE');
  const [category, setCategory] = useState<IsoAlertData['category']>('GENERAL');
  const [affectedZone, setAffectedZone] = useState('LOCAL TEST ZONE');
  const [protectiveAction, setProtectiveAction] = useState('THIS IS A TEST OF THE EMERGENCY ALERT SYSTEM. NO ACTION IS REQUIRED.');
  const [nextUpdate, setNextUpdate] = useState('ROUTINE TEST ONLY');
  const [severity, setSeverity] = useState<IsoAlertData['severity']>('ADVISORY');
  const [evacuationLevel, setEvacuationLevel] = useState<IsoAlertData['evacuationLevel']>(null);

  // Dynamic category change handler
  const handleCategoryChange = (newCat: IsoAlertData['category']) => {
    setCategory(newCat);
    if (newCat === 'ADVISORY_ONLY') {
      setHazardTitle('PUBLIC INFORMATIONAL ADVISORY');
      setProtectiveAction('INFORMATION ONLY. NO PROTECTIVE ACTION IS REQUIRED AT THIS TIME.');
      setNextUpdate('AS CONDITIONS WARRANT');
      setSeverity('ADVISORY');
      setEvacuationLevel(null);
    } else if (newCat === 'WILDFIRE') {
      if (hazardTitle === 'TEST MESSAGE') setHazardTitle('WILDLAND FIRE EVACUATION WARNING');
      if (nextUpdate === 'ROUTINE TEST ONLY') setNextUpdate('15 MINUTES OR AS CONDITIONS WARRANT');
      if (severity === 'ADVISORY') setSeverity('SEVERE');
      if (evacuationLevel === null) setEvacuationLevel('LEVEL_2_SET');
    } else if (newCat === 'FLOOD') {
      if (hazardTitle === 'TEST MESSAGE') setHazardTitle('RIVERINE FLASH FLOOD WARNING');
      if (nextUpdate === 'ROUTINE TEST ONLY') setNextUpdate('1 HOUR');
      if (severity === 'ADVISORY') setSeverity('SEVERE');
      if (evacuationLevel === null) setEvacuationLevel('LEVEL_2_SET');
    } else if (newCat === 'EARTHQUAKE') {
      if (hazardTitle === 'TEST MESSAGE') setHazardTitle('EARTHQUAKE WARNING');
      if (nextUpdate === 'ROUTINE TEST ONLY') setNextUpdate('30 MINUTES');
      if (severity === 'ADVISORY') setSeverity('EXTREME');
    } else if (newCat === 'TSUNAMI') {
      if (hazardTitle === 'TEST MESSAGE') setHazardTitle('TSUNAMI WARNING');
      if (nextUpdate === 'ROUTINE TEST ONLY') setNextUpdate('20 MINUTES');
      if (severity === 'ADVISORY') setSeverity('EXTREME');
      if (evacuationLevel === null) setEvacuationLevel('LEVEL_3_GO');
    } else if (newCat === 'GENERAL') {
      setHazardTitle('TEST MESSAGE');
      setNextUpdate('ROUTINE TEST ONLY');
      setSeverity('ADVISORY');
      setEvacuationLevel(null);
    }
  };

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

    // Clean user inputs without hardcoded prefixing
    const draftAlert: IsoAlertData = {
      id: `alert_draft_${Date.now()}`,
      authority,
      hazardTitle: hazardTitle.trim(),
      category,
      affectedZone: affectedZone.trim(),
      protectiveAction: protectiveAction.trim(),
      nextUpdate: nextUpdate.trim(),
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

      {/* Training & Drill Simulation Accordion */}
      <DrillTemplatesAccordion onApplyTemplate={applyTemplate} />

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
            onChange={(e) => handleCategoryChange(e.target.value as any)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
          >
            <option value="GENERAL">GENERAL / ROUTINE TEST</option>
            <option value="ADVISORY_ONLY">ℹ️ ADVISORY ONLY (INFORMATION ONLY / NO ACTION REQUIRED)</option>
            <option value="WILDFIRE">WILDFIRE</option>
            <option value="TSUNAMI">TSUNAMI</option>
            <option value="FLOOD">FLOOD</option>
            <option value="EARTHQUAKE">EARTHQUAKE</option>
            <option value="HAZMAT">HAZMAT</option>
            <option value="WEATHER">WEATHER</option>
          </select>
        </div>
      </div>

      {/* Hazard Title & Severity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            2. Hazard Title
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

      {/* Evacuation Level Control (Ready / Set / Go) */}
      <div className="text-xs">
        <label className="text-[9px] font-bold text-amber-400 uppercase block mb-1">
          Evacuation Level Control (Ready / Set / Go)
        </label>
        <select
          value={evacuationLevel || ''}
          onChange={(e) => setEvacuationLevel((e.target.value as any) || null)}
          className="w-full bg-slate-900 border border-amber-500/50 rounded-lg p-2 text-white font-bold"
        >
          <option value="">NONE (STANDARD ADVISORY / WARNING)</option>
          <option value="LEVEL_1_READY">🟢 LEVEL 1 - READY (PREPARE YOUR GO-KIT & STAY INFORMED)</option>
          <option value="LEVEL_2_SET">🟠 LEVEL 2 - SET (BE READY TO LEAVE IMMEDIATELY)</option>
          <option value="LEVEL_3_GO">🔴 LEVEL 3 - GO NOW! (MANDATORY IMMEDIATE EVACUATION)</option>
        </select>
      </div>

      {/* Affected Zone & Next Update Schedule */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            3. Affected Zone / Area
          </label>
          <input
            type="text"
            value={affectedZone}
            onChange={(e) => setAffectedZone(e.target.value)}
            placeholder="LOCAL TEST ZONE"
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
          />
        </div>

        <div>
          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
            5. Next Update Schedule
          </label>
          <input
            type="text"
            value={nextUpdate}
            onChange={(e) => setNextUpdate(e.target.value)}
            placeholder="ROUTINE TEST ONLY"
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-bold"
          />
        </div>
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
