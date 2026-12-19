import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Layers,
  MapPin,
  RotateCcw,
  Shield,
  Users,
} from 'lucide-react';
import { useExerciseMode } from '../../context/ExerciseModeContext';
import { LifelineBadge } from './LifelineBadge';
import { EdmondsReadinessTab } from './EdmondsReadinessTab';
import { CountyEsfReferenceTab } from './CountyEsfReferenceTab';
import {
  LIFELINE_ORDER,
  nextLifelineStatus,
  type LifelineId,
} from './lifelineColors';
import {
  SCENARIO_RUN_CARDS,
  TIMELINE_MILESTONES,
  type CirStatus,
} from './runCardsModel';
import { POSITION_GUIDES } from './positionGuidesModel';
import {
  createDefaultRunCardsState,
  getCompletionStats,
  loadRunCardsState,
  saveRunCardsState,
  toggleRunCardAction,
  type RunCardsState,
} from './runCardsStore';

type ActiveTab = 'runcard' | 'positions' | 'timeline' | 'edmonds' | 'counties';

const CIR_BADGE_STYLES: Record<CirStatus, string> = {
  VERIFIED: 'bg-emerald-100 text-emerald-950 border-emerald-500',
  VERIFYING: 'bg-amber-100 text-amber-950 border-amber-500',
  ASSUMED: 'bg-slate-200 text-slate-900 border-slate-400',
  ESCALATED: 'bg-red-100 text-red-950 border-red-500',
};

export const RunCardsView: React.FC = () => {
  const { isExerciseMode } = useExerciseMode();
  const [activeTab, setActiveTab] = useState<ActiveTab>('runcard');
  const [scenarioId, setScenarioId] = useState<string>(SCENARIO_RUN_CARDS[0].id);
  const [positionId, setPositionId] = useState<string>(POSITION_GUIDES[0].id);
  const [state, setState] = useState<RunCardsState>(() =>
    loadRunCardsState(isExerciseMode),
  );

  useEffect(() => {
    setState(loadRunCardsState(isExerciseMode));
  }, [isExerciseMode]);

  const updateState = (next: RunCardsState) => {
    setState(next);
    saveRunCardsState(isExerciseMode, next);
  };

  const scenario = useMemo(
    () =>
      SCENARIO_RUN_CARDS.find((s) => s.id === scenarioId) ?? SCENARIO_RUN_CARDS[0],
    [scenarioId],
  );

  const position = useMemo(
    () => POSITION_GUIDES.find((p) => p.id === positionId) ?? POSITION_GUIDES[0],
    [positionId],
  );

  const posStats = useMemo(
    () =>
      getCompletionStats(
        position.initialActions.map((a) => a.id),
        state.completedActionIds,
      ),
    [position, state.completedActionIds],
  );

  const handleCycleLifeline = (id: LifelineId) => {
    const current = state.lifelineStatuses[id] ?? 'BLUE';
    updateState({
      ...state,
      lifelineStatuses: {
        ...state.lifelineStatuses,
        [id]: nextLifelineStatus(current),
      },
    });
  };

  return (
    <section
      aria-label="Run Cards and Position Guides"
      className="flex flex-col gap-4 p-4 sm:p-6 bg-slate-50 dark:bg-[#0B1628] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-slate-700"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#0F2442] text-[#E0A905] border border-[#E0A905]/40">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Run Cards &amp; Position Guides
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              First-2-Hour action checklists, reporting links, and scenario baselines to eliminate operational paralysis.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isExerciseMode && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-950 border border-amber-500">
              EXERCISE MODE
            </span>
          )}
          <select
            aria-label="Select Scenario Run Card"
            value={scenarioId}
            onChange={(e) => setScenarioId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] text-xs font-bold"
          >
            {SCENARIO_RUN_CARDS.map((card) => (
              <option key={card.id} value={card.id}>
                {card.code} — {card.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => updateState(createDefaultRunCardsState())}
            title="Reset checklist progress and lifeline colors"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13233E] hover:border-[#E0A905]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </header>

      {/* Official FEMA Community Lifelines Strip */}
      <div className="flex flex-wrap items-center justify-around gap-2 p-3 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
        {LIFELINE_ORDER.map((id) => (
          <LifelineBadge
            key={id}
            id={id}
            status={state.lifelineStatuses[id] ?? 'BLUE'}
            size={50}
            onClick={() => handleCycleLifeline(id)}
          />
        ))}
      </div>

      {/* Tabs */}
      <nav aria-label="Run Cards tabs" className="flex flex-wrap gap-2">
        {[
          { id: 'runcard' as const, label: 'Scenario Run Card', icon: Shield },
          { id: 'positions' as const, label: 'Position Guides', icon: Users },
          { id: 'timeline' as const, label: 'First-2-Hour Timeline', icon: Clock },
          { id: 'edmonds' as const, label: 'Edmonds Readiness', icon: MapPin },
          { id: 'counties' as const, label: 'County ESFs', icon: Layers },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
              activeTab === id
                ? 'bg-[#0F2442] text-[#E0A905] border-[#E0A905]'
                : 'bg-white dark:bg-[#13233E] text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-[#E0A905]'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* TAB 1: SCENARIO RUN CARD */}
      {activeTab === 'runcard' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">{scenario.name}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {scenario.subtitle} · {scenario.activationLevel}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-[#0F2442] text-[#E0A905]">
                {scenario.code}
              </span>
            </div>
            <p className="mt-2 text-xs font-semibold text-amber-800 dark:text-[#E0A905]">
              Baseline Model: {scenario.hazusHeadline}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                State Priorities ({scenario.statePriorities.length})
              </h3>
              <ul className="space-y-1.5 text-xs">
                {scenario.statePriorities.map((p) => (
                  <li key={p.id} className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#0F2442] dark:text-[#E0A905] shrink-0">
                      {p.id}
                    </span>
                    <span>{p.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                Initial Objectives ({scenario.federalObjectives.length})
              </h3>
              <ul className="space-y-1.5 text-xs">
                {scenario.federalObjectives.map((obj) => (
                  <li key={obj.id} className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span className="font-mono font-bold text-[#0F2442] dark:text-[#E0A905] shrink-0">
                        {obj.id}
                      </span>
                      <span>{obj.text}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-[#13233E] shrink-0">
                      {obj.owner}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Capability CIRs */}
          <div className="space-y-3">
            {scenario.capabilities.map((cap) => (
              <div
                key={cap.id}
                className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-bold">{cap.name}</h3>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    {cap.modeledImpact}
                  </span>
                </div>
                <div className="space-y-2">
                  {cap.cirs.map((cir) => (
                    <div
                      key={cir.id}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">
                          {cir.id}: {cir.question}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${CIR_BADGE_STYLES[cir.status]}`}
                        >
                          {cir.status} · {cir.owner}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">
                        <strong>Finding:</strong> {cir.finding}
                      </p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                        <strong>Action:</strong> {cir.action} ({cir.resource})
                      </p>
                      {(cir.coachingWhy || cir.whenToAct || cir.successLooksLike) && (
                        <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                          {cir.coachingWhy && (
                            <div className="p-2 rounded bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60">
                              <span className="font-bold uppercase tracking-wide text-sky-900 dark:text-sky-300 block">
                                Why We Do This
                              </span>
                              <span className="text-slate-800 dark:text-slate-200">{cir.coachingWhy}</span>
                            </div>
                          )}
                          {cir.whenToAct && (
                            <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                              <span className="font-bold uppercase tracking-wide text-amber-900 dark:text-amber-300 block">
                                When to Act
                              </span>
                              <span className="text-slate-800 dark:text-slate-200">{cir.whenToAct}</span>
                            </div>
                          )}
                          {cir.successLooksLike && (
                            <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                              <span className="font-bold uppercase tracking-wide text-emerald-900 dark:text-emerald-300 block">
                                Success Looks Like
                              </span>
                              <span className="text-slate-800 dark:text-slate-200">{cir.successLooksLike}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: POSITION GUIDES */}
      {activeTab === 'positions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-3 flex flex-col gap-1.5">
            {POSITION_GUIDES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPositionId(p.id)}
                className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                  p.id === positionId
                    ? 'bg-[#0F2442] text-[#E0A905] border-[#E0A905] font-bold'
                    : 'bg-white dark:bg-[#101F38] border-slate-200 dark:border-slate-700 hover:border-[#E0A905]'
                }`}
              >
                <div className="font-bold">{p.shortTitle}</div>
                <div className="text-[10px] opacity-80">{p.tier}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 space-y-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{position.title}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {position.whereYouFit}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[#0F2442] text-[#E0A905]">
                  {posStats.done}/{posStats.total} ({posStats.pct}%)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 text-xs">
                <div>
                  <div className="font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Reports To
                  </div>
                  <div className="mt-0.5">{position.reportsTo}</div>
                </div>
                <div>
                  <div className="font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Direct Reports
                  </div>
                  <div className="mt-0.5">{position.directReports.join(', ')}</div>
                </div>
                <div>
                  <div className="font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Key Coordination
                  </div>
                  <div className="mt-0.5">{position.coordinationLinks.join(', ')}</div>
                </div>
              </div>
            </div>

            {/* First-2-Hour Action Checklist */}
            <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2.5">
                Start-Here Action Checklist
              </h3>
              <ul className="space-y-2">
                {position.initialActions.map((act) => {
                  const isDone = state.completedActionIds.includes(act.id);
                  return (
                    <li key={act.id}>
                      <button
                        type="button"
                        onClick={() => updateState(toggleRunCardAction(state, act.id))}
                        className="w-full flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700 hover:border-[#E0A905] text-left text-xs"
                      >
                        {isDone ? (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-mono font-bold text-[#0F2442] dark:text-[#E0A905] shrink-0">
                          {act.time}
                        </span>
                        <span className={isDone ? 'line-through opacity-70 flex-1' : 'flex-1'}>
                          {act.text}
                        </span>
                        {act.critical2Hr && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-400 shrink-0">
                            0–2 HR
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* First-2-Hour Deliverables */}
            <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700">
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#E0A905]" aria-hidden="true" />
                Required First-2-Hour Deliverables
              </h3>
              <ul className="space-y-2 text-xs">
                {position.first2HrProducts.map((prod) => (
                  <li
                    key={prod.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700"
                  >
                    <div>
                      <div className="font-bold">{prod.name}</div>
                      <div className="text-slate-600 dark:text-slate-300">
                        To: {prod.recipient}
                      </div>
                    </div>
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#0F2442] text-[#E0A905]">
                      Due H+{String(Math.floor(prod.dueMinutes / 60)).padStart(2, '0')}:
                      {String(prod.dueMinutes % 60).padStart(2, '0')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TIMELINE */}
      {activeTab === 'timeline' && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#101F38] border border-slate-200 dark:border-slate-700 space-y-2.5">
          {TIMELINE_MILESTONES.map((m) => (
            <div
              key={m.time}
              className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-3 rounded-lg bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-700 text-xs"
            >
              <span className="font-mono font-bold text-sm text-[#0F2442] dark:text-[#E0A905] w-20 shrink-0">
                {m.time}
              </span>
              <div className="flex-1">
                <div className="font-bold">{m.title}</div>
                <div className="text-slate-600 dark:text-slate-300">{m.detail}</div>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-[#13233E] shrink-0">
                {m.owner}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: CITY OF EDMONDS READINESS */}
      {activeTab === 'edmonds' && (
        <EdmondsReadinessTab isExerciseMode={isExerciseMode} />
      )}

      {/* TAB 5: REGIONAL COUNTY ESF REFERENCE */}
      {activeTab === 'counties' && <CountyEsfReferenceTab />}
    </section>
  );
};
