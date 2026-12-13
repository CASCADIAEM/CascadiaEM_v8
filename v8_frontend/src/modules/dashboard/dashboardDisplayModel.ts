import type { DensityMode } from '../../context/DensityContext';
import {
  EOC_STATUS_LABELS,
  isJurisdictionStatusStale,
  TRACKED_JURISDICTION_ORDER,
  type JurisdictionEocBoardState,
  type JurisdictionEocRecord,
} from '../watchOfficer/jurisdictionEocStatusStore';
import {
  DEFAULT_TRIAGE_SETTINGS,
  evaluateSignalTriage,
  sortEvaluatedSignals,
  type EvaluatedSignal,
} from '../watchOfficer/signalTriageEngine';
import type { HazardSignal } from '../watchOfficer/types';

export type DashboardDisplayViewId =
  | 'OVERVIEW'
  | 'POSTURE_SIGNALS'
  | 'REGIONAL_TELEMETRY'
  | 'OPERATIONS_LOG';

export const WALLBOARD_ROTATION_VIEWS: ReadonlyArray<DashboardDisplayViewId> = [
  'POSTURE_SIGNALS',
  'REGIONAL_TELEMETRY',
  'OPERATIONS_LOG',
];

export const DASHBOARD_VIEW_META: ReadonlyArray<{
  id: DashboardDisplayViewId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'OVERVIEW',
    label: 'All-in-One Overview',
    shortLabel: 'Overview',
    description: 'Show active posture, priority signals, regional status, telemetry, and watch log together',
  },
  {
    id: 'POSTURE_SIGNALS',
    label: 'Posture & Signals',
    shortLabel: 'Signals',
    description: 'Focus display on priority hazard signals and next-step report or log actions',
  },
  {
    id: 'REGIONAL_TELEMETRY',
    label: 'Regional & Telemetry',
    shortLabel: 'Regional',
    description: 'Focus display on regional EOC status, network/sync health, and FEMA cost threshold',
  },
  {
    id: 'OPERATIONS_LOG',
    label: 'Operations & Watch Log',
    shortLabel: 'Watch Log',
    description: 'Focus display on active assignments, resource readiness, and recent Watch Center logs',
  },
];

export const DASHBOARD_DENSITY_OPTIONS: ReadonlyArray<{
  mode: DensityMode;
  label: string;
  description: string;
}> = [
  {
    mode: 'compact',
    label: 'Compact / Wallboard',
    description: 'High-density layout optimized for large EOC monitors and wallboard displays',
  },
  {
    mode: 'standard',
    label: 'Standard / Desktop',
    description: 'Balanced spacing for desktop and laptop EOC workstations',
  },
  {
    mode: 'touch',
    label: 'Touch / Field',
    description: '48px+ tap targets and larger readable text for tablets and mobile devices',
  },
];

export const ROTATION_INTERVAL_SECONDS = [15, 30, 60] as const;

export function getNextRotationView(
  current: DashboardDisplayViewId
): DashboardDisplayViewId {
  const idx = WALLBOARD_ROTATION_VIEWS.indexOf(current);
  if (idx < 0) return WALLBOARD_ROTATION_VIEWS[0];
  return WALLBOARD_ROTATION_VIEWS[(idx + 1) % WALLBOARD_ROTATION_VIEWS.length];
}

export interface PrioritySignalsSummary {
  activeCount: number;
  criticalCount: number;
  highCount: number;
  tsunamiCount: number;
  unconfirmedCount: number;
  topSignals: EvaluatedSignal[];
}

export function summarizePrioritySignals(
  signals: HazardSignal[],
  maxItems = 5
): PrioritySignalsSummary {
  const evaluated = sortEvaluatedSignals(
    signals.map((s) => evaluateSignalTriage(s, DEFAULT_TRIAGE_SETTINGS)),
    'PRIORITY'
  ).filter((item) => !item.isFilteredLowPriority);

  return {
    activeCount: evaluated.length,
    criticalCount: evaluated.filter((e) => e.tier === 'RED').length,
    highCount: evaluated.filter((e) => e.tier === 'ORANGE').length,
    tsunamiCount: evaluated.filter((e) => e.hasTsunamiMessage).length,
    unconfirmedCount: evaluated.filter((e) => e.signal.verified === false).length,
    topSignals: evaluated.slice(0, maxItems),
  };
}

export interface RegionalEocSummaryRow {
  record: JurisdictionEocRecord;
  stale: boolean;
  statusText: string;
  statusFullLabel: string;
}

export interface RegionalEocSummary {
  activatedCount: number;
  standbyCount: number;
  monitoringCount: number;
  unreportedCount: number;
  staleCount: number;
  rows: RegionalEocSummaryRow[];
}

export function summarizeRegionalEocBoard(
  eocState: JurisdictionEocBoardState,
  nowMs = Date.now()
): RegionalEocSummary {
  const rows: RegionalEocSummaryRow[] = TRACKED_JURISDICTION_ORDER.map((id) => {
    const record = eocState.jurisdictions[id];
    const stale = isJurisdictionStatusStale(record, nowMs);
    const statusText =
      record.status === 'UNREPORTED'
        ? 'UNREPORTED'
        : stale
          ? `${record.status} · STALE`
          : record.status;
    return {
      record,
      stale,
      statusText,
      statusFullLabel: EOC_STATUS_LABELS[record.status],
    };
  });

  return {
    activatedCount: rows.filter((r) => r.record.status === 'ACTIVATED').length,
    standbyCount: rows.filter((r) => r.record.status === 'STANDBY').length,
    monitoringCount: rows.filter((r) => r.record.status === 'MONITORING').length,
    unreportedCount: rows.filter((r) => r.record.status === 'UNREPORTED').length,
    staleCount: rows.filter((r) => r.stale).length,
    rows,
  };
}
