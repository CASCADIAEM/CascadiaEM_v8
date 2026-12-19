export type LifelineStatusKey = 'GREY' | 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN' | 'BLUE';

export type LifelineId =
  | 'safety'
  | 'food'
  | 'health'
  | 'energy'
  | 'comms'
  | 'transport'
  | 'hazmat'
  | 'water';

export interface LifelineColorToken {
  key: LifelineStatusKey;
  label: string;
  hex: string;
  rgb: string;
  description: string;
}

/**
 * Official FEMA Community Lifelines color tokens (Toolkit v2.0, Slide 60).
 */
export const LIFELINE_COLORS: Record<LifelineStatusKey, LifelineColorToken> = {
  GREY: {
    key: 'GREY',
    label: 'Unknown',
    hex: '#919395',
    rgb: 'rgb(145, 147, 149)',
    description: 'Extent of disruption and impacts to lifeline services is unknown.',
  },
  RED: {
    key: 'RED',
    label: 'Unstable',
    hex: '#C52038',
    rgb: 'rgb(197, 32, 56)',
    description: 'Lifeline services disrupted; no solution identified or in progress.',
  },
  ORANGE: {
    key: 'ORANGE',
    label: 'Stabilizing (Partial)',
    hex: '#F36C21',
    rgb: 'rgb(243, 108, 33)',
    description: 'Significant disruption remains; active stabilization underway.',
  },
  YELLOW: {
    key: 'YELLOW',
    label: 'Stabilizing',
    hex: '#FBBA16',
    rgb: 'rgb(251, 186, 22)',
    description: 'Services disrupted, but solution is in progress with estimated time to stabilization.',
  },
  GREEN: {
    key: 'GREEN',
    label: 'Stable',
    hex: '#5E9C42',
    rgb: 'rgb(94, 156, 66)',
    description: 'Lifeline services are stabilized, re-established, or not impacted.',
  },
  BLUE: {
    key: 'BLUE',
    label: 'Steady-State / Admin',
    hex: '#015287',
    rgb: 'rgb(1, 82, 135)',
    description: 'Administrative / deliberate planning steady-state designation.',
  },
};

export const LIFELINE_LABELS: Record<LifelineId, string> = {
  safety: 'Safety & Security',
  food: 'Food, Hydration & Shelter',
  health: 'Health & Medical',
  energy: 'Energy (Power & Fuel)',
  comms: 'Communications',
  transport: 'Transportation',
  hazmat: 'Hazardous Materials',
  water: 'Water Systems',
};

export const LIFELINE_ORDER: LifelineId[] = [
  'safety',
  'food',
  'health',
  'energy',
  'comms',
  'transport',
  'hazmat',
  'water',
];

export const LIFELINE_CYCLE_ORDER: LifelineStatusKey[] = [
  'GREEN',
  'YELLOW',
  'ORANGE',
  'RED',
  'GREY',
];

export function nextLifelineStatus(current: LifelineStatusKey): LifelineStatusKey {
  const idx = LIFELINE_CYCLE_ORDER.indexOf(current);
  return LIFELINE_CYCLE_ORDER[(idx + 1) % LIFELINE_CYCLE_ORDER.length];
}
