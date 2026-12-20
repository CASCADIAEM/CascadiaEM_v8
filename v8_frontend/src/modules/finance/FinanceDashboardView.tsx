import React, { useRef, useState } from 'react';
import { DollarSign, PlusCircle, X } from 'lucide-react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import type { CostEntryRecord, FemaCategory } from '../../db/types';
import { useExercise } from '../../context/ExerciseContext';
import { canPerform, getActiveOperatorSession } from '../../services/auth/rbac';
import {
  calculateCostEntryTotal,
  calculateThresholdUsd,
  summarizeIncidentFinance,
} from './financeCalculator';
import { FemaThresholdGauge } from './FemaThresholdGauge';

const FEMA_CATEGORIES: { code: FemaCategory; label: string }[] = [
  { code: 'A', label: 'Cat A — Debris Removal' },
  { code: 'B', label: 'Cat B — Emergency Protective Measures' },
  { code: 'C', label: 'Cat C — Roads & Bridges' },
  { code: 'D', label: 'Cat D — Water Control Facilities' },
  { code: 'E', label: 'Cat E — Public Buildings & Equipment' },
  { code: 'F', label: 'Cat F — Public Utilities' },
  { code: 'G', label: 'Cat G — Parks & Other' },
  { code: 'ADMIN', label: 'Management / Direct Admin' },
];

export const FinanceDashboardView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode } = useExercise();
  const session = getActiveOperatorSession();
  const canManageFinance = canPerform(session.role, 'MANAGE_FINANCE');
  const incidentId = isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID;

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [burnMode, setBurnMode] = useState<'STANDBY' | 'RESPONSE'>('RESPONSE');

  // Cost entry form state
  const [description, setDescription] = useState('');
  const [phase, setPhase] = useState<CostEntryRecord['phase']>('RESPONSE');
  const [femaCategory, setFemaCategory] = useState<FemaCategory>('B');
  const [costType, setCostType] = useState<CostEntryRecord['cost_type']>('PERSONNEL');
  const [quantity, setQuantity] = useState('8');
  const [unitRate, setUnitRate] = useState('65');
  const [fringePct, setFringePct] = useState('28');

  const activeThreshold = snapshot.fema_thresholds
    .slice()
    .sort((a, b) => b.fiscal_year - a.fiscal_year)[0];

  // Threshold dialog state
  const [fy, setFy] = useState(String(activeThreshold?.fiscal_year ?? new Date().getFullYear()));
  const [perCapita, setPerCapita] = useState(String(activeThreshold?.per_capita_indicator ?? 4.6));
  const [popBaseline, setPopBaseline] = useState(String(activeThreshold?.population_baseline ?? 50000));

  const scopedEntries = snapshot.cost_entries.filter((c) => c.is_exercise === exerciseFlag);
  const scopedAllocations = snapshot.mission_allocations.filter((a) => a.is_exercise === exerciseFlag);

  const summary = summarizeIncidentFinance(
    scopedEntries,
    scopedAllocations,
    snapshot.personnel_roster,
    snapshot.resource_catalog,
    activeThreshold,
    burnMode
  );

  const handleAddCost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !canManageFinance) return;
    const qty = Number(quantity) || 0;
    const rate = Number(unitRate) || 0;
    const fringe = costType === 'PERSONNEL' ? Number(fringePct) || 0 : 0;
    const total = calculateCostEntryTotal(qty, rate, fringe);

    localLedger.appendCostEntry({
      tenant_id: localLedger.getTenantId(),
      incident_id: incidentId,
      mission_id: null,
      is_exercise: exerciseFlag,
      phase,
      fema_category: femaCategory,
      cost_type: costType,
      description: description.trim(),
      quantity: qty,
      unit_rate_usd: rate,
      fringe_rate_pct: fringe,
      total_usd: total,
      source_type: 'Human-Verified',
      actor_id: session.actorId,
    });
    setDescription('');
  };

  const handleSaveThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageFinance) return;
    const fiscalYear = Number(fy) || new Date().getFullYear();
    const indicator = Number(perCapita) || 0;
    const pop = Number(popBaseline) || 0;
    localLedger.upsertFemaThreshold({
      id: activeThreshold?.fiscal_year === fiscalYear ? activeThreshold.id : undefined,
      tenant_id: localLedger.getTenantId(),
      fiscal_year: fiscalYear,
      per_capita_indicator: indicator,
      population_baseline: pop,
      calculated_threshold_usd: calculateThresholdUsd(indicator, pop),
      effective_date: `${fiscalYear}-10-01`,
      actor_id: session.actorId,
    });
    dialogRef.current?.close();
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-wide text-zinc-100 flex items-center gap-2">
            <DollarSign size={24} className="text-[#e0a905]" aria-hidden="true" />
            <span>Finance &amp; FEMA PA Threshold Tracker</span>
          </h1>
          <p className="text-sm text-zinc-300 mt-1">
            Standby-to-Response cost ledger with configurable fiscal-year FEMA Public Assistance indicators.
          </p>
        </div>

        <div role="group" aria-label="Projected Burn Rate Phase" className="inline-flex rounded-md border border-zinc-700 overflow-hidden">
          {(['STANDBY', 'RESPONSE'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setBurnMode(m)}
              aria-pressed={burnMode === m}
              className={`adaptive-control px-3 py-1.5 text-xs font-bold cursor-pointer ${
                burnMode === m ? 'bg-[#e0a905] text-zinc-950' : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              {m} Burn Model
            </button>
          ))}
        </div>
      </header>

      <FemaThresholdGauge
        threshold={activeThreshold}
        summary={summary}
        canConfigure={canManageFinance}
        onConfigureClick={() => dialogRef.current?.showModal()}
      />

      <div className="cem-kpi-grid">
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase text-zinc-300">Standby Total</div>
          <div className="text-2xl font-black font-mono text-zinc-100 mt-1">${summary.standbyTotalUsd.toLocaleString()}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase text-zinc-300">Response Total</div>
          <div className="text-2xl font-black font-mono text-[#e0a905] mt-1">${summary.responseTotalUsd.toLocaleString()}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase text-zinc-300">Recovery Total</div>
          <div className="text-2xl font-black font-mono text-sky-400 mt-1">${summary.recoveryTotalUsd.toLocaleString()}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-bold uppercase text-zinc-300">Projected {burnMode} Burn/Hr</div>
          <div className="text-2xl font-black font-mono text-emerald-400 mt-1">${summary.projectedHourlyBurnUsd.toLocaleString()}/hr</div>
        </div>
      </div>

      <form onSubmit={handleAddCost} className="glass-card adaptive-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold uppercase tracking-wide text-zinc-100">
            Append Cost Entry ({isExerciseMode ? 'EXERCISE' : 'LIVE'})
          </h2>
          {!canManageFinance && (
            <span className="text-xs font-extrabold text-[#FBBF24]">
              Locked — Finance or Admin Role Required
            </span>
          )}
        </div>
        <fieldset disabled={!canManageFinance} className="cem-kpi-grid disabled:opacity-60">
          <div className="space-y-1">
            <label htmlFor="cost-desc" className="block text-xs font-bold text-zinc-200">Description</label>
            <input id="cost-desc" required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g., EOC Watch Shift Staffing" className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="cost-phase" className="block text-xs font-bold text-zinc-200">Phase</label>
            <select id="cost-phase" value={phase} onChange={(e) => setPhase(e.target.value as CostEntryRecord['phase'])} className="eoc-input adaptive-control">
              <option value="STANDBY">Standby</option>
              <option value="RESPONSE">Response</option>
              <option value="RECOVERY">Recovery</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="cost-cat" className="block text-xs font-bold text-zinc-200">FEMA Category</label>
            <select id="cost-cat" value={femaCategory} onChange={(e) => setFemaCategory(e.target.value as FemaCategory)} className="eoc-input adaptive-control">
              {FEMA_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="cost-type" className="block text-xs font-bold text-zinc-200">Cost Type</label>
            <select id="cost-type" value={costType} onChange={(e) => setCostType(e.target.value as CostEntryRecord['cost_type'])} className="eoc-input adaptive-control">
              <option value="PERSONNEL">Personnel</option>
              <option value="EQUIPMENT">Equipment</option>
              <option value="CONTRACT">Contract</option>
              <option value="SUPPLY">Supply</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="cost-qty" className="block text-xs font-bold text-zinc-200">Hours / Units</label>
            <input id="cost-qty" type="number" step="0.5" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="cost-rate" className="block text-xs font-bold text-zinc-200">Unit Rate ($)</label>
            <input id="cost-rate" type="number" step="0.01" value={unitRate} onChange={(e) => setUnitRate(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="cost-fringe" className="block text-xs font-bold text-zinc-200">Fringe (%)</label>
            <input id="cost-fringe" type="number" step="0.1" value={fringePct} onChange={(e) => setFringePct(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={!canManageFinance} className="eoc-button-primary adaptive-control w-full">
              <PlusCircle size={15} aria-hidden="true" />
              <span>Record Cost</span>
            </button>
          </div>
        </fieldset>
      </form>

      <div className="glass-card adaptive-card cem-table-region" role="region" aria-label="FEMA Category Cost Summary" tabIndex={0}>
        <table className="w-full text-left border-collapse text-sm">
          <caption className="text-left text-base font-extrabold uppercase tracking-wide text-zinc-100 pb-3">
            FEMA Public Assistance Category Breakdown
          </caption>
          <thead>
            <tr className="border-b border-zinc-800 text-xs font-mono uppercase text-zinc-300">
              <th scope="col" className="py-2 pr-4">Category</th>
              <th scope="col" className="py-2 text-right">Accumulated Cost (USD)</th>
            </tr>
          </thead>
          <tbody>
            {FEMA_CATEGORIES.map((c) => (
              <tr key={c.code} className="border-b border-zinc-900">
                <th scope="row" className="py-2 pr-4 font-medium text-zinc-200">{c.label}</th>
                <td className="py-2 text-right font-mono font-bold text-zinc-100">${summary.byFemaCategory[c.code].toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Native <dialog> opened via showModal() per WCAG 2.1 AA / Modern Web Guidance */}
      <dialog ref={dialogRef} aria-labelledby="fema-config-title">
        <form onSubmit={handleSaveThreshold} className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-3">
            <h1 id="fema-config-title" className="text-lg font-extrabold uppercase text-zinc-100">
              Configure Fiscal-Year FEMA PA Threshold
            </h1>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close threshold dialog" className="eoc-button adaptive-control">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label htmlFor="cfg-fy" className="block text-xs font-bold text-zinc-200 mb-1">Fiscal Year</label>
              <input id="cfg-fy" type="number" required value={fy} onChange={(e) => setFy(e.target.value)} className="eoc-input adaptive-control" autoFocus />
            </div>
            <div>
              <label htmlFor="cfg-pci" className="block text-xs font-bold text-zinc-200 mb-1">Per-Capita Indicator ($)</label>
              <input id="cfg-pci" type="number" step="0.01" required value={perCapita} onChange={(e) => setPerCapita(e.target.value)} className="eoc-input adaptive-control" />
            </div>
            <div>
              <label htmlFor="cfg-pop" className="block text-xs font-bold text-zinc-200 mb-1">Population Baseline</label>
              <input id="cfg-pop" type="number" required value={popBaseline} onChange={(e) => setPopBaseline(e.target.value)} className="eoc-input adaptive-control" />
            </div>
            <p className="text-xs font-mono text-[#e0a905]">
              Calculated Threshold: ${calculateThresholdUsd(Number(perCapita), Number(popBaseline)).toLocaleString()}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className="eoc-button adaptive-control">Cancel</button>
            <button type="submit" className="eoc-button-primary adaptive-control">Save Threshold</button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
