// -------------------------------------------------------------
// ISO 22322 Compliant Public Alert Card Component
// -------------------------------------------------------------

import React, { useState } from 'react';
import { AlertTriangle, Clock, MapPin, Shield, Flame, Radio, Droplets, Info, Calendar, Printer, FileText, Check } from 'lucide-react';
import { synthService } from '../../../services/SynthService';

export interface IsoAlertData {
  id: string;
  authority: string;
  hazardTitle: string;
  category: 'ADVISORY_ONLY' | 'WILDFIRE' | 'TSUNAMI' | 'EARTHQUAKE' | 'FLOOD' | 'HAZMAT' | 'WEATHER' | 'GENERAL';
  affectedZone: string;
  protectiveAction: string;
  nextUpdate: string;
  severity: 'EXTREME' | 'SEVERE' | 'MODERATE' | 'ADVISORY';
  timestamp: string;
  isSimulation?: boolean;
  evacuationLevel?: 'LEVEL_1_READY' | 'LEVEL_2_SET' | 'LEVEL_3_GO' | null;
}

/**
 * Standardized Date and Time Formatter for Emergency Alerts
 */
export const formatAlertTimestamp = (dateInput?: Date | number | string): string => {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime())) return new Date().toLocaleString();
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

interface IsoAlertCardProps {
  alert: IsoAlertData;
  clientLogo?: string;
}

export const IsoAlertCard: React.FC<IsoAlertCardProps> = ({ alert, clientLogo = '/assets/logo/cem_logo.png' }) => {
  const [loggedTo214, setLoggedTo214] = useState(false);

  const getCategoryIcon = () => {
    switch (alert.category) {
      case 'ADVISORY_ONLY':
        return <Info className="w-5 h-5 text-blue-400 animate-pulse" />;
      case 'WILDFIRE':
        return <Flame className="w-5 h-5 text-amber-500" />;
      case 'TSUNAMI':
        return <Radio className="w-5 h-5 text-sky-400" />;
      case 'FLOOD':
        return <Droplets className="w-5 h-5 text-cyan-400" />;
      case 'EARTHQUAKE':
        return <AlertTriangle className="w-5 h-5 text-purple-400" />;
      case 'HAZMAT':
        return <Shield className="w-5 h-5 text-red-400" />;
      default:
        return <Info className="w-5 h-5 text-blue-400" />;
    }
  };

  const getSeverityBadge = () => {
    switch (alert.severity) {
      case 'EXTREME':
        return 'bg-red-950/90 border-red-700 text-red-400 animate-pulse';
      case 'SEVERE':
        return 'bg-amber-950/90 border-amber-700 text-amber-400';
      case 'MODERATE':
        return 'bg-cyan-950/90 border-cyan-700 text-cyan-400';
      default:
        return 'bg-slate-900 border-slate-700 text-slate-300';
    }
  };

  const getEvacuationLevelBadge = () => {
    if (!alert.evacuationLevel) return null;
    switch (alert.evacuationLevel) {
      case 'LEVEL_3_GO':
        return (
          <span className="px-2.5 py-1 rounded font-black text-xs bg-red-600 text-white uppercase tracking-wider animate-bounce">
            🔴 LEVEL 3 - GO NOW! (MANDATORY EVACUATION)
          </span>
        );
      case 'LEVEL_2_SET':
        return (
          <span className="px-2.5 py-1 rounded font-black text-xs bg-amber-600 text-white uppercase tracking-wider">
            🟠 LEVEL 2 - GET SET! (BE READY TO LEAVE)
          </span>
        );
      case 'LEVEL_1_READY':
        return (
          <span className="px-2.5 py-1 rounded font-black text-xs bg-yellow-500 text-slate-950 uppercase tracking-wider">
            🟢 LEVEL 1 - GET READY! (PREPARE YOUR PACK)
          </span>
        );
    }
  };

  // Trigger Print Media View
  const handlePrintAlert = () => {
    synthService.playDropletSound();
    window.print();
  };

  // Log Entry to ICS Form 214 Activity Log
  const handleAddToIcs214 = () => {
    const existingLogs = JSON.parse(localStorage.getItem('cem_ics214_entries') || '[]');
    const newEntry = {
      id: `ics214_${Date.now()}`,
      time: alert.timestamp,
      activity: `[PUBLIC ALERT DISPATCH]: ${alert.hazardTitle} issued by ${alert.authority} for Zone ${alert.affectedZone}. Action: ${alert.protectiveAction}`,
      recordedBy: 'WATCH COMMANDER',
    };
    localStorage.setItem('cem_ics214_entries', JSON.stringify([newEntry, ...existingLogs]));
    setLoggedTo214(true);
    synthService.playDropletSound();
  };

  return (
    <div
      className={`border rounded-2xl p-5 shadow-2xl space-y-4 font-sans text-slate-100 transition-all ${
        alert.severity === 'EXTREME'
          ? 'bg-red-950/40 border-red-800/80'
          : 'bg-[#131B2F]/90 border-[#1E293B]'
      }`}
    >
      {/* Simulation Banner */}
      {alert.isSimulation && (
        <div className="bg-amber-500/20 border border-amber-500/50 text-amber-300 px-3 py-1 rounded-lg font-mono text-[10px] font-black uppercase tracking-widest text-center">
          *** EXERCISE EXERCISE EXERCISE ***
        </div>
      )}

      {/* Header */}
      <div className="flex justify-between items-start gap-3 border-b border-slate-800/60 pb-3">
        <div className="flex items-center gap-3">
          <img
            src={clientLogo}
            alt="Agency Logo"
            className="w-10 h-10 object-contain rounded-xl bg-slate-900 border border-slate-800 p-1 shrink-0"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
          <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
            {getCategoryIcon()}
          </div>
          <div>
            <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest block">
              1. ISSUING AUTHORITY: {alert.authority}
            </span>
            <h2 className="text-lg font-black uppercase text-white tracking-wide mt-0.5">
              {alert.hazardTitle}
            </h2>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black border uppercase ${getSeverityBadge()}`}>
          {alert.severity}
        </span>
      </div>

      {/* Evacuation Ready/Set/Go Badge */}
      {getEvacuationLevelBadge() && <div className="pt-1">{getEvacuationLevelBadge()}</div>}

      {/* ISO 22322 Core Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {/* Affected Zone */}
        <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-xl space-y-1">
          <span className="text-[9px] font-mono text-cyan-400 font-bold uppercase tracking-widest flex items-center gap-1">
            <MapPin className="w-3 h-3 text-cyan-400" /> 3. Affected Zone / Area
          </span>
          <p className="font-bold text-slate-200 uppercase">{alert.affectedZone}</p>
        </div>

        {/* Protective Action */}
        <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-xl space-y-1 md:col-span-2">
          <span className="text-[9px] font-mono text-amber-400 font-bold uppercase tracking-widest flex items-center gap-1">
            <Shield className="w-3 h-3 text-amber-400" /> 4. Protective Action Required
          </span>
          <p className="font-black text-white text-sm uppercase leading-relaxed">
            {alert.protectiveAction}
          </p>
        </div>
      </div>

      {/* Footer Timestamp & Action Toolbar */}
      <div className="flex justify-between items-center border-t border-slate-800/60 pt-3 text-[10px] font-mono text-slate-400 flex-wrap gap-2">
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-500" /> 5. Next Update: {alert.nextUpdate}
        </span>
        <span className="flex items-center gap-1 text-slate-300 font-bold">
          <Calendar className="w-3 h-3 text-cyan-400" /> Issued: {alert.timestamp}
        </span>
      </div>

      {/* Print & ICS-214 Activity Log Action Toolbar */}
      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800/40">
        <button
          type="button"
          onClick={handlePrintAlert}
          className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold px-2.5 py-1.5 rounded-lg text-[10px] uppercase flex items-center gap-1 transition"
        >
          <Printer className="w-3 h-3 text-cyan-400" /> Print Alert
        </button>

        <button
          type="button"
          onClick={handleAddToIcs214}
          disabled={loggedTo214}
          className={`font-bold px-2.5 py-1.5 rounded-lg text-[10px] uppercase flex items-center gap-1 transition ${
            loggedTo214
              ? 'bg-emerald-950 border border-emerald-800 text-emerald-400'
              : 'bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300'
          }`}
        >
          {loggedTo214 ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" /> Logged to ICS-214
            </>
          ) : (
            <>
              <FileText className="w-3 h-3 text-amber-400" /> Add to ICS-214 Log
            </>
          )}
        </button>
      </div>
    </div>
  );
};
