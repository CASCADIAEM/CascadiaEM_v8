import React, { useEffect, useState } from 'react';
import { IdCard, PlusCircle, Paperclip } from 'lucide-react';
import { dataBus } from '../../services/DataBus';
import { useLocalLedger } from '../../db/useLocalLedger';
import { useExercise } from '../../context/ExerciseContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { createEmptyContact, type Contact } from '../ContactManager';
import { MediaAttachmentStrip } from './MediaAttachmentStrip';
import type { IcsRole } from '../../db/types';

const ICS_ROLES: IcsRole[] = [
  'ADMIN',
  'EOC_MANAGER',
  'WATCH_OFFICER',
  'FINANCE',
  'PIO',
  'FIELD_RESPONDER',
  'LIAISON_READ_ONLY',
];

function readMasterContacts(): Contact[] {
  return dataBus.getCache<Contact[]>('contacts_list') || [];
}

function saveMasterContacts(next: Contact[], source: string) {
  dataBus.setCache('contacts_list', next);
  dataBus.broadcast({
    type: 'SYNC',
    source,
    payload: { action: 'CONTACTS_UPDATED', count: next.length },
  });
}

/**
 * Operational Personnel Roster view backed directly by the master
 * Contacts & Personnel Directory (`dataBus` -> `contacts_list`).
 * Eliminates the duplicate standalone personnel store so edits in
 * Contact Manager, Teams Manager, and this view always stay in sync.
 */
export const PersonnelRosterView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag } = useExercise();
  const session = getActiveOperatorSession();

  const [contacts, setContacts] = useState<Contact[]>(() => readMasterContacts());
  const [fullName, setFullName] = useState('');
  const [icsRole, setIcsRole] = useState<IcsRole>('FIELD_RESPONDER');
  const [affiliationGroup, setAffiliationGroup] = useState('ESF-5 (Emergency Management)');
  const [callSign, setCallSign] = useState('');
  const [phoneWork, setPhoneWork] = useState('');
  const [responseRate, setResponseRate] = useState('55');
  const [fringePct, setFringePct] = useState('28');
  const [expandedAttachmentsId, setExpandedAttachmentsId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = dataBus.subscribe((packet) => {
      if (packet.source === 'PersonnelRosterView') return;
      if (packet.payload?.action === 'CONTACTS_UPDATED' || packet.type === 'SYNC') {
        setContacts(readMasterContacts());
      }
    });
    return unsubscribe;
  }, []);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const rate = Number(responseRate) || 0;
    const standby = Math.round(rate * 0.65 * 100) / 100;
    const base = createEmptyContact();
    const record: Contact = {
      ...base,
      name: fullName.trim(),
      role: icsRole,
      esf: affiliationGroup.trim() || 'ESF-5 (Emergency Management)',
      status: 'ACTIVE',
      contactInfo: {
        ...base.contactInfo,
        name: fullName.trim(),
        role: icsRole,
        esf: affiliationGroup.trim() || 'ESF-5 (Emergency Management)',
        phoneWork: phoneWork.trim(),
      },
      professionalProfile: {
        ...base.professionalProfile,
        callSign: callSign.trim(),
        hourlyRate: rate,
        standbyRateUsd: standby,
        responseRateUsd: rate,
        benefitsRatePct: Number(fringePct) || 0,
      },
    };
    const next = [record, ...contacts];
    setContacts(next);
    saveMasterContacts(next, 'PersonnelRosterView');
    setFullName('');
    setCallSign('');
    setPhoneWork('');
  };

  const toggleStatus = (person: Contact) => {
    const order: Contact['status'][] = ['ACTIVE', 'STANDBY', 'INACTIVE'];
    const nextStatus = order[(order.indexOf(person.status) + 1) % order.length];
    const next = contacts.map((c) => (c.id === person.id ? { ...c, status: nextStatus } : c));
    setContacts(next);
    saveMasterContacts(next, 'PersonnelRosterView');
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
          <IdCard size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
          <span>Personnel Roster</span>
        </h1>
        <p className="text-sm text-zinc-300 mt-1">
          Unified view of the master Contacts &amp; Personnel Directory with ICS roles, shift rates, and credential files.
        </p>
      </header>

      <form onSubmit={handleAdd} className="glass-card adaptive-card space-y-4">
        <h2 className="text-base font-extrabold uppercase tracking-wide text-zinc-100">
          Add to Master Directory
        </h2>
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
            <label htmlFor="pers-affil" className="block text-xs font-bold text-zinc-200">ESF / Affiliation</label>
            <input id="pers-affil" required value={affiliationGroup} onChange={(e) => setAffiliationGroup(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-callsign" className="block text-xs font-bold text-zinc-200">Call Sign (Optional)</label>
            <input id="pers-callsign" value={callSign} onChange={(e) => setCallSign(e.target.value)} placeholder="e.g., W7CEM" className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-phone" className="block text-xs font-bold text-zinc-200">Work Phone</label>
            <input id="pers-phone" value={phoneWork} onChange={(e) => setPhoneWork(e.target.value)} placeholder="(206) 555-0100" className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-rate" className="block text-xs font-bold text-zinc-200">Response Hourly Rate ($)</label>
            <input id="pers-rate" type="number" step="0.01" value={responseRate} onChange={(e) => setResponseRate(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pers-fringe" className="block text-xs font-bold text-zinc-200">Benefits Rate (%)</label>
            <input id="pers-fringe" type="number" step="0.1" value={fringePct} onChange={(e) => setFringePct(e.target.value)} className="eoc-input adaptive-control" />
          </div>
          <div className="flex items-end">
            <button type="submit" className="eoc-button-primary adaptive-control w-full">
              <PlusCircle size={15} aria-hidden="true" />
              <span>Add to Directory</span>
            </button>
          </div>
        </div>
      </form>

      <ul className="space-y-2" role="list">
        {contacts.map((person) => {
          const attachments = snapshot.media_attachments.filter(
            (m) => m.entity_type === 'PERSONNEL' && m.entity_id === person.id && m.is_exercise === exerciseFlag
          );
          const isAttachmentsOpen = expandedAttachmentsId === person.id;
          const respRate = person.professionalProfile.responseRateUsd ?? person.professionalProfile.hourlyRate ?? 0;
          const stbyRate = person.professionalProfile.standbyRateUsd ?? Math.round(respRate * 0.65 * 100) / 100;
          const benefits = person.professionalProfile.benefitsRatePct ?? 0;
          return (
            <li key={person.id} className="glass-card p-2.5 sm:px-3.5 sm:py-2.5 rounded-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-sm font-bold text-zinc-100 leading-tight">{person.name}</h2>
                    <span className="text-xs text-zinc-300 leading-tight">
                      {person.role} · {person.esf}
                      {person.professionalProfile.callSign ? ` · ${person.professionalProfile.callSign}` : ''}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-zinc-400 leading-tight mt-0.5">
                    {person.contactInfo.phoneWork ? `${person.contactInfo.phoneWork} · ` : ''}
                    Standby ${stbyRate}/hr · Response ${respRate}/hr · Benefits {benefits}%
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleStatus(person)}
                    title="Toggle status (ACTIVE / STANDBY / INACTIVE)"
                    className="px-2.5 py-1 rounded-md border border-zinc-700 bg-zinc-900/80 hover:border-[#e0a905] font-mono text-[11px] font-bold text-zinc-200 transition-colors"
                  >
                    {person.status}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedAttachmentsId(isAttachmentsOpen ? null : person.id)
                    }
                    aria-expanded={isAttachmentsOpen}
                    aria-label={`Credentials and attachments for ${person.name} (${attachments.length})`}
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
