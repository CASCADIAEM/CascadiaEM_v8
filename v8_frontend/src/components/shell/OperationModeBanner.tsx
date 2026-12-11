import React, { useState } from 'react';
import {
  Home,
  AlertTriangle,
  Settings,
  Shield,
  ChevronDown,
  ArrowLeftRight,
  Columns2,
  Radio,
  FileText,
} from 'lucide-react';
import { useExercise } from '../../context/ExerciseContext';
import { useActivation } from '../../context/ActivationContext';
import type { ModuleDefinition } from '../../registry/ModuleRegistry';
import { useWatchDeskLayoutMode } from '../../modules/watchOfficer/watchDeskLayoutStore';
import { HelpTip } from '../ui/HelpTip';
import { ActivationPosturePopover } from './ActivationPosturePopover';

interface OperationModeBannerProps {
  actorId: string;
  operatorName: string;
  canUpdateActivation: boolean;
  positionTitle: string;
  missionName: string;
  activeModuleId: string | undefined;
  recommendedModules: ModuleDefinition[];
  isSettingsOpen: boolean;
  onSelectModule: (module: ModuleDefinition) => void;
  onSwitchPosition: () => void;
  onGoHome: () => void;
  onOpenSettings: () => void;
}

export const OperationModeBanner: React.FC<OperationModeBannerProps> = ({
  actorId,
  operatorName,
  canUpdateActivation,
  positionTitle,
  missionName,
  activeModuleId,
  recommendedModules,
  isSettingsOpen,
  onSelectModule,
  onSwitchPosition,
  onGoHome,
  onOpenSettings,
}) => {
  const { isExerciseMode, exerciseName } = useExercise();
  const { levelMeta } = useActivation();
  const [layoutMode, setLayoutMode] = useWatchDeskLayoutMode();
  const [activationOpen, setActivationOpen] = useState(false);

  const displayOperatorName = operatorName.trim() || actorId;
  const displayMissionName =
    missionName.replace(/\s*[—-]\s*Steady State Monitoring$/i, '').trim() ||
    'Cascadia Watch Center';

  const currentToolId = !isSettingsOpen && activeModuleId ? activeModuleId : '';
  const showWatchDeskLayoutControls = activeModuleId === 'watch-officer-desk' && !isSettingsOpen;

  const handleToolSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = recommendedModules.find((m) => m.id === e.target.value);
    if (found) {
      onSelectModule(found);
    }
  };

  const levelToneClass =
    levelMeta.badgeTone === 'full'
      ? 'bg-red-950/90 text-red-100'
      : levelMeta.badgeTone === 'partial'
        ? 'bg-amber-950/90 text-amber-100'
        : levelMeta.badgeTone === 'monitoring'
          ? 'bg-sky-950/90 text-sky-100'
          : 'bg-[#131B2F] text-slate-100';

  return (
    <header
      aria-label="Active Mission Header"
      className={`print:hidden relative z-40 border-b px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 ${
        isExerciseMode
          ? 'cem-exercise-stripe border-[#FBBF24] text-[#f8fafc]'
          : 'bg-[#0b0f19] border-[#F59E0B]/35 text-[#f8fafc]'
      }`}
    >
      <a href="#main-workspace" className="skip-link visually-hidden">
        Skip to main workspace
      </a>

      {/* Left: Priority Identity Space (Home Icon + Unclipped Full Operator Name & Mission) */}
      <div className="flex items-center gap-2.5 min-w-[18rem] sm:min-w-[22rem] flex-1 basis-auto">
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Return to Mission and Position Home Hub"
          title="Home"
          className="adaptive-control inline-flex items-center justify-center px-3 py-2 rounded-lg border-0 bg-[#FBBF24] hover:bg-[#F59E0B] text-[#05070a] shadow-sm transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
        >
          <Home size={22} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="text-left px-1.5 py-0.5 rounded-lg border-0 bg-transparent hover:bg-[#162544] transition-colors cursor-pointer min-w-0 flex-1"
        >
          <div className="text-sm sm:text-base font-black uppercase tracking-wider text-[#FBBF24] leading-tight break-words">
            {positionTitle} | {displayOperatorName}
          </div>
          <div className="text-base sm:text-lg font-black uppercase tracking-wider text-[#f8fafc] leading-tight break-words">
            {displayMissionName}
          </div>
        </button>
      </div>

      {/* Right: Lean Consolidated Controls (Tool Select, Help, Switch Position, View Toggle, Activation Level, Settings) */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        {/* Compact Position Tool Selector + Borderless HelpTip */}
        <div className="inline-flex items-center gap-0.5">
          <select
            id="header-workflow-tool-select"
            aria-label={`Select ${positionTitle} tool`}
            title={`${positionTitle} Tool`}
            value={currentToolId}
            onChange={handleToolSelect}
            className="adaptive-control w-40 sm:w-44 px-2.5 py-1.5 rounded-lg border-0 bg-[#131B2F] hover:bg-[#1c2847] text-xs font-extrabold text-[#f8fafc] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          >
            {!recommendedModules.some((m) => m.id === currentToolId) && (
              <option value="">
                {isSettingsOpen ? 'Master Settings' : 'Position tool...'}
              </option>
            )}
            {recommendedModules.map((mod) => (
              <option key={mod.id} value={mod.id}>
                {mod.name}
              </option>
            ))}
          </select>

          <HelpTip
            floating
            iconSize={22}
            label="Position Tools"
            text={`Switch between recommended tools for ${positionTitle}, or open the left sidebar for all modules.`}
          />
        </div>

        {/* Icon-Only Switch Position Button */}
        <button
          type="button"
          onClick={onSwitchPosition}
          aria-label="Switch Position"
          title="Switch Position"
          className="adaptive-control inline-flex items-center justify-center p-2 rounded-lg border-0 bg-transparent hover:bg-[#162544] text-slate-200 hover:text-[#FBBF24] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
        >
          <ArrowLeftRight size={20} aria-hidden="true" />
        </button>

        {/* Consolidated Borderless Icon-Only Layout Mode Controls (Watch Officer Desk) */}
        {showWatchDeskLayoutControls && (
          <div
            role="group"
            aria-label="Watch Officer Desk Layout View"
            className="inline-flex items-center gap-0.5"
          >
            <button
              type="button"
              onClick={() => setLayoutMode('SPLIT')}
              aria-pressed={layoutMode === 'SPLIT'}
              aria-label="Side-by-Side Split View"
              title="Side-by-Side Split View (Default)"
              className={`adaptive-control inline-flex items-center justify-center p-2 rounded-lg border-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
                layoutMode === 'SPLIT'
                  ? 'bg-[#FBBF24] text-[#05070a]'
                  : 'bg-transparent text-slate-200 hover:bg-[#162544] hover:text-[#FBBF24]'
              }`}
            >
              <Columns2 size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('SIGNALS')}
              aria-pressed={layoutMode === 'SIGNALS'}
              aria-label="Focus Hazard Signals View"
              title="Expand Hazard Feeds & Watch Signals"
              className={`adaptive-control inline-flex items-center justify-center p-2 rounded-lg border-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
                layoutMode === 'SIGNALS'
                  ? 'bg-[#FBBF24] text-[#05070a]'
                  : 'bg-transparent text-slate-200 hover:bg-[#162544] hover:text-[#FBBF24]'
              }`}
            >
              <Radio size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('REPORT')}
              aria-pressed={layoutMode === 'REPORT'}
              aria-label="Focus REPORT BUILDER View"
              title="Expand REPORT BUILDER"
              className={`adaptive-control inline-flex items-center justify-center p-2 rounded-lg border-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
                layoutMode === 'REPORT'
                  ? 'bg-[#FBBF24] text-[#05070a]'
                  : 'bg-transparent text-slate-200 hover:bg-[#162544] hover:text-[#FBBF24]'
              }`}
            >
              <FileText size={19} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Borderless Activation Level Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActivationOpen((prev) => !prev)}
            aria-expanded={activationOpen}
            aria-controls="header-activation-popover"
            title={`${levelMeta.headerLabel}: ${levelMeta.summary}`}
            className={`adaptive-control inline-flex items-center gap-2 px-3 py-2 rounded-lg border-0 text-sm sm:text-base font-black uppercase tracking-wider cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${levelToneClass}`}
          >
            <Shield size={19} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{levelMeta.headerLabel}</span>
            <ChevronDown size={17} aria-hidden="true" />
          </button>

          {activationOpen && (
            <ActivationPosturePopover
              canEdit={canUpdateActivation}
              actorId={actorId}
              onClose={() => setActivationOpen(false)}
            />
          )}
        </div>

        {/* Exercise Mode Status Indicator (shown only during exercises for safety isolation) */}
        {isExerciseMode && (
          <div
            role="status"
            aria-label={`Exercise Mode active: ${exerciseName}`}
            title={`EXERCISE MODE: ${exerciseName}`}
            className="adaptive-control inline-flex items-center justify-center gap-1.5 rounded-lg border-0 px-3 py-2 bg-[#FBBF24] text-[#05070a] text-xs font-black uppercase tracking-wider"
          >
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{`EXERCISE: ${exerciseName}`}</span>
          </div>
        )}

        {/* Borderless Icon-Only Settings Gear */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-pressed={isSettingsOpen}
          aria-label="Open Master Settings"
          title="Settings"
          className={`adaptive-control inline-flex items-center justify-center p-2 rounded-lg border-0 transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
            isSettingsOpen
              ? 'bg-[#FBBF24] hover:bg-[#F59E0B] text-[#05070a]'
              : 'bg-transparent hover:bg-[#162544] text-[#FBBF24]'
          }`}
        >
          <Settings size={20} className={isSettingsOpen ? 'text-[#05070a]' : 'text-[#FBBF24]'} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};
