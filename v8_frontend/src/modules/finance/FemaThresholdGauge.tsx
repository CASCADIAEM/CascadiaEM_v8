import React from 'react';
import { AlertTriangle, CheckCircle2, Gauge } from 'lucide-react';
import type { FemaThresholdRecord } from '../../db/types';
import type { FinanceSummary } from './financeCalculator';

interface FemaThresholdGaugeProps {
  threshold: FemaThresholdRecord | undefined;
  summary: FinanceSummary;
  onConfigureClick: () => void;
  canConfigure: boolean;
}

const STATE_LABEL: Record<FinanceSummary['thresholdState'], string> = {
  UNCONFIGURED: 'FISCAL YEAR THRESHOLD NOT CONFIGURED',
  BELOW_THRESHOLD: 'BELOW PA DECLARATION INDICATOR',
  APPROACHING: 'APPROACHING FEMA PA THRESHOLD (>= 75%)',
  EXCEEDED: 'FEMA PA THRESHOLD EXCEEDED (>= 100%)',
};

export const FemaThresholdGauge: React.FC<FemaThresholdGaugeProps> = ({
  threshold,
  summary,
  onConfigureClick,
  canConfigure,
}) => {
  const clampedPct = Math.min(100, Math.max(0, summary.thresholdPercent));

  return (
    <section aria-labelledby="fema-gauge-heading" className="glass-card adaptive-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="fema-gauge-heading" className="text-lg font-extrabold uppercase tracking-wide text-zinc-100 flex items-center gap-2">
            <Gauge size={20} className="text-[#e0a905]" aria-hidden="true" />
            <span>FEMA Public Assistance Threshold Gauge</span>
          </h2>
          {threshold ? (
            <p className="text-xs font-mono text-zinc-300 mt-1">
              FY {threshold.fiscal_year} · Per-Capita Indicator: ${threshold.per_capita_indicator.toFixed(2)} × Population Baseline: {threshold.population_baseline.toLocaleString()} = ${threshold.calculated_threshold_usd.toLocaleString()}
            </p>
          ) : (
            <p className="text-xs font-mono text-[#e0a905] mt-1">
              Configure fiscal-year FEMA per-capita indicator in SQLite (no hardcoded values).
            </p>
          )}
        </div>

        {canConfigure && (
          <button type="button" onClick={onConfigureClick} className="eoc-button adaptive-control">
            Configure FY Threshold
          </button>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 font-bold text-zinc-100">
            {summary.thresholdState === 'EXCEEDED' || summary.thresholdState === 'APPROACHING' ? (
              <AlertTriangle size={14} className="text-[#e0a905]" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={14} className="text-emerald-400" aria-hidden="true" />
            )}
            <span>{STATE_LABEL[summary.thresholdState]}</span>
          </span>
          <span className="font-bold text-zinc-100">
            ${summary.grandTotalUsd.toLocaleString()} / ${summary.thresholdUsd.toLocaleString()} ({summary.thresholdPercent}%)
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="FEMA Public Assistance Cost Threshold Progress"
          aria-valuemin={0}
          aria-valuemax={Math.max(1, Math.round(summary.thresholdUsd))}
          aria-valuenow={Math.round(summary.grandTotalUsd)}
          aria-valuetext={`${summary.thresholdPercent}% of fiscal year FEMA PA threshold`}
          className="h-4 w-full rounded-full bg-zinc-900 border border-zinc-700 overflow-hidden"
        >
          <div
            style={{ width: `${clampedPct}%` }}
            className={`h-full transition-all ${
              summary.thresholdState === 'EXCEEDED'
                ? 'bg-red-600'
                : summary.thresholdState === 'APPROACHING'
                  ? 'bg-[#e0a905]'
                  : 'bg-emerald-500'
            }`}
          />
        </div>
      </div>
    </section>
  );
};
