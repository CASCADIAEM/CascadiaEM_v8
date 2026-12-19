import React from 'react';
import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { localGmailBridgePlugin } from '../../viteGmailBridge';
import { SidebarNavigation } from '../components/shell/SidebarNavigation';
import { BrandAttributionFooter } from '../components/shell/BrandAttributionFooter';
import {
  classifySignalCardCategory,
  HazardSignalsPanel,
} from '../modules/watchOfficer/HazardSignalsPanel';
import {
  describeSignalMapFlyTo,
  resolveSignalMapTarget,
} from '../modules/watchOfficer/signalMapTarget';
import type { HazardSignal } from '../modules/watchOfficer/types';
import {
  buildJurisdictionStatusTooltip,
  JurisdictionEocStatusBoard,
} from '../modules/watchOfficer/JurisdictionEocStatusBoard';
import {
  applySignalsToJurisdictionEocState,
  createDefaultJurisdictionEocState,
  STATUS_STALE_THRESHOLD_MS,
} from '../modules/watchOfficer/jurisdictionEocStatusStore';
import { parseGmailSignalDraft } from '../modules/escalation/workspacePayloads';
import {
  DEFAULT_TRIAGE_SETTINGS,
  evaluateSignalTriage,
  type EarthquakeSwarmCluster,
} from '../modules/watchOfficer/signalTriageEngine';
import { EOC_MODULE_REGISTRY } from '../registry/ModuleRegistry';
import { DEFAULT_ACTIVE_MODULE_IDS } from '../components/shell/sidebarTreeConfig';

function countMatches(haystack: string, pattern: RegExp): number {
  return (haystack.match(pattern) || []).length;
}

describe('Layout Deduplication: Signals Feed & Sidebar Master Settings', () => {
  it('renders Master Settings only once in the left navigation rail when drawer is open or collapsed', () => {
    const activeRegistry = EOC_MODULE_REGISTRY.filter((m) =>
      DEFAULT_ACTIVE_MODULE_IDS.includes(m.id)
    );
    const baseProps = {
      setSidebarOpen: () => {},
      activeRegistry,
      activeModuleIds: DEFAULT_ACTIVE_MODULE_IDS,
      activeModuleId: 'watch-officer-desk',
      isSettingsOpen: false,
      expandedNodes: { 'wave1-core-folder': true },
      onToggleFolder: () => {},
      onSelectModule: () => {},
      onNodeClick: () => {},
      onOpenSettings: () => {},
    };

    const expandedHtml = renderToStaticMarkup(
      React.createElement(SidebarNavigation, { ...baseProps, sidebarOpen: true })
    );
    expect(countMatches(expandedHtml, /Master Settings/g)).toBe(1);
    expect(countMatches(expandedHtml, /aria-label="Open Master Settings"/g)).toBe(0);

    const collapsedHtml = renderToStaticMarkup(
      React.createElement(SidebarNavigation, { ...baseProps, sidebarOpen: false })
    );
    expect(countMatches(collapsedHtml, /aria-label="Open Master Settings"/g)).toBe(1);
    expect(countMatches(collapsedHtml, /<span>Master Settings<\/span>/g)).toBe(0);
  });

  it('renders a single Hazard Feeds & Watch Signals section with preserved Gmail bridge bar', () => {
    const html = renderToStaticMarkup(
      React.createElement(HazardSignalsPanel, {
        addedReportSignalIds: [],
        onLogSignal: () => {},
        onPullIntoReport: () => {},
        onPromoteToAdvisory: () => {},
      })
    );

    expect(countMatches(html, /id="hazard-signals-heading"/g)).toBe(1);
    expect(countMatches(html, /Hazard Feeds &amp; Watch Signals/g)).toBe(1);
    // Removed redundant subtitle & distance pill; replaced with 4 header dashboard KPIs
    expect(html).not.toContain('On-demand USGS, NWS/NOAA, NIFC, and Workspace triage signals.');
    expect(html).not.toContain('Distance from:');
    expect(html).toContain('Urgent Items');
    expect(html).toContain('Gmails');
    expect(html).toContain('Weather Alerts');
    expect(html).toContain('Earthquakes');
    // Regional EOC Status moved from Signals panel to bottom of Report Composer
    expect(countMatches(html, /Regional EOC Status \(Report-Driven\)/g)).toBe(0);
    expect(countMatches(html, /Tribal Client Older-Dwelling Review/g)).toBe(1);
    expect(countMatches(html, /GMAIL \/ EMAIL/g)).toBe(1);
    expect(countMatches(html, /Sync Gmail/g)).toBe(1);
    // + Email Alert must stay strictly out of the primary flow (fallback only when bridge is unreachable)
    expect(countMatches(html, /\+ Email Alert/g)).toBe(0);
  });

  it('renders Dismiss and Clear All actions on Earthquake Swarm banners alongside Add Swarm to Report', () => {
    const sampleSwarms: EarthquakeSwarmCluster[] = [
      {
        id: 'swarm-47.81--122.41-3',
        regionLabel: '4 km W of Edmonds, WA',
        eventIds: ['u1', 'u2', 'u3'],
        eventCount: 3,
        minMag: 1.8,
        maxMag: 2.3,
        centerLat: 47.81,
        centerLon: -122.41,
        windowHours: 2.1,
        earliestTimestamp: '2026-12-10T17:00:00.000Z',
        latestTimestamp: '2026-12-10T19:06:00.000Z',
        isPnwPriorityZone: true,
        summary: 'Earthquake swarm detected near 4 km W of Edmonds, WA.',
      },
      {
        id: 'swarm-51.88--176.65-4',
        regionLabel: '44 km SE of Adak, Alaska',
        eventIds: ['a1', 'a2', 'a3', 'a4'],
        eventCount: 4,
        minMag: 3.1,
        maxMag: 4.4,
        centerLat: 51.88,
        centerLon: -176.65,
        windowHours: 1.5,
        earliestTimestamp: '2026-12-10T17:30:00.000Z',
        latestTimestamp: '2026-12-10T19:00:00.000Z',
        isPnwPriorityZone: false,
        summary: 'Earthquake swarm detected near 44 km SE of Adak, Alaska.',
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(JurisdictionEocStatusBoard, {
        state: createDefaultJurisdictionEocState(),
        swarms: sampleSwarms,
        onUpdateJurisdiction: () => {},
        onUpdateAwc: () => {},
        onAddSwarmToReport: () => {},
        onDismissSwarm: () => {},
        onClearAllSwarms: () => {},
      })
    );

    expect(html).toContain('EARTHQUAKE SWARM DETECTED (2)');
    expect(countMatches(html, /Add Swarm to Report/g)).toBe(2);
    expect(countMatches(html, />Dismiss<\/span>/g)).toBe(2);
    expect(countMatches(html, />Clear All<\/span>/g)).toBe(1);
  });

  it('preserves canonical Cascadia EM POC and copyright attribution in the footer', () => {
    const footerHtml = renderToStaticMarkup(
      React.createElement(BrandAttributionFooter, { compact: true })
    );
    expect(footerHtml).toContain('Michael B. Fearnehough, Chief');
    expect(footerHtml).toContain(
      '© 2026 Cascadia Emergency Management, LLC. All rights reserved.'
    );
  });

  it('serves standby status and switches to connected live bridge once messages are ingested via /api/v1/workspace/gmail/ingest', async () => {
    const plugin = localGmailBridgePlugin();
    let handler: ((req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>) | null = null;
    const configureServer = plugin.configureServer as
      | ((server: {
          middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void };
          config: { root: string };
        }) => void)
      | undefined;

    configureServer?.({
      middlewares: {
        use: (fn) => {
          handler = fn;
        },
      },
      config: { root: '/tmp/cem-nonexistent-bridge-root' },
    });

    expect(handler).not.toBeNull();

    const invoke = async (method: string, url: string, body?: unknown) => {
      const req = new EventEmitter() as IncomingMessage;
      req.method = method;
      req.url = url;

      let statusCode = 200;
      let rawBody = '';
      const res = {
        get statusCode() {
          return statusCode;
        },
        set statusCode(code: number) {
          statusCode = code;
        },
        setHeader: () => res,
        end: (chunk?: string) => {
          rawBody += chunk || '';
        },
      } as unknown as ServerResponse;

      const promise = Promise.resolve(handler!(req, res, () => {}));
      if (body !== undefined) {
        req.emit('data', Buffer.from(JSON.stringify(body), 'utf8'));
      }
      req.emit('end');
      await promise;
      return { statusCode, json: JSON.parse(rawBody) as Record<string, unknown> };
    };

    const initialStatus = await invoke('GET', '/api/v1/workspace/status');
    expect(initialStatus.statusCode).toBe(200);
    expect(initialStatus.json.connected).toBe(false);
    expect(initialStatus.json.bridgeReachable).toBe(true);
    expect(initialStatus.json.mode).toBe('STANDBY_LOCAL');

    // Subscribe an SSE client to /api/v1/workspace/gmail/stream and verify instant push + multi-recipient dedup
    const sseReq = new EventEmitter() as IncomingMessage;
    sseReq.method = 'GET';
    sseReq.url = '/api/v1/workspace/gmail/stream';
    const sseChunks: string[] = [];
    const sseRes = {
      statusCode: 200,
      setHeader: () => sseRes,
      write: (chunk: string) => {
        sseChunks.push(chunk);
        return true;
      },
      end: () => {},
    } as unknown as ServerResponse;
    await Promise.resolve(handler!(sseReq, sseRes, () => {}));
    expect(sseChunks.length).toBe(1);
    expect(sseChunks[0]).toContain('event: gmail_sync');

    const ingestRes = await invoke('POST', '/api/v1/workspace/gmail/ingest', {
      messages: [
        {
          subject: '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL — WA EMD Everbridge',
          sender: 'Washington Emergency Management Division <noreply@everbridge.net>',
          mailbox: 'watchcenter@cascadia-em.com',
          body: 'SEOC Alert & Warning Center diagnostic drill for Snohomish County 98026.',
        },
        {
          subject: '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL — WA EMD Everbridge',
          sender: 'Washington Emergency Management Division <noreply@everbridge.net>',
          mailbox: 'administrator@cascadia-em.com',
          body: 'SEOC Alert & Warning Center diagnostic drill for Snohomish County 98026.',
        },
        {
          subject: '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL — WA EMD Everbridge',
          sender: 'Washington Emergency Management Division <noreply@everbridge.net>',
          mailbox: 'michael.fearnehough@cascadia-em.com',
          body: 'SEOC Alert & Warning Center diagnostic drill for Snohomish County 98026.',
        },
      ],
    });
    expect(ingestRes.statusCode).toBe(200);
    expect(ingestRes.json.connected).toBe(true);
    expect(ingestRes.json.totalStored).toBe(1);

    // SSE stream immediately received the pushed deduplicated message across all 3 Cascadia mailboxes
    expect(sseChunks.length).toBeGreaterThanOrEqual(2);
    const pushedPayloadRaw = sseChunks[sseChunks.length - 1]
      .split('\n')
      .find((line) => line.startsWith('data: '))
      ?.slice(6);
    const pushedPayload = JSON.parse(pushedPayloadRaw || '{}') as {
      connected: boolean;
      messages: Array<{ subject: string; deliveredMailboxes?: string[] }>;
    };
    expect(pushedPayload.connected).toBe(true);
    expect(pushedPayload.messages).toHaveLength(1);
    expect(pushedPayload.messages[0].deliveredMailboxes).toEqual([
      'watchcenter@cascadia-em.com',
      'administrator@cascadia-em.com',
      'michael.fearnehough@cascadia-em.com',
    ]);
    sseReq.emit('close');

    const liveStatus = await invoke('GET', '/api/v1/workspace/status');
    expect(liveStatus.json.connected).toBe(true);
    expect(liveStatus.json.mode).toBe('LOCAL_BRIDGE_FILE');

    const fetchRes = await invoke('POST', '/api/v1/workspace/gmail/fetch', { limit: 10 });
    expect(fetchRes.json.connected).toBe(true);
    expect(Array.isArray(fetchRes.json.messages)).toBe(true);
    expect((fetchRes.json.messages as Array<{ subject: string }>)).toHaveLength(1);
    expect((fetchRes.json.messages as Array<{ subject: string }>)[0].subject).toContain(
      '[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL'
    );
  });

  it('loads seeded public/gmail_inbox_bridge.json automatically via /status, /gmail/fetch, and /gmail/stream with 3-mailbox deduplication and SEOC AWC updates', async () => {
    const plugin = localGmailBridgePlugin();
    let handler: ((req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>) | null = null;
    const configureServer = plugin.configureServer as
      | ((server: {
          middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void };
          config: { root: string };
        }) => void)
      | undefined;

    configureServer?.({
      middlewares: {
        use: (fn) => {
          handler = fn;
        },
      },
      config: { root: process.cwd() },
    });

    const invoke = async (method: string, url: string, body?: unknown) => {
      const req = new EventEmitter() as IncomingMessage;
      req.method = method;
      req.url = url;
      let statusCode = 200;
      let rawBody = '';
      const res = {
        get statusCode() {
          return statusCode;
        },
        set statusCode(code: number) {
          statusCode = code;
        },
        setHeader: () => res,
        end: (chunk?: string) => {
          rawBody += chunk || '';
        },
      } as unknown as ServerResponse;

      const promise = Promise.resolve(handler!(req, res, () => {}));
      if (body !== undefined) {
        req.emit('data', Buffer.from(JSON.stringify(body), 'utf8'));
      }
      req.emit('end');
      await promise;
      return { statusCode, json: JSON.parse(rawBody) as Record<string, unknown> };
    };

    const statusRes = await invoke('GET', '/api/v1/workspace/status');
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.json.connected).toBe(true);
    expect(statusRes.json.bridgeReachable).toBe(true);
    expect(statusRes.json.mode).toBe('LOCAL_BRIDGE_FILE');
    expect(statusRes.json.messageCount).toBe(5);

    const fetchRes = await invoke('POST', '/api/v1/workspace/gmail/fetch', { limit: 25 });
    expect(fetchRes.json.connected).toBe(true);
    const messages = fetchRes.json.messages as Array<{
      subject: string;
      sender: string;
      body: string;
      receivedAt?: string;
      mailbox?: string;
      deliveredMailboxes?: string[];
      sourceUrl?: string;
      threadId?: string;
      eventId?: string;
    }>;
    expect(messages).toHaveLength(5);

    // Multi-recipient WA EMD Everbridge copies across 3 Cascadia inboxes deduplicated into 1
    const waEmdMsg = messages.find((m) => m.subject.includes('WA EMD Alert & Warning Center'));
    expect(waEmdMsg).toBeDefined();
    expect(waEmdMsg?.deliveredMailboxes).toEqual([
      'watchcenter@cascadia-em.com',
      'administrator@cascadia-em.com',
      'michael.fearnehough@cascadia-em.com',
    ]);

    // Verify all 4 official senders parse cleanly and trigger SEOC AWC + jurisdiction status
    const parsedSignals = messages.map((m) =>
      parseGmailSignalDraft(m.subject, m.sender, m.body, {
        timestampIso: m.receivedAt,
        mailbox: m.mailbox,
        deliveredMailboxes: m.deliveredMailboxes,
        sourceUrl: m.sourceUrl,
        threadId: m.threadId,
        eventId: m.eventId,
      })
    );
    expect(parsedSignals.every((s) => s.isAuthoritativeOfficial)).toBe(true);
    const { state: eocState, changed } = applySignalsToJurisdictionEocState(
      parsedSignals,
      createDefaultJurisdictionEocState()
    );
    expect(changed).toBe(true);
    expect(eocState.seocAwc.condition).toBe('OUTAGE');
    expect(eocState.jurisdictions.SEOC.status).toBe('MONITORING');
    expect(eocState.jurisdictions.KING.status).toBe('MONITORING');
    expect(eocState.jurisdictions.SNOHOMISH.status).toBe('MONITORING');

    // Verify SSE push delivers all 5 live messages immediately upon connect
    const sseReq = new EventEmitter() as IncomingMessage;
    sseReq.method = 'GET';
    sseReq.url = '/api/v1/workspace/gmail/stream';
    const sseChunks: string[] = [];
    const sseRes = {
      statusCode: 200,
      setHeader: () => sseRes,
      write: (chunk: string) => {
        sseChunks.push(chunk);
        return true;
      },
      end: () => {},
    } as unknown as ServerResponse;
    await Promise.resolve(handler!(sseReq, sseRes, () => {}));
    expect(sseChunks).toHaveLength(1);
    const dataLine = sseChunks[0]
      .split('\n')
      .find((l) => l.startsWith('data: '))
      ?.slice(6);
    const sseJson = JSON.parse(dataLine || '{}') as { connected: boolean; messages: unknown[] };
    expect(sseJson.connected).toBe(true);
    expect(sseJson.messages).toHaveLength(5);
    sseReq.emit('close');
  });

  it('assigns distinct visual categories and left-border accents for SEOC AWC, USGS ENS, KCOEM, NWS, and PDC signals', () => {
    const seocAwc = evaluateSignalTriage(
      parseGmailSignalDraft(
        'WA EMD Alert & Warning Center — Phone Disruption & Alternate Numbers',
        'Washington Emergency Management Division <noreply@everbridge.net>',
        'WA SEOC Alert & Warning Center reports primary phone line disruption.',
        { mailbox: 'watchcenter@cascadia-em.com' }
      ),
      DEFAULT_TRIAGE_SETTINGS
    );
    const seismicEns = evaluateSignalTriage(
      parseGmailSignalDraft(
        'USGS ENS: M3.1 Earthquake — 5 km NE of Edmonds, WA',
        'USGS ENS <ens@ens.usgs.gov>',
        'Depth: 9.2 km, PAGER: GREEN.',
        { mailbox: 'watchcenter@cascadia-em.com' }
      ),
      DEFAULT_TRIAGE_SETTINGS
    );
    const kcoemEm = evaluateSignalTriage(
      parseGmailSignalDraft(
        'KCOEM Duty Officer — Regional Weather Monitoring',
        'KCOEM Duty Officer <noreply@everbridge.net>',
        'King County OEM maintaining Enhanced Monitoring posture.',
        { mailbox: 'watchcenter@cascadia-em.com' }
      ),
      DEFAULT_TRIAGE_SETTINGS
    );
    const nwsWeather = evaluateSignalTriage(
      parseGmailSignalDraft(
        'NWS Seattle Weather Briefing — Coastal Wind & River Flood Watch',
        'NWS Seattle <nws.seattle@noaa.gov>',
        'Heavy rain and gusty winds expected across Puget Sound.',
        { mailbox: 'watchcenter@cascadia-em.com' }
      ),
      DEFAULT_TRIAGE_SETTINGS
    );
    const pdcAdvisory = evaluateSignalTriage(
      parseGmailSignalDraft(
        'PDC DisasterAWARE Advisory — Pacific Northwest Coastal Storm',
        'PDC DisasterAWARE <info@pdc.org>',
        'Coastal wind gusts and flood potential across western WA.',
        { mailbox: 'administrator@cascadia-em.com' }
      ),
      DEFAULT_TRIAGE_SETTINGS
    );

    const catSeoc = classifySignalCardCategory(seocAwc);
    const catSeismic = classifySignalCardCategory(seismicEns);
    const catEm = classifySignalCardCategory(kcoemEm);
    const catWeather = classifySignalCardCategory(nwsWeather);
    const catPdc = classifySignalCardCategory(pdcAdvisory);

    expect(catSeoc.label).toBe('SEOC ALERT & WARNING');
    expect(catSeoc.cardAccentClass).toBe('cem-signal-card--cat-seoc');
    expect(catSeismic.label).toBe('SEISMIC · USGS ENS');
    expect(catSeismic.cardAccentClass).toBe('cem-signal-card--cat-seismic');
    expect(catEm.label).toBe('EMERGENCY MGMT · KCOEM');
    expect(catEm.cardAccentClass).toBe('cem-signal-card--cat-em');
    expect(catWeather.label).toBe('WEATHER & FLOOD · NWS');
    expect(catWeather.cardAccentClass).toBe('cem-signal-card--cat-weather');
    expect(catPdc.label).toBe('HAZARD ADVISORY · PDC');
    expect(catPdc.cardAccentClass).toBe('cem-signal-card--cat-advisory');

    const uniqueAccents = new Set([
      catSeoc.cardAccentClass,
      catSeismic.cardAccentClass,
      catEm.cardAccentClass,
      catWeather.cardAccentClass,
      catPdc.cardAccentClass,
    ]);
    expect(uniqueAccents.size).toBe(5);
  });

  it('uses a subtle right-edge Gmail accent, caps top-right pills to severity + at most one key hazard tag, and renders secondary metadata as muted text with tooltips', () => {
    const gmailEnsElevated = parseGmailSignalDraft(
      'USGS ENS: M4.4 Earthquake — 6 km W of Edmonds, WA',
      'USGS ENS <ens@ens.usgs.gov>',
      'Depth: 11.4 km at 47.810°N, 122.410°W. PAGER: GREEN. https://earthquake.usgs.gov/earthquakes/eventpage/uw62099901',
      {
        mailbox: 'watchcenter@cascadia-em.com',
        deliveredMailboxes: [
          'watchcenter@cascadia-em.com',
          'administrator@cascadia-em.com',
        ],
        sourceUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/uw62099901',
      }
    );

    const tsunamiQuake = parseGmailSignalDraft(
      'USGS ENS: M7.1 Earthquake — Offshore Washington Coast (Tsunami Warning)',
      'USGS ENS <ens@ens.usgs.gov>',
      'Depth: 15.0 km at 47.400°N, 125.100°W. PAGER: ORANGE. Tsunami Warning issued. https://earthquake.usgs.gov/earthquakes/eventpage/uw62099902',
      {
        mailbox: 'watchcenter@cascadia-em.com',
        sourceUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/uw62099902',
      }
    );

    const html = renderToStaticMarkup(
      React.createElement(HazardSignalsPanel, {
        addedReportSignalIds: [],
        initialSignals: [gmailEnsElevated, tsunamiQuake],
        onLogSignal: () => {},
        onPullIntoReport: () => {},
        onPromoteToAdvisory: () => {},
      })
    );

    // GMAIL / EMAIL appears only once (in the top Gmail intake bar), never duplicated as a card pill
    expect(countMatches(html, /GMAIL \/ EMAIL/g)).toBe(1);
    expect(html).not.toContain('cem-gmail-pill');

    // Gmail cards carry the subtle right-edge vertical accent + Source: Gmail inbox feed tooltip
    expect(countMatches(html, /cem-signal-card--gmail-source/g)).toBe(2);
    expect(html).toContain('Source: Gmail inbox feed');

    // Gmail cards express priority via the bold vertical left-edge EMAIL banner (no duplicate severity pill)
    // Tsunami card retains single key hazard tag (TSUNAMI) in top-right
    expect(countMatches(html, /data-signal-source-banner="EMAIL"/g)).toBe(2);
    expect(countMatches(html, /data-signal-tag="severity"/g)).toBe(0);
    expect(countMatches(html, /data-signal-tag="hazard"/g)).toBe(1);
    expect(html).toContain('>TSUNAMI<');

    // Secondary metadata renders as plain muted metadata text with hover tooltips
    expect(html).toContain('Official');
    expect(html).toContain('Authoritative official source: OFFICIAL · USGS ENS');
    expect(html).toContain('PAGER Green');
    expect(html).toContain('USGS PAGER Green');
    expect(html).toContain('PNW · Puget Sound');
    expect(html).toContain('2 Cascadia inboxes (deduped)');
    expect(html).not.toContain('>OFFICIAL · USGS ENS<');
    expect(html).not.toContain('>PAGER GREEN<');
    expect(html).not.toContain('>PNW · PUGET SOUND<');
  });

  it('renders quiet borderless Regional EOC status labels with staleness and unreported hover tooltips', () => {
    const baseState = createDefaultJurisdictionEocState();
    const staleTimestamp = new Date(Date.now() - STATUS_STALE_THRESHOLD_MS - 3_600_000).toISOString();
    const stateWithStale = {
      ...baseState,
      jurisdictions: {
        ...baseState.jurisdictions,
        SEOC: {
          ...baseState.jurisdictions.SEOC,
          status: 'MONITORING' as const,
          sourceChannel: 'SEOC_REPORT' as const,
          sourceLabel: 'SEOC Report',
          updatedAt: staleTimestamp,
          updatedBy: 'Watch Officer',
          verified: true,
        },
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(JurisdictionEocStatusBoard, {
        state: stateWithStale,
        swarms: [],
        onUpdateJurisdiction: () => {},
        onUpdateAwc: () => {},
      })
    );

    expect(html).toContain('MONITORING · STALE');
    expect(html).toContain('UNREPORTED');
    expect(html).toContain('cem-eoc-status-label--stale');
    expect(html).toContain('cem-eoc-status-label--unreported');
    // Heavy pill borders removed from status labels
    expect(html).not.toContain('border-slate-500');
    expect(html).not.toContain('border-[#FBBF24]/80');

    // Hover tooltips explain staleness and unreported states
    const staleTip = buildJurisdictionStatusTooltip(stateWithStale.jurisdictions.SEOC, true);
    const unreportedTip = buildJurisdictionStatusTooltip(
      stateWithStale.jurisdictions.SNOHOMISH,
      false
    );
    expect(staleTip).toContain('over 12 hours old (stale)');
    expect(unreportedTip).toContain('No EOC status report has been received yet');
    expect(html).toContain('over 12 hours old (stale)');
    expect(html).toContain('No EOC status report has been received yet');
  });

  it('resolves exact coordinates (with Pacific 180° normalization) and sensible regional fallbacks for all threat types', () => {
    const localQuake: HazardSignal = {
      id: 'usgs-edmonds-1',
      source: 'USGS',
      severity: 'WARNING',
      title: 'M3.8 Earthquake — 5 km W of Edmonds, WA',
      summary: 'Depth 10 km.',
      timestamp: '2026-12-11T20:00:00.000Z',
      region: '5 km W of Edmonds, WA',
      lat: 47.81,
      lon: -122.41,
      magnitude: 3.8,
    };
    const quakeTarget = resolveSignalMapTarget(localQuake);
    expect(quakeTarget.hasExactCoordinates).toBe(true);
    expect(quakeTarget.lat).toBe(47.81);
    expect(quakeTarget.lon).toBe(-122.41);
    expect(quakeTarget.pacificLon).toBeCloseTo(237.59, 4);
    expect(describeSignalMapFlyTo(quakeTarget).title).toContain('47.8100° N, 122.4100° W');

    const westPacificQuake: HazardSignal = {
      id: 'usgs-japan-1',
      source: 'USGS',
      severity: 'CRITICAL',
      title: 'M6.8 Earthquake — Off East Coast of Honshu, Japan',
      summary: 'Tsunami information statement.',
      timestamp: '2026-12-11T20:00:00.000Z',
      region: 'Off East Coast of Honshu, Japan',
      lat: 38.2,
      lon: 142.4,
      tsunamiFlag: true,
    };
    const japanTarget = resolveSignalMapTarget(westPacificQuake);
    expect(japanTarget.pacificLon).toBe(142.4);
    expect(japanTarget.enableLayers).toContain('tsunami');

    const weatherAlert: HazardSignal = {
      id: 'nws-wind-1',
      source: 'NWS_NOAA',
      severity: 'WARNING',
      title: 'High Wind Warning',
      summary: 'Gusts to 55 mph across Snohomish County and Edmonds 98026.',
      timestamp: '2026-12-11T20:05:00.000Z',
      region: 'Snohomish County; Edmonds, WA',
    };
    const weatherTarget = resolveSignalMapTarget(weatherAlert);
    expect(weatherTarget.hasExactCoordinates).toBe(false);
    expect(weatherTarget.locationLabel).toBe('Edmonds / South Snohomish, WA');
    expect(weatherTarget.pacificLon).toBeCloseTo(237.6226, 3);
    expect(describeSignalMapFlyTo(weatherTarget).title).toContain(
      'Edmonds / South Snohomish, WA region view'
    );

    const genericManual: HazardSignal = {
      id: 'manual-generic-1',
      source: 'MANUAL_WATCH',
      severity: 'ADVISORY',
      title: 'Routine Utility Liaison Check',
      summary: 'Monitoring local power substation telemetry.',
      timestamp: '2026-12-11T20:10:00.000Z',
      region: 'Local Watch Area',
    };
    const fallbackTarget = resolveSignalMapTarget(genericManual);
    expect(fallbackTarget.hasExactCoordinates).toBe(false);
    expect(fallbackTarget.locationLabel).toBe('Puget Sound, WA');
  });

  it('renders Globe fly-to on all threat cards and unifies bottom-right actions into divided logical groups with accessible tooltips', () => {
    const tsunamiQuake: HazardSignal = {
      id: 'usgs-tsunami-1',
      source: 'USGS',
      severity: 'CRITICAL',
      title: 'M7.2 Earthquake — Offshore Washington Coast',
      summary: 'Tsunami Warning issued; PAGER Orange.',
      timestamp: '2026-12-11T20:00:00.000Z',
      region: 'Offshore Washington Coast',
      lat: 47.4,
      lon: -125.1,
      magnitude: 7.2,
      pagerAlert: 'orange',
      tsunamiFlag: true,
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/uw62100001',
      sourceUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/uw62100001',
      pagerUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/uw62100001/pager',
      tsunamiUrl: 'https://www.tsunami.gov/',
    };
    const weatherAlert: HazardSignal = {
      id: 'nws-flood-1',
      source: 'NWS_NOAA',
      severity: 'WARNING',
      title: 'Flood Watch',
      summary: 'Heavy rainfall expected in King County.',
      timestamp: '2026-12-11T20:05:00.000Z',
      region: 'King County, WA',
      sourceUrl: 'https://alerts.weather.gov/cap/wa.php',
    };
    const manualSignal: HazardSignal = {
      id: 'manual-watch-1',
      source: 'MANUAL_WATCH',
      severity: 'ADVISORY',
      title: 'Substation Feeder Monitoring',
      summary: 'Utility partner monitoring feeder load.',
      timestamp: new Date().toISOString(),
      region: 'Snohomish County, WA',
      verified: false,
    };

    const html = renderToStaticMarkup(
      React.createElement(HazardSignalsPanel, {
        addedReportSignalIds: ['nws-flood-1'],
        initialSignals: [tsunamiQuake, weatherAlert, manualSignal],
        onLogSignal: () => {},
        onPullIntoReport: () => {},
        onPromoteToAdvisory: () => {},
      })
    );

    // All 3 threat cards (seismic, weather, and manual) get a Globe fly-to button
    expect(countMatches(html, /data-action="fly-to-map"/g)).toBe(3);
    expect(html).toContain('Fly to Offshore Washington Coast (47.4000° N, 125.1000° W) on Regional Hazard Map');
    expect(html).toContain('Fly to King County / Seattle Metro, WA region view on Regional Hazard Map');
    expect(html).toContain('Fly to Snohomish County, WA region view on Regional Hazard Map');

    // Logical groups & subtle vertical dividers present across cards
    expect(countMatches(html, /data-action-group="threat-map"/g)).toBe(3);
    expect(countMatches(html, /data-action-group="source-link"/g)).toBe(2); // 2 cards have sourceUrl
    expect(countMatches(html, /data-action-group="copy"/g)).toBe(3);
    expect(countMatches(html, /data-action-group="report"/g)).toBe(3);
    // Dividers: 3 on each of the 2 URL cards + 2 on the manual card without URL = 8 total
    expect(countMatches(html, /class="cem-action-divider"/g)).toBe(8);

    // Existing tsunami, PAGER, and USGS detail icons preserved inside Threat & Map group
    expect(html).toContain('Open Tsunami Message / Bulletin (NOAA / NTWC)');
    expect(html).toContain('Open USGS PAGER Impact Report (ORANGE)');
    expect(html).toContain('Open USGS Earthquake Event &amp; Telemetry Page');

    // Report group includes Add-to-report, Verify/Acknowledge, and Overflow menu on every card
    expect(countMatches(html, /data-action="add-to-report"/g)).toBe(3);
    expect(countMatches(html, /data-action="verify-acknowledge"/g)).toBe(3);
    expect(countMatches(html, /data-action="overflow-menu"/g)).toBe(3);
    expect(html).toContain('Verify and mark signal confirmed after authoritative agency cross-check');
    expect(html).toContain('Acknowledge and mark threat signal reviewed');
  });
});
