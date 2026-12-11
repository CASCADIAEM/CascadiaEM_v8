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
  id?: string;
  messageId?: string;
  threadId?: string;
  eventId?: string;
  mailbox?: string;
  deliveredMailboxes?: string[];
  inboxCategory?: string;
  labels?: string[];
  subject: string;
  sender: string;
  body: string;
  receivedAt?: string;
  messageUrl?: string;
  sourceUrl?: string;
}

export function normalizeRawGmailBridgeMessage(raw: unknown): RawGmailBridgeMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  // Support Gmail REST API payload.headers shape as well as flat bridge JSON
  const payload = obj.payload as
    | { headers?: Array<{ name?: string; value?: string }> }
    | undefined;
  const headers = Array.isArray(payload?.headers) ? payload.headers : [];
  const getHeader = (name: string): string =>
    headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value?.trim() || '';

  const subject = String(obj.subject ?? getHeader('Subject') ?? '').trim();
  const sender = String(obj.sender ?? obj.from ?? getHeader('From') ?? '').trim();
  const body = String(
    obj.body ?? obj.textPlain ?? obj.text ?? obj.snippet ?? obj.summary ?? ''
  ).trim();

  if (!subject && !body) return null;

  const recipientBlob = [
    obj.mailbox,
    obj.to,
    obj.deliveredTo,
    obj.delivered_to,
    getHeader('Delivered-To'),
    getHeader('To'),
    getHeader('Cc'),
    ...(Array.isArray(obj.deliveredMailboxes) ? obj.deliveredMailboxes : []),
    ...(Array.isArray(obj.recipients) ? obj.recipients : []),
  ]
    .filter((v) => typeof v === 'string' && v.trim())
    .join(' ');

  const detectedMailboxes = Array.from(
    new Set(
      (
        recipientBlob.match(
          /\b(?:administrator|watchcenter|michael\.fearnehough)@cascadia-em\.com\b/gi
        ) || []
      ).map((m) => m.toLowerCase())
    )
  );

  const explicitMailbox =
    typeof obj.mailbox === 'string' && obj.mailbox.trim() ? obj.mailbox.trim().toLowerCase() : undefined;
  const deliveredMailboxes =
    detectedMailboxes.length > 0
      ? detectedMailboxes
      : explicitMailbox
        ? [explicitMailbox]
        : undefined;

  const messageId =
    typeof obj.messageId === 'string'
      ? obj.messageId
      : typeof obj.id === 'string'
        ? obj.id
        : undefined;
  const threadId = typeof obj.threadId === 'string' ? obj.threadId : undefined;
  const eventId = typeof obj.eventId === 'string' ? obj.eventId : undefined;

  const internalDateMs =
    typeof obj.internalDate === 'string' || typeof obj.internalDate === 'number'
      ? Number(obj.internalDate)
      : NaN;
  const receivedAt =
    typeof obj.receivedAt === 'string' && obj.receivedAt.trim()
      ? obj.receivedAt.trim()
      : typeof obj.date === 'string' && obj.date.trim()
        ? obj.date.trim()
        : getHeader('Date')
          ? new Date(getHeader('Date')).toISOString()
          : Number.isFinite(internalDateMs) && internalDateMs > 0
            ? new Date(internalDateMs).toISOString()
            : undefined;

  const rawLabels = Array.isArray(obj.labels)
    ? obj.labels.map(String)
    : Array.isArray(obj.labelIds)
      ? obj.labelIds.map(String)
      : undefined;

  return {
    id: messageId,
    messageId,
    threadId,
    eventId,
    mailbox: deliveredMailboxes?.[0] || explicitMailbox,
    deliveredMailboxes,
    inboxCategory:
      typeof obj.inboxCategory === 'string' && obj.inboxCategory.trim()
        ? obj.inboxCategory.trim()
        : undefined,
    labels: rawLabels,
    subject: subject || 'Incoming Watch Email',
    sender: sender || 'External Partner Email',
    body: body || subject,
    receivedAt,
    messageUrl:
      typeof obj.messageUrl === 'string' && obj.messageUrl.trim()
        ? obj.messageUrl.trim()
        : messageId
          ? `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(messageId)}`
          : undefined,
    sourceUrl:
      typeof obj.sourceUrl === 'string' && obj.sourceUrl.trim()
        ? obj.sourceUrl.trim()
        : undefined,
  };
}

function extractBridgeMessageArray(data: unknown): RawGmailBridgeMessage[] {
  let rawList: unknown[] = [];
  if (Array.isArray(data)) {
    rawList = data;
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.messages)) rawList = obj.messages;
    else if (Array.isArray(obj.emails)) rawList = obj.emails;
    else if (Array.isArray(obj.items)) rawList = obj.items;
  }
  return rawList
    .map(normalizeRawGmailBridgeMessage)
    .filter((item): item is RawGmailBridgeMessage => item !== null);
}

function resolveBridgeCandidateUrls(configuredUrl: string): string[] {
  const candidates: string[] = [];
  const trimmed = (configuredUrl || '').trim().replace(/\/+$/, '');
  if (trimmed) candidates.push(trimmed);

  // Same-origin local Vite Gmail bridge (e.g., http://localhost:8080/api/v1/workspace)
  if (typeof window !== 'undefined' && window.location?.origin) {
    const sameOrigin = `${window.location.origin}/api/v1/workspace`;
    if (!candidates.includes(sameOrigin)) {
      candidates.push(sameOrigin);
    }
  }
  return candidates;
}

export function buildEffectiveGmailQuery(config: GoogleWorkspaceConfig): string {
  const base = (config.gmailFilterQuery || '').trim();
  if (!config.gmailIncludeAllMail) {
    return base;
  }
  if (/\bin:anywhere\b/i.test(base)) {
    return base;
  }
  return base ? `in:anywhere (${base})` : 'in:anywhere';
}

/**
 * On-demand Gmail watch queue pull via the configured local Gmail bridge or same-origin Vite bridge.
 * Covers all configured mailboxes (administrator@cascadia-em.com, watchcenter@cascadia-em.com, etc.)
 * and includes non-Primary inbox categories (Updates, Forums, Labels, All Mail).
 * Enforces .limit() cap from Master Settings and zero setInterval cloud polling.
 */
export async function fetchGmailSignalsOnDemand(
  config: GoogleWorkspaceConfig
): Promise<{
  messages: RawGmailBridgeMessage[];
  statusMessage: string;
  connected: boolean;
  bridgeReachable: boolean;
  mailboxesChecked: string[];
  bridgeUrlUsed?: string;
}> {
  const mailboxes =
    config.gmailMailboxes?.length > 0
      ? config.gmailMailboxes
      : [
          'watchcenter@cascadia-em.com',
          'administrator@cascadia-em.com',
          'michael.fearnehough@cascadia-em.com',
        ];

  if (!config.gmailEnabled) {
    return {
      messages: [],
      statusMessage: 'Gmail Signal Intake is disabled in Master Settings.',
      connected: false,
      bridgeReachable: false,
      mailboxesChecked: mailboxes,
    };
  }
  const effectiveQuery = buildEffectiveGmailQuery(config);
  const limit = Math.min(50, Math.max(1, config.gmailMaxResults));
  const candidateBases = resolveBridgeCandidateUrls(config.mcpBridgeUrl);
  let anyBridgeReachable = false;
  let reachableBaseUrl: string | undefined;

  for (const baseUrl of candidateBases) {
    try {
      const res = await fetch(`${baseUrl}/gmail/fetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: effectiveQuery,
          mailboxes,
          includeAllMail: config.gmailIncludeAllMail,
          includeNonPrimary: true,
          limit,
        }),
      });
      if (!res.ok) continue;

      const data = (await res.json()) as Record<string, unknown>;
      anyBridgeReachable = true;
      reachableBaseUrl = baseUrl;

      // Respect explicit connected: false (bridge responding in local standby without credentials/feed)
      if (data && typeof data === 'object' && data.connected === false) {
        continue;
      }

      const list = extractBridgeMessageArray(data).slice(0, limit);
      if (config.connectionStatus !== 'CONNECTED') {
        saveGoogleWorkspaceConfig({
          ...config,
          connectionStatus: 'CONNECTED',
          lastTestedAt: new Date().toISOString(),
        });
      }
      return {
        messages: list,
        statusMessage: `Synced ${list.length} Gmail alert(s) across ${mailboxes.join(' & ')} (All Mail / Non-Primary included, cap: ${limit}).`,
        connected: true,
        bridgeReachable: true,
        mailboxesChecked: mailboxes,
        bridgeUrlUsed: baseUrl,
      };
    } catch {
      // Try next bridge candidate cleanly
    }
  }

  return {
    messages: [],
    statusMessage: anyBridgeReachable
      ? `Local Bridge Ready (${mailboxes.join(' & ')}): Auto-sync listening for incoming bridge messages.`
      : `Bridge Unreachable (${mailboxes.join(' & ')}): No local Gmail bridge responding.`,
    connected: false,
    bridgeReachable: anyBridgeReachable,
    mailboxesChecked: mailboxes,
    bridgeUrlUsed: reachableBaseUrl,
  };
}

export interface GmailBridgeStreamEvent {
  connected: boolean;
  bridgeReachable: boolean;
  mode: string;
  messages: RawGmailBridgeMessage[];
}

/**
 * Subscribes to real-time local Gmail bridge Server-Sent Events (SSE) push
 * at `/api/v1/workspace/gmail/stream` so ingested or bridge-file messages appear
 * automatically in the Watch Officer Signals feed without manual paste or clicks.
 */
export function subscribeToGmailBridgeStream(
  config: GoogleWorkspaceConfig,
  callbacks: {
    onSync: (payload: GmailBridgeStreamEvent) => void;
    onError?: () => void;
  }
): () => void {
  if (
    !config.gmailEnabled ||
    typeof window === 'undefined' ||
    typeof window.EventSource === 'undefined' ||
    !window.location?.origin
  ) {
    return () => {};
  }

  const limit = Math.min(50, Math.max(1, config.gmailMaxResults));
  const streamUrl = `${window.location.origin}/api/v1/workspace/gmail/stream`;
  let source: EventSource | null = null;
  try {
    source = new window.EventSource(streamUrl);
  } catch {
    callbacks.onError?.();
    return () => {};
  }

  const handleSyncEvent = (event: Event) => {
    try {
      const msgEvent = event as MessageEvent<string>;
      const parsed = JSON.parse(msgEvent.data) as Record<string, unknown>;
      const list = extractBridgeMessageArray(parsed).slice(0, limit);
      callbacks.onSync({
        connected: Boolean(parsed.connected),
        bridgeReachable: parsed.bridgeReachable !== false,
        mode: typeof parsed.mode === 'string' ? parsed.mode : 'LOCAL_BRIDGE_FILE',
        messages: list,
      });
    } catch {
      // Ignore malformed SSE payloads
    }
  };

  source.addEventListener('gmail_sync', handleSyncEvent);
  source.onerror = () => {
    callbacks.onError?.();
  };

  return () => {
    source?.removeEventListener('gmail_sync', handleSyncEvent);
    source?.close();
  };
}

export async function testGoogleWorkspaceConnection(
  config: GoogleWorkspaceConfig
): Promise<{ status: WorkspaceConnectionStatus; message: string }> {
  const testedAt = new Date().toISOString();
  const candidateBases = resolveBridgeCandidateUrls(config.mcpBridgeUrl);

  for (const baseUrl of candidateBases) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${baseUrl}/status`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { connected?: boolean; mode?: string };
        if (data.connected === false) {
          continue;
        }
        saveGoogleWorkspaceConfig({
          ...config,
          connectionStatus: 'CONNECTED',
          lastTestedAt: testedAt,
        });
        return {
          status: 'CONNECTED',
          message: `Connected to live local Google Workspace / Gmail bridge (${baseUrl}).`,
        };
      }
    } catch {
      // Try next bridge candidate
    }
  }

  saveGoogleWorkspaceConfig({
    ...config,
    connectionStatus: 'STANDBY_LOCAL',
    lastTestedAt: testedAt,
  });
  return {
    status: 'STANDBY_LOCAL',
    message:
      'No live Gmail bridge connected yet. Operating in Local Standby — paste intake (+ Email Alert) and all locked report exports remain ready.',
  };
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
