import {
  LIFELINE_ORDER,
  type LifelineId,
  type LifelineStatusKey,
} from './lifelineColors';

export interface RunCardsState {
  completedActionIds: string[];
  lifelineStatuses: Record<LifelineId, LifelineStatusKey>;
}

const LIVE_KEY = 'cascadia_run_cards_live_v1';
const EXERCISE_KEY = 'cascadia_run_cards_exercise_v1';
const memoryStore = new Map<string, string>();

export function getRunCardsStorageKey(isExercise: boolean): string {
  return isExercise ? EXERCISE_KEY : LIVE_KEY;
}

export function createDefaultLifelineStatuses(): Record<LifelineId, LifelineStatusKey> {
  return LIFELINE_ORDER.reduce(
    (acc, id) => {
      acc[id] = 'BLUE';
      return acc;
    },
    {} as Record<LifelineId, LifelineStatusKey>,
  );
}

export function createDefaultRunCardsState(): RunCardsState {
  return {
    completedActionIds: [],
    lifelineStatuses: createDefaultLifelineStatuses(),
  };
}

function readRaw(key: string): string | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, value);
    return;
  }
  memoryStore.set(key, value);
}

export function clearRunCardsState(isExercise: boolean): void {
  const key = getRunCardsStorageKey(isExercise);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(key);
  }
  memoryStore.delete(key);
}

export function loadRunCardsState(isExercise: boolean): RunCardsState {
  try {
    const raw = readRaw(getRunCardsStorageKey(isExercise));
    if (!raw) return createDefaultRunCardsState();
    const parsed = JSON.parse(raw);
    return {
      completedActionIds: Array.isArray(parsed?.completedActionIds)
        ? parsed.completedActionIds
        : [],
      lifelineStatuses: {
        ...createDefaultLifelineStatuses(),
        ...(parsed?.lifelineStatuses ?? {}),
      },
    };
  } catch {
    return createDefaultRunCardsState();
  }
}

export function saveRunCardsState(isExercise: boolean, state: RunCardsState): void {
  writeRaw(getRunCardsStorageKey(isExercise), JSON.stringify(state));
}

export function toggleRunCardAction(
  state: RunCardsState,
  actionId: string,
): RunCardsState {
  const exists = state.completedActionIds.includes(actionId);
  const completedActionIds = exists
    ? state.completedActionIds.filter((id) => id !== actionId)
    : [...state.completedActionIds, actionId];
  return { ...state, completedActionIds };
}

export function getCompletionStats(
  allActionIds: string[],
  completedActionIds: string[],
): { done: number; total: number; pct: number } {
  const total = allActionIds.length;
  if (total === 0) return { done: 0, total: 0, pct: 0 };
  const doneSet = new Set(completedActionIds);
  const done = allActionIds.filter((id) => doneSet.has(id)).length;
  return { done, total, pct: Math.round((done / total) * 100) };
}
