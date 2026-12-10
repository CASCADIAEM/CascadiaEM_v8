import { useEffect, useState } from 'react';
import { localLedger } from '../../db/localLedger';
import { generateUuidV7 } from '../../db/uuidv7';

export interface WorkerShiftSpan {
  checkIn: string;
  checkOut: string;
  durationMinutes: number;
}

export interface EmergencyWorkerRecord {
  id: string;
  incidentId: string;
  fullName: string;
  agencyOrDiscipline: string;
  assignedPosition: string;
  badgeNumber: string;
  qualification: string;
  contactInfo: string;
  status: 'CHECKED_IN' | 'CHECKED_OUT';
  activeShiftStart: string | null;
  completedShifts: WorkerShiftSpan[];
  registeredAt: string;
  registeredBy: string;
}

export interface PositionMessageRecord {
  id: string;
  incidentId: string;
  fromPosition: string;
  fromActor: string;
  toPosition: string; // 'ALL_POSITIONS' or specific seat title
  priority: 'ROUTINE' | 'PRIORITY' | 'URGENT';
  subject: string;
  body: string;
  createdAt: string;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
}

export interface GeneralNoticeRecord {
  id: string;
  incidentId: string;
  category: 'GENERAL' | 'SHIFT_BRIEFING' | 'SAFETY' | 'FACILITY';
  title: string;
  body: string;
  pinnedOnScreen: boolean;
  dispatchedChannels: string[];
  createdBy: string;
  createdAt: string;
}

export interface EocOpsState {
  workers: EmergencyWorkerRecord[];
  messages: PositionMessageRecord[];
  notices: GeneralNoticeRecord[];
}

const CHANGE_EVENT = 'cem:eoc-ops-changed';

function storageKey(exerciseFlag: 0 | 1): string {
  return exerciseFlag === 1 ? 'cem_v8_eoc_ops_exercise' : 'cem_v8_eoc_ops_live';
}

function defaultState(): EocOpsState {
  const now = new Date().toISOString();
  return {
    workers: [
      {
        id: 'ew-seed-watch-1',
        incidentId: 'default',
        fullName: 'Duty Watch Officer',
        agencyOrDiscipline: 'Cascadia Emergency Management',
        assignedPosition: 'Watch Officer',
        badgeNumber: 'CEM-001',
        qualification: 'NIMS Type 3 Watch Officer',
        contactInfo: 'Watch Desk · Ch 1',
        status: 'CHECKED_IN',
        activeShiftStart: now,
        completedShifts: [],
        registeredAt: now,
        registeredBy: 'system',
      },
    ],
    messages: [
      {
        id: 'msg-seed-1',
        incidentId: 'default',
        fromPosition: 'Watch Officer',
        fromActor: 'Watch Desk',
        toPosition: 'ALL_POSITIONS',
        priority: 'ROUTINE',
        subject: 'EOC Position Board Online',
        body: 'All assigned EOC seats and discipline desks can post coordination updates and acknowledge operational messages here.',
        createdAt: now,
        acknowledgedBy: null,
        acknowledgedAt: null,
      },
    ],
    notices: [],
  };
}

export function loadEocOpsState(exerciseFlag: 0 | 1): EocOpsState {
  if (typeof window === 'undefined') return defaultState();
  try {
    const raw = window.localStorage.getItem(storageKey(exerciseFlag));
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<EocOpsState>;
    return {
      workers: Array.isArray(parsed.workers) ? parsed.workers : defaultState().workers,
      messages: Array.isArray(parsed.messages) ? parsed.messages : defaultState().messages,
      notices: Array.isArray(parsed.notices) ? parsed.notices : [],
    };
  } catch {
    return defaultState();
  }
}

function saveEocOpsState(exerciseFlag: 0 | 1, state: EocOpsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(exerciseFlag), JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { exerciseFlag } }));
  } catch {
    // Ignore quota errors
  }
}

export function useEocOpsState(exerciseFlag: 0 | 1): EocOpsState {
  const [state, setState] = useState<EocOpsState>(() => loadEocOpsState(exerciseFlag));

  useEffect(() => {
    setState(loadEocOpsState(exerciseFlag));
    const onChange = () => setState(loadEocOpsState(exerciseFlag));
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [exerciseFlag]);

  return state;
}

export function calculateWorkerDutyMinutes(
  worker: EmergencyWorkerRecord,
  nowMs: number = Date.now()
): number {
  const completed = worker.completedShifts.reduce((acc, s) => acc + s.durationMinutes, 0);
  if (worker.status === 'CHECKED_IN' && worker.activeShiftStart) {
    const startMs = new Date(worker.activeShiftStart).getTime();
    if (Number.isFinite(startMs) && nowMs > startMs) {
      return completed + Math.floor((nowMs - startMs) / 60000);
    }
  }
  return completed;
}

export function formatDutyDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function registerEmergencyWorker(params: {
  exerciseFlag: 0 | 1;
  incidentId: string;
  fullName: string;
  agencyOrDiscipline: string;
  assignedPosition: string;
  badgeNumber: string;
  qualification: string;
  contactInfo: string;
  checkInImmediately: boolean;
  actorId: string;
}): EmergencyWorkerRecord {
  const now = new Date().toISOString();
  const state = loadEocOpsState(params.exerciseFlag);
  const record: EmergencyWorkerRecord = {
    id: generateUuidV7(),
    incidentId: params.incidentId,
    fullName: params.fullName.trim(),
    agencyOrDiscipline: params.agencyOrDiscipline.trim() || 'Local Emergency Management',
    assignedPosition: params.assignedPosition.trim() || 'General Staff',
    badgeNumber: params.badgeNumber.trim() || `EW-${String(state.workers.length + 1).padStart(3, '0')}`,
    qualification: params.qualification.trim() || 'Emergency Worker',
    contactInfo: params.contactInfo.trim() || 'On-Site',
    status: params.checkInImmediately ? 'CHECKED_IN' : 'CHECKED_OUT',
    activeShiftStart: params.checkInImmediately ? now : null,
    completedShifts: [],
    registeredAt: now,
    registeredBy: params.actorId,
  };
  saveEocOpsState(params.exerciseFlag, { ...state, workers: [record, ...state.workers] });
  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: params.exerciseFlag,
    event_type: 'EMERGENCY_WORKER_REGISTERED',
    entity_table: 'personnel_roster',
    entity_id: record.id,
    actor_id: params.actorId,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({
      fullName: record.fullName,
      assignedPosition: record.assignedPosition,
      status: record.status,
    }),
  });
  return record;
}

export function toggleWorkerCheckInOut(params: {
  exerciseFlag: 0 | 1;
  workerId: string;
  actorId: string;
  nowIso?: string;
}): EmergencyWorkerRecord | null {
  const nowIso = params.nowIso || new Date().toISOString();
  const nowMs = new Date(nowIso).getTime();
  const state = loadEocOpsState(params.exerciseFlag);
  let updatedRecord: EmergencyWorkerRecord | null = null;

  const workers = state.workers.map((w) => {
    if (w.id !== params.workerId) return w;
    if (w.status === 'CHECKED_IN' && w.activeShiftStart) {
      const startMs = new Date(w.activeShiftStart).getTime();
      const durationMinutes = Math.max(1, Math.round((nowMs - startMs) / 60000));
      updatedRecord = {
        ...w,
        status: 'CHECKED_OUT',
        activeShiftStart: null,
        completedShifts: [
          ...w.completedShifts,
          { checkIn: w.activeShiftStart, checkOut: nowIso, durationMinutes },
        ],
      };
      return updatedRecord;
    }
    updatedRecord = {
      ...w,
      status: 'CHECKED_IN',
      activeShiftStart: nowIso,
    };
    return updatedRecord;
  });

  if (!updatedRecord) return null;
  saveEocOpsState(params.exerciseFlag, { ...state, workers });
  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: params.exerciseFlag,
    event_type: (updatedRecord as EmergencyWorkerRecord).status === 'CHECKED_IN' ? 'WORKER_CHECK_IN' : 'WORKER_CHECK_OUT',
    entity_table: 'personnel_roster',
    entity_id: params.workerId,
    actor_id: params.actorId,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({
      status: (updatedRecord as EmergencyWorkerRecord).status,
      timestamp: nowIso,
    }),
  });
  return updatedRecord;
}

export function postPositionMessage(params: {
  exerciseFlag: 0 | 1;
  incidentId: string;
  fromPosition: string;
  fromActor: string;
  toPosition: string;
  priority: PositionMessageRecord['priority'];
  subject: string;
  body: string;
}): PositionMessageRecord {
  const state = loadEocOpsState(params.exerciseFlag);
  const msg: PositionMessageRecord = {
    id: generateUuidV7(),
    incidentId: params.incidentId,
    fromPosition: params.fromPosition,
    fromActor: params.fromActor,
    toPosition: params.toPosition,
    priority: params.priority,
    subject: params.subject.trim(),
    body: params.body.trim(),
    createdAt: new Date().toISOString(),
    acknowledgedBy: null,
    acknowledgedAt: null,
  };
  saveEocOpsState(params.exerciseFlag, { ...state, messages: [msg, ...state.messages] });
  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: params.exerciseFlag,
    event_type: 'POSITION_MESSAGE_POSTED',
    entity_table: 'incident_logs',
    entity_id: msg.id,
    actor_id: params.fromActor,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({ to: msg.toPosition, priority: msg.priority, subject: msg.subject }),
  });
  return msg;
}

export function acknowledgePositionMessage(params: {
  exerciseFlag: 0 | 1;
  messageId: string;
  actorId: string;
}): void {
  const state = loadEocOpsState(params.exerciseFlag);
  const now = new Date().toISOString();
  const messages = state.messages.map((m) =>
    m.id === params.messageId ? { ...m, acknowledgedBy: params.actorId, acknowledgedAt: now } : m
  );
  saveEocOpsState(params.exerciseFlag, { ...state, messages });
}

export function publishGeneralNotice(params: {
  exerciseFlag: 0 | 1;
  incidentId: string;
  category: GeneralNoticeRecord['category'];
  title: string;
  body: string;
  pinnedOnScreen: boolean;
  dispatchedChannels: string[];
  actorId: string;
}): GeneralNoticeRecord {
  const state = loadEocOpsState(params.exerciseFlag);
  const notice: GeneralNoticeRecord = {
    id: generateUuidV7(),
    incidentId: params.incidentId,
    category: params.category,
    title: params.title.trim(),
    body: params.body.trim(),
    pinnedOnScreen: params.pinnedOnScreen,
    dispatchedChannels: params.dispatchedChannels,
    createdBy: params.actorId,
    createdAt: new Date().toISOString(),
  };
  saveEocOpsState(params.exerciseFlag, { ...state, notices: [notice, ...state.notices] });
  localLedger.appendIncidentLog({
    tenant_id: localLedger.getTenantId(),
    incident_id: params.incidentId,
    is_exercise: params.exerciseFlag,
    summary: `[GENERAL NOTICE — ${notice.category}] ${notice.title}: ${notice.body}`,
    source_attribution: `General Notice Dispatch (${params.actorId})`,
    source_type: 'Human-Verified',
    verification_status: 'VERIFIED',
    verified_by: params.actorId,
    verified_at: notice.createdAt,
    is_aar_observation: 0,
    aar_category: null,
    is_protected_tribal_data: 0,
    actor_id: params.actorId,
  });
  return notice;
}

export function toggleNoticePin(exerciseFlag: 0 | 1, noticeId: string): void {
  const state = loadEocOpsState(exerciseFlag);
  const notices = state.notices.map((n) =>
    n.id === noticeId ? { ...n, pinnedOnScreen: !n.pinnedOnScreen } : n
  );
  saveEocOpsState(exerciseFlag, { ...state, notices });
}
