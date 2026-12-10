import React, { useState } from 'react';
import { FileText, Printer, Copy, PlusCircle, CheckCircle2 } from 'lucide-react';
import iapBaseTemplateHtml from './templates/iap-base.html?raw';
import { escapeTemplateText, populateLockedTemplate } from '../sitrep/lockedTemplateEngine';
import { buildGoogleDocsTokenBundle } from './workspacePayloads';
import type { IapBaseDraft, IncidentActivationState } from './types';
import type {
  MissionAssignmentRecord,
  PersonnelRosterRecord,
  ResourceCatalogRecord,
} from '../../db/types';

interface IapBasePanelProps {
  iap: IapBaseDraft;
  onChange: (next: IapBaseDraft) => void;
  activation: IncidentActivationState;
  incidentName: string;
  incidentNumber: string;
  preparedBy: string;
  isExerciseMode: boolean;
  missions: MissionAssignmentRecord[];
  personnel: PersonnelRosterRecord[];
  resources: ResourceCatalogRecord[];
  onAuditIapExport: (mode: 'PRINT' | 'GOOGLE_DOCS_TOKENS') => void;
}

export const IapBasePanel: React.FC<IapBasePanelProps> = ({
  iap,
  onChange,
  activation,
  incidentName,
  incidentNumber,
  preparedBy,
  isExerciseMode,
  missions,
  personnel,
  resources,
  onAuditIapExport,
}) => {
  const [newObj, setNewObj] = useState('');
  const [humanSignOff, setHumanSignOff] = useState(false);
  const [notice, setNotice] = useState('');

  const addObjective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObj.trim()) return;
    onChange({ ...iap, objectives: [...iap.objectives, newObj.trim()] });
    setNewObj('');
  };

  const assignmentLines = [
    ...missions.map((m) => ({ type: 'Mission', name: `${m.mission_code} — ${m.title}`, status: `${m.status} (${m.priority})` })),
    ...personnel
      .filter((p) => activation.activatedPersonnelIds.includes(p.id))
      .map((p) => ({ type: 'Activated Staff', name: p.full_name, status: `${p.ics_role} · ${p.affiliation_group}` })),
    ...resources
      .filter((r) => activation.deployedResourceIds.includes(r.id))
      .map((r) => ({ type: 'Deployed Resource', name: `${r.asset_tag} — ${r.name}`, status: `${r.category} · ${r.home_location}` })),
  ];

  const handlePrintIap = () => {
    const objHtml = iap.objectives
      .map((o) => `<li>${escapeTemplateText(o)}</li>`)
      .join('\n');

    const rowsHtml = assignmentLines
      .map(
        (row) => `<tr>
          <td>${escapeTemplateText(row.type)}</td>
          <td>${escapeTemplateText(row.name)}</td>
          <td>${escapeTemplateText(row.status)}</td>
        </tr>`
      )
      .join('\n');

    const html = populateLockedTemplate(
      iapBaseTemplateHtml,
      {
        INCIDENT_NAME: incidentName,
        INCIDENT_NUMBER: incidentNumber,
        OPERATIONAL_PERIOD: iap.operationalPeriod,
        EOC_ACTIVATION_LEVEL: activation.eocActivationLevel,
        PREPARED_BY: preparedBy,
        PREPARED_AT: new Date().toISOString(),
        SAFETY_MESSAGE: iap.safetyMessage,
        PLANNING_CYCLE_NOTES: iap.planningCycleNotes,
        PACE_PRIMARY: iap.paceComms.primary,
        PACE_ALTERNATE: iap.paceComms.alternate,
        PACE_CONTINGENCY: iap.paceComms.contingency,
        PACE_EMERGENCY: iap.paceComms.emergency,
      },
      {
        EXERCISE_BANNER: isExerciseMode
          ? '<div class="exercise-banner" role="alert">EXERCISE IAP BASE — DRILL DATA ONLY</div>'
          : '',
        OBJECTIVES_ITEMS: objHtml || '<li>Establish initial operational period objectives.</li>',
        ASSIGNMENT_ROWS: rowsHtml || '<tr><td colspan="3">No missions or resources assigned yet.</td></tr>',
      }
    );

    const win = window.open('', '_blank', 'width=920,height=1000');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      win.print();
    }
    onAuditIapExport('PRINT');
    setNotice('IAP Base package rendered in locked Deep Navy & Gold print template.');
  };

  const handleCopyDocsTokens = async () => {
    if (!humanSignOff) return;
    const bundle = buildGoogleDocsTokenBundle('IAP_BASE', preparedBy, isExerciseMode, {
      INCIDENT_NAME: incidentName,
      INCIDENT_NUMBER: incidentNumber,
      OPERATIONAL_PERIOD: iap.operationalPeriod,
      EOC_ACTIVATION_LEVEL: activation.eocActivationLevel,
      OBJECTIVES: iap.objectives.join(' | '),
      SAFETY_MESSAGE: iap.safetyMessage,
      PLANNING_CYCLE_NOTES: iap.planningCycleNotes,
      PACE_PRIMARY: iap.paceComms.primary,
      PACE_ALTERNATE: iap.paceComms.alternate,
      PACE_CONTINGENCY: iap.paceComms.contingency,
      PACE_EMERGENCY: iap.paceComms.emergency,
    });
    try {
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      setNotice('Copied locked Google Docs template export package to clipboard.');
    } catch {
      setNotice('Locked Google Docs template export package prepared.');
    }
    onAuditIapExport('GOOGLE_DOCS_TOKENS');
  };

  return (
    <section aria-labelledby="iap-base-heading" className="glass-card adaptive-card space-y-5">
      <div>
        <h2 id="iap-base-heading" className="text-lg font-extrabold text-[#FBBF24] flex items-center gap-2">
          <FileText size={18} aria-hidden="true" />
          <span>Stage 4: Incident Action Plan (IAP) Base</span>
        </h2>
        <p className="text-sm text-slate-200 mt-0.5">
          Seed the initial IAP objectives, safety message, planning cycle, P&gt;A&gt;C&gt;E comms plan, and active assignments into the locked print template or a locked Google Docs template.
        </p>
      </div>

      <div className="cem-two-col-grid">
        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="iap-op" className="block text-xs font-bold text-slate-200">Operational Period</label>
            <input id="iap-op" value={iap.operationalPeriod} onChange={(e) => onChange({ ...iap, operationalPeriod: e.target.value })} className="eoc-input adaptive-control text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="iap-safety" className="block text-xs font-bold text-slate-200">Safety Message</label>
            <textarea id="iap-safety" rows={2} value={iap.safetyMessage} onChange={(e) => onChange({ ...iap, safetyMessage: e.target.value })} className="eoc-input text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="iap-cycle" className="block text-xs font-bold text-slate-200">Planning Cycle Notes</label>
            <textarea id="iap-cycle" rows={2} value={iap.planningCycleNotes} onChange={(e) => onChange({ ...iap, planningCycleNotes: e.target.value })} className="eoc-input text-sm" />
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-3">
          <h3 className="text-sm font-extrabold text-[#FBBF24]">Incident Objectives ({iap.objectives.length})</h3>
          <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-100">
            {iap.objectives.map((obj, idx) => (
              <li key={idx}>{obj}</li>
            ))}
          </ol>
          <form onSubmit={addObjective} className="flex flex-wrap gap-2">
            <input
              aria-label="Add IAP objective"
              value={newObj}
              onChange={(e) => setNewObj(e.target.value)}
              placeholder="Add measurable objective..."
              className="eoc-input adaptive-control flex-1 min-w-[12rem] text-xs"
            />
            <button type="submit" className="eoc-button adaptive-control text-xs">
              <PlusCircle size={14} aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>
          <p className="text-xs text-slate-300 pt-1">
            Linked automatically: <strong>{assignmentLines.length}</strong> mission/staff/resource assignment(s) from local SQLite.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#243454]">
        <label htmlFor="iap-signoff" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-100 cursor-pointer">
          <input
            id="iap-signoff"
            type="checkbox"
            checked={humanSignOff}
            onChange={(e) => setHumanSignOff(e.target.checked)}
            className="h-5 w-5 accent-[#FBBF24]"
          />
          <span>Human-in-the-Loop Sign-Off for Google Docs Export</span>
        </label>

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!humanSignOff} onClick={handleCopyDocsTokens} className="eoc-button adaptive-control disabled:opacity-50">
            <Copy size={14} aria-hidden="true" />
            <span>Copy &amp; Populate Locked Google Doc Template</span>
          </button>
          <button type="button" onClick={handlePrintIap} className="eoc-button-primary adaptive-control">
            <Printer size={15} aria-hidden="true" />
            <span>Print Locked IAP Base</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" aria-live="polite" className="text-xs font-semibold px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-700 text-emerald-200 flex items-center gap-1.5">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
    </section>
  );
};
