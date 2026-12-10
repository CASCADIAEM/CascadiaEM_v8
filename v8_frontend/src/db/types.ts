export type SourceType = 'Human-Verified' | 'AI-Drafted';

export type IcsRole =
  | 'ADMIN'
  | 'EOC_MANAGER'
  | 'WATCH_OFFICER'
  | 'FINANCE'
  | 'PIO'
  | 'FIELD_RESPONDER'
  | 'LIAISON_READ_ONLY';

export type OperationalPhase = 'STEADY_STATE' | 'READINESS_RESPONSE' | 'RECOVERY_AAR';
export type FemaCategory = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'ADMIN';

export interface TenantRecord {
  id: string;
  name: string;
  jurisdiction_type: 'COUNTY' | 'CITY' | 'TRIBAL' | 'DISTRICT' | 'STATE';
  enabled_modules_json: string;
  sovereignty_policy_json: string;
  updated_at: string;
}

export interface FemaThresholdRecord {
  id: string;
  tenant_id: string;
  fiscal_year: number;
  per_capita_indicator: number;
  population_baseline: number;
  calculated_threshold_usd: number;
  effective_date: string;
  updated_at: string;
  actor_id: string;
}

export interface IncidentRecord {
  id: string;
  tenant_id: string;
  is_exercise: 0 | 1;
  incident_number: string;
  name: string;
  phase: OperationalPhase;
  status: 'MONITORING' | 'ACTIVE' | 'DEMOBILIZING' | 'CLOSED';
  nims_type: string;
  ics_command_json: string;
  opened_at: string;
  closed_at: string | null;
  updated_at: string;
  version: number;
  actor_id: string;
  source_type: SourceType;
}

export interface IncidentLogRecord {
  id: string;
  tenant_id: string;
  incident_id: string;
  is_exercise: 0 | 1;
  entry_timestamp: string;
  summary: string;
  source_attribution: string;
  source_type: SourceType;
  verification_status: 'UNCONFIRMED' | 'VERIFIED' | 'REJECTED';
  verified_by: string | null;
  verified_at: string | null;
  is_aar_observation: 0 | 1;
  aar_category: string | null;
  is_protected_tribal_data: 0 | 1;
  actor_id: string;
}

export interface PersonnelRosterRecord {
  id: string;
  tenant_id: string;
  full_name: string;
  ics_role: IcsRole;
  affiliation_group: string;
  nims_rtlt_kind: string;
  nims_rtlt_type: string;
  standby_rate_usd: number;
  response_rate_usd: number;
  fringe_rate_pct: number;
  availability_status: 'AVAILABLE' | 'STANDBY' | 'ASSIGNED' | 'OFF_DUTY';
  contact_json: string;
  updated_at: string;
  version: number;
  actor_id: string;
  source_type: SourceType;
}

export interface ResourceCatalogRecord {
  id: string;
  tenant_id: string;
  asset_tag: string;
  name: string;
  category: string;
  fema_equipment_code: string;
  quantity: number;
  quantity_available: number;
  home_location: string;
  standby_rate_usd: number;
  active_rate_usd: number;
  rate_unit: 'HOUR' | 'DAY' | 'FLAT';
  status: 'AVAILABLE' | 'STAGED' | 'DEPLOYED' | 'MAINTENANCE';
  updated_at: string;
  version: number;
  actor_id: string;
  source_type: SourceType;
}

export interface MissionAssignmentRecord {
  id: string;
  tenant_id: string;
  incident_id: string;
  is_exercise: 0 | 1;
  mission_code: string;
  title: string;
  objective: string;
  priority: 'LIFE_SAFETY' | 'URGENT' | 'PRIORITY' | 'ROUTINE';
  status: 'DRAFT' | 'ASSIGNED' | 'EN_ROUTE' | 'ON_SCENE' | 'COMPLETED' | 'CANCELLED';
  location_json: string;
  op_period: string;
  updated_at: string;
  version: number;
  actor_id: string;
  source_type: SourceType;
}

export interface MissionAllocationRecord {
  id: string;
  tenant_id: string;
  mission_id: string;
  is_exercise: 0 | 1;
  allocation_type: 'PERSONNEL' | 'RESOURCE';
  personnel_id: string | null;
  resource_id: string | null;
  quantity: number;
  checked_in_at: string;
  checked_out_at: string | null;
  status: 'ASSIGNED' | 'ACTIVE' | 'RELEASED';
  updated_at: string;
  version: number;
  actor_id: string;
}

export interface MediaAttachmentRecord {
  id: string;
  tenant_id: string;
  incident_id: string | null;
  is_exercise: 0 | 1;
  entity_type: 'INCIDENT_LOG' | 'MISSION' | 'RESOURCE' | 'PERSONNEL';
  entity_id: string;
  local_vault_path: string;
  thumb_vault_path: string | null;
  sha256_hash: string;
  mime_type: string;
  byte_size: number;
  caption: string;
  is_protected_tribal_data: 0 | 1;
  sync_status: 'LOCAL_QUEUED' | 'VAULT_STORED';
  actor_id: string;
  source_type: SourceType;
  created_at: string;
}

export interface CostEntryRecord {
  id: string;
  tenant_id: string;
  incident_id: string;
  mission_id: string | null;
  is_exercise: 0 | 1;
  phase: 'STANDBY' | 'RESPONSE' | 'RECOVERY';
  fema_category: FemaCategory;
  cost_type: 'PERSONNEL' | 'EQUIPMENT' | 'CONTRACT' | 'SUPPLY';
  description: string;
  quantity: number;
  unit_rate_usd: number;
  fringe_rate_pct: number;
  total_usd: number;
  source_type: SourceType;
  actor_id: string;
  recorded_at: string;
}

export interface CopExchangeRoomRecord {
  id: string;
  host_tenant_id: string;
  incident_id: string;
  is_exercise: 0 | 1;
  room_name: string;
  partner_tenant_ids_json: string;
  consent_token_hash: string;
  redaction_rules_json: string;
  expires_at: string;
  revoked_at: string | null;
  updated_at: string;
  version: number;
  actor_id: string;
}

export interface AuditTrailRecord {
  id: string;
  tenant_id: string;
  is_exercise: 0 | 1;
  event_type: string;
  entity_table: string;
  entity_id: string;
  actor_id: string;
  source_type: SourceType;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
}

export interface Wave1DatabaseSnapshot {
  tenants: TenantRecord[];
  fema_thresholds: FemaThresholdRecord[];
  incidents: IncidentRecord[];
  incident_logs: IncidentLogRecord[];
  personnel_roster: PersonnelRosterRecord[];
  resource_catalog: ResourceCatalogRecord[];
  mission_assignments: MissionAssignmentRecord[];
  mission_allocations: MissionAllocationRecord[];
  media_attachments: MediaAttachmentRecord[];
  cost_entries: CostEntryRecord[];
  cop_exchange_rooms: CopExchangeRoomRecord[];
  audit_trail: AuditTrailRecord[];
}

export type Wave1TableName = keyof Wave1DatabaseSnapshot;
