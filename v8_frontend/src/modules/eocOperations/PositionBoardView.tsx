import React, { useState } from 'react';
import {
  MessageSquare,
  Megaphone,
  Send,
  CheckCircle2,
  Pin,
  Mail,
  Bell,
  ShieldAlert,
} from 'lucide-react';
import { useExercise } from '../../context/ExerciseContext';
import { OPERATOR_POSITIONS, usePosition } from '../../context/PositionContext';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import { canPerform, getActiveOperatorSession } from '../../services/auth/rbac';
import { LOCAL_API_BASE } from '../../services/media/MediaVaultClient';
import {
  acknowledgePositionMessage,
  postPositionMessage,
  publishGeneralNotice,
  toggleNoticePin,
  useEocOpsState,
  type GeneralNoticeRecord,
  type PositionMessageRecord,
} from './eocOpsStore';

export const PositionBoardView: React.FC = () => {
  const { exerciseFlag, isExerciseMode } = useExercise();
  const { position, activeIncidentId } = usePosition();
  const session = getActiveOperatorSession();
  const { messages, notices } = useEocOpsState(exerciseFlag);

  const canPostMessage = canPerform(session.role, 'POST_POSITION_MESSAGE');
  const canDispatchNotice = canPerform(session.role, 'DISPATCH_GENERAL_NOTICE');
  const incidentId =
    activeIncidentId || (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID);

  // Position Message Form
  const [toPosition, setToPosition] = useState('ALL_POSITIONS');
  const [priority, setPriority] = useState<PositionMessageRecord['priority']>('ROUTINE');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [seatFilter, setSeatFilter] = useState('ALL');

  // General Notice Form
  const [noticeCategory, setNoticeCategory] = useState<GeneralNoticeRecord['category']>('GENERAL');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [pinOnScreen, setPinOnScreen] = useState(true);
  const [sendWebPush, setSendWebPush] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handlePostMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPostMessage || !subject.trim() || !body.trim()) return;
    postPositionMessage({
      exerciseFlag,
      incidentId,
      fromPosition: position?.title || 'Watch Officer',
      fromActor: session.displayName || session.actorId,
      toPosition,
      priority,
      subject,
      body,
    });
    setSubject('');
    setBody('');
    setFeedback(`Position message posted to ${toPosition === 'ALL_POSITIONS' ? 'All Positions' : toPosition}.`);
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDispatchNotice || !noticeTitle.trim() || !noticeBody.trim()) return;
    const channels = ['On-Screen Display'];
    if (sendWebPush) {
      channels.push('Web Push');
      try {
        await fetch(`${LOCAL_API_BASE}/api/v1/push/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `${isExerciseMode ? '[EXERCISE] ' : ''}${noticeTitle.trim()}`,
            body: noticeBody.trim(),
            is_exercise: isExerciseMode,
          }),
        });
      } catch {
        // Offline safe: notice still stored locally and pinned on screen
      }
    }

    publishGeneralNotice({
      exerciseFlag,
      incidentId,
      category: noticeCategory,
      title: noticeTitle,
      body: noticeBody,
      pinnedOnScreen: pinOnScreen,
      dispatchedChannels: channels,
      actorId: session.actorId,
    });
    setNoticeTitle('');
    setNoticeBody('');
    setFeedback(
      `General Notice published${pinOnScreen ? ' and pinned on-screen' : ''} (${channels.join(' + ')}).`
    );
  };

  const buildEmailDispatchHref = (n: GeneralNoticeRecord) => {
    const subj = encodeURIComponent(
      `${isExerciseMode ? '[EXERCISE] ' : ''}[EOC NOTICE — ${n.category}] ${n.title}`
    );
    const msg = encodeURIComponent(
      `${n.title}\nIssued by: ${n.createdBy}\nTime: ${new Date(n.createdAt).toLocaleString()}\n\n${n.body}\n\n— Cascadia Emergency Management, LLC`
    );
    return `mailto:?subject=${subj}&body=${msg}`;
  };

  const visibleMessages = messages.filter((m) =>
    seatFilter === 'ALL'
      ? true
      : m.toPosition === seatFilter || m.fromPosition === seatFilter || m.toPosition === 'ALL_POSITIONS'
  );

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
          <MessageSquare size={24} className="text-[#FBBF24]" aria-hidden="true" />
          <span>Position Message Board &amp; General Notices</span>
        </h1>
        <p className="text-sm text-slate-200 mt-1">
          Coordinate directly across EOC positions and ESF desks, and broadcast General Message Notices for on-screen display or email/Web Push dispatch.
        </p>
      </header>

      {feedback && (
        <div role="status" aria-live="polite" className="px-3.5 py-2.5 rounded-lg bg-emerald-950/80 border border-emerald-600 text-emerald-100 text-xs font-bold">
          {feedback}
        </div>
      )}

      <div className="cem-split-grid">
        {/* Left: Position Message Board */}
        <section aria-labelledby="pos-board-heading" className="glass-card adaptive-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="pos-board-heading" className="text-lg font-extrabold text-[#FBBF24] flex items-center gap-2">
              <MessageSquare size={18} aria-hidden="true" />
              <span>Position Message Board</span>
            </h2>
            <select
              aria-label="Filter messages by position"
              value={seatFilter}
              onChange={(e) => setSeatFilter(e.target.value)}
              className="eoc-input adaptive-control w-auto text-xs"
            >
              <option value="ALL">All Positions ({messages.length})</option>
              {OPERATOR_POSITIONS.map((p) => (
                <option key={p.id} value={p.title}>{p.title}</option>
              ))}
            </select>
          </div>

          {canPostMessage ? (
            <form onSubmit={handlePostMessage} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="pm-to" className="block text-xs font-bold text-slate-100 mb-1">To Position / Seat</label>
                  <select
                    id="pm-to"
                    value={toPosition}
                    onChange={(e) => setToPosition(e.target.value)}
                    className="eoc-input adaptive-control text-xs"
                  >
                    <option value="ALL_POSITIONS">All EOC Positions &amp; Desks</option>
                    {OPERATOR_POSITIONS.map((p) => (
                      <option key={p.id} value={p.title}>
                        {p.title}{p.esfCode ? ` (${p.esfCode})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pm-priority" className="block text-xs font-bold text-slate-100 mb-1">Priority</label>
                  <select
                    id="pm-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PositionMessageRecord['priority'])}
                    className="eoc-input adaptive-control text-xs"
                  >
                    <option value="ROUTINE">Routine</option>
                    <option value="PRIORITY">Priority</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="pm-subject" className="block text-xs font-bold text-slate-100 mb-1">Subject</label>
                <input
                  id="pm-subject"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Request generator status for Shelter #2"
                  className="eoc-input adaptive-control text-xs"
                />
              </div>
              <div>
                <label htmlFor="pm-body" className="block text-xs font-bold text-slate-100 mb-1">Message</label>
                <textarea
                  id="pm-body"
                  required
                  rows={2}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Enter clear plain-language coordination message..."
                  className="eoc-input text-xs"
                />
              </div>
              <button type="submit" className="eoc-button-primary adaptive-control text-xs">
                <Send size={14} aria-hidden="true" />
                <span>Post as {position?.title || 'Watch Officer'}</span>
              </button>
            </form>
          ) : (
            <div role="status" className="p-3 rounded-lg bg-amber-950/60 border border-[#F59E0B]/50 text-xs text-amber-100 flex items-center gap-2">
              <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
              <span>Read-only mode: {session.role} accounts can view position traffic but cannot post new messages.</span>
            </div>
          )}

          <ul className="space-y-2.5 max-h-[28rem] overflow-y-auto custom-scroll pr-1" role="list">
            {visibleMessages.map((msg) => (
              <li key={msg.id} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-extrabold">
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] ${
                        msg.priority === 'URGENT'
                          ? 'bg-red-950 border-red-500 text-red-100'
                          : msg.priority === 'PRIORITY'
                            ? 'bg-amber-950 border-[#F59E0B] text-amber-100'
                            : 'bg-[#131B2F] border-[#355080] text-slate-200'
                      }`}
                    >
                      {msg.priority}
                    </span>
                    <span className="text-[#FBBF24]">
                      {msg.fromPosition} → {msg.toPosition === 'ALL_POSITIONS' ? 'All Positions' : msg.toPosition}
                    </span>
                  </div>
                  <time dateTime={msg.createdAt} className="text-slate-300">
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </time>
                </div>
                <div className="text-sm font-extrabold text-[#f8fafc]">{msg.subject}</div>
                <p className="text-xs text-slate-200 leading-relaxed">{msg.body}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-slate-300">From: {msg.fromActor}</span>
                  {msg.acknowledgedBy ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                      <CheckCircle2 size={13} aria-hidden="true" />
                      <span>Acknowledged by {msg.acknowledgedBy}</span>
                    </span>
                  ) : (
                    canPostMessage && (
                      <button
                        type="button"
                        onClick={() =>
                          acknowledgePositionMessage({
                            exerciseFlag,
                            messageId: msg.id,
                            actorId: session.displayName || session.actorId,
                          })
                        }
                        className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                      >
                        <CheckCircle2 size={13} aria-hidden="true" />
                        <span>Acknowledge</span>
                      </button>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Right: General Message Notices */}
        <section aria-labelledby="gen-notices-heading" className="glass-card adaptive-card space-y-4">
          <h2 id="gen-notices-heading" className="text-lg font-extrabold text-[#FBBF24] flex items-center gap-2">
            <Megaphone size={18} aria-hidden="true" />
            <span>General Message Notices</span>
          </h2>

          {canDispatchNotice ? (
            <form onSubmit={handlePublishNotice} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="gn-cat" className="block text-xs font-bold text-slate-100 mb-1">Notice Category</label>
                  <select
                    id="gn-cat"
                    value={noticeCategory}
                    onChange={(e) => setNoticeCategory(e.target.value as GeneralNoticeRecord['category'])}
                    className="eoc-input adaptive-control text-xs"
                  >
                    <option value="GENERAL">General EOC Notice</option>
                    <option value="SHIFT_BRIEFING">Shift Change / Briefing</option>
                    <option value="SAFETY">Safety Advisory</option>
                    <option value="FACILITY">Facility / Security Access</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="gn-title" className="block text-xs font-bold text-slate-100 mb-1">Notice Headline</label>
                  <input
                    id="gn-title"
                    required
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    placeholder="e.g., Operational Period Briefing at 14:00"
                    className="eoc-input adaptive-control text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="gn-body" className="block text-xs font-bold text-slate-100 mb-1">Notice Text</label>
                <textarea
                  id="gn-body"
                  required
                  rows={2}
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  placeholder="Enter notice for EOC on-screen display and message/email dispatch..."
                  className="eoc-input text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-100">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinOnScreen}
                    onChange={(e) => setPinOnScreen(e.target.checked)}
                    className="h-4 w-4 accent-[#FBBF24]"
                  />
                  <span>Pin to EOC On-Screen Banner</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendWebPush}
                    onChange={(e) => setSendWebPush(e.target.checked)}
                    className="h-4 w-4 accent-[#FBBF24]"
                  />
                  <span>Dispatch Local Web Push</span>
                </label>
              </div>
              <button type="submit" className="eoc-button-primary adaptive-control text-xs">
                <Megaphone size={14} aria-hidden="true" />
                <span>Publish General Notice</span>
              </button>
            </form>
          ) : (
            <div role="status" className="p-3 rounded-lg bg-amber-950/60 border border-[#F59E0B]/50 text-xs text-amber-100 flex items-center gap-2">
              <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
              <span>Publishing General Notices requires Watch Officer, PIO, EOC Manager, or Admin access.</span>
            </div>
          )}

          <div className="space-y-2.5 max-h-[28rem] overflow-y-auto custom-scroll pr-1">
            {notices.length === 0 ? (
              <p className="text-xs text-slate-300 p-4 rounded-lg bg-[#0b0f19] border border-[#243454]">
                No general notices published yet. Use the form above to display an on-screen EOC notice or dispatch by email/Web Push.
              </p>
            ) : (
              notices.map((n) => (
                <article key={n.id} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#FBBF24]">
                      {n.category.replace('_', ' ')} {n.pinnedOnScreen ? '· PINNED ON SCREEN' : ''}
                    </span>
                    <time dateTime={n.createdAt} className="text-slate-300">
                      {new Date(n.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#f8fafc]">{n.title}</h3>
                  <p className="text-xs text-slate-200 leading-relaxed">{n.body}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canDispatchNotice && (
                      <button
                        type="button"
                        onClick={() => toggleNoticePin(exerciseFlag, n.id)}
                        className="eoc-button adaptive-control px-2.5 py-1 text-xs"
                      >
                        <Pin size={13} aria-hidden="true" />
                        <span>{n.pinnedOnScreen ? 'Unpin Banner' : 'Pin On-Screen'}</span>
                      </button>
                    )}
                    <a
                      href={buildEmailDispatchHref(n)}
                      className="eoc-button adaptive-control px-2.5 py-1 text-xs no-underline"
                    >
                      <Mail size={13} aria-hidden="true" />
                      <span>Dispatch via Email</span>
                    </a>
                    {n.dispatchedChannels.includes('Web Push') && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                        <Bell size={12} aria-hidden="true" />
                        <span>Web Push Sent</span>
                      </span>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
