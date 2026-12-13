import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import type { WatchReportType } from './types';

export type ChecklistPresetId = 'ROUTINE_WATCH' | 'RAPID_EARTHQUAKE' | 'SEVERE_WEATHER_SURGE';

export type ChecklistInputCue = 'AUTO' | 'HUMAN' | 'HYBRID';

export interface ProcedureChecklistStep {
  id: string;
  phase: string;
  label: string;
  detail: string;
  inputCue: ChecklistInputCue;
  completed: boolean;
  completedAtIso?: string;
}

export interface ProcedureChecklistPreset {
  id: ChecklistPresetId;
  name: string;
  shortName: string;
  modeTag: 'STEADY_STATE' | 'RAPID_SURGE';
  recommendedReportType: WatchReportType;
  recommendedUrgencyTag: string;
  summary: string;
  steps: ReadonlyArray<Omit<ProcedureChecklistStep, 'completed' | 'completedAtIso'>>;
}

export interface ReportProcedureChecklistState {
  presetId: ChecklistPresetId;
  includeInReport: boolean;
  steps: ProcedureChecklistStep[];
}

export const CHECKLIST_INPUT_CUE_META: Record<
  ChecklistInputCue,
  { label: string; shortTag: string; description: string }
> = {
  AUTO: {
    label: 'Auto-Populated',
    shortTag: '[AUTO]',
    description:
      'Context pulled automatically from live hazard feeds, NWS weather, or local readiness records; verify accuracy before release.',
  },
  HUMAN: {
    label: 'Human Input',
    shortTag: '[HUMAN]',
    description:
      'Requires Watch Officer or EOC staff confirmation, decision-making, or direct field verification.',
  },
  HYBRID: {
    label: 'Hybrid (Auto + Human)',
    shortTag: '[HYBRID]',
    description:
      'Pre-populated with structured context or templates, then reviewed and tailored by an operator before dispatch.',
  },
};

export const PROCEDURE_CHECKLIST_PRESETS: Record<ChecklistPresetId, ProcedureChecklistPreset> = {
  ROUTINE_WATCH: {
    id: 'ROUTINE_WATCH',
    name: 'Routine Watch & Steady-State Checks',
    shortName: 'Routine Watch',
    modeTag: 'STEADY_STATE',
    recommendedReportType: 'DAILY_SA_REPORT',
    recommendedUrgencyTag: 'INCIDENT MONITORING',
    summary:
      'Standard 24/7 Watch Center verification flow for Daily Situational Awareness and routine Spot Reports.',
    steps: [
      {
        id: 'rw-feeds',
        phase: 'Watch Intake',
        label: 'Review active NWS weather alerts, 7-day forecast, and USGS seismic feed',
        detail: 'Confirm forecast location and refresh live NWS data or note Local Fallback status.',
        inputCue: 'AUTO',
      },
      {
        id: 'rw-inbox',
        phase: 'Watch Intake',
        label: 'Triage official agency bulletins and partner EOC status updates',
        detail: 'Promote confirmed hazard items into the report entries list with source attribution.',
        inputCue: 'HYBRID',
      },
      {
        id: 'rw-lifelines',
        phase: 'Assessment',
        label: 'Verify FEMA Community Lifelines status and note any local disruptions',
        detail: 'Click any impacted lifeline icon to flag condition and document restoration status.',
        inputCue: 'HUMAN',
      },
      {
        id: 'rw-signoff',
        phase: 'Release',
        label: 'Complete Human-Verified provenance review and shift turnover priorities',
        detail: 'Confirm [UNCONFIRMED] tags remain on uncorroborated items prior to distribution.',
        inputCue: 'HUMAN',
      },
    ],
  },
  RAPID_EARTHQUAKE: {
    id: 'RAPID_EARTHQUAKE',
    name: 'Rapid / No-Notice Earthquake Activation (0–30 Min)',
    shortName: 'Rapid Earthquake',
    modeTag: 'RAPID_SURGE',
    recommendedReportType: 'INITIAL_OPERATING_REPORT',
    recommendedUrgencyTag: 'IMMEDIATE ACTION',
    summary:
      'No-notice seismic surge checklist combining auto-populated USGS/NTWC telemetry with urgent human life-safety and EOC activation actions.',
    steps: [
      {
        id: 'eq-telemetry',
        phase: 'T+0–5 min',
        label: 'Confirm USGS magnitude, depth, epicenter, PAGER level, and NTWC tsunami status',
        detail: 'Pull latest seismic and tsunami bulletins from Watch Center feeds into report context.',
        inputCue: 'AUTO',
      },
      {
        id: 'eq-safety',
        phase: 'T+0–10 min',
        label: 'Account for EOC / field personnel safety and inspect facility structural integrity',
        detail: 'Verify backup power, radio/network failover, and immediate life-safety status.',
        inputCue: 'HUMAN',
      },
      {
        id: 'eq-lifelines',
        phase: 'T+5–15 min',
        label: 'Triage all 8 FEMA Community Lifelines (Energy, Water, Comms, Medical, Bridges/Roads)',
        detail: 'Flag disrupted lifelines (Yellow/Orange/Red/Grey) and record confirmed outage or closure areas.',
        inputCue: 'HUMAN',
      },
      {
        id: 'eq-initial-report',
        phase: 'T+10–20 min',
        label: 'Issue Initial Operating Report (IOR) or Spot Report #01 with verification tags',
        detail: 'Use auto-populated event header; preserve [UNCONFIRMED] on uncorroborated damage reports.',
        inputCue: 'HYBRID',
      },
      {
        id: 'eq-activation',
        phase: 'T+15–30 min',
        label: 'Notify EOC Command & General Staff and open partner county/city EOC check-ins',
        detail: 'Document activation level, reporting location, safety message, and operational period.',
        inputCue: 'HUMAN',
      },
      {
        id: 'eq-media-aar',
        phase: 'T+20–30 min',
        label: 'Attach verified map snapshot or field damage photo reference and log [AAR-OBSERVATION]',
        detail: 'Store photo references via vault metadata rather than raw multi-MB database blobs.',
        inputCue: 'HYBRID',
      },
    ],
  },
  SEVERE_WEATHER_SURGE: {
    id: 'SEVERE_WEATHER_SURGE',
    name: 'Severe Weather / Flood / High-Wind Activation',
    shortName: 'Severe Weather Surge',
    modeTag: 'RAPID_SURGE',
    recommendedReportType: 'SPOT_REPORT',
    recommendedUrgencyTag: 'WARNING / ADVISORY',
    summary:
      'Escalation checklist for high-wind, atmospheric river, coastal flood, or winter storm warnings.',
    steps: [
      {
        id: 'wx-nws',
        phase: 'T+0–10 min',
        label: 'Refresh live NWS 7-day forecast and active Warning/Watch/Advisory callouts',
        detail: 'Verify target city/ZIP forecast and confirm alert onset/expiration windows.',
        inputCue: 'AUTO',
      },
      {
        id: 'wx-utilities',
        phase: 'T+10–20 min',
        label: 'Check utility outage dashboards, river/tide gauges, and WSDOT corridor closures',
        detail: 'Update Energy, Transportation, and Water lifelines with localized impact notes.',
        inputCue: 'HYBRID',
      },
      {
        id: 'wx-shelters',
        phase: 'T+15–30 min',
        label: 'Confirm warming/cooling shelter readiness, public messaging, and crew staging',
        detail: 'Coordinate with human services, public works, and PIO on protective actions.',
        inputCue: 'HUMAN',
      },
      {
        id: 'wx-distribute',
        phase: 'Release',
        label: 'Verify facts, attach hazard map or field photo if relevant, and issue Spot/Incident Report',
        detail: 'Confirm Human-Verified status and next update checkpoint before dispatch.',
        inputCue: 'HYBRID',
      },
    ],
  },
};

export function createProcedureChecklistState(
  presetId: ChecklistPresetId = 'ROUTINE_WATCH',
  includeInReport = false
): ReportProcedureChecklistState {
  const preset = PROCEDURE_CHECKLIST_PRESETS[presetId] || PROCEDURE_CHECKLIST_PRESETS.ROUTINE_WATCH;
  return {
    presetId: preset.id,
    includeInReport,
    steps: preset.steps.map((step) => ({
      ...step,
      completed: false,
    })),
  };
}

export function toggleProcedureChecklistStep(
  state: ReportProcedureChecklistState,
  stepId: string,
  nowIso = new Date().toISOString()
): ReportProcedureChecklistState {
  return {
    ...state,
    steps: state.steps.map((step) =>
      step.id === stepId
        ? {
            ...step,
            completed: !step.completed,
            completedAtIso: !step.completed ? nowIso : undefined,
          }
        : step
    ),
  };
}

export function getChecklistProgress(state: ReportProcedureChecklistState): {
  completed: number;
  total: number;
  percent: number;
  autoCount: number;
  humanCount: number;
  hybridCount: number;
} {
  const total = state.steps.length;
  const completed = state.steps.filter((s) => s.completed).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    completed,
    total,
    percent,
    autoCount: state.steps.filter((s) => s.inputCue === 'AUTO').length,
    humanCount: state.steps.filter((s) => s.inputCue === 'HUMAN').length,
    hybridCount: state.steps.filter((s) => s.inputCue === 'HYBRID').length,
  };
}

/**
 * Builds WCAG 2.1 AA printable/preview HTML for an opted-in Procedure & Activation Checklist.
 */
export function buildProcedureChecklistReportHtml(
  state: ReportProcedureChecklistState | null | undefined,
  isExerciseMode = false
): string {
  if (!state || !state.includeInReport || state.steps.length === 0) return '';

  const preset = PROCEDURE_CHECKLIST_PRESETS[state.presetId] || PROCEDURE_CHECKLIST_PRESETS.ROUTINE_WATCH;
  const progress = getChecklistProgress(state);
  const exercisePrefix = isExerciseMode ? '[EXERCISE] ' : '';

  const cueStyle = (cue: ChecklistInputCue): string => {
    if (cue === 'AUTO') return 'background:#e0f2fe;color:#0c4a6e;border:1px solid #0284c7;';
    if (cue === 'HYBRID') return 'background:#fef3c7;color:#78350f;border:1px solid #b45309;';
    return 'background:#f1f5f9;color:#0f172a;border:1px solid #475569;';
  };

  const rowsHtml = state.steps
    .map((step) => {
      const cueMeta = CHECKLIST_INPUT_CUE_META[step.inputCue];
      const statusBadge = step.completed
        ? '<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.5pt;font-weight:800;background:#dcfce7;color:#14532d;border:1px solid #15803d;">[DONE]</span>'
        : '<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.5pt;font-weight:800;background:#fef3c7;color:#78350f;border:1px solid #b45309;">[OPEN]</span>';
      return `<tr>
        <td style="font-weight:700;">${escapeTemplateText(step.phase)}</td>
        <td>${statusBadge}</td>
        <td><span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.25pt;font-weight:800;${cueStyle(step.inputCue)}">${escapeTemplateText(cueMeta.shortTag)}</span></td>
        <td style="white-space:pre-wrap;"><strong>${escapeTemplateText(step.label)}</strong><div style="font-size:8pt;color:#334155;margin-top:2px;">${escapeTemplateText(step.detail)}</div></td>
      </tr>`;
    })
    .join('\n');

  return `<section aria-labelledby="procedure-checklist-heading" style="margin: 14px 0; max-width: 100%; box-sizing: border-box;">
    <h2 id="procedure-checklist-heading">${escapeTemplateText(`${exercisePrefix}Procedure & Activation Checklist — ${preset.name} (${progress.completed}/${progress.total} Complete)`)}</h2>
    <div class="table-wrap">
      <table>
        <caption>${escapeTemplateText(preset.name)}</caption>
        <colgroup>
          <col style="width: 15%;" />
          <col style="width: 13%;" />
          <col style="width: 15%;" />
          <col style="width: 57%;" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Phase</th>
            <th scope="col">Status</th>
            <th scope="col">Input Cue</th>
            <th scope="col">Action / Verification Item</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  </section>`;
}

export function formatProcedureChecklistPlainText(
  state: ReportProcedureChecklistState | null | undefined,
  isExerciseMode = false
): string[] {
  if (!state || !state.includeInReport || state.steps.length === 0) return [];
  const preset = PROCEDURE_CHECKLIST_PRESETS[state.presetId] || PROCEDURE_CHECKLIST_PRESETS.ROUTINE_WATCH;
  const progress = getChecklistProgress(state);
  const prefix = isExerciseMode ? '[EXERCISE] ' : '';

  const lines = [
    `${prefix}PROCEDURE & ACTIVATION CHECKLIST — ${preset.name.toUpperCase()} (${progress.completed}/${progress.total})`,
    '----------------------------------------------------------------------',
  ];
  for (const step of state.steps) {
    const status = step.completed ? '[DONE]' : '[OPEN]';
    const cue = CHECKLIST_INPUT_CUE_META[step.inputCue].shortTag;
    lines.push(`- ${status} ${cue} (${step.phase}) ${step.label}`);
  }
  lines.push('');
  return lines;
}
