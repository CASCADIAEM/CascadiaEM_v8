import React, { useState } from 'react';
import { Users, PlusCircle, Paperclip } from 'lucide-react';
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
  const [expandedAttachmentsId, setExpandedAttachmentsId] = useState<string | null>(null);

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
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
          <Users size={24} className="text-[#e0a905]" aria-hidden="true" />
          <span>Personnel Roster</span>
        </h1>
        <p className="text-sm text-zinc-300 mt-1">
          Staff directory with qualifications, shift rates, and credential files.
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

      <ul className="space-y-2" role="list">
        {snapshot.personnel_roster.map((person) => {
          const attachments = snapshot.media_attachments.filter(
            (m) => m.entity_type === 'PERSONNEL' && m.entity_id === person.id && m.is_exercise === exerciseFlag
          );
          const isAttachmentsOpen = expandedAttachmentsId === person.id;
          return (
            <li key={person.id} className="glass-card p-2.5 sm:px-3.5 sm:py-2.5 rounded-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-sm font-bold text-zinc-100 leading-tight">{person.full_name}</h2>
                    <span className="text-xs text-zinc-300 leading-tight">
                      {person.ics_role} · {person.affiliation_group} · {person.nims_rtlt_kind} ({person.nims_rtlt_type})
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-zinc-400 leading-tight mt-0.5">
                    Standby ${person.standby_rate_usd}/hr · Response ${person.response_rate_usd}/hr · Benefits {person.fringe_rate_pct}%
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleStatus(person)}
                    title="Toggle availability status"
                    className="px-2.5 py-1 rounded-md border border-zinc-700 bg-zinc-900/80 hover:border-[#e0a905] font-mono text-[11px] font-bold text-zinc-200 transition-colors"
                  >
                    {person.availability_status}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedAttachmentsId(isAttachmentsOpen ? null : person.id)
                    }
                    aria-expanded={isAttachmentsOpen}
                    aria-label={`Credentials and attachments for ${person.full_name} (${attachments.length})`}
                    title={`Credentials & attachments (${attachments.length})`}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-bold transition-colors ${
                      isAttachmentsOpen
                        ? 'border-[#e0a905] bg-[#e0a905]/15 text-[#e0a905]'
                        : 'border-zinc-700 bg-zinc-900/80 text-zinc-300 hover:border-[#e0a905] hover:text-[#e0a905]'
                    }`}
                  >
                    <Paperclip size={14} aria-hidden="true" />
                    {attachments.length > 0 && (
                      <span className="text-[10px] font-mono">{attachments.length}</span>
                    )}
                  </button>
                </div>
              </div>
              {isAttachmentsOpen && (
                <div className="mt-2 pt-2 border-t border-zinc-800/80">
                  <MediaAttachmentStrip
                    entityType="PERSONNEL"
                    entityId={person.id}
                    incidentId={null}
                    attachments={attachments}
                    isExercise={exerciseFlag}
                    actorId={session.actorId}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
