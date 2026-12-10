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

const POSITION_ICONS: Record<PositionId, React.ComponentType<{ size?: number; className?: string }>> = {
  'watch-officer': Radio,
  operations: ClipboardList,
  planning: FileText,
  logistics: Package,
  finance: DollarSign,
  'duty-supervisor': ShieldCheck,
  administration: Settings,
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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateIncident(newName.trim(), newType);
    setNewName('');
    setShowNewForm(false);
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B1120] text-[#f8fafc] flex flex-col">
      <div className="flex-1 p-4 sm:p-8 overflow-y-auto custom-scroll">
        <div className="max-w-6xl mx-auto space-y-6 cem-workspace-container">
          {/* Top Hub Header */}
          <header className="glass-card adaptive-card border-[#F59E0B]/40 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-14 w-14 rounded-xl bg-[#0b0f19] border border-[#F59E0B]/50 flex items-center justify-center p-1.5 shrink-0">
                <img
                  src={CEM_BRANDING.logoPath}
                  alt="Cascadia Emergency Management, LLC Seal"
                  className="h-full w-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
                  {CEM_BRANDING.organization}
                </div>
                <h1 className="text-2xl font-extrabold text-[#f8fafc]">
                  Mission &amp; Position Home Hub
                </h1>
                <p className="text-sm text-slate-200">
                  Signed in as <strong>{operatorName}</strong> · Choose your position, active mission, and tools below.
                </p>
              </div>
            </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="eoc-button adaptive-control px-3 py-2 text-xs"
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={15} className="text-[#FBBF24]" aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleExercise(!isExerciseMode)}
              aria-pressed={isExerciseMode}
              className={`adaptive-control inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                isExerciseMode
                  ? 'bg-[#e0a905] text-[#08101f] border-[#08101f]'
                  : 'bg-emerald-950/90 text-emerald-200 border-emerald-600'
              }`}
            >
              {isExerciseMode ? <AlertTriangle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
              <span>{isExerciseMode ? 'Exercise Mode Active · Switch to Live' : 'Live Operations · Switch to Exercise'}</span>
            </button>
          </div>
        </header>

        {/* Step 1: Who You Are & Position / Seat */}
        <section aria-labelledby="hub-step1-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="hub-step1-heading" className="text-lg font-extrabold text-[#e0a905]">
              1. Who You Are — Choose Your Position / Seat
            </h2>
            <span className="text-xs font-bold text-slate-300">Active: {selectedPos.title} ({selectedPos.icsRole})</span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300">
              ICS / EOC Core Positions
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {icsPositions.map((pos) => {
                const Icon = POSITION_ICONS[pos.id];
                const isSelected = selectedPos.id === pos.id;
                return (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => onSelectPosition(pos)}
                    aria-pressed={isSelected}
                    className={`glass-card p-4 text-left flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                      isSelected ? 'glass-card-glow bg-[#162544]' : 'hover:border-[#e0a905]/70 hover:bg-[#13203b]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-[#0d182e] border border-[#355080] text-[#e0a905]">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        {isSelected && (
                          <span className="text-xs font-extrabold text-[#e0a905]">Selected</span>
                        )}
                      </div>
                      <h3 className="text-base font-extrabold text-[#f1f5f9]">{pos.title}</h3>
                      <p className="text-xs text-slate-200 leading-relaxed">{pos.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wide text-slate-300">
              Discipline, ESF &amp; Partner Agency Seats
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {disciplinePositions.map((pos) => {
                const Icon = POSITION_ICONS[pos.id];
                const isSelected = selectedPos.id === pos.id;
                return (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => onSelectPosition(pos)}
                    aria-pressed={isSelected}
                    className={`glass-card p-4 text-left flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                      isSelected ? 'glass-card-glow bg-[#162544]' : 'hover:border-[#e0a905]/70 hover:bg-[#13203b]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-[#0d182e] border border-[#355080] text-[#e0a905]">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        <span className="text-xs font-extrabold text-[#FBBF24]">
                          {isSelected ? 'Selected' : pos.esfCode || pos.section}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-[#f1f5f9]">{pos.title}</h3>
                      <p className="text-xs text-slate-200 leading-relaxed">{pos.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Step 2: What Mission You Are Working */}
        <section aria-labelledby="hub-step2-heading" className="glass-card adaptive-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="hub-step2-heading" className="text-lg font-extrabold text-[#e0a905]">
              2. What Mission You Are Working ({isExerciseMode ? 'Exercise Drills' : 'Live Incidents'})
            </h2>
            <button
              type="button"
              onClick={() => setShowNewForm((prev) => !prev)}
              className="eoc-button adaptive-control text-xs"
            >
              <PlusCircle size={15} aria-hidden="true" />
              <span>{showNewForm ? 'Cancel' : 'Start New Mission / Incident'}</span>
            </button>
          </div>

          {showNewForm && (
            <form onSubmit={handleCreate} className="p-4 rounded-lg bg-[#0d182e] border border-[#2e4570] flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[14rem] space-y-1">
                <label htmlFor="hub-new-mission" className="block text-xs font-bold text-slate-100">
                  Mission or Incident Name
                </label>
                <input
                  id="hub-new-mission"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Coastal Windstorm Watch — Operational Period 1"
                  className="eoc-input adaptive-control"
                />
              </div>
              <div className="w-36 space-y-1">
                <label htmlFor="hub-new-type" className="block text-xs font-bold text-slate-100">
                  NIMS Complexity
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incidents.map((inc) => {
              const isCurrent = activeIncident?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => onSelectIncident(inc.id)}
                  aria-pressed={isCurrent}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#162544] border-[#e0a905]'
                      : 'bg-[#0d182e] border-[#273b61] hover:border-[#5b7bb5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-300">
                    <span>{inc.incident_number} · {inc.nims_type}</span>
                    <span className={isCurrent ? 'text-[#e0a905]' : 'text-emerald-300'}>
                      {isCurrent ? 'Active Mission' : inc.status}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-[#f1f5f9] mt-1">{inc.name}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 3: Prescripted Tools for Selected Position */}
        <section aria-labelledby="hub-step3-heading" className="glass-card adaptive-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="hub-step3-heading" className="text-lg font-extrabold text-[#e0a905]">
                3. {selectedPos.title} Workspace Tools
              </h2>
              <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-200" role="list">
                {selectedPos.focusAreas.map((area) => (
                  <li key={area} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </div>

            {recommendedModules[0] && (
              <button
                type="button"
                onClick={() => onOpenModule(recommendedModules[0])}
                className="eoc-button-primary adaptive-control px-5 py-2.5 text-sm"
              >
                <span>Open {selectedPos.title} Desk</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recommendedModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onOpenModule(mod)}
                  className="p-4 rounded-lg bg-[#0d182e] hover:bg-[#162544] border border-[#2e4570] hover:border-[#e0a905] text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 text-[#e0a905] font-extrabold text-sm">
                      <Icon size={17} aria-hidden="true" />
                      <span>{mod.name}</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{mod.description}</p>
                  </div>
                  <span className="text-xs font-bold text-[#e0a905] inline-flex items-center gap-1">
                    <span>Open Tool</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      </div>
      <BrandAttributionFooter />
    </div>
  );
};
