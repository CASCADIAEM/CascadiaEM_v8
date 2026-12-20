import React, { useState } from 'react';
import { Bell, CheckCircle2, Flag, ShieldAlert, AlertCircle, ArrowUpRight, ClipboardCheck, ClipboardList, BookOpen } from 'lucide-react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import { useExercise } from '../../context/ExerciseContext';
import { usePosition } from '../../context/PositionContext';
import { canPerform, getActiveOperatorSession } from '../../services/auth/rbac';
import { DEFAULT_DIAGNOSTIC_PUSH_TITLE, subscribeToWebPush } from '../../services/pwa/registerSw';
import { LOCAL_API_BASE } from '../../services/media/MediaVaultClient';
import { LogEntryComposer } from './LogEntryComposer';
import { FactVerificationQueue } from './FactVerificationQueue';

export const WatchCenterView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode } = useExercise();
  const { position, activeIncidentId } = usePosition();
  const session = getActiveOperatorSession();
  const [pushFeedback, setPushFeedback] = useState<string>('');
  const [logMode, setLogMode] = useState<'INCIDENT_LOG' | 'UNIT_LOG'>('INCIDENT_LOG');

  const activeSeatTitle = position?.title || session.assignedSeatTitle || 'Watch Officer';
  const unitPrefix = `[UNIT LOG — ${activeSeatTitle}]`;

  const incidentId =
    activeIncidentId || (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID);
  const scopedLogs = snapshot.incident_logs
    .filter((l) => l.is_exercise === exerciseFlag)
    .slice()
    .reverse();

  const unitScopedLogs = scopedLogs.filter(
    (l) => l.summary.startsWith('[UNIT LOG —') || l.source_attribution.includes(activeSeatTitle)
  );
  const displayedLogs = logMode === 'UNIT_LOG' ? unitScopedLogs : scopedLogs;

  const unconfirmedLogs = scopedLogs.filter((l) => l.verification_status === 'UNCONFIRMED');
  const verifiedCount = scopedLogs.filter((l) => l.verification_status === 'VERIFIED').length;
  const aarCount = scopedLogs.filter((l) => l.is_aar_observation === 1).length;

  const canWrite = canPerform(session.role, 'WRITE_WATCH_LOG');
  const canVerify = canPerform(session.role, 'VERIFY_WATCH_LOG');

  const handleAppendLog = (data: {
    summary: string;
    sourceAttribution: string;
    sourceType: 'Human-Verified' | 'AI-Drafted';
    isProtectedTribalData: 0 | 1;
    isAarObservation?: 0 | 1;
  }) => {
    const formattedSummary =
      logMode === 'UNIT_LOG' ? `${unitPrefix} ${data.summary}` : data.summary;
    const formattedSource =
      logMode === 'UNIT_LOG'
        ? `${activeSeatTitle} Unit Log (${data.sourceAttribution})`
        : data.sourceAttribution;

    localLedger.appendIncidentLog({
      tenant_id: localLedger.getTenantId(),
      incident_id: incidentId,
      is_exercise: exerciseFlag,
      summary: formattedSummary,
      source_attribution: formattedSource,
      source_type: data.sourceType,
      verification_status: 'UNCONFIRMED',
      verified_by: null,
      verified_at: null,
      is_aar_observation: data.isAarObservation ?? 0,
      aar_category: data.isAarObservation ? 'OPERATIONS' : null,
      is_protected_tribal_data: data.isProtectedTribalData,
      actor_id: session.actorId,
    });
  };

  const handlePromoteUnitEntryToIncident = (summary: string, source: string) => {
    const cleaned = summary.replace(/^\[UNIT LOG — [^\]]+\]\s*/, '');
    localLedger.appendIncidentLog({
      tenant_id: localLedger.getTenantId(),
      incident_id: incidentId,
      is_exercise: exerciseFlag,
      summary: `[PROMOTED FROM ${activeSeatTitle.toUpperCase()}] ${cleaned}`,
      source_attribution: source,
      source_type: 'Human-Verified',
      verification_status: canVerify ? 'VERIFIED' : 'UNCONFIRMED',
      verified_by: canVerify ? session.actorId : null,
      verified_at: canVerify ? new Date().toISOString() : null,
      is_aar_observation: 0,
      aar_category: null,
      is_protected_tribal_data: 0,
      actor_id: session.actorId,
    });
    setPushFeedback('Promoted unit log entry to the master Incident Log.');
  };

  const handleVerify = (logId: string, status: 'VERIFIED' | 'REJECTED') => {
    localLedger.updateIncidentLogVerification(
      logId,
      {
        verification_status: status,
        verified_by: session.actorId,
        verified_at: new Date().toISOString(),
      },
      session.actorId
    );
  };

  const handleToggleAar = (logId: string, current: 0 | 1) => {
    localLedger.updateIncidentLogVerification(
      logId,
      {
        is_aar_observation: current === 1 ? 0 : 1,
        aar_category: current === 1 ? null : 'Operational Coordination',
      },
      session.actorId
    );
  };

  const handleDiagnosticPush = async () => {
    try {
      const res = await fetch(`${LOCAL_API_BASE}/api/v1/push/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: DEFAULT_DIAGNOSTIC_PUSH_TITLE,
          body: 'Watch Center VAPID Web Push diagnostic drill verified.',
          is_exercise: true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { mode: string; delivered_count: number };
        setPushFeedback(`Diagnostic push sent (${data.mode}, ${data.delivered_count} subscribers).`);
      } else {
        setPushFeedback('Local management API returned an error for push test.');
      }
    } catch {
      setPushFeedback('Offline mode: push test queued locally (local API unreachable).');
    }
  };

  const handleSubscribePush = async () => {
    const res = await subscribeToWebPush(LOCAL_API_BASE, localLedger.getTenantId(), session.actorId);
    setPushFeedback(res.message);
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
            <ClipboardCheck size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
            <span>Incident Log &amp; Unit Activity Log</span>
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Maintain the master Incident Log across all EOC sections or record position-specific shift entries in your {activeSeatTitle} Unit Log.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Select Incident Log or Unit Log" className="inline-flex rounded-lg border border-[#355080] overflow-hidden">
            <button
              type="button"
              role="tab"
              aria-selected={logMode === 'INCIDENT_LOG'}
              onClick={() => setLogMode('INCIDENT_LOG')}
              className={`adaptive-control px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                logMode === 'INCIDENT_LOG'
                  ? 'bg-[#FBBF24] text-[#05070a]'
                  : 'bg-[#0b0f19] text-slate-100 hover:bg-[#162544]'
              }`}
            >
              <BookOpen size={14} aria-hidden="true" />
              <span>Incident Log ({scopedLogs.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={logMode === 'UNIT_LOG'}
              onClick={() => setLogMode('UNIT_LOG')}
              className={`adaptive-control px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer border-l border-[#355080] ${
                logMode === 'UNIT_LOG'
                  ? 'bg-[#FBBF24] text-[#05070a]'
                  : 'bg-[#0b0f19] text-slate-100 hover:bg-[#162544]'
              }`}
            >
              <ClipboardList size={14} aria-hidden="true" />
              <span>Unit Log — {activeSeatTitle} ({unitScopedLogs.length})</span>
            </button>
          </div>
          <button type="button" onClick={handleSubscribePush} className="eoc-button adaptive-control">
            <Bell size={15} aria-hidden="true" />
            <span>Enable Alerts</span>
          </button>
          <button type="button" onClick={handleDiagnosticPush} className="eoc-button adaptive-control">
            <span>Send Test Alert</span>
          </button>
        </div>
      </header>

      {pushFeedback && (
        <div role="status" aria-live="polite" className="text-xs font-mono px-3 py-2 rounded-md border border-zinc-700 bg-zinc-900 text-zinc-200">
          {pushFeedback}
        </div>
      )}

      {/* Adaptive KPI Row */}
      <div className="cem-kpi-grid">
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-300">Activity Entries</div>
          <div className="text-3xl font-extrabold text-[#f1f5f9] mt-1">{scopedLogs.length}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-300">Confirmed Facts</div>
          <div className="text-3xl font-extrabold text-emerald-300 mt-1">{verifiedCount}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-300">Awaiting Review</div>
          <div className="text-3xl font-extrabold text-[#e0a905] mt-1">{unconfirmedLogs.length}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-300">After-Action Notes</div>
          <div className="text-3xl font-extrabold text-sky-300 mt-1">{aarCount}</div>
        </div>
      </div>

      <div className="cem-split-grid">
        <div className="space-y-5">
          <LogEntryComposer onSubmit={handleAppendLog} disabled={!canWrite} />

          <section aria-labelledby="watch-ledger-heading" className="glass-card adaptive-card space-y-3">
            <h2 id="watch-ledger-heading" className="text-lg font-extrabold text-[#f1f5f9]">
              {logMode === 'UNIT_LOG'
                ? `${activeSeatTitle} Unit Log (${isExerciseMode ? 'Exercise' : 'Live'})`
                : `Master Incident Log (${isExerciseMode ? 'Exercise' : 'Live'})`}
            </h2>
            {displayedLogs.length === 0 ? (
              <p className="text-xs text-slate-300 p-4 rounded-lg bg-[#0d182e] border border-[#273b61]">
                No entries in this {logMode === 'UNIT_LOG' ? 'Unit Log' : 'Incident Log'} yet. Use the form above to add your first entry.
              </p>
            ) : (
            <ul className="space-y-3" role="list">
              {displayedLogs.map((log) => (
                <li key={log.id} className="border border-[#273b61] rounded-lg p-4 bg-[#0d182e] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <div className="flex flex-wrap items-center gap-2">
                      {log.verification_status === 'VERIFIED' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          <span>VERIFIED</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950 text-[#e0a905] border border-[#e0a905]/40 font-bold">
                          <AlertCircle size={12} aria-hidden="true" />
                          <span>[{log.verification_status}]</span>
                        </span>
                      )}

                      {log.is_aar_observation === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800 font-bold">
                          <Flag size={12} aria-hidden="true" />
                          <span>[AAR-OBSERVATION]</span>
                        </span>
                      )}

                      {log.is_protected_tribal_data === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-700 font-bold">
                          <ShieldAlert size={12} aria-hidden="true" />
                          <span>TRIBAL PROTECTED</span>
                        </span>
                      )}
                    </div>

                    <time dateTime={log.entry_timestamp} className="text-zinc-300">
                      {log.entry_timestamp}
                    </time>
                  </div>

                  <p className="text-sm text-zinc-100">{log.summary}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-300">
                    <span>
                      Source: {log.source_attribution} · Actor: {log.actor_id} · {log.source_type}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {logMode === 'UNIT_LOG' && canWrite && (
                        <button
                          type="button"
                          onClick={() => handlePromoteUnitEntryToIncident(log.summary, log.source_attribution)}
                          className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                        >
                          <ArrowUpRight size={12} aria-hidden="true" />
                          <span>Promote to Incident Log</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleAar(log.id, log.is_aar_observation)}
                        aria-pressed={log.is_aar_observation === 1}
                        className="adaptive-control px-2.5 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Flag size={12} aria-hidden="true" />
                        <span>{log.is_aar_observation === 1 ? 'Unflag AAR' : 'Flag [AAR-OBSERVATION]'}</span>
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            )}
          </section>
        </div>

        <FactVerificationQueue
          unconfirmedLogs={unconfirmedLogs}
          canVerify={canVerify}
          onVerify={handleVerify}
          onToggleAar={handleToggleAar}
        />
      </div>
    </div>
  );
};
