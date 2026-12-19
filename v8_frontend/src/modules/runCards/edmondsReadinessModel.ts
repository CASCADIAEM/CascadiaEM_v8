export type EdmondsWatchStatus = 'GREEN' | 'AMBER' | 'RED';

export interface EdmondsIndicator {
  id: string;
  title: string;
  source: string;
  guidance: string;
}

export interface EdmondsPhaseStep {
  id: string;
  window: string;
  title: string;
  detail: string;
}

export interface EdmondsReadinessState {
  indicatorStatuses: Record<string, EdmondsWatchStatus>;
  completedStepIds: string[];
}

export const EDMONDS_WATCH_STATUS_META: Record<
  EdmondsWatchStatus,
  { label: string; shortCode: string; badgeClass: string }
> = {
  GREEN: {
    label: 'Normal Monitoring',
    shortCode: 'G',
    badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-500',
  },
  AMBER: {
    label: 'Enhanced Watch / Minor Impact',
    shortCode: 'A',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-500',
  },
  RED: {
    label: 'Significant Impact / Action Required',
    shortCode: 'R',
    badgeClass: 'bg-red-100 text-red-950 border-red-500',
  },
};

export const EDMONDS_DAILY_INDICATORS: EdmondsIndicator[] = [
  {
    id: 'edm-weather',
    title: '1. Weather, Tides & Coastal Flooding',
    source: 'NWS Seattle / NOAA Tides',
    guidance:
      'Active advisories/warnings, wind gusts, snow/ice on hills, and King Tide or coastal flooding along Edmonds waterfront and bowls.',
  },
  {
    id: 'edm-utilities',
    title: '2. Power, Water & Telecom Utilities',
    source: 'Snohomish PUD / PW / Carriers',
    guidance:
      'Active Snohomish PUD outage count in Edmonds, water/sewer lift station status, and commercial cellular or broadband disruptions.',
  },
  {
    id: 'edm-mobility',
    title: '3. Ferry, Rail & Arterial Mobility',
    source: 'WSF / BNSF / WSDOT / PW Streets',
    guidance:
      'Edmonds–Kingston ferry delays, BNSF coastal corridor, SR-104 / SR-524 / SR-99 closures, and downed trees on steep hill routes.',
  },
  {
    id: 'edm-cyber',
    title: '4. Cyber & Municipal IT Posture',
    source: 'City IT / CISA Advisories',
    guidance:
      'Municipal network, firewall, phone, and Microsoft 365 availability; active regional cyber advisories or unplanned outages.',
  },
  {
    id: 'edm-staffing',
    title: '5. Departmental Staffing & Equipment',
    source: 'PD / PW / Admin / IT Leads',
    guidance:
      'Core staffing levels, plow/sand truck readiness, and Public Works Facility (7110 210th St SW) backup generator status.',
  },
];

export const EDMONDS_SPOT_TRIGGERS: string[] = [
  'NWS Warning affecting Edmonds (wind, winter storm, coastal flood)',
  'Power outage exceeding 500 customers or hitting a critical City facility',
  'Major arterial (SR-104 / SR-524 / SR-99) or Edmonds–Kingston ferry closure',
  'Confirmed municipal cyber, email, phone, or network disruption',
  'Multi-department incident response requiring City coordination',
];

export const EDMONDS_PHASED_STEPS: EdmondsPhaseStep[] = [
  {
    id: 'phase-w1-roster',
    window: 'Week 1',
    title: 'Verify Essential Roster & Disaster Pay Agreements',
    detail: 'Confirm multi-channel contacts, finance disaster pay codes, and ICS-214 timekeeping rules.',
  },
  {
    id: 'phase-w1-facility',
    window: 'Week 1',
    title: 'Walk Public Works Facility (7110 210th St SW)',
    detail: 'Designate generator-backed Watch Office space and place existing City VHF radios into service.',
  },
  {
    id: 'phase-w2-watch',
    window: 'Weeks 2–3',
    title: 'Launch Mon–Fri 8:30 AM Virtual Duty Watch',
    detail: 'Rotate 4–5 Duty Watch Officers (~1–2 hrs/day) publishing concise 1-page SitReps.',
  },
  {
    id: 'phase-w2-comms',
    window: 'Weeks 2–3',
    title: 'Run Weekly VHF, Zello & MeshCore Comms Checks',
    detail: 'Verify two-way check-ins across Public Works, Edmonds Bowl, and Picnic Point.',
  },
  {
    id: 'phase-w4-plans',
    window: 'Weeks 4–5',
    title: 'Finalize 4 Core Continuity Plans',
    detail: 'Winter storms, power outage, network/cyber outage, and remote staffing procedures.',
  },
  {
    id: 'phase-w4-drill',
    window: 'Weeks 4–5',
    title: 'Lock Certified ERT Roster & Run 90-Min Shadow Drill',
    detail: 'Verify IS-700, IS-800, ICS-100, and ICS-200 certificates; practice Spot Report & briefing SOP.',
  },
  {
    id: 'phase-launch',
    window: 'Launch',
    title: 'Transition to Steady-State Watch & Public Works EOC',
    detail: 'On-time 8:30 AM SitRep rhythm and 15-minute Spot Report capability active.',
  },
];

const LIVE_KEY = 'cascadia_edmonds_readiness_live_v1';
const EXERCISE_KEY = 'cascadia_edmonds_readiness_exercise_v1';
const memoryStore = new Map<string, string>();

export function getEdmondsStorageKey(isExercise: boolean): string {
  return isExercise ? EXERCISE_KEY : LIVE_KEY;
}

export function createDefaultEdmondsState(): EdmondsReadinessState {
  return {
    indicatorStatuses: EDMONDS_DAILY_INDICATORS.reduce(
      (acc, ind) => {
        acc[ind.id] = 'GREEN';
        return acc;
      },
      {} as Record<string, EdmondsWatchStatus>,
    ),
    completedStepIds: [],
  };
}

export function nextEdmondsStatus(current: EdmondsWatchStatus): EdmondsWatchStatus {
  if (current === 'GREEN') return 'AMBER';
  if (current === 'AMBER') return 'RED';
  return 'GREEN';
}

export function loadEdmondsState(isExercise: boolean): EdmondsReadinessState {
  const key = getEdmondsStorageKey(isExercise);
  try {
    const raw =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(key)
        : memoryStore.get(key) ?? null;
    if (!raw) return createDefaultEdmondsState();
    const parsed = JSON.parse(raw);
    return {
      indicatorStatuses: {
        ...createDefaultEdmondsState().indicatorStatuses,
        ...(parsed?.indicatorStatuses ?? {}),
      },
      completedStepIds: Array.isArray(parsed?.completedStepIds)
        ? parsed.completedStepIds
        : [],
    };
  } catch {
    return createDefaultEdmondsState();
  }
}

export function saveEdmondsState(
  isExercise: boolean,
  state: EdmondsReadinessState,
): void {
  const key = getEdmondsStorageKey(isExercise);
  const raw = JSON.stringify(state);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, raw);
    return;
  }
  memoryStore.set(key, raw);
}

export function clearEdmondsState(isExercise: boolean): void {
  const key = getEdmondsStorageKey(isExercise);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(key);
  }
  memoryStore.delete(key);
}

/**
 * Formats an off-grid MeshCore compact SPOTREP (<140 characters).
 */
export function formatMeshCoreSpotRep(params: {
  unit: string;
  location: string;
  status: EdmondsWatchStatus;
  summary: string;
  isExercise?: boolean;
}): { message: string; length: number; withinLimit: boolean } {
  const prefix = params.isExercise ? 'EX-' : '';
  const code = EDMONDS_WATCH_STATUS_META[params.status].shortCode;
  const unit = (params.unit.trim() || 'PW-WATCH').toUpperCase();
  const loc = (params.location.trim() || '7110-210TH-SW').toUpperCase();
  const sum = (params.summary.trim() || 'ROUTINE CHECK').toUpperCase();
  const message = `${prefix}SPOTREP | ${unit} | ${loc} | ${code} | ${sum}`;
  return {
    message,
    length: message.length,
    withinLimit: message.length <= 140,
  };
}
