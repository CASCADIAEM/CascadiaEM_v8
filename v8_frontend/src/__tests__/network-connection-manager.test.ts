import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ExerciseProvider } from '../context/ExerciseContext';
import { createInitialSeedSnapshot } from '../db/seedData';
import {
  buildConnectionDiagnosticReport,
  buildHifldProbeUrl,
  buildNifcProbeUrl,
  runNetworkConnectionCheck,
  type FetchLike,
} from '../modules/networkConnection/connectionProbeEngine';
import { NetworkConnectionManagerView } from '../modules/networkConnection/NetworkConnectionManagerView';
import { EOC_MODULE_REGISTRY } from '../registry/ModuleRegistry';
import { DEFAULT_ACTIVE_MODULE_IDS } from '../components/shell/sidebarTreeConfig';

describe('Network Connection Manager (On-Demand Probes, Local-First Sync & WCAG UI)', () => {
  it('registers network-connection-manager as a modular core slice in the registry and sidebar', () => {
    const mod = EOC_MODULE_REGISTRY.find((m) => m.id === 'network-connection-manager');
    expect(mod).toBeDefined();
    expect(mod?.name).toBe('Network Connection Manager');
    expect(mod?.category).toBe('core');
    expect(DEFAULT_ACTIVE_MODULE_IDS).toContain('network-connection-manager');
  });

  it('enforces direct official endpoints with 90-day NIFC filter, active services1.arcgis.com HIFLD, and zero CORS proxies', () => {
    const fixedNow = Date.parse('2026-12-12T18:00:00Z');
    const nifcUrl = buildNifcProbeUrl(fixedNow);
    const hifldUrl = buildHifldProbeUrl();

    expect(decodeURIComponent(nifcUrl)).toContain('FireDiscoveryDateTime >=');
    expect(nifcUrl).toContain('resultRecordCount=1');
    expect(nifcUrl).not.toContain('corsproxy');
    expect(nifcUrl).not.toContain('allorigins');

    expect(hifldUrl).toContain('services1.arcgis.com');
    expect(hifldUrl).toContain('resultRecordCount=1');
    expect(hifldUrl).not.toContain('hifld-geoplatform.opendata.arcgis.com');
  });

  it('reports Nominal health across WAN, SQLite, PowerSync, hazard feeds, MLX, MeshCore, and Nomad Vault when reachable', async () => {
    const mockFetch: FetchLike = async (url) => {
      if (url.includes('/api/v1/appliance/status')) {
        return new Response(
          JSON.stringify({
            vault_free_gb: 210.5,
            vault_total_gb: 500,
            profiles: { meshcore: true, 'nomad-vault': true },
            services: [
              { id: 'powersync', name: 'PowerSync Service (:8085)', status: 'ONLINE' },
              { id: 'management-api', name: 'Local Management API (:5001)', status: 'ONLINE' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/v1/maps/mbtiles')) {
        return new Response(JSON.stringify({ maps: [{ id: 'edmonds-topo' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/v1/workspace/status')) {
        return new Response(JSON.stringify({ connected: true, messageCount: 4 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('127.0.0.1:8000/v1/models')) {
        return new Response(JSON.stringify({ data: [{ id: 'mlx-qwen' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ features: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const snap = await runNetworkConnectionCheck({
      exerciseFlag: 0,
      ledgerSnapshot: createInitialSeedSnapshot(),
      browserOnline: true,
      includeRemoteHazardProbes: true,
      fetchImpl: mockFetch,
      broadcastResult: false,
    });

    expect(snap.overallState).toBe('NOMINAL');
    expect(snap.overallLabel).toBe('Nominal');
    expect(snap.localSqliteReady).toBe(true);
    expect(snap.powersyncState).toBe('NOMINAL');
    expect(snap.aiFailoverMode).toBe('LOCAL_MLX_READY');
    expect(snap.profiles).toEqual({ meshcore: true, nomadVault: true });

    const diag = buildConnectionDiagnosticReport(snap);
    expect(diag).toContain('Overall Health: NOMINAL');
    expect(diag).toContain('MeshCore: ENABLED');
    expect(diag).toContain('Nomad Vault: ENABLED');
    expect(diag).toContain('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');
  });

  it('degrades gracefully when WAN and loopback services are offline while keeping Local SQLite ready', async () => {
    const failingFetch: FetchLike = async () => {
      throw new Error('Network unreachable');
    };

    const snap = await runNetworkConnectionCheck({
      exerciseFlag: 1,
      ledgerSnapshot: createInitialSeedSnapshot(),
      browserOnline: false,
      includeRemoteHazardProbes: true,
      fetchImpl: failingFetch,
      broadcastResult: false,
    });

    expect(snap.browserOnline).toBe(false);
    expect(snap.localSqliteReady).toBe(true);
    expect(snap.overallState).toBe('DEGRADED');
    expect(snap.overallLabel).toBe('Degraded');
    expect(snap.aiFailoverMode).toBe('OFFLINE_MANUAL_FALLBACK');
    expect(snap.exerciseModeActive).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(
        ExerciseProvider,
        null,
        React.createElement(NetworkConnectionManagerView, { initialSnapshot: snap })
      )
    );
    expect(html).toContain('Network Connection Manager');
    expect(html).toContain('Run Connection Check');
    expect(html).toContain('Copy Diagnostics');
    expect(html).toContain('Export Log');
    expect(html).toContain('Local-First Ready');
    expect(html).toContain('MeshCore Off-Grid Radio Profile');
    expect(html).toContain('Nomad Offline Archive Profile');
    expect(html).toContain('role="tablist"');
  });
});
