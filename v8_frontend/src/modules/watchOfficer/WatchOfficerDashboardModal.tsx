import React, { useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  X,
  Mail,
  Activity,
  CloudRain,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import type { EvaluatedSignal } from './signalTriageEngine';
import {
  resolveIncomingSenderCategory,
  resolveIncomingSenderGroup,
  SENDER_GROUP_CATEGORY_META,
  type FeedAreaFilter,
  type SenderGroupCategory,
} from './signalColumnHelpers';

interface WatchOfficerDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  incomingSignals: EvaluatedSignal[];
  earthquakeSignals: EvaluatedSignal[];
  weatherSignals: EvaluatedSignal[];
  acknowledgedIds: Record<string, boolean>;
  onJumpToEmails: (senderFilter?: string) => void;
  onJumpToEarthquakes: (area?: FeedAreaFilter) => void;
  onJumpToWeather: () => void;
}

export const WatchOfficerDashboardModal: React.FC<WatchOfficerDashboardModalProps> = ({
  isOpen,
  onClose,
  incomingSignals,
  earthquakeSignals,
  weatherSignals,
  acknowledgedIds,
  onJumpToEmails,
  onJumpToEarthquakes,
  onJumpToWeather,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const stats = useMemo(() => {
    const all = [...incomingSignals, ...earthquakeSignals, ...weatherSignals];
    const total = all.length;
    const reviewed = all.filter((i) => Boolean(acknowledgedIds[i.signal.id])).length;
    const unreviewed = Math.max(0, total - reviewed);
    const urgent = all.filter(
      (i) => i.tier === 'RED' || i.tier === 'ORANGE' || i.hasTsunamiMessage
    ).length;
    const unverified = all.filter((i) => i.signal.verified === false).length;

    // Emails grouped by operational category
    const emailByCat: Record<
      SenderGroupCategory,
      { total: number; unreviewed: number; senders: Map<string, number> }
    > = {
      HAZARD_ALERTS: { total: 0, unreviewed: 0, senders: new Map() },
      FEDERAL_REPORTS: { total: 0, unreviewed: 0, senders: new Map() },
      JURISDICTIONS: { total: 0, unreviewed: 0, senders: new Map() },
      OTHER: { total: 0, unreviewed: 0, senders: new Map() },
    };

    for (const item of incomingSignals) {
      const group = resolveIncomingSenderGroup(item.signal);
      const cat = resolveIncomingSenderCategory(group);
      const bucket = emailByCat[cat];
      bucket.total += 1;
      if (!acknowledgedIds[item.signal.id]) bucket.unreviewed += 1;
      bucket.senders.set(group, (bucket.senders.get(group) || 0) + 1);
    }

    // Earthquakes by jurisdiction
    const quakes = {
      waState: { total: 0, unreviewed: 0 },
      pnwBuffer: { total: 0, unreviewed: 0 },
      outsidePnw: { total: 0, unreviewed: 0 },
    };
    for (const item of earthquakeSignals) {
      const isUnrev = !acknowledgedIds[item.signal.id];
      if (item.inWashingtonState) {
        quakes.waState.total += 1;
        if (isUnrev) quakes.waState.unreviewed += 1;
      } else if (item.isPnwPriorityZone) {
        quakes.pnwBuffer.total += 1;
        if (isUnrev) quakes.pnwBuffer.unreviewed += 1;
      } else {
        quakes.outsidePnw.total += 1;
        if (isUnrev) quakes.outsidePnw.unreviewed += 1;
      }
    }

    // Weather alerts by severity
    const weather = {
      warning: { total: 0, unreviewed: 0 },
      watch: { total: 0, unreviewed: 0 },
      advisory: { total: 0, unreviewed: 0 },
      routine: { total: 0, unreviewed: 0 },
    };
    for (const item of weatherSignals) {
      const isUnrev = !acknowledgedIds[item.signal.id];
      if (item.tier === 'RED') {
        weather.warning.total += 1;
        if (isUnrev) weather.warning.unreviewed += 1;
      } else if (item.tier === 'ORANGE') {
        weather.watch.total += 1;
        if (isUnrev) weather.watch.unreviewed += 1;
      } else if (item.tier === 'YELLOW') {
        weather.advisory.total += 1;
        if (isUnrev) weather.advisory.unreviewed += 1;
      } else {
        weather.routine.total += 1;
        if (isUnrev) weather.routine.unreviewed += 1;
      }
    }

    return { total, reviewed, unreviewed, urgent, unverified, emailByCat, quakes, weather };
  }, [incomingSignals, earthquakeSignals, weatherSignals, acknowledgedIds]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-dashboard-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-[96vw] max-w-[1600px] min-h-[85vh] max-h-[95vh] overflow-y-auto rounded-2xl bg-[#0b1220] border-2 border-[#E0A905]/60 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-7 py-4 bg-[#0f172a] border-b border-slate-700/80">
          <div className="flex items-center gap-3 min-w-0">
            <LayoutDashboard size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
            <div>
              <h2
                id="watch-dashboard-modal-title"
                className="text-2xl font-black uppercase tracking-wider text-zinc-100 leading-tight m-0"
              >
                Watch Officer Snapshot Dashboard
              </h2>
              <p className="text-sm text-slate-400 m-0">
                At-a-glance status of unreviewed emails, earthquakes by jurisdiction, and weather alerts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Watch Officer Snapshot Dashboard"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="p-7 space-y-7 flex-1 flex flex-col">
          {/* Top 4 Executive Totals */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-xl bg-[#0f172a] border border-slate-700 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Active Signals
              </div>
              <div className="text-5xl font-black text-slate-100 tabular-nums mt-2 leading-none">
                {stats.total}
              </div>
              <div className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-400" aria-hidden="true" />
                <span>{stats.reviewed} reviewed</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#0f172a] border-2 border-sky-500/60 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Needing Review
              </div>
              <div className="text-5xl font-black text-sky-200 tabular-nums mt-2 leading-none">
                {stats.unreviewed}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                Across emails, seismic &amp; weather
              </div>
            </div>

            <div className="rounded-xl bg-[#0f172a] border-2 border-red-500/70 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-red-300">
                Urgent / Warning
              </div>
              <div className="text-5xl font-black text-red-400 tabular-nums mt-2 leading-none">
                {stats.urgent}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                Critical, High, or Tsunami
              </div>
            </div>

            <div className="rounded-xl bg-[#0f172a] border-2 border-amber-500/60 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Unverified Leads
              </div>
              <div className="text-5xl font-black text-amber-300 tabular-nums mt-2 leading-none">
                {stats.unverified}
              </div>
              <div className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                <AlertTriangle size={14} className="text-amber-400" aria-hidden="true" />
                <span>Pending confirmation</span>
              </div>
            </div>
          </div>

          {/* 3-Column Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1">
            {/* 1. Incoming Emails by Category */}
            <section className="rounded-xl bg-[#0f172a] border border-sky-500/40 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-sky-900/50 border-b border-sky-500/30">
                <h3 className="text-xs font-black uppercase tracking-wider text-sky-200 flex items-center gap-1.5 m-0">
                  <Mail size={14} aria-hidden="true" />
                  <span>Emails by Category</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToEmails('ALL');
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-200 hover:text-[#E0A905] bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span>View</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 space-y-2 flex-1">
                {SENDER_GROUP_CATEGORY_META.map((cat) => {
                  const bucket = stats.emailByCat[cat.key];
                  return (
                    <div
                      key={cat.key}
                      className="rounded-lg bg-[#0b1220] border border-slate-700/80 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {cat.label}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {bucket.unreviewed} unreviewed of {bucket.total}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-black tabular-nums shrink-0 ${
                          bucket.unreviewed > 0
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {bucket.unreviewed}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Earthquakes by Jurisdiction */}
            <section className="rounded-xl bg-[#0f172a] border border-amber-500/40 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-amber-900/35 border-b border-amber-500/30">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-200 flex items-center gap-1.5 m-0">
                  <Activity size={14} aria-hidden="true" />
                  <span>Earthquakes by Zone</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToEarthquakes('ALL');
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200 hover:text-[#E0A905] bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span>View</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 space-y-2 flex-1">
                {[
                  {
                    label: 'Washington State',
                    area: 'WA_ONLY' as FeedAreaFilter,
                    data: stats.quakes.waState,
                    accent: 'text-amber-300',
                  },
                  {
                    label: 'PNW Border (OR/ID/BC)',
                    area: 'PNW_PRIORITY' as FeedAreaFilter,
                    data: stats.quakes.pnwBuffer,
                    accent: 'text-sky-200',
                  },
                  {
                    label: 'Pacific / Outside PNW',
                    area: 'ALL' as FeedAreaFilter,
                    data: stats.quakes.outsidePnw,
                    accent: 'text-slate-300',
                  },
                ].map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => {
                      onJumpToEarthquakes(row.area);
                      onClose();
                    }}
                    className="w-full text-left rounded-lg bg-[#0b1220] hover:bg-slate-800/80 border border-slate-700/80 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {row.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {row.data.unreviewed} unreviewed of {row.data.total}
                      </div>
                    </div>
                    <span className={`text-sm font-black tabular-nums shrink-0 ${row.accent}`}>
                      {row.data.total}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* 3. Weather Alerts by Severity */}
            <section className="rounded-xl bg-[#0f172a] border border-slate-600/60 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-800/80 border-b border-slate-700">
                <h3 className="text-xs font-black uppercase tracking-wider text-sky-200 flex items-center gap-1.5 m-0">
                  <CloudRain size={14} aria-hidden="true" />
                  <span>Weather by Severity</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToWeather();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-200 hover:text-[#E0A905] bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span>View</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 space-y-2 flex-1">
                {[
                  { label: 'Warning / Critical', data: stats.weather.warning, tone: 'text-red-400 border-red-500/40' },
                  { label: 'Watch / Elevated', data: stats.weather.watch, tone: 'text-orange-300 border-orange-400/40' },
                  { label: 'Advisory', data: stats.weather.advisory, tone: 'text-yellow-300 border-yellow-400/40' },
                  { label: 'Routine / Info', data: stats.weather.routine, tone: 'text-slate-300 border-slate-700' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`rounded-lg bg-[#0b1220] border ${row.tone} px-3 py-2 flex items-center justify-between gap-2`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {row.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {row.data.unreviewed} unreviewed of {row.data.total}
                      </div>
                    </div>
                    <span className="text-sm font-black tabular-nums shrink-0">
                      {row.data.total}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
