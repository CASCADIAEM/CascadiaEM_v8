import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

interface BridgeStoredMessage {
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

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(normalized, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function extractBodyFromGmailPayload(payload: Record<string, unknown> | undefined): string {
  if (!payload) return '';
  const body = payload.body as { data?: string } | undefined;
  if (body?.data && (!payload.mimeType || payload.mimeType === 'text/plain')) {
    return decodeBase64Url(body.data);
  }
  const parts = Array.isArray(payload.parts) ? (payload.parts as Record<string, unknown>[]) : [];
  for (const part of parts) {
    if (part.mimeType === 'text/plain') {
      const partBody = part.body as { data?: string } | undefined;
      if (partBody?.data) return decodeBase64Url(partBody.data);
    }
  }
  for (const part of parts) {
    const nested = extractBodyFromGmailPayload(part);
    if (nested) return nested;
  }
  return '';
}

async function fetchFromGmailRestApi(
  accessToken: string,
  query: string,
  limit: number
): Promise<BridgeStoredMessage[]> {
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
    query
  )}&maxResults=${limit}&includeSpamTrash=false`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!listRes.ok) {
    throw new Error(`Gmail API list HTTP ${listRes.status}`);
  }
  const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId?: string }> };
  const ids = (listData.messages || []).slice(0, limit);
  if (ids.length === 0) return [];

  const detailResults = await Promise.allSettled(
    ids.map(async (item) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!msgRes.ok) return null;
      const msg = (await msgRes.json()) as {
        id: string;
        threadId?: string;
        labelIds?: string[];
        snippet?: string;
        internalDate?: string;
        payload?: {
          headers?: Array<{ name?: string; value?: string }>;
          body?: { data?: string };
          parts?: Record<string, unknown>[];
        };
      };
      const headers = msg.payload?.headers || [];
      const header = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

      const subject = header('Subject') || 'Gmail Watch Alert';
      const sender = header('From') || 'Unknown Sender';
      const toHeader = `${header('Delivered-To')} ${header('To')} ${header('Cc')}`.trim();
      const matchedMailboxes = Array.from(
        new Set(
          (
            toHeader.match(
              /\b(?:administrator|watchcenter|michael\.fearnehough)@cascadia-em\.com\b/gi
            ) || []
          ).map((m) => m.toLowerCase())
        )
      );
      const bodyText = extractBodyFromGmailPayload(msg.payload as Record<string, unknown>) || msg.snippet || '';
      const receivedAt = msg.internalDate
        ? new Date(Number(msg.internalDate)).toISOString()
        : header('Date')
          ? new Date(header('Date')).toISOString()
          : new Date().toISOString();

      return {
        id: msg.id,
        messageId: msg.id,
        threadId: msg.threadId,
        mailbox: matchedMailboxes[0],
        deliveredMailboxes: matchedMailboxes.length > 0 ? matchedMailboxes : undefined,
        labels: msg.labelIds,
        subject,
        sender,
        body: bodyText.slice(0, 2000),
        receivedAt,
        messageUrl: matchedMailboxes[0]
          ? `https://mail.google.com/mail/?authuser=${encodeURIComponent(matchedMailboxes[0])}#all/${encodeURIComponent(msg.id)}`
          : `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(msg.id)}`,
      } satisfies BridgeStoredMessage;
    })
  );

  const resolvedMessages: BridgeStoredMessage[] = [];
  for (const r of detailResults) {
    if (r.status === 'fulfilled' && r.value !== null) {
      resolvedMessages.push(r.value);
    }
  }
  return resolvedMessages;
}

function loadLocalBridgeFile(filePath: string): { exists: boolean; messages: BridgeStoredMessage[] } {
  try {
    if (!fs.existsSync(filePath)) {
      return { exists: false, messages: [] };
    }
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return { exists: true, messages: [] };
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return { exists: true, messages: parsed as BridgeStoredMessage[] };
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { messages?: unknown[] }).messages)) {
      return {
        exists: true,
        messages: (parsed as { messages: BridgeStoredMessage[] }).messages,
      };
    }
    return { exists: true, messages: [] };
  } catch {
    return { exists: false, messages: [] };
  }
}

const MONITORED_CASCADIA_MAILBOXES = [
  'watchcenter@cascadia-em.com',
  'administrator@cascadia-em.com',
  'michael.fearnehough@cascadia-em.com',
] as const;

function normalizeMailboxList(msg: BridgeStoredMessage): string[] {
  const found = new Set<string>();
  if (typeof msg.mailbox === 'string' && msg.mailbox.trim()) {
    found.add(msg.mailbox.trim().toLowerCase());
  }
  if (Array.isArray(msg.deliveredMailboxes)) {
    for (const mb of msg.deliveredMailboxes) {
      if (typeof mb === 'string' && mb.trim()) {
        found.add(mb.trim().toLowerCase());
      }
    }
  }
  return Array.from(found);
}

function dedupeBridgeMessages(messages: BridgeStoredMessage[]): BridgeStoredMessage[] {
  const byKey = new Map<string, BridgeStoredMessage>();
  for (const msg of messages) {
    if (!msg || (!msg.subject && !msg.body)) continue;
    const normSubject = (msg.subject || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const normSender = (msg.sender || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const key =
      (msg.eventId && `evt:${msg.eventId.toLowerCase()}`) ||
      (msg.threadId && normSubject && `thr:${msg.threadId.toLowerCase()}:${normSubject}`) ||
      (normSubject && normSender ? `msg:${normSender}:${normSubject}` : '') ||
      (msg.messageId && `id:${msg.messageId}`) ||
      (msg.id && `id:${msg.id}`) ||
      `raw:${normSubject}:${(msg.body || '').slice(0, 80)}`;

    const incomingMailboxes = normalizeMailboxList(msg);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        ...msg,
        mailbox: incomingMailboxes[0] || msg.mailbox,
        deliveredMailboxes:
          incomingMailboxes.length > 0 ? incomingMailboxes : msg.deliveredMailboxes,
      });
      continue;
    }

    const mergedMailboxes = Array.from(
      new Set([...normalizeMailboxList(existing), ...incomingMailboxes])
    );
    const existingTs = existing.receivedAt ? Date.parse(existing.receivedAt) : 0;
    const incomingTs = msg.receivedAt ? Date.parse(msg.receivedAt) : 0;
    const latest = incomingTs > existingTs ? msg : existing;
    byKey.set(key, {
      ...existing,
      ...latest,
      mailbox: mergedMailboxes[0] || latest.mailbox || existing.mailbox,
      deliveredMailboxes:
        mergedMailboxes.length > 0 ? mergedMailboxes : latest.deliveredMailboxes,
    });
  }
  return Array.from(byKey.values());
}

export function localGmailBridgePlugin(): Plugin {
  const ingestedMessages: BridgeStoredMessage[] = [];
  const sseClients = new Set<ServerResponse>();
  let fileWatcher: fs.FSWatcher | null = null;
  let liveVaultWatcher: fs.FSWatcher | null = null;
  let watchDebounceTimer: NodeJS.Timeout | null = null;

  const resolveLiveVaultFilePath = (rootDir: string) =>
    path.resolve(rootDir, '..', 'local_vault', 'gmail_live_sync.json');

  const resolveBridgeFilePath = (rootDir: string) => {
    if (process.env.GMAIL_BRIDGE_FILE) {
      return process.env.GMAIL_BRIDGE_FILE;
    }
    if (!process.env.VITEST) {
      const livePath = resolveLiveVaultFilePath(rootDir);
      if (fs.existsSync(livePath)) {
        return livePath;
      }
    }
    return path.resolve(rootDir, 'public', 'gmail_inbox_bridge.json');
  };

  const buildLocalSnapshot = (rootDir: string, limit = 25) => {
    const upstreamUrl = (process.env.GMAIL_BRIDGE_UPSTREAM_URL || '').trim().replace(/\/+$/, '');
    const accessToken = (process.env.GMAIL_ACCESS_TOKEN || '').trim();
    const bridgeFilePath = resolveBridgeFilePath(rootDir);
    const localFile = loadLocalBridgeFile(bridgeFilePath);
    const combined = dedupeBridgeMessages([...ingestedMessages, ...localFile.messages]).slice(
      0,
      limit
    );
    const connected = Boolean(
      upstreamUrl || accessToken || localFile.exists || ingestedMessages.length > 0
    );
    const mode = upstreamUrl
      ? 'UPSTREAM_BRIDGE'
      : accessToken
        ? 'LIVE_GMAIL_API'
        : localFile.exists || ingestedMessages.length > 0
          ? 'LOCAL_BRIDGE_FILE'
          : 'STANDBY_LOCAL';
    return {
      upstreamUrl,
      accessToken,
      bridgeFilePath,
      localFile,
      combined,
      connected,
      mode,
    };
  };

  const broadcastSseSnapshot = (rootDir: string) => {
    if (sseClients.size === 0) return;
    const snap = buildLocalSnapshot(rootDir, 25);
    const frame = `event: gmail_sync\ndata: ${JSON.stringify({
      connected: snap.connected,
      bridgeReachable: true,
      mode: snap.mode,
      mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
      messages: snap.combined,
      timestamp: new Date().toISOString(),
    })}\n\n`;
    for (const client of Array.from(sseClients)) {
      try {
        client.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  const ensureBridgeFileWatcher = (rootDir: string) => {
    if (process.env.VITEST) return;
    const scheduleBroadcast = () => {
      if (watchDebounceTimer) clearTimeout(watchDebounceTimer);
      watchDebounceTimer = setTimeout(() => {
        broadcastSseSnapshot(rootDir);
      }, 250);
      watchDebounceTimer.unref?.();
    };

    if (!fileWatcher) {
      const bridgeFilePath = path.resolve(rootDir, 'public', 'gmail_inbox_bridge.json');
      const dir = path.dirname(bridgeFilePath);
      const baseName = path.basename(bridgeFilePath);
      try {
        if (fs.existsSync(dir)) {
          fileWatcher = fs.watch(dir, (_eventType, filename) => {
            if (filename && filename.toString() !== baseName) return;
            scheduleBroadcast();
          });
          fileWatcher.unref?.();
          fileWatcher.on('error', () => {
            fileWatcher?.close();
            fileWatcher = null;
          });
        }
      } catch {
        // Directory watch unavailable in restricted environment
      }
    }

    if (!liveVaultWatcher) {
      const liveFilePath = resolveLiveVaultFilePath(rootDir);
      const liveDir = path.dirname(liveFilePath);
      const liveBase = path.basename(liveFilePath);
      try {
        if (fs.existsSync(liveDir)) {
          liveVaultWatcher = fs.watch(liveDir, (_eventType, filename) => {
            if (filename && filename.toString() !== liveBase) return;
            scheduleBroadcast();
          });
          liveVaultWatcher.unref?.();
          liveVaultWatcher.on('error', () => {
            liveVaultWatcher?.close();
            liveVaultWatcher = null;
          });
        }
      } catch {
        // Directory watch unavailable in restricted environment
      }
    }
  };

  const attachMiddleware = (
    middlewares: { use: (handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void },
    rootDir: string
  ) => {
    ensureBridgeFileWatcher(rootDir);

    middlewares.use(async (req, res, next) => {
      const urlPath = (req.url || '').split('?')[0];
      if (!urlPath.startsWith('/api/v1/workspace/')) {
        next();
        return;
      }

      const snap = buildLocalSnapshot(rootDir, 50);
      const { upstreamUrl, accessToken, localFile } = snap;

      if (urlPath === '/api/v1/workspace/gmail/stream' && req.method === 'GET') {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        sseClients.add(res);

        // Immediately push current bridge snapshot on connect
        const initFrame = `event: gmail_sync\ndata: ${JSON.stringify({
          connected: snap.connected,
          bridgeReachable: true,
          mode: snap.mode,
          mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
          messages: snap.combined.slice(0, 25),
          timestamp: new Date().toISOString(),
        })}\n\n`;
        res.write(initFrame);

        const heartbeat = setInterval(() => {
          try {
            res.write(': keepalive\n\n');
          } catch {
            clearInterval(heartbeat);
            sseClients.delete(res);
          }
        }, 25_000);
        heartbeat.unref?.();

        req.on('close', () => {
          clearInterval(heartbeat);
          sseClients.delete(res);
        });
        return;
      }

      if (urlPath === '/api/v1/workspace/status') {
        if (upstreamUrl) {
          try {
            const upstreamRes = await fetch(`${upstreamUrl}/status`);
            if (upstreamRes.ok) {
              const data = (await upstreamRes.json()) as Record<string, unknown>;
              sendJson(res, 200, {
                ...data,
                connected: true,
                bridgeReachable: true,
                mode: 'UPSTREAM_BRIDGE',
                mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
              });
              return;
            }
          } catch {
            // Fall through to check other live sources
          }
        }
        if (accessToken) {
          sendJson(res, 200, {
            connected: true,
            bridgeReachable: true,
            mode: 'LIVE_GMAIL_API',
            mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
          });
          return;
        }
        if (localFile.exists || ingestedMessages.length > 0) {
          sendJson(res, 200, {
            connected: true,
            bridgeReachable: true,
            mode: 'LOCAL_BRIDGE_FILE',
            mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
            messageCount: snap.combined.length,
          });
          return;
        }
        sendJson(res, 200, {
          connected: false,
          bridgeReachable: true,
          mode: 'STANDBY_LOCAL',
          mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
          message:
            'Local Gmail bridge active and listening for gmail_inbox_bridge.json, /gmail/ingest push, upstream bridge, or Gmail API token.',
        });
        return;
      }

      if (urlPath === '/api/v1/workspace/gmail/ingest' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const batch = Array.isArray(body.messages)
          ? (body.messages as BridgeStoredMessage[])
          : body.subject || body.body
            ? [body as unknown as BridgeStoredMessage]
            : [];
        const merged = dedupeBridgeMessages([...batch, ...ingestedMessages]);
        ingestedMessages.length = 0;
        ingestedMessages.push(...merged);
        broadcastSseSnapshot(rootDir);
        sendJson(res, 200, {
          ok: true,
          connected: true,
          bridgeReachable: true,
          ingestedCount: batch.length,
          totalStored: ingestedMessages.length,
        });
        return;
      }

      if (
        urlPath === '/api/v1/workspace/gmail/fetch' ||
        urlPath === '/api/v1/workspace/gmail/messages'
      ) {
        const body = req.method === 'POST' ? await readJsonBody(req) : {};
        const query =
          typeof body.query === 'string' && body.query.trim()
            ? body.query.trim()
            : 'in:anywhere from:(nws.seattle@noaa.gov OR noreply@everbridge.net OR info@pdc.org OR ens@ens.usgs.gov)';
        const limit = Math.min(50, Math.max(1, Number(body.limit) || 25));

        if (upstreamUrl) {
          try {
            const upstreamRes = await fetch(`${upstreamUrl}/gmail/fetch`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...body, query, limit }),
            });
            if (upstreamRes.ok) {
              const data = (await upstreamRes.json()) as Record<string, unknown>;
              const upstreamMsgs = Array.isArray(data.messages)
                ? dedupeBridgeMessages(data.messages as BridgeStoredMessage[]).slice(0, limit)
                : [];
              sendJson(res, 200, {
                ...data,
                connected: true,
                bridgeReachable: true,
                mode: 'UPSTREAM_BRIDGE',
                mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
                messages: upstreamMsgs,
              });
              return;
            }
          } catch {
            // Fall through to next configured source
          }
        }

        if (accessToken) {
          try {
            const messages = dedupeBridgeMessages(
              await fetchFromGmailRestApi(accessToken, query, limit)
            ).slice(0, limit);
            sendJson(res, 200, {
              connected: true,
              bridgeReachable: true,
              mode: 'LIVE_GMAIL_API',
              mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
              messages,
            });
            return;
          } catch (err) {
            sendJson(res, 200, {
              connected: false,
              bridgeReachable: true,
              mode: 'STANDBY_LOCAL',
              mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
              messages: [],
              error: err instanceof Error ? err.message : 'Gmail API fetch failed',
            });
            return;
          }
        }

        if (localFile.exists || ingestedMessages.length > 0) {
          const combined = snap.combined.slice(0, limit);
          sendJson(res, 200, {
            connected: true,
            bridgeReachable: true,
            mode: 'LOCAL_BRIDGE_FILE',
            mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
            messages: combined,
          });
          return;
        }

        sendJson(res, 200, {
          connected: false,
          bridgeReachable: true,
          mode: 'STANDBY_LOCAL',
          mailboxes: [...MONITORED_CASCADIA_MAILBOXES],
          messages: [],
        });
        return;
      }

      next();
    });
  };

  return {
    name: 'cem-local-gmail-bridge',
    configureServer(server) {
      attachMiddleware(server.middlewares, server.config.root);
      server.httpServer?.once('close', () => {
        fileWatcher?.close();
        fileWatcher = null;
        sseClients.clear();
      });
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, server.config.root);
      server.httpServer?.once('close', () => {
        fileWatcher?.close();
        fileWatcher = null;
        sseClients.clear();
      });
    },
  };
}
