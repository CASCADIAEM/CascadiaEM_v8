import React, { useState } from 'react';
import { ClipboardList, PlusCircle, UserPlus, PackagePlus } from 'lucide-react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { generateUuidV7 } from '../../db/uuidv7';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import type { MissionAssignmentRecord } from '../../db/types';
import { useExercise } from '../../context/ExerciseContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { MediaAttachmentStrip } from './MediaAttachmentStrip';

const STATUS_FLOW: MissionAssignmentRecord['status'][] = [
  'DRAFT',
  'ASSIGNED',
  'EN_ROUTE',
  'ON_SCENE',
  'COMPLETED',
];

export const MissionAssignmentsView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode } = useExercise();
  const session = getActiveOperatorSession();
  const incidentId = isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID;

  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [priority, setPriority] = useState<MissionAssignmentRecord['priority']>('PRIORITY');
  const [opPeriod, setOpPeriod] = useState('OP-1');

  const missions = snapshot.mission_assignments.filter((m) => m.is_exercise === exerciseFlag);

  const handleCreateMission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !objective.trim()) return;
    const code = `MA-${String(missions.length + 1).padStart(3, '0')}`;
    localLedger.upsertMission(
      {
        id: generateUuidV7(),
        tenant_id: localLedger.getTenantId(),
        incident_id: incidentId,
        is_exercise: exerciseFlag,
        mission_code: code,
        title: title.trim(),
        objective: objective.trim(),
        priority,
        status: 'ASSIGNED',
        location_json: '{}',
        op_period: opPeriod.trim() || 'OP-1',
        updated_at: new Date().toISOString(),
        version: 1,
        actor_id: session.actorId,
        source_type: 'Human-Verified',
      },
      session.actorId
    );
    setTitle('');
    setObjective('');
  };

  const advanceStatus = (mission: MissionAssignmentRecord) => {
    const idx = STATUS_FLOW.indexOf(mission.status);
    const next = STATUS_FLOW[(idx + 1) % STATUS_FLOW.length];
    localLedger.upsertMission(
      { ...mission, status: next, updated_at: new Date().toISOString(), version: mission.version + 1 },
      session.actorId
    );
  };

  const allocatePersonnel = (missionId: string, personnelId: string) => {
    if (!personnelId) return;
    localLedger.upsertAllocation(
      {
        id: generateUuidV7(),
        tenant_id: localLedger.getTenantId(),
        mission_id: missionId,
        is_exercise: exerciseFlag,
        allocation_type: 'PERSONNEL',
        personnel_id: personnelId,
        resource_id: null,
        quantity: 1,
        checked_in_at: new Date().toISOString(),
        checked_out_at: null,
        status: 'ACTIVE',
        updated_at: new Date().toISOString(),
        version: 1,
        actor_id: session.actorId,
      },
      session.actorId
    );
  };

  const allocateResource = (missionId: string, resourceId: string) => {
    if (!resourceId) return;
    localLedger.upsertAllocation(
      {
        id: generateUuidV7(),
        tenant_id: localLedger.getTenantId(),
        mission_id: missionId,
        is_exercise: exerciseFlag,
        allocation_type: 'RESOURCE',
        personnel_id: null,
        resource_id: resourceId,
        quantity: 1,
        checked_in_at: new Date().toISOString(),
        checked_out_at: null,
        status: 'ACTIVE',
        updated_at: new Date().toISOString(),
        version: 1,
        actor_id: session.actorId,
      },
      session.actorId
    );
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
          <ClipboardList size={24} className="text-[#e0a905]" aria-hidden="true" />
          <span>Mission Assignments</span>
        </h1>
        <p className="text-sm text-zinc-300 mt-1">
          Assign staff and equipment to field assignments with site documentation.
        </p>
      </header>

      <form onSubmit={handleCreateMission} className="glass-card adaptive-card space-y-4">
        <h2 className="text-base font-extrabold uppercase tracking-wide text-zinc-100">Create Mission Assignment</h2>
        <div className="cem-two-col-grid">
          <div className="space-y-1">
            <label htmlFor="ma-title" className="block text-xs font-bold text-zinc-200">Mission Title</label>
            <input id="ma-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., East Corridor Generator Deployment" className="eoc-input adaptive-control" />
          </div>
          <div className="cem-two-col-grid">
            <div className="space-y-1">
              <label htmlFor="ma-priority" className="block text-xs font-bold text-zinc-200">Priority</label>
              <select id="ma-priority" value={priority} onChange={(e) => setPriority(e.target.value as MissionAssignmentRecord['priority'])} className="eoc-input adaptive-control">
                <option value="LIFE_SAFETY">Life Safety</option>
                <option value="URGENT">Urgent</option>
                <option value="PRIORITY">Priority</option>
                <option value="ROUTINE">Routine</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ma-op" className="block text-xs font-bold text-zinc-200">Operational Period</label>
              <input id="ma-op" value={opPeriod} onChange={(e) => setOpPeriod(e.target.value)} className="eoc-input adaptive-control" />
            </div>
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor="ma-obj" className="block text-xs font-bold text-zinc-200">Mission Objective</label>
          <textarea id="ma-obj" required rows={2} value={objective} onChange={(e) => setObjective(e.target.value)} className="eoc-input" />
        </div>
        <button type="submit" className="eoc-button-primary adaptive-control">
          <PlusCircle size={15} aria-hidden="true" />
          <span>Create Mission</span>
        </button>
      </form>

      {missions.length === 0 ? (
        <p className="glass-card adaptive-card text-sm text-zinc-300">
          No {isExerciseMode ? 'exercise' : 'live'} mission assignments recorded yet.
        </p>
      ) : (
        <ul className="space-y-4" role="list">
          {missions.map((mission) => {
            const allocs = snapshot.mission_allocations.filter((a) => a.mission_id === mission.id && a.is_exercise === exerciseFlag);
            const attachments = snapshot.media_attachments.filter(
              (m) => m.entity_type === 'MISSION' && m.entity_id === mission.id && m.is_exercise === exerciseFlag
            );
            return (
              <li key={mission.id} className="glass-card adaptive-card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-zinc-100">
                      {mission.mission_code} — {mission.title}
                    </h2>
                    <p className="text-sm text-zinc-300 mt-1">{mission.objective}</p>
                    <p className="text-xs font-mono text-zinc-300 mt-1">
                      Priority: {mission.priority} · Period: {mission.op_period} · Rev {mission.version}
                    </p>
                  </div>
                  <button type="button" onClick={() => advanceStatus(mission)} className="eoc-button adaptive-control font-mono text-xs">
                    Status: {mission.status}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-zinc-200">
                    <UserPlus size={14} aria-hidden="true" />
                    <span className="sr-only">Assign personnel to {mission.mission_code}</span>
                    <select
                      aria-label={`Assign personnel to ${mission.mission_code}`}
                      defaultValue=""
                      onChange={(e) => {
                        allocatePersonnel(mission.id, e.target.value);
                        e.target.value = '';
                      }}
                      className="eoc-input adaptive-control w-auto"
                    >
                      <option value="">+ Allocate Personnel...</option>
                      {snapshot.personnel_roster.map((p) => (
                        <option key={p.id} value={p.id}>{p.full_name} ({p.ics_role})</option>
                      ))}
                    </select>
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-xs text-zinc-200">
                    <PackagePlus size={14} aria-hidden="true" />
                    <span className="sr-only">Assign resource to {mission.mission_code}</span>
                    <select
                      aria-label={`Assign resource to ${mission.mission_code}`}
                      defaultValue=""
                      onChange={(e) => {
                        allocateResource(mission.id, e.target.value);
                        e.target.value = '';
                      }}
                      className="eoc-input adaptive-control w-auto"
                    >
                      <option value="">+ Allocate Resource...</option>
                      {snapshot.resource_catalog.map((r) => (
                        <option key={r.id} value={r.id}>{r.asset_tag} — {r.name}</option>
                      ))}
                    </select>
                  </label>
                </div>

                {allocs.length > 0 && (
                  <ul className="flex flex-wrap gap-2" role="list">
                    {allocs.map((a) => {
                      const label =
                        a.allocation_type === 'PERSONNEL'
                          ? snapshot.personnel_roster.find((p) => p.id === a.personnel_id)?.full_name || a.personnel_id
                          : snapshot.resource_catalog.find((r) => r.id === a.resource_id)?.asset_tag || a.resource_id;
                      return (
                        <li key={a.id} className="px-2.5 py-1 rounded bg-zinc-900 border border-zinc-700 font-mono text-xs text-zinc-100">
                          {a.allocation_type}: {label} ({a.status})
                        </li>
                      );
                    })}
                  </ul>
                )}

                <MediaAttachmentStrip
                  entityType="MISSION"
                  entityId={mission.id}
                  incidentId={mission.incident_id}
                  attachments={attachments}
                  isExercise={exerciseFlag}
                  actorId={session.actorId}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
