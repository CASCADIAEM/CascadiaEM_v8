import React, { useState } from 'react';
import { CanvaGlassPanel, CanvaButton } from '../../components/DesignSandbox';
import { playTacticalAlert } from './PortalDataBus';
import { ClipboardList, CheckCircle2, UserMinus } from 'lucide-react';

interface VolunteerViewProps {
  name: string;
}

export const VolunteerView: React.FC<VolunteerViewProps> = ({ name }) => {
  const [participantSearch, setParticipantSearch] = useState('');
  const [recentActions, setRecentActions] = useState<string[]>([]);

  const handleActionLog = (action: string) => {
    playTacticalAlert('single_beep');
    const time = new Date().toLocaleTimeString();
    setRecentActions(prev => [`[${time}] ${action}`, ...prev.slice(0, 4)]);
  };

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4 text-zinc-100">
      <CanvaGlassPanel className="p-4 border border-zinc-800 rounded-xl space-y-3.5 bg-zinc-950/80">
        <div className="flex justify-between items-center border-b border-zinc-900 pb-2">
          <div>
            <h2 className="text-sm font-black uppercase text-amber-500 tracking-wider">Support Volunteer Desk</h2>
            <p className="text-[10px] text-zinc-500 font-mono">STAFF: {name.toUpperCase()}</p>
          </div>
          <span className="text-[9px] px-2 py-0.5 rounded font-mono font-bold bg-green-500/10 text-green-400 border border-green-500/20">
            VOLUNTEER ON-AIR
          </span>
        </div>

        {/* Check-In / Check-Out Actions */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide block">
            Scan / Log Participant Check-In
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Enter Participant ID or Name"
              value={participantSearch}
              onChange={(e) => setParticipantSearch(e.target.value)}
              className="flex-1 bg-black border border-zinc-850 p-2.5 rounded-lg text-xs font-bold focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <CanvaButton
              onClick={() => {
                if (participantSearch.trim()) {
                  handleActionLog(`Checked In: ${participantSearch.trim()}`);
                  setParticipantSearch('');
                }
              }}
              variant="primary"
              className="py-2.5 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold uppercase rounded-lg flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 size={13} />
              Check In
            </CanvaButton>
            <CanvaButton
              onClick={() => {
                if (participantSearch.trim()) {
                  handleActionLog(`Checked Out: ${participantSearch.trim()}`);
                  setParticipantSearch('');
                }
              }}
              variant="secondary"
              className="py-2.5 bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-red-400 text-[10px] font-extrabold uppercase rounded-lg flex items-center justify-center gap-1.5"
            >
              <UserMinus size={13} />
              Check Out
            </CanvaButton>
          </div>
        </div>

        {/* Recent logs audit */}
        <div className="space-y-2 pt-2 border-t border-zinc-900">
          <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide flex items-center gap-1.5">
            <ClipboardList size={12} className="text-amber-500" />
            Recent Staging Area Logs
          </span>
          <div className="bg-black/40 border border-zinc-900 p-2.5 rounded-lg font-mono text-[10px] text-zinc-400 space-y-1.5 min-h-[100px]">
            {recentActions.length === 0 ? (
              <p className="text-zinc-600 italic">No check-in actions recorded this session.</p>
            ) : (
              recentActions.map((log, idx) => (
                <p key={idx} className="border-b border-zinc-900/60 pb-1 last:border-0">{log}</p>
              ))
            )}
          </div>
        </div>
      </CanvaGlassPanel>
    </div>
  );
};
