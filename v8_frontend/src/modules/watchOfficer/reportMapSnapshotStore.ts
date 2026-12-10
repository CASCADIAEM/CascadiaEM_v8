import { useEffect, useState } from 'react';

export interface SavedReportMapSnapshot {
  id: string;
  title: string;
  caption: string;
  sourceAttribution: string;
  timestampIso: string;
  referenceUrl: string;
  imageDataUrl: string;
  boundsSummary?: string;
}

const STORAGE_KEY = 'cem_v8_report_map_snapshots';
const CHANGE_EVENT = 'cem:report-map-snapshots-changed';

export function loadSavedReportMapSnapshots(): SavedReportMapSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedReportMapSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function saveReportMapSnapshot(snapshot: SavedReportMapSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadSavedReportMapSnapshots().filter((s) => s.id !== snapshot.id);
    // Keep most recent 6 snapshots to stay well inside browser localStorage limits
    const next = [snapshot, ...existing].slice(0, 6);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function useSavedReportMapSnapshots(): SavedReportMapSnapshot[] {
  const [snapshots, setSnapshots] = useState<SavedReportMapSnapshot[]>(loadSavedReportMapSnapshots);

  useEffect(() => {
    const sync = () => setSnapshots(loadSavedReportMapSnapshots());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return snapshots;
}
