import React, { useState } from 'react';
import {
  Building2,
  AlertOctagon,
  ShieldAlert,
  CheckCircle2,
  Pencil,
  X,
  Activity,
  FilePlus2,
  ChevronDown,
  ChevronUp,
  Globe,
} from 'lucide-react';
import {
  EOC_STATUS_LABELS,
  isJurisdictionStatusStale,
  STATUS_STALE_THRESHOLD_MS,
  TRACKED_JURISDICTION_ORDER,
  type JurisdictionEocBoardState,
  type JurisdictionEocRecord,
  type JurisdictionEocStatus,
  type SeocAwcCondition,
  type StatusUpdateChannel,
  type TrackedJurisdictionId,
} from './jurisdictionEocStatusStore';
import { HelpTip } from '../../components/ui/HelpTip';
import type { EarthquakeSwarmCluster } from './signalTriageEngine';

export function buildJurisdictionStatusTooltip(
  rec: JurisdictionEocRecord,
  stale: boolean
): string {
  const staleHours = Math.round(STATUS_STALE_THRESHOLD_MS / (60 * 60 * 1000));
  if (rec.status === 'UNREPORTED') {
    return `No EOC status report has been received yet for ${rec.name}. Status remains Unreported until an incoming SEOC/county report, Gmail alert, phone call, or radio update is logged.`;
  }
  const formattedTime = rec.updatedAt ? new Date(rec.updatedAt).toLocaleString() : 'unknown time';
  if (stale) {
    return `${rec.name} was last reported as ${EOC_STATUS_LABELS[rec.status]} (${formattedTime} via ${rec.sourceLabel}), which is over ${staleHours} hours old (stale). Confirm current posture via SEOC report, phone, or radio.`;
  }
  return `${rec.name}: ${EOC_STATUS_LABELS[rec.status]} (reported ${formattedTime} via ${rec.sourceLabel}).${
    rec.note ? ` ${rec.note}` : ''
  }`;
}

interface JurisdictionEocStatusBoardProps {
  state: JurisdictionEocBoardState;
  swarms: EarthquakeSwarmCluster[];
  onUpdateJurisdiction: (
    id: TrackedJurisdictionId,
    patch: {
      status: JurisdictionEocStatus;
      note?: string;
      sourceChannel?: StatusUpdateChannel;
      sourceLabel?: string;
      updatedBy?: string;
      verified?: boolean;
    }
  ) => void;
  onUpdateAwc: (patch: {
    condition?: SeocAwcCondition;
    headline?: string;
    detail?: string;
    sourceLabel?: string;
    acknowledged?: boolean;
  }) => void;
  onAddSwarmToReport?: (swarm: EarthquakeSwarmCluster) => void;
  onFlyToSwarm?: (swarm: EarthquakeSwarmCluster) => void;
  onDismissSwarm?: (swarm: EarthquakeSwarmCluster) => void;
  onClearAllSwarms?: () => void;
  dismissedSwarmCount?: number;
  onRestoreDismissedSwarms?: () => void;
  onAddAwcToReport?: () => void;
  onFlyToAwc?: () => void;
}

const CHANNEL_LABELS: Record<StatusUpdateChannel, string> = {
  AWAITING_REPORT: 'Awaiting Report',
  SEOC_REPORT: 'SEOC Report',
  GMAIL_ALERT: 'Gmail / Alert Email',
  PHONE: 'Phone',
  RADIO: 'Radio',
  WATCH_OFFICER: 'Watch Officer',
};

export const JurisdictionEocStatusBoard: React.FC<JurisdictionEocStatusBoardProps> = ({
  state,
  swarms,
  onUpdateJurisdiction,
  onUpdateAwc,
  onAddSwarmToReport,
  onFlyToSwarm,
  onDismissSwarm,
  onClearAllSwarms,
  dismissedSwarmCount = 0,
  onRestoreDismissedSwarms,
  onAddAwcToReport,
  onFlyToAwc,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [editingId, setEditingId] = useState<TrackedJurisdictionId | null>(null);
  const [draftStatus, setDraftStatus] = useState<JurisdictionEocStatus>('UNREPORTED');
  const [draftChannel, setDraftChannel] = useState<StatusUpdateChannel>('SEOC_REPORT');
  const [draftNote, setDraftNote] = useState('');

  const [editingAwc, setEditingAwc] = useState(false);
  const [awcCondition, setAwcCondition] = useState<SeocAwcCondition>(state.seocAwc.condition);
  const [awcHeadline, setAwcHeadline] = useState(state.seocAwc.headline);
  const [awcDetail, setAwcDetail] = useState(state.seocAwc.detail);

  const openEditor = (id: TrackedJurisdictionId) => {
    const rec = state.jurisdictions[id];
    setEditingAwc(false);
    setEditingId(id);
    setDraftStatus(rec.status);
    setDraftChannel(rec.sourceChannel === 'AWAITING_REPORT' ? 'SEOC_REPORT' : rec.sourceChannel);
    setDraftNote(rec.status === 'UNREPORTED' ? '' : rec.note);
  };

  const handleSaveJurisdiction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    onUpdateJurisdiction(editingId, {
      status: draftStatus,
      note:
        draftNote.trim() ||
        (draftStatus === 'UNREPORTED'
          ? 'Awaiting incoming SEOC/county report or Watch Officer update.'
          : `${EOC_STATUS_LABELS[draftStatus]} reported via ${CHANNEL_LABELS[draftChannel]}.`),
      sourceChannel: draftStatus === 'UNREPORTED' ? 'AWAITING_REPORT' : draftChannel,
      sourceLabel: draftStatus === 'UNREPORTED' ? 'No report received' : CHANNEL_LABELS[draftChannel],
      verified: draftStatus !== 'UNREPORTED',
    });
    setEditingId(null);
  };

  const handleSaveAwc = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAwc({
      condition: awcCondition,
      headline:
        awcHeadline.trim() ||
        (awcCondition === 'OUTAGE'
          ? 'SEOC Alert & Warning Center Outage Reported'
          : awcCondition === 'DEGRADED_IMPACT'
            ? 'SEOC Alert & Warning Center Service Impact'
            : awcCondition === 'RESTORED'
              ? 'SEOC Alert & Warning Center Restored'
              : 'SEOC Alert & Warning Center — Normal Operations'),
      detail: awcDetail.trim() || 'Updated manually by Watch Officer.',
      sourceLabel: 'Watch Officer Update',
      acknowledged: false,
    });
    setEditingAwc(false);
  };

  const statusLabelClass = (status: JurisdictionEocStatus, stale: boolean): string => {
    if (status === 'UNREPORTED') {
      return 'cem-eoc-status-label cem-eoc-status-label--unreported';
    }
    if (stale) {
      return 'cem-eoc-status-label cem-eoc-status-label--stale';
    }
    if (status === 'ACTIVATED') {
      return 'cem-eoc-status-label cem-eoc-status-label--activated';
    }
    if (status === 'STANDBY') {
      return 'cem-eoc-status-label cem-eoc-status-label--standby';
    }
    return 'cem-eoc-status-label cem-eoc-status-label--monitoring';
  };

  const showAwcBanner = state.seocAwc.condition !== 'NORMAL' && !state.seocAwc.acknowledged;

  return (
    <div className="space-y-2.5">
      {/* Prominent SEOC Alert & Warning Center Alert Banner */}
      {showAwcBanner && (
        <div
          role="alert"
          className={`p-3 rounded-lg border-l-4 border space-y-1.5 ${
            state.seocAwc.condition === 'OUTAGE'
              ? 'bg-red-950/85 border-red-500 border-l-[#DC2626] text-red-100'
              : state.seocAwc.condition === 'DEGRADED_IMPACT'
                ? 'bg-amber-950/85 border-orange-400 border-l-[#EA580C] text-amber-100'
                : 'bg-emerald-950/80 border-emerald-500 border-l-emerald-400 text-emerald-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
              {state.seocAwc.condition === 'OUTAGE' ? (
                <AlertOctagon size={15} className="text-red-300 shrink-0" aria-hidden="true" />
              ) : state.seocAwc.condition === 'RESTORED' ? (
                <CheckCircle2 size={15} className="text-emerald-300 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert size={15} className="text-orange-300 shrink-0" aria-hidden="true" />
              )}
              <span>
                SEOC ALERT &amp; WARNING CENTER —{' '}
                {state.seocAwc.condition === 'OUTAGE'
                  ? 'OUTAGE'
                  : state.seocAwc.condition === 'DEGRADED_IMPACT'
                    ? 'IMPACT / DEGRADED'
                    : 'RESTORED'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {onFlyToAwc && (
                <button
                  type="button"
                  onClick={onFlyToAwc}
                  aria-label="Fly to Camp Murray / WA SEOC on Regional Hazard Map"
                  title="Fly to Camp Murray / WA SEOC on Regional Hazard Map"
                  className="px-2 py-0.5 rounded bg-[#0b0f19]/70 hover:bg-[#0b0f19] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold border-0 cursor-pointer inline-flex items-center gap-1"
                >
                  <Globe size={12} aria-hidden="true" />
                  <span>Map</span>
                </button>
              )}
              {onAddAwcToReport && (
                <button
                  type="button"
                  onClick={onAddAwcToReport}
                  title="Insert this SEOC Alert & Warning Center notice into your active Spot Report"
                  className="px-2 py-0.5 rounded bg-[#0b0f19]/70 hover:bg-[#0b0f19] text-[#FBBF24] text-[11px] font-bold border-0 cursor-pointer inline-flex items-center gap-1"
                >
                  <FilePlus2 size={12} aria-hidden="true" />
                  <span>Add to Report</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onUpdateAwc({ acknowledged: true })}
                title="Acknowledge and hide this SEOC Alert & Warning Center banner"
                className="px-2 py-0.5 rounded bg-black/30 hover:bg-black/50 text-current text-[11px] font-bold border-0 cursor-pointer"
              >
                Acknowledge
              </button>
            </div>
          </div>
          <div className="text-xs font-extrabold">{state.seocAwc.headline}</div>
          <div className="text-[11px] opacity-95">
            {state.seocAwc.detail} · Source: {state.seocAwc.sourceLabel}
            {state.seocAwc.updatedAt && ` · ${new Date(state.seocAwc.updatedAt).toLocaleString()}`}
          </div>
        </div>
      )}

      {/* Earthquake Swarm Detection Banner */}
      {swarms.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-lg bg-amber-950/75 border border-[#FBBF24]/70 border-l-4 border-l-[#EA580C] space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#FBBF24]">
              <Activity size={15} className="text-orange-300 shrink-0" aria-hidden="true" />
              <span>EARTHQUAKE SWARM DETECTED ({swarms.length})</span>
            </div>
            {onClearAllSwarms && swarms.length > 1 && (
              <button
                type="button"
                onClick={onClearAllSwarms}
                aria-label="Clear all earthquake swarm alerts"
                title="Dismiss all active earthquake swarm banners (can be restored from the EOC status bar)"
                className="px-2 py-0.5 rounded bg-[#0b0f19]/85 hover:bg-[#0b0f19] text-slate-100 hover:text-white border border-amber-400/45 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
              >
                <X size={12} aria-hidden="true" />
                <span>Clear All</span>
              </button>
            )}
          </div>
          <ul className="space-y-1.5" role="list">
            {swarms.map((swarm) => (
              <li
                key={swarm.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100"
              >
                <span className="min-w-0 flex-1">
                  <strong>{swarm.regionLabel}:</strong> {swarm.eventCount} clustered quakes (M
                  {swarm.minMag.toFixed(1)}–M{swarm.maxMag.toFixed(1)}) over {swarm.windowHours} hr
                  {swarm.isPnwPriorityZone ? ' · PNW Priority Zone' : ''}.
                </span>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {onFlyToSwarm && (
                    <button
                      type="button"
                      onClick={() => onFlyToSwarm(swarm)}
                      aria-label={`Fly to ${swarm.regionLabel} earthquake swarm on Regional Hazard Map`}
                      title={`Fly to ${swarm.regionLabel} (${swarm.centerLat.toFixed(2)}°N, ${Math.abs(swarm.centerLon).toFixed(2)}°W) on Regional Hazard Map`}
                      className="px-2 py-0.5 rounded bg-[#0b0f19]/80 hover:bg-[#0b0f19] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold border-0 cursor-pointer inline-flex items-center gap-1 shrink-0"
                    >
                      <Globe size={12} aria-hidden="true" />
                      <span>Map</span>
                    </button>
                  )}
                  {onAddSwarmToReport && (
                    <button
                      type="button"
                      onClick={() => onAddSwarmToReport(swarm)}
                      title={`Add ${swarm.regionLabel} earthquake swarm summary to your active Spot Report`}
                      className="px-2 py-0.5 rounded bg-[#0b0f19]/80 hover:bg-[#0b0f19] text-[#FBBF24] text-[11px] font-bold border-0 cursor-pointer inline-flex items-center gap-1 shrink-0"
                    >
                      <FilePlus2 size={12} aria-hidden="true" />
                      <span>Add Swarm to Report</span>
                    </button>
                  )}
                  {onDismissSwarm && (
                    <button
                      type="button"
                      onClick={() => onDismissSwarm(swarm)}
                      aria-label={`Dismiss earthquake swarm alert for ${swarm.regionLabel}`}
                      title="Dismiss / Clear this earthquake swarm banner"
                      className="px-2 py-0.5 rounded bg-[#0b0f19]/85 hover:bg-[#0b0f19] text-slate-100 hover:text-white border border-amber-400/45 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
                    >
                      <X size={12} aria-hidden="true" />
                      <span>Dismiss</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Report-Driven Regional EOC Status Strip */}
      <div className="p-3 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Building2 size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
              Regional EOC Status (Report-Driven)
            </span>
            <HelpTip
              label="Regional EOC Status & Staleness"
              text="Jurisdiction EOC statuses remain Unreported until confirmed by an incoming SEOC/county report, Gmail alert, phone call, or radio update. Reported statuses older than 12 hours are flagged as Stale until reconfirmed. Click any jurisdiction tile to log an update."
              floating
              iconSize={16}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {dismissedSwarmCount > 0 && onRestoreDismissedSwarms && (
              <button
                type="button"
                onClick={onRestoreDismissedSwarms}
                title="Restore previously dismissed earthquake swarm banners"
                className="px-2 py-0.5 rounded bg-[#162544] hover:bg-[#1f335c] text-[11px] font-bold text-amber-200 hover:text-[#FBBF24] border-0 cursor-pointer transition-colors"
              >
                Show Dismissed Swarms ({dismissedSwarmCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setAwcCondition(state.seocAwc.condition);
                setAwcHeadline(state.seocAwc.headline);
                setAwcDetail(state.seocAwc.detail);
                setEditingAwc((prev) => !prev);
              }}
              title="Log or update WA SEOC Alert & Warning Center outage, degradation, or restoration status"
              className="px-2 py-0.5 rounded bg-[#162544] hover:bg-[#1f335c] text-[11px] font-bold text-slate-200 hover:text-[#FBBF24] border-0 cursor-pointer transition-colors"
            >
              SEOC Alert &amp; Warning Status
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand Regional EOC Status' : 'Collapse Regional EOC Status'}
              title={collapsed ? 'Expand Regional EOC Status panel' : 'Collapse Regional EOC Status panel'}
              className="p-1 rounded bg-transparent hover:bg-[#162544] text-slate-300 hover:text-[#FBBF24] border-0 cursor-pointer"
            >
              {collapsed ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronUp size={15} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {!collapsed && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2">
              {TRACKED_JURISDICTION_ORDER.map((id) => {
                const rec = state.jurisdictions[id];
                const stale = isJurisdictionStatusStale(rec);
                const statusText =
                  rec.status === 'UNREPORTED'
                    ? 'UNREPORTED'
                    : stale
                      ? `${rec.status} · STALE`
                      : rec.status;
                const statusTooltip = buildJurisdictionStatusTooltip(rec, stale);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => openEditor(id)}
                    title={`${statusTooltip} Click to update via SEOC report, phone, or radio.`}
                    className={`text-left p-2 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                      editingId === id
                        ? 'bg-[#162544] border-[#FBBF24]'
                        : 'bg-[#0d182e] border-[#273b61] hover:border-[#FBBF24]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-extrabold text-slate-100 truncate">
                        {rec.shortName}
                      </span>
                      <Pencil size={11} className="text-slate-400 shrink-0" aria-hidden="true" />
                    </div>
                    <div>
                      <span
                        data-eoc-status-label={id}
                        title={statusTooltip}
                        className={statusLabelClass(rec.status, stale)}
                      >
                        <span className="cem-eoc-status-dot" aria-hidden="true" />
                        <span>{statusText}</span>
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {rec.updatedAt
                        ? `Upd: ${new Date(rec.updatedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Awaiting Report'}
                    </div>
                  </button>
                );
              })}
            </div>

            {editingId && (
              <form
                onSubmit={handleSaveJurisdiction}
                className="p-3 rounded-lg bg-[#0d182e] border border-[#FBBF24]/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#FBBF24]">
                    Update {state.jurisdictions[editingId].name} (Report / Phone / Radio)
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    aria-label="Close jurisdiction editor"
                    className="p-1 rounded bg-transparent text-slate-300 hover:text-white border-0 cursor-pointer"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label="Jurisdiction EOC status"
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as JurisdictionEocStatus)}
                    className="eoc-input adaptive-control text-xs font-bold"
                  >
                    <option value="UNREPORTED">Unreported / Awaiting Report</option>
                    <option value="MONITORING">Monitoring</option>
                    <option value="STANDBY">Standby</option>
                    <option value="ACTIVATED">Activated</option>
                  </select>
                  <select
                    aria-label="Report update channel"
                    value={draftChannel}
                    onChange={(e) => setDraftChannel(e.target.value as StatusUpdateChannel)}
                    className="eoc-input adaptive-control text-xs font-bold"
                  >
                    <option value="SEOC_REPORT">SEOC Report</option>
                    <option value="GMAIL_ALERT">Gmail / Alert Email</option>
                    <option value="PHONE">Phone</option>
                    <option value="RADIO">Radio</option>
                    <option value="WATCH_OFFICER">Watch Officer Direct</option>
                  </select>
                </div>
                <input
                  aria-label="Jurisdiction status note"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Note (e.g., Level 2 Partial Activation per SEOC morning call)"
                  className="eoc-input adaptive-control text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="eoc-button-primary adaptive-control px-3 py-1 text-xs">
                    Save EOC Status
                  </button>
                </div>
              </form>
            )}

            {editingAwc && (
              <form
                onSubmit={handleSaveAwc}
                className="p-3 rounded-lg bg-[#0d182e] border border-[#FBBF24]/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#FBBF24]">
                    Update SEOC Alert &amp; Warning Center Status
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingAwc(false)}
                    aria-label="Close SEOC Alert and Warning editor"
                    className="p-1 rounded bg-transparent text-slate-300 hover:text-white border-0 cursor-pointer"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label="SEOC Alert and Warning Center condition"
                    value={awcCondition}
                    onChange={(e) => setAwcCondition(e.target.value as SeocAwcCondition)}
                    className="eoc-input adaptive-control text-xs font-bold"
                  >
                    <option value="NORMAL">Normal / No Reported Disruption</option>
                    <option value="OUTAGE">OUTAGE — Alerting Unavailable / Down</option>
                    <option value="DEGRADED_IMPACT">IMPACT / DEGRADED — Limited Alerting</option>
                    <option value="RESTORED">RESTORED — Operations Resumed</option>
                  </select>
                  <input
                    aria-label="SEOC AWC headline"
                    value={awcHeadline}
                    onChange={(e) => setAwcHeadline(e.target.value)}
                    placeholder="Headline (e.g., SEOC Alert & Warning Center NAWAS Outage)"
                    className="eoc-input adaptive-control text-xs"
                  />
                </div>
                <input
                  aria-label="SEOC AWC detail"
                  value={awcDetail}
                  onChange={(e) => setAwcDetail(e.target.value)}
                  placeholder="Impact details, workaround channels, or restoration confirmation..."
                  className="eoc-input adaptive-control text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingAwc(false)}
                    className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="eoc-button-primary adaptive-control px-3 py-1 text-xs">
                    Save SEOC AWC Status
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
