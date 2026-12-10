import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ArrowLeftRight,
  LogOut,
  Wifi,
  WifiOff,
  Clock,
} from 'lucide-react';
import { useExercise, type OperationalPhase } from '../../context/ExerciseContext';

interface SettingsOperationsSectionProps {
  isOnline: boolean;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED' | 'SYNCING';
  operatorName: string;
  roleLabel: string;
  positionTitle: string;
  missionName: string;
  systemTime: string;
  isBreakGlass: boolean;
  onToggleExercise: (next: boolean, exerciseTitle?: string) => void;
  onGoHome: () => void;
  onLogout: () => void;
}

const PHASE_OPTIONS: { id: OperationalPhase; label: string; guidance: string }[] = [
  {
    id: 'STEADY_STATE',
    label: 'Phase 1: Steady State / Watch',
    guidance: 'Use during routine 24/7 watch monitoring, hazard tracking, and daily reports.',
  },
  {
    id: 'READINESS_RESPONSE',
    label: 'Phase 2: Readiness & Response',
    guidance: 'Use during active incidents, standby staging, ICS missions, and live IAP work.',
  },
  {
    id: 'RECOVERY_AAR',
    label: 'Phase 3: Recovery & After-Action',
    guidance: 'Use during demobilization, FEMA Public Assistance tracking, and After-Action review.',
  },
];

export const SettingsOperationsSection: React.FC<SettingsOperationsSectionProps> = ({
  isOnline,
  syncStatus,
  operatorName,
  roleLabel,
  positionTitle,
  missionName,
  systemTime,
  isBreakGlass,
  onToggleExercise,
  onGoHome,
  onLogout,
}) => {
  const { isExerciseMode, exerciseName, phase, setPhase } = useExercise();
  const [drillTitle, setDrillTitle] = useState(exerciseName);

  return (
    <section
      id="settings-operations"
      aria-labelledby="settings-ops-heading"
      className="glass-card adaptive-card space-y-6"
    >
      <div className="border-b border-[#243454] pb-3">
        <h2 id="settings-ops-heading" className="text-xl font-extrabold text-[#FBBF24]">
          2. Operations Mode, Position &amp; Account Session
        </h2>
        <p className="text-sm text-slate-200 mt-1">
          Switch safely between Live Operations and Exercise/Drill isolation, update your operational phase, or switch your active seat and mission.
        </p>
      </div>

      {/* Live vs Exercise Mode */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <h3 className="text-base font-extrabold text-[#f8fafc]">Live Operations vs. Exercise Mode</h3>
            <p className="text-sm text-slate-300">
              Enable <strong>Exercise Mode</strong> before running drills, training, or system tests. All exercise logs, costs, worker hours, and notifications are kept strictly separated from live operational data.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleExercise(!isExerciseMode, drillTitle)}
            aria-pressed={isExerciseMode}
            className={`adaptive-control px-4 py-2.5 rounded-lg border text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer ${
              isExerciseMode
                ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                : 'bg-emerald-950/90 hover:bg-emerald-900 text-emerald-100 border-emerald-600'
            }`}
          >
            {isExerciseMode ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            <span>{isExerciseMode ? 'Exit Exercise Mode → Return to Live' : 'Enter Exercise / Drill Mode'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end pt-1">
          <div>
            <label htmlFor="settings-drill-name" className="block text-sm font-bold text-slate-100 mb-1">
              Exercise / Drill Label
            </label>
            <input
              id="settings-drill-name"
              value={drillTitle}
              onChange={(e) => setDrillTitle(e.target.value)}
              placeholder="ROUTINE DIAGNOSTIC DRILL"
              className="eoc-input adaptive-control"
            />
          </div>
          {isExerciseMode && (
            <button
              type="button"
              onClick={() => onToggleExercise(true, drillTitle)}
              className="eoc-button adaptive-control"
            >
              Update Drill Label
            </button>
          )}
        </div>
      </div>

      {/* Operational Phase */}
      <div className="space-y-2.5">
        <div>
          <h3 className="text-base font-extrabold text-[#f8fafc]">Operational Spine Phase</h3>
          <p className="text-sm text-slate-300">
            Sets the agency's broad lifecycle posture across Watch, Response, and Recovery while sharing the same unified local SQLite ledger.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PHASE_OPTIONS.map((opt) => {
            const active = phase === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPhase(opt.id)}
                aria-pressed={active}
                className={`adaptive-control p-4 rounded-xl border text-left space-y-1 cursor-pointer ${
                  active
                    ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                    : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
                }`}
              >
                <div className="text-sm font-extrabold">{opt.label}</div>
                <div className={`text-sm ${active ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                  {opt.guidance}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Session & Connection Summary + Seat Switch / Sign Out */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div>
            <span className="text-slate-300">Signed-In Operator:</span>{' '}
            <strong className="text-[#f8fafc]">{operatorName}</strong>
          </div>
          <div>
            <span className="text-slate-300">Access Role:</span>{' '}
            <strong className="text-[#FBBF24]">
              {roleLabel}{isBreakGlass ? ' (Offline Sign-In)' : ''}
            </strong>
          </div>
          <div>
            <span className="text-slate-300">Assigned Seat:</span>{' '}
            <strong className="text-[#f8fafc]">{positionTitle}</strong>
          </div>
          <div>
            <span className="text-slate-300">Active Mission:</span>{' '}
            <strong className="text-[#f8fafc]">{missionName}</strong>
          </div>
          <div className="flex items-center gap-2">
            {isOnline ? <Wifi size={16} className="text-emerald-400" aria-hidden="true" /> : <WifiOff size={16} className="text-[#FBBF24]" aria-hidden="true" />}
            <span className="text-slate-200 font-bold">
              {isOnline ? `Online · ${syncStatus === 'SYNCED' ? 'Agency Private Data Synced' : syncStatus}` : 'Offline · Local SQLite Active'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-200">
            <Clock size={16} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Local Time: <strong>{systemTime || 'Calibrating...'}</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2 border-t border-[#243454]">
          <button type="button" onClick={onGoHome} className="eoc-button adaptive-control">
            <ArrowLeftRight size={16} aria-hidden="true" />
            <span>Change Position or Active Mission</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="adaptive-control px-4 py-2.5 rounded-lg bg-red-950 hover:bg-red-900 border border-red-600 text-red-100 text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out of Session</span>
          </button>
        </div>
      </div>
    </section>
  );
};
