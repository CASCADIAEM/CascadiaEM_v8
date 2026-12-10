import React, { useState } from 'react';
import { Users, PlusCircle } from 'lucide-react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { generateUuidV7 } from '../../db/uuidv7';
import type { IcsRole, PersonnelRosterRecord } from '../../db/types';
import { useExercise } from '../../context/ExerciseContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { MediaAttachmentStrip } from './MediaAttachmentStrip';

const ICS_ROLES: IcsRole[] = [
  'ADMIN',
  'EOC_MANAGER',
  'WATCH_OFFICER',
  'FINANCE',
  'PIO',
  'FIELD_RESPONDER',
  'LIAISON_READ_ONLY',
];

export const PersonnelRosterView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag } = useExercise();
  const session = getActiveOperatorSession();

  const [fullName, setFullName] = useState('');
  const [icsRole, setIcsRole] = useState<IcsRole>('FIELD_RESPONDER');
  const [affiliationGroup, setAffiliationGroup] = useState('County Emergency Management');
  const [rtltKind, setRtltKind] = useState('Emergency Management');
  const [rtltType, setRtltType] = useState('Type 3 Field Responder');
  const [responseRate, setResponseRate] = useState('55');
  const [fringePct, setFringePct] = useState('28');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const rate = Number(responseRate) || 0;
    const record: PersonnelRosterRecord = {
      id: generateUuidV7(),
      tenant_id: localLedger.getTenantId(),
      full_name: fullName.trim(),
      ics_role: icsRole,
      affiliation_group: affiliationGroup.trim(),
      nims_rtlt_kind: rtltKind.trim(),
      nims_rtlt_type: rtltType.trim(),
      standby_rate_usd: Math.round(rate * 0.65 * 100) / 100,
      response_rate_usd: rate,
      fringe_rate_pct: Number(fringePct) || 0,
      availability_status: 'AVAILABLE',
      contact_json: '{}',
      updated_at: new Date().toISOString(),
      version: 1,
      actor_id: session.actorId,
      source_type: 'Human-Verified',
    };
    localLedger.upsertPersonnel(record, session.actorId);
    setFullName('');
  };

  const toggleStatus = (person: PersonnelRosterRecord) => {
    const order: PersonnelRosterRecord['availability_status'][] = ['AVAILABLE', 'STANDBY', 'ASSIGNED', 'OFF_DUTY'];
    const next = order[(order.indexOf(person.availability_status) + 1) % order.length];
    localLedger.upsertPersonnel(
      { ...person, availability_status: next, updated_at: new Date().toISOString(), version: person.version + 1 },
      session.actorId
    );
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header>
        <h1 className="text-2xl font-black uppercase tracking-wide text-zinc-100 flex items-center gap-2">
          <Users size={24} className="text-[#e0a905]" aria-hidden="true" />
          <span>Personnel Roster (NIMS RTLT)</span>
        </h1>
        <p className="text-sm text-zinc-300 mt-1">
          ICS-aligned personnel directory with NIMS RTLT typing, fringe rates, and NVMe credential attachments.
        </p>
      </header>

      <form onSubmit={handleAdd} className="glass-card adaptive-card space-y-4">
        <h2 className="text-base font-extrabold uppercase tracking-wide text-zinc-100">Register Personnel</h2>
        <div className="cem-kpi-grid">
          <div className="space-y-1">
            <label htmlFor="pers-name" className="block text-xs font-bold text-zinc-200">Full Name</label>
            <input id="pers-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-role" className="block text-xs font-bold text-zinc-200">ICS Role</label>
            <select id="pers-role" value={icsRole} onChange={(e) => setIcsRole(e.target.value as IcsRole)} className="eoc-input adaptive-control">
              {ICS_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-affil" className="block text-xs font-bold text-zinc-200">Affiliation Group</label>
            <input id="pers-affil" required value={affiliationGroup} onChange={(e) => setAffiliationGroup(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-kind" className="block text-xs font-bold text-zinc-200">NIMS RTLT Kind</label>
            <input id="pers-kind" required value={rtltKind} onChange={(e) => setRtltKind(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-type" className="block text-xs font-bold text-zinc-200">NIMS RTLT Type</label>
            <input id="pers-type" required value={rtltType} onChange={(e) => setRtltType(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-rate" className="block text-xs font-bold text-zinc-200">Response Hourly Rate ($)</label>
            <input id="pers-rate" type="number" step="0.01" value={responseRate} onChange={(e) => setResponseRate(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-fringe" className="block text-xs font-bold text-zinc-200">Fringe Rate (%)</label>
            <input id="pers-fringe" type="number" step="0.1" value={fringePct} onChange={(e) => setFringePct(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="flex items-end">
            <button type="submit" className="eoc-button-primary adaptive-control w-full">
              <PlusCircle size={15} aria-hidden="true" />
              <span>Add Personnel</span>
            </button>
          </div>
        </div>
      </form>

      <ul className="space-y-3" role="list">
        {snapshot.personnel_roster.map((person) => {
          const attachments = snapshot.media_attachments.filter(
            (m) => m.entity_type === 'PERSONNEL' && m.entity_id === person.id && m.is_exercise === exerciseFlag
          );
          return (
            <li key={person.id} className="glass-card adaptive-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-zinc-100">{person.full_name}</h2>
                  <p className="text-xs font-mono text-zinc-300 mt-0.5">
                    {person.ics_role} · {person.affiliation_group} · {person.nims_rtlt_kind} ({person.nims_rtlt_type})
                  </p>
                  <p className="text-xs font-mono text-zinc-300 mt-0.5">
                    Standby: ${person.standby_rate_usd}/hr · Response: ${person.response_rate_usd}/hr · Fringe: {person.fringe_rate_pct}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleStatus(person)}
                  className="eoc-button adaptive-control font-mono text-xs"
                >
                  Status: {person.availability_status}
                </button>
              </div>
              <MediaAttachmentStrip
                entityType="PERSONNEL"
                entityId={person.id}
                incidentId={null}
                attachments={attachments}
                isExercise={exerciseFlag}
                actorId={session.actorId}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
};
