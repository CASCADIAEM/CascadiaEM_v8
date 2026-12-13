import { publishEocBroadcast } from '../GisModule/utils/eocBroadcastChannel';

export type HandoffCategory = 'CHANGE' | 'CORRECTION' | 'NEXT_IN_DEV' | 'FALLBACK_NOTE';

export interface BuildHandoffEntry {
  id: string;
  version: string;
  buildStamp: string;
  category: HandoffCategory;
  title: string;
  details: string;
  gitRef: string;
  backupRef: string;
  recordedAt: string;
  author: string;
}

export interface HandoffReferenceMetadata {
  currentVersion: string;
  currentBuildStamp: string;
  currentBuildNotes: string;
  gitRepoUrl: string;
  gitOrgLabel: string;
  gitBranch: string;
  gitCommitSha: string;
  localBackupScript: string;
  localVaultPath: string;
  localSqliteDb: string;
  protectedHostFiles: string[];
  fallbackCopyAccessNotes: string;
}

export interface BuildHandoffState {
  meta: HandoffReferenceMetadata;
  entries: BuildHandoffEntry[];
  updatedAt: string;
}

export const HANDOFF_LOG_STORAGE_KEY = 'cem_v8_build_handoff_log_v1';

export const HANDOFF_CATEGORY_META: Record<
  HandoffCategory,
  { label: string; shortLabel: string; description: string }
> = {
  CHANGE: {
    label: 'Build Change',
    shortLabel: 'CHANGE',
    description: 'New capability, module enhancement, or layout update included in this build.',
  },
  CORRECTION: {
    label: 'Correction / Fix',
    shortLabel: 'CORRECTION',
    description: 'Defect fix, contrast/accessibility adjustment, or guardrail hardening.',
  },
  NEXT_IN_DEV: {
    label: 'Next in Development',
    shortLabel: 'NEXT UP',
    description: 'Planned next engineering pass or open integration item for the next session.',
  },
  FALLBACK_NOTE: {
    label: 'Fallback & Access Note',
    shortLabel: 'FALLBACK',
    description: 'Offline recovery, local vault copy, or break-glass operational access guidance.',
  },
};

export function createBaselineHandoffState(): BuildHandoffState {
  const updatedAt = '2026-12-12T16:40:00-08:00';
  return {
    meta: {
      currentVersion: 'v8.0.0-rc.4',
      currentBuildStamp: '2026.12.12-r4',
      currentBuildNotes:
        'Cascadia EM v8.0 local-first PWA build covering GIS Pacific/Mercator isolation, auto-populated reporting & workflow coaching, Network Connection Manager, adaptive Dashboard display modes, Teams Manager Deep Navy/Light deduplication, DSAR completeness/freshness/readiness checks, and this Build & Change Handoff Log.',
      gitRepoUrl: 'https://github.com/CASCADIAEM/CascadiaEM_v8',
      gitOrgLabel: 'CASCADIAEM2026 · origin/main',
      gitBranch: 'main',
      gitCommitSha: '1b64012',
      localBackupScript: 'backup.sh (protected host script — run from host terminal or Local System & Backups API)',
      localVaultPath: './local_vault & /vault/media/ (encrypted NVMe media & snapshot vault)',
      localSqliteDb: 'eoc_persistent.db (local SQLite / IndexedDB fallback + PowerSync WAL)',
      protectedHostFiles: ['dashboard.py', 'backup.sh', '.token_meta'],
      fallbackCopyAccessNotes:
        'If WAN or cloud services are unavailable, all Watch Center logs, DSAR drafts, and handoff records persist locally in browser storage/IndexedDB and local SQLite (eoc_persistent.db). Use "Download Markdown Fallback Copy" below to archive a portable .md snapshot to local_vault or removable media, and use Local System & Backups (:5001) for NVMe snapshots and audited offline break-glass sign-in.',
    },
    entries: [
      {
        id: 'ho-dsar-readiness',
        version: 'v8.0.0-rc.4',
        buildStamp: '2026.12.12-r4',
        category: 'CHANGE',
        title: 'DSAR Completeness, Weather Outlook Refresh & Readiness Snapshot',
        details:
          'Added 6-section DSAR completeness/freshness indicator, concise workflow coaching prompts, on-demand NWS/USGS/local Weather & Hazard Outlook refresh, and one-click Teams/Facilities/Resources Readiness Summary insertion without losing existing draft entries or Exercise Mode isolation.',
        gitRef: 'main (post-1b64012)',
        backupRef: 'local_vault / eoc_persistent.db',
        recordedAt: '2026-12-12T16:38:00-08:00',
        author: 'Cascadia EM Build Handoff',
      },
      {
        id: 'ho-teams-theming',
        version: 'v8.0.0-rc.3',
        buildStamp: '2026.12.12-r3',
        category: 'CORRECTION',
        title: 'Teams Manager Surface Theming, Deduplication & Non-Blocking Dialogs',
        details:
          'Removed legacy pure/near-black row backgrounds in TacticalTeams.tsx in favor of Deep Navy & Gold / Light mode tokens, added deterministic active unit deduplication and duplicate-create checks, replaced browser alert()/confirm() with inline accessible banners, and updated wording to plain NIMS language.',
        gitRef: 'main (post-1b64012)',
        backupRef: 'local_vault / backup.sh',
        recordedAt: '2026-12-12T16:25:00-08:00',
        author: 'Cascadia EM Build Handoff',
      },
      {
        id: 'ho-dashboard-network-gis',
        version: 'v8.0.0-rc.2',
        buildStamp: '2026.12.12-r2',
        category: 'CHANGE',
        title: 'Dashboard Wallboard Modes, Network Connection Manager & GIS Hardening',
        details:
          'Delivered adaptive Dashboard display modes with optional play/pause wallboard rotation, modular Network Connection Manager with on-demand diagnostics (zero setInterval cloud polling), auto-populated reporting with AI-Drafted vs Human-Verified provenance, and Pacific 180° / local Web Mercator GIS isolation.',
        gitRef: 'origin/main @ 1b64012',
        backupRef: 'local_vault / eoc_persistent.db',
        recordedAt: '2026-12-12T16:15:00-08:00',
        author: 'Cascadia EM Build Handoff',
      },
      {
        id: 'ho-next-commit-sync',
        version: 'v8.0.0-rc.5',
        buildStamp: 'NEXT',
        category: 'NEXT_IN_DEV',
        title: 'Commit Verified v8_frontend Passes & Verify Live NVMe Snapshot Run',
        details:
          'Stage and commit the verified v8_frontend passes to origin/main, run an end-to-end backup.sh snapshot verification on the host appliance, and validate PowerSync / PostgreSQL sync streams under intermittent WAN conditions.',
        gitRef: 'origin/main (pending push)',
        backupRef: '/vault/media/ & backup.sh',
        recordedAt: '2026-12-12T16:40:00-08:00',
        author: 'Development Roadmap',
      },
      {
        id: 'ho-fallback-recovery',
        version: 'v8.0.0-rc.4',
        buildStamp: '2026.12.12-r4',
        category: 'FALLBACK_NOTE',
        title: 'Offline Fallback Copy, Protected Host Files & Break-Glass Access',
        details:
          'Keep dashboard.py, backup.sh, and .token_meta untouched during UI updates. Export a Markdown handoff copy before major upgrades and verify offline break-glass credentials in Local System & Backups before field deployment.',
        gitRef: 'https://github.com/CASCADIAEM/CascadiaEM_v8',
        backupRef: './local_vault (NVMe fallback)',
        recordedAt: '2026-12-12T16:40:00-08:00',
        author: 'Operations Continuity',
      },
    ],
    updatedAt,
  };
}

export function loadHandoffLogState(): BuildHandoffState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createBaselineHandoffState();
  }
  try {
    const raw = window.localStorage.getItem(HANDOFF_LOG_STORAGE_KEY);
    if (!raw) return createBaselineHandoffState();
    const parsed = JSON.parse(raw) as Partial<BuildHandoffState>;
    if (!parsed || !parsed.meta || !Array.isArray(parsed.entries)) {
      return createBaselineHandoffState();
    }
    const baseline = createBaselineHandoffState();
    return {
      meta: { ...baseline.meta, ...parsed.meta },
      entries: parsed.entries,
      updatedAt: parsed.updatedAt || baseline.updatedAt,
    };
  } catch {
    return createBaselineHandoffState();
  }
}

export function saveHandoffLogState(state: BuildHandoffState): BuildHandoffState {
  const next: BuildHandoffState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(HANDOFF_LOG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  publishEocBroadcast({ type: 'HANDOFF_LOG_UPDATED', updatedAt: next.updatedAt });
  return next;
}

export function appendHandoffEntry(
  state: BuildHandoffState,
  input: Omit<BuildHandoffEntry, 'id' | 'recordedAt'>
): BuildHandoffState {
  const entry: BuildHandoffEntry = {
    ...input,
    id: `ho-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recordedAt: new Date().toISOString(),
  };
  return {
    ...state,
    meta: {
      ...state.meta,
      currentVersion: input.version.trim() || state.meta.currentVersion,
      currentBuildStamp: input.buildStamp.trim() || state.meta.currentBuildStamp,
    },
    entries: [entry, ...state.entries],
    updatedAt: entry.recordedAt,
  };
}

export function removeHandoffEntry(state: BuildHandoffState, id: string): BuildHandoffState {
  return {
    ...state,
    entries: state.entries.filter((e) => e.id !== id),
    updatedAt: new Date().toISOString(),
  };
}

export function formatHandoffLogMarkdown(
  state: BuildHandoffState,
  liveGitOverride?: { branch?: string; commit?: string; dirtyCount?: number } | null
): string {
  const { meta, entries } = state;
  const branch = liveGitOverride?.branch || meta.gitBranch;
  const commit = liveGitOverride?.commit || meta.gitCommitSha;
  const lines: string[] = [
    `# Cascadia EM v8.0 — Build & Change Handoff Log`,
    ``,
    `- **Version:** ${meta.currentVersion}`,
    `- **Build Stamp:** ${meta.currentBuildStamp}`,
    `- **Updated:** ${state.updatedAt}`,
    `- **Git Repository:** ${meta.gitRepoUrl} (${meta.gitOrgLabel})`,
    `- **Git Branch / Commit:** \`${branch}\` @ \`${commit}\`${
      typeof liveGitOverride?.dirtyCount === 'number'
        ? ` (${liveGitOverride.dirtyCount} local uncommitted change(s))`
        : ''
    }`,
    `- **Local Backup Script:** ${meta.localBackupScript}`,
    `- **Local Vault Path:** ${meta.localVaultPath}`,
    `- **Local SQLite Ledger:** ${meta.localSqliteDb}`,
    `- **Protected Host Files (Untouched):** ${meta.protectedHostFiles.join(', ')}`,
    ``,
    `## Current Build Notes`,
    meta.currentBuildNotes,
    ``,
    `## Fallback Copy & Offline Access Notes`,
    meta.fallbackCopyAccessNotes,
    ``,
    `## Logged Changes, Corrections & Next in Development`,
  ];

  for (const entry of entries) {
    const cat = HANDOFF_CATEGORY_META[entry.category].label;
    lines.push(
      `### [${cat}] ${entry.title} (${entry.version} · ${entry.buildStamp})`,
      `- **Recorded:** ${entry.recordedAt} · **By:** ${entry.author}`,
      `- **Git Ref:** ${entry.gitRef || 'N/A'} · **Backup / Vault Ref:** ${entry.backupRef || 'N/A'}`,
      `- ${entry.details}`,
      ``
    );
  }

  lines.push(`---`, `© 2026 Cascadia Emergency Management, LLC. All rights reserved.`);
  return lines.join('\n');
}
