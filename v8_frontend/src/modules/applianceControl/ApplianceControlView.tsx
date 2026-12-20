import React, { useEffect, useRef, useState } from 'react';
import {
  Server,
  HardDrive,
  RefreshCw,
  GitBranch,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  FileCode2,
  X,
} from 'lucide-react';
import { LOCAL_API_BASE } from '../../services/media/MediaVaultClient';
import { requestNavigateToModule } from '../watchOfficer/watchReportDraftStore';
import { localLedger } from '../../db/localLedger';
import { useExercise } from '../../context/ExerciseContext';
import {
  canPerform,
  getActiveOperatorSession,
  performBreakGlassLogin,
} from '../../services/auth/rbac';
import type { IcsRole } from '../../db/types';

interface ApplianceStatusResponse {
  timestamp: string;
  dev_mode: boolean;
  vault_root: string;
  vault_free_gb: number;
  vault_total_gb: number;
  backup_script_present: boolean;
  docker_available: boolean;
  profiles: { meshcore: boolean; 'nomad-vault': boolean };
  services: { id: string; name: string; status: string }[];
}

interface GitStatusResponse {
  branch: string;
  commit: string;
  dirty_files: string[];
}

export const ApplianceControlView: React.FC = () => {
  const { exerciseFlag } = useExercise();
  const [session, setSession] = useState(getActiveOperatorSession);
  const [status, setStatus] = useState<ApplianceStatusResponse | null>(null);
  const [gitStatus, setGitStatus] = useState<GitStatusResponse | null>(null);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);

  // Break-glass modal state
  const breakGlassRef = useRef<HTMLDialogElement | null>(null);
  const [bgActor, setBgActor] = useState('duty.admin@cascadia-em.local');
  const [bgRole, setBgRole] = useState<IcsRole>('ADMIN');
  const [bgPass, setBgPass] = useState('');
  const [bgReason, setBgReason] = useState('');

  const isAdmin = canPerform(session.role, 'MANAGE_APPLIANCE');

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${LOCAL_API_BASE}/api/v1/appliance/status`);
      if (res.ok) {
        const data = (await res.json()) as ApplianceStatusResponse;
        setStatus(data);
        if (data.dev_mode) {
          const gitRes = await fetch(`${LOCAL_API_BASE}/api/v1/appliance/git/status`);
          if (gitRes.ok) setGitStatus((await gitRes.json()) as GitStatusResponse);
        } else {
          setGitStatus(null);
        }
      }
    } catch {
      setFeedback('Offline mode: Local Management API (:5001) unreachable. Local SQLite remains operational.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleToggleProfile = async (profile: 'meshcore' | 'nomad-vault') => {
    if (!isAdmin || !status) return;
    const nextEnabled = !status.profiles[profile];
    try {
      const res = await fetch(`${LOCAL_API_BASE}/api/v1/appliance/profiles/${profile}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (res.ok) {
        const data = (await res.json()) as { output: string };
        setFeedback(`Profile ${profile} set to ${nextEnabled ? 'ENABLED' : 'DISABLED'}: ${data.output}`);
        localLedger.appendAudit({
          tenant_id: localLedger.getTenantId(),
          is_exercise: exerciseFlag,
          event_type: 'APPLIANCE_PROFILE_TOGGLE',
          entity_table: 'tenants',
          entity_id: profile,
          actor_id: session.actorId,
          source_type: 'Human-Verified',
          before_json: JSON.stringify({ enabled: !nextEnabled }),
          after_json: JSON.stringify({ enabled: nextEnabled }),
        });
        fetchStatus();
      }
    } catch {
      setFeedback(`Could not reach appliance API to toggle ${profile}.`);
    }
  };

  const handleBackupTrigger = async () => {
    if (!isAdmin) return;
    setFeedback('Triggering NVMe backup snapshot...');
    try {
      const res = await fetch(`${LOCAL_API_BASE}/api/v1/appliance/backup`, { method: 'POST' });
      const data = (await res.json()) as { status: string; mode: string; timestamp?: string };
      setFeedback(`Backup ${data.status} via ${data.mode} (${data.timestamp || ''}).`);
      localLedger.appendAudit({
        tenant_id: localLedger.getTenantId(),
        is_exercise: exerciseFlag,
        event_type: 'BACKUP_TRIGGER',
        entity_table: 'tenants',
        entity_id: 'nvme-snapshot',
        actor_id: session.actorId,
        source_type: 'Human-Verified',
        before_json: null,
        after_json: JSON.stringify(data),
      });
    } catch {
      setFeedback('Local Management API unreachable for NVMe backup trigger.');
    }
  };

  const handleBreakGlassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await performBreakGlassLogin(bgActor, bgRole, bgPass, bgReason, exerciseFlag);
    if (!result.ok || !result.session) {
      setFeedback(result.error || 'Break-glass login failed.');
      return;
    }
    setSession(result.session);
    setBgPass('');
    setBgReason('');
    breakGlassRef.current?.close();
    setFeedback(`Break-glass session active for ${result.session.actorId} (${result.session.role}) and recorded in audit_trail.`);
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
            <Server size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
            <span>Local System &amp; Backup Controls</span>
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Check local services, run backup snapshots, turn optional field add-ons on or off, and manage offline access.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => requestNavigateToModule('network-connection-manager')}
            title="Open Network Connection Manager for WAN, PowerSync, hazard feed, and off-grid diagnostics"
            className="eoc-button adaptive-control"
          >
            <Wifi size={15} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Network Diagnostics</span>
          </button>
          <button
            type="button"
            onClick={() => requestNavigateToModule('build-handoff-log')}
            title="Open Build & Change Handoff Log with version stamps, Git commit refs, and local vault/backup fallback notes"
            className="eoc-button adaptive-control"
          >
            <FileCode2 size={15} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Build &amp; Handoff Log</span>
          </button>
          <button type="button" onClick={() => breakGlassRef.current?.showModal()} className="eoc-button adaptive-control">
            <KeyRound size={15} aria-hidden="true" />
            <span>Offline Sign-In Settings</span>
          </button>
          <button type="button" onClick={fetchStatus} disabled={loading} className="eoc-button adaptive-control">
            <RefreshCw size={15} aria-hidden="true" />
            <span>{loading ? 'Checking...' : 'Check Service Status'}</span>
          </button>
        </div>
      </header>

      {feedback && (
        <div role="status" aria-live="polite" className="text-xs font-mono px-3 py-2 rounded-md border border-zinc-700 bg-zinc-900 text-zinc-100">
          {feedback}
        </div>
      )}

      {!isAdmin && (
        <div role="alert" className="glass-card adaptive-card border-[#e0a905] text-sm text-[#e0a905]">
          ADMIN role required to toggle Docker profiles or execute NVMe backups. Current role: {session.role}.
        </div>
      )}

      <div className="cem-two-col-grid">
        <section aria-labelledby="services-health-heading" className="glass-card adaptive-card space-y-3 min-w-0">
          <h2 id="services-health-heading" className="text-lg font-extrabold text-[#f1f5f9]">
            Local Services Status
          </h2>
          {status ? (
            <ul className="space-y-2.5" role="list">
              {status.services.map((svc) => (
                <li key={svc.id} className="flex items-center justify-between border-b border-[#273b61] pb-2.5 text-sm">
                  <span className="text-slate-100 font-medium">{svc.name}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f1f5f9]">
                    {svc.status === 'ONLINE' ? (
                      <CheckCircle2 size={15} className="text-emerald-400" aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={15} className="text-[#e0a905]" aria-hidden="true" />
                    )}
                    <span>{svc.status}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-200">Start the local backend service on port 5001 to view live system health.</p>
          )}
        </section>

        <section aria-labelledby="profiles-vault-heading" className="glass-card adaptive-card space-y-4 min-w-0">
          <h2 id="profiles-vault-heading" className="text-lg font-extrabold text-[#f1f5f9]">
            Optional Field Add-Ons &amp; Local Storage
          </h2>

          <div className="space-y-2.5">
            {(['meshcore', 'nomad-vault'] as const).map((profile) => {
              const active = status?.profiles[profile] ?? false;
              const label = profile === 'meshcore' ? 'MeshCore Radio Bridge' : 'Nomad Offline Archive';
              const desc =
                profile === 'meshcore'
                  ? 'Optional off-grid mesh radio messaging relay'
                  : 'Optional offline reference archive and media sync';
              return (
                <div key={profile} className="flex items-center justify-between gap-3 border border-[#273b61] rounded-lg p-3.5 bg-[#0d182e]">
                  <div>
                    <div className="text-sm font-bold text-[#f1f5f9]">{label}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!isAdmin || !status}
                    aria-pressed={active}
                    onClick={() => handleToggleProfile(profile)}
                    className={`adaptive-control px-3.5 py-1.5 rounded-md text-xs font-bold border cursor-pointer ${
                      active ? 'bg-[#e0a905] text-[#08101f] border-[#e0a905]' : 'bg-[#162544] text-slate-100 border-[#355080]'
                    }`}
                  >
                    {active ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[#273b61] pt-3 flex flex-wrap items-center justify-between gap-3 min-w-0">
            <div className="text-xs text-slate-200 min-w-0 break-all">
              Backup &amp; Media Storage: {status?.vault_root || './local_vault'} ({status ? `${status.vault_free_gb} GB free` : 'offline'})
            </div>
            <button
              type="button"
              disabled={!isAdmin}
              onClick={handleBackupTrigger}
              className="eoc-button-primary adaptive-control"
            >
              <HardDrive size={15} aria-hidden="true" />
              <span>Run Local Backup Snapshot</span>
            </button>
          </div>
        </section>
      </div>

      {status?.dev_mode && gitStatus && (
        <section aria-labelledby="dev-git-heading" className="glass-card adaptive-card space-y-2">
          <h2 id="dev-git-heading" className="text-base font-extrabold uppercase tracking-wide text-zinc-100 flex items-center gap-2">
            <GitBranch size={18} className="text-[#e0a905]" aria-hidden="true" />
            <span>DEV_MODE Git Status</span>
          </h2>
          <p className="text-xs font-mono text-zinc-300">
            Branch: {gitStatus.branch} · Commit: {gitStatus.commit} · Changed files: {gitStatus.dirty_files.length}
          </p>
        </section>
      )}

      <dialog ref={breakGlassRef} aria-labelledby="break-glass-title">
        <form onSubmit={handleBreakGlassSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-3">
            <h1 id="break-glass-title" className="text-lg font-extrabold uppercase text-zinc-100">
              Audited Offline Break-Glass Login
            </h1>
            <button type="button" onClick={() => breakGlassRef.current?.close()} aria-label="Close break-glass dialog" className="eoc-button adaptive-control">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label htmlFor="bg-actor" className="block text-xs font-bold text-zinc-200 mb-1">Operator ID / Email</label>
              <input id="bg-actor" required value={bgActor} onChange={(e) => setBgActor(e.target.value)} className="eoc-input adaptive-control" autoFocus />
            </div>
            <div>
              <label htmlFor="bg-role" className="block text-xs font-bold text-zinc-200 mb-1">ICS Role</label>
              <select id="bg-role" value={bgRole} onChange={(e) => setBgRole(e.target.value as IcsRole)} className="eoc-input adaptive-control">
                <option value="ADMIN">ADMIN</option>
                <option value="EOC_MANAGER">EOC_MANAGER</option>
                <option value="WATCH_OFFICER">WATCH_OFFICER</option>
                <option value="FINANCE">FINANCE</option>
                <option value="PIO">PIO</option>
                <option value="FIELD_RESPONDER">FIELD_RESPONDER</option>
                <option value="LIAISON_READ_ONLY">LIAISON_READ_ONLY</option>
              </select>
            </div>
            <div>
              <label htmlFor="bg-pass" className="block text-xs font-bold text-zinc-200 mb-1">Local Break-Glass Passphrase (8+ chars)</label>
              <input id="bg-pass" type="password" required minLength={8} value={bgPass} onChange={(e) => setBgPass(e.target.value)} className="eoc-input adaptive-control" />
            </div>
            <div>
              <label htmlFor="bg-reason" className="block text-xs font-bold text-zinc-200 mb-1">Operational Justification (Logged to audit_trail)</label>
              <input id="bg-reason" required minLength={6} value={bgReason} onChange={(e) => setBgReason(e.target.value)} placeholder="e.g., WAN fiber outage during EOC activation" className="eoc-input adaptive-control" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => breakGlassRef.current?.close()} className="eoc-button adaptive-control">Cancel</button>
            <button type="submit" className="eoc-button-primary adaptive-control">Activate Audited Session</button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
