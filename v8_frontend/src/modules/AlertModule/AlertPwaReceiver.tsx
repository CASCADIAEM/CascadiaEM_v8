// -------------------------------------------------------------
// Standalone PWA Emergency Alert Receiver Module
// -------------------------------------------------------------

import React, { useState, useEffect } from 'react';
import { Shield, Bell, Volume2, Radio, Smartphone, Check } from 'lucide-react';
import { IsoAlertCard, formatAlertTimestamp, type IsoAlertData } from './components/IsoAlertCard';
import { registerAlertServiceWorker, subscribeUserToWebPush } from './utils/SwRegistrar';
import { synthService } from '../../services/SynthService';

export const AlertPwaReceiver: React.FC = () => {
  const [pushStatus, setPushStatus] = useState<'IDLE' | 'SUBSCRIBED' | 'DENIED'>('IDLE');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Active public emergency alerts
  const [activeAlerts] = useState<IsoAlertData[]>([
    {
      id: 'alert_wildfire_001',
      authority: 'CASCADIA EMERGENCY MANAGEMENT',
      hazardTitle: 'WILDLAND FIRE EVACUATION WARNING',
      category: 'WILDFIRE',
      affectedZone: 'OKANOGAN & SKAGIT COUNTY RURAL SECTORS',
      protectiveAction: 'LEAVE IMMEDIATELY VIA ROUTE 20 WEST. DO NOT DELAY. BRING EMERGENCY GO-KIT.',
      nextUpdate: '15 MINUTES OR AS CONDITIONS CHANGE',
      severity: 'EXTREME',
      timestamp: formatAlertTimestamp(new Date()),
      isSimulation: false,
      evacuationLevel: 'LEVEL_3_GO',
    },
    {
      id: 'alert_flood_002',
      authority: 'PUGET SOUND WATCH CENTER',
      hazardTitle: 'RIVERINE FLASH FLOOD ADVISORY',
      category: 'FLOOD',
      affectedZone: 'SNOHOMISH RIVER BASIN LOWLANDS',
      protectiveAction: 'MOVE TO HIGHER GROUND. DO NOT DRIVE ACROSS FLOODED ROADS.',
      nextUpdate: '1 HOUR',
      severity: 'SEVERE',
      timestamp: formatAlertTimestamp(new Date(Date.now() - 45 * 60 * 1000)),
      isSimulation: false,
      evacuationLevel: 'LEVEL_2_SET',
    },
  ]);

  // Register PWA Service Worker on mount
  useEffect(() => {
    registerAlertServiceWorker();
  }, []);

  // Play warning sound when extreme alert is present
  useEffect(() => {
    if (soundEnabled && activeAlerts.some((a) => a.severity === 'EXTREME')) {
      synthService.playDropletSound();
    }
  }, [soundEnabled, activeAlerts]);

  // Toggle Web Push Subscription
  const handleEnablePush = async () => {
    const reg = await registerAlertServiceWorker();
    if (reg) {
      const result = await subscribeUserToWebPush(reg);
      if (result.isSubscribed) {
        setPushStatus('SUBSCRIBED');
      } else {
        setPushStatus('DENIED');
      }
    } else {
      setPushStatus('DENIED');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 md:p-8 flex flex-col items-center">
      {/* Top Header */}
      <header className="w-full max-w-2xl flex justify-between items-center border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-950/80 border border-red-800 rounded-xl text-red-400">
            <Radio className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-black uppercase text-white tracking-wider">
              PUBLIC EMERGENCY ALERT PWA
            </h1>
            <p className="text-[10px] font-mono text-slate-400">
              STANDALONE PWA • ZERO PII • DIRECT BROWSER BROADCAST
            </p>
          </div>
        </div>

        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          className={`p-2.5 rounded-xl border transition ${
            soundEnabled
              ? 'bg-amber-950/80 border-amber-700 text-amber-400'
              : 'bg-slate-900 border-slate-800 text-slate-500'
          }`}
          title="Toggle Emergency Audio Alert"
        >
          <Volume2 className="w-4 h-4" />
        </button>
      </header>

      {/* Web Push Subscription Bar */}
      <div className="w-full max-w-2xl bg-[#131B2F] border border-[#1E293B] p-4 rounded-2xl mb-6 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3 text-left">
          <Smartphone className="w-5 h-5 text-cyan-400 shrink-0" />
          <div>
            <span className="text-xs font-bold text-white block">Receive Instant Push Alerts</span>
            <span className="text-[10px] text-slate-400 block">
              No store download or personal information required.
            </span>
          </div>
        </div>

        {pushStatus === 'SUBSCRIBED' ? (
          <span className="px-3 py-1.5 rounded-xl bg-emerald-950 border border-emerald-700 text-emerald-400 text-xs font-bold flex items-center gap-1.5">
            <Check className="w-4 h-4" /> PUSH ACTIVE
          </span>
        ) : (
          <button
            onClick={handleEnablePush}
            className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition"
          >
            <Bell className="w-4 h-4" /> Enable Web Push
          </button>
        )}
      </div>

      {/* Alert Feed */}
      <main className="w-full max-w-2xl space-y-4">
        <div className="flex justify-between items-center text-xs font-mono text-slate-400 uppercase border-b border-slate-800/40 pb-2">
          <span>ACTIVE INCIDENT BROADCASTS ({activeAlerts.length})</span>
          <span className="text-emerald-400 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" /> LIVE MONITORING
          </span>
        </div>

        {activeAlerts.map((alert) => (
          <IsoAlertCard key={alert.id} alert={alert} />
        ))}
      </main>
    </div>
  );
};
