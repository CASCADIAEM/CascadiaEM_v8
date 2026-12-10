import React, { createContext, useContext, useEffect, useState } from 'react';

export type OperationalPhase = 'STEADY_STATE' | 'READINESS_RESPONSE' | 'RECOVERY_AAR';

interface ExerciseContextValue {
  isExerciseMode: boolean;
  exerciseFlag: 0 | 1;
  exerciseName: string;
  phase: OperationalPhase;
  setExerciseMode: (enabled: boolean, name?: string) => void;
  setPhase: (phase: OperationalPhase) => void;
}

const EXERCISE_KEY = 'cem_v8_exercise_mode';
const EXERCISE_NAME_KEY = 'cem_v8_exercise_name';
const PHASE_KEY = 'cem_v8_operational_phase';

const ExerciseContext = createContext<ExerciseContextValue | undefined>(undefined);

export const ExerciseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isExerciseMode, setIsExerciseMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(EXERCISE_KEY) === '1';
  });

  const [exerciseName, setExerciseName] = useState<string>(() => {
    if (typeof window === 'undefined') return 'ROUTINE DIAGNOSTIC DRILL';
    return window.localStorage.getItem(EXERCISE_NAME_KEY) || 'ROUTINE DIAGNOSTIC DRILL';
  });

  const [phase, setPhaseState] = useState<OperationalPhase>(() => {
    if (typeof window === 'undefined') return 'STEADY_STATE';
    const saved = window.localStorage.getItem(PHASE_KEY);
    if (saved === 'STEADY_STATE' || saved === 'READINESS_RESPONSE' || saved === 'RECOVERY_AAR') {
      return saved;
    }
    return 'STEADY_STATE';
  });

  useEffect(() => {
    window.localStorage.setItem(EXERCISE_KEY, isExerciseMode ? '1' : '0');
    window.localStorage.setItem(EXERCISE_NAME_KEY, exerciseName);
    document.documentElement.dataset.operationMode = isExerciseMode ? 'exercise' : 'live';
  }, [isExerciseMode, exerciseName]);

  const setExerciseMode = (enabled: boolean, name?: string) => {
    setIsExerciseMode(enabled);
    if (name && name.trim()) {
      setExerciseName(name.trim());
    }
  };

  const setPhase = (next: OperationalPhase) => {
    setPhaseState(next);
    window.localStorage.setItem(PHASE_KEY, next);
  };

  return (
    <ExerciseContext.Provider
      value={{
        isExerciseMode,
        exerciseFlag: isExerciseMode ? 1 : 0,
        exerciseName,
        phase,
        setExerciseMode,
        setPhase,
      }}
    >
      {children}
    </ExerciseContext.Provider>
  );
};

export function useExercise(): ExerciseContextValue {
  const ctx = useContext(ExerciseContext);
  if (!ctx) {
    throw new Error('useExercise must be used inside ExerciseProvider');
  }
  return ctx;
}
