import React, { useState } from 'react';
import {
  Radio,
  ClipboardList,
  FileText,
  Package,
  DollarSign,
  ShieldCheck,
  Settings,
  CheckCircle2,
  ArrowRight,
  PlusCircle,
  AlertTriangle,
  Shield,
  Flame,
  Wrench,
  HeartHandshake,
  Network,
  Building2,
  Sun,
  Moon,
  ChevronDown,
  ChevronUp,
  Check,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  OPERATOR_POSITIONS,
  type OperatorPosition,
  type PositionId,
} from '../../context/PositionContext';
import { useTheme } from '../../context/ThemeContext';
import type { IncidentRecord } from '../../db/types';
import type { ModuleDefinition } from '../../registry/ModuleRegistry';
import { BrandAttributionFooter } from './BrandAttributionFooter';
import { HelpTip } from '../ui/HelpTip';
import { CEM_BRANDING } from '../../config/branding';

interface MissionPositionHubProps {
  operatorName: string;
  isExerciseMode: boolean;
  currentPosition: OperatorPosition | null;
  incidents: IncidentRecord[];
  activeIncident: IncidentRecord | undefined;
  recommendedModules: ModuleDefinition[];
  onSelectPosition: (pos: OperatorPosition) => void;
  onSelectIncident: (incidentId: string) => void;
  onCreateIncident: (name: string, nimsType: string) => void;
  onOpenModule: (module: ModuleDefinition) => void;
  onToggleExercise: (next: boolean) => void;
}

type HubSectionKey = 'position' | 'incident' | 'tools';

const POSITION_ICONS: Record<PositionId, React.ComponentType<{ size?: number; className?: string }>> = {
  'watch-officer': Radio,
  'duty-supervisor': UserCheck,
  'eoc-manager': ShieldCheck,
  operations: ClipboardList,
  planning: FileText,
  logistics: Package,
  finance: DollarSign,
  admin: Settings,
  'agency-liaison': Users,
  'police-esf13': Shield,
  'fire-esf4': Flame,
  'public-works-esf3': Wrench,
  'cert-volunteer': HeartHandshake,
  'esf-coordination': Network,
  'partner-liaison': Building2,
};

export const MissionPositionHub: React.FC<MissionPositionHubProps> = ({
  operatorName,
  isExerciseMode,
  currentPosition,
  incidents,
  activeIncident,
  recommendedModules,
  onSelectPosition,
  onSelectIncident,
  onCreateIncident,
  onOpenModule,
  onToggleExercise,
}) => {
  const { theme, toggleTheme } = useTheme();
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('Type 4');
  const [showNewForm, setShowNewForm] = useState(false);

  const selectedPos = currentPosition || OPERATOR_POSITIONS[0];
  const icsPositions = OPERATOR_POSITIONS.filter((p) => p.group === 'ICS_EOC');
  const disciplinePositions = OPERATOR_POSITIONS.filter((p) => p.group === 'DISCIPLINE_ESF');

  // Returning operators land directly on Step 3 (Quick Access to Tools) with Steps 1 & 2 collapsed.
  // First-time sign-in without a saved seat starts on Step 1.
  const [openSections, setOpenSections] = useState<Record<HubSectionKey, boolean>>(() => ({
    position: !currentPosition,
    incident: false,
    tools: Boolean(currentPosition),
  }));
  const [showDisciplineSeats, setShowDisciplineSeats] = useState<boolean>(
    () => selectedPos.group === 'DISCIPLINE_ESF'
  );
  const [showToolDescriptions, setShowToolDescriptions] = useState<boolean>(false);

  const toggleSection = (key: HubSectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChoosePosition = (pos: OperatorPosition) => {
    onSelectPosition(pos);
    // Keep flow calm: if user was doing initial setup, reveal Step 2 & Step 3 cleanly
    if (!currentPosition) {
      setOpenSections({ position: false, incident: true, tools: true });
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateIncident(newName.trim(), newType);
    setNewName('');
    setShowNewForm(false);
  };

  const SelectedPosIcon = POSITION_ICONS[selectedPos.id];
  const primaryTool = recommendedModules[0];

  return (
    <div className="min-h-[100dvh] bg-[#0B1120] text-[#f8fafc] flex flex-col">
      <div className="flex-1 p-4 sm:p-8 overflow-y-auto custom-scroll">
        <div className="max-w-4xl mx-auto space-y-4 cem-workspace-container">
          {/* Calm Top Header */}
          <header className="glass-card adaptive-card border-[#F59E0B]/35 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
                {CEM_BRANDING.organization}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#f8fafc]">
                Mission &amp; Position Hub
              </h1>
              <p className="text-sm text-slate-300">
                Signed in as <strong className="text-[#f8fafc]">{operatorName}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="eoc-button adaptive-control px-3 py-2 text-xs"
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <Sun size={15} className="text-[#FBBF24]" aria-hidden="true" />
                ) : (
                  <Moon size={15} aria-hidden="true" />
                )}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleExercise(!isExerciseMode)}
                aria-pressed={isExerciseMode}
                className={`adaptive-control inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                  isExerciseMode
                    ? 'bg-[#e0a905] text-[#08101f] border-[#08101f]'
                    : 'bg-emerald-950/90 text-emerald-200 border-emerald-600'
                }`}
              >
                {isExerciseMode ? (
                  <AlertTriangle size={14} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={14} aria-hidden="true" />
                )}
                <span>{isExerciseMode ? 'Exercise Mode' : 'Live Operations'}</span>
              </button>
            </div>
          </header>

          {/* STEP 1: POSITION (SHOW / HIDE) */}
          <section aria-labelledby="hub-step1-heading" className="glass-card overflow-visible">
            <div className="px-4 sm:px-5 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                id="hub-step1-heading"
                aria-expanded={openSections.position}
                aria-controls="hub-step1-panel"
                onClick={() => toggleSection('position')}
                className="flex-1 adaptive-control py-2 flex items-center justify-between gap-4 text-left bg-transparent border-0 cursor-pointer hover:opacity-90 transition-opacity min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FBBF24] shrink-0">
                    Step 1
                  </span>
                  <span className="text-base font-extrabold text-[#f8fafc] shrink-0">
                    Position
                  </span>
                  <span className="text-sm text-slate-300 truncate inline-flex items-center gap-1.5">
                    <span aria-hidden="true">·</span>
                    <SelectedPosIcon size={14} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                    <strong className="text-[#f8fafc] font-bold truncate">{selectedPos.title}</strong>
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0">
                  <span>{openSections.position ? 'Hide' : 'Change'}</span>
                  {openSections.position ? (
                    <ChevronUp size={16} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} aria-hidden="true" />
                  )}
                </span>
              </button>
              <HelpTip
                floating
                iconSize={20}
                label="Step 1 · Position"
                text="Choose your active ICS / EOC position or Discipline / ESF seat. Your selected seat tailors your recommended workspace tools and enforces role-appropriate permissions."
              />
            </div>

            {openSections.position && (
              <div id="hub-step1-panel" className="px-5 pb-5 pt-3 border-t border-[#243454] space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-300">
                    Core ICS / EOC Positions
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {icsPositions.map((pos) => {
                      const Icon = POSITION_ICONS[pos.id];
                      const isSelected = selectedPos.id === pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => handleChoosePosition(pos)}
                          aria-pressed={isSelected}
                          className={`adaptive-control px-3.5 py-3 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#162544] border-[#FBBF24] text-[#f8fafc]'
                              : 'bg-[#0d182e] border-[#273b61] hover:border-[#FBBF24]/70 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-[#f8fafc] truncate">
                                {pos.title}
                              </div>
                              <div className="text-xs text-slate-300 truncate">{pos.section}</div>
                            </div>
                          </div>
                          {isSelected && (
                            <Check size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Collapsible Discipline / ESF / Partner Seats */}
                <div className="pt-2 border-t border-[#243454]/80 space-y-2.5">
                  <button
                    type="button"
                    aria-expanded={showDisciplineSeats}
                    onClick={() => setShowDisciplineSeats((prev) => !prev)}
                    className="w-full adaptive-control px-4 py-2.5 rounded-lg bg-[#0d182e] hover:bg-[#162544] border border-[#355080] hover:border-[#FBBF24] flex items-center justify-between gap-2 text-sm font-extrabold text-[#FBBF24] transition-colors cursor-pointer"
                  >
                    <span>
                      {showDisciplineSeats
                        ? `Hide Discipline, ESF & Partner Seats (${disciplinePositions.length})`
                        : `Show Discipline, ESF & Partner Seats (${disciplinePositions.length})`}
                    </span>
                    {showDisciplineSeats ? (
                      <ChevronUp size={17} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={17} aria-hidden="true" />
                    )}
                  </button>

                  {showDisciplineSeats && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {disciplinePositions.map((pos) => {
                        const Icon = POSITION_ICONS[pos.id];
                        const isSelected = selectedPos.id === pos.id;
                        return (
                          <button
                            key={pos.id}
                            type="button"
                            onClick={() => handleChoosePosition(pos)}
                            aria-pressed={isSelected}
                            className={`adaptive-control px-3.5 py-3 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#162544] border-[#FBBF24] text-[#f8fafc]'
                                : 'bg-[#0d182e] border-[#273b61] hover:border-[#FBBF24]/70 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                              <div className="min-w-0">
                                <div className="text-sm font-extrabold text-[#f8fafc] truncate">
                                  {pos.title}
                                </div>
                                <div className="text-xs text-slate-300 truncate">
                                  {pos.esfCode || pos.section}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <Check size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* STEP 2: ASSIGNMENT OR INCIDENT (SHOW / HIDE) */}
          <section aria-labelledby="hub-step2-heading" className="glass-card overflow-visible">
            <div className="px-4 sm:px-5 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                id="hub-step2-heading"
                aria-expanded={openSections.incident}
                aria-controls="hub-step2-panel"
                onClick={() => toggleSection('incident')}
                className="flex-1 adaptive-control py-2 flex items-center justify-between gap-4 text-left bg-transparent border-0 cursor-pointer hover:opacity-90 transition-opacity min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FBBF24] shrink-0">
                    Step 2
                  </span>
                  <span className="text-base font-extrabold text-[#f8fafc] shrink-0">
                    Assignment / Incident
                  </span>
                  <span className="text-sm text-slate-300 truncate">
                    ·{' '}
                    <strong className="text-[#f8fafc] font-bold">
                      {activeIncident ? activeIncident.name : 'Select an incident'}
                    </strong>
                    {activeIncident && (
                      <span className="text-xs text-slate-300 ml-1.5">
                        ({activeIncident.incident_number})
                      </span>
                    )}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0">
                  <span>{openSections.incident ? 'Hide' : 'Change'}</span>
                  {openSections.incident ? (
                    <ChevronUp size={16} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} aria-hidden="true" />
                  )}
                </span>
              </button>
              <HelpTip
                floating
                iconSize={20}
                label="Step 2 · Assignment / Incident"
                text="Select the active mission or incident you are supporting, or start a new one. All logs, reports, worker hours, and costs attach to the selected incident—and stay isolated when Exercise Mode is active."
              />
            </div>

            {openSections.incident && (
              <div id="hub-step2-panel" className="px-5 pb-5 pt-2 border-t border-[#243454] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-300">
                    {isExerciseMode ? 'Exercise Drills' : 'Active Live Incidents'} ({incidents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewForm((prev) => !prev)}
                    className="eoc-button adaptive-control px-3 py-1.5 text-xs"
                  >
                    <PlusCircle size={14} aria-hidden="true" />
                    <span>{showNewForm ? 'Cancel' : 'New Incident'}</span>
                  </button>
                </div>

                {showNewForm && (
                  <form
                    onSubmit={handleCreate}
                    className="p-3.5 rounded-lg bg-[#0d182e] border border-[#2e4570] flex flex-wrap items-end gap-3"
                  >
                    <div className="flex-1 min-w-[14rem] space-y-1">
                      <label htmlFor="hub-new-mission" className="block text-xs font-bold text-slate-100">
                        Mission or Incident Name
                      </label>
                      <input
                        id="hub-new-mission"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="e.g., Coastal Windstorm Watch — OP-1"
                        className="eoc-input adaptive-control"
                      />
                    </div>
                    <div className="w-32 space-y-1">
                      <label htmlFor="hub-new-type" className="block text-xs font-bold text-slate-100">
                        NIMS Type
                      </label>
                      <select
                        id="hub-new-type"
                        value={newType}
                        onChange={(e) => setNewType(e.target.value)}
                        className="eoc-input adaptive-control"
                      >
                        <option value="Type 5">Type 5</option>
                        <option value="Type 4">Type 4</option>
                        <option value="Type 3">Type 3</option>
                        <option value="Type 2">Type 2</option>
                        <option value="Type 1">Type 1</option>
                      </select>
                    </div>
                    <button type="submit" className="eoc-button-primary adaptive-control">
                      Create &amp; Select
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {incidents.map((inc) => {
                    const isCurrent = activeIncident?.id === inc.id;
                    return (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => onSelectIncident(inc.id)}
                        aria-pressed={isCurrent}
                        className={`adaptive-control px-3.5 py-3 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#162544] border-[#FBBF24]'
                            : 'bg-[#0d182e] border-[#273b61] hover:border-[#5b7bb5]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-[#f8fafc] truncate">
                            {inc.name}
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5">
                            {inc.incident_number} · {inc.nims_type}
                          </div>
                        </div>
                        {isCurrent && (
                          <Check size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* STEP 3: QUICK ACCESS TO TOOLS (SHOW / HIDE) */}
          <section aria-labelledby="hub-step3-heading" className="glass-card overflow-visible">
            <div className="px-4 sm:px-5 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                id="hub-step3-heading"
                aria-expanded={openSections.tools}
                aria-controls="hub-step3-panel"
                onClick={() => toggleSection('tools')}
                className="flex-1 adaptive-control py-2 flex items-center justify-between gap-4 text-left bg-transparent border-0 cursor-pointer hover:opacity-90 transition-opacity min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FBBF24] shrink-0">
                    Step 3
                  </span>
                  <span className="text-base font-extrabold text-[#f8fafc] shrink-0">
                    Quick Access to Tools
                  </span>
                  <span className="text-sm text-slate-300 truncate">
                    · {selectedPos.title} ({recommendedModules.length})
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 shrink-0">
                  <span>{openSections.tools ? 'Hide' : 'Show'}</span>
                  {openSections.tools ? (
                    <ChevronUp size={16} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} aria-hidden="true" />
                  )}
                </span>
              </button>
              <HelpTip
                floating
                iconSize={20}
                label="Step 3 · Quick Access to Tools"
                text="Jump directly into the workspace tools recommended for your selected position. You can switch tools anytime from the top bar or sidebar."
              />
            </div>

            {openSections.tools && (
              <div id="hub-step3-panel" className="px-5 pb-5 pt-2 border-t border-[#243454] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {primaryTool && (
                    <button
                      type="button"
                      onClick={() => onOpenModule(primaryTool)}
                      className="eoc-button-primary adaptive-control px-5 py-2.5 text-sm"
                    >
                      <span>Open {primaryTool.name}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    aria-pressed={showToolDescriptions}
                    onClick={() => setShowToolDescriptions((prev) => !prev)}
                    className="text-xs font-bold text-slate-300 hover:text-[#FBBF24] bg-transparent border-0 p-1 cursor-pointer"
                  >
                    {showToolDescriptions ? 'Hide tool descriptions' : 'Show tool descriptions'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {recommendedModules.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => onOpenModule(mod)}
                        className="adaptive-control px-3.5 py-3 rounded-lg bg-[#0d182e] hover:bg-[#162544] border border-[#273b61] hover:border-[#FBBF24] text-left flex flex-col justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[#f8fafc] min-w-0">
                            <Icon size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                            <span className="truncate">{mod.name}</span>
                          </span>
                          <ArrowRight size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                        </div>
                        {showToolDescriptions && (
                          <p className="text-xs text-slate-300 leading-relaxed">{mod.description}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
      <BrandAttributionFooter />
    </div>
  );
};
