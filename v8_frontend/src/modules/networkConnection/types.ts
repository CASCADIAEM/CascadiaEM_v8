export type ConnectionHealthState = 'NOMINAL' | 'DEGRADED' | 'OFFLINE';

export type ConnectionCategory =
  | 'CONNECTIVITY_SYNC'
  | 'HAZARD_TELEMETRY'
  | 'LOCAL_OFFGRID';

export type AiFailoverMode =
  | 'LOCAL_MLX_READY'
  | 'CLOUD_PRIMARY'
  | 'OFFLINE_MANUAL_FALLBACK';

export interface ConnectionProbeItem {
  id: string;
  name: string;
  category: ConnectionCategory;
  endpoint: string;
  state: ConnectionHealthState;
  /** Plain-language non-color status text (e.g., Online, Nominal, Degraded, Syncing, Standby, Offline) */
  statusLabel: string;
  detail: string;
  tooltip: string;
  latencyMs: number | null;
  checkedAt: string;
  optional?: boolean;
}

export interface NetworkConnectionSnapshot {
  overallState: ConnectionHealthState;
  overallLabel: 'Nominal' | 'Degraded' | 'Offline';
  browserOnline: boolean;
  localSqliteReady: boolean;
  powersyncState: ConnectionHealthState;
  powersyncLabel: string;
  pendingMediaSyncCount: number;
  localRecordCount: number;
  exerciseModeActive: boolean;
  profiles: {
    meshcore: boolean;
    nomadVault: boolean;
  };
  aiFailoverMode: AiFailoverMode;
  items: ConnectionProbeItem[];
  lastCheckedAt: string;
}

export const CONNECTION_CATEGORY_LABELS: Record<ConnectionCategory, string> = {
  CONNECTIVITY_SYNC: 'Connectivity & Sync',
  HAZARD_TELEMETRY: 'Hazard & Telemetry Feeds',
  LOCAL_OFFGRID: 'Local & Off-Grid Services',
};
