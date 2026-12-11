import React from 'react';
import { Settings, Server, ShieldAlert } from 'lucide-react';
import { SettingsDisplaySection } from './SettingsDisplaySection';
import { SettingsOperationsSection } from './SettingsOperationsSection';
import { SettingsWorkspaceSection } from './SettingsWorkspaceSection';
import { SettingsWorkspaceGoogleSection } from './SettingsWorkspaceGoogleSection';
import { SettingsBrandingSection } from './SettingsBrandingSection';
import { ApplianceControlView } from '../applianceControl/ApplianceControlView';
import { useTriageSettings } from '../watchOfficer/signalTriageEngine';

export interface MasterSettingsViewProps {
  isOnline: boolean;
  syncStatus: 'LOCAL_ONLY' | 'SYNCED' | 'SYNCING';
  operatorName: string;
  roleLabel: string;
  positionTitle: string;
  missionName: string;
  systemTime: string;
  isBreakGlass: boolean;
  activeModuleIds: string[];
  isAdminMode: boolean;
  canManageWorkspace: boolean;
  onToggleExercise: (next: boolean, exerciseTitle?: string) => void;
  onToggleModuleId: (id: string) => void;
  onToggleAdminEditor: () => void;
  onGoHome: () => void;
  onLogout: () => void;
}

export const MasterSettingsView: React.FC<MasterSettingsViewProps> = ({
  isOnline,
  syncStatus,
  operatorName,
  roleLabel,
  positionTitle,
  missionName,
  systemTime,
  isBreakGlass,
  activeModuleIds,
  isAdminMode,
  canManageWorkspace,
  onToggleExercise,
  onToggleModuleId,
  onToggleAdminEditor,
  onGoHome,
  onLogout,
}) => {
  const { settings: triageSettings, updateSettings: updateTriageSettings } = useTriageSettings();

  return (
    <div className="cem-workspace-container max-w-6xl mx-auto space-y-6 pb-8">
      <header className="glass-card adaptive-card border-[#F59E0B]/40 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#f8fafc] flex items-center gap-2.5">
            <Settings size={26} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Master Settings</span>
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Configure display readability, tablet touch ergonomics, Live vs. Exercise Mode, sidebar modules, and local system backups in one place—keeping your live operational screens calm and focused.
          </p>
        </div>

        <nav aria-label="Jump to Master Settings section" className="flex flex-wrap gap-2">
          <a href="#settings-display" className="eoc-button adaptive-control text-sm no-underline">
            1. Display &amp; Tablet
          </a>
          <a href="#settings-operations" className="eoc-button adaptive-control text-sm no-underline">
            2. Operations &amp; Session
          </a>
          <a href="#settings-workspace" className="eoc-button adaptive-control text-sm no-underline">
            3. Sidebar Modules
          </a>
          <a href="#settings-system" className="eoc-button adaptive-control text-sm no-underline">
            4. Local System &amp; Backups
          </a>
          <a href="#settings-google-workspace" className="eoc-button adaptive-control text-sm no-underline">
            5. Google Workspace
          </a>
          <a href="#settings-triage" className="eoc-button adaptive-control text-sm no-underline">
            6. Hazard Triage Defaults
          </a>
          <a href="#settings-branding" className="eoc-button adaptive-control text-sm no-underline">
            7. Client Branding
          </a>
        </nav>
      </header>

      <SettingsDisplaySection />

      <SettingsOperationsSection
        isOnline={isOnline}
        syncStatus={syncStatus}
        operatorName={operatorName}
        roleLabel={roleLabel}
        positionTitle={positionTitle}
        missionName={missionName}
        systemTime={systemTime}
        isBreakGlass={isBreakGlass}
        onToggleExercise={onToggleExercise}
        onGoHome={onGoHome}
        onLogout={onLogout}
      />

      <SettingsWorkspaceSection
        activeModuleIds={activeModuleIds}
        onToggleModuleId={onToggleModuleId}
        isAdminMode={isAdminMode}
        canManageWorkspace={canManageWorkspace}
        onToggleAdminEditor={onToggleAdminEditor}
      />

      <section
        id="settings-system"
        aria-labelledby="settings-system-heading"
        className="space-y-3"
      >
        <div className="glass-card adaptive-card border-[#F59E0B]/35">
          <h2 id="settings-system-heading" className="text-xl font-extrabold text-[#FBBF24] flex items-center gap-2">
            <Server size={20} aria-hidden="true" />
            <span>4. Data Feeds, Local System &amp; Backup Controls</span>
          </h2>
          <p className="text-sm text-slate-200 mt-1">
            Check local server health, run encrypted NVMe database backups before shift changes, and toggle optional off-grid field add-ons (MeshCore radio bridge and Nomad offline archive).
          </p>
        </div>

        <ApplianceControlView />
      </section>

      <SettingsWorkspaceGoogleSection />

      <section
        id="settings-triage"
        aria-labelledby="settings-triage-heading"
        className="glass-card adaptive-card space-y-5"
      >
        <div className="border-b border-[#243454] pb-3">
          <h2 id="settings-triage-heading" className="text-xl font-extrabold text-[#FBBF24] flex items-center gap-2">
            <ShieldAlert size={20} aria-hidden="true" />
            <span>6. Hazard Signal Triage &amp; Vulnerability Defaults</span>
          </h2>
          <p className="text-sm text-slate-200 mt-1">
            Configure default client vulnerability checks and immediate life-safety alert styling. Changes synchronize immediately with the Watch Officer Desk signal queue.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="adaptive-control p-4 rounded-xl bg-[#0b0f19] border border-[#2c3e66] hover:border-[#FBBF24] flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={triageSettings.tribalClientReview}
              onChange={(e) => updateTriageSettings({ tribalClientReview: e.target.checked })}
              className="h-5 w-5 mt-0.5 shrink-0 accent-[#FBBF24]"
            />
            <span className="space-y-1">
              <span className="block text-sm font-extrabold text-[#f8fafc]">
                Tribal Client Older-Dwelling Review
              </span>
              <span className="block text-xs text-slate-300 leading-relaxed">
                Automatically flags moderate or localized Puget Sound signals so Watch Officers verify no structural, foundation, chimney, or utility impacts on older dwellings or older construction standards.
              </span>
            </span>
          </label>

          <label className="adaptive-control p-4 rounded-xl bg-[#0b0f19] border border-[#2c3e66] hover:border-[#FBBF24] flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={triageSettings.urmDistrictReview}
              onChange={(e) => updateTriageSettings({ urmDistrictReview: e.target.checked })}
              className="h-5 w-5 mt-0.5 shrink-0 accent-[#FBBF24]"
            />
            <span className="space-y-1">
              <span className="block text-sm font-extrabold text-[#f8fafc]">
                Older Urban URM Collapse-Risk Review
              </span>
              <span className="block text-xs text-slate-300 leading-relaxed">
                Flags events affecting historic urban districts with unreinforced masonry (URM) buildings (such as Pioneer Square, Tacoma, Everett, or Olympia) for structural safety inspection.
              </span>
            </span>
          </label>

          <label className="adaptive-control p-4 rounded-xl bg-[#0b0f19] border border-[#2c3e66] hover:border-[#FBBF24] flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={triageSettings.lifeSafetyPulseEnabled}
              onChange={(e) => updateTriageSettings({ lifeSafetyPulseEnabled: e.target.checked })}
              className="h-5 w-5 mt-0.5 shrink-0 accent-[#FBBF24]"
            />
            <span className="space-y-1">
              <span className="block text-sm font-extrabold text-[#f8fafc]">
                Immediate Life-Safety Visual Pulse
              </span>
              <span className="block text-xs text-slate-300 leading-relaxed">
                Applies a subtle border pulse exclusively to verified immediate life-safety conditions (such as Tsunami Warnings, Lahar Warnings, or M5.0+ earthquakes). Automatically disabled when your device prefers reduced motion.
              </span>
            </span>
          </label>
        </div>
      </section>

      <SettingsBrandingSection />
    </div>
  );
};
