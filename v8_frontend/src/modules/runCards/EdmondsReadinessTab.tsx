import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import {
  EDMONDS_DAILY_INDICATORS,
  EDMONDS_PHASED_STEPS,
  EDMONDS_SPOT_TRIGGERS,
  EDMONDS_WATCH_STATUS_META,
  formatMeshCoreSpotRep,
  loadEdmondsState,
  nextEdmondsStatus,
  saveEdmondsState,
  type EdmondsReadinessState,
  type EdmondsWatchStatus,
} from './edmondsReadinessModel';

export interface EdmondsReadinessTabProps {
  isExerciseMode: boolean;
}

export const EdmondsReadinessTab: React.FC<EdmondsReadinessTabProps> = ({
  isExerciseMode,
}) => {
  const [state, setState] = useState<EdmondsReadinessState>(() =>
    loadEdmondsState(isExerciseMode),
  );
  const [meshUnit, setMeshUnit] = useState('PW-WATCH');
  const [meshLocation, setMeshLocation] = useState('7110-210TH-SW');
  const [meshStatus, setMeshStatus] = useState<EdmondsWatchStatus>('AMBER');
  const [meshSummary, setMeshSummary] = useState(
    'PW GENERATOR ONLINE, SR-104 BLOCKED AT 5TH, NEED TREE CREW',
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setState(loadEdmondsState(isExerciseMode));
  }, [isExerciseMode]);

  const updateState = (next: EdmondsReadinessState) => {
    setState(next);
    saveEdmondsState(isExerciseMode, next);
  };

  const meshPayload = useMemo(
    () =>
      formatMeshCoreSpotRep({
        unit: meshUnit,
        location: meshLocation,
        status: meshStatus,
        summary: meshSummary,
        isExercise: isExerciseMode,
      }),
    [meshUnit, meshLocation, meshStatus, meshSummary, isExerciseMode],
  );

  const handleCopyMesh = async () => {
    try {
      await navigator.clipboard.writeText(meshPayload.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const doneCount = state.completedStepIds.length;
  const totalCount = EDMONDS_PHASED_STEPS.length;

  return (
    <div className="space-y-4">
      {/* Header Summary */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">
              City of Edmonds — Watch Center &amp; 30-Day Readiness Baseline
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              ECC 6.60 / RCW 38.52 · Public Works Watch Office (7110 210th St SW) · Mon–Fri 8:30 AM Daily SitRep
            </p>
          </div>
          <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-[#0F2442] text-[#E0A905]">
            Phase Progress: {doneCount}/{totalCount}
          </span>
        </div>
      </div>

      {/* 1. Daily 8:30 AM 5-Indicator Check */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider">
          Daily 8:30 AM Watch Indicators (Click status pill to cycle G → A → R)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {EDMONDS_DAILY_INDICATORS.map((ind) => {
            const st = state.indicatorStatuses[ind.id] ?? 'GREEN';
            const meta = EDMONDS_WATCH_STATUS_META[st];
            return (
              <div
                key={ind.id}
                className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold">{ind.title}</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Source: {ind.source}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 mt-1">{ind.guidance}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateState({
                      ...state,
                      indicatorStatuses: {
                        ...state.indicatorStatuses,
                        [ind.id]: nextEdmondsStatus(st),
                      },
                    })
                  }
                  title={`Cycle status for ${ind.title} (currently ${meta.label})`}
                  className={`px-2.5 py-1 rounded border text-[11px] font-black uppercase shrink-0 ${meta.badgeClass}`}
                >
                  {st}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Spot Report 15-Min Triggers & Governance Rule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 text-xs space-y-2">
          <h3 className="font-bold uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-[#E0A905]" aria-hidden="true" />
            15-Minute Spot Report Triggers
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
            {EDMONDS_SPOT_TRIGGERS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-400/60 text-xs space-y-2">
          <h3 className="font-bold uppercase tracking-wider flex items-center gap-1.5 text-amber-950 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            Edmonds Governance Guardrail
          </h3>
          <p className="text-slate-900 dark:text-slate-100 leading-relaxed">
            <strong>Public Mass-Warning Alerts (Rave):</strong> The City of Edmonds does <strong>not</strong> directly trigger Rave public mass-warning alerts. When public notification is needed, the Acting Emergency Manager or Watch Lead submits the request to the <strong>Snohomish County DEM Duty Officer / Sno911</strong>.
          </p>
        </div>
      </div>

      {/* 3. Off-Grid MeshCore <140-Char SPOTREP Builder */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold uppercase tracking-wider flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-[#E0A905]" aria-hidden="true" />
            Off-Grid MeshCore SPOTREP Builder (&lt;140 chars)
          </h3>
          <span
            className={`font-mono font-bold px-2 py-0.5 rounded border ${
              meshPayload.withinLimit
                ? 'bg-emerald-100 text-emerald-950 border-emerald-500'
                : 'bg-red-100 text-red-950 border-red-500'
            }`}
          >
            {meshPayload.length}/140 chars
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <label className="flex flex-col gap-1 font-bold">
            <span>Unit</span>
            <input
              type="text"
              value={meshUnit}
              onChange={(e) => setMeshUnit(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] font-mono text-xs"
            />
          </label>
          <label className="flex flex-col gap-1 font-bold">
            <span>Location</span>
            <input
              type="text"
              value={meshLocation}
              onChange={(e) => setMeshLocation(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] font-mono text-xs"
            />
          </label>
          <label className="flex flex-col gap-1 font-bold">
            <span>Status</span>
            <select
              value={meshStatus}
              onChange={(e) => setMeshStatus(e.target.value as EdmondsWatchStatus)}
              className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] font-mono text-xs"
            >
              <option value="GREEN">GREEN (G)</option>
              <option value="AMBER">AMBER (A)</option>
              <option value="RED">RED (R)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-bold md:col-span-4">
            <span>Brief Summary / Resource Need</span>
            <input
              type="text"
              value={meshSummary}
              onChange={(e) => setMeshSummary(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1628] font-mono text-xs"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-100 dark:bg-[#0B1628] border border-slate-300 dark:border-slate-700">
          <code className="font-mono text-xs break-all flex-1">{meshPayload.message}</code>
          <button
            type="button"
            onClick={handleCopyMesh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0F2442] text-[#E0A905] font-bold text-xs hover:bg-[#17335C] shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* 4. 30-Day Phased Launch Checklist */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
        <h3 className="font-bold uppercase tracking-wider">
          30-Day Phased Implementation Checklist
        </h3>
        <ul className="space-y-1.5">
          {EDMONDS_PHASED_STEPS.map((step) => {
            const done = state.completedStepIds.includes(step.id);
            return (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => {
                    const completedStepIds = done
                      ? state.completedStepIds.filter((id) => id !== step.id)
                      : [...state.completedStepIds, step.id];
                    updateState({ ...state, completedStepIds });
                  }}
                  className="w-full flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700 hover:border-[#E0A905] text-left"
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span className="font-mono font-bold text-[#0F2442] dark:text-[#E0A905] w-20 shrink-0">
                    {step.window}
                  </span>
                  <div className="flex-1">
                    <div className={done ? 'line-through opacity-70 font-bold' : 'font-bold'}>
                      {step.title}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{step.detail}</div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
