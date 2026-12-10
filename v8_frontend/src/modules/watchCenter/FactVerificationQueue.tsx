import React from 'react';
import { CheckCircle2, XCircle, Flag, AlertCircle } from 'lucide-react';
import type { IncidentLogRecord } from '../../db/types';

interface FactVerificationQueueProps {
  unconfirmedLogs: IncidentLogRecord[];
  canVerify: boolean;
  onVerify: (logId: string, status: 'VERIFIED' | 'REJECTED') => void;
  onToggleAar: (logId: string, current: 0 | 1) => void;
}

export const FactVerificationQueue: React.FC<FactVerificationQueueProps> = ({
  unconfirmedLogs,
  canVerify,
  onVerify,
  onToggleAar,
}) => {
  return (
    <section aria-labelledby="verification-queue-heading" className="glass-card adaptive-card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="verification-queue-heading" className="text-lg font-extrabold text-[#f1f5f9]">
          Incoming Reports Awaiting Review
        </h2>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#e0a905]/60 bg-[#e0a905]/15 text-[#e0a905] text-xs font-bold">
          <AlertCircle size={14} aria-hidden="true" />
          <span>{unconfirmedLogs.length} Pending</span>
        </span>
      </div>

      {unconfirmedLogs.length === 0 ? (
        <p className="text-sm text-slate-200 border border-[#273b61] rounded-lg p-4 bg-[#0d182e]">
          All incoming reports have been reviewed. New unconfirmed entries appear here until a Watch Officer confirms or dismisses them.
        </p>
      ) : (
        <ul className="space-y-3" role="list">
          {unconfirmedLogs.map((log) => (
            <li
              key={log.id}
              className="border border-[#273b61] rounded-lg p-4 bg-[#0d182e] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-950/70 text-[#e0a905] border border-[#e0a905]/40 font-bold">
                  <AlertCircle size={12} aria-hidden="true" />
                  <span>[UNCONFIRMED]</span>
                </span>
                <time dateTime={log.entry_timestamp} className="text-zinc-300">
                  {log.entry_timestamp}
                </time>
              </div>

              <p className="text-sm text-zinc-100 leading-relaxed">{log.summary}</p>

              <div className="text-xs text-zinc-300 font-mono">
                Source: {log.source_attribution} · {log.source_type}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canVerify && (
                  <>
                    <button
                      type="button"
                      onClick={() => onVerify(log.id, 'VERIFIED')}
                      className="adaptive-control px-3 py-1.5 rounded-md bg-emerald-950 hover:bg-emerald-900 border border-emerald-700 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>Verify Fact</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onVerify(log.id, 'REJECTED')}
                      className="adaptive-control px-3 py-1.5 rounded-md bg-red-950/80 hover:bg-red-900 border border-red-800 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle size={14} aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onToggleAar(log.id, log.is_aar_observation)}
                  aria-pressed={log.is_aar_observation === 1}
                  className={`adaptive-control px-3 py-1.5 rounded-md border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    log.is_aar_observation === 1
                      ? 'bg-[#e0a905] text-zinc-950 border-[#e0a905]'
                      : 'bg-zinc-900 text-zinc-200 border-zinc-700 hover:bg-zinc-800'
                  }`}
                >
                  <Flag size={14} aria-hidden="true" />
                  <span>[AAR-OBSERVATION]</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
