import { useEffect, useState } from 'react';
import { localLedger } from './localLedger';
import type { Wave1DatabaseSnapshot } from './types';

export function useLocalLedger(): Wave1DatabaseSnapshot {
  const [snapshot, setSnapshot] = useState<Wave1DatabaseSnapshot>(() => localLedger.getSnapshot());

  useEffect(() => {
    setSnapshot(localLedger.getSnapshot());
    return localLedger.subscribe(setSnapshot);
  }, []);

  return snapshot;
}
