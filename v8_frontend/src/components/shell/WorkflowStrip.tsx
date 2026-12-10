import React from 'react';
import { ArrowLeftRight, Compass } from 'lucide-react';
import type { OperatorPosition } from '../../context/PositionContext';
import type { ModuleDefinition } from '../../registry/ModuleRegistry';
import { HelpTip } from '../ui/HelpTip';

interface WorkflowStripProps {
  position: OperatorPosition;
  activeModuleId: string | undefined;
  isSettingsOpen: boolean;
  recommendedModules: ModuleDefinition[];
  onSelectModule: (module: ModuleDefinition) => void;
  onSwitchPosition: () => void;
}

export const WorkflowStrip: React.FC<WorkflowStripProps> = ({
  position,
  activeModuleId,
  isSettingsOpen,
  recommendedModules,
  onSelectModule,
  onSwitchPosition,
}) => {
  const currentId = !isSettingsOpen && activeModuleId ? activeModuleId : '';

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = recommendedModules.find((m) => m.id === e.target.value);
    if (found) {
      onSelectModule(found);
    }
  };

  return (
    <div
      role="region"
      aria-label={`${position.title} Prescribed Tools`}
      className="print:hidden bg-[#0d182e] border-b border-[#273b61] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
        <label
          htmlFor="workflow-tool-select"
          className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#FBBF24] shrink-0"
        >
          <Compass size={16} aria-hidden="true" />
          <span>{position.title} Tool:</span>
        </label>

        <select
          id="workflow-tool-select"
          aria-label={`Select ${position.title} tool`}
          value={currentId}
          onChange={handleSelectChange}
          className="eoc-input adaptive-control w-full sm:w-auto sm:min-w-[18rem] max-w-md py-2 text-sm font-bold"
        >
          {!recommendedModules.some((m) => m.id === currentId) && (
            <option value="">
              {isSettingsOpen ? 'Master Settings (Active)' : 'Choose a position tool...'}
            </option>
          )}
          {recommendedModules.map((mod) => (
            <option key={mod.id} value={mod.id}>
              {mod.name}
            </option>
          ))}
        </select>

        <HelpTip
          label="Position Tools"
          text={`This pull-down lists the recommended tools for ${position.title}. Tap any tool to switch views immediately, or open the left sidebar for all modules.`}
        />
      </div>

      <button
        type="button"
        onClick={onSwitchPosition}
        className="adaptive-control px-3.5 py-2 rounded-lg bg-transparent hover:bg-[#162544] border border-[#2e4570] text-sm font-bold text-slate-100 inline-flex items-center gap-2 cursor-pointer shrink-0"
      >
        <ArrowLeftRight size={15} aria-hidden="true" />
        <span>Switch Position</span>
      </button>
    </div>
  );
};
