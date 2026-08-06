import React, { useState, useEffect } from 'react';
import { CanvaGlassPanel, CanvaButton } from '../../components/DesignSandbox';
import { playTacticalAlert, CANOE_STORAGE_KEYS, type GlobalAlert } from './PortalDataBus';
import { ClipboardList, CheckCircle2, UserMinus, AlertTriangle, Activity, HeartHandshake } from 'lucide-react';

interface VolunteerViewProps {
  name: string;
}

export const VolunteerView: React.FC<VolunteerViewProps> = ({ name }) => {
  const [participantSearch, setParticipantSearch] = useState('');
  const [recentActions, setRecentActions] = useState<string[]>([]);
  const [globalAlert, setGlobalAlert] = useState<GlobalAlert>({ message: '', severity: 'none', timestamp: 0 });

  useEffect(() => {
    const syncState = (e: StorageEvent | CustomEvent) => {
      let key = '';
      let data: any = null;
      if (e instanceof StorageEvent) {
        key = e.key || '';
        if (e.newValue) {
          try { data = JSON.parse(e.newValue); } catch {}
        }
      } else {
        key = e.detail?.key;
        data = e.detail?.data;
      }

      if (key === CANOE_STORAGE_KEYS.ALERT && data) {
        if (data.targetGroup && data.targetGroup !== 'all' && data.targetGroup !== 'volunteer') {
          return;
        }
        setGlobalAlert(data);
        if (data.severity !== 'none') {
          playTacticalAlert(data.severity === 'red' ? 'dual_siren' : 'single_beep');
        }
      }
    };

    window.addEventListener('storage', syncState);
    window.addEventListener('cem_state_sync' as any, syncState);
    return () => {
      window.removeEventListener('storage', syncState);
      window.removeEventListener('cem_state_sync' as any, syncState);
    };
  }, []);

  const handleActionLog = (action: string) => {
    playTacticalAlert('single_beep');
    const time = new Date().toLocaleTimeString();
    setRecentActions(prev => [`[${time}] ${action}`, ...prev.slice(0, 5)]);
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col p-5 select-none font-sans gap-5">
      
      {/* Top Device Bar */}
      <div className="flex flex-col gap-3 border-b-2 border-zinc-950 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-sky-400 animate-pulse" />
            <span className="text-xs md:text-sm font-black uppercase tracking-widest text-zinc-300">
              SUPPORT VOLUNTEER DESK
            </span>
          </div>
          <span className="text-xs font-black text-sky-400 uppercase tracking-widest border border-sky-500/30 px-2 py-0.5 rounded bg-sky-950/30">
            VOLUNTEER ON-AIR
          </span>
        </div>
        {/* At-a-glance Staff Registration display */}
        <div className="bg-zinc-950 border-2 border-zinc-900 p-4 rounded-xl flex items-center justify-between">
          <span className="text-zinc-400 text-xs md:text-sm font-black uppercase tracking-wider">ACTIVE VOLUNTEER STAFF</span>
          <span className="text-amber-400 font-black text-lg md:text-2xl uppercase tracking-widest font-mono">{name}</span>
        </div>
      </div>

      {/* Global Broadcast Alert Banner */}
      {globalAlert.message && (
        <div className={`p-4 border-2 rounded-2xl flex items-center gap-4 ${
          globalAlert.severity === 'red' 
            ? 'bg-red-950/80 border-red-500 text-red-100' 
            : globalAlert.severity === 'yellow'
            ? 'bg-amber-950/80 border-amber-500 text-amber-100'
            : 'bg-emerald-950/40 border-emerald-500/50 text-emerald-100'
        }`}>
          <AlertTriangle className={`h-8 w-8 shrink-0 ${
            globalAlert.severity === 'red' ? 'text-red-400 animate-pulse' : globalAlert.severity === 'yellow' ? 'text-amber-400' : 'text-emerald-400'
          }`} />
          <div className="flex-1">
            <span className="text-[10px] font-black uppercase tracking-widest block opacity-80 mb-0.5">
              {globalAlert.severity === 'red' ? 'RED CRITICAL EMERGENCY' : globalAlert.severity === 'yellow' ? 'YELLOW FIELD ADVISORY' : 'GREEN STEADY STATE BROADCAST'}
            </span>
            <span className="text-base md:text-2xl font-black font-mono block">
              {globalAlert.message.replace(/^\[[^\]]+\]\s*/, '')}
            </span>
          </div>
        </div>
      )}

      {/* Main Action Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 flex-1">
        
        {/* Participant Check-In / Check-Out Console */}
        <CanvaGlassPanel className="p-5 border-2 border-zinc-900 rounded-2xl space-y-4 bg-zinc-950/60 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-xs md:text-sm font-black uppercase tracking-wider text-amber-500 flex items-center gap-2 border-b border-zinc-900 pb-2">
              <HeartHandshake size={18} />
              Participant Check-In & Check-Out Desk
            </h3>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide block">
                Scan or Enter Participant ID / Call Sign
              </label>
              <input
                type="text"
                placeholder="e.g. Participant 101"
                value={participantSearch}
                onChange={(e) => setParticipantSearch(e.target.value)}
                className="w-full bg-black border-2 border-zinc-850 p-3 rounded-xl text-xs md:text-sm font-bold text-white focus:border-amber-500 focus:outline-none placeholder:text-zinc-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <CanvaButton
                onClick={() => {
                  if (participantSearch.trim()) {
                    handleActionLog(`Checked In: ${participantSearch.trim()}`);
                    setParticipantSearch('');
                  }
                }}
                variant="primary"
                className="py-3 bg-emerald-500/10 border-2 border-emerald-500/40 hover:bg-emerald-500/20 text-emerald-400 text-xs font-black uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
              >
                <CheckCircle2 size={16} />
                Log Check In
              </CanvaButton>

              <CanvaButton
                onClick={() => {
                  if (participantSearch.trim()) {
                    handleActionLog(`Checked Out: ${participantSearch.trim()}`);
                    setParticipantSearch('');
                  }
                }}
                variant="secondary"
                className="py-3 bg-red-500/10 border-2 border-red-500/40 hover:bg-red-500/20 text-red-400 text-xs font-black uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
              >
                <UserMinus size={16} />
                Log Check Out
              </CanvaButton>
            </div>
          </div>

          <div className="text-[10px] font-mono text-zinc-500 border-t border-zinc-900 pt-3">
            STATUS: Connected to Staging Area Database
          </div>
        </CanvaGlassPanel>

        {/* Audit Log Panel */}
        <div className="p-5 border-2 border-zinc-900 rounded-2xl bg-zinc-950/60 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <h3 className="text-xs md:text-sm font-black uppercase tracking-wider text-zinc-300 flex items-center gap-2 border-b border-zinc-900 pb-2">
              <ClipboardList size={18} className="text-amber-500" />
              Recent Staging Area Audit Log
            </h3>
            
            <div className="bg-black border-2 border-zinc-900 p-3 rounded-xl font-mono text-xs text-zinc-300 space-y-2 min-h-[140px]">
              {recentActions.length === 0 ? (
                <div className="text-zinc-600 italic text-center py-6">
                  No check-in / check-out actions recorded in this session.
                </div>
              ) : (
                recentActions.map((log, idx) => (
                  <div key={idx} className="border-b border-zinc-900 pb-1.5 last:border-0 flex items-center justify-between">
                    <span>{log}</span>
                    <span className="text-[9px] text-emerald-400 font-bold uppercase">RECORDED</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="text-[10px] font-mono text-zinc-500 border-t border-zinc-900 pt-2 text-right">
            LOCAL DESK LOGS: SYNCED
          </div>
        </div>
      </div>
    </div>
  );
};
export default VolunteerView;
