import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  CloudLightning,
  Cpu,
  Layers,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  CHECKLIST_INPUT_CUE_META,
  createProcedureChecklistState,
  getChecklistProgress,
  PROCEDURE_CHECKLIST_PRESETS,
  toggleProcedureChecklistStep,
  type ChecklistInputCue,
  type ChecklistPresetId,
  type ReportProcedureChecklistState,
} from './reportProcedureChecklistModel';

interface ReportProcedureChecklistDrawerProps {
  checklist: ReportProcedureChecklistState;
  isExerciseMode: boolean;
  onChangeChecklist: (next: ReportProcedureChecklistState) => void;
  onApplyPresetToReport?: (presetId: ChecklistPresetId) => void;
}

const PRESET_ORDER: ChecklistPresetId[] = [
  'ROUTINE_WATCH',
  'RAPID_EARTHQUAKE',
  'SEVERE_WEATHER_SURGE',
];

function renderCueBadge(cue: ChecklistInputCue) {
  const meta = CHECKLIST_INPUT_CUE_META[cue];
  if (cue === 'AUTO') {
    return (
      <span
        className="cem-teams-status cem-teams-status--assigned inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0"
        title={meta.description}
      >
        <Cpu size={10} aria-hidden="true" />
        <span>Auto-Populated</span>
      </span>
    );
  }
  if (cue === 'HYBRID') {
    return (
      <span
        className="cem-teams-status cem-teams-status--staging inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0"
        title={meta.description}
      >
        <Layers size={10} aria-hidden="true" />
        <span>Hybrid</span>
      </span>
    );
  }
  return (
    <span
      className="cem-teams-compliance--verified inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0"
      title={meta.description}
    >
      <UserCheck size={10} aria-hidden="true" />
      <span>Human Input</span>
    </span>
  );
}

function renderPresetIcon(presetId: ChecklistPresetId) {
  if (presetId === 'RAPID_EARTHQUAKE') {
    return <Activity size={13} className="shrink-0" aria-hidden="true" />;
  }
  if (presetId === 'SEVERE_WEATHER_SURGE') {
    return <CloudLightning size={13} className="shrink-0" aria-hidden="true" />;
  }
  return <ShieldCheck size={13} className="shrink-0" aria-hidden="true" />;
}

export const ReportProcedureChecklistDrawer: React.FC<
  ReportProcedureChecklistDrawerProps
> = ({ checklist, isExerciseMode, onChangeChecklist, onApplyPresetToReport }) => {
  // Collapsed by default so routine steady-state reporting stays uncluttered
  const [drawerOpen, setDrawerOpen] = useState(false);

  const preset =
    PROCEDURE_CHECKLIST_PRESETS[checklist.presetId] ||
    PROCEDURE_CHECKLIST_PRESETS.ROUTINE_WATCH;
  const progress = getChecklistProgress(checklist);
  const isSurgePreset = preset.modeTag === 'RAPID_SURGE';

  const handleSelectPreset = (nextPresetId: ChecklistPresetId) => {
    const nextPreset = PROCEDURE_CHECKLIST_PRESETS[nextPresetId];
    const shouldIncludeByDefault =
      nextPreset.modeTag === 'RAPID_SURGE' ? true : checklist.includeInReport;
    onChangeChecklist(createProcedureChecklistState(nextPresetId, shouldIncludeByDefault));
    setDrawerOpen(true);
  };

  return (
    <section
      aria-labelledby="cem-procedure-checklist-heading"
      className="cem-teams-surface rounded-xl p-3 space-y-2.5"
    >
      {/* Compact Always-Clean Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <ClipboardCheck size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
          <h3
            id="cem-procedure-checklist-heading"
            className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#f8fafc] m-0"
          >
            Procedure &amp; Activation Checklist
          </h3>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold ${
              isSurgePreset
                ? 'cem-teams-leader-missing'
                : 'cem-teams-status cem-teams-status--assigned'
            }`}
            title={preset.summary}
          >
            {renderPresetIcon(preset.id)}
            <span>{preset.shortName}</span>
          </span>
          <span
            className="cem-teams-status cem-teams-status--active px-2 py-0.5 text-[11px] font-extrabold inline-flex items-center gap-1"
            title={`${progress.completed} of ${progress.total} checklist items completed`}
          >
            <CheckCircle2 size={11} aria-hidden="true" />
            <span>
              {progress.completed}/{progress.total} Checked
            </span>
          </span>
          {isExerciseMode && (
            <span
              className="cem-teams-status cem-teams-status--staging px-1.5 py-0.5 rounded text-[10px] font-extrabold"
              title="Exercise Mode active — checklist state is isolated to drill data"
            >
              EXERCISE
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!drawerOpen && (
            <button
              type="button"
              onClick={() => handleSelectPreset('RAPID_EARTHQUAKE')}
              title="Immediately open the Rapid / No-Notice Earthquake Activation (0–30 min) checklist"
              aria-label="Open Rapid No-Notice Earthquake Activation checklist"
              className="cem-teams-btn-secondary px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              <Zap size={12} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Rapid Earthquake</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            aria-controls="cem-procedure-checklist-body"
            aria-label={
              drawerOpen
                ? 'Close Procedure and Activation Checklist drawer'
                : 'Open Procedure and Activation Checklist drawer'
            }
            title={
              drawerOpen
                ? 'Collapse Procedure & Activation Checklist drawer (keeps checked items intact)'
                : 'Open Procedure & Activation Checklist drawer for routine checks or rapid no-notice surge presets'
            }
            className="cem-teams-btn-secondary px-2.5 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            {drawerOpen ? (
              <>
                <ChevronUp size={13} aria-hidden="true" />
                <span>Hide Checklist</span>
              </>
            ) : (
              <>
                <ChevronDown size={13} aria-hidden="true" />
                <span>Open Checklist</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Procedure & Activation Checklist Drawer */}
      {drawerOpen && (
        <div id="cem-procedure-checklist-body" className="space-y-3 pt-1 border-t border-[#2b3f66]/70">
          {/* Preset Selector Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Procedure and activation checklist presets"
              className="flex flex-wrap items-center gap-1.5"
            >
              {PRESET_ORDER.map((presetId) => {
                const item = PROCEDURE_CHECKLIST_PRESETS[presetId];
                const isSelected = checklist.presetId === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPreset(presetId)}
                    title={item.summary}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                      isSelected ? 'cem-teams-btn-primary' : 'cem-teams-btn-secondary'
                    }`}
                  >
                    {renderPresetIcon(presetId)}
                    <span>{item.shortName}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                title="Include this Procedure & Activation Checklist table inside the live report preview and exported outputs"
              >
                <input
                  type="checkbox"
                  checked={checklist.includeInReport}
                  onChange={(e) =>
                    onChangeChecklist({
                      ...checklist,
                      includeInReport: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#FBBF24] cursor-pointer"
                />
                <span>Include in Report</span>
              </label>

              {onApplyPresetToReport && isSurgePreset && (
                <button
                  type="button"
                  onClick={() => onApplyPresetToReport(preset.id)}
                  title={`Stage ${preset.shortName} urgency tag and starter activation cues in the current report without overwriting existing entries`}
                  aria-label={`Stage ${preset.shortName} activation context into current report`}
                  className="eoc-button px-2.5 py-1 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <Zap size={12} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Stage Surge Context</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onChangeChecklist(
                    createProcedureChecklistState(checklist.presetId, checklist.includeInReport)
                  )
                }
                title="Clear checkmarks for the current procedure checklist"
                aria-label="Reset checklist checkmarks"
                className="cem-teams-btn-secondary px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
              >
                <RotateCcw size={11} aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Hybrid Input-Source Legend + Progress Bar */}
          <div className="cem-teams-subcard rounded-lg p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
              <span>{preset.summary}</span>
              <span className="font-extrabold text-[#FBBF24] whitespace-nowrap">
                {progress.percent}% Complete
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={`${preset.name} completion progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
              className="w-full h-1.5 rounded-full bg-[#1a2845] overflow-hidden border border-[#2b3f66]"
            >
              <div
                className="h-full bg-[#FBBF24] transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-300">
              <span className="font-extrabold uppercase tracking-wide text-slate-200">
                Hybrid Cues:
              </span>
              {renderCueBadge('AUTO')}
              <span>System feed ({progress.autoCount})</span>
              {renderCueBadge('HUMAN')}
              <span>Operator action ({progress.humanCount})</span>
              {renderCueBadge('HYBRID')}
              <span>Auto-draft + review ({progress.hybridCount})</span>
            </div>
          </div>

          {/* Interactive Checklist Steps */}
          <ul role="list" aria-label={`${preset.name} steps`} className="space-y-1.5 m-0 p-0 list-none">
            {checklist.steps.map((step) => (
              <li key={step.id}>
                <label
                  className={`cem-teams-subcard adaptive-control rounded-lg px-2.5 py-2 flex items-start gap-2.5 cursor-pointer transition border ${
                    step.completed
                      ? 'border-emerald-500/50 opacity-85'
                      : 'border-[#2b3f66]/80 hover:border-[#FBBF24]/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={step.completed}
                    onChange={() =>
                      onChangeChecklist(toggleProcedureChecklistStep(checklist, step.id))
                    }
                    aria-label={`${step.phase}: ${step.label} (${CHECKLIST_INPUT_CUE_META[step.inputCue].label})`}
                    className="mt-0.5 h-4 w-4 accent-[#FBBF24] shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#162544] text-[#FBBF24] shrink-0">
                        {step.phase}
                      </span>
                      {renderCueBadge(step.inputCue)}
                      <span
                        className={`text-xs font-bold break-words ${
                          step.completed ? 'line-through text-slate-400' : 'text-slate-100'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 leading-snug break-words">
                      {step.detail}
                      {step.completedAtIso && (
                        <span className="ml-1.5 text-emerald-300 font-semibold">
                          · Checked {new Date(step.completedAtIso).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
