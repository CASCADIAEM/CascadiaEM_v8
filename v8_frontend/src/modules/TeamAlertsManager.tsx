import React, { useState, useEffect, useCallback } from 'react';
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
  Volume2,
  ClipboardList,
  RotateCcw,
  Download,
  User,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { dataBus } from '../services/DataBus';
import { 
  broadcastStateChange, 
  playTacticalAlert, 
  CANOE_STORAGE_KEYS 
} from './ParticipantPortal/PortalDataBus';
import { db } from '../services/Firebase';
import { collection, addDoc, onSnapshot, query, orderBy, updateDoc, doc } from 'firebase/firestore';

/* ================================================================
   TYPES
   ================================================================ */

interface GroupSectionConfig {
  id: 'participant' | 'volunteer' | 'responder' | 'first-responder';
  name: string;
  badge: string;
  urlQuery: string;
  icon: React.ComponentType<any>;
  color: string;
  borderColor: string;
}

export interface AlertAuditEntry {
  id?: string;                            // Firestore document ID (assigned after write)
  localId: string;                        // Client-side UUID for dedup
  timestamp: string;                      // ISO 8601 string
  displayTime: string;                    // Human-readable HH:MM:SS
  sender: string;                         // Operator email from session
  mode: 'GLOBAL' | 'TARGETED';
  groups: string[];                       // Which groups received this alert
  message: string;
  severity: 'none' | 'green' | 'yellow' | 'red';
  status: 'SENT' | 'RECALLED';
}

/* ================================================================
   CONSTANTS
   ================================================================ */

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
    color: 'text-[#e0a905]',
    borderColor: 'border-[#e0a905]/40'
  }
];

const AUDIT_COLLECTION = 'alert_audit_log';

/* ================================================================
   HELPERS
   ================================================================ */

function generateLocalId(): string {
  return `ALT-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function getSeverityStyle(severity: string, status?: string): { bg: string; text: string; border: string; label: string } {
  if (status === 'RECALLED') return { bg: 'bg-zinc-900', text: 'text-zinc-500', border: 'border-zinc-700', label: 'RECALLED' };
  switch (severity) {
    case 'red':    return { bg: 'bg-red-950/80',    text: 'text-red-400',    border: 'border-red-800',    label: 'RED — CRITICAL' };
    case 'yellow': return { bg: 'bg-amber-950/80',  text: 'text-amber-400',  border: 'border-amber-700',  label: 'YELLOW — ADVISORY' };
    default:       return { bg: 'bg-emerald-950/80',text: 'text-emerald-400',border: 'border-emerald-800',label: 'GREEN — STEADY STATE' };
  }
}

function exportAuditLogToCSV(entries: AlertAuditEntry[]): void {
  const headers = ['Alert ID', 'Timestamp', 'Sender', 'Mode', 'Groups', 'Severity', 'Status', 'Message'];
  const rows = entries.map(e => [
    e.localId,
    e.timestamp,
    e.sender,
    e.mode,
    e.groups.join(' | '),
    e.severity.toUpperCase(),
    e.status,
    `"${e.message.replace(/"/g, '""')}"`
  ]);
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cascadia_em_alert_audit_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ================================================================
   COMPONENT
   ================================================================ */

export const TeamAlertsManager: React.FC = () => {

  // Sender identity from session
  const senderEmail = localStorage.getItem('cascadia_user_email') || 'operator@cascadia-em.com';

  // Linking state
  const [isLinked, setIsLinked] = useState<boolean>(false);
  const [linkedMessage, setLinkedMessage] = useState<string>('');
  const [linkedSeverity, setLinkedSeverity] = useState<'none' | 'green' | 'yellow' | 'red'>('none');

  // Per-group inputs for decoupled mode
  const [groupMessages, setGroupMessages] = useState<Record<string, string>>({
    participant: '', volunteer: '', responder: '', 'first-responder': ''
  });
  const [groupSeverities, setGroupSeverities] = useState<Record<string, 'none' | 'green' | 'yellow' | 'red'>>({
    participant: 'none', volunteer: 'none', responder: 'none', 'first-responder': 'none'
  });

  // Audit log — loaded from Firestore persistent cache, keyed by localId
  const [auditLog, setAuditLog] = useState<AlertAuditEntry[]>([]);
  const [isSending, setIsSending] = useState<boolean>(false);

  /* ----------------------------------------------------------------
     Load audit log from Firestore persistent cache on mount
     ---------------------------------------------------------------- */
  useEffect(() => {
    const q = query(collection(db, AUDIT_COLLECTION), orderBy('timestamp', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const entries: AlertAuditEntry[] = [];
        snap.forEach(d => entries.push({ id: d.id, ...d.data() } as AlertAuditEntry));
        setAuditLog(entries.slice(0, 50)); // keep last 50 in UI
      },
      (err) => console.error('🚨 [AUDIT LOG]: Firestore read failed', err)
    );
    return () => unsub();
  }, []);

  /* ----------------------------------------------------------------
     Write alert to Firestore audit collection
     ---------------------------------------------------------------- */
  const writeAuditEntry = useCallback(async (entry: Omit<AlertAuditEntry, 'id'>): Promise<void> => {
    try {
      await addDoc(collection(db, AUDIT_COLLECTION), entry);
    } catch (err) {
      console.error('🚨 [AUDIT LOG]: Failed to write entry', err);
      // Fallback: keep in local state even if Firestore write fails
      setAuditLog(prev => [entry as AlertAuditEntry, ...prev].slice(0, 50));
    }
  }, []);

  /* ----------------------------------------------------------------
     Recall a sent alert (marks it as RECALLED in Firestore)
     ---------------------------------------------------------------- */
  const handleRecall = useCallback(async (entry: AlertAuditEntry) => {
    if (!entry.id) return;
    try {
      await updateDoc(doc(db, AUDIT_COLLECTION, entry.id), { status: 'RECALLED' });
    } catch (err) {
      console.error('🚨 [AUDIT LOG]: Recall failed', err);
      // Optimistic UI update
      setAuditLog(prev => prev.map(e => e.localId === entry.localId ? { ...e, status: 'RECALLED' } : e));
    }
  }, []);

  /* ----------------------------------------------------------------
     Shared broadcast logic
     ---------------------------------------------------------------- */
  const executeBroadcast = useCallback(async (
    message: string,
    severity: 'none' | 'green' | 'yellow' | 'red',
    groups: string[],
    mode: 'GLOBAL' | 'TARGETED',
    targetGroup?: string
  ) => {
    const now = new Date();
    const entry: Omit<AlertAuditEntry, 'id'> = {
      localId: generateLocalId(),
      timestamp: now.toISOString(),
      displayTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
      sender: senderEmail,
      mode,
      groups,
      message,
      severity,
      status: 'SENT'
    };

    // Audio
    if (severity === 'red') {
      playTacticalAlert('continuous_alarm');
    } else if (severity === 'yellow') {
      playTacticalAlert('dual_siren');
    } else {
      playTacticalAlert('single_beep');
    }

    // State broadcast
    broadcastStateChange(CANOE_STORAGE_KEYS.ALERT, {
      message,
      severity,
      timestamp: Date.now(),
      targetGroup: (targetGroup || 'all') as any
    });

    // DataBus broadcast
    dataBus.broadcast({
      type: 'SYSTEM',
      origin: mode === 'GLOBAL' ? 'TEAM_ALERTS_GLOBAL_CONSOLE' : `TEAM_ALERTS_${(targetGroup || '').toUpperCase()}`,
      severity: severity === 'red' ? 'high' : 'medium',
      payload: { message }
    });

    // Persist to Firestore audit log
    await writeAuditEntry(entry);
  }, [senderEmail, writeAuditEntry]);

  /* ----------------------------------------------------------------
     Global broadcast handler
     ---------------------------------------------------------------- */
  const handleGlobalBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedMessage.trim() || isSending) return;
    setIsSending(true);
    const clean = linkedMessage.trim().toUpperCase();
    await executeBroadcast(clean, linkedSeverity, ['ALL GROUPS'], 'GLOBAL');
    setLinkedMessage('');
    setIsSending(false);
  };

  /* ----------------------------------------------------------------
     Targeted group broadcast handler
     ---------------------------------------------------------------- */
  const handleGroupBroadcast = async (groupId: string, e: React.FormEvent) => {
    e.preventDefault();
    const msg = groupMessages[groupId]?.trim();
    if (!msg || isSending) return;
    setIsSending(true);
    const groupName = FIELD_GROUPS.find(g => g.id === groupId)?.name || groupId;
    const severity = groupSeverities[groupId];
    const clean = msg.toUpperCase();
    await executeBroadcast(clean, severity, [groupName], 'TARGETED', groupId);
    setGroupMessages(prev => ({ ...prev, [groupId]: '' }));
    setIsSending(false);
  };

  /* ================================================================
     RENDER
     ================================================================ */
  return (
    <div className="p-4 sm:p-6 bg-[#050505] min-h-screen text-zinc-100 font-sans space-y-6">

      {/* ── TOP HEADER BANNER ─────────────────────────────────────── */}
      <div className="bg-[#0c0c0e] border-2 border-zinc-800 rounded-xl p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg" style={{ background: 'var(--cem-gold-subtle)', color: 'var(--cem-gold)', border: '1px solid rgba(224,169,5,0.3)' }}>
              <Siren size={22} />
            </div>
            <h1 className="text-xl font-black uppercase text-zinc-100 tracking-wider">
              TEAM ALERTS & FIELD BROADCAST CONSOLE
            </h1>
          </div>
          <p className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wide">
            Internal WebSockets & App State Broadcast Engine — All transmissions are logged to the Audit Trail
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Operator identity badge */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg">
            <User size={12} className="text-zinc-500" />
            <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase">{senderEmail}</span>
          </div>

          {/* Master Linking Switch */}
          <button
            onClick={() => setIsLinked(!isLinked)}
            className={`px-4 py-2.5 rounded-lg border-2 font-mono text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all active:scale-95 ${
              isLinked ? 'shadow-[0_0_20px_rgba(224,169,5,0.3)]' : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500'
            }`}
            style={isLinked ? { background: 'var(--cem-gold-subtle)', borderColor: 'var(--cem-gold)', color: 'var(--cem-gold)' } : {}}
          >
            {isLinked ? <Link size={16} /> : <Unlink size={16} />}
            {isLinked ? 'LINKED (GLOBAL BROADCAST)' : 'DECOUPLED (TARGETED BROADCAST)'}
          </button>
        </div>
      </div>

      {/* ── LINKED GLOBAL BROADCAST FORM ──────────────────────────── */}
      <AnimatePresence>
        {isLinked && (
          <motion.div
            key="linked-form"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-[#121215] rounded-xl p-5 space-y-3 shadow-lg"
            style={{ border: '2px solid var(--cem-gold)' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest flex items-center gap-2" style={{ color: 'var(--cem-gold)' }}>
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
                className="flex-1 px-4 py-2.5 bg-[#050505] border-2 border-zinc-700 rounded-lg text-xs font-mono text-zinc-100 focus:outline-none placeholder:text-zinc-600 uppercase transition-colors"
                onFocus={e => (e.target.style.borderColor = 'var(--cem-gold)')}
                onBlur={e => (e.target.style.borderColor = '')}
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
                disabled={isSending || !linkedMessage.trim()}
                className="px-5 py-2.5 text-black font-black text-xs uppercase tracking-widest rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: 'var(--cem-gold)' }}
                onMouseEnter={e => { if (!isSending) (e.currentTarget.style.background = 'var(--cem-gold-dim)'); }}
                onMouseLeave={e => (e.currentTarget.style.background = 'var(--cem-gold)')}
              >
                <Send size={14} />
                BROADCAST TO ALL GROUPS
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── 4-GROUP TARGETED BROADCAST GRID ───────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {FIELD_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <div
              key={group.id}
              className={`bg-[#0c0c0e] border-2 ${group.borderColor} rounded-xl p-5 space-y-4 shadow-lg flex flex-col justify-between`}
            >
              {/* Group Header */}
              <div className="space-y-2 border-b border-zinc-800 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon size={18} className={group.color} />
                    <h2 className="text-sm font-black uppercase text-zinc-100 tracking-wider">{group.name}</h2>
                  </div>
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 text-[9px] font-mono font-bold text-zinc-400 rounded uppercase">
                    {group.badge}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 pt-1">
                  <span>TESTING ACCESS URL:</span>
                  <a
                    href={group.urlQuery}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline font-bold flex items-center gap-1"
                    style={{ color: 'var(--cem-gold)' }}
                  >
                    <span>{group.urlQuery}</span>
                    <ExternalLink size={10} />
                  </a>
                </div>
              </div>

              {/* Broadcast Form */}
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
                    className="w-full p-2.5 bg-[#121215] border-2 border-zinc-800 rounded-lg text-xs font-mono text-zinc-100 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed placeholder:text-zinc-600 uppercase transition-colors"
                    onFocus={e => { if (!isLinked) e.target.style.borderColor = 'var(--cem-gold)'; }}
                    onBlur={e => (e.target.style.borderColor = '')}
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
                    disabled={isLinked || isSending}
                    className={`px-3 py-1.5 rounded border text-[10px] font-mono font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      isLinked
                        ? 'bg-zinc-900 text-zinc-600 border-zinc-800 cursor-not-allowed'
                        : 'bg-zinc-900 hover:bg-zinc-800 border-[#e0a905]/50 active:scale-95 cursor-pointer text-[#e0a905]'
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

      {/* ── ALERT AUDIT TRAIL ─────────────────────────────────────── */}
      <div className="bg-[#0c0c0e] border-2 border-zinc-800 rounded-xl p-5 space-y-4">

        {/* Audit Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <ClipboardList size={16} style={{ color: 'var(--cem-gold)' }} />
            <span className="text-xs font-mono font-black uppercase text-zinc-100 tracking-wider">
              ALERT AUDIT TRAIL
            </span>
            {auditLog.length > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-black" style={{ background: 'var(--cem-gold-subtle)', color: 'var(--cem-gold)', border: '1px solid rgba(224,169,5,0.3)' }}>
                {auditLog.length} LOGGED
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-zinc-500 uppercase font-bold hidden sm:block">
              Persisted · Session-Safe · Exportable
            </span>
            {auditLog.length > 0 && (
              <button
                onClick={() => exportAuditLogToCSV(auditLog)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 rounded text-[10px] font-mono font-black uppercase tracking-wide transition-all active:scale-95 cursor-pointer"
                title="Export audit log to CSV"
              >
                <Download size={11} />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {/* Audit Log Entries */}
        <div className="max-h-64 overflow-y-auto space-y-2 custom-scroll">
          {auditLog.length === 0 ? (
            <div className="text-zinc-600 text-center py-8 uppercase font-mono font-bold text-xs flex flex-col items-center gap-2">
              <Volume2 size={20} className="text-zinc-700" />
              No alerts transmitted this session. Audit trail will populate here.
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {auditLog.map((entry) => {
                const sev = getSeverityStyle(entry.severity, entry.status);
                return (
                  <motion.div
                    key={entry.localId}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-3 rounded-lg border ${sev.border} ${sev.bg} flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
                  >
                    {/* Left: content */}
                    <div className="flex flex-col gap-1 min-w-0">
                      {/* ID + Time + Sender row */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[9px] font-mono font-bold text-zinc-500 uppercase">{entry.localId}</span>
                        <span className="text-zinc-700">·</span>
                        <span className="flex items-center gap-1 text-[10px] font-mono text-zinc-500">
                          <Clock size={9} />
                          {entry.displayTime}
                        </span>
                        <span className="text-zinc-700">·</span>
                        <span className="flex items-center gap-1 text-[10px] font-mono text-zinc-400">
                          <User size={9} />
                          {entry.sender}
                        </span>
                      </div>
                      {/* Mode + Groups row */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 text-[9px] font-mono font-bold text-zinc-400 rounded uppercase">
                          {entry.mode}
                        </span>
                        {entry.groups.map(g => (
                          <span key={g} className="px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 text-[9px] font-mono font-bold text-zinc-300 rounded uppercase">
                            {g}
                          </span>
                        ))}
                      </div>
                      {/* Message */}
                      <p className={`text-xs font-mono font-bold uppercase ${entry.status === 'RECALLED' ? 'line-through text-zinc-600' : sev.text}`}>
                        {entry.message}
                      </p>
                    </div>

                    {/* Right: severity badge + recall */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[9px] font-bold uppercase px-2 py-1 rounded border ${sev.border} ${sev.bg} ${sev.text} whitespace-nowrap`}>
                        {sev.label}
                      </span>
                      {entry.status === 'SENT' && (
                        <button
                          onClick={() => handleRecall(entry)}
                          className="flex items-center gap-1 px-2 py-1 bg-zinc-900 hover:bg-red-950/60 border border-zinc-700 hover:border-red-800/60 text-zinc-500 hover:text-red-400 rounded text-[9px] font-mono font-black uppercase tracking-wider transition-all active:scale-95 cursor-pointer"
                          title="Mark as RECALLED"
                        >
                          <RotateCcw size={9} />
                          RECALL
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      </div>

    </div>
  );
};

export default TeamAlertsManager;
