import type { IcsRole } from '../../db/types';
import { localLedger } from '../../db/localLedger';

export type RbacAction =
  | 'VIEW_WORKSPACE'
  | 'WRITE_WATCH_LOG'
  | 'VERIFY_WATCH_LOG'
  | 'MANAGE_OPERATIONS'
  | 'MANAGE_FINANCE'
  | 'PUBLISH_SITREP'
  | 'EXPORT_SHARED_COP'
  | 'MANAGE_APPLIANCE'
  | 'TRIGGER_BACKUP'
  | 'MANAGE_ACTIVATION'
  | 'POST_POSITION_MESSAGE'
  | 'DISPATCH_GENERAL_NOTICE'
  | 'MANAGE_WORKER_REGISTER'
  | 'MANAGE_COP_LAYERS';

export type ModuleAccessLevel = 'MANAGE' | 'READ_ONLY' | 'DENIED';

export interface OperatorSession {
  actorId: string;
  displayName: string;
  role: IcsRole;
  authMethod: 'OIDC_SSO' | 'LOCAL_BREAK_GLASS';
  authenticatedAt: string;
  assignedSeatTitle?: string;
}

const ROLE_PERMISSIONS: Record<IcsRole, ReadonlySet<RbacAction>> = {
  ADMIN: new Set([
    'VIEW_WORKSPACE',
    'WRITE_WATCH_LOG',
    'VERIFY_WATCH_LOG',
    'MANAGE_OPERATIONS',
    'MANAGE_FINANCE',
    'PUBLISH_SITREP',
    'EXPORT_SHARED_COP',
    'MANAGE_APPLIANCE',
    'TRIGGER_BACKUP',
    'MANAGE_ACTIVATION',
    'POST_POSITION_MESSAGE',
    'DISPATCH_GENERAL_NOTICE',
    'MANAGE_WORKER_REGISTER',
    'MANAGE_COP_LAYERS',
  ]),
  EOC_MANAGER: new Set([
    'VIEW_WORKSPACE',
    'WRITE_WATCH_LOG',
    'VERIFY_WATCH_LOG',
    'MANAGE_OPERATIONS',
    'MANAGE_FINANCE',
    'PUBLISH_SITREP',
    'EXPORT_SHARED_COP',
    'MANAGE_ACTIVATION',
    'POST_POSITION_MESSAGE',
    'DISPATCH_GENERAL_NOTICE',
    'MANAGE_WORKER_REGISTER',
    'MANAGE_COP_LAYERS',
  ]),
  WATCH_OFFICER: new Set([
    'VIEW_WORKSPACE',
    'WRITE_WATCH_LOG',
    'VERIFY_WATCH_LOG',
    'MANAGE_OPERATIONS',
    'PUBLISH_SITREP',
    'MANAGE_ACTIVATION',
    'POST_POSITION_MESSAGE',
    'DISPATCH_GENERAL_NOTICE',
    'MANAGE_WORKER_REGISTER',
    'MANAGE_COP_LAYERS',
  ]),
  FINANCE: new Set([
    'VIEW_WORKSPACE',
    'WRITE_WATCH_LOG',
    'MANAGE_FINANCE',
    'POST_POSITION_MESSAGE',
    'MANAGE_WORKER_REGISTER',
  ]),
  PIO: new Set([
    'VIEW_WORKSPACE',
    'WRITE_WATCH_LOG',
    'PUBLISH_SITREP',
    'EXPORT_SHARED_COP',
    'POST_POSITION_MESSAGE',
    'DISPATCH_GENERAL_NOTICE',
  ]),
  FIELD_RESPONDER: new Set([
    'VIEW_WORKSPACE',
    'WRITE_WATCH_LOG',
    'POST_POSITION_MESSAGE',
    'MANAGE_COP_LAYERS',
  ]),
  LIAISON_READ_ONLY: new Set(['VIEW_WORKSPACE']),
};

export interface ModulePermissionRule {
  moduleId: string;
  label: string;
  editAction: RbacAction;
  restrictedReason: string;
}

export const MODULE_PERMISSION_RULES: Record<string, ModulePermissionRule> = {
  'finance-fema': {
    moduleId: 'finance-fema',
    label: 'Finance & FEMA Threshold',
    editAction: 'MANAGE_FINANCE',
    restrictedReason: 'Finance ledger and FEMA threshold edits require Finance, EOC Manager, or Admin access.',
  },
  'appliance-control': {
    moduleId: 'appliance-control',
    label: 'Local System & Backups',
    editAction: 'MANAGE_APPLIANCE',
    restrictedReason: 'System service controls and NVMe backups require Administration access.',
  },
  'watch-officer-desk': {
    moduleId: 'watch-officer-desk',
    label: 'Watch Officer Desk',
    editAction: 'WRITE_WATCH_LOG',
    restrictedReason: 'Watch report drafting requires Watch Officer, Operations, or Command access.',
  },
  'watch-center': {
    moduleId: 'watch-center',
    label: 'Incident & Unit Logs',
    editAction: 'WRITE_WATCH_LOG',
    restrictedReason: 'Log entries are read-only for Agency Liaison accounts.',
  },
  'guided-escalation': {
    moduleId: 'guided-escalation',
    label: 'Escalation & IAP Base',
    editAction: 'MANAGE_OPERATIONS',
    restrictedReason: 'Escalation and IAP modifications require Watch Officer, Operations, Planning, or Admin access.',
  },
  'operations-personnel': {
    moduleId: 'operations-personnel',
    label: 'Personnel Roster',
    editAction: 'MANAGE_OPERATIONS',
    restrictedReason: 'Personnel roster edits require Operations, Logistics, Watch Officer, or Admin access.',
  },
  'operations-resources': {
    moduleId: 'operations-resources',
    label: 'Resource Catalog',
    editAction: 'MANAGE_OPERATIONS',
    restrictedReason: 'Resource catalog edits require Logistics, Operations, Watch Officer, or Admin access.',
  },
  'operations-missions': {
    moduleId: 'operations-missions',
    label: 'Mission Assignments',
    editAction: 'MANAGE_OPERATIONS',
    restrictedReason: 'Mission assignment edits require Operations, Command, or Admin access.',
  },
  'executive-sitrep': {
    moduleId: 'executive-sitrep',
    label: 'Executive Situation Report',
    editAction: 'PUBLISH_SITREP',
    restrictedReason: 'Publishing Executive SitReps requires Watch Officer, PIO, EOC Manager, or Admin access.',
  },
  'worker-register': {
    moduleId: 'worker-register',
    label: 'Emergency Worker Register',
    editAction: 'MANAGE_WORKER_REGISTER',
    restrictedReason: 'Full register management requires Finance, Watch Officer, EOC Manager, or Admin access (self check-in remains available).',
  },
  'eoc-comms-board': {
    moduleId: 'eoc-comms-board',
    label: 'Position Message Board & Notices',
    editAction: 'POST_POSITION_MESSAGE',
    restrictedReason: 'Posting position messages requires an assigned operational seat (read-only for Liaison accounts).',
  },
  'gis-cop-suite': {
    moduleId: 'gis-cop-suite',
    label: 'Discipline Maps & Common Operating Picture',
    editAction: 'MANAGE_COP_LAYERS',
    restrictedReason: 'Adding or editing discipline COP markers requires an assigned operational or discipline seat.',
  },
};

const SESSION_KEY = 'cem_v8_operator_session';
export const SESSION_CHANGE_EVENT = 'cem:operator-session-changed';

export function canPerform(role: IcsRole, action: RbacAction): boolean {
  return ROLE_PERMISSIONS[role]?.has(action) ?? false;
}

export function getModuleAccess(role: IcsRole, moduleId: string): {
  level: ModuleAccessLevel;
  reason: string;
} {
  if (!canPerform(role, 'VIEW_WORKSPACE')) {
    return { level: 'DENIED', reason: 'Workspace access denied for this account.' };
  }
  const rule = MODULE_PERMISSION_RULES[moduleId];
  if (!rule) {
    return {
      level: role === 'LIAISON_READ_ONLY' ? 'READ_ONLY' : 'MANAGE',
      reason:
        role === 'LIAISON_READ_ONLY'
          ? 'Read-only access for Agency Liaison accounts.'
          : 'Full module access granted.',
    };
  }
  if (canPerform(role, rule.editAction)) {
    return { level: 'MANAGE', reason: `Authorized to view and update ${rule.label}.` };
  }
  return { level: 'READ_ONLY', reason: rule.restrictedReason };
}

export function resolveOperatorDisplayName(session: Pick<OperatorSession, 'displayName' | 'actorId'>): string {
  const rawName = (session.displayName || '').trim();
  const rawActor = (session.actorId || '').trim().toLowerCase();

  // Expand single-first-name or default admin session to full operator name
  if (
    rawName.toLowerCase() === 'michael' ||
    rawName.toLowerCase() === 'duty eoc administrator' ||
    (!rawName &&
      (rawActor.includes('michael') ||
        rawActor === 'admin@cascadia-em.local' ||
        rawActor === 'admin@cascadia-em.com' ||
        rawActor === 'watchcenter@cascadia-em.com'))
  ) {
    return 'Michael Fearnehough';
  }

  return rawName || session.actorId.trim() || 'Michael Fearnehough';
}

export function getActiveOperatorSession(): OperatorSession {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (raw) {
        return JSON.parse(raw) as OperatorSession;
      }
    } catch {
      // Fall through to default local operator session
    }
  }
  return {
    actorId: 'admin@cascadia-em.local',
    displayName: 'Michael Fearnehough',
    role: 'ADMIN',
    authMethod: 'OIDC_SSO',
    authenticatedAt: new Date().toISOString(),
  };
}

export function saveOperatorSession(session: OperatorSession): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent(SESSION_CHANGE_EVENT, { detail: session }));
  }
}

/**
 * Audited offline break-glass login when WAN / OIDC IdP is unavailable.
 * Appends an immutable AUTH_BREAK_GLASS record to local SQLite audit_trail.
 */
export async function performBreakGlassLogin(
  actorId: string,
  role: IcsRole,
  passphrase: string,
  justification: string,
  isExercise: 0 | 1,
  displayName?: string,
  assignedSeatTitle?: string
): Promise<{ ok: boolean; session?: OperatorSession; error?: string }> {
  if (!actorId.trim() || passphrase.trim().length < 8 || justification.trim().length < 6) {
    return {
      ok: false,
      error: 'Break-glass access requires actor ID, an 8+ character local passphrase, and an operational justification.',
    };
  }

  const session: OperatorSession = {
    actorId: actorId.trim(),
    displayName: displayName?.trim() || actorId.trim(),
    role,
    authMethod: 'LOCAL_BREAK_GLASS',
    authenticatedAt: new Date().toISOString(),
    assignedSeatTitle,
  };

  saveOperatorSession(session);
  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: isExercise,
    event_type: 'AUTH_BREAK_GLASS',
    entity_table: 'personnel_roster',
    entity_id: session.actorId,
    actor_id: session.actorId,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({
      role: session.role,
      displayName: session.displayName,
      assignedSeatTitle: session.assignedSeatTitle || null,
      authMethod: session.authMethod,
      justification: justification.trim(),
    }),
  });

  return { ok: true, session };
}
