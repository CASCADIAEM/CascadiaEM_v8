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

const PLACEHOLDER_SEED_TITLES = new Set([
  'usgs ens: m3.1 earthquake — 5 km ne of edmonds, wa',
  'wa emd alert & warning center — phone disruption & alternate numbers',
  'nws seattle weather briefing — coastal wind & river flood watch (puget sound)',
  'kcoem duty officer — regional weather monitoring & watch coordination',
  'pdc disasteraware advisory — pacific northwest coastal storm & high wind',
]);

/**
 * Identifies seeded Dec 10 placeholder bridge fixtures or test/drill stub signals
 * so stale demo items are automatically purged from live operational queues.
 */
export function isPlaceholderSeedSignal(sig: HazardSignal): boolean {
  const id = (sig.id || '').toLowerCase();
  const title = (sig.title || '').trim().toLowerCase();
  const msgId = (sig.externalMessageId || '').toLowerCase();

  if (
    id.startsWith('cem-bridge-') ||
    msgId.startsWith('cem-bridge-') ||
    msgId.startsWith('thr-waemd-awc-20261210') ||
    msgId.startsWith('thr-usgs-edmonds-m31') ||
    msgId.startsWith('thr-nws-seattle-watch-20261210') ||
    msgId.startsWith('thr-kcoem-coord-20261210') ||
    msgId.startsWith('thr-pdc-coastal-20261210')
  ) {
    return true;
  }

  if (PLACEHOLDER_SEED_TITLES.has(title)) {
    return true;
  }

  if (/^\[(?:system\s+test|test|demo|placeholder)\]/i.test(sig.title || '')) {
    return true;
  }

  return false;
}

export function loadPersistedWatchSignals(): HazardSignal[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(
      (item): item is HazardSignal =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as HazardSignal).id === 'string' &&
        PERSISTABLE_SOURCES.has((item as HazardSignal).source) &&
        !isPlaceholderSeedSignal(item as HazardSignal)
    );
    if (cleaned.length !== parsed.length) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function savePersistedWatchSignals(signals: HazardSignal[]): HazardSignal[] {
  const persistable = signals
    .filter((s) => PERSISTABLE_SOURCES.has(s.source) && !isPlaceholderSeedSignal(s))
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

const LIVE_WEATHER_ALERTS_KEY = 'cem_v8_live_nws_weather_alerts_v1';
export const LIVE_WEATHER_ALERTS_CHANGED_EVENT = 'cem:live-nws-weather-alerts-changed';

export function loadLiveWeatherAlertSignals(): HazardSignal[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LIVE_WEATHER_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HazardSignal =>
        Boolean(item) &&
        typeof item === 'object' &&
        (item as HazardSignal).source === 'NWS_NOAA' &&
        !isPlaceholderSeedSignal(item as HazardSignal)
    );
  } catch {
    return [];
  }
}

export function saveLiveWeatherAlertSignals(signals: ReadonlyArray<HazardSignal>): HazardSignal[] {
  const weatherOnly = signals
    .filter((s) => s.source === 'NWS_NOAA' && !isPlaceholderSeedSignal(s))
    .slice(0, 30);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LIVE_WEATHER_ALERTS_KEY, JSON.stringify(weatherOnly));
      window.dispatchEvent(
        new CustomEvent(LIVE_WEATHER_ALERTS_CHANGED_EVENT, { detail: weatherOnly })
      );
    } catch {
      // Ignore storage quota / SSR errors cleanly
    }
  }
  return weatherOnly;
}
