import { useEffect, useState } from 'react';

export type WorkspaceConnectionStatus = 'CONNECTED' | 'STANDBY_LOCAL' | 'DISCONNECTED';

export type LockedDocTemplateKind =
  | 'SPOT_REPORT'
  | 'SENIOR_BRIEFING'
  | 'INCIDENT_REPORT'
  | 'EXECUTIVE_SITREP'
  | 'IAP_BASE';

export interface GoogleWorkspaceConfig {
  mcpBridgeUrl: string;
  connectionStatus: WorkspaceConnectionStatus;
  lastTestedAt: string | null;
  humanReviewRequired: true;
  gmailEnabled: boolean;
  gmailMailboxes: string[];
  gmailIncludeAllMail: boolean;
  gmailFilterQuery: string;
  gmailMaxResults: number;
  gmailAgencySources: string[];
  gmailDefaultUnconfirmed: boolean;
  chatEnabled: boolean;
  chatSpaceId: string;
  chatSpaceLabel: string;
  calendarEnabled: boolean;
  calendarId: string;
  defaultMeetUrl: string;
  driveOutputFolderId: string;
  templateDocIds: Record<LockedDocTemplateKind, string>;
}

export const DEFAULT_GOOGLE_WORKSPACE_CONFIG: GoogleWorkspaceConfig = {
  mcpBridgeUrl: 'http://127.0.0.1:5001/api/v1/workspace',
  connectionStatus: 'STANDBY_LOCAL',
  lastTestedAt: null,
  humanReviewRequired: true,
  gmailEnabled: true,
  gmailMailboxes: [
    'watchcenter@cascadia-em.com',
    'administrator@cascadia-em.com',
    'michael.fearnehough@cascadia-em.com',
  ],
  gmailIncludeAllMail: true,
  gmailFilterQuery:
    'in:anywhere (label:watch-center OR from:(nws.seattle@noaa.gov OR noreply@everbridge.net OR info@pdc.org OR ens@ens.usgs.gov OR usgs.gov OR weather.gov OR noaa.gov OR pdc.org OR cisa.gov OR everbridge.net OR alertsense.com OR mil.wa.gov OR kingcounty.gov) OR subject:(outage OR advisory OR earthquake OR tsunami OR atmospheric river OR landslide OR flood OR storm OR briefing OR spot OR everbridge OR alertsense OR disasteraware))',
  gmailMaxResults: 25,
  gmailAgencySources: [
    'NWS Seattle (nws.seattle@noaa.gov)',
    'WA EMD / Everbridge (noreply@everbridge.net)',
    'KCOEM Duty Officer (Everbridge)',
    'PDC DisasterAWARE (info@pdc.org)',
    'USGS ENS (ens@ens.usgs.gov)',
    'King County / AlertSense',
    'CISA',
    'Field/Spot Emails',
  ],
  gmailDefaultUnconfirmed: true,
  chatEnabled: true,
  chatSpaceId: 'spaces/watch-center-ops',
  chatSpaceLabel: 'EOC Watch Center & ERT Space',
  calendarEnabled: true,
  calendarId: 'primary',
  defaultMeetUrl: 'https://meet.google.com/new',
  driveOutputFolderId: 'CEM_REPORTS_OUTPUT_FOLDER_ID',
  templateDocIds: {
    SPOT_REPORT: 'LOCKED_MASTER_SPOT_REPORT_DOC_ID',
    SENIOR_BRIEFING: 'LOCKED_MASTER_SENIOR_BRIEFING_DOC_ID',
    INCIDENT_REPORT: 'LOCKED_MASTER_INCIDENT_REPORT_DOC_ID',
    EXECUTIVE_SITREP: 'LOCKED_MASTER_EXECUTIVE_SITREP_DOC_ID',
    IAP_BASE: 'LOCKED_MASTER_IAP_BASE_DOC_ID',
  },
};

const STORAGE_KEY = 'cem_v8_google_workspace_config';
const CHANGE_EVENT = 'cem:google-workspace-config-changed';

export function loadGoogleWorkspaceConfig(): GoogleWorkspaceConfig {
  if (typeof window === 'undefined') return DEFAULT_GOOGLE_WORKSPACE_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GOOGLE_WORKSPACE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GoogleWorkspaceConfig>;
    return {
      ...DEFAULT_GOOGLE_WORKSPACE_CONFIG,
      ...parsed,
      humanReviewRequired: true,
      gmailMailboxes:
        Array.isArray(parsed.gmailMailboxes) && parsed.gmailMailboxes.length > 0
          ? parsed.gmailMailboxes.map((m) => String(m).trim()).filter(Boolean)
          : DEFAULT_GOOGLE_WORKSPACE_CONFIG.gmailMailboxes,
      gmailIncludeAllMail:
        parsed.gmailIncludeAllMail !== undefined
          ? Boolean(parsed.gmailIncludeAllMail)
          : DEFAULT_GOOGLE_WORKSPACE_CONFIG.gmailIncludeAllMail,
      gmailMaxResults: Math.min(50, Math.max(1, Number(parsed.gmailMaxResults ?? 25))),
      templateDocIds: {
        ...DEFAULT_GOOGLE_WORKSPACE_CONFIG.templateDocIds,
        ...(parsed.templateDocIds || {}),
      },
    };
  } catch {
    return DEFAULT_GOOGLE_WORKSPACE_CONFIG;
  }
}

export function saveGoogleWorkspaceConfig(next: GoogleWorkspaceConfig): void {
  const sanitized: GoogleWorkspaceConfig = {
    ...next,
    humanReviewRequired: true,
    gmailMaxResults: Math.min(50, Math.max(1, Number(next.gmailMaxResults || 15))),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: sanitized }));
    } catch {
      // Ignore storage quota restrictions
    }
  }
}

export function useGoogleWorkspaceConfig(): {
  config: GoogleWorkspaceConfig;
  updateConfig: (patch: Partial<GoogleWorkspaceConfig>) => void;
  updateTemplateId: (kind: LockedDocTemplateKind, docId: string) => void;
} {
  const [config, setConfig] = useState<GoogleWorkspaceConfig>(() => loadGoogleWorkspaceConfig());

  useEffect(() => {
    const sync = () => setConfig(loadGoogleWorkspaceConfig());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const updateConfig = (patch: Partial<GoogleWorkspaceConfig>) => {
    const merged: GoogleWorkspaceConfig = {
      ...loadGoogleWorkspaceConfig(),
      ...patch,
      humanReviewRequired: true,
    };
    saveGoogleWorkspaceConfig(merged);
    setConfig(merged);
  };

  const updateTemplateId = (kind: LockedDocTemplateKind, docId: string) => {
    const current = loadGoogleWorkspaceConfig();
    const merged: GoogleWorkspaceConfig = {
      ...current,
      templateDocIds: {
        ...current.templateDocIds,
        [kind]: docId,
      },
    };
    saveGoogleWorkspaceConfig(merged);
    setConfig(merged);
  };

  return { config, updateConfig, updateTemplateId };
}
