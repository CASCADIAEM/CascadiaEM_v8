import React, { createContext, useContext, useEffect, useState } from 'react';
import { localLedger } from '../db/localLedger';
import { useExercise } from './ExerciseContext';

export type ActivationPhaseId = 'PHASE_1' | 'PHASE_2' | 'PHASE_3';
export type ActivationLevelId = 'LEVEL_4' | 'LEVEL_3' | 'LEVEL_2' | 'LEVEL_1';

export interface ActivationPhaseMeta {
  id: ActivationPhaseId;
  shortLabel: string;
  title: string;
  summary: string;
  checklist: string[];
}

export interface ActivationLevelMeta {
  id: ActivationLevelId;
  shortLabel: string;
  title: string;
  headerLabel: string;
  summary: string;
  badgeTone: 'steady' | 'monitoring' | 'partial' | 'full';
}

export const ACTIVATION_PHASES: ActivationPhaseMeta[] = [
  {
    id: 'PHASE_1',
    shortLabel: 'Phase 1',
    title: 'Phase 1 — Initial Stand-Up & Notifications',
    summary:
      'Review plans; send initial notifications that the EOC is preparing for activation and issue team alerts.',
    checklist: [
      'Review EOC activation plans and incident briefing',
      'Send initial notification that EOC is preparing for activation',
      'Issue Emergency Response Team (ERT) and position alerts',
    ],
  },
  {
    id: 'PHASE_2',
    shortLabel: 'Phase 2',
    title: 'Phase 2 — Facility, Comms & Access Prep',
    summary:
      'Facility review; deploy EOC computers; test radios; ensure connections; place signage; restrict access.',
    checklist: [
      'Complete EOC facility safety and power/HVAC review',
      'Deploy EOC computers and workstations',
      'Test primary radios, phones, and backup network connections',
      'Place directional/security signage and restrict facility access',
    ],
  },
  {
    id: 'PHASE_3',
    shortLabel: 'Phase 3',
    title: 'Phase 3 — Operational Readiness & IOR',
    summary:
      'Run computer updates; close facility to non-essential use; prepare to issue Initial Operating Report (IOR); issue badges or enforce badge requirements.',
    checklist: [
      'Run computer updates and verify local offline sync',
      'Close facility to non-essential use',
      'Prepare to issue Initial Operating Report (IOR)',
      'Issue badges or enforce EOC badge check-in requirements',
    ],
  },
];

export const ACTIVATION_LEVELS: ActivationLevelMeta[] = [
  {
    id: 'LEVEL_4',
    shortLabel: 'Level 4',
    title: 'Level 4 — Steady State',
    headerLabel: 'LEVEL-4 | STEADY STATE',
    summary: 'Watch Center operations, daily reporting, and monitoring.',
    badgeTone: 'steady',
  },
  {
    id: 'LEVEL_3',
    shortLabel: 'Level 3',
    title: 'Level 3 — Monitoring',
    headerLabel: 'LEVEL-3 | MONITORING',
    summary: 'Incident monitoring and reporting, notifications to support team.',
    badgeTone: 'monitoring',
  },
  {
    id: 'LEVEL_2',
    shortLabel: 'Level 2',
    title: 'Level 2 — Partial Activation',
    headerLabel: 'LEVEL-2 | PARTIAL ACTIVATION',
    summary: 'Partial activation with select resources and teams.',
    badgeTone: 'partial',
  },
  {
    id: 'LEVEL_1',
    shortLabel: 'Level 1',
    title: 'Level 1 — Full Activation',
    headerLabel: 'LEVEL-1 | FULL ACTIVATION',
    summary: 'Full activation.',
    badgeTone: 'full',
  },
];

interface StoredActivationState {
  activationPhase: ActivationPhaseId;
  activationLevel: ActivationLevelId;
  completedChecklistKeys: string[];
  updatedAt: string;
  updatedBy: string;
}

const DEFAULT_STATE: StoredActivationState = {
  activationPhase: 'PHASE_1',
  activationLevel: 'LEVEL_4',
  completedChecklistKeys: [],
  updatedAt: new Date().toISOString(),
  updatedBy: 'Watch Center',
};

function storageKeyForMode(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? 'cem_v8_activation_state_exercise' : 'cem_v8_activation_state_live';
}

function loadState(exerciseFlag: 0 | 1): StoredActivationState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(storageKeyForMode(exerciseFlag));
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredActivationState>;
    return {
      activationPhase: parsed.activationPhase || 'PHASE_1',
      activationLevel: parsed.activationLevel || 'LEVEL_4',
      completedChecklistKeys: Array.isArray(parsed.completedChecklistKeys)
        ? parsed.completedChecklistKeys
        : [],
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      updatedBy: parsed.updatedBy || 'Watch Center',
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface ActivationContextValue {
  activationPhase: ActivationPhaseId;
  activationLevel: ActivationLevelId;
  phaseMeta: ActivationPhaseMeta;
  levelMeta: ActivationLevelMeta;
  completedChecklistKeys: string[];
  updatedAt: string;
  updatedBy: string;
  setActivationPhase: (next: ActivationPhaseId, actorId: string) => void;
  setActivationLevel: (next: ActivationLevelId, actorId: string) => void;
  toggleChecklistItem: (key: string, actorId: string) => void;
}

const ActivationContext = createContext<ActivationContextValue | undefined>(undefined);

export const ActivationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { exerciseFlag } = useExercise();
  const [state, setState] = useState<StoredActivationState>(() => loadState(exerciseFlag));

  useEffect(() => {
    setState(loadState(exerciseFlag));
  }, [exerciseFlag]);

  const persist = (next: StoredActivationState) => {
    setState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(storageKeyForMode(exerciseFlag), JSON.stringify(next));
      } catch {
        // Ignore quota restrictions
      }
    }
  };

  const setActivationPhase = (nextPhase: ActivationPhaseId, actorId: string) => {
    const prevPhase = state.activationPhase;
    const next: StoredActivationState = {
      ...state,
      activationPhase: nextPhase,
      updatedAt: new Date().toISOString(),
      updatedBy: actorId,
    };
    persist(next);
    localLedger.appendAudit({
      tenant_id: localLedger.getTenantId(),
      is_exercise: exerciseFlag,
      event_type: 'ACTIVATION_PHASE_CHANGE',
      entity_table: 'tenants',
      entity_id: localLedger.getTenantId(),
      actor_id: actorId,
      source_type: 'Human-Verified',
      before_json: JSON.stringify({ activationPhase: prevPhase }),
      after_json: JSON.stringify({ activationPhase: nextPhase }),
    });
  };

  const setActivationLevel = (nextLevel: ActivationLevelId, actorId: string) => {
    const prevLevel = state.activationLevel;
    const next: StoredActivationState = {
      ...state,
      activationLevel: nextLevel,
      updatedAt: new Date().toISOString(),
      updatedBy: actorId,
    };
    persist(next);
    localLedger.appendAudit({
      tenant_id: localLedger.getTenantId(),
      is_exercise: exerciseFlag,
      event_type: 'ACTIVATION_LEVEL_CHANGE',
      entity_table: 'tenants',
      entity_id: localLedger.getTenantId(),
      actor_id: actorId,
      source_type: 'Human-Verified',
      before_json: JSON.stringify({ activationLevel: prevLevel }),
      after_json: JSON.stringify({ activationLevel: nextLevel }),
    });
  };

  const toggleChecklistItem = (key: string, actorId: string) => {
    const exists = state.completedChecklistKeys.includes(key);
    const nextKeys = exists
      ? state.completedChecklistKeys.filter((k) => k !== key)
      : [...state.completedChecklistKeys, key];
    persist({
      ...state,
      completedChecklistKeys: nextKeys,
      updatedAt: new Date().toISOString(),
      updatedBy: actorId,
    });
  };

  const phaseMeta =
    ACTIVATION_PHASES.find((p) => p.id === state.activationPhase) || ACTIVATION_PHASES[0];
  const levelMeta =
    ACTIVATION_LEVELS.find((l) => l.id === state.activationLevel) || ACTIVATION_LEVELS[0];

  return (
    <ActivationContext.Provider
      value={{
        activationPhase: state.activationPhase,
        activationLevel: state.activationLevel,
        phaseMeta,
        levelMeta,
        completedChecklistKeys: state.completedChecklistKeys,
        updatedAt: state.updatedAt,
        updatedBy: state.updatedBy,
        setActivationPhase,
        setActivationLevel,
        toggleChecklistItem,
      }}
    >
      {children}
    </ActivationContext.Provider>
  );
};

export function useActivation(): ActivationContextValue {
  const ctx = useContext(ActivationContext);
  if (!ctx) {
    throw new Error('useActivation must be used inside ActivationProvider');
  }
  return ctx;
}
