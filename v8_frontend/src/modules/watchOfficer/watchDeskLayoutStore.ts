import { useEffect, useState } from 'react';

export type WatchDeskLayoutMode = 'SPLIT' | 'SIGNALS' | 'REPORT';

const STORAGE_KEY = 'cem_v8_watch_desk_layout_mode';
const CHANGE_EVENT = 'cem:watch-desk-layout-changed';

export function getWatchDeskLayoutMode(): WatchDeskLayoutMode {
  if (typeof window === 'undefined') return 'SPLIT';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'SPLIT' || raw === 'SIGNALS' || raw === 'REPORT') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'SPLIT';
}

export function setWatchDeskLayoutMode(next: WatchDeskLayoutMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
}

export function useWatchDeskLayoutMode(): [
  WatchDeskLayoutMode,
  (next: WatchDeskLayoutMode) => void,
] {
  const [mode, setMode] = useState<WatchDeskLayoutMode>(getWatchDeskLayoutMode);

  useEffect(() => {
    const sync = () => setMode(getWatchDeskLayoutMode());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return [mode, setWatchDeskLayoutMode];
}
