import { CEM_BRANDING } from '../../config/branding';
import { localLedger } from '../../db/localLedger';
import {
  loadGoogleWorkspaceConfig,
  saveGoogleWorkspaceConfig,
  type GoogleWorkspaceConfig,
  type LockedDocTemplateKind,
  type WorkspaceConnectionStatus,
} from './workspaceConfigStore';

export interface GoogleDocsReplaceAllTextRequest {
  replaceAllText: {
    containsText: {
      text: string;
      matchCase: true;
    };
    replaceText: string;
  };
}

export interface LockedGoogleDocCopyWorkflow {
  targetSystem: 'GOOGLE_WORKSPACE_MCP_DRIVE_DOCS';
  templateKind: LockedDocTemplateKind;
  distributionScope: 'INTERNAL_SOVEREIGN' | 'SHARED_COP';
  lockedLayoutPolicy: 'COPY_TEMPLATE_AND_POPULATE_TOKENS_ONLY';
  preservesFormatting: {
    logosAndSealsUntouched: true;
    typography: 'Arial, Helvetica, sans-serif';
    colorsAndBordersLocked: true;
  };
  humanSignOffRequired: true;
  approvedBy: string;
  approvedAt: string;
  isExercise: boolean;
  strippedCostTokens: string[];
  step1DriveCopy: {
    sourceTemplateDocId: string;
    destinationFolderId: string;
    newDocumentTitle: string;
  };
  step2DocsBatchUpdate: {
    requests: GoogleDocsReplaceAllTextRequest[];
  };
  tokens: Record<string, string>;
}

const INTERNAL_COST_TOKEN_PATTERN = /COST|BURN|FEMA_THRESHOLD|SPEND|BUDGET|EXPENSE/i;

/**
 * Builds an immutable two-step Google Workspace MCP workflow:
 *   1) Duplicate the locked master Google Doc template into the destination Drive folder.
 *   2) Populate ONLY {{PLACEHOLDER}} tokens via docs.batchUpdate(replaceAllText),
 *      leaving logos/seals, Arial/Helvetica fonts, colors, borders, and layout untouched.
 *   3) Automatically strips agency-internal cost fields when distributionScope === 'SHARED_COP'.
 */
export function buildLockedGoogleDocCopyWorkflow(params: {
  templateKind: LockedDocTemplateKind;
  documentTitle: string;
  approvedBy: string;
  isExercise: boolean;
  distributionScope?: 'INTERNAL_SOVEREIGN' | 'SHARED_COP';
  rawTokens: Record<string, string>;
  config?: GoogleWorkspaceConfig;
}): LockedGoogleDocCopyWorkflow {
  const cfg = params.config || loadGoogleWorkspaceConfig();
  const scope = params.distributionScope || 'INTERNAL_SOVEREIGN';
  const prefix = params.isExercise ? '[EXERCISE] ' : '';
  const scopeSuffix = scope === 'SHARED_COP' ? ' [Shared Partner Copy]' : '';
  const dateStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

  const normalizedTokens: Record<string, string> = {
    '{{BRAND_ORG}}': CEM_BRANDING.organization,
    '{{BRAND_WEBSITE}}': CEM_BRANDING.website,
    '{{BRAND_EMAIL}}': CEM_BRANDING.email,
    '{{BRAND_AUTHORITY}}': CEM_BRANDING.principalAuthority,
    '{{BRAND_COPYRIGHT}}': CEM_BRANDING.copyright,
    '{{BRAND_FRAMEWORK}}': CEM_BRANDING.framework,
    '{{OPERATION_MODE}}': params.isExercise ? 'EXERCISE / DRILL' : 'LIVE OPERATIONS',
    '{{DISTRIBUTION_SCOPE}}': scope === 'SHARED_COP' ? 'Shared Partner View' : 'Agency Internal',
    '{{GENERATED_AT}}': new Date().toISOString(),
  };

  const strippedCostTokens: string[] = [];
  const requests: GoogleDocsReplaceAllTextRequest[] = [];

  for (const [key, value] of Object.entries(params.rawTokens)) {
    const tokenKey = key.startsWith('{{') && key.endsWith('}}') ? key : `{{${key}}}`;
    if (scope === 'SHARED_COP' && INTERNAL_COST_TOKEN_PATTERN.test(tokenKey)) {
      strippedCostTokens.push(tokenKey);
      // Replace cost placeholder in copied Doc with empty string so no cost figures or raw tokens leak
      requests.push({
        replaceAllText: {
          containsText: { text: tokenKey, matchCase: true },
          replaceText: '',
        },
      });
      continue;
    }
    normalizedTokens[tokenKey] = value;
  }

  for (const [token, value] of Object.entries(normalizedTokens)) {
    requests.push({
      replaceAllText: {
        containsText: {
          text: token,
          matchCase: true,
        },
        replaceText: value,
      },
    });
  }

  return {
    targetSystem: 'GOOGLE_WORKSPACE_MCP_DRIVE_DOCS',
    templateKind: params.templateKind,
    distributionScope: scope,
    lockedLayoutPolicy: 'COPY_TEMPLATE_AND_POPULATE_TOKENS_ONLY',
    preservesFormatting: {
      logosAndSealsUntouched: true,
      typography: 'Arial, Helvetica, sans-serif',
      colorsAndBordersLocked: true,
    },
    humanSignOffRequired: true,
    approvedBy: params.approvedBy,
    approvedAt: new Date().toISOString(),
    isExercise: params.isExercise,
    strippedCostTokens,
    step1DriveCopy: {
      sourceTemplateDocId: cfg.templateDocIds[params.templateKind],
      destinationFolderId: cfg.driveOutputFolderId,
      newDocumentTitle: `${prefix}${params.documentTitle}${scopeSuffix} (${dateStamp} UTC)`,
    },
    step2DocsBatchUpdate: {
      requests,
    },
    tokens: normalizedTokens,
  };
}

export interface RawGmailBridgeMessage {
  subject: string;
  sender: string;
  body: string;
  receivedAt?: string;
}

/**
 * On-demand Gmail watch queue pull via the configured Google Workspace MCP bridge.
 * Enforces .limit() cap from Master Settings and zero setInterval cloud polling.
 */
export async function fetchGmailSignalsOnDemand(
  config: GoogleWorkspaceConfig
): Promise<{ messages: RawGmailBridgeMessage[]; statusMessage: string }> {
  if (!config.gmailEnabled) {
    return {
      messages: [],
      statusMessage: 'Gmail Signal Intake is disabled in Master Settings.',
    };
  }
  try {
    const res = await fetch(`${config.mcpBridgeUrl.replace(/\/+$/, '')}/gmail/fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: config.gmailFilterQuery,
        limit: Math.min(50, Math.max(1, config.gmailMaxResults)),
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { messages?: RawGmailBridgeMessage[] };
      const list = Array.isArray(data.messages) ? data.messages.slice(0, config.gmailMaxResults) : [];
      return {
        messages: list,
        statusMessage: `Pulled ${list.length} Gmail message(s) on demand (cap: ${config.gmailMaxResults}).`,
      };
    }
  } catch {
    // Graceful offline / local standby fallback
  }
  return {
    messages: [],
    statusMessage:
      'Local Standby: Gmail MCP bridge not connected yet. Paste or enter an agency/field email below to triage immediately.',
  };
}

export async function testGoogleWorkspaceConnection(
  config: GoogleWorkspaceConfig
): Promise<{ status: WorkspaceConnectionStatus; message: string }> {
  const testedAt = new Date().toISOString();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${config.mcpBridgeUrl.replace(/\/+$/, '')}/status`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      saveGoogleWorkspaceConfig({
        ...config,
        connectionStatus: 'CONNECTED',
        lastTestedAt: testedAt,
      });
      return {
        status: 'CONNECTED',
        message: 'Connected to Google Workspace MCP / local bridge service.',
      };
    }
    saveGoogleWorkspaceConfig({
      ...config,
      connectionStatus: 'STANDBY_LOCAL',
      lastTestedAt: testedAt,
    });
    return {
      status: 'STANDBY_LOCAL',
      message: `Bridge responded HTTP ${res.status}. Operating in Local Standby mode (human-reviewed MCP payloads ready to copy/export).`,
    };
  } catch {
    saveGoogleWorkspaceConfig({
      ...config,
      connectionStatus: 'STANDBY_LOCAL',
      lastTestedAt: testedAt,
    });
    return {
      status: 'STANDBY_LOCAL',
      message:
        'Google Workspace bridge not running locally yet. Offline/Standby mode active — all report payloads, locked Doc token bundles, and Meet briefings still generate cleanly.',
    };
  }
}

export async function dispatchGoogleWorkspaceAction(params: {
  action: 'COPY_LOCKED_DOC' | 'SEND_ERT_CALENDAR_MEET' | 'SEND_SENIOR_BRIEFING';
  payload: unknown;
  actorId: string;
  exerciseFlag: 0 | 1;
  humanSignOffConfirmed: boolean;
}): Promise<{ deliveredLive: boolean; message: string }> {
  if (!params.humanSignOffConfirmed) {
    return {
      deliveredLive: false,
      message: 'Blocked: Human-in-the-loop review and sign-off is required before external dispatch.',
    };
  }

  const cfg = loadGoogleWorkspaceConfig();
  localLedger.appendAudit({
    tenant_id: localLedger.getTenantId(),
    is_exercise: params.exerciseFlag,
    event_type: `WORKSPACE_${params.action}`,
    entity_table: 'incident_logs',
    entity_id: params.action,
    actor_id: params.actorId,
    source_type: 'Human-Verified',
    before_json: null,
    after_json: JSON.stringify({
      action: params.action,
      connectionStatus: cfg.connectionStatus,
      humanSignOffConfirmed: true,
    }),
  });

  try {
    const res = await fetch(`${cfg.mcpBridgeUrl.replace(/\/+$/, '')}/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: params.action,
        actorId: params.actorId,
        isExercise: params.exerciseFlag === 1,
        payload: params.payload,
      }),
    });
    if (res.ok) {
      return {
        deliveredLive: true,
        message: 'Dispatched via Google Workspace MCP bridge after human sign-off.',
      };
    }
  } catch {
    // Graceful local/offline fallback
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(JSON.stringify(params.payload, null, 2));
      return {
        deliveredLive: false,
        message:
          'Local Standby: Copied approved Google Workspace MCP payload to clipboard and recorded human sign-off in the audit log.',
      };
    }
  } catch {
    // Clipboard unavailable in restricted browser context
  }

  return {
    deliveredLive: false,
    message:
      'Local Standby: Approved Google Workspace MCP payload generated and recorded in the local audit log.',
  };
}
