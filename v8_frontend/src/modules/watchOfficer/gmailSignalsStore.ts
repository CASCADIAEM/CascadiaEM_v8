import { mergeSignalsInPlace } from './signalTriageEngine';
import type { HazardSignal } from './types';

const STORAGE_KEY = 'cem_v8_persisted_watch_signals_v1';
const CHANGE_EVENT = 'cem:persisted-watch-signals-changed';
const MAX_PERSISTED_SIGNALS = 60;

const PERSISTABLE_SOURCES = new Set<HazardSignal['source']>([
  'GMAIL_INTAKE',
  'SOCIAL_LEAD',
  'GOOGLE_CHAT',
  'CALENDAR_MEET',
  'MANUAL_WATCH',
]);

export function loadPersistedWatchSignals(): HazardSignal[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HazardSignal =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as HazardSignal).id === 'string' &&
        PERSISTABLE_SOURCES.has((item as HazardSignal).source)
    );
  } catch {
    return [];
  }
}

export function savePersistedWatchSignals(signals: HazardSignal[]): HazardSignal[] {
  const persistable = signals
    .filter((s) => PERSISTABLE_SOURCES.has(s.source))
    .slice(0, MAX_PERSISTED_SIGNALS);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: persistable }));
    } catch {
      // Ignore storage quota / SSR errors cleanly
    }
  }
  return persistable;
}

export function upsertPersistedWatchSignals(incoming: HazardSignal[]): HazardSignal[] {
  const existing = loadPersistedWatchSignals();
  const merged = mergeSignalsInPlace(existing, incoming);
  return savePersistedWatchSignals(merged);
}
