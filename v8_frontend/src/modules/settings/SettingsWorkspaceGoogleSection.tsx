import React, { useState } from 'react';
import {
  Cloud,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Mail,
  MessageSquare,
  Calendar,
  FileText,
} from 'lucide-react';
import {
  useGoogleWorkspaceConfig,
  type LockedDocTemplateKind,
} from '../../services/googleWorkspace/workspaceConfigStore';
import { testGoogleWorkspaceConnection } from '../../services/googleWorkspace/workspaceConnectorClient';

const TEMPLATE_LABELS: { kind: LockedDocTemplateKind; label: string; guidance: string }[] = [
  {
    kind: 'SPOT_REPORT',
    label: 'Spot Report Master Template Doc ID',
    guidance: 'Duplicated for rapid single-event Watch Center Spot Reports.',
  },
  {
    kind: 'SENIOR_BRIEFING',
    label: 'Senior / Leadership Briefing Template Doc ID',
    guidance: 'Duplicated for executive summaries sent to leadership.',
  },
  {
    kind: 'INCIDENT_REPORT',
    label: 'Incident Report Master Template Doc ID',
    guidance: 'Duplicated when an event upgrades to a sustained incident activation.',
  },
  {
    kind: 'EXECUTIVE_SITREP',
    label: 'Executive Situation Report Template Doc ID',
    guidance: 'Duplicated for full 8-Lifeline Situation Reports.',
  },
  {
    kind: 'IAP_BASE',
    label: 'IAP Base Master Template Doc ID',
    guidance: 'Duplicated to seed an Incident Action Plan for the next operational period.',
  },
];

export const SettingsWorkspaceGoogleSection: React.FC = () => {
  const { config, updateConfig, updateTemplateId } = useGoogleWorkspaceConfig();
  const [testing, setTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await testGoogleWorkspaceConnection(config);
      setStatusMessage(res.message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <section
      id="settings-google-workspace"
      aria-labelledby="settings-gws-heading"
      className="glass-card adaptive-card space-y-6"
    >
      <div className="border-b border-[#243454] pb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="settings-gws-heading" className="text-xl font-extrabold text-[#FBBF24] flex items-center gap-2">
            <Cloud size={20} aria-hidden="true" />
            <span>5. Google Workspace Connectors &amp; Locked Doc Templates</span>
          </h2>
          <p className="text-sm text-slate-200 mt-1">
            Configure Gmail, Google Chat, Calendar/Meet, and Drive/Docs MCP integration in one place. All feeds run on demand (zero cloud background polling) and require human review before any external message or invite is sent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 ${
              config.connectionStatus === 'CONNECTED'
                ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
                : 'bg-amber-950/80 border-[#F59E0B] text-amber-100'
            }`}
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>
              {config.connectionStatus === 'CONNECTED' ? 'MCP Bridge Connected' : 'Local Standby (Offline-Safe)'}
            </span>
          </span>
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="eoc-button adaptive-control text-sm"
          >
            <RefreshCw size={15} className={testing ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{testing ? 'Testing...' : 'Test Connection'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role="status" aria-live="polite" className="p-3 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/50 text-sm text-slate-100">
          {statusMessage}
        </div>
      )}

      {/* Bridge Endpoint & Human-in-the-Loop Policy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-2">
          <label htmlFor="gws-bridge-url" className="block text-sm font-extrabold text-[#f8fafc]">
            Google Workspace MCP / Local Bridge URL
          </label>
          <p className="text-xs text-slate-300">
            Local backend endpoint that relays approved Google Workspace MCP calls. Leave default when running the local Cascadia API.
          </p>
          <input
            id="gws-bridge-url"
            value={config.mcpBridgeUrl}
            onChange={(e) => updateConfig({ mcpBridgeUrl: e.target.value })}
            className="eoc-input adaptive-control text-sm"
          />
        </div>

        <div className="p-4 rounded-xl bg-[#0b0f19] border border-emerald-700/60 space-y-2">
          <div className="text-sm font-extrabold text-emerald-300 flex items-center gap-2">
            <ShieldCheck size={17} aria-hidden="true" />
            <span>Human-in-the-Loop Release Policy (Locked On)</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            Operators must review and check the approval box before any Gmail alert, Google Chat notice, Calendar/Meet ERT invite, or Google Doc export is dispatched. Every approval is written to the local audit trail.
          </p>
        </div>
      </div>

      {/* Gmail, Chat, Calendar / Meet Filters */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Gmail */}
        <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-[#f8fafc] flex items-center gap-2">
              <Mail size={16} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Gmail Signal Intake</span>
            </h3>
            <input
              type="checkbox"
              aria-label="Enable Gmail Signal Intake"
              checked={config.gmailEnabled}
              onChange={(e) => updateConfig({ gmailEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#FBBF24] cursor-pointer"
            />
          </div>
          <p className="text-xs text-slate-300">
            Filter used when the Watch Officer syncs Gmail signals on demand across monitored mailboxes (zero cloud background polling).
          </p>
          <div>
            <label htmlFor="gws-gmail-mailboxes" className="block text-xs font-bold text-slate-200 mb-1">
              Monitored Gmail Mailboxes (comma-separated)
            </label>
            <input
              id="gws-gmail-mailboxes"
              value={(config.gmailMailboxes || []).join(', ')}
              onChange={(e) =>
                updateConfig({
                  gmailMailboxes: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="eoc-input text-xs"
            />
          </div>
          <div>
            <label htmlFor="gws-gmail-filter" className="block text-xs font-bold text-slate-200 mb-1">
              Gmail Search Filter
            </label>
            <input
              id="gws-gmail-filter"
              value={config.gmailFilterQuery}
              onChange={(e) => updateConfig({ gmailFilterQuery: e.target.value })}
              className="eoc-input text-xs"
            />
          </div>
          <label className="flex items-start gap-2 text-xs font-bold text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.gmailIncludeAllMail}
              onChange={(e) => updateConfig({ gmailIncludeAllMail: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[#FBBF24]"
            />
            <span>Include All Mail &amp; Non-Primary categories (Updates, Labels, Archive)</span>
          </label>
          <div>
            <label htmlFor="gws-gmail-limit" className="block text-xs font-bold text-slate-200 mb-1">
              Max Messages Per Sync (1–50 Cap)
            </label>
            <input
              id="gws-gmail-limit"
              type="number"
              min={1}
              max={50}
              value={config.gmailMaxResults}
              onChange={(e) => updateConfig({ gmailMaxResults: Number(e.target.value) || 15 })}
              className="eoc-input text-xs"
            />
          </div>
          <label className="flex items-start gap-2 text-xs font-bold text-slate-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={config.gmailDefaultUnconfirmed}
              onChange={(e) => updateConfig({ gmailDefaultUnconfirmed: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-[#FBBF24]"
            />
            <span>Tag uncorroborated Gmail alerts [UNCONFIRMED] until Watch Officer review</span>
          </label>
          <div className="text-[11px] text-slate-300">
            Recognized agency sources: <strong className="text-[#FBBF24]">{config.gmailAgencySources.join(', ')}</strong>
          </div>
        </div>

        {/* Google Chat */}
        <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-[#f8fafc] flex items-center gap-2">
              <MessageSquare size={16} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Google Chat Watch Space</span>
            </h3>
            <input
              type="checkbox"
              aria-label="Enable Google Chat connector"
              checked={config.chatEnabled}
              onChange={(e) => updateConfig({ chatEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#FBBF24] cursor-pointer"
            />
          </div>
          <p className="text-xs text-slate-300">
            Space used to triage field chat updates into Watch Center logs and post human-approved ERT briefing notices.
          </p>
          <div>
            <label htmlFor="gws-chat-space" className="block text-xs font-bold text-slate-200 mb-1">
              Google Chat Space ID
            </label>
            <input
              id="gws-chat-space"
              value={config.chatSpaceId}
              onChange={(e) => updateConfig({ chatSpaceId: e.target.value })}
              className="eoc-input text-xs"
            />
          </div>
          <div>
            <label htmlFor="gws-chat-label" className="block text-xs font-bold text-slate-200 mb-1">
              Space Display Label
            </label>
            <input
              id="gws-chat-label"
              value={config.chatSpaceLabel}
              onChange={(e) => updateConfig({ chatSpaceLabel: e.target.value })}
              className="eoc-input text-xs"
            />
          </div>
        </div>

        {/* Google Calendar / Meet */}
        <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-[#f8fafc] flex items-center gap-2">
              <Calendar size={16} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Calendar &amp; Google Meet</span>
            </h3>
            <input
              type="checkbox"
              aria-label="Enable Calendar and Meet connector"
              checked={config.calendarEnabled}
              onChange={(e) => updateConfig({ calendarEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#FBBF24] cursor-pointer"
            />
          </div>
          <p className="text-xs text-slate-300">
            Default calendar and Meet room pre-filled for 30-minute ERT briefing packets (Primary tier of the P&gt;A&gt;C&gt;E comms plan).
          </p>
          <div>
            <label htmlFor="gws-cal-id" className="block text-xs font-bold text-slate-200 mb-1">
              Calendar ID
            </label>
            <input
              id="gws-cal-id"
              value={config.calendarId}
              onChange={(e) => updateConfig({ calendarId: e.target.value })}
              className="eoc-input text-xs"
            />
          </div>
          <div>
            <label htmlFor="gws-meet-url" className="block text-xs font-bold text-slate-200 mb-1">
              Default ERT Google Meet URL
            </label>
            <input
              id="gws-meet-url"
              type="url"
              value={config.defaultMeetUrl}
              onChange={(e) => updateConfig({ defaultMeetUrl: e.target.value })}
              className="eoc-input text-xs"
            />
          </div>
        </div>
      </div>

      {/* Locked Google Docs Master Templates */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#243454] space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-[#FBBF24] flex items-center gap-2">
            <FileText size={17} aria-hidden="true" />
            <span>Locked Google Docs Master Templates</span>
          </h3>
          <p className="text-sm text-slate-300 mt-1">
            When an operator exports a report to Google Docs, the system duplicates the locked master template into your Drive output folder and fills only its structured report fields—keeping agency seals, Arial/Helvetica fonts, colors, and borders untouched.
          </p>
        </div>

        <div>
          <label htmlFor="gws-drive-folder" className="block text-xs font-bold text-slate-100 mb-1">
            Destination Google Drive Folder ID (Where Duplicated Reports Are Saved)
          </label>
          <input
            id="gws-drive-folder"
            value={config.driveOutputFolderId}
            onChange={(e) => updateConfig({ driveOutputFolderId: e.target.value })}
            className="eoc-input text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {TEMPLATE_LABELS.map((item) => (
            <div key={item.kind} className="space-y-1">
              <label htmlFor={`gws-tpl-${item.kind}`} className="block text-xs font-bold text-slate-100">
                {item.label}
              </label>
              <p className="text-xs text-slate-300">{item.guidance}</p>
              <input
                id={`gws-tpl-${item.kind}`}
                value={config.templateDocIds[item.kind]}
                onChange={(e) => updateTemplateId(item.kind, e.target.value)}
                className="eoc-input text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
