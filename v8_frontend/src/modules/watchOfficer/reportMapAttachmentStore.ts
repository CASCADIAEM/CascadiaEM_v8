import { useEffect, useState } from 'react';
import {
  createDefaultMapAttachment,
  type OptionalReportMapAttachment,
} from './ics201ReportModel';

const CHANGE_EVENT = 'cem:watch-report-map-draft-changed';

const memoryCache: Record<0 | 1, OptionalReportMapAttachment | null> = {
  0: null,
  1: null,
};

function storageKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1
    ? 'cem_v8_watch_report_map_draft_exercise'
    : 'cem_v8_watch_report_map_draft_live';
}

export function loadWatchReportMapDraft(exerciseFlag: 0 | 1): OptionalReportMapAttachment {
  if (memoryCache[exerciseFlag]) {
    return memoryCache[exerciseFlag]!;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(storageKey(exerciseFlag));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OptionalReportMapAttachment>;
        const hydrated: OptionalReportMapAttachment = {
          ...createDefaultMapAttachment(),
          ...parsed,
        };
        memoryCache[exerciseFlag] = hydrated;
        return hydrated;
      }
    } catch {
      // Ignore storage errors and return fresh default
    }
  }
  const fresh = createDefaultMapAttachment();
  memoryCache[exerciseFlag] = fresh;
  return fresh;
}

export function saveWatchReportMapDraft(
  exerciseFlag: 0 | 1,
  next: OptionalReportMapAttachment
): void {
  memoryCache[exerciseFlag] = next;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(storageKey(exerciseFlag), JSON.stringify(next));
    } catch {
      // Large PNG data URLs can exceed sessionStorage quota; keep full attachment in memoryCache
      try {
        window.sessionStorage.setItem(
          storageKey(exerciseFlag),
          JSON.stringify({ ...next, imageDataUrl: null })
        );
      } catch {
        // Ignore
      }
    }
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { exerciseFlag } }));
  }
}

export function useWatchReportMapDraft(exerciseFlag: 0 | 1): [
  OptionalReportMapAttachment,
  (next: OptionalReportMapAttachment) => void,
] {
  const [mapAttachment, setMapAttachment] = useState<OptionalReportMapAttachment>(() =>
    loadWatchReportMapDraft(exerciseFlag)
  );

  useEffect(() => {
    setMapAttachment(loadWatchReportMapDraft(exerciseFlag));
    const sync = () => setMapAttachment(loadWatchReportMapDraft(exerciseFlag));
    window.addEventListener(CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
    };
  }, [exerciseFlag]);

  const update = (next: OptionalReportMapAttachment) => {
    saveWatchReportMapDraft(exerciseFlag, next);
    setMapAttachment(next);
  };

  return [mapAttachment, update];
}
