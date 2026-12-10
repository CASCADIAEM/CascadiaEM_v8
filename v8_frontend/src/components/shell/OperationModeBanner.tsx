import React, { useState } from 'react';
import {
  Home,
  AlertTriangle,
  CheckCircle2,
  Settings,
  Shield,
  ChevronDown,
} from 'lucide-react';
import { useExercise } from '../../context/ExerciseContext';
import { useActivation } from '../../context/ActivationContext';
import { ActivationPosturePopover } from './ActivationPosturePopover';

interface OperationModeBannerProps {
  actorId: string;
  canUpdateActivation: boolean;
  positionTitle: string;
  missionName: string;
  isSettingsOpen: boolean;
  onGoHome: () => void;
  onOpenSettings: () => void;
}

export const OperationModeBanner: React.FC<OperationModeBannerProps> = ({
  actorId,
  canUpdateActivation,
  positionTitle,
  missionName,
  isSettingsOpen,
  onGoHome,
  onOpenSettings,
}) => {
  const { isExerciseMode, exerciseName } = useExercise();
  const { levelMeta, phaseMeta } = useActivation();
  const [activationOpen, setActivationOpen] = useState(false);

  const levelToneClass =
    levelMeta.badgeTone === 'full'
      ? 'bg-red-950/90 border-red-500 text-red-100'
      : levelMeta.badgeTone === 'partial'
        ? 'bg-amber-950/90 border-[#F59E0B] text-amber-100'
        : levelMeta.badgeTone === 'monitoring'
          ? 'bg-sky-950/90 border-sky-400 text-sky-100'
          : 'bg-[#131B2F] border-[#355080] text-slate-100';

  return (
    <header
      aria-label="Active Mission Header"
      className={`print:hidden relative z-40 border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
        isExerciseMode
          ? 'cem-exercise-stripe border-[#FBBF24] text-[#f8fafc]'
          : 'bg-[#0b0f19] border-[#F59E0B]/35 text-[#f8fafc]'
      }`}
    >
      <a href="#main-workspace" className="skip-link visually-hidden">
        Skip to main workspace
      </a>

      {/* Left: Prominent Home Button + Active Position & Mission Context */}
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Return to Mission and Position Home Hub"
          className="eoc-button-primary adaptive-control px-4 py-2 text-sm shadow-sm"
        >
          <Home size={18} aria-hidden="true" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="text-left px-2.5 py-1.5 rounded-lg hover:bg-[#162544] transition-colors cursor-pointer min-w-0"
        >
          <div className="text-xs font-extrabold text-[#FBBF24] leading-tight">
            {positionTitle}
          </div>
          <div className="text-base font-extrabold text-[#f8fafc] truncate max-w-[18rem] sm:max-w-[28rem]">
            {missionName}
          </div>
        </button>
      </div>

      {/* Right: Operational Status (Activation Posture + Mode Indicator) & Single Master Settings Entry */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setActivationOpen((prev) => !prev)}
            aria-expanded={activationOpen}
            aria-controls="header-activation-popover"
            title={`${levelMeta.title}: ${levelMeta.summary} | ${phaseMeta.title}: ${phaseMeta.summary}`}
            className={`adaptive-control inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-extrabold cursor-pointer transition-colors ${levelToneClass}`}
          >
            <Shield size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>{levelMeta.title}</span>
            <span aria-hidden="true" className="opacity-60">·</span>
            <span className="text-[#FBBF24]">{phaseMeta.shortLabel}</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>

          {activationOpen && (
            <ActivationPosturePopover
              canEdit={canUpdateActivation}
              actorId={actorId}
              onClose={() => setActivationOpen(false)}
            />
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Open Master Settings to change Live vs. Exercise Mode"
          className={`adaptive-control inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-extrabold cursor-pointer transition-colors ${
            isExerciseMode
              ? 'bg-[#FBBF24] text-[#05070a] border-[#05070a]'
              : 'bg-emerald-950/90 hover:bg-emerald-900 text-emerald-100 border-emerald-600'
          }`}
        >
          {isExerciseMode ? (
            <AlertTriangle size={16} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={16} aria-hidden="true" />
          )}
          <span>{isExerciseMode ? `EXERCISE: ${exerciseName}` : 'Live Operations'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-pressed={isSettingsOpen}
          aria-label="Open Master Settings"
          className={`${
            isSettingsOpen ? 'eoc-button-primary' : 'eoc-button'
          } adaptive-control px-3.5 py-2 text-sm`}
        >
          <Settings size={19} className={isSettingsOpen ? 'text-[#05070a]' : 'text-[#FBBF24]'} aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Settings</span>
        </button>
      </div>
    </header>
  );
};
