import React, { useEffect, useState } from 'react';
import { UserCheck, UserPlus, Clock, LogIn, LogOut, ShieldAlert } from 'lucide-react';
import { useExercise } from '../../context/ExerciseContext';
import { OPERATOR_POSITIONS, usePosition } from '../../context/PositionContext';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import { canPerform, getActiveOperatorSession } from '../../services/auth/rbac';
import { HelpTip } from '../../components/ui/HelpTip';
import {
  calculateWorkerDutyMinutes,
  formatDutyDuration,
  registerEmergencyWorker,
  toggleWorkerCheckInOut,
  useEocOpsState,
} from './eocOpsStore';

export const EmergencyWorkerRegisterView: React.FC = () => {
  const { exerciseFlag, isExerciseMode } = useExercise();
  const { position, activeIncidentId } = usePosition();
  const session = getActiveOperatorSession();
  const { workers } = useEocOpsState(exerciseFlag);

  const canManageAll = canPerform(session.role, 'MANAGE_WORKER_REGISTER');
  const incidentId =
    activeIncidentId || (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID);

  // Local UI clock tick for live Time on Duty calculation (zero cloud polling)
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const [fullName, setFullName] = useState(session.displayName || '');
  const [agencyOrDiscipline, setAgencyOrDiscipline] = useState(position?.section || 'Emergency Management');
  const [assignedPosition, setAssignedPosition] = useState(position?.title || 'Watch Officer');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [qualification, setQualification] = useState('');
  const [contactInfo, setContactInfo] = useState(session.actorId || '');
  const [checkInNow, setCheckInNow] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CHECKED_IN' | 'CHECKED_OUT'>('ALL');
  const [feedback, setFeedback] = useState('');

  const activeWorkers = workers.filter((w) => w.status === 'CHECKED_IN');
  const totalDutyMinutes = workers.reduce((sum, w) => sum + calculateWorkerDutyMinutes(w, nowMs), 0);

  const visibleWorkers = workers.filter((w) =>
    statusFilter === 'ALL' ? true : w.status === statusFilter
  );

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const rec = registerEmergencyWorker({
      exerciseFlag,
      incidentId,
      fullName,
      agencyOrDiscipline,
      assignedPosition,
      badgeNumber,
      qualification,
      contactInfo,
      checkInImmediately: checkInNow,
      actorId: session.actorId,
    });
    setFeedback(
      `${rec.fullName} registered (${rec.badgeNumber}) and ${rec.status === 'CHECKED_IN' ? 'checked in on duty' : 'added as standby'}.`
    );
    setFullName('');
    setBadgeNumber('');
    setQualification('');
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="border-b border-zinc-800 pb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
            <UserCheck size={24} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Emergency Worker Register &amp; Duty Tracking</span>
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Register EOC staff, discipline representatives, CERT volunteers, and partner personnel with live Check-In / Check-Out and Time on Duty tracking.
          </p>
        </div>
        <HelpTip
          label="Duty Tracking Help"
          text="Time on Duty totals all completed shifts plus live elapsed minutes for checked-in personnel. Every Check-In and Check-Out is recorded in the local audit log and isolated by Live vs. Exercise Mode."
        />
      </header>

      {!canManageAll && (
        <div role="status" className="p-3 rounded-lg bg-amber-950/60 border border-[#F59E0B]/60 text-xs text-amber-100 flex items-center gap-2">
          <ShieldAlert size={16} className="shrink-0 text-[#FBBF24]" aria-hidden="true" />
          <span>
            <strong>Self Check-In Mode:</strong> Your role ({session.role}) can register and check yourself in/out. Checking out other personnel requires Watch Officer, Finance, EOC Manager, or Admin access.
          </span>
        </div>
      )}

      {/* KPI Summary */}
      <div className="cem-kpi-grid">
        <div className="glass-card adaptive-card">
          <div className="text-xs font-extrabold uppercase text-slate-300">Currently Checked In</div>
          <div className="text-2xl font-extrabold text-emerald-300 mt-1">{activeWorkers.length}</div>
          <div className="text-xs text-slate-300 mt-0.5">Active emergency workers on duty</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-extrabold uppercase text-slate-300">Total Registered</div>
          <div className="text-2xl font-extrabold text-[#f8fafc] mt-1">{workers.length}</div>
          <div className="text-xs text-slate-300 mt-0.5">{isExerciseMode ? 'Exercise Mode Roster' : 'Live Operations Roster'}</div>
        </div>
        <div className="glass-card adaptive-card">
          <div className="text-xs font-extrabold uppercase text-slate-300">Cumulative Time on Duty</div>
          <div className="text-2xl font-extrabold text-[#FBBF24] mt-1 flex items-center gap-2">
            <Clock size={20} aria-hidden="true" />
            <span>{formatDutyDuration(totalDutyMinutes)}</span>
          </div>
          <div className="text-xs text-slate-300 mt-0.5">Includes completed + active shifts</div>
        </div>
      </div>

      {feedback && (
        <div role="status" aria-live="polite" className="px-3.5 py-2.5 rounded-lg bg-emerald-950/80 border border-emerald-600 text-emerald-100 text-xs font-bold">
          {feedback}
        </div>
      )}

      <div className="cem-split-grid">
        {/* Registration Form */}
        <section aria-labelledby="ew-register-heading" className="glass-card adaptive-card space-y-4">
          <h2 id="ew-register-heading" className="text-base font-extrabold text-[#FBBF24] flex items-center gap-2">
            <UserPlus size={18} aria-hidden="true" />
            <span>Register &amp; Check In Emergency Worker</span>
          </h2>

          <form onSubmit={handleRegister} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ew-name" className="block text-xs font-bold text-slate-100 mb-1">Full Name</label>
                <input
                  id="ew-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Jordan Patel"
                  className="eoc-input adaptive-control text-sm"
                />
              </div>
              <div>
                <label htmlFor="ew-badge" className="block text-xs font-bold text-slate-100 mb-1">Badge / Worker ID</label>
                <input
                  id="ew-badge"
                  value={badgeNumber}
                  onChange={(e) => setBadgeNumber(e.target.value)}
                  placeholder="Auto-assigned if blank"
                  className="eoc-input adaptive-control text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ew-seat" className="block text-xs font-bold text-slate-100 mb-1">Assigned Position / Seat</label>
                <select
                  id="ew-seat"
                  value={assignedPosition}
                  onChange={(e) => setAssignedPosition(e.target.value)}
                  className="eoc-input adaptive-control text-sm"
                >
                  {OPERATOR_POSITIONS.map((p) => (
                    <option key={p.id} value={p.title}>
                      {p.title}{p.esfCode ? ` (${p.esfCode})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ew-agency" className="block text-xs font-bold text-slate-100 mb-1">Agency / Discipline / ESF</label>
                <input
                  id="ew-agency"
                  value={agencyOrDiscipline}
                  onChange={(e) => setAgencyOrDiscipline(e.target.value)}
                  placeholder="e.g., Edmonds CERT / Snohomish Fire"
                  className="eoc-input adaptive-control text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ew-qual" className="block text-xs font-bold text-slate-100 mb-1">Qualification / Credential</label>
                <input
                  id="ew-qual"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="e.g., WA Emergency Worker / ICS-300"
                  className="eoc-input adaptive-control text-sm"
                />
              </div>
              <div>
                <label htmlFor="ew-contact" className="block text-xs font-bold text-slate-100 mb-1">Contact / Radio Call Sign</label>
                <input
                  id="ew-contact"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="Phone, email, or radio channel"
                  className="eoc-input adaptive-control text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-100 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={checkInNow}
                onChange={(e) => setCheckInNow(e.target.checked)}
                className="h-4 w-4 accent-[#FBBF24]"
              />
              <span>Check in immediately and start Time on Duty clock</span>
            </label>

            <button type="submit" className="eoc-button-primary adaptive-control w-full text-sm">
              <UserPlus size={16} aria-hidden="true" />
              <span>Register Emergency Worker</span>
            </button>
          </form>
        </section>

        {/* Active Duty Roster & Check-In / Check-Out Table */}
        <section aria-labelledby="ew-roster-heading" className="glass-card adaptive-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ew-roster-heading" className="text-base font-extrabold text-[#f8fafc]">
              Duty Sign-In Roster ({visibleWorkers.length})
            </h2>
            <select
              aria-label="Filter workers by duty status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'CHECKED_IN' | 'CHECKED_OUT')}
              className="eoc-input adaptive-control w-auto text-xs font-bold"
            >
              <option value="ALL">All Workers ({workers.length})</option>
              <option value="CHECKED_IN">On Duty ({activeWorkers.length})</option>
              <option value="CHECKED_OUT">Checked Out ({workers.length - activeWorkers.length})</option>
            </select>
          </div>

          <div className="space-y-2.5 max-h-[32rem] overflow-y-auto custom-scroll pr-1">
            {visibleWorkers.map((w) => {
              const dutyMins = calculateWorkerDutyMinutes(w, nowMs);
              const isSelf =
                w.registeredBy === session.actorId ||
                w.contactInfo === session.actorId ||
                w.fullName.toLowerCase() === (session.displayName || '').toLowerCase();
              const canToggle = canManageAll || isSelf;

              return (
                <div
                  key={w.id}
                  className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#243454] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#f8fafc]">{w.fullName}</span>
                      <span className="text-xs font-bold text-[#FBBF24]">{w.badgeNumber}</span>
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded border ${
                          w.status === 'CHECKED_IN'
                            ? 'bg-emerald-950/80 border-emerald-600 text-emerald-200'
                            : 'bg-[#131B2F] border-[#355080] text-slate-300'
                        }`}
                      >
                        {w.status === 'CHECKED_IN' ? 'ON DUTY' : 'CHECKED OUT'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-200">
                      <strong>{w.assignedPosition}</strong> · {w.agencyOrDiscipline} · {w.qualification}
                    </div>
                    <div className="text-xs text-slate-300">
                      Time on Duty: <strong className="text-[#FBBF24]">{formatDutyDuration(dutyMins)}</strong>
                      {w.activeShiftStart && (
                        <span> · Checked in {new Date(w.activeShiftStart).toLocaleTimeString()}</span>
                      )}
                      {w.completedShifts.length > 0 && (
                        <span> · {w.completedShifts.length} completed shift(s)</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canToggle}
                    onClick={() => {
                      const updated = toggleWorkerCheckInOut({
                        exerciseFlag,
                        workerId: w.id,
                        actorId: session.actorId,
                      });
                      if (updated) {
                        setFeedback(
                          `${updated.fullName} ${updated.status === 'CHECKED_IN' ? 'checked in' : 'checked out'} at ${new Date().toLocaleTimeString()}.`
                        );
                      }
                    }}
                    className={`adaptive-control px-3 py-1.5 text-xs font-extrabold rounded-lg border inline-flex items-center gap-1.5 ${
                      !canToggle
                        ? 'opacity-50 cursor-not-allowed bg-[#131B2F] border-[#2c3e66] text-slate-300'
                        : w.status === 'CHECKED_IN'
                          ? 'bg-red-950 hover:bg-red-900 border-red-600 text-red-100 cursor-pointer'
                          : 'eoc-button-primary'
                    }`}
                  >
                    {w.status === 'CHECKED_IN' ? (
                      <>
                        <LogOut size={14} aria-hidden="true" />
                        <span>Check Out</span>
                      </>
                    ) : (
                      <>
                        <LogIn size={14} aria-hidden="true" />
                        <span>Check In</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
