import { localLedger } from '../../db/localLedger';
import type { Wave1DatabaseSnapshot } from '../../db/types';
import { LOCAL_API_BASE } from '../../services/media/MediaVaultClient';
import { loadGoogleWorkspaceConfig } from '../../services/googleWorkspace/workspaceConfigStore';
import {
  DHS_HIFLD_HOSPITALS_URL,
  NIFC_WILDFIRE_LOOKBACK_DAYS,
} from '../GisModule/utils/hazardLayers';
import { publishEocBroadcast } from '../GisModule/utils/eocBroadcastChannel';
import type {
  AiFailoverMode,
  ConnectionHealthState,
  ConnectionProbeItem,
  NetworkConnectionSnapshot,
} from './types';

export const USGS_PROBE_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/1.0_hour.geojson';
export const NWS_PROBE_URL = 'https://api.weather.gov/alerts/active?area=WA&limit=1';
export const LOCAL_MLX_PROBE_URL = 'http://127.0.0.1:8000/v1/models';

export function buildNifcProbeUrl(nowMs = Date.now()): string {
  const ninetyDaysAgo = nowMs - NIFC_WILDFIRE_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
  return `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query?where=${encodeURIComponent(
    `FireDiscoveryDateTime >= ${ninetyDaysAgo}`
  )}&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=IncidentName&resultRecordCount=1&f=geojson`;
}

export function buildHifldProbeUrl(): string {
  return `${DHS_HIFLD_HOSPITALS_URL}&resultRecordCount=1`;
}

interface ApplianceStatusPayload {
  profiles?: { meshcore?: boolean; 'nomad-vault'?: boolean };
  services?: Array<{ id: string; name: string; status: string }>;
  vault_free_gb?: number;
  vault_total_gb?: number;
}

export interface ProbeOutcome {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  json: any | null;
  error?: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Performs a single on-demand HTTP probe with a bounded AbortController timeout.
 * Never uses public CORS proxies or background setInterval polling loops.
 */
export async function probeEndpointOnce(
  url: string,
  options: {
    headers?: Record<string, string>;
    timeoutMs?: number;
    parseJson?: boolean;
    fetchImpl?: FetchLike;
  } = {}
): Promise<ProbeOutcome> {
  const fetchFn: FetchLike | undefined =
    options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  const started = Date.now();
  if (!fetchFn) {
    return {
      ok: false,
      statusCode: null,
      latencyMs: 0,
      json: null,
      error: 'Fetch API unavailable in this environment',
    };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? 3500;
  const timer =
    controller !== null
      ? globalThis.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetchFn(url, {
      method: 'GET',
      headers: options.headers,
      signal: controller?.signal,
    });
    const latencyMs = Math.max(0, Date.now() - started);
    let json: any = null;
    if (options.parseJson && res.ok) {
      try {
        json = await res.json();
      } catch {
        json = null;
      }
    }
    return {
      ok: res.ok,
      statusCode: res.status,
      latencyMs,
      json,
      error: res.ok ? undefined : `HTTP ${res.status}`,
    };
  } catch (err) {
    const latencyMs = Math.max(0, Date.now() - started);
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Timed out after ${timeoutMs} ms`
          : err.message
        : 'Connection unreachable';
    return {
      ok: false,
      statusCode: null,
      latencyMs,
      json: null,
      error: msg,
    };
  } finally {
    if (timer !== null) {
      globalThis.clearTimeout(timer);
    }
  }
}

export function deriveOverallConnectionState(params: {
  browserOnline: boolean;
  localSqliteReady: boolean;
  items: ConnectionProbeItem[];
}): { state: ConnectionHealthState; label: 'Nominal' | 'Degraded' | 'Offline' } {
  const { browserOnline, localSqliteReady, items } = params;
  if (!localSqliteReady && !browserOnline) {
    return { state: 'OFFLINE', label: 'Offline' };
  }
  if (!browserOnline) {
    // Local SQLite still keeps core EOC operations working, so WAN loss is Degraded (Local-First)
    return { state: 'DEGRADED', label: 'Degraded' };
  }
  const coreItems = items.filter((item) => !item.optional);
  const anyCoreOffline = coreItems.some((item) => item.state === 'OFFLINE');
  const anyCoreDegraded = coreItems.some((item) => item.state === 'DEGRADED');
  if (anyCoreOffline || anyCoreDegraded) {
    return { state: 'DEGRADED', label: 'Degraded' };
  }
  return { state: 'NOMINAL', label: 'Nominal' };
}

function resolveLocalBridgeStatusUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    return `${window.location.origin}/api/v1/workspace/status`;
  }
  const cfg = loadGoogleWorkspaceConfig();
  return `${(cfg.mcpBridgeUrl || `${LOCAL_API_BASE}/api/v1/workspace`).replace(/\/$/, '')}/status`;
}

function readTenantFallbackProfiles(snapshot: Wave1DatabaseSnapshot): {
  meshcore: boolean;
  nomadVault: boolean;
} {
  try {
    const tenant = snapshot.tenants[0];
    if (!tenant?.sovereignty_policy_json) return { meshcore: false, nomadVault: false };
    const parsed = JSON.parse(tenant.sovereignty_policy_json) as {
      optionalProfiles?: { meshcore?: boolean; 'nomad-vault'?: boolean };
    };
    return {
      meshcore: Boolean(parsed.optionalProfiles?.meshcore),
      nomadVault: Boolean(parsed.optionalProfiles?.['nomad-vault']),
    };
  } catch {
    return { meshcore: false, nomadVault: false };
  }
}

export interface RunNetworkCheckOptions {
  exerciseFlag: 0 | 1;
  ledgerSnapshot?: Wave1DatabaseSnapshot;
  browserOnline?: boolean;
  includeRemoteHazardProbes?: boolean;
  fetchImpl?: FetchLike;
  broadcastResult?: boolean;
}

/**
 * Operator-triggered connection and sync health check across:
 * 1. Browser WAN, local SQLite (eoc_persistent.db), and PowerSync sync readiness
 * 2. Official keyless hazard/telemetry endpoints (direct only, zero CORS proxies)
 * 3. Local 127.0.0.1 management API, MBTiles map server, Gmail bridge, Local AI/MLX,
 *    and optional off-grid profiles (meshcore / nomad-vault)
 */
export async function runNetworkConnectionCheck(
  options: RunNetworkCheckOptions
): Promise<NetworkConnectionSnapshot> {
  const checkedAt = new Date().toISOString();
  const browserOnline =
    options.browserOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
  const ledgerSnap = options.ledgerSnapshot ?? localLedger.getSnapshot();
  const scopedIncidents = ledgerSnap.incidents.filter((i) => i.is_exercise === options.exerciseFlag);
  const scopedLogs = ledgerSnap.incident_logs.filter((l) => l.is_exercise === options.exerciseFlag);
  const scopedCosts = ledgerSnap.cost_entries.filter((c) => c.is_exercise === options.exerciseFlag);
  const scopedMedia = ledgerSnap.media_attachments.filter(
    (m) => m.is_exercise === options.exerciseFlag
  );
  const pendingMediaSyncCount = scopedMedia.filter((m) => m.sync_status === 'LOCAL_QUEUED').length;
  const localRecordCount =
    scopedIncidents.length + scopedLogs.length + scopedCosts.length + scopedMedia.length;
  const localSqliteReady = Array.isArray(ledgerSnap.tenants) && ledgerSnap.tenants.length > 0;
  const fallbackProfiles = readTenantFallbackProfiles(ledgerSnap);

  const includeRemote = options.includeRemoteHazardProbes ?? true;
  const fetchImpl = options.fetchImpl;
  const bridgeUrl = resolveLocalBridgeStatusUrl();
  const nifcUrl = buildNifcProbeUrl();
  const hifldUrl = buildHifldProbeUrl();

  const [
    applianceProbe,
    mbtilesProbe,
    gmailBridgeProbe,
    mlxProbe,
    usgsProbe,
    nwsProbe,
    nifcProbe,
    hifldProbe,
  ] = await Promise.all([
    probeEndpointOnce(`${LOCAL_API_BASE}/api/v1/appliance/status`, {
      parseJson: true,
      timeoutMs: 2500,
      fetchImpl,
    }),
    probeEndpointOnce(`${LOCAL_API_BASE}/api/v1/maps/mbtiles`, {
      parseJson: true,
      timeoutMs: 2500,
      fetchImpl,
    }),
    probeEndpointOnce(bridgeUrl, {
      parseJson: true,
      timeoutMs: 2500,
      fetchImpl,
    }),
    probeEndpointOnce(LOCAL_MLX_PROBE_URL, {
      parseJson: true,
      timeoutMs: 1800,
      fetchImpl,
    }),
    includeRemote && browserOnline
      ? probeEndpointOnce(USGS_PROBE_URL, { timeoutMs: 3500, fetchImpl })
      : Promise.resolve<ProbeOutcome>({
          ok: false,
          statusCode: null,
          latencyMs: 0,
          json: null,
          error: browserOnline ? 'Skipped (local-only check)' : 'Browser WAN offline',
        }),
    includeRemote && browserOnline
      ? probeEndpointOnce(NWS_PROBE_URL, {
          headers: { Accept: 'application/geo+json' },
          timeoutMs: 3500,
          fetchImpl,
        })
      : Promise.resolve<ProbeOutcome>({
          ok: false,
          statusCode: null,
          latencyMs: 0,
          json: null,
          error: browserOnline ? 'Skipped (local-only check)' : 'Browser WAN offline',
        }),
    includeRemote && browserOnline
      ? probeEndpointOnce(nifcUrl, { timeoutMs: 3500, fetchImpl })
      : Promise.resolve<ProbeOutcome>({
          ok: false,
          statusCode: null,
          latencyMs: 0,
          json: null,
          error: browserOnline ? 'Skipped (local-only check)' : 'Browser WAN offline',
        }),
    includeRemote && browserOnline
      ? probeEndpointOnce(hifldUrl, { timeoutMs: 3500, fetchImpl })
      : Promise.resolve<ProbeOutcome>({
          ok: false,
          statusCode: null,
          latencyMs: 0,
          json: null,
          error: browserOnline ? 'Skipped (local-only check)' : 'Browser WAN offline',
        }),
  ]);

  const applianceData = (applianceProbe.json || null) as ApplianceStatusPayload | null;
  const profiles = {
    meshcore: applianceData?.profiles?.meshcore ?? fallbackProfiles.meshcore,
    nomadVault: applianceData?.profiles?.['nomad-vault'] ?? fallbackProfiles.nomadVault,
  };

  const powersyncSvc = applianceData?.services?.find((s) => s.id === 'powersync');
  const powersyncOnline = powersyncSvc?.status === 'ONLINE';
  const powersyncState: ConnectionHealthState = powersyncOnline
    ? pendingMediaSyncCount > 0
      ? 'DEGRADED'
      : 'NOMINAL'
    : browserOnline
      ? 'DEGRADED'
      : 'OFFLINE';
  const powersyncLabel = powersyncOnline
    ? pendingMediaSyncCount > 0
      ? 'Syncing'
      : 'Online'
    : localSqliteReady
      ? 'Standby · Local-First'
      : 'Disconnected';

  const aiFailoverMode: AiFailoverMode = mlxProbe.ok
    ? 'LOCAL_MLX_READY'
    : browserOnline
      ? 'CLOUD_PRIMARY'
      : 'OFFLINE_MANUAL_FALLBACK';

  const items: ConnectionProbeItem[] = [
    // 1. Connectivity & Sync
    {
      id: 'browser-wan',
      name: 'Browser / WAN Connectivity',
      category: 'CONNECTIVITY_SYNC',
      endpoint: 'navigator.onLine',
      state: browserOnline ? 'NOMINAL' : 'OFFLINE',
      statusLabel: browserOnline ? 'Online' : 'Offline',
      detail: browserOnline
        ? 'External WAN reachable for on-demand hazard feeds and partner sync.'
        : 'WAN disconnected — operating in local-first offline mode with SQLite persistence.',
      tooltip:
        'Reflects browser network reachability. Core Watch Center logging and report drafting continue offline.',
      latencyMs: null,
      checkedAt,
    },
    {
      id: 'local-sqlite',
      name: 'Local SQLite Ledger (eoc_persistent.db)',
      category: 'CONNECTIVITY_SYNC',
      endpoint: 'IndexedDB / localStorage WAL snapshot',
      state: localSqliteReady ? 'NOMINAL' : 'OFFLINE',
      statusLabel: localSqliteReady ? 'Nominal · Local-First Ready' : 'Offline',
      detail: `${localRecordCount} active record(s) in ${
        options.exerciseFlag === 1 ? 'Exercise Mode' : 'Live Operations'
      } (${scopedLogs.length} logs, ${scopedMedia.length} media metadata items).`,
      tooltip:
        'Primary local-first operational ledger. All reads and writes hit local storage first with zero cloud polling.',
      latencyMs: 0,
      checkedAt,
    },
    {
      id: 'powersync-engine',
      name: 'PowerSync & PostgreSQL Sync Stream',
      category: 'CONNECTIVITY_SYNC',
      endpoint: '127.0.0.1:8085 (PowerSync) / :5432 (WAL)',
      state: powersyncState,
      statusLabel: powersyncLabel,
      detail: powersyncOnline
        ? pendingMediaSyncCount > 0
          ? `PowerSync online; ${pendingMediaSyncCount} queued media attachment(s) awaiting vault sync.`
          : 'PowerSync WAL sync stream reachable with zero pending local media uploads.'
        : `PowerSync on standby; ${pendingMediaSyncCount} queued media item(s) safely buffered locally.`,
      tooltip:
        'Synchronizes local SQLite WAL records to central PostgreSQL when online without interrupting local operations.',
      latencyMs: applianceProbe.ok ? applianceProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },

    // 2. Configured Hazard & Telemetry Endpoints
    {
      id: 'usgs-seismic',
      name: 'USGS Real-Time Seismic Feed',
      category: 'HAZARD_TELEMETRY',
      endpoint: USGS_PROBE_URL,
      state: usgsProbe.ok ? 'NOMINAL' : browserOnline ? 'DEGRADED' : 'OFFLINE',
      statusLabel: usgsProbe.ok ? 'Online' : browserOnline ? 'Degraded' : 'Offline',
      detail: usgsProbe.ok
        ? `Direct GeoJSON feed verified (${usgsProbe.latencyMs} ms).`
        : `Unavailable: ${usgsProbe.error || 'unreachable'}. Cached watch signals remain viewable.`,
      tooltip:
        'Official USGS earthquake GeoJSON endpoint queried on demand (zero background polling).',
      latencyMs: usgsProbe.ok ? usgsProbe.latencyMs : null,
      checkedAt,
    },
    {
      id: 'nws-alerts',
      name: 'NWS / NOAA Weather Alerts API',
      category: 'HAZARD_TELEMETRY',
      endpoint: NWS_PROBE_URL,
      state: nwsProbe.ok ? 'NOMINAL' : browserOnline ? 'DEGRADED' : 'OFFLINE',
      statusLabel: nwsProbe.ok ? 'Online' : browserOnline ? 'Degraded' : 'Offline',
      detail: nwsProbe.ok
        ? `Direct WA/OR alert polygon endpoint verified (${nwsProbe.latencyMs} ms).`
        : `Unavailable: ${nwsProbe.error || 'unreachable'}.`,
      tooltip: 'Official api.weather.gov GeoJSON endpoint capped via limit=1 during diagnostics.',
      latencyMs: nwsProbe.ok ? nwsProbe.latencyMs : null,
      checkedAt,
    },
    {
      id: 'nifc-wildfire',
      name: 'NIFC Active Wildfires (90-Day Rolling)',
      category: 'HAZARD_TELEMETRY',
      endpoint: 'services3.arcgis.com · WFIGS_Interagency_Perimeters_Current',
      state: nifcProbe.ok ? 'NOMINAL' : browserOnline ? 'DEGRADED' : 'OFFLINE',
      statusLabel: nifcProbe.ok ? 'Online' : browserOnline ? 'Degraded' : 'Offline',
      detail: nifcProbe.ok
        ? `90-day rolling FireDiscoveryDateTime query verified (${nifcProbe.latencyMs} ms).`
        : `Unavailable: ${nifcProbe.error || 'unreachable'}.`,
      tooltip:
        'Enforces mandatory 90-day UNIX epoch filter and resultRecordCount=1 cap to prevent oversized payloads.',
      latencyMs: nifcProbe.ok ? nifcProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },
    {
      id: 'dhs-hifld',
      name: 'DHS HIFLD Trauma Hospitals',
      category: 'HAZARD_TELEMETRY',
      endpoint: 'services1.arcgis.com · Hospitals_1 FeatureServer',
      state: hifldProbe.ok ? 'NOMINAL' : browserOnline ? 'DEGRADED' : 'OFFLINE',
      statusLabel: hifldProbe.ok ? 'Online' : browserOnline ? 'Degraded' : 'Offline',
      detail: hifldProbe.ok
        ? `Active services1.arcgis.com infrastructure endpoint verified (${hifldProbe.latencyMs} ms).`
        : `Unavailable: ${hifldProbe.error || 'unreachable'}.`,
      tooltip:
        'Verified active services1.arcgis.com FeatureServer for critical trauma hospital infrastructure.',
      latencyMs: hifldProbe.ok ? hifldProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },

    // 3. Local & Off-Grid Services
    {
      id: 'local-management-api',
      name: 'Local Management & NVMe Vault API',
      category: 'LOCAL_OFFGRID',
      endpoint: `${LOCAL_API_BASE}/api/v1/appliance/status`,
      state: applianceProbe.ok ? 'NOMINAL' : 'OFFLINE',
      statusLabel: applianceProbe.ok ? 'Online' : 'Offline',
      detail: applianceProbe.ok
        ? `Loopback API active (${applianceProbe.latencyMs} ms)${
            typeof applianceData?.vault_free_gb === 'number'
              ? ` · ${applianceData.vault_free_gb} GB vault free`
              : ''
          }.`
        : `Loopback API (:5001) not running (${applianceProbe.error || 'disconnected'}).`,
      tooltip:
        'Local Flask management service powering NVMe media uploads, backup snapshots, and profile toggles.',
      latencyMs: applianceProbe.ok ? applianceProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },
    {
      id: 'local-mbtiles',
      name: 'Local Offline MBTiles Map Server',
      category: 'LOCAL_OFFGRID',
      endpoint: `${LOCAL_API_BASE}/api/v1/maps/mbtiles`,
      state: mbtilesProbe.ok ? 'NOMINAL' : 'OFFLINE',
      statusLabel: mbtilesProbe.ok ? 'Online' : 'Offline',
      detail: mbtilesProbe.ok
        ? `Local tile vault reachable (${
            Array.isArray(mbtilesProbe.json?.maps) ? mbtilesProbe.json.maps.length : 0
          } MBTiles pack(s), ${mbtilesProbe.latencyMs} ms).`
        : 'Local MBTiles server offline; offline vector grid fallback remains active.',
      tooltip:
        'Serves offline T.REX / county topographic MBTiles directly over 127.0.0.1 in Local Web Mercator mode.',
      latencyMs: mbtilesProbe.ok ? mbtilesProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },
    {
      id: 'local-gmail-bridge',
      name: 'Local Gmail Alert Intake Bridge',
      category: 'LOCAL_OFFGRID',
      endpoint: bridgeUrl,
      state: gmailBridgeProbe.ok
        ? gmailBridgeProbe.json?.connected
          ? 'NOMINAL'
          : 'DEGRADED'
        : 'OFFLINE',
      statusLabel: gmailBridgeProbe.ok
        ? gmailBridgeProbe.json?.connected
          ? 'Online'
          : 'Standby'
        : 'Offline',
      detail: gmailBridgeProbe.ok
        ? gmailBridgeProbe.json?.connected
          ? `Connected (${gmailBridgeProbe.json?.messageCount ?? 0} ingested alert(s), ${gmailBridgeProbe.latencyMs} ms).`
          : `Bridge reachable in standby (${gmailBridgeProbe.latencyMs} ms).`
        : 'Local Gmail bridge unreachable; manual email alert paste remains available.',
      tooltip:
        'Local loopback bridge for on-demand and SSE Gmail alert intake across Cascadia Watch Center mailboxes.',
      latencyMs: gmailBridgeProbe.ok ? gmailBridgeProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },
    {
      id: 'local-ai-mlx',
      name: 'Local AI / MLX Failover Runtime',
      category: 'LOCAL_OFFGRID',
      endpoint: LOCAL_MLX_PROBE_URL,
      state: mlxProbe.ok ? 'NOMINAL' : browserOnline ? 'DEGRADED' : 'OFFLINE',
      statusLabel: mlxProbe.ok
        ? 'Online · Local MLX Ready'
        : browserOnline
          ? 'Standby · Cloud Primary'
          : 'Offline · Manual Mode',
      detail: mlxProbe.ok
        ? `Local MLX / OpenAI-compatible server active (${mlxProbe.latencyMs} ms) for offline drafting failover.`
        : browserOnline
          ? 'Local MLX server not started; cloud/template drafting available while WAN is online.'
          : 'Local MLX server offline; manual NIMS templates and deterministic auto-populate remain operational.',
      tooltip:
        'Optional Apple Silicon MLX local inference endpoint for air-gapped or WAN-outage drafting failover.',
      latencyMs: mlxProbe.ok ? mlxProbe.latencyMs : null,
      checkedAt,
      optional: true,
    },
    {
      id: 'profile-meshcore',
      name: 'MeshCore Off-Grid Radio Profile',
      category: 'LOCAL_OFFGRID',
      endpoint: 'Docker profile: meshcore',
      state: profiles.meshcore ? 'NOMINAL' : 'DEGRADED',
      statusLabel: profiles.meshcore ? 'Enabled' : 'Standby · Disabled',
      detail: profiles.meshcore
        ? 'MeshCore off-grid radio messaging bridge profile is enabled.'
        : 'Optional off-grid mesh radio add-on is disabled (toggle in Local System & Backups).',
      tooltip:
        'Jurisdiction-toggleable off-grid LoRa/MeshCore radio bridge for WAN-denied field messaging.',
      latencyMs: null,
      checkedAt,
      optional: true,
    },
    {
      id: 'profile-nomad-vault',
      name: 'Nomad Offline Archive Profile',
      category: 'LOCAL_OFFGRID',
      endpoint: 'Docker profile: nomad-vault',
      state: profiles.nomadVault ? 'NOMINAL' : 'DEGRADED',
      statusLabel: profiles.nomadVault ? 'Enabled' : 'Standby · Disabled',
      detail: profiles.nomadVault
        ? 'Nomad Vault offline reference archive and media sync profile is enabled.'
        : 'Optional Nomad offline archive add-on is disabled (toggle in Local System & Backups).',
      tooltip:
        'Jurisdiction-toggleable offline archive for SOP manuals, reference libraries, and NVMe media sync.',
      latencyMs: null,
      checkedAt,
      optional: true,
    },
  ];

  const overall = deriveOverallConnectionState({
    browserOnline,
    localSqliteReady,
    items,
  });

  const snapshot: NetworkConnectionSnapshot = {
    overallState: overall.state,
    overallLabel: overall.label,
    browserOnline,
    localSqliteReady,
    powersyncState,
    powersyncLabel,
    pendingMediaSyncCount,
    localRecordCount,
    exerciseModeActive: options.exerciseFlag === 1,
    profiles,
    aiFailoverMode,
    items,
    lastCheckedAt: checkedAt,
  };

  if (options.broadcastResult !== false) {
    publishEocBroadcast({ type: 'NETWORK_HEALTH_UPDATED', snapshot });
  }

  return snapshot;
}

/**
 * Formats a clean, plain-language diagnostic report for clipboard copy or local download.
 * Never includes credentials, tokens, or sensitive PII.
 */
export function buildConnectionDiagnosticReport(snapshot: NetworkConnectionSnapshot): string {
  const lines: string[] = [
    'CASCADIA EMERGENCY MANAGEMENT v8.0 — NETWORK CONNECTION DIAGNOSTIC REPORT',
    '=========================================================================',
    `Checked At: ${snapshot.lastCheckedAt}`,
    `Mode: ${snapshot.exerciseModeActive ? 'EXERCISE MODE (Drill Isolated)' : 'LIVE OPERATIONS'}`,
    `Overall Health: ${snapshot.overallLabel.toUpperCase()} (${snapshot.overallState})`,
    `Browser WAN: ${snapshot.browserOnline ? 'ONLINE' : 'OFFLINE'} | Local SQLite: ${
      snapshot.localSqliteReady ? 'READY' : 'UNAVAILABLE'
    } (${snapshot.localRecordCount} records)`,
    `PowerSync: ${snapshot.powersyncLabel} | Pending Media Uploads: ${snapshot.pendingMediaSyncCount}`,
    `AI Failover Mode: ${snapshot.aiFailoverMode} | MeshCore: ${
      snapshot.profiles.meshcore ? 'ENABLED' : 'DISABLED'
    } | Nomad Vault: ${snapshot.profiles.nomadVault ? 'ENABLED' : 'DISABLED'}`,
    '',
    'ENDPOINT & SERVICE CHECKS',
    '-------------------------',
  ];

  for (const item of snapshot.items) {
    const latency = item.latencyMs !== null ? ` (${item.latencyMs} ms)` : '';
    lines.push(
      `[${item.state}] ${item.name} — ${item.statusLabel}${latency}\n  Endpoint: ${item.endpoint}\n  Detail: ${item.detail}`
    );
  }

  lines.push(
    '',
    '© 2026 Cascadia Emergency Management, LLC. All rights reserved.'
  );
  return lines.join('\n');
}
