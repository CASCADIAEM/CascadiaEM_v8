import React from 'react';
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
  Shield,
  Flame,
  Wrench,
  HeartHandshake,
  Network,
  Building2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  OPERATOR_POSITIONS,
  type OperatorPosition,
  type PositionId,
} from '../../context/PositionContext';

interface PositionSelectionScreenProps {
  operatorName: string;
  currentPositionId?: PositionId | null;
  onSelectPosition: (pos: OperatorPosition) => void;
  onCancel?: () => void;
}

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

export const PositionSelectionScreen: React.FC<PositionSelectionScreenProps> = ({
  operatorName,
  currentPositionId,
  onSelectPosition,
  onCancel,
}) => {
  return (
    <div className="min-h-[100dvh] bg-[#0b1426] text-[#f1f5f9] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl space-y-6 cem-workspace-container">
        {/* Stepper: Who -> What -> Mission Tools */}
        <nav aria-label="Onboarding progress" className="glass-card px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <ol className="flex flex-wrap items-center gap-4 text-sm font-bold">
            <li className="inline-flex items-center gap-1.5 text-emerald-300">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>1. Who: Signed in ({operatorName})</span>
            </li>
            <li aria-hidden="true" className="text-slate-500">→</li>
            <li aria-current="step" className="inline-flex items-center gap-1.5 text-[#e0a905]">
              <span>2. What: Choose Your Position</span>
            </li>
            <li aria-hidden="true" className="text-slate-500">→</li>
            <li className="text-slate-400">3. Mission Workspace</li>
          </ol>

          {onCancel && currentPositionId && (
            <button type="button" onClick={onCancel} className="eoc-button adaptive-control">
              Return to Current Workspace
            </button>
          )}
        </nav>

        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold text-[#f1f5f9]">
            Select Your Emergency Operations Position
          </h1>
          <p className="text-base text-slate-200 max-w-3xl">
            Choose the role you are filling for this shift. Your workspace will open directly to the primary tools for that position, and you can switch positions at any time.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {OPERATOR_POSITIONS.map((pos) => {
            const Icon = POSITION_ICONS[pos.id];
            const isSelected = currentPositionId === pos.id;
            return (
              <button
                key={pos.id}
                type="button"
                onClick={() => onSelectPosition(pos)}
                className={`glass-card adaptive-card text-left flex flex-col justify-between gap-4 transition-all hover:border-[#e0a905] hover:bg-[#162544] cursor-pointer ${
                  isSelected ? 'glass-card-glow' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center h-11 w-11 rounded-xl bg-[#162544] border border-[#355080] text-[#e0a905]">
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wide px-2.5 py-1 rounded-full bg-[#0d182e] border border-[#2e4570] text-slate-200">
                      {pos.section}
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-[#f1f5f9]">{pos.title}</h2>
                  <p className="text-sm text-slate-200 leading-relaxed">{pos.summary}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#273b61] text-sm font-bold text-[#e0a905]">
                  <span>{isSelected ? 'Currently Active' : `Open ${pos.title} Tools`}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
