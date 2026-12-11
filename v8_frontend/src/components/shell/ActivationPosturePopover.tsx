import React from 'react';
import { CheckSquare, Square, Shield, Layers, X } from 'lucide-react';
import {
  ACTIVATION_LEVELS,
  ACTIVATION_PHASES,
  useActivation,
} from '../../context/ActivationContext';

interface ActivationPosturePopoverProps {
  canEdit: boolean;
  actorId: string;
  onClose: () => void;
}

export const ActivationPosturePopover: React.FC<ActivationPosturePopoverProps> = ({
  canEdit,
  actorId,
  onClose,
}) => {
  const {
    activationLevel,
    activationPhase,
    phaseMeta,
    completedChecklistKeys,
    updatedAt,
    updatedBy,
    setActivationLevel,
    setActivationPhase,
    toggleChecklistItem,
  } = useActivation();

  return (
    <div
      id="header-activation-popover"
      role="dialog"
      aria-label="EOC Activation Level and Activation Phase Controls"
      className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[min(92vw,38rem)] glass-card p-4 space-y-4 shadow-2xl border border-[#F59E0B]/50 z-50"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#273b61] pb-2.5">
        <div>
          <h2 className="text-sm font-extrabold text-[#FBBF24]">
            EOC Activation Level &amp; Activation Phase
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Last updated {new Date(updatedAt).toLocaleTimeString()} by {updatedBy}
            {!canEdit && ' · Read-only for your current access level'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close activation posture panel"
          className="eoc-button adaptive-control px-2 py-1 text-xs"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      {/* Activation Levels (4 -> 1) */}
      <section aria-labelledby="act-level-heading" className="space-y-2">
        <h3 id="act-level-heading" className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24] flex items-center gap-1.5">
          <Shield size={14} aria-hidden="true" />
          <span>Activation Level (Resource Posture)</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ACTIVATION_LEVELS.map((lvl) => {
            const active = activationLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!canEdit}
                onClick={() => setActivationLevel(lvl.id, actorId)}
                aria-pressed={active}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                } ${
                  active
                    ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                    : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
                }`}
              >
                <div className="text-xs font-extrabold uppercase tracking-wide">{lvl.headerLabel}</div>
                <div className={`text-xs mt-0.5 leading-snug ${active ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                  {lvl.summary}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Activation Phases (1 -> 3) */}
      <section aria-labelledby="act-phase-heading" className="space-y-2">
        <h3 id="act-phase-heading" className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24] flex items-center gap-1.5">
          <Layers size={14} aria-hidden="true" />
          <span>Activation Phase (Facility &amp; Team Stand-Up Steps)</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {ACTIVATION_PHASES.map((ph) => {
            const active = activationPhase === ph.id;
            return (
              <button
                key={ph.id}
                type="button"
                disabled={!canEdit}
                onClick={() => setActivationPhase(ph.id, actorId)}
                aria-pressed={active}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'
                } ${
                  active
                    ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                    : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
                }`}
              >
                <div className="text-xs font-extrabold">{ph.shortLabel}</div>
                <div className={`text-[11px] mt-0.5 leading-snug ${active ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                  {ph.summary}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Phase Interactive Checklist */}
        <div className="p-3 rounded-lg bg-[#0d182e] border border-[#2c3e66] space-y-2">
          <div className="text-xs font-extrabold text-[#FBBF24]">{phaseMeta.title} — Readiness Checklist</div>
          <ul className="space-y-1.5">
            {phaseMeta.checklist.map((item, idx) => {
              const key = `${phaseMeta.id}:${idx}`;
              const checked = completedChecklistKeys.includes(key);
              return (
                <li key={key}>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggleChecklistItem(key, actorId)}
                    aria-pressed={checked}
                    className={`w-full text-left flex items-start gap-2 text-xs py-1 rounded ${
                      canEdit ? 'cursor-pointer hover:text-[#FBBF24]' : 'cursor-not-allowed opacity-80'
                    } ${checked ? 'text-emerald-300 line-through' : 'text-slate-100'}`}
                  >
                    {checked ? (
                      <CheckSquare size={15} className="shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Square size={15} className="shrink-0 mt-0.5 text-[#FBBF24]" aria-hidden="true" />
                    )}
                    <span>{item}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
};
