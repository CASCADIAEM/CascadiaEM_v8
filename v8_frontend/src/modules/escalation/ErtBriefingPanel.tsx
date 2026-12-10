import React, { useState } from 'react';
import { CheckCircle2, PlusCircle, Radio, Users, ArrowRight, Send } from 'lucide-react';
import type { PersonnelRosterRecord } from '../../db/types';
import type { ErtBriefingPacket } from './types';
import { buildErtCalendarMeetPayload, buildSeniorLeadershipBriefing } from './workspacePayloads';
import { useActivation } from '../../context/ActivationContext';
import { HelpTip } from '../../components/ui/HelpTip';
import {
  buildLockedGoogleDocCopyWorkflow,
  dispatchGoogleWorkspaceAction,
} from '../../services/googleWorkspace/workspaceConnectorClient';

interface ErtBriefingPanelProps {
  packet: ErtBriefingPacket;
  onChange: (next: ErtBriefingPacket) => void;
  incidentName: string;
  isExerciseMode: boolean;
  personnel: PersonnelRosterRecord[];
  onLogErtBriefing: (summary: string) => void;
  onAdvanceToIncident: () => void;
}

export const ErtBriefingPanel: React.FC<ErtBriefingPanelProps> = ({
  packet,
  onChange,
  incidentName,
  isExerciseMode,
  personnel,
  onLogErtBriefing,
  onAdvanceToIncident,
}) => {
  const { levelMeta, phaseMeta } = useActivation();
  const [newAction, setNewAction] = useState('');
  const [spotFactsVerified, setSpotFactsVerified] = useState(true);
  const [dispatchAction, setDispatchAction] = useState<'ERT_MEET' | 'SENIOR_BRIEFING' | 'LOCKED_DOC'>('ERT_MEET');
  const [feedback, setFeedback] = useState('');

  const seniorBriefing = buildSeniorLeadershipBriefing({
    packet,
    incidentName,
    activationLevelLabel: levelMeta.title,
    activationPhaseLabel: phaseMeta.shortLabel,
    isExercise: isExerciseMode,
    isVerified: spotFactsVerified,
  });

  const toggleAttendee = (label: string) => {
    const exists = packet.whoNotificationList.includes(label);
    onChange({
      ...packet,
      whoNotificationList: exists
        ? packet.whoNotificationList.filter((item) => item !== label)
        : [...packet.whoNotificationList, label],
    });
  };

  const addAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAction.trim()) return;
    onChange({
      ...packet,
      actionsChecklist: [
        ...packet.actionsChecklist,
        { id: `act-${Date.now()}`, text: newAction.trim(), done: false },
      ],
    });
    setNewAction('');
  };

  const toggleAction = (id: string) => {
    onChange({
      ...packet,
      actionsChecklist: packet.actionsChecklist.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item
      ),
    });
  };

  const handleCopyBriefing = async () => {
    if (!packet.humanSignOffConfirmed) return;
    const payload = buildErtCalendarMeetPayload(packet, incidentName, isExerciseMode);
    const res = await dispatchGoogleWorkspaceAction({
      action: 'SEND_ERT_CALENDAR_MEET',
      payload,
      actorId: packet.humanSignOffBy,
      exerciseFlag: isExerciseMode ? 1 : 0,
      humanSignOffConfirmed: packet.humanSignOffConfirmed,
    });
    setFeedback(res.message);
    onLogErtBriefing(
      `[ERT-BRIEFING] 30-min ERT Briefing prepared (${packet.whoNotificationList.length} notified; Meet: ${packet.googleMeetUrl || 'TBD'}) — ${packet.whatSummary.slice(0, 140)}`
    );
  };

  const handleDispatchSeniorBriefing = async () => {
    if (!packet.humanSignOffConfirmed) return;
    const res = await dispatchGoogleWorkspaceAction({
      action: 'SEND_SENIOR_BRIEFING',
      payload: seniorBriefing,
      actorId: packet.humanSignOffBy,
      exerciseFlag: isExerciseMode ? 1 : 0,
      humanSignOffConfirmed: packet.humanSignOffConfirmed,
    });
    setFeedback(`Senior / Leadership Briefing: ${res.message}`);
    onLogErtBriefing(
      `[SENIOR-BRIEFING] ${seniorBriefing.subject} — ${packet.whatSummary.slice(0, 140)}`
    );
  };

  const handleExportLockedGoogleDoc = async () => {
    if (!packet.humanSignOffConfirmed) return;
    const workflow = buildLockedGoogleDocCopyWorkflow({
      templateKind: 'SENIOR_BRIEFING',
      documentTitle: `Senior Leadership Briefing — ${incidentName}`,
      approvedBy: packet.humanSignOffBy,
      isExercise: isExerciseMode,
      rawTokens: seniorBriefing.tokens,
    });
    const res = await dispatchGoogleWorkspaceAction({
      action: 'COPY_LOCKED_DOC',
      payload: workflow,
      actorId: packet.humanSignOffBy,
      exerciseFlag: isExerciseMode ? 1 : 0,
      humanSignOffConfirmed: packet.humanSignOffConfirmed,
    });
    setFeedback(
      `Locked Google Doc template ready (${workflow.step2DocsBatchUpdate.requests.length} report fields populated): ${res.message}`
    );
  };

  return (
    <section aria-labelledby="ert-briefing-heading" className="glass-card adaptive-card space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ert-briefing-heading" className="text-lg font-extrabold text-[#FBBF24]">
            Stage 2: Spot Report &amp; 30-Minute ERT Briefing Packet
          </h2>
          <p className="text-sm text-slate-200 mt-0.5">
            Assemble the leadership Spot Report summary, team notification list, response checklist, and P&gt;A&gt;C&gt;E communications plan before sending the ERT alert.
          </p>
        </div>
        <button type="button" onClick={onAdvanceToIncident} className="eoc-button adaptive-control text-xs">
          <span>Escalate to Incident Report</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      {/* WHAT: Spot Report Summary */}
      <div className="space-y-1.5">
        <label htmlFor="ert-what" className="block text-sm font-bold text-slate-100">
          What — Spot Report &amp; Impact Summary (Magnitude / Location / Population / PAGER or Outage Status)
        </label>
        <textarea
          id="ert-what"
          rows={3}
          value={packet.whatSummary}
          onChange={(e) => onChange({ ...packet, whatSummary: e.target.value })}
          placeholder="Example: M4.8 earthquake 12km NW of Edmonds (98026); USGS PAGER Green; initial utility outage checks underway..."
          className="eoc-input text-sm"
        />
      </div>

      <div className="cem-two-col-grid">
        {/* WHO: Team Notification List */}
        <div className="p-4 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-2.5">
          <h3 className="text-sm font-extrabold text-[#FBBF24] flex items-center gap-1.5">
            <Users size={15} aria-hidden="true" />
            <span>Who — ERT Notification List ({packet.whoNotificationList.length} selected)</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {personnel.map((person) => {
              const label = `${person.full_name} (${person.ics_role})`;
              const checked = packet.whoNotificationList.includes(label);
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => toggleAttendee(label)}
                  aria-pressed={checked}
                  className={`adaptive-control px-3 py-1.5 rounded-md border text-xs font-bold cursor-pointer ${
                    checked
                      ? 'bg-[#FBBF24] text-[#05070a] border-[#FBBF24]'
                      : 'bg-[#131B2F] text-slate-100 border-[#334873]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <div>
              <label htmlFor="ert-meet-time" className="block text-xs font-bold text-slate-200 mb-1">
                30-Min Briefing Start
              </label>
              <input
                id="ert-meet-time"
                type="datetime-local"
                value={packet.meetingStartIso.slice(0, 16)}
                onChange={(e) => onChange({ ...packet, meetingStartIso: e.target.value })}
                className="eoc-input adaptive-control text-xs"
              />
            </div>
            <div>
              <label htmlFor="ert-meet-url" className="block text-xs font-bold text-slate-200 mb-1">
                Google Meet Link
              </label>
              <input
                id="ert-meet-url"
                type="url"
                value={packet.googleMeetUrl}
                onChange={(e) => onChange({ ...packet, googleMeetUrl: e.target.value })}
                placeholder="https://meet.google.com/xxx-xxxx-xxx"
                className="eoc-input adaptive-control text-xs"
              />
            </div>
          </div>
        </div>

        {/* COMMS PLAN: P>A>C>E */}
        <div className="p-4 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-2.5">
          <h3 className="text-sm font-extrabold text-[#FBBF24] flex items-center gap-1.5">
            <Radio size={15} aria-hidden="true" />
            <span>Comms Plan (P &gt; A &gt; C &gt; E)</span>
          </h3>
          {(
            [
              { key: 'primary', label: 'P — Primary' },
              { key: 'alternate', label: 'A — Alternate' },
              { key: 'contingency', label: 'C — Contingency' },
              { key: 'emergency', label: 'E — Emergency' },
            ] as const
          ).map((tier) => (
            <div key={tier.key} className="grid grid-cols-[7.5rem_1fr] items-center gap-2">
              <label htmlFor={`pace-${tier.key}`} className="text-xs font-bold text-slate-200">
                {tier.label}
              </label>
              <input
                id={`pace-${tier.key}`}
                value={packet.paceComms[tier.key]}
                onChange={(e) =>
                  onChange({
                    ...packet,
                    paceComms: { ...packet.paceComms, [tier.key]: e.target.value },
                  })
                }
                className="eoc-input adaptive-control text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      {/* ACTIONS: Response Checklist */}
      <div className="p-4 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-3">
        <h3 className="text-sm font-extrabold text-[#FBBF24]">Actions — ERT Response Checklist</h3>
        <ul className="space-y-2" role="list">
          {packet.actionsChecklist.map((item) => (
            <li key={item.id}>
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleAction(item.id)}
                  className="h-4 w-4 accent-[#FBBF24]"
                />
                <span className={item.done ? 'line-through text-slate-400' : ''}>{item.text}</span>
              </label>
            </li>
          ))}
        </ul>
        <form onSubmit={addAction} className="flex flex-wrap gap-2">
          <input
            aria-label="Add checklist action item"
            value={newAction}
            onChange={(e) => setNewAction(e.target.value)}
            placeholder="Add response action item..."
            className="eoc-input adaptive-control flex-1 min-w-[14rem] text-xs"
          />
          <button type="submit" className="eoc-button adaptive-control text-xs">
            <PlusCircle size={14} aria-hidden="true" />
            <span>Add Action</span>
          </button>
        </form>
      </div>

      {/* Senior / Leadership Briefing Summary Preview */}
      <div className="p-4 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/40 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#FBBF24]">
            Senior / Leadership Briefing Summary
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={spotFactsVerified}
              onChange={(e) => setSpotFactsVerified(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Facts Verified (uncheck to tag [UNCONFIRMED])</span>
          </label>
        </div>
        <pre className="text-xs text-slate-200 whitespace-pre-wrap bg-[#131B2F] border border-[#243454] rounded-lg p-3 leading-relaxed">
          {seniorBriefing.bodyText}
        </pre>
      </div>

      {/* Human-in-the-loop Sign-Off & Consolidated Dispatch Pull-Down */}
      <div className="space-y-3 pt-2 border-t border-[#243454]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="ert-human-signoff" className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-100 cursor-pointer">
            <input
              id="ert-human-signoff"
              type="checkbox"
              checked={packet.humanSignOffConfirmed}
              onChange={(e) => onChange({ ...packet, humanSignOffConfirmed: e.target.checked })}
              className="h-5 w-5 accent-[#FBBF24]"
            />
            <span>Human-in-the-Loop Sign-Off: I have reviewed this Spot Report, Senior Briefing, and ERT Packet for release.</span>
          </label>
          <HelpTip
            label="Release & P>A>C>E Help"
            text="P>A>C>E lists Primary (Google Meet), Alternate (Phone Bridge), Contingency (MeshCore), and Emergency (Radio Net). External alerts and Google Docs exports remain locked until Human-in-the-Loop Sign-Off is checked."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-end">
          <div className="space-y-1">
            <label htmlFor="ert-dispatch-select" className="block text-xs font-bold text-slate-200">
              Release / Dispatch Action
            </label>
            <select
              id="ert-dispatch-select"
              value={dispatchAction}
              onChange={(e) =>
                setDispatchAction(e.target.value as 'ERT_MEET' | 'SENIOR_BRIEFING' | 'LOCKED_DOC')
              }
              className="eoc-input adaptive-control text-sm font-bold"
            >
              <option value="ERT_MEET">Dispatch 30-Min ERT Briefing &amp; Google Meet Packet</option>
              <option value="SENIOR_BRIEFING">Send Senior / Leadership Briefing Summary</option>
              <option value="LOCKED_DOC">Copy &amp; Populate Locked Google Doc Template</option>
            </select>
          </div>

          <button
            type="button"
            disabled={!packet.humanSignOffConfirmed}
            onClick={() => {
              if (dispatchAction === 'SENIOR_BRIEFING') handleDispatchSeniorBriefing();
              else if (dispatchAction === 'LOCKED_DOC') handleExportLockedGoogleDoc();
              else handleCopyBriefing();
            }}
            className="eoc-button-primary adaptive-control disabled:opacity-50 shrink-0"
          >
            <Send size={15} aria-hidden="true" />
            <span>Execute Approved Release</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div role="status" aria-live="polite" className="text-xs font-semibold px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-700 text-emerald-200 flex items-center gap-1.5">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}
    </section>
  );
};
