// -------------------------------------------------------------
// Watch Commander Emergency Alert Approval & Broadcast Console
// -------------------------------------------------------------

import React, { useState } from 'react';
import { ShieldAlert, Radio, AlertCircle, Lock, ChevronDown, ChevronUp, X, PlusCircle } from 'lucide-react';
import { formatAlertTimestamp, type IsoAlertData } from './components/IsoAlertCard';
import { MobileDeviceSimulator } from './components/MobileDeviceSimulator';
import { PublishedAlertListItem } from './components/PublishedAlertListItem';
import { IsoAlertFormModal } from './components/IsoAlertFormModal';
import { LogoBrandingSettings } from './components/LogoBrandingSettings';
import { HseepToggle } from './components/HseepToggle';
import { synthService } from '../../services/SynthService';

export const AlertCommanderConsole: React.FC = () => {
  const [isSimulation, setIsSimulation] = useState(true);
  const [showSafetyControls, setShowSafetyControls] = useState(false);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [clientLogo, setClientLogo] = useState<string>(
    localStorage.getItem('cem_client_agency_logo') || '/assets/logo/cem_logo.png'
  );

  const handleUpdateLogo = (newLogo: string) => {
    setClientLogo(newLogo);
    localStorage.setItem('cem_client_agency_logo', newLogo);
  };

  // Default initial pending authorization item (SAFE TEST MESSAGE)
  const [draftAlerts, setDraftAlerts] = useState<IsoAlertData[]>([
    {
      id: 'draft_test_001',
      authority: 'CASCADIA EMERGENCY MANAGEMENT (STEADY STATE)',
      hazardTitle: 'TEST MESSAGE',
      category: 'GENERAL',
      affectedZone: 'LOCAL TEST ZONE',
      protectiveAction: 'THIS IS A TEST OF THE EMERGENCY ALERT SYSTEM. NO ACTION IS REQUIRED.',
      nextUpdate: 'ROUTINE TEST ONLY',
      severity: 'ADVISORY',
      timestamp: formatAlertTimestamp(new Date()),
      isSimulation: true,
      evacuationLevel: null,
    },
  ]);

  const [publishedAlerts, setPublishedAlerts] = useState<IsoAlertData[]>([]);

  // 2-Step Confirmation Modal State for Steady State Protection
  const [confirmModalAlert, setConfirmModalAlert] = useState<IsoAlertData | null>(null);
  const [confirmInputText, setConfirmInputText] = useState('');

  const handleAddDraft = (newAlert: IsoAlertData) => {
    setDraftAlerts([newAlert, ...draftAlerts]);
    synthService.playDropletSound();
  };

  const handleOpenConfirmModal = (alert: IsoAlertData) => {
    setConfirmModalAlert(alert);
    setConfirmInputText('');
  };

  const handleExecuteLiveBroadcast = () => {
    if (!confirmModalAlert) return;

    const alertToPublish = {
      ...confirmModalAlert,
      timestamp: formatAlertTimestamp(new Date()),
    };
    setDraftAlerts(draftAlerts.filter((a) => a.id !== alertToPublish.id));
    setPublishedAlerts([alertToPublish, ...publishedAlerts]);
    setConfirmModalAlert(null);
    setConfirmInputText('');
    synthService.playDropletSound();
  };

  return (
    <div className="px-4 sm:px-6 pt-1 pb-6 h-full flex flex-col space-y-6 bg-slate-950 text-slate-100 font-sans overflow-y-auto custom-scroll relative">
      {/* Top Header with Create Alert Launcher Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-black uppercase text-amber-400 flex items-center gap-3 tracking-wider">
            <ShieldAlert className="w-7 h-7 text-amber-400" />
            <span>Watch Commander Emergency Alert Console</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            5-TIER RBAC AUTHORIZATION GATE • ISO 22322 COMPLIANT • CENTERED MOBILE DEVICE SIMULATOR
          </p>
        </div>

        {/* Create Alert Popup Launcher */}
        <button
          onClick={() => setIsComposeOpen(true)}
          className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-5 py-3 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 transition transform hover:-translate-y-0.5"
        >
          <PlusCircle className="w-4 h-4 text-slate-950" /> CREATE NEW PUBLIC ALERT
        </button>
      </div>

      {/* Hidden Advanced Safety & HSEEP Controls Drawer */}
      <div className="space-y-1.5 bg-black/30 rounded-xl border border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSafetyControls(!showSafetyControls)}
          className="w-full p-3 flex justify-between items-center text-xs font-mono font-bold text-slate-400 hover:text-white uppercase tracking-widest bg-slate-900/80 transition"
        >
          <span className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-emerald-400" /> Advanced Safety, HSEEP Simulation & Client Logo Branding Settings
          </span>
          {showSafetyControls ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showSafetyControls && (
          <div className="p-4 border-t border-slate-800 space-y-4">
            <HseepToggle isSimulation={isSimulation} setIsSimulation={setIsSimulation} />
            <LogoBrandingSettings clientLogo={clientLogo} onUpdateLogo={handleUpdateLogo} />
          </div>
        )}
      </div>

      {/* CENTERED SECONDARY AUTHORIZATION WINDOW (MOBILE CELL PHONE & TABLET SIMULATOR) */}
      <div className="bg-[#131B2F]/60 border border-[#1E293B] p-6 rounded-3xl space-y-4 max-w-4xl w-full mx-auto shadow-2xl flex flex-col items-center">
        <div className="w-full flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-xs font-mono font-black uppercase text-amber-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400" /> Secondary Authorization Window (Centered Device Simulator)
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {draftAlerts.length} PENDING AUTHORIZATION(S)
          </span>
        </div>

        {draftAlerts.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 bg-slate-900/40 rounded-2xl border border-slate-800 border-dashed w-full space-y-3">
            <p className="font-mono text-slate-400 uppercase">NO ALERTS PENDING AUTHORIZATION IN QUEUE.</p>
            <button
              onClick={() => setIsComposeOpen(true)}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2 rounded-xl text-xs uppercase tracking-wider inline-flex items-center gap-1.5 shadow-lg transition"
            >
              <PlusCircle className="w-4 h-4" /> Compose New Emergency Alert
            </button>
          </div>
        ) : (
          draftAlerts.map((alert) => (
            <MobileDeviceSimulator
              key={alert.id}
              alert={alert}
              clientLogo={clientLogo}
              onAuthorize={() => handleOpenConfirmModal(alert)}
              onDelete={() => {
                if (window.confirm('Delete and discard this alert draft?')) {
                  setDraftAlerts(draftAlerts.filter((a) => a.id !== alert.id));
                  synthService.playDropletSound();
                }
              }}
            />
          ))
        )}
      </div>

      {/* SENT MESSAGES LIST VIEW */}
      <div className="bg-[#131B2F]/60 border border-[#1E293B] p-6 rounded-3xl space-y-4 max-w-4xl w-full mx-auto shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-xs font-mono font-bold uppercase text-emerald-400 flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-400" /> Sent Messages List View ({publishedAlerts.length})
          </span>
          <span className="text-[10px] font-mono text-slate-500">LIVE FEED</span>
        </div>

        {publishedAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-slate-900/40 rounded-2xl border border-slate-800 border-dashed">
            NO RECENTLY DISPATCHED PUBLIC ALERTS IN SESSION.
          </div>
        ) : (
          <div className="space-y-3">
            {publishedAlerts.map((alert) => (
              <PublishedAlertListItem key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </div>

      {/* Composition Popup Window Modal */}
      <IsoAlertFormModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSubmitDraft={handleAddDraft}
        isSimulation={isSimulation}
      />

      {/* 2-Step Steady State Confirmation Modal */}
      {confirmModalAlert && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#131B2F] border border-[#1E293B] p-6 rounded-2xl max-w-md w-full space-y-4 text-slate-100 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="text-xs font-mono font-black uppercase text-amber-400 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" /> STEADY-STATE SAFETY CONFIRMATION
              </span>
              <button
                onClick={() => setConfirmModalAlert(null)}
                className="text-slate-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-bold text-white">
                You are about to authorize a public broadcast for:
              </p>
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 font-mono text-amber-300 font-bold uppercase">
                {confirmModalAlert.hazardTitle} ({confirmModalAlert.severity})
              </div>
              <p className="text-[11px] text-slate-400">
                To confirm authorization, type <span className="text-white font-mono font-black">DISPATCH</span> below:
              </p>

              <input
                type="text"
                value={confirmInputText}
                onChange={(e) => setConfirmInputText(e.target.value.toUpperCase())}
                placeholder="Type DISPATCH to confirm"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-center font-mono font-black text-emerald-400 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setConfirmModalAlert(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-2 rounded-xl text-xs uppercase"
              >
                Cancel
              </button>
              <button
                disabled={confirmInputText !== 'DISPATCH'}
                onClick={handleExecuteLiveBroadcast}
                className={`flex-1 font-black py-2 rounded-xl text-xs uppercase tracking-wider transition ${
                  confirmInputText === 'DISPATCH'
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg'
                    : 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'
                }`}
              >
                Execute Broadcast
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
