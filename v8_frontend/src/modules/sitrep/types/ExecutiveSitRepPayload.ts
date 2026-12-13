export type DistributionScope = 'INTERNAL_SOVEREIGN' | 'SHARED_COP';
export type LifelineStatus = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED' | 'GREY';

export const FEMA_LIFELINE_NAMES = [
  'Safety & Security',
  'Food, Hydration & Shelter',
  'Health & Medical',
  'Energy',
  'Communications',
  'Transportation',
  'Hazardous Materials',
  'Water Systems',
] as const;

export type FemaLifelineName = (typeof FEMA_LIFELINE_NAMES)[number];

export interface SitRepBlufBullet {
  text: string;
  sourceAttribution: string;
  timestamp: string;
  verified: boolean;
  isProtectedTribalData?: boolean;
}

export interface FemaLifelineEntry {
  name: FemaLifelineName;
  status: LifelineStatus;
  deltaNote: string;
}

export interface LineOfEffort {
  objective: string;
  leadSection: string;
  status: 'IN_PROGRESS' | 'COMPLETE' | 'AT_RISK' | 'PLANNED';
  nextMilestone: string;
}

export interface InternalCostMeter {
  fiscalYear: number;
  standbyTotalUsd: number;
  responseTotalUsd: number;
  recoveryTotalUsd: number;
  grandTotalUsd: number;
  thresholdUsd: number;
  thresholdPercent: number;
}

export interface ExecutiveSitRepPayload {
  reportId: string;
  incidentNumber: string;
  incidentName: string;
  operationalPeriod: string;
  preparedBy: string;
  preparedAt: string;
  isExercise: boolean;
  distributionScope: DistributionScope;
  blufBullets: SitRepBlufBullet[];
  femaLifelines: FemaLifelineEntry[];
  linesOfEffort: LineOfEffort[];
  internalCostMeter?: InternalCostMeter;
  redactedFieldCount: number;
}

export function createDefaultLifelines(): FemaLifelineEntry[] {
  return FEMA_LIFELINE_NAMES.map((name) => ({
    name,
    status: 'GREEN',
    deltaNote: 'Normal steady-state operations; no reported disruptions.',
  }));
}

export function validateExecutiveSitRepPayload(payload: ExecutiveSitRepPayload): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!payload.incidentName.trim()) {
    errors.push('incidentName is required.');
  }
  if (!payload.preparedAt || Number.isNaN(Date.parse(payload.preparedAt))) {
    errors.push('preparedAt must be a valid ISO-8601 timestamp.');
  }
  if (payload.blufBullets.length === 0) {
    errors.push('At least 1 BLUF bullet is required.');
  }
  if (payload.blufBullets.length > 4) {
    errors.push(`BLUF supports a maximum of 4 bullets (received ${payload.blufBullets.length}).`);
  }

  payload.blufBullets.forEach((b, idx) => {
    if (b.text.length > 180) {
      errors.push(`BLUF bullet #${idx + 1} exceeds 180 characters (${b.text.length}).`);
    }
    if (!b.verified && !b.text.startsWith('[UNCONFIRMED]')) {
      errors.push(`Unverified BLUF bullet #${idx + 1} must carry the [UNCONFIRMED] prefix.`);
    }
    if (!b.sourceAttribution.trim()) {
      errors.push(`BLUF bullet #${idx + 1} is missing sourceAttribution.`);
    }
  });

  const lifelineSet = new Set(payload.femaLifelines.map((l) => l.name));
  for (const requiredName of FEMA_LIFELINE_NAMES) {
    if (!lifelineSet.has(requiredName)) {
      errors.push(`Missing required FEMA Lifeline: ${requiredName}.`);
    }
  }
  if (payload.femaLifelines.length !== FEMA_LIFELINE_NAMES.length) {
    errors.push(`Expected exactly ${FEMA_LIFELINE_NAMES.length} FEMA Lifelines.`);
  }

  if (payload.distributionScope === 'SHARED_COP' && payload.internalCostMeter !== undefined) {
    errors.push('SOVEREIGNTY_VIOLATION: internalCostMeter must be stripped when distributionScope is SHARED_COP.');
  }

  if (
    payload.distributionScope === 'SHARED_COP' &&
    payload.blufBullets.some((b) => b.isProtectedTribalData)
  ) {
    errors.push('SOVEREIGNTY_VIOLATION: Protected Tribal records must be redacted when distributionScope is SHARED_COP.');
  }

  return { valid: errors.length === 0, errors };
}
