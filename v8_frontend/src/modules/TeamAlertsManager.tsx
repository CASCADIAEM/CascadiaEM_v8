import React, { useState } from 'react';
import { 
  Siren, 
  Radio, 
  Link, 
  Unlink, 
  Send, 
  ExternalLink, 
  Users, 
  ShieldAlert, 
  HeartHandshake, 
  Activity,
  Volume2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { dataBus } from '../services/DataBus';
import { 
  broadcastStateChange, 
  playTacticalAlert, 
  CANOE_STORAGE_KEYS 
} from './ParticipantPortal/PortalDataBus';

interface GroupSectionConfig {
  id: 'participant' | 'volunteer' | 'responder' | 'first-responder';
  name: string;
  badge: string;
  urlQuery: string;
  icon: React.ComponentType<any>;
  color: string;
  borderColor: string;
}

const FIELD_GROUPS: GroupSectionConfig[] = [
  {
    id: 'participant',
    name: 'PARTICIPANTS GROUP',
    badge: 'EXPIRING 5-DAY PASSES',
    urlQuery: '?mobile=participant',
    icon: Users,
    color: 'text-amber-500',
    borderColor: 'border-amber-500/40'
  },
  {
    id: 'volunteer',
    name: 'SUPPORT VOLUNTEERS GROUP',
    badge: 'STAGING & CHECK-IN',
    urlQuery: '?mobile=volunteer',
    icon: HeartHandshake,
    color: 'text-sky-400',
    borderColor: 'border-sky-500/40'
  },
  {
    id: 'responder',
    name: 'EVENT RESPONDERS GROUP',
    badge: 'MEDICAL / SECURITY / BOATS',
    urlQuery: '?mobile=responder',
    icon: ShieldAlert,
    color: 'text-red-500',
    borderColor: 'border-red-500/40'
  },
  {
    id: 'first-responder',
    name: 'FIRST RESPONDERS GROUP',
    badge: 'MUNICIPAL EMS / FIRE / POLICE',
    urlQuery: '?mobile=first-responder',
    icon: Activity,
    color: 'text-[#d4af37]',
    borderColor: 'border-[#d4af37]/40'
  }
];

export const TeamAlertsManager: React.FC = () => {
  const [isLinked, setIsLinked] = useState<boolean>(false);
  const [linkedMessage, setLinkedMessage] = useState<string>('');
  const [linkedSeverity, setLinkedSeverity] = useState<'none' | 'green' | 'yellow' | 'red'>('none');

  // Group-specific message inputs for decoupled mode
  const [groupMessages, setGroupMessages] = useState<Record<string, string>>({
    participant: '',
    volunteer: '',
    responder: '',
    'first-responder': ''
  });

  const [groupSeverities, setGroupSeverities] = useState<Record<string, 'none' | 'green' | 'yellow' | 'red'>>({
    participant: 'none',
    volunteer: 'none',
    responder: 'none',
    'first-responder': 'none'
  });

  const [alertLogs, setAlertLogs] = useState<Array<{ timestamp: string; group: string; message: string; severity: string }>>([]);

  const handleGlobalBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedMessage.trim()) return;

    const cleanText = linkedMessage.trim().toUpperCase();
    const alertData = {
      message: cleanText,
      severity: linkedSeverity,
      timestamp: Date.now(),
      targetGroup: 'all' as const
    };

    // Play sound based on severity level
    if (linkedSeverity === 'red') {
      playTacticalAlert('continuous_alarm');
    } else if (linkedSeverity === 'yellow') {
      playTacticalAlert('dual_siren');
    } else {
      playTacticalAlert('single_beep');
    }

    // Broadcast across state sync engine
    broadcastStateChange(CANOE_STORAGE_KEYS.ALERT, alertData);

    dataBus.broadcast({
      type: 'SYSTEM',
      origin: 'TEAM_ALERTS_GLOBAL_CONSOLE',
      severity: linkedSeverity === 'red' ? 'high' : 'medium',
      payload: { message: cleanText }
    });

    setAlertLogs(prev => [
      { timestamp: new Date().toLocaleTimeString(), group: 'ALL GROUPS (LINKED)', message: cleanText, severity: linkedSeverity },
      ...prev.slice(0, 15)
    ]);

    setLinkedMessage('');
  };

  const handleGroupBroadcast = (groupId: string, e: React.FormEvent) => {
    e.preventDefault();
    const msg = groupMessages[groupId]?.trim();
    if (!msg) return;

    const severity = groupSeverities[groupId];
    const groupName = FIELD_GROUPS.find(g => g.id === groupId)?.name || groupId;
    const cleanText = msg.toUpperCase();

    const alertData = {
      message: cleanText,
      severity,
      timestamp: Date.now(),
      targetGroup: groupId as any
    };

    if (severity === 'red') {
      playTacticalAlert('continuous_alarm');
    } else if (severity === 'yellow') {
      playTacticalAlert('dual_siren');
    } else {
      playTacticalAlert('single_beep');
    }

    broadcastStateChange(CANOE_STORAGE_KEYS.ALERT, alertData);

    dataBus.broadcast({
      type: 'SYSTEM',
      origin: `TEAM_ALERTS_${groupId.toUpperCase()}`,
      severity: severity === 'red' ? 'high' : 'medium',
      payload: { message: alertData.message }
    });

    setAlertLogs(prev => [
      { timestamp: new Date().toLocaleTimeString(), group: groupName, message: msg, severity },
      ...prev.slice(0, 15)
    ]);

    setGroupMessages(prev => ({ ...prev, [groupId]: '' }));
  };

  return (
    <div className="p-4 sm:p-6 bg-[#050505] min-h-screen text-zinc-100 font-sans space-y-6">
      
      {/* Top Banner Header */}
      <div className="bg-[#0c0c0e] border-2 border-zinc-800 rounded-xl p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#d4af37]/10 text-[#d4af37] border border-[#d4af37]/30 rounded-lg">
              <Siren size={22} />
            </div>
            <h1 className="text-xl font-black uppercase text-zinc-100 tracking-wider">
              TEAM ALERTS & FIELD BROADCAST CONSOLE
            </h1>
          </div>
          <p className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wide">
            Internal WebSockets & App State Broadcast Engine (Decoupled from SMS Message Center)
          </p>
        </div>

        {/* Master Linking Switch */}
        <button
          onClick={() => setIsLinked(!isLinked)}
          className={`px-4 py-2.5 rounded-lg border-2 font-mono text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all active:scale-95 ${
            isLinked
              ? 'bg-[#d4af37]/20 border-[#d4af37] text-[#d4af37] shadow-[0_0_20px_rgba(212,175,55,0.3)]'
              : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500'
          }`}
        >
          {isLinked ? <Link size={16} /> : <Unlink size={16} />}
          {isLinked ? 'LINKED (GLOBAL BROADCAST)' : 'DECOUPLED (TARGETED BROADCAST)'}
        </button>
      </div>

      {/* Linked Mode Master Broadcast Form */}
      {isLinked && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#121215] border-2 border-[#d4af37] rounded-xl p-5 space-y-3 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-[#d4af37] tracking-widest flex items-center gap-2">
              <Radio size={16} className="animate-pulse" />
              GLOBAL BROADCAST — ALL 4 FIELD GROUPS LINKED
            </span>
            <span className="text-[10px] font-mono text-zinc-400 uppercase font-bold">
              Simultaneous 4-Way Transmission
            </span>
          </div>

          <form onSubmit={handleGlobalBroadcast} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={linkedMessage}
              onChange={(e) => setLinkedMessage(e.target.value)}
              placeholder="ENTER GLOBAL ALERT MESSAGE FOR ALL FIELD GROUPS..."
              className="flex-1 px-4 py-2.5 bg-[#050505] border-2 border-zinc-700 rounded-lg text-xs font-mono text-zinc-100 focus:outline-none focus:border-[#d4af37] placeholder:text-zinc-600 uppercase"
            />
            
            <select
              value={linkedSeverity}
              onChange={(e) => setLinkedSeverity(e.target.value as any)}
              className="px-3 py-2.5 bg-[#050505] border-2 border-zinc-700 rounded-lg text-xs font-mono font-bold text-zinc-200 focus:outline-none"
            >
              <option value="none">GREEN (STEADY STATE / TEST)</option>
              <option value="yellow">YELLOW (FIELD ADVISORY)</option>
              <option value="red">RED (CRITICAL EMERGENCY)</option>
            </select>

            <button
              type="submit"
              className="px-5 py-2.5 bg-[#d4af37] hover:bg-[#c4a027] text-black font-black text-xs uppercase tracking-widest rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0"
            >
              <Send size={14} />
              BROADCAST TO ALL GROUPS
            </button>
          </form>
        </motion.div>
      )}

      {/* 4 Group Sections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {FIELD_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <div 
              key={group.id} 
              className={`bg-[#0c0c0e] border-2 ${group.borderColor} rounded-xl p-5 space-y-4 shadow-lg flex flex-col justify-between`}
            >
              {/* Group Section Header */}
              <div className="space-y-2 border-b border-zinc-800 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon size={18} className={group.color} />
                    <h2 className="text-sm font-black uppercase text-zinc-100 tracking-wider">
                      {group.name}
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 text-[9px] font-mono font-bold text-zinc-400 rounded uppercase">
                    {group.badge}
                  </span>
                </div>

                {/* Direct Testing URL Link */}
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 pt-1">
                  <span>TESTING ACCESS URL:</span>
                  <a 
                    href={group.urlQuery}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#d4af37] hover:underline font-bold flex items-center gap-1"
                  >
                    <span>{group.urlQuery}</span>
                    <ExternalLink size={10} />
                  </a>
                </div>
              </div>

              {/* Decoupled Broadcast Form */}
              <form onSubmit={(e) => handleGroupBroadcast(group.id, e)} className="space-y-3">
                <div className="space-y-1 text-left">
                  <label className="block text-[10px] font-mono font-black uppercase text-zinc-400 tracking-wider">
                    {isLinked ? 'Linked Mode (Disabled per-group input)' : `Targeted Broadcast Message (${group.id.toUpperCase()})`}
                  </label>
                  <textarea
                    disabled={isLinked}
                    rows={2}
                    value={groupMessages[group.id] || ''}
                    onChange={(e) => setGroupMessages({ ...groupMessages, [group.id]: e.target.value })}
                    placeholder={isLinked ? 'Unlink Master Switch above for group messaging...' : `Type unique alert for ${group.name}...`}
                    className="w-full p-2.5 bg-[#121215] border-2 border-zinc-800 rounded-lg text-xs font-mono text-zinc-100 focus:outline-none focus:border-[#d4af37] disabled:opacity-50 disabled:cursor-not-allowed placeholder:text-zinc-600 uppercase"
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <select
                    disabled={isLinked}
                    value={groupSeverities[group.id]}
                    onChange={(e) => setGroupSeverities({ ...groupSeverities, [group.id]: e.target.value as any })}
                    className="px-2.5 py-1.5 bg-[#121215] border border-zinc-800 rounded text-[10px] font-mono font-bold text-zinc-300 focus:outline-none disabled:opacity-50"
                  >
                    <option value="none">GREEN (STEADY STATE / TEST)</option>
                    <option value="yellow">YELLOW (FIELD ADVISORY)</option>
                    <option value="red">RED (CRITICAL EMERGENCY)</option>
                  </select>

                  <button
                    type="submit"
                    disabled={isLinked}
                    className={`px-3 py-1.5 rounded border text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      isLinked
                        ? 'bg-zinc-900 text-zinc-600 border-zinc-800 cursor-not-allowed'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-[#d4af37] border-[#d4af37]/50 active:scale-95 cursor-pointer'
                    }`}
                  >
                    <Send size={12} />
                    Send Group Alert
                  </button>
                </div>
              </form>
            </div>
          );
        })}
      </div>

      {/* Broadcast History Log */}
      <div className="bg-[#0c0c0e] border-2 border-zinc-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
          <span className="text-xs font-mono font-black uppercase text-zinc-300 tracking-wider flex items-center gap-2">
            <Volume2 size={14} className="text-[#d4af37]" />
            APP BROADCAST TRANSMISSION LOG (RECENT)
          </span>
          <span className="text-[10px] font-mono text-zinc-500 uppercase font-bold">
            Internal WebSockets Engine
          </span>
        </div>

        <div className="max-h-40 overflow-y-auto space-y-2 font-mono text-[11px]">
          {alertLogs.length === 0 ? (
            <div className="text-zinc-600 text-center py-4 uppercase font-bold">
              No recent app broadcasts logged in this session.
            </div>
          ) : (
            alertLogs.map((log, idx) => (
              <div 
                key={idx} 
                className="p-2 bg-[#121215] border border-zinc-800 rounded flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-zinc-500 text-[10px]">{log.timestamp}</span>
                  <span className="px-1.5 py-0.5 bg-zinc-900 text-amber-500 border border-amber-500/30 text-[9px] font-bold rounded">
                    {log.group}
                  </span>
                  <span className="text-zinc-200 uppercase font-bold">{log.message}</span>
                </div>
                <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                  log.severity === 'red' ? 'bg-red-950 text-red-400 border border-red-800' : 'bg-amber-950 text-amber-400 border border-amber-800'
                }`}>
                  {log.severity}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
export default TeamAlertsManager;
