import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  HardDrive,
  Info,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import { useExercise } from '../../context/ExerciseContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { LOCAL_API_BASE } from '../../services/media/MediaVaultClient';
import { subscribeEocBroadcast } from '../GisModule/utils/eocBroadcastChannel';
import { requestNavigateToModule } from '../watchOfficer/watchReportDraftStore';
import {
  appendHandoffEntry,
  createBaselineHandoffState,
  formatHandoffLogMarkdown,
  HANDOFF_CATEGORY_META,
  loadHandoffLogState,
  removeHandoffEntry,
  saveHandoffLogState,
  type BuildHandoffState,
  type HandoffCategory,
} from './handoffLogStore';

interface LocalGitSnapshot {
  branch: string;
  commit: string;
  dirty_files: string[];
}

interface LocalVaultSnapshot {
  vault_root: string;
  vault_free_gb: number;
  vault_total_gb: number;
  backup_script_present: boolean;
  timestamp: string;
}

function renderCategoryIcon(category: HandoffCategory) {
  if (category === 'CHANGE') return <Sparkles size={13} aria-hidden="true" />;
  if (category === 'CORRECTION') return <Wrench size={13} aria-hidden="true" />;
  if (category === 'NEXT_IN_DEV') return <ClipboardCheck size={13} aria-hidden="true" />;
  return <Archive size={13} aria-hidden="true" />;
}

function getCategoryBadgeClass(category: HandoffCategory): string {
  if (category === 'CHANGE') return 'cem-teams-status cem-teams-status--active';
  if (category === 'CORRECTION') return 'cem-teams-status cem-teams-status--staging';
  if (category === 'NEXT_IN_DEV') return 'cem-teams-status cem-teams-status--assigned';
  return 'cem-teams-status cem-teams-status--unavailable';
}

export const BuildHandoffLogView: React.FC = () => {
  const { isExerciseMode } = useExercise();
  const session = getActiveOperatorSession();

  const [state, setState] = useState<BuildHandoffState>(() => loadHandoffLogState());
  const [activeFilter, setActiveFilter] = useState<'ALL' | HandoffCategory>('ALL');
  const [notice, setNotice] = useState<string>('');
  const [isCheckingLocal, setIsCheckingLocal] = useState(false);
  const [liveGit, setLiveGit] = useState<LocalGitSnapshot | null>(null);
  const [liveVault, setLiveVault] = useState<LocalVaultSnapshot | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Add Entry Form state
  const [entryVersion, setEntryVersion] = useState(state.meta.currentVersion);
  const [entryBuildStamp, setEntryBuildStamp] = useState(state.meta.currentBuildStamp);
  const [entryCategory, setEntryCategory] = useState<HandoffCategory>('CHANGE');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDetails, setEntryDetails] = useState('');
  const [entryGitRef, setEntryGitRef] = useState(
    `${state.meta.gitBranch} @ ${state.meta.gitCommitSha}`
  );
  const [entryBackupRef, setEntryBackupRef] = useState('./local_vault / eoc_persistent.db');

  // Cleanly subscribe to cross-tab BroadcastChannel('cascadia_eoc') & storage updates (unmounted on teardown)
  useEffect(() => {
    const reload = () => setState(loadHandoffLogState());
    const unsubscribe = subscribeEocBroadcast((msg) => {
      if (msg.type === 'HANDOFF_LOG_UPDATED') {
        reload();
      }
    });
    window.addEventListener('storage', reload);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', reload);
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (activeFilter === 'ALL') return state.entries;
    return state.entries.filter((e) => e.category === activeFilter);
  }, [state.entries, activeFilter]);

  const categoryCounts = useMemo(
    () => ({
      ALL: state.entries.length,
      CHANGE: state.entries.filter((e) => e.category === 'CHANGE').length,
      CORRECTION: state.entries.filter((e) => e.category === 'CORRECTION').length,
      NEXT_IN_DEV: state.entries.filter((e) => e.category === 'NEXT_IN_DEV').length,
      FALLBACK_NOTE: state.entries.filter((e) => e.category === 'FALLBACK_NOTE').length,
    }),
    [state.entries]
  );

  // Operator-triggered on-demand local management API check (zero setInterval loops)
  const handleCheckLocalGitAndVault = async () => {
    setIsCheckingLocal(true);
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? window.setTimeout(() => controller.abort(), 3500) : null;
      try {
        const statusRes = await fetch(`${LOCAL_API_BASE}/api/v1/appliance/status`, {
          signal: controller?.signal,
        });
        if (statusRes.ok) {
          const statusData = (await statusRes.json()) as LocalVaultSnapshot & {
            dev_mode?: boolean;
          };
          setLiveVault(statusData);
          if (statusData.dev_mode) {
            const gitRes = await fetch(`${LOCAL_API_BASE}/api/v1/appliance/git/status`, {
              signal: controller?.signal,
            });
            if (gitRes.ok) {
              const gitData = (await gitRes.json()) as LocalGitSnapshot;
              setLiveGit(gitData);
            }
          }
          setNotice(
            `Local vault and Git status refreshed from ${LOCAL_API_BASE} (${statusData.vault_free_gb} GB free).`
          );
        } else {
          setNotice(
            'Local Management API (:5001) responded with a non-OK status. Baseline Git and vault references remain displayed.'
          );
        }
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
      }
    } catch {
      setNotice(
        'Offline / standalone browser mode: Local Management API (:5001) is not running. Showing persisted Git and local backup references.'
      );
    } finally {
      setIsCheckingLocal(false);
    }
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryTitle.trim() || !entryDetails.trim()) return;
    const next = saveHandoffLogState(
      appendHandoffEntry(state, {
        version: entryVersion.trim() || state.meta.currentVersion,
        buildStamp: entryBuildStamp.trim() || state.meta.currentBuildStamp,
        category: entryCategory,
        title: entryTitle.trim(),
        details: entryDetails.trim(),
        gitRef: entryGitRef.trim() || `${state.meta.gitBranch} @ ${state.meta.gitCommitSha}`,
        backupRef: entryBackupRef.trim() || './local_vault',
        author: session.actorId,
      })
    );
    setState(next);
    setEntryTitle('');
    setEntryDetails('');
    setNotice(`Added ${HANDOFF_CATEGORY_META[entryCategory].label} entry to Build & Change Handoff Log.`);
  };

  const handleDeleteEntry = (id: string) => {
    const next = saveHandoffLogState(removeHandoffEntry(state, id));
    setState(next);
    setNotice('Removed entry from local Build & Change Handoff Log.');
  };

  const handleCopyMarkdown = async () => {
    const md = formatHandoffLogMarkdown(
      state,
      liveGit
        ? { branch: liveGit.branch, commit: liveGit.commit, dirtyCount: liveGit.dirty_files.length }
        : null
    );
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = md;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setNotice('Copied full Build & Change Handoff Log (Markdown) to clipboard.');
  };

  const handleDownloadMarkdown = () => {
    const md = formatHandoffLogMarkdown(
      state,
      liveGit
        ? { branch: liveGit.branch, commit: liveGit.commit, dirtyCount: liveGit.dirty_files.length }
        : null
    );
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cascadia-em-handoff-${state.meta.currentVersion.replace(/[^a-z0-9.-]/gi, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setNotice('Downloaded portable Markdown fallback copy of the Build & Change Handoff Log.');
  };

  const handleResetBaseline = () => {
    const baseline = saveHandoffLogState(createBaselineHandoffState());
    setState(baseline);
    setConfirmReset(false);
    setNotice('Restored Build & Change Handoff Log to v8.0 baseline.');
  };

  const displayedBranch = liveGit?.branch || state.meta.gitBranch;
  const displayedCommit = liveGit?.commit || state.meta.gitCommitSha;
  const commitUrl = `${state.meta.gitRepoUrl}/commit/${encodeURIComponent(displayedCommit)}`;

  return (
    <div className="cem-workspace-container space-y-5 font-sans">
      {/* Header */}
      <header className="border-b border-zinc-800 pb-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <FileCode2 size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
              <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 m-0">
                Build &amp; Change Handoff Log
              </h1>
              <HelpTip
                label="Build & Change Handoff Log"
                text="Tracks Cascadia EM v8.0 version numbers, build stamps, recent changes, corrections, upcoming development priorities, fallback copy/offline access procedures, and Git + local backup/vault snapshot references."
              />
            </div>
            <p className="text-xs sm:text-sm text-slate-200 m-0">
              Version <strong className="text-[#FBBF24]">{state.meta.currentVersion}</strong> · Build{' '}
              <strong>{state.meta.currentBuildStamp}</strong> · Git{' '}
              <code>
                {displayedBranch} @ {displayedCommit}
              </code>{' '}
              · {isExerciseMode ? 'Exercise Mode Active (Handoff Log Shared)' : 'Live Operations'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCheckLocalGitAndVault}
              disabled={isCheckingLocal}
              title="Query local management API (:5001) on demand for live Git commit and NVMe vault free space"
              aria-label="Refresh local Git and vault status"
              className="eoc-button adaptive-control text-xs"
            >
              <RefreshCw
                size={14}
                className={isCheckingLocal ? 'animate-spin text-[#FBBF24]' : 'text-[#FBBF24]'}
                aria-hidden="true"
              />
              <span>{isCheckingLocal ? 'Checking Local API...' : 'Refresh Local Git & Vault'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              title="Copy the complete handoff log as Markdown for GitHub, email, or shift notes"
              aria-label="Copy handoff log as Markdown"
              className="eoc-button adaptive-control text-xs"
            >
              <Copy size={14} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Copy Markdown</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              title="Download a portable .md fallback copy for local_vault or offline storage"
              aria-label="Download Markdown fallback copy"
              className="eoc-button-primary adaptive-control text-xs"
            >
              <Download size={14} aria-hidden="true" />
              <span>Download Fallback Copy (.md)</span>
            </button>
          </div>
        </div>

        {/* Current Build Notes */}
        <div className="cem-teams-subcard rounded-lg p-3 text-xs text-slate-100 leading-relaxed">
          <div className="font-extrabold uppercase tracking-wide text-[#FBBF24] mb-1">
            Current Build Notes ({state.meta.currentVersion} · {state.meta.currentBuildStamp})
          </div>
          <p className="m-0">{state.meta.currentBuildNotes}</p>
        </div>
      </header>

      {/* Inline Feedback Notice */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="cem-teams-subcard rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2">
            <Info size={15} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span className="font-semibold text-slate-100">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss notification"
            title="Dismiss notification"
            className="p-1 rounded text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Git, Local Backup/Vault & Fallback Access Reference Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section
          aria-labelledby="handoff-git-refs-heading"
          className="glass-card adaptive-card space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="handoff-git-refs-heading"
              className="text-sm font-extrabold uppercase tracking-wide text-[#FBBF24] flex items-center gap-2 m-0"
            >
              <GitBranch size={16} aria-hidden="true" />
              <span>Git &amp; Source Repository References</span>
            </h2>
            <a
              href={state.meta.gitRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Cascadia EM v8.0 GitHub repository in a new tab"
              className="eoc-button px-2.5 py-1 text-xs inline-flex items-center gap-1.5 no-underline"
            >
              <span>Open GitHub</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs m-0">
            <div className="cem-teams-subcard rounded-lg p-2.5">
              <dt className="text-[11px] font-bold uppercase text-slate-300">Remote &amp; Organization</dt>
              <dd className="m-0 mt-0.5 font-extrabold text-slate-100">{state.meta.gitOrgLabel}</dd>
            </div>
            <div className="cem-teams-subcard rounded-lg p-2.5">
              <dt className="text-[11px] font-bold uppercase text-slate-300">Active Branch &amp; Commit</dt>
              <dd className="m-0 mt-0.5 font-extrabold text-slate-100 flex items-center gap-2 flex-wrap">
                <span>
                  {displayedBranch} @ {displayedCommit}
                </span>
                <a
                  href={commitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#FBBF24] underline text-[11px] inline-flex items-center gap-1"
                  title={`View commit ${displayedCommit} on GitHub`}
                >
                  <span>Inspect Commit</span>
                  <ExternalLink size={11} aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div className="cem-teams-subcard rounded-lg p-2.5 sm:col-span-2">
              <dt className="text-[11px] font-bold uppercase text-slate-300">
                Protected Host Files (Keep Untouched)
              </dt>
              <dd className="m-0 mt-1 flex flex-wrap gap-1.5">
                {state.meta.protectedHostFiles.map((file) => (
                  <span
                    key={file}
                    className="cem-teams-compliance--pending px-2 py-0.5 rounded text-[11px] font-extrabold inline-flex items-center gap-1"
                    title="Protected host utility file — must never be altered by frontend passes"
                  >
                    <ShieldAlert size={11} aria-hidden="true" />
                    <span>{file}</span>
                  </span>
                ))}
              </dd>
            </div>
          </dl>

          {liveGit && (
            <div className="text-xs text-slate-200 flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                Local Git API verified: <strong>{liveGit.dirty_files.length}</strong> uncommitted
                file(s) in workspace.
              </span>
            </div>
          )}
        </section>

        <section
          aria-labelledby="handoff-backup-refs-heading"
          className="glass-card adaptive-card space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="handoff-backup-refs-heading"
              className="text-sm font-extrabold uppercase tracking-wide text-[#FBBF24] flex items-center gap-2 m-0"
            >
              <HardDrive size={16} aria-hidden="true" />
              <span>Local Backup, Vault &amp; Fallback Access</span>
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => requestNavigateToModule('appliance-control')}
                title="Open Local System & Backups to run NVMe backup snapshots or configure offline break-glass access"
                className="eoc-button px-2.5 py-1 text-xs"
              >
                <Server size={12} className="text-[#FBBF24]" aria-hidden="true" />
                <span>System &amp; Backups</span>
              </button>
              <button
                type="button"
                onClick={() => requestNavigateToModule('network-connection-manager')}
                title="Open Network Connection Manager to verify WAN, PowerSync, and off-grid status"
                className="eoc-button px-2.5 py-1 text-xs"
              >
                <Wifi size={12} className="text-[#FBBF24]" aria-hidden="true" />
                <span>Network Health</span>
              </button>
            </div>
          </div>

          <dl className="space-y-2 text-xs m-0">
            <div className="cem-teams-subcard rounded-lg p-2.5">
              <dt className="text-[11px] font-bold uppercase text-slate-300">
                Local Backup &amp; NVMe Vault Snapshots
              </dt>
              <dd className="m-0 mt-0.5 text-slate-100 font-semibold">
                {liveVault
                  ? `${liveVault.vault_root} (${liveVault.vault_free_gb} GB free of ${liveVault.vault_total_gb} GB · backup.sh ${liveVault.backup_script_present ? 'detected' : 'not found'})`
                  : `${state.meta.localVaultPath} · ${state.meta.localBackupScript}`}
              </dd>
            </div>
            <div className="cem-teams-subcard rounded-lg p-2.5">
              <dt className="text-[11px] font-bold uppercase text-slate-300">Local-First SQLite Ledger</dt>
              <dd className="m-0 mt-0.5 text-slate-100 font-semibold">{state.meta.localSqliteDb}</dd>
            </div>
            <div className="cem-teams-subcard rounded-lg p-2.5">
              <dt className="text-[11px] font-bold uppercase text-slate-300">
                Fallback Copy &amp; Offline Continuity Notes
              </dt>
              <dd className="m-0 mt-0.5 text-slate-200 leading-relaxed">
                {state.meta.fallbackCopyAccessNotes}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Main Handoff Log Entries + Add Entry Form */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
        <section
          aria-labelledby="handoff-entries-heading"
          className="glass-card adaptive-card space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="handoff-entries-heading"
              className="text-sm font-extrabold uppercase tracking-wide text-[#f1f5f9] m-0"
            >
              Change, Correction &amp; Roadmap Entries ({filteredEntries.length})
            </h2>

            <div
              role="group"
              aria-label="Filter handoff entries by category"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: 'ALL', label: `All (${categoryCounts.ALL})` },
                  { id: 'CHANGE', label: `Changes (${categoryCounts.CHANGE})` },
                  { id: 'CORRECTION', label: `Corrections (${categoryCounts.CORRECTION})` },
                  { id: 'NEXT_IN_DEV', label: `Next Up (${categoryCounts.NEXT_IN_DEV})` },
                  { id: 'FALLBACK_NOTE', label: `Fallback (${categoryCounts.FALLBACK_NOTE})` },
                ] as const
              ).map((tab) => {
                const selected = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                      selected ? 'cem-teams-btn-primary' : 'cem-teams-btn-secondary'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredEntries.length === 0 ? (
              <div className="cem-teams-subcard rounded-lg p-6 text-center text-xs text-slate-300 italic">
                No handoff entries match the selected category filter.
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const catMeta = HANDOFF_CATEGORY_META[entry.category];
                return (
                  <article
                    key={entry.id}
                    className="cem-teams-subcard rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className={`${getCategoryBadgeClass(entry.category)} inline-flex items-center gap-1 px-2 py-0.5 text-[11px]`}
                          title={catMeta.description}
                        >
                          {renderCategoryIcon(entry.category)}
                          <span>{catMeta.shortLabel}</span>
                        </span>
                        <span className="text-xs font-extrabold text-[#FBBF24]">
                          {entry.version} · {entry.buildStamp}
                        </span>
                        <h3 className="text-sm font-extrabold text-slate-100 m-0">
                          {entry.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        title={`Remove handoff entry "${entry.title}"`}
                        aria-label={`Remove handoff entry ${entry.title}`}
                        className="p-1.5 rounded text-slate-300 hover:text-red-400 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed m-0">{entry.details}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300 pt-1 border-t border-[#2b3f66]/60">
                      <span>
                        <strong>Git:</strong> {entry.gitRef}
                      </span>
                      <span>
                        <strong>Backup / Vault:</strong> {entry.backupRef}
                      </span>
                      <span>
                        <strong>Recorded:</strong> {entry.recordedAt.replace('T', ' ').slice(0, 16)} ·{' '}
                        {entry.author}
                      </span>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Add New Handoff Entry Form */}
        <section
          aria-labelledby="handoff-add-heading"
          className="glass-card adaptive-card space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="handoff-add-heading"
              className="text-sm font-extrabold uppercase tracking-wide text-[#FBBF24] flex items-center gap-1.5 m-0"
            >
              <Plus size={15} aria-hidden="true" />
              <span>Record Handoff Note</span>
            </h2>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                title="Reset handoff log entries back to the v8.0 baseline"
                aria-label="Reset handoff log to baseline"
                className="text-[11px] font-bold text-slate-300 hover:text-[#FBBF24] inline-flex items-center gap-1 cursor-pointer bg-transparent border-0"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Reset Baseline</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResetBaseline}
                  className="cem-teams-btn-danger px-2 py-0.5 rounded text-[11px] font-extrabold cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cem-teams-btn-secondary px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleAddEntry} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="ho-version" className="block font-bold text-slate-200 mb-1">
                  Version
                </label>
                <input
                  id="ho-version"
                  value={entryVersion}
                  onChange={(e) => setEntryVersion(e.target.value)}
                  className="eoc-input !py-2 !px-2.5 !text-xs font-bold"
                  required
                />
              </div>
              <div>
                <label htmlFor="ho-stamp" className="block font-bold text-slate-200 mb-1">
                  Build Stamp
                </label>
                <input
                  id="ho-stamp"
                  value={entryBuildStamp}
                  onChange={(e) => setEntryBuildStamp(e.target.value)}
                  className="eoc-input !py-2 !px-2.5 !text-xs font-bold"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="ho-category" className="block font-bold text-slate-200 mb-1">
                Category
              </label>
              <select
                id="ho-category"
                value={entryCategory}
                onChange={(e) => setEntryCategory(e.target.value as HandoffCategory)}
                className="eoc-input !py-2 !px-2.5 !text-xs font-bold cursor-pointer"
              >
                <option value="CHANGE">Build Change</option>
                <option value="CORRECTION">Correction / Fix</option>
                <option value="NEXT_IN_DEV">Next in Development</option>
                <option value="FALLBACK_NOTE">Fallback &amp; Access Note</option>
              </select>
            </div>

            <div>
              <label htmlFor="ho-title" className="block font-bold text-slate-200 mb-1">
                Summary Title
              </label>
              <input
                id="ho-title"
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                placeholder="e.g., Verify backup.sh snapshot after sync"
                className="eoc-input !py-2 !px-2.5 !text-xs"
                required
              />
            </div>

            <div>
              <label htmlFor="ho-details" className="block font-bold text-slate-200 mb-1">
                Details / Verification Notes
              </label>
              <textarea
                id="ho-details"
                rows={3}
                value={entryDetails}
                onChange={(e) => setEntryDetails(e.target.value)}
                placeholder="Record exact changes, fixes, follow-up steps, or recovery instructions..."
                className="eoc-input !py-2 !px-2.5 !text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="ho-git-ref" className="block font-bold text-slate-200 mb-1">
                  Git Reference
                </label>
                <input
                  id="ho-git-ref"
                  value={entryGitRef}
                  onChange={(e) => setEntryGitRef(e.target.value)}
                  className="eoc-input !py-2 !px-2.5 !text-xs"
                />
              </div>
              <div>
                <label htmlFor="ho-backup-ref" className="block font-bold text-slate-200 mb-1">
                  Backup / Vault Ref
                </label>
                <input
                  id="ho-backup-ref"
                  value={entryBackupRef}
                  onChange={(e) => setEntryBackupRef(e.target.value)}
                  className="eoc-input !py-2 !px-2.5 !text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="eoc-button-primary adaptive-control w-full text-xs"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Add Handoff Entry</span>
            </button>
          </form>
        </section>
      </div>

      <footer className="text-center text-xs text-slate-300 pt-2">
        &copy; 2026 Cascadia Emergency Management, LLC. All rights reserved.
      </footer>
    </div>
  );
};

export default BuildHandoffLogView;
