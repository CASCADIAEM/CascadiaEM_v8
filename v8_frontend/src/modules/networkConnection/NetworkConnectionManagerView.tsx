import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Radio,
  RefreshCw,
  Server,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import { useExercise } from '../../context/ExerciseContext';
import { useLocalLedger } from '../../db/useLocalLedger';
import { subscribeEocBroadcast } from '../GisModule/utils/eocBroadcastChannel';
import {
  buildConnectionDiagnosticReport,
  runNetworkConnectionCheck,
} from './connectionProbeEngine';
import {
  CONNECTION_CATEGORY_LABELS,
  type ConnectionCategory,
  type ConnectionHealthState,
  type ConnectionProbeItem,
  type NetworkConnectionSnapshot,
} from './types';

type FilterTab = 'ALL' | ConnectionCategory;

interface NetworkConnectionManagerViewProps {
  initialSnapshot?: NetworkConnectionSnapshot | null;
}

function renderStatusIcon(state: ConnectionHealthState) {
  if (state === 'NOMINAL') {
    return <CheckCircle2 size={15} className="text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  if (state === 'DEGRADED') {
    return <AlertTriangle size={15} className="text-[#FBBF24] shrink-0" aria-hidden="true" />;
  }
  return <WifiOff size={15} className="text-red-300 shrink-0" aria-hidden="true" />;
}

function statusBadgeClass(state: ConnectionHealthState): string {
  if (state === 'NOMINAL') {
    return 'bg-emerald-950/90 text-emerald-200 border border-emerald-500/70';
  }
  if (state === 'DEGRADED') {
    return 'bg-amber-950/90 text-amber-200 border border-[#FBBF24]/70';
  }
  return 'bg-red-950/90 text-red-200 border border-red-500/70';
}

export const NetworkConnectionManagerView: React.FC<NetworkConnectionManagerViewProps> = ({
  initialSnapshot = null,
}) => {
  const { exerciseFlag, isExerciseMode } = useExercise();
  const ledgerSnapshot = useLocalLedger();
  const [snapshot, setSnapshot] = useState<NetworkConnectionSnapshot | null>(initialSnapshot);
  const [checking, setChecking] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [feedback, setFeedback] = useState('');
  const [copiedDiag, setCopiedDiag] = useState(false);

  const performConnectionCheck = useCallback(
    async (includeRemoteHazardProbes = true, announce = true) => {
      setChecking(true);
      try {
        const result = await runNetworkConnectionCheck({
          exerciseFlag,
          ledgerSnapshot,
          includeRemoteHazardProbes,
          broadcastResult: true,
        });
        setSnapshot(result);
        if (announce) {
          setFeedback(
            `Connection check completed (${result.overallLabel}) at ${new Date(
              result.lastCheckedAt
            ).toLocaleTimeString()}.`
          );
        }
      } finally {
        setChecking(false);
      }
    },
    [exerciseFlag, ledgerSnapshot]
  );

  // Initial local-only readiness check on mount (no automatic cloud polling loops)
  useEffect(() => {
    if (initialSnapshot) return;
    void performConnectionCheck(false, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseFlag]);

  // Listen to browser online/offline transitions + module-scoped BroadcastChannel('cascadia_eoc')
  useEffect(() => {
    const handleOnline = () => {
      setFeedback('Browser network restored — click "Run Connection Check" to verify external feeds.');
      void performConnectionCheck(false, false);
    };
    const handleOffline = () => {
      setFeedback(
        'Browser WAN offline — local SQLite remains active and ready for offline operations.'
      );
      void performConnectionCheck(false, false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const unsubscribeBroadcast = subscribeEocBroadcast((msg) => {
      if (msg.type === 'NETWORK_HEALTH_UPDATED' && msg.snapshot) {
        setSnapshot(msg.snapshot);
      }
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribeBroadcast();
    };
  }, [performConnectionCheck]);

  const visibleItems = useMemo<ConnectionProbeItem[]>(() => {
    if (!snapshot) return [];
    if (activeTab === 'ALL') return snapshot.items;
    return snapshot.items.filter((item) => item.category === activeTab);
  }, [snapshot, activeTab]);

  const handleCopyDiagnostics = async () => {
    if (!snapshot) return;
    const reportText = buildConnectionDiagnosticReport(snapshot);
    try {
      await navigator.clipboard.writeText(reportText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = reportText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedDiag(true);
    setFeedback('Copied network diagnostic report to clipboard.');
    window.setTimeout(() => setCopiedDiag(false), 2200);
  };

  const handleExportDiagnostics = () => {
    if (!snapshot) return;
    const reportText = buildConnectionDiagnosticReport(snapshot);
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = snapshot.lastCheckedAt.slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cem-network-diagnostics-${dateStamp}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback(`Exported diagnostic log (cem-network-diagnostics-${dateStamp}.txt).`);
  };

  const tabs: Array<{ id: FilterTab; label: string; count: number; tooltip: string }> = [
    {
      id: 'ALL',
      label: 'All Connections',
      count: snapshot?.items.length ?? 0,
      tooltip: 'View all connectivity, sync, hazard telemetry, and off-grid service checks',
    },
    {
      id: 'CONNECTIVITY_SYNC',
      label: CONNECTION_CATEGORY_LABELS.CONNECTIVITY_SYNC,
      count: snapshot?.items.filter((i) => i.category === 'CONNECTIVITY_SYNC').length ?? 0,
      tooltip: 'Browser WAN, local SQLite persistence, and PowerSync sync status',
    },
    {
      id: 'HAZARD_TELEMETRY',
      label: CONNECTION_CATEGORY_LABELS.HAZARD_TELEMETRY,
      count: snapshot?.items.filter((i) => i.category === 'HAZARD_TELEMETRY').length ?? 0,
      tooltip: 'Direct official USGS, NWS/NOAA, NIFC (90-day), and DHS HIFLD endpoints',
    },
    {
      id: 'LOCAL_OFFGRID',
      label: CONNECTION_CATEGORY_LABELS.LOCAL_OFFGRID,
      count: snapshot?.items.filter((i) => i.category === 'LOCAL_OFFGRID').length ?? 0,
      tooltip: 'Local 127.0.0.1 APIs, MBTiles server, Gmail bridge, Local AI/MLX, MeshCore & Nomad Vault',
    },
  ];

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
              <Wifi size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
              <span>Network Connection Manager</span>
            </h1>
            <HelpTip
              label="On-Demand Diagnostics & Local-First Design"
              text="Connection checks run strictly when you click 'Run Connection Check'—never on cloud background polling timers. Local SQLite (eoc_persistent.db) remains ready offline, and optional loopback services (127.0.0.1), Local AI/MLX, MeshCore, and Nomad Vault are checked without external CORS proxies."
            />
          </div>
          <p className="text-sm text-slate-200 m-0">
            Operator-triggered connectivity, local SQLite / PowerSync sync health, official hazard
            endpoints, and off-grid service diagnostics ({isExerciseMode ? 'Exercise Mode' : 'Live Operations'}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void performConnectionCheck(true, true)}
            disabled={checking}
            aria-label="Run full on-demand network and service connection check"
            title="Probe browser WAN, local SQLite / PowerSync, official hazard feeds, and local 127.0.0.1 services on demand"
            className="eoc-button-primary adaptive-control text-xs sm:text-sm disabled:opacity-50"
          >
            <RefreshCw size={15} className={checking ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{checking ? 'Checking...' : 'Run Connection Check'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyDiagnostics()}
            disabled={!snapshot}
            aria-label="Copy network connection diagnostic report to clipboard"
            title="Copy plain-language network diagnostic summary to clipboard"
            className="eoc-button adaptive-control text-xs sm:text-sm disabled:opacity-50"
          >
            {copiedDiag ? (
              <Check size={15} className="text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
            <span>{copiedDiag ? 'Copied' : 'Copy Diagnostics'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportDiagnostics}
            disabled={!snapshot}
            aria-label="Export network diagnostic log as text file"
            title="Download plain-text network diagnostic report for shift turnover or IT support"
            className="eoc-button adaptive-control text-xs sm:text-sm disabled:opacity-50"
          >
            <Download size={15} aria-hidden="true" />
            <span>Export Log</span>
          </button>
        </div>
      </header>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="text-xs font-semibold px-3 py-2 rounded-md border border-emerald-600/70 bg-emerald-950/60 text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Top Summary KPI Cards */}
      <div className="cem-kpi-grid" aria-label="Network and sync readiness summary">
        <div
          className="glass-card adaptive-card space-y-1.5 min-w-0"
          title="Aggregate readiness across browser WAN, local SQLite persistence, and active endpoints"
        >
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <Activity size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Overall Health</span>
          </div>
          <div className="flex items-center gap-2">
            {snapshot ? (
              <span
                data-network-overall={snapshot.overallState}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-extrabold ${statusBadgeClass(
                  snapshot.overallState
                )}`}
              >
                {renderStatusIcon(snapshot.overallState)}
                <span>{snapshot.overallLabel}</span>
              </span>
            ) : (
              <span className="text-xs text-slate-300">Initializing...</span>
            )}
          </div>
          <div className="text-xs text-slate-300">
            {snapshot
              ? `Last checked: ${new Date(snapshot.lastCheckedAt).toLocaleTimeString()}`
              : 'Ready for check'}
          </div>
        </div>

        <div
          className="glass-card adaptive-card space-y-1.5 min-w-0"
          title="Browser WAN connectivity paired with local SQLite offline persistence"
        >
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <Database size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>WAN &amp; Local SQLite</span>
          </div>
          <div className="text-sm font-extrabold text-[#f8fafc] flex items-center gap-1.5">
            {snapshot?.browserOnline ? (
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <WifiOff size={15} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            )}
            <span>{snapshot?.browserOnline ? 'WAN Online' : 'WAN Offline · Local Mode'}</span>
          </div>
          <div className="text-xs text-slate-300">
            SQLite: {snapshot?.localSqliteReady ? 'Local-First Ready' : 'Unavailable'} ·{' '}
            {snapshot?.localRecordCount ?? 0} record(s)
          </div>
        </div>

        <div
          className="glass-card adaptive-card space-y-1.5 min-w-0"
          title="PowerSync WAL sync stream status and queued local NVMe media attachments"
        >
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <Server size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>PowerSync &amp; Queue</span>
          </div>
          <div className="text-sm font-extrabold text-[#f8fafc] flex items-center gap-1.5">
            {renderStatusIcon(snapshot?.powersyncState ?? 'DEGRADED')}
            <span>{snapshot?.powersyncLabel ?? 'Checking...'}</span>
          </div>
          <div className="text-xs text-slate-300">
            Pending media sync: {snapshot?.pendingMediaSyncCount ?? 0} item(s)
          </div>
        </div>

        <div
          className="glass-card adaptive-card space-y-1.5 min-w-0"
          title="Local AI/MLX offline failover and jurisdiction-toggleable off-grid profiles"
        >
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <Radio size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Off-Grid &amp; AI Failover</span>
          </div>
          <div className="text-sm font-extrabold text-[#f8fafc]">
            {snapshot?.aiFailoverMode === 'LOCAL_MLX_READY'
              ? 'Local MLX Ready'
              : snapshot?.aiFailoverMode === 'CLOUD_PRIMARY'
                ? 'Cloud Primary · Manual Ready'
                : 'Offline Manual Fallback'}
          </div>
          <div className="text-xs text-slate-300">
            MeshCore: {snapshot?.profiles.meshcore ? 'Enabled' : 'Standby'} · Nomad Vault:{' '}
            {snapshot?.profiles.nomadVault ? 'Enabled' : 'Standby'}
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="glass-card adaptive-card space-y-4 min-w-0">
        <div
          role="tablist"
          aria-label="Filter network connection checks by category"
          className="flex flex-wrap items-center gap-2 border-b border-[#243454] pb-3"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                title={tab.tooltip}
                onClick={() => setActiveTab(tab.id)}
                className={`adaptive-control px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                    : 'bg-[#0d182e] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]/70'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        {/* Endpoint & Service List */}
        {visibleItems.length === 0 ? (
          <p className="text-sm text-slate-200 m-0">
            Click <strong>Run Connection Check</strong> to evaluate all local, sync, and hazard
            endpoints.
          </p>
        ) : (
          <ul className="space-y-2.5 m-0 p-0 list-none" role="list">
            {visibleItems.map((item) => (
              <li
                key={item.id}
                data-probe-id={item.id}
                data-probe-state={item.state}
                title={item.tooltip}
                className="p-3.5 rounded-lg bg-[#0d182e] border border-[#273b61] flex flex-wrap items-start justify-between gap-3 min-w-0"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#f8fafc] break-words">
                      {item.name}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {CONNECTION_CATEGORY_LABELS[item.category]}
                    </span>
                    {item.optional && (
                      <span className="text-[11px] font-semibold text-slate-400">· Optional</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed m-0 break-words">
                    {item.detail}
                  </p>
                  <div className="text-[11px] text-slate-400 break-all">
                    Endpoint: {item.endpoint}
                    {item.latencyMs !== null ? ` · ${item.latencyMs} ms` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-extrabold whitespace-nowrap ${statusBadgeClass(
                      item.state
                    )}`}
                  >
                    {renderStatusIcon(item.state)}
                    <span>{item.statusLabel}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
