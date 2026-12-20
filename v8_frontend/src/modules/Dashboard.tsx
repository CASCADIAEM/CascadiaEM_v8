import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  FileCode2,
  FileText,
  Globe,
  Map as MapIcon,
  Monitor,
  Pause,
  Play,
  Radio,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { HelpTip } from '../components/ui/HelpTip';
import { useActivation } from '../context/ActivationContext';
import { useDensity } from '../context/DensityContext';
import { useExercise } from '../context/ExerciseContext';
import { usePosition } from '../context/PositionContext';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../db/seedData';
import { useLocalLedger } from '../db/useLocalLedger';
import { summarizeIncidentFinance } from './finance/financeCalculator';
import { subscribeEocBroadcast } from './GisModule/utils/eocBroadcastChannel';
import type { NetworkConnectionSnapshot } from './networkConnection/types';
import { loadPersistedWatchSignals } from './watchOfficer/gmailSignalsStore';
import { buildJurisdictionStatusTooltip } from './watchOfficer/JurisdictionEocStatusBoard';
import { useJurisdictionEocStatus } from './watchOfficer/jurisdictionEocStatusStore';
import { describeSignalMapFlyTo, requestSignalMapFlyTo, resolveSignalMapTarget } from './watchOfficer/signalMapTarget';
import { requestNavigateToModule, useWatchReportDraft } from './watchOfficer/watchReportDraftStore';
import {
  DASHBOARD_DENSITY_OPTIONS,
  DASHBOARD_VIEW_META,
  getNextRotationView,
  ROTATION_INTERVAL_SECONDS,
  summarizePrioritySignals,
  summarizeRegionalEocBoard,
  WALLBOARD_ROTATION_VIEWS,
  type DashboardDisplayViewId,
} from './dashboard/dashboardDisplayModel';

interface DashboardProps {
  initialView?: DashboardDisplayViewId;
}

function severityTagClass(tier: 'RED' | 'ORANGE' | 'YELLOW' | 'NEUTRAL'): {
  label: string;
  className: string;
} {
  if (tier === 'RED') {
    return { label: 'CRITICAL', className: 'cem-severity-tag cem-severity-tag--critical' };
  }
  if (tier === 'ORANGE') {
    return { label: 'HIGH', className: 'cem-severity-tag cem-severity-tag--high' };
  }
  if (tier === 'YELLOW') {
    return { label: 'MODERATE', className: 'cem-severity-tag cem-severity-tag--moderate-muted' };
  }
  return { label: 'LOW', className: 'cem-severity-tag cem-severity-tag--low' };
}

function eocStatusLabelClass(status: string, stale: boolean): string {
  if (status === 'UNREPORTED') return 'cem-eoc-status-label cem-eoc-status-label--unreported';
  if (stale) return 'cem-eoc-status-label cem-eoc-status-label--stale';
  if (status === 'ACTIVATED') return 'cem-eoc-status-label cem-eoc-status-label--activated';
  if (status === 'STANDBY') return 'cem-eoc-status-label cem-eoc-status-label--standby';
  return 'cem-eoc-status-label cem-eoc-status-label--monitoring';
}

const Dashboard: React.FC<DashboardProps> = ({ initialView = 'OVERVIEW' }) => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode, exerciseName } = useExercise();
  const { levelMeta, phaseMeta, completedChecklistKeys } = useActivation();
  const { density, setDensity } = useDensity();
  const { activeIncidentId } = usePosition();
  const { state: eocStatusState } = useJurisdictionEocStatus();
  const reportDraftEntries = useWatchReportDraft(exerciseFlag);

  const [activeView, setActiveView] = useState<DashboardDisplayViewId>(initialView);
  const [isRotating, setIsRotating] = useState(false);
  const [rotationSeconds, setRotationSeconds] = useState<number>(30);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [networkHealth, setNetworkHealth] = useState<NetworkConnectionSnapshot | null>(null);
  const [persistedSignals, setPersistedSignals] = useState(() => loadPersistedWatchSignals());
  const [actionNotice, setActionNotice] = useState('');

  // Browser connectivity & BroadcastChannel('cascadia_eoc') listener (cleaned up on unmount; zero cloud polling)
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    const onStorage = () => setPersistedSignals(loadPersistedWatchSignals());

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('storage', onStorage);

    const unsubscribeBroadcast = subscribeEocBroadcast((msg) => {
      if (msg.type === 'NETWORK_HEALTH_UPDATED' && msg.snapshot) {
        setNetworkHealth(msg.snapshot);
      }
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('storage', onStorage);
      unsubscribeBroadcast();
    };
  }, []);

  // Client-only wallboard slide rotation (pure local UI view cycle — never polls cloud APIs)
  useEffect(() => {
    if (!isRotating) return;
    const timer = window.setTimeout(() => {
      setActiveView((prev) => getNextRotationView(prev));
    }, rotationSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [isRotating, rotationSeconds, activeView]);

  const scopedIncidents = useMemo(
    () => snapshot.incidents.filter((i) => i.is_exercise === exerciseFlag),
    [snapshot.incidents, exerciseFlag]
  );
  const activeIncident =
    scopedIncidents.find((i) => i.id === activeIncidentId) ||
    scopedIncidents[0] ||
    snapshot.incidents.find(
      (i) => i.id === (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID)
    );

  const scopedLogs = useMemo(
    () => snapshot.incident_logs.filter((l) => l.is_exercise === exerciseFlag),
    [snapshot.incident_logs, exerciseFlag]
  );
  const recentLogs = useMemo(() => scopedLogs.slice(-8).reverse(), [scopedLogs]);
  const unconfirmedLogsCount = useMemo(
    () => scopedLogs.filter((l) => l.verification_status === 'UNCONFIRMED').length,
    [scopedLogs]
  );
  const aarObservationCount = useMemo(
    () => scopedLogs.filter((l) => l.is_aar_observation === 1).length,
    [scopedLogs]
  );

  const scopedMissions = useMemo(
    () => snapshot.mission_assignments.filter((m) => m.is_exercise === exerciseFlag),
    [snapshot.mission_assignments, exerciseFlag]
  );
  const activeMissionsCount = useMemo(
    () => scopedMissions.filter((m) => m.status !== 'COMPLETED' && m.status !== 'CANCELLED').length,
    [scopedMissions]
  );
  const scopedCosts = useMemo(
    () => snapshot.cost_entries.filter((c) => c.is_exercise === exerciseFlag),
    [snapshot.cost_entries, exerciseFlag]
  );
  const scopedAllocs = useMemo(
    () => snapshot.mission_allocations.filter((a) => a.is_exercise === exerciseFlag),
    [snapshot.mission_allocations, exerciseFlag]
  );
  const activeThreshold = useMemo(
    () => snapshot.fema_thresholds.slice().sort((a, b) => b.fiscal_year - a.fiscal_year)[0],
    [snapshot.fema_thresholds]
  );

  const financeSummary = useMemo(
    () =>
      summarizeIncidentFinance(
        scopedCosts,
        scopedAllocs,
        snapshot.personnel_roster,
        snapshot.resource_catalog,
        activeThreshold,
        'RESPONSE'
      ),
    [
      scopedCosts,
      scopedAllocs,
      snapshot.personnel_roster,
      snapshot.resource_catalog,
      activeThreshold,
    ]
  );

  const prioritySignals = useMemo(
    () => summarizePrioritySignals(persistedSignals, 5),
    [persistedSignals]
  );
  const regionalEoc = useMemo(
    () => summarizeRegionalEocBoard(eocStatusState),
    [eocStatusState]
  );

  const phaseChecklistTotal = phaseMeta.checklist.length;
  const phaseChecklistDone = phaseMeta.checklist.filter((_, idx) =>
    completedChecklistKeys.includes(`${phaseMeta.id}:${idx}`)
  ).length;

  const handleToggleRotation = () => {
    setIsRotating((prev) => {
      const next = !prev;
      if (next && activeView === 'OVERVIEW') {
        setActiveView(WALLBOARD_ROTATION_VIEWS[0]);
      }
      setActionNotice(
        next
          ? `Wallboard rotation active (cycling every ${rotationSeconds}s; click Pause or select any view to hold).`
          : 'Wallboard rotation paused.'
      );
      return next;
    });
  };

  const handleSelectView = (viewId: DashboardDisplayViewId) => {
    setActiveView(viewId);
    if (viewId === 'OVERVIEW' && isRotating) {
      setIsRotating(false);
    }
  };

  const showPostureSignals = activeView === 'OVERVIEW' || activeView === 'POSTURE_SIGNALS';
  const showRegionalTelemetry = activeView === 'OVERVIEW' || activeView === 'REGIONAL_TELEMETRY';
  const showOperationsLog = activeView === 'OVERVIEW' || activeView === 'OPERATIONS_LOG';
  const rotationSlideIndex = WALLBOARD_ROTATION_VIEWS.indexOf(activeView);

  return (
    <div className="cem-workspace-container space-y-5">
      {/* Header + Display Environment & Wallboard Rotation Controls */}
      <header className="border-b border-zinc-800 pb-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5 m-0">
                <Activity size={24} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>EOC &amp; Watch Center Dashboard</span>
              </h1>
              <HelpTip
                label="At-a-Glance Dashboard & Display Modes"
                text="View active posture, priority hazard signals, regional EOC status, network/sync health, and recent logs from the local SQLite ledger. Switch between Compact / Wallboard, Standard / Desktop, and Touch / Field modes, or enable optional wallboard slide rotation with full play/pause control."
              />
            </div>
            <p className="text-xs sm:text-sm text-slate-200 m-0">
              <strong>{activeIncident?.name || 'Cascadia Watch Center'}</strong> · {levelMeta.headerLabel} ·{' '}
              {phaseMeta.shortLabel} ({phaseChecklistDone}/{phaseChecklistTotal} readiness items) ·{' '}
              {isExerciseMode
                ? `Exercise Mode (${exerciseName || 'Drill Isolated'})`
                : 'Live Operations'}
            </p>
          </div>

          {/* Quiet Non-Button Connectivity Readout */}
          <div
            className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-200 shrink-0"
            title="Local-first SQLite persistence stays operational offline; cloud polling is disabled"
          >
            <span className="inline-flex items-center gap-1.5">
              {browserOnline ? (
                <Wifi size={15} className="text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff size={15} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
              )}
              <span>{browserOnline ? 'WAN Online' : 'Offline · Local SQLite Active'}</span>
            </span>
            {networkHealth && (
              <span className="text-slate-300">
                · Net Health: {networkHealth.overallLabel}
              </span>
            )}
          </div>
        </div>

        {/* Display Environment + Wallboard Rotation Controls */}
        <div className="pt-2.5 border-t border-[#243454] flex flex-wrap items-center justify-between gap-3">
          {/* Density Mode Selector */}
          <div
            role="group"
            aria-label="Display density mode"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-300 mr-1 inline-flex items-center gap-1">
              <Monitor size={13} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Display:</span>
            </span>
            {DASHBOARD_DENSITY_OPTIONS.map((opt) => {
              const selected = density === opt.mode;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  aria-pressed={selected}
                  title={opt.description}
                  onClick={() => {
                    setDensity(opt.mode);
                    setActionNotice(`Display density switched to ${opt.label}.`);
                  }}
                  className={`adaptive-control px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                      : 'bg-[#0d182e] text-slate-100 border-[#2e4570] hover:border-[#FBBF24]/70'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Direct View Selector + Optional Wallboard Rotation */}
          <div
            role="region"
            aria-label="Wallboard display view and rotation controls"
            className="flex flex-wrap items-center gap-1.5"
          >
            <div role="tablist" aria-label="Dashboard focus views" className="flex flex-wrap items-center gap-1">
              {DASHBOARD_VIEW_META.map((v) => {
                const selected = activeView === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    title={v.description}
                    onClick={() => handleSelectView(v.id)}
                    className={`adaptive-control px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#1c2847] text-[#FBBF24] border-[#FBBF24]'
                        : 'bg-[#0b0f19] text-slate-200 border-[#273b61] hover:border-[#FBBF24]/70'
                    }`}
                  >
                    {v.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleRotation}
              aria-pressed={isRotating}
              aria-label={isRotating ? 'Pause wallboard display rotation' : 'Start wallboard display rotation'}
              title={
                isRotating
                  ? 'Pause automatic wallboard view cycling'
                  : 'Rotate between Signals, Regional Health, and Operations Log for EOC wallboards (local UI only; zero cloud polling)'
              }
              className={`adaptive-control px-2.5 py-1 rounded-lg text-xs font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                isRotating
                  ? 'bg-emerald-900/90 text-emerald-100 border-emerald-500'
                  : 'bg-[#131B2F] text-slate-100 border-[#334873] hover:border-[#FBBF24]'
              }`}
            >
              {isRotating ? (
                <>
                  <Pause size={13} aria-hidden="true" />
                  <span>Pause Rotation</span>
                </>
              ) : (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>Rotate Display</span>
                </>
              )}
            </button>

            <label className="sr-only" htmlFor="dashboard-rotation-interval">
              Wallboard rotation interval
            </label>
            <select
              id="dashboard-rotation-interval"
              aria-label="Wallboard rotation interval"
              title="Seconds per slide when wallboard display rotation is active"
              value={rotationSeconds}
              onChange={(e) => setRotationSeconds(Number(e.target.value))}
              className="eoc-input adaptive-control w-auto py-1 px-2 text-xs font-bold"
            >
              {ROTATION_INTERVAL_SECONDS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}s
                </option>
              ))}
            </select>
          </div>
        </div>

        {isRotating && rotationSlideIndex >= 0 && (
          <div
            role="status"
            aria-live="polite"
            className="text-xs font-semibold text-emerald-200 flex items-center gap-2"
          >
            <CheckCircle2 size={14} className="text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              Wallboard Rotation Active — View {rotationSlideIndex + 1} of{' '}
              {WALLBOARD_ROTATION_VIEWS.length} ({DASHBOARD_VIEW_META.find((v) => v.id === activeView)?.label}) ·
              Advancing every {rotationSeconds}s
            </span>
          </div>
        )}
      </header>

      {actionNotice && (
        <div
          role="status"
          aria-live="polite"
          className="text-xs font-semibold px-3 py-2 rounded-md border border-[#355080] bg-[#0d182e] text-slate-100"
        >
          {actionNotice}
        </div>
      )}

      {/* At-a-Glance Summary KPI Strip (4 container-query tiles, zero fake buttons) */}
      <div className="cem-kpi-grid" aria-label="Operational posture summary">
        <div className="glass-card adaptive-card space-y-1 min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <ShieldAlert size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Active Posture</span>
          </div>
          <div className="text-lg font-extrabold text-[#f8fafc] break-words">{levelMeta.title}</div>
          <div className="text-xs text-slate-300">
            {phaseMeta.shortLabel} · {phaseChecklistDone}/{phaseChecklistTotal} readiness items
          </div>
        </div>

        <div className="glass-card adaptive-card space-y-1 min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <AlertOctagon size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Priority Signals</span>
          </div>
          <div className="text-lg font-extrabold text-[#f8fafc]">
            {prioritySignals.activeCount} Active
          </div>
          <div className="text-xs text-slate-300">
            {prioritySignals.criticalCount} Critical · {prioritySignals.highCount} High
            {prioritySignals.tsunamiCount > 0 ? ` · ${prioritySignals.tsunamiCount} Tsunami` : ''}
          </div>
        </div>

        <div className="glass-card adaptive-card space-y-1 min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <Building2 size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Regional EOC Status</span>
          </div>
          <div className="text-lg font-extrabold text-[#f8fafc]">
            {regionalEoc.activatedCount > 0
              ? `${regionalEoc.activatedCount} Activated`
              : regionalEoc.standbyCount > 0
                ? `${regionalEoc.standbyCount} Standby`
                : `${regionalEoc.monitoringCount} Monitoring`}
          </div>
          <div className="text-xs text-slate-300">
            {regionalEoc.unreportedCount} Unreported · {regionalEoc.staleCount} Stale · AWC:{' '}
            {eocStatusState.seocAwc.condition}
          </div>
        </div>

        <div className="glass-card adaptive-card space-y-1 min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
            <DollarSign size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>FEMA PA Threshold</span>
          </div>
          <div className="text-lg font-extrabold text-[#f8fafc]">
            ${Math.round(financeSummary.grandTotalUsd).toLocaleString()}
          </div>
          <div className="text-xs text-slate-300">
            {financeSummary.thresholdPercent.toFixed(1)}% of FY{activeThreshold?.fiscal_year ?? 2026}{' '}
            (${Math.round(financeSummary.thresholdUsd).toLocaleString()}) · {activeMissionsCount} active
            assignment(s)
          </div>
        </div>
      </div>

      {/* Main Operational Grid (adapts cleanly across mobile, tablet, desktop, and EOC wallboards) */}
      <div className={activeView === 'OVERVIEW' ? 'cem-wallboard-grid' : 'space-y-4'}>
        {/* Panel 1: Priority Hazard Signals + Next-Step Report/Log Actions */}
        {showPostureSignals && (
          <section
            aria-labelledby="dash-signals-heading"
            className="glass-card adaptive-card space-y-4 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243454] pb-2.5">
              <h2
                id="dash-signals-heading"
                className="text-base font-extrabold text-[#f1f5f9] flex items-center gap-2 m-0"
              >
                <Radio size={17} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>Priority Hazard Signals</span>
              </h2>
              <button
                type="button"
                onClick={() => requestNavigateToModule('watch-officer-desk')}
                title="Open Watch Officer Desk for full hazard queue and report drafting"
                className="eoc-button adaptive-control px-2.5 py-1 text-xs"
              >
                Open Watch Desk
              </button>
            </div>

            {prioritySignals.topSignals.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-200 m-0">
                No elevated hazard signals cached yet. Open Watch Officer Desk to refresh USGS, NWS,
                NIFC, or Gmail watch feeds on demand.
              </p>
            ) : (
              <ul className="space-y-2 m-0 p-0 list-none" role="list">
                {prioritySignals.topSignals.map((item) => {
                  const sig = item.signal;
                  const sev = severityTagClass(item.tier);
                  const mapTarget = resolveSignalMapTarget(sig);
                  const flyCopy = describeSignalMapFlyTo(mapTarget);
                  return (
                    <li
                      key={sig.id}
                      className="p-3 rounded-lg bg-[#0d182e] border border-[#273b61] flex items-start justify-between gap-2.5 min-w-0"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={sev.className}>{sev.label}</span>
                          {item.hasTsunamiMessage && (
                            <span className="cem-severity-tag cem-hazard-tag--tsunami">TSUNAMI</span>
                          )}
                          {sig.verified === false && (
                            <span className="text-[11px] font-bold text-[#FBBF24]">[UNCONFIRMED]</span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-[#f8fafc] break-words">
                          {sig.title.replace(/^\[UNCONFIRMED\]\s*/i, '')}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {sig.sourceLabel || sig.source} · {sig.region} ·{' '}
                          {new Date(sig.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => requestSignalMapFlyTo(sig)}
                        aria-label={flyCopy.ariaLabel}
                        title={flyCopy.title}
                        className="cem-signal-action-btn text-sky-300 hover:text-[#FBBF24] shrink-0"
                      >
                        <Globe size={17} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Next-Step Report & Log Actions */}
            <div className="pt-2 border-t border-[#243454] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold uppercase tracking-wide text-[#FBBF24]">
                  Next-Step Report &amp; Log Actions
                </span>
                <span className="text-slate-300">
                  {reportDraftEntries.length} staged report item(s) · {unconfirmedLogsCount} log(s)
                  awaiting verification
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => requestNavigateToModule('watch-officer-desk')}
                  title="Draft Spot Report (SR), Incident Report (IR), DSAR, or IOR"
                  className="eoc-button-primary adaptive-control text-xs justify-start"
                >
                  <FileText size={15} aria-hidden="true" />
                  <span>Draft Watch Report (SR / IR / DSAR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestNavigateToModule('watch-center')}
                  title="Open Master Incident & Unit Log and Verification Queue"
                  className="eoc-button adaptive-control text-xs justify-start"
                >
                  <ClipboardCheck size={15} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Log &amp; Verify Watch Entries ({unconfirmedLogsCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestNavigateToModule('executive-sitrep')}
                  title="Compile Executive Situation Report with 8 FEMA Community Lifelines"
                  className="eoc-button adaptive-control text-xs justify-start"
                >
                  <FileText size={15} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Executive SitRep &amp; Lifelines</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestNavigateToModule('gis-cop-suite')}
                  title="Open Regional Hazard & Common Operating Picture Map"
                  className="eoc-button adaptive-control text-xs justify-start"
                >
                  <MapIcon size={15} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Regional Hazard Map</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Panel 2: Regional Jurisdiction Status & Key Telemetry / Sync Health */}
        {showRegionalTelemetry && (
          <section
            aria-labelledby="dash-regional-heading"
            className="glass-card adaptive-card space-y-4 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243454] pb-2.5">
              <h2
                id="dash-regional-heading"
                className="text-base font-extrabold text-[#f1f5f9] flex items-center gap-2 m-0"
              >
                <Building2 size={17} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>Regional EOC Status &amp; System Health</span>
              </h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => requestNavigateToModule('network-connection-manager')}
                  title="Open Network Connection Manager to run on-demand WAN, sync, and off-grid diagnostics"
                  className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                >
                  <Wifi size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Connection Manager</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestNavigateToModule('build-handoff-log')}
                  title="Open Build & Change Handoff Log with version stamps, Git commit refs, and local backup fallback notes"
                  className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                >
                  <FileCode2 size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Handoff Log</span>
                </button>
              </div>
            </div>

            {/* Quiet Non-Button Regional Jurisdiction Status Rows */}
            <ul className="space-y-2 m-0 p-0 list-none" role="list">
              {regionalEoc.rows.map(({ record, stale, statusText }) => {
                const tip = buildJurisdictionStatusTooltip(record, stale);
                return (
                  <li
                    key={record.id}
                    title={tip}
                    className="px-3 py-2 rounded-lg bg-[#0d182e] border border-[#273b61] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#f8fafc]">{record.name}</span>
                      <span className="text-slate-300 ml-2">
                        {record.updatedAt
                          ? `Upd ${new Date(record.updatedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : 'Awaiting Report'}
                      </span>
                    </div>
                    <span className={eocStatusLabelClass(record.status, stale)}>
                      <span className="cem-eoc-status-dot" aria-hidden="true" />
                      <span>{statusText}</span>
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Telemetry, Sync & FEMA Threshold Summary */}
            <div className="p-3 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold uppercase tracking-wide text-[#FBBF24]">
                  Telemetry &amp; Local-First Sync Summary
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-200">
                  {browserOnline ? (
                    <CheckCircle2 size={14} className="text-emerald-400" aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={14} className="text-[#FBBF24]" aria-hidden="true" />
                  )}
                  <span>
                    {networkHealth
                      ? `${networkHealth.overallLabel} · PowerSync ${networkHealth.powersyncLabel}`
                      : browserOnline
                        ? 'Local SQLite Ready · WAN Online'
                        : 'Local SQLite Ready · Offline Mode'}
                  </span>
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-slate-200 font-semibold">
                  <span>FEMA PA Threshold Progress (FY{activeThreshold?.fiscal_year ?? 2026})</span>
                  <span>
                    ${Math.round(financeSummary.grandTotalUsd).toLocaleString()} / $
                    {Math.round(financeSummary.thresholdUsd).toLocaleString()} (
                    {financeSummary.thresholdPercent.toFixed(1)}%)
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="FEMA Public Assistance threshold progress"
                  aria-valuenow={Math.min(100, Math.round(financeSummary.thresholdPercent))}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2.5 w-full rounded-full bg-[#162544] overflow-hidden border border-[#2e4570]"
                >
                  <div
                    className="h-full bg-[#FBBF24] transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, financeSummary.thresholdPercent))}%` }}
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Panel 3: Active Operations & Recent Watch Center Log */}
        {showOperationsLog && (
          <section
            aria-labelledby="dash-log-heading"
            className={`glass-card adaptive-card space-y-3 min-w-0 ${
              activeView === 'OVERVIEW' ? 'lg:col-span-2' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243454] pb-2.5">
              <h2
                id="dash-log-heading"
                className="text-base font-extrabold text-[#f1f5f9] flex items-center gap-2 m-0"
              >
                <BookOpen size={17} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>Active Watch Center Log &amp; Operations Summary</span>
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-semibold">
                <span>Assignments: {activeMissionsCount}</span>
                <span>Personnel: {snapshot.personnel_roster.length}</span>
                <span>Resources: {snapshot.resource_catalog.length}</span>
                <span>[AAR-OBSERVATION]: {aarObservationCount}</span>
              </div>
            </div>

            {recentLogs.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-200 m-0">
                No Watch Center log entries recorded in{' '}
                {isExerciseMode ? 'Exercise Mode' : 'Live Operations'} yet. Use Incident &amp; Unit
                Logs or promote a hazard signal to begin the operational timeline.
              </p>
            ) : (
              <ul className="space-y-2 m-0 p-0 list-none max-h-72 overflow-y-auto custom-scroll" role="list">
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="p-3 rounded-lg bg-[#0d182e] border border-[#273b61] space-y-1 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-200">
                        {log.verification_status === 'UNCONFIRMED' && (
                          <span className="text-[#FBBF24] mr-1.5">[UNCONFIRMED]</span>
                        )}
                        {log.is_aar_observation === 1 && (
                          <span className="text-sky-300 mr-1.5">[AAR-OBSERVATION]</span>
                        )}
                        {log.summary}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>Source: {log.source_attribution}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={log.entry_timestamp}>
                        {new Date(log.entry_timestamp).toLocaleString()}
                      </time>
                      <span aria-hidden="true">·</span>
                      <span>{log.source_type}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
