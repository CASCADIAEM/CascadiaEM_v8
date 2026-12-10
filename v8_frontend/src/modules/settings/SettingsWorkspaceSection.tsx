import React from 'react';
import { Layers, ShieldAlert, Wrench } from 'lucide-react';
import { EOC_MODULE_REGISTRY } from '../../registry/ModuleRegistry';

interface SettingsWorkspaceSectionProps {
  activeModuleIds: string[];
  onToggleModuleId: (id: string) => void;
  isAdminMode: boolean;
  canManageWorkspace: boolean;
  onToggleAdminEditor: () => void;
}

export const SettingsWorkspaceSection: React.FC<SettingsWorkspaceSectionProps> = ({
  activeModuleIds,
  onToggleModuleId,
  isAdminMode,
  canManageWorkspace,
  onToggleAdminEditor,
}) => {
  return (
    <section
      id="settings-workspace"
      aria-labelledby="settings-workspace-heading"
      className="glass-card adaptive-card space-y-5"
    >
      <div className="border-b border-[#243454] pb-3">
        <h2 id="settings-workspace-heading" className="text-xl font-extrabold text-[#FBBF24] flex items-center gap-2">
          <Layers size={20} aria-hidden="true" />
          <span>3. Sidebar Tools &amp; Optional Modules</span>
        </h2>
        <p className="text-sm text-slate-200 mt-1">
          Turn individual operational modules on or off in the navigation sidebar so your jurisdiction only sees the tools it actively uses.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {EOC_MODULE_REGISTRY.filter((m) => m.id !== 'master-settings').map((mod) => {
          const active = activeModuleIds.includes(mod.id);
          const Icon = mod.icon;
          return (
            <label
              key={mod.id}
              className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0b0f19] border-[#F59E0B]/55 text-[#f8fafc]'
                  : 'bg-[#0b0f19]/60 border-[#243454] text-slate-300'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Icon size={18} className={`shrink-0 mt-0.5 ${active ? 'text-[#FBBF24]' : 'text-slate-400'}`} aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold">{mod.name}</div>
                  <div className="text-xs text-slate-300 mt-0.5 leading-snug">{mod.description}</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={active}
                onChange={() => onToggleModuleId(mod.id)}
                className="mt-1 h-5 w-5 accent-[#FBBF24] shrink-0 cursor-pointer"
              />
            </label>
          );
        })}
      </div>

      {/* Admin Layout Customization Toggle */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h3 className="text-base font-extrabold text-[#f8fafc] flex items-center gap-2">
            <Wrench size={17} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Field Label Customization Mode (Administration Only)</span>
          </h3>
          <p className="text-sm text-slate-300">
            Allows agency administrators to customize dropdown options and form labels in place. Leave off during normal EOC operations.
          </p>
        </div>

        {canManageWorkspace ? (
          <button
            type="button"
            onClick={onToggleAdminEditor}
            aria-pressed={isAdminMode}
            className={isAdminMode ? 'eoc-button-primary adaptive-control' : 'eoc-button adaptive-control'}
          >
            <span>{isAdminMode ? 'Disable Label Editor' : 'Enable Label Editor'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 px-3 py-2 rounded-lg bg-amber-950/60 border border-[#F59E0B]/50">
            <ShieldAlert size={15} aria-hidden="true" />
            <span>Admin Role Required</span>
          </span>
        )}
      </div>
    </section>
  );
};
