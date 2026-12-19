import React, { createContext, useContext, useState } from 'react';

const EXERCISE_MODE_KEY = 'cascadia_global_exercise_mode_v1';

interface ExerciseModeContextValue {
  isExerciseMode: boolean;
  setExerciseMode: (next: boolean) => void;
  toggleExerciseMode: () => void;
}

const ExerciseModeContext = createContext<ExerciseModeContextValue>({
  isExerciseMode: false,
  setExerciseMode: () => {},
  toggleExerciseMode: () => {},
});

function readInitialExerciseMode(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  return window.localStorage.getItem(EXERCISE_MODE_KEY) === 'true';
}

export const ExerciseModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isExerciseMode, setIsExerciseModeState] = useState<boolean>(readInitialExerciseMode);

  const setExerciseMode = (next: boolean) => {
    setIsExerciseModeState(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(EXERCISE_MODE_KEY, String(next));
    }
  };

  const toggleExerciseMode = () => setExerciseMode(!isExerciseMode);

  return (
    <ExerciseModeContext.Provider
      value={{ isExerciseMode, setExerciseMode, toggleExerciseMode }}
    >
      {children}
    </ExerciseModeContext.Provider>
  );
};

export function useExerciseMode(): ExerciseModeContextValue {
  return useContext(ExerciseModeContext);
}
