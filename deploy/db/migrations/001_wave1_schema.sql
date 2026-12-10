-- Cascadia Emergency Management (CEM) v8.0 — Wave 1 Canonical 12-Table Schema
-- Compatible with local SQLite (WAL mode: eoc_persistent.db) & central PostgreSQL (PowerSync Sync Streams)
-- Append-only UUIDv7 tables: incident_logs, cost_entries, media_attachments, audit_trail
-- Mutable LWW tables (with audit_trail conflict logging): tenants, fema_thresholds, incidents,
--   personnel_roster, resource_catalog, mission_assignments, mission_allocations, cop_exchange_rooms

CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  jurisdiction_type TEXT NOT NULL CHECK (jurisdiction_type IN ('COUNTY', 'CITY', 'TRIBAL', 'DISTRICT', 'STATE')),
  enabled_modules_json TEXT NOT NULL DEFAULT '[]',
  sovereignty_policy_json TEXT NOT NULL DEFAULT '{"redactTribalByDefault":true}',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fema_thresholds (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  fiscal_year INTEGER NOT NULL,
  per_capita_indicator REAL NOT NULL,
  population_baseline INTEGER NOT NULL,
  calculated_threshold_usd REAL NOT NULL,
  effective_date TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  actor_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  incident_number TEXT NOT NULL,
  name TEXT NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('STEADY_STATE', 'READINESS_RESPONSE', 'RECOVERY_AAR')),
  status TEXT NOT NULL CHECK (status IN ('MONITORING', 'ACTIVE', 'DEMOBILIZING', 'CLOSED')),
  nims_type TEXT NOT NULL DEFAULT 'Type 4',
  ics_command_json TEXT NOT NULL DEFAULT '{}',
  opened_at TEXT NOT NULL,
  closed_at TEXT,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  actor_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted'))
);

CREATE TABLE IF NOT EXISTS incident_logs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  incident_id TEXT NOT NULL REFERENCES incidents(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  entry_timestamp TEXT NOT NULL,
  summary TEXT NOT NULL,
  source_attribution TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('Human-Verified', 'AI-Drafted')),
  verification_status TEXT NOT NULL DEFAULT 'UNCONFIRMED' CHECK (verification_status IN ('UNCONFIRMED', 'VERIFIED', 'REJECTED')),
  verified_by TEXT,
  verified_at TEXT,
  is_aar_observation INTEGER NOT NULL DEFAULT 0 CHECK (is_aar_observation IN (0, 1)),
  aar_category TEXT,
  is_protected_tribal_data INTEGER NOT NULL DEFAULT 0 CHECK (is_protected_tribal_data IN (0, 1)),
  actor_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS personnel_roster (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  full_name TEXT NOT NULL,
  ics_role TEXT NOT NULL CHECK (ics_role IN (
    'ADMIN', 'EOC_MANAGER', 'WATCH_OFFICER', 'FINANCE', 'PIO', 'FIELD_RESPONDER', 'LIAISON_READ_ONLY'
  )),
  affiliation_group TEXT NOT NULL,
  nims_rtlt_kind TEXT NOT NULL,
  nims_rtlt_type TEXT NOT NULL,
  standby_rate_usd REAL NOT NULL DEFAULT 0,
  response_rate_usd REAL NOT NULL DEFAULT 0,
  fringe_rate_pct REAL NOT NULL DEFAULT 0,
  availability_status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (availability_status IN ('AVAILABLE', 'STANDBY', 'ASSIGNED', 'OFF_DUTY')),
  contact_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  actor_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted'))
);

CREATE TABLE IF NOT EXISTS resource_catalog (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  asset_tag TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  fema_equipment_code TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  quantity_available INTEGER NOT NULL DEFAULT 1,
  home_location TEXT NOT NULL,
  standby_rate_usd REAL NOT NULL DEFAULT 0,
  active_rate_usd REAL NOT NULL DEFAULT 0,
  rate_unit TEXT NOT NULL DEFAULT 'HOUR' CHECK (rate_unit IN ('HOUR', 'DAY', 'FLAT')),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'STAGED', 'DEPLOYED', 'MAINTENANCE')),
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  actor_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted'))
);

CREATE TABLE IF NOT EXISTS mission_assignments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  incident_id TEXT NOT NULL REFERENCES incidents(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  mission_code TEXT NOT NULL,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'ROUTINE' CHECK (priority IN ('LIFE_SAFETY', 'URGENT', 'PRIORITY', 'ROUTINE')),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ASSIGNED', 'EN_ROUTE', 'ON_SCENE', 'COMPLETED', 'CANCELLED')),
  location_json TEXT NOT NULL DEFAULT '{}',
  op_period TEXT NOT NULL DEFAULT 'OP-1',
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  actor_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted'))
);

CREATE TABLE IF NOT EXISTS mission_allocations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  mission_id TEXT NOT NULL REFERENCES mission_assignments(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  allocation_type TEXT NOT NULL CHECK (allocation_type IN ('PERSONNEL', 'RESOURCE')),
  personnel_id TEXT REFERENCES personnel_roster(id),
  resource_id TEXT REFERENCES resource_catalog(id),
  quantity INTEGER NOT NULL DEFAULT 1,
  checked_in_at TEXT NOT NULL,
  checked_out_at TEXT,
  status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED', 'ACTIVE', 'RELEASED')),
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  actor_id TEXT NOT NULL
);

-- Metadata only: raw photo/video BLOBs are strictly prohibited in SQLite/PowerSync.
CREATE TABLE IF NOT EXISTS media_attachments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  incident_id TEXT,
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('INCIDENT_LOG', 'MISSION', 'RESOURCE', 'PERSONNEL')),
  entity_id TEXT NOT NULL,
  local_vault_path TEXT NOT NULL,
  thumb_vault_path TEXT,
  sha256_hash TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  is_protected_tribal_data INTEGER NOT NULL DEFAULT 0 CHECK (is_protected_tribal_data IN (0, 1)),
  sync_status TEXT NOT NULL DEFAULT 'VAULT_STORED' CHECK (sync_status IN ('LOCAL_QUEUED', 'VAULT_STORED')),
  actor_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cost_entries (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  incident_id TEXT NOT NULL REFERENCES incidents(id),
  mission_id TEXT REFERENCES mission_assignments(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  phase TEXT NOT NULL CHECK (phase IN ('STANDBY', 'RESPONSE', 'RECOVERY')),
  fema_category TEXT NOT NULL CHECK (fema_category IN ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'ADMIN')),
  cost_type TEXT NOT NULL CHECK (cost_type IN ('PERSONNEL', 'EQUIPMENT', 'CONTRACT', 'SUPPLY')),
  description TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_rate_usd REAL NOT NULL,
  fringe_rate_pct REAL NOT NULL DEFAULT 0,
  total_usd REAL NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted')),
  actor_id TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cop_exchange_rooms (
  id TEXT PRIMARY KEY,
  host_tenant_id TEXT NOT NULL REFERENCES tenants(id),
  incident_id TEXT NOT NULL REFERENCES incidents(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  room_name TEXT NOT NULL,
  partner_tenant_ids_json TEXT NOT NULL DEFAULT '[]',
  consent_token_hash TEXT NOT NULL,
  redaction_rules_json TEXT NOT NULL DEFAULT '{"stripInternalCostMeter":true,"redactProtectedTribalData":true}',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  actor_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_trail (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  is_exercise INTEGER NOT NULL DEFAULT 0 CHECK (is_exercise IN (0, 1)),
  event_type TEXT NOT NULL,
  entity_table TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'Human-Verified' CHECK (source_type IN ('Human-Verified', 'AI-Drafted')),
  before_json TEXT,
  after_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_incident_logs_scope ON incident_logs(tenant_id, incident_id, is_exercise, entry_timestamp);
CREATE INDEX IF NOT EXISTS idx_cost_entries_scope ON cost_entries(tenant_id, incident_id, is_exercise, fema_category);
CREATE INDEX IF NOT EXISTS idx_media_entity ON media_attachments(tenant_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_scope ON audit_trail(tenant_id, is_exercise, created_at);
