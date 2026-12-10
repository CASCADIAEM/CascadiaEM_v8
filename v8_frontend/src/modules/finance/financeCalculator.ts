import type {
  CostEntryRecord,
  FemaCategory,
  FemaThresholdRecord,
  MissionAllocationRecord,
  PersonnelRosterRecord,
  ResourceCatalogRecord,
} from '../../db/types';

export interface FinanceSummary {
  standbyTotalUsd: number;
  responseTotalUsd: number;
  recoveryTotalUsd: number;
  grandTotalUsd: number;
  projectedHourlyBurnUsd: number;
  byFemaCategory: Record<FemaCategory, number>;
  thresholdUsd: number;
  thresholdPercent: number;
  thresholdState: 'UNCONFIGURED' | 'BELOW_THRESHOLD' | 'APPROACHING' | 'EXCEEDED';
}

export function calculateThresholdUsd(perCapitaIndicator: number, populationBaseline: number): number {
  const safeIndicator = Number.isFinite(perCapitaIndicator) && perCapitaIndicator > 0 ? perCapitaIndicator : 0;
  const safePop = Number.isFinite(populationBaseline) && populationBaseline > 0 ? populationBaseline : 0;
  return Math.round(safeIndicator * safePop * 100) / 100;
}

export function calculateCostEntryTotal(quantity: number, unitRateUsd: number, fringeRatePct = 0): number {
  const base = Math.max(0, quantity) * Math.max(0, unitRateUsd);
  const multiplier = 1 + Math.max(0, fringeRatePct) / 100;
  return Math.round(base * multiplier * 100) / 100;
}

export function summarizeIncidentFinance(
  costEntries: readonly CostEntryRecord[],
  allocations: readonly MissionAllocationRecord[],
  personnel: readonly PersonnelRosterRecord[],
  resources: readonly ResourceCatalogRecord[],
  threshold: FemaThresholdRecord | undefined,
  mode: 'STANDBY' | 'RESPONSE'
): FinanceSummary {
  const byFemaCategory: Record<FemaCategory, number> = {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    E: 0,
    F: 0,
    G: 0,
    ADMIN: 0,
  };

  let standbyTotalUsd = 0;
  let responseTotalUsd = 0;
  let recoveryTotalUsd = 0;

  for (const entry of costEntries) {
    byFemaCategory[entry.fema_category] = Math.round((byFemaCategory[entry.fema_category] + entry.total_usd) * 100) / 100;
    if (entry.phase === 'STANDBY') standbyTotalUsd += entry.total_usd;
    else if (entry.phase === 'RESPONSE') responseTotalUsd += entry.total_usd;
    else recoveryTotalUsd += entry.total_usd;
  }

  let projectedHourlyBurnUsd = 0;
  for (const alloc of allocations) {
    if (alloc.status === 'RELEASED') continue;
    if (alloc.allocation_type === 'PERSONNEL' && alloc.personnel_id) {
      const person = personnel.find((p) => p.id === alloc.personnel_id);
      if (person) {
        const rate = mode === 'STANDBY' ? person.standby_rate_usd : person.response_rate_usd;
        projectedHourlyBurnUsd += calculateCostEntryTotal(alloc.quantity, rate, person.fringe_rate_pct);
      }
    } else if (alloc.allocation_type === 'RESOURCE' && alloc.resource_id) {
      const res = resources.find((r) => r.id === alloc.resource_id);
      if (res) {
        const rate = mode === 'STANDBY' ? res.standby_rate_usd : res.active_rate_usd;
        projectedHourlyBurnUsd += calculateCostEntryTotal(alloc.quantity, rate, 0);
      }
    }
  }

  standbyTotalUsd = Math.round(standbyTotalUsd * 100) / 100;
  responseTotalUsd = Math.round(responseTotalUsd * 100) / 100;
  recoveryTotalUsd = Math.round(recoveryTotalUsd * 100) / 100;
  projectedHourlyBurnUsd = Math.round(projectedHourlyBurnUsd * 100) / 100;

  const grandTotalUsd = Math.round((standbyTotalUsd + responseTotalUsd + recoveryTotalUsd) * 100) / 100;
  const thresholdUsd = threshold?.calculated_threshold_usd ?? 0;
  const thresholdPercent = thresholdUsd > 0 ? Math.round((grandTotalUsd / thresholdUsd) * 1000) / 10 : 0;

  let thresholdState: FinanceSummary['thresholdState'] = 'UNCONFIGURED';
  if (thresholdUsd > 0) {
    if (thresholdPercent >= 100) thresholdState = 'EXCEEDED';
    else if (thresholdPercent >= 75) thresholdState = 'APPROACHING';
    else thresholdState = 'BELOW_THRESHOLD';
  }

  return {
    standbyTotalUsd,
    responseTotalUsd,
    recoveryTotalUsd,
    grandTotalUsd,
    projectedHourlyBurnUsd,
    byFemaCategory,
    thresholdUsd,
    thresholdPercent,
    thresholdState,
  };
}
