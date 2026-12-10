import { useEffect, useState } from 'react';
import { localLedger } from '../../../db/localLedger';
import { generateUuidV7 } from '../../../db/uuidv7';

export type DisciplineLayerKey =
  | 'police'
  | 'fire'
  | 'publicWorks'
  | 'cert'
  | 'esf'
  | 'partner';

export type DisciplineLayerToggles = Record<DisciplineLayerKey, boolean>;

export const DEFAULT_DISCIPLINE_LAYERS: DisciplineLayerToggles = {
  police: true,
  fire: true,
  publicWorks: true,
  cert: true,
  esf: true,
  partner: true,
};

export interface DisciplineLayerMeta {
  key: DisciplineLayerKey;
  label: string;
  esfCode: string;
  badge: string;
  color: string;
  keyAttributePrompt: string;
}

export const DISCIPLINE_LAYERS_META: DisciplineLayerMeta[] = [
  {
    key: 'police',
    label: 'Police / Law Enforcement',
    esfCode: 'ESF-13',
    badge: 'PD',
    color: '#3b82f6',
    keyAttributePrompt: 'e.g., Road closure, traffic control post, perimeter unit, call sign',
  },
  {
    key: 'fire',
    label: 'Fire & Rescue',
    esfCode: 'ESF-4',
    badge: 'FD',
    color: '#ef4444',
    keyAttributePrompt: 'e.g., Engine/task force staging, hydrant/water supply, rescue sector',
  },
  {
    key: 'publicWorks',
    label: 'Public Works & Utilities',
    esfCode: 'ESF-3 / ESF-12',
    badge: 'PW',
    color: '#f59e0b',
    keyAttributePrompt: 'e.g., Power outage feeder, generator site, debris route, water station',
  },
  {
    key: 'cert',
    label: 'CERT / Community Volunteers',
    esfCode: 'CERT',
    badge: 'CERT',
    color: '#10b981',
    keyAttributePrompt: 'e.g., Wellness check zone, damage assessment team, shelter support',
  },
  {
    key: 'esf',
    label: 'ESF Coordination Desks',
    esfCode: 'ESF 1–15',
    badge: 'ESF',
    color: '#a855f7',
    keyAttributePrompt: 'e.g., ESF-6 shelter capacity, ESF-8 medical post, ESF-2 MeshCore node',
  },
  {
    key: 'partner',
    label: 'Partner & Mutual Aid Agencies',
    esfCode: 'PARTNER',
    badge: 'PA',
    color: '#06b6d4',
    keyAttributePrompt: 'e.g., County/State EOC liaison, Tribal liaison, Red Cross / VOAD hub',
  },
];

export interface DisciplineCopItem {
  id: string;
  discipline: DisciplineLayerKey;
  esfCode: string;
  title: string;
  status: 'ACTIVE' | 'STAGED' | 'MONITORING' | 'RESOLVED';
  keyAttributes: string;
  lat: number;
  lon: number;
  reportedBy: string;
  updatedAt: string;
}

const CHANGE_EVENT = 'cem:discipline-cop-changed';

function storageKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? 'cem_v8_cop_items_exercise' : 'cem_v8_cop_items_live';
}

export function loadDisciplineCopItems(exerciseFlag: 0 | 1): DisciplineCopItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(exerciseFlag));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DisciplineCopItem[]) : [];
  } catch {
    return [];
  }
}

function saveDisciplineCopItems(exerciseFlag: 0 | 1, items: DisciplineCopItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(exerciseFlag), JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { exerciseFlag } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useDisciplineCopItems(exerciseFlag: 0 | 1): DisciplineCopItem[] {
  const [items, setItems] = useState<DisciplineCopItem[]>(() => loadDisciplineCopItems(exerciseFlag));

  useEffect(() => {
    setItems(loadDisciplineCopItems(exerciseFlag));
    const onChange = () => setItems(loadDisciplineCopItems(exerciseFlag));
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [exerciseFlag]);

  return items;
}

export function addDisciplineCopItem(params: {
  exerciseFlag: 0 | 1;
  discipline: DisciplineLayerKey;
  title: string;
  status: DisciplineCopItem['status'];
  keyAttributes: string;
  lat: number;
  lon: number;
  reportedBy: string;
}): DisciplineCopItem {
  const meta =
    DISCIPLINE_LAYERS_META.find((m) => m.key === params.discipline) || DISCIPLINE_LAYERS_META[0];
  const item: DisciplineCopItem = {
    id: generateUuidV7(),
    discipline: params.discipline,
    esfCode: meta.esfCode,
    title: params.title.trim(),
    status: params.status,
    keyAttributes: params.keyAttributes.trim() || 'Operational asset posted to COP',
    lat: params.lat,
    lon: params.lon,
    reportedBy: params.reportedBy,
    updatedAt: new Date().toISOString(),
  };
  const current = loadDisciplineCopItems(params.exerciseFlag);
  saveDisciplineCopItems(params.exerciseFlag, [item, ...current]);
  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: params.exerciseFlag,
    event_type: 'COP_DISCIPLINE_ITEM_ADDED',
    entity_table: 'incidents',
    entity_id: item.id,
    actor_id: params.reportedBy,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({
      discipline: item.discipline,
      esfCode: item.esfCode,
      title: item.title,
      status: item.status,
    }),
  });
  return item;
}

export function removeDisciplineCopItem(exerciseFlag: 0 | 1, id: string): void {
  const next = loadDisciplineCopItems(exerciseFlag).filter((i) => i.id !== id);
  saveDisciplineCopItems(exerciseFlag, next);
}
