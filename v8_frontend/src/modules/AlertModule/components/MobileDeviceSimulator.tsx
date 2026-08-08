// -------------------------------------------------------------
// Mobile Phone & Tablet Emergency Alert Device Preview Simulator
// -------------------------------------------------------------

import React, { useState } from 'react';
import { Smartphone, Tablet, Radio, Wifi, Battery, Shield, MapPin, Clock, Calendar, CheckCircle } from 'lucide-react';
import type { IsoAlertData } from './IsoAlertCard';

interface MobileDeviceSimulatorProps {
  alert: IsoAlertData;
  onAuthorize: () => void;
  onDelete: () => void;
  clientLogo?: string;
}

export const MobileDeviceSimulator: React.FC<MobileDeviceSimulatorProps> = ({
  alert,
  onAuthorize,
  onDelete,
  clientLogo = '/assets/logo/cem_logo.png',
}) => {
  const [deviceMode, setDeviceMode] = useState<'PHONE' | 'TABLET'>('PHONE');

  const getSeverityBadge = () => {
    switch (alert.severity) {
      case 'EXTREME':
        return 'bg-red-600 text-white font-black animate-pulse';
      case 'SEVERE':
        return 'bg-amber-600 text-white font-black';
      case 'MODERATE':
        return 'bg-cyan-600 text-white font-black';
      default:
        return 'bg-slate-800 text-slate-300 font-bold';
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4 font-sans w-full">
      {/* Device Viewport Selector Bar */}
      <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1.5 rounded-2xl text-xs mb-1">
        <button
          onClick={() => setDeviceMode('PHONE')}
          className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition ${
            deviceMode === 'PHONE'
              ? 'bg-amber-500 text-slate-950 shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" /> Cell Phone (375px)
        </button>
        <button
          onClick={() => setDeviceMode('TABLET')}
          className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition ${
            deviceMode === 'TABLET'
              ? 'bg-amber-500 text-slate-950 shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Tablet className="w-3.5 h-3.5" /> Tablet (580px)
        </button>
      </div>

      {/* TOP: Authorize Public Broadcast Button (Above Device Frame) */}
      <div
        className={`transition-all duration-300 ${
          deviceMode === 'PHONE' ? 'w-[375px]' : 'w-[580px]'
        }`}
      >
        <button
          onClick={onAuthorize}
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 px-4 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-emerald-950/50 transition transform hover:-translate-y-0.5"
        >
          <CheckCircle className="w-4 h-4" /> AUTHORIZE PUBLIC BROADCAST (2-STEP GATE)
        </button>
      </div>

      {/* Device Frame Bezel */}
      <div
        className={`bg-slate-950 border-4 border-slate-800 rounded-[36px] shadow-2xl p-4 transition-all duration-300 relative overflow-hidden ${
          deviceMode === 'PHONE' ? 'w-[375px]' : 'w-[580px]'
        }`}
      >
        {/* Phone Speaker Notch */}
        <div className="w-28 h-4 bg-slate-900 rounded-b-xl mx-auto mb-3 flex justify-center items-center gap-2">
          <div className="w-8 h-1 bg-slate-700 rounded-full" />
          <div className="w-1.5 h-1.5 bg-slate-800 rounded-full" />
        </div>

        {/* Top Status Bar */}
        <div className="flex justify-between items-center px-2 text-[10px] font-mono text-slate-400 mb-3">
          <span className="font-bold text-white">9:41 AM</span>
          <div className="flex items-center gap-1.5">
            <Radio className="w-3 h-3 text-emerald-400" />
            <Wifi className="w-3 h-3 text-slate-300" />
            <Battery className="w-3.5 h-3.5 text-slate-300" />
          </div>
        </div>

        {/* Emergency Lockscreen Header with Cascadia / Client Logo */}
        <div className="bg-red-950/90 border border-red-800/80 p-2.5 rounded-xl mb-3 flex items-center gap-2.5">
          <img
            src={clientLogo}
            alt="Client Logo"
            className="w-7 h-7 object-contain rounded bg-slate-900/60 p-0.5 border border-slate-700 shrink-0"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
          <div>
            <span className="text-[9px] font-mono font-black text-red-300 uppercase tracking-widest block">
              EMERGENCY ALERT SYSTEM BROADCAST
            </span>
            <span className="text-[10px] text-white font-bold block">
              {alert.authority}
            </span>
          </div>
        </div>

        {/* ISO 22322 Mobile Alert Content Card */}
        <div className="bg-[#131B2F] border border-[#1E293B] rounded-2xl p-4 space-y-3 text-slate-100">
          {/* Exercise Banner */}
          {alert.isSimulation && (
            <div className="bg-amber-500/20 border border-amber-500/40 text-amber-300 px-2 py-0.5 rounded font-mono text-[9px] font-black text-center uppercase tracking-wider">
              *** EXERCISE EXERCISE EXERCISE ***
            </div>
          )}

          {/* Hazard & Severity */}
          <div className="flex justify-between items-start gap-2 border-b border-slate-800/60 pb-2">
            <div className="flex items-center gap-2">
              <img
                src={clientLogo}
                alt="Logo"
                className="w-5 h-5 object-contain rounded shrink-0"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <h3 className="text-sm font-black uppercase text-white tracking-wide">
                {alert.hazardTitle}
              </h3>
            </div>
            <span className={`px-2 py-0.5 rounded text-[9px] uppercase shrink-0 ${getSeverityBadge()}`}>
              {alert.severity}
            </span>
          </div>

          {/* Evacuation Badge */}
          {alert.evacuationLevel && (
            <div className="bg-red-600 text-white font-black text-[10px] p-1.5 rounded-lg text-center uppercase tracking-wider">
              🔴 {alert.evacuationLevel.replace(/_/g, ' ')}
            </div>
          )}

          {/* Affected Zone */}
          <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-xs">
            <span className="text-[9px] font-mono text-cyan-400 font-bold uppercase block mb-0.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-cyan-400" /> Affected Zone
            </span>
            <p className="font-bold text-slate-200 uppercase leading-snug">{alert.affectedZone}</p>
          </div>

          {/* Protective Action */}
          <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-xs">
            <span className="text-[9px] font-mono text-amber-400 font-bold uppercase block mb-0.5 flex items-center gap-1">
              <Shield className="w-3 h-3 text-amber-400" /> Action Required
            </span>
            <p className="font-black text-white text-xs uppercase leading-relaxed">
              {alert.protectiveAction}
            </p>
          </div>

          {/* Footer Time & Date */}
          <div className="border-t border-slate-800/60 pt-2 text-[9px] font-mono text-slate-400 flex justify-between items-center">
            <span className="flex items-center gap-1">
              <Clock className="w-2.5 h-2.5" /> Next: {alert.nextUpdate}
            </span>
            <span className="flex items-center gap-1 text-slate-300 font-bold">
              <Calendar className="w-2.5 h-2.5 text-cyan-400" /> {alert.timestamp}
            </span>
          </div>
        </div>

        {/* Mobile Home Bar */}
        <div className="w-32 h-1 bg-slate-700 rounded-full mx-auto mt-4" />
      </div>

      {/* BOTTOM: Delete Draft Button (Below Device Frame) */}
      <div
        className={`transition-all duration-300 ${
          deviceMode === 'PHONE' ? 'w-[375px]' : 'w-[580px]'
        }`}
      >
        <button
          onClick={onDelete}
          className="w-full bg-red-950/90 border border-red-800 hover:bg-red-900 text-red-300 font-bold py-3 px-4 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center transition"
        >
          DELETE DRAFT
        </button>
      </div>
    </div>
  );
};
