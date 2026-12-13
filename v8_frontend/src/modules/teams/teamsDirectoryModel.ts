import type { ICSResource } from '../ResourcesManager';

export interface ResponderRecord {
  id: string;
  name: string;
  callsign: string;
  role: string;
  agency: string;
  status: 'ACTIVE' | 'STANDBY' | 'DEMOBILIZED';
  teamId?: string | null;
  skills?: string[];
}

export interface VerificationLogEntry {
  timestamp: string;
  user: string;
  note: string;
}

export interface OperationalUnitChecks {
  radio: boolean;
  safety: boolean;
  assets: boolean;
  leader: boolean;
}

export interface OperationalUnit {
  id: string;
  code: string;
  name: string;
  unitClass: string;
  status:
    | 'DEPLOYED'
    | 'STAGING AREA POOL'
    | 'ASSIGNED'
    | 'EN ROUTE'
    | 'ON SCENE'
    | 'UNAVAILABLE'
    | 'OUT OF SERVICE'
    | string;
  leaderId: string | null;
  radioFreq: string;
  operationalPeriod: string;
  workLocation: string;
  specialInstructions: string;
  verified: boolean;
  verificationLog: VerificationLogEntry[];
  checks: OperationalUnitChecks;
  members: string[];
  assignedResourceIds?: string[];
  targetId: 'staging' | 'field_ops' | 'medical' | string;
  mission?: string | null;
  tenant_id: 'cascadia_em';
  createdAt: string;
}

export type UnitStatusTone = 'staging' | 'active' | 'assigned' | 'unavailable';

export interface UnitStatusMeta {
  value: string;
  shortLabel: string;
  description: string;
  tone: UnitStatusTone;
}

export const UNIT_STATUS_OPTIONS: ReadonlyArray<UnitStatusMeta> = [
  {
    value: 'STAGING AREA POOL',
    shortLabel: 'STAGING',
    description: 'Unit is assembled in the staging pool and ready for assignment.',
    tone: 'staging',
  },
  {
    value: 'ASSIGNED',
    shortLabel: 'ASSIGNED',
    description: 'Unit has an active division or mission assignment.',
    tone: 'assigned',
  },
  {
    value: 'EN ROUTE',
    shortLabel: 'EN ROUTE',
    description: 'Unit is traveling to its assigned work location.',
    tone: 'assigned',
  },
  {
    value: 'DEPLOYED',
    shortLabel: 'DEPLOYED',
    description: 'Unit is deployed to field operations.',
    tone: 'active',
  },
  {
    value: 'ON SCENE',
    shortLabel: 'ON SCENE',
    description: 'Unit has arrived on scene and is executing its assignment.',
    tone: 'active',
  },
  {
    value: 'UNAVAILABLE',
    shortLabel: 'UNAVAILABLE',
    description: 'Unit is temporarily unavailable for reassignment.',
    tone: 'unavailable',
  },
  {
    value: 'OUT OF SERVICE',
    shortLabel: 'OUT OF SERVICE',
    description: 'Unit is out of service for maintenance, rest, or safety hold.',
    tone: 'unavailable',
  },
];

export function getUnitStatusMeta(status: string): UnitStatusMeta {
  const normalized = (status || '').trim().toUpperCase();
  const match = UNIT_STATUS_OPTIONS.find((opt) => opt.value === normalized);
  if (match) return match;
  return {
    value: normalized || 'STAGING AREA POOL',
    shortLabel: normalized || 'STAGING',
    description: 'Current operational readiness state for this unit.',
    tone: 'unavailable',
  };
}

export function normalizeKeyPart(value: string | undefined | null): string {
  return (value || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function deriveDeterministicUnitCode(rawId: string, rawCode?: string): string {
  const cleanedCode = (rawCode || '').trim().toUpperCase();
  if (cleanedCode) return cleanedCode;

  const cleanedId = String(rawId || 'UNIT').trim();
  const parts = cleanedId.split('-').filter(Boolean);
  const suffix = (parts[1] || parts[0] || '001').slice(-4).toUpperCase();
  return `UT-${suffix}`;
}

export function normalizeOperationalUnit(raw: any): OperationalUnit {
  const id = String(raw?.id ?? '');
  const uniqueMembers: string[] = Array.from(
    new Set<string>(
      (Array.isArray(raw?.members) ? raw.members : [])
        .map((m: unknown) => String(m))
        .filter((m: string) => Boolean(m))
    )
  );
  const uniqueAssetIds: string[] = Array.from(
    new Set<string>(
      (Array.isArray(raw?.assignedResourceIds) ? raw.assignedResourceIds : [])
        .map((a: unknown) => String(a))
        .filter((a: string) => Boolean(a))
    )
  );
  const leaderId: string | null = raw?.leaderId
    ? String(raw.leaderId)
    : uniqueMembers.length > 0
      ? uniqueMembers[0]
      : null;

  const rawFreq = typeof raw?.radioFreq === 'string' ? raw.radioFreq : '';
  const sanitizedFreq = rawFreq
    ? rawFreq.replace(/\(Tactical\s+(\d+)\)/i, '(Ops Channel $1)')
    : '154.280 MHz (Ops Channel 4)';

  return {
    id,
    code: deriveDeterministicUnitCode(id, raw?.code),
    name: normalizeKeyPart(raw?.name) || 'UNNAMED UNIT',
    unitClass: normalizeKeyPart(raw?.unitClass || raw?.type) || 'STRIKE TEAM',
    status: normalizeKeyPart(raw?.status) || 'STAGING AREA POOL',
    leaderId,
    radioFreq: sanitizedFreq,
    operationalPeriod: raw?.operationalPeriod || '2026-07-24 07:00 to 19:00',
    workLocation:
      raw?.workLocation || (raw?.targetId === 'staging' ? 'Staging Area Alpha' : 'Incident Zone'),
    specialInstructions:
      raw?.specialInstructions || 'Standard operational safety rules apply.',
    verified: Boolean(raw?.verified),
    verificationLog: Array.isArray(raw?.verificationLog) ? raw.verificationLog : [],
    checks: raw?.checks
      ? {
          radio: Boolean(raw.checks.radio),
          safety: Boolean(raw.checks.safety),
          assets: Boolean(raw.checks.assets),
          leader: Boolean(raw.checks.leader),
        }
      : { radio: true, safety: true, assets: true, leader: Boolean(leaderId) },
    members: uniqueMembers,
    assignedResourceIds: uniqueAssetIds,
    targetId: raw?.targetId || 'staging',
    mission: raw?.mission || null,
    tenant_id: 'cascadia_em',
    createdAt: raw?.createdAt || '',
  };
}

function scoreUnitCompleteness(u: OperationalUnit): number {
  let score = 0;
  if (u.verified) score += 100;
  if (u.leaderId) score += 30;
  score += u.members.length * 10;
  score += (u.assignedResourceIds?.length || 0) * 10;
  score += u.verificationLog.length * 5;
  if (u.status !== 'STAGING AREA POOL') score += 4;
  return score;
}

function choosePreferredUnit(a: OperationalUnit, b: OperationalUnit): OperationalUnit {
  const scoreA = scoreUnitCompleteness(a);
  const scoreB = scoreUnitCompleteness(b);
  if (scoreB !== scoreA) {
    return scoreB > scoreA ? b : a;
  }
  const timeA = Date.parse(a.createdAt || '') || 0;
  const timeB = Date.parse(b.createdAt || '') || 0;
  if (timeB !== timeA) {
    return timeB > timeA ? b : a;
  }
  return a;
}

export interface DeduplicatedUnitsResult {
  units: OperationalUnit[];
  duplicateCount: number;
}

/**
 * Normalizes, filters out demobilized units, and collapses duplicate records by:
 * 1. Exact `id`
 * 2. Exact `(code, name)`
 * 3. Exact `(name, unitClass)` (e.g., repeated seed/create rows with different auto-generated codes)
 *
 * When duplicates exist, keeps the most complete/verified/recent canonical record so
 * mutations target a real unit ID without rendering repeated directory rows.
 */
export function deduplicateActiveUnits(rawUnits: ReadonlyArray<any>): DeduplicatedUnitsResult {
  const activeNormalized = rawUnits
    .map(normalizeOperationalUnit)
    .filter((u) => u.id && u.status !== 'DEMOBILIZED');

  let duplicateCount = 0;

  // Pass 1: Deduplicate by ID
  const byId = new Map<string, OperationalUnit>();
  for (const unit of activeNormalized) {
    const existing = byId.get(unit.id);
    if (!existing) {
      byId.set(unit.id, unit);
    } else {
      duplicateCount += 1;
      byId.set(unit.id, choosePreferredUnit(existing, unit));
    }
  }

  // Pass 2: Deduplicate by normalized (name, unitClass) or (code, name)
  const bySignature = new Map<string, OperationalUnit>();
  const codeNameToSig = new Map<string, string>();

  for (const unit of byId.values()) {
    const nameClassSig = `${normalizeKeyPart(unit.name)}::${normalizeKeyPart(unit.unitClass)}`;
    const codeNameSig = `${normalizeKeyPart(unit.code)}::${normalizeKeyPart(unit.name)}`;
    const existingSig = bySignature.has(nameClassSig)
      ? nameClassSig
      : codeNameToSig.get(codeNameSig);

    if (!existingSig) {
      bySignature.set(nameClassSig, unit);
      codeNameToSig.set(codeNameSig, nameClassSig);
    } else {
      duplicateCount += 1;
      const existing = bySignature.get(existingSig)!;
      const winner = choosePreferredUnit(existing, unit);
      bySignature.set(existingSig, winner);
      codeNameToSig.set(
        `${normalizeKeyPart(winner.code)}::${normalizeKeyPart(winner.name)}`,
        existingSig
      );
    }
  }

  const units = Array.from(bySignature.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  );

  return { units, duplicateCount };
}

export function deduplicateById<T extends { id: string }>(items: ReadonlyArray<T>): T[] {
  const seen = new Map<string, T>();
  for (const item of items) {
    if (!item?.id) continue;
    if (!seen.has(item.id)) {
      seen.set(item.id, item);
    }
  }
  return Array.from(seen.values());
}

export function findDuplicateUnitConflict(
  existingUnits: ReadonlyArray<OperationalUnit>,
  candidateName: string,
  candidateClass: string
): OperationalUnit | null {
  const normName = normalizeKeyPart(candidateName);
  const normClass = normalizeKeyPart(candidateClass);
  return (
    existingUnits.find(
      (u) =>
        u.status !== 'DEMOBILIZED' &&
        normalizeKeyPart(u.name) === normName &&
        normalizeKeyPart(u.unitClass) === normClass
    ) || null
  );
}

export function generateUniqueUnitCode(
  unitClass: string,
  existingCodes: ReadonlyArray<string>,
  seedNumber?: number
): string {
  const existingSet = new Set(existingCodes.map((c) => normalizeKeyPart(c)));
  const prefix = (unitClass.split(' ')[0] || 'UNIT').substring(0, 4).toUpperCase();
  const start =
    typeof seedNumber === 'number' && Number.isFinite(seedNumber)
      ? Math.max(10, Math.min(99, Math.floor(seedNumber)))
      : 10 + (existingSet.size % 89);

  for (let offset = 0; offset < 90; offset++) {
    const num = 10 + ((start - 10 + offset) % 90);
    const candidate = `${prefix}-${num}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }
  return `${prefix}-${Date.now().toString().slice(-3)}`;
}

export function getAdditionalCrewCount(unit: OperationalUnit, leaderId: string | null): number {
  const uniqueMembers = new Set(unit.members || []);
  if (leaderId && uniqueMembers.has(leaderId)) {
    return Math.max(0, uniqueMembers.size - 1);
  }
  return uniqueMembers.size;
}

export function validateStrikeTeamAssetAddition(
  unit: OperationalUnit,
  asset: ICSResource,
  allResources: ReadonlyArray<ICSResource>
): string | null {
  if (normalizeKeyPart(unit.unitClass) !== 'STRIKE TEAM') return null;
  const assignedIds = unit.assignedResourceIds || [];
  if (assignedIds.length === 0) return null;

  const firstAsset = allResources.find((r) => r.id === assignedIds[0]);
  if (!firstAsset) return null;

  if (firstAsset.kind !== asset.kind || firstAsset.typing !== asset.typing) {
    return `NIMS Strike Team rule: all assets in ${unit.name} must match Kind "${firstAsset.kind}" and Typing "${firstAsset.typing}".`;
  }
  return null;
}
