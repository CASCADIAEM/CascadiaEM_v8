import { 
  LayoutDashboard, 
  Building2, 
  BookUser, 
  MessageSquare,
  ClipboardCheck,
  ShieldAlert,
  Shield,
  Users,
  UserCheck,
  Kanban,
  CloudLightning,
  Map,
  Globe,
  Siren,
  FileText,
  DollarSign,
  Package,
  ClipboardList,
  Server,
  Radio,
  Wifi,
  FileCode2,
  BookOpen,
  TrendingUp,
  ScrollText,
  PackagePlus,
  Pin,
  IdCard,
  FileSpreadsheet,
  Warehouse,
  Activity,
  Headphones,
  Boxes,
  SlidersHorizontal,
  Crosshair,
  Smartphone,
  BellRing,
  FlaskConical,
  type LucideIcon
} from 'lucide-react';
import React from 'react';

export interface ModuleDefinition {
  id: string;
  name: string;
  icon: LucideIcon;
  description: string;
  component: React.LazyExoticComponent<React.ComponentType<any>>;
  category: 'core' | 'tactical' | 'logistics' | 'comms';
}

export const EOC_MODULE_REGISTRY: ModuleDefinition[] = [
  {
    id: 'watch-officer-desk',
    name: 'Watch Officer Desk',
    icon: Radio,
    description: 'Spot Reports, Incident Reports, Daily Situational Awareness Reports, and live USGS/NWS/NIFC/Gmail watch feeds.',
    component: React.lazy(() => import('../modules/watchOfficer/WatchOfficerDeskView').then(m => ({ default: m.WatchOfficerDeskView }))),
    category: 'core'
  },
  {
    id: 'guided-escalation',
    name: 'Escalation & IAP Base',
    icon: TrendingUp,
    description: 'Guided Pre-Incident Watch -> Spot & 30-Min ERT Briefing (P>A>C>E) -> Incident Activation -> IAP Base progression.',
    component: React.lazy(() => import('../modules/escalation/GuidedEscalationView').then(m => ({ default: m.GuidedEscalationView }))),
    category: 'core'
  },
  {
    id: 'watch-center',
    name: 'Incident & Unit Logs',
    icon: ClipboardCheck,
    description: 'Master Incident Log, Unit Activity Log, incoming report verification, and After-Action observations.',
    component: React.lazy(() => import('../modules/watchCenter/WatchCenterView').then(m => ({ default: m.WatchCenterView }))),
    category: 'core'
  },
  {
    id: 'ics-214-activity-log',
    name: 'ICS-214 Activity Log',
    icon: ScrollText,
    description: 'Clean chronological ICS Form 214 append-only activity ledger with Exercise Mode isolation and AAR tagging.',
    component: React.lazy(() => import('../modules/activityLog/Ics214ActivityLogView').then(m => ({ default: m.Ics214ActivityLogView }))),
    category: 'core'
  },
  {
    id: 'ics-213rr-resource-request',
    name: 'ICS-213RR Resource Request',
    icon: PackagePlus,
    description: 'NIMS ICS Form 213RR resource request tracker with FEMA resource typing, status lifecycle, and estimated cost totals.',
    component: React.lazy(() => import('../modules/resourceRequest/Ics213rrResourceRequestView').then(m => ({ default: m.Ics213rrResourceRequestView }))),
    category: 'logistics'
  },
  {
    id: 'run-cards-guides',
    name: 'Run Cards & Position Guides',
    icon: BookOpen,
    description: 'Toggleable scenario run cards, official FEMA Lifeline SVG badges, role-by-role first-2-hour checklists, and activation timeline.',
    component: React.lazy(() => import('../modules/runCards/RunCardsView').then(m => ({ default: m.RunCardsView }))),
    category: 'core'
  },
  {
    id: 'eoc-comms-board',
    name: 'Position Board & Notices',
    icon: Pin,
    description: 'Cross-position coordination message board and General Message Notices for on-screen display & dispatch.',
    component: React.lazy(() => import('../modules/eocOperations/PositionBoardView').then(m => ({ default: m.PositionBoardView }))),
    category: 'comms'
  },
  {
    id: 'worker-register',
    name: 'Emergency Worker Register',
    icon: UserCheck,
    description: 'Emergency Worker registration, Check-In / Check-Out timestamps, and live Time on Duty tracking.',
    component: React.lazy(() => import('../modules/eocOperations/EmergencyWorkerRegisterView').then(m => ({ default: m.EmergencyWorkerRegisterView }))),
    category: 'core'
  },
  {
    id: 'operations-personnel',
    name: 'Personnel Roster',
    icon: IdCard,
    description: 'Staff roster with NIMS qualifications, shift rates, and credential attachments.',
    component: React.lazy(() => import('../modules/operations/PersonnelRosterView').then(m => ({ default: m.PersonnelRosterView }))),
    category: 'core'
  },
  {
    id: 'operations-resources',
    name: 'Resource Catalog',
    icon: Package,
    description: 'Equipment catalog with asset tags, FEMA codes, staging locations, and inspection photos.',
    component: React.lazy(() => import('../modules/operations/ResourceCatalogView').then(m => ({ default: m.ResourceCatalogView }))),
    category: 'logistics'
  },
  {
    id: 'operations-missions',
    name: 'Mission Assignments',
    icon: ClipboardList,
    description: 'Field assignments, staff and equipment allocations, and site documentation.',
    component: React.lazy(() => import('../modules/operations/MissionAssignmentsView').then(m => ({ default: m.MissionAssignmentsView }))),
    category: 'core'
  },
  {
    id: 'finance-fema',
    name: 'Finance & FEMA Threshold',
    icon: DollarSign,
    description: 'Standby and response cost calculator with configurable fiscal-year FEMA PA threshold bar.',
    component: React.lazy(() => import('../modules/finance/FinanceDashboardView').then(m => ({ default: m.FinanceDashboardView }))),
    category: 'core'
  },
  {
    id: 'executive-sitrep',
    name: 'Executive Situation Report',
    icon: FileSpreadsheet,
    description: 'Printable executive briefing with 8 FEMA Community Lifelines and automatic partner redaction.',
    component: React.lazy(() => import('../modules/sitrep/SitRepBuilderView').then(m => ({ default: m.SitRepBuilderView }))),
    category: 'core'
  },
  {
    id: 'appliance-control',
    name: 'Local System & Backups',
    icon: Server,
    description: 'Local service status, backup snapshots, optional field add-ons, and offline access controls.',
    component: React.lazy(() => import('../modules/applianceControl/ApplianceControlView').then(m => ({ default: m.ApplianceControlView }))),
    category: 'core'
  },
  {
    id: 'network-connection-manager',
    name: 'Network Connection Manager',
    icon: Wifi,
    description: 'On-demand WAN, local SQLite / PowerSync sync, official hazard endpoints, and off-grid service diagnostics.',
    component: React.lazy(() => import('../modules/networkConnection/NetworkConnectionManagerView').then(m => ({ default: m.NetworkConnectionManagerView }))),
    category: 'core'
  },
  {
    id: 'build-handoff-log',
    name: 'Build & Change Handoff Log',
    icon: FileCode2,
    description: 'Version numbers, build stamps, recent changes, corrections, next-in-dev roadmap, fallback copy notes, and Git/vault backup references.',
    component: React.lazy(() => import('../modules/handoff/BuildHandoffLogView').then(m => ({ default: m.BuildHandoffLogView }))),
    category: 'core'
  },
  {
    id: 'resource-center',
    name: 'Resource Center',
    icon: Warehouse,
    description: 'SEOC Activation PODs, 24/7 EOC Directory, Trauma/Air Assets, and Live SITREP Feeds.',
    component: React.lazy(() => import('../modules/ResourceCenter').then(m => ({ default: m.ResourceCenter }))),
    category: 'core'
  },
  {
    id: 'tactical-unit-demo',
    name: 'Unit Status Demo',
    icon: Activity,
    description: 'Tactical Unit Status Button demo with Event Medical mode & 911 override.',
    component: React.lazy(() => import('../modules/TacticalUnitDemo')),
    category: 'tactical'
  },
  {
    id: 'tactical-dispatch',
    name: 'Dispatch Console',
    icon: Headphones,
    description: 'Dispatch tactical NIMS responders, coordinate 911 calls, and tracking active incident logs.',
    component: React.lazy(() => import('../modules/Dispatch')),
    category: 'tactical'
  },
  {
    id: 'tactical-map',
    name: 'Incident Operations Map',
    icon: Map,
    description: 'Interactive incident map using keyless OpenStreetMap tiles with offline grid fallback.',
    component: React.lazy(() => import('../modules/IncidentMap')),
    category: 'tactical'
  },
  {
    id: 'gis-cop-suite',
    name: 'Regional Hazard Map',
    icon: Globe,
    description: 'Pacific and regional hazard map with KML overlays, drawing tools, and map snapshots.',
    component: React.lazy(() => import('../modules/GisModule/GisModule').then(m => ({ default: m.GisModule }))),
    category: 'tactical'
  },
  {
    id: 'tactical-teams',
    name: 'Teams Manager',
    icon: Users,
    description: 'NIMS-compliant unit assembly, staging pool, and active assignments.',
    component: React.lazy(() => import('../modules/TacticalTeams')),
    category: 'tactical'
  },
  {
    id: 'tactical-matrix',
    name: 'Command Matrix',
    icon: Kanban,
    description: 'Real-time tactical unit assignment and lifecycle logs.',
    component: React.lazy(() => import('../modules/TacticalMatrix')),
    category: 'tactical'
  },
  {
    id: 'ics-resources',
    name: 'Resource Manager',
    icon: Boxes,
    description: 'NIMS-compliant resource tracking, capability metrics, and operational arrangements.',
    component: React.lazy(() => import('../modules/ResourcesManager')),
    category: 'logistics'
  },
  {
    id: 'mission-builder',
    name: 'Mission Setup',
    icon: SlidersHorizontal,
    description: 'Pre-configure missions, NIMS roles, shelters, and objectives.',
    component: React.lazy(() => import('../modules/MissionBuilder')),
    category: 'core'
  },
  {
    id: 'active-incident',
    name: 'Active Tracker',
    icon: Crosshair,
    description: 'Track active EOC missions, check off SOP items, manage shelters, and log shift events.',
    component: React.lazy(() => import('../modules/ActiveIncident')),
    category: 'tactical'
  },
  {
    id: 'dashboard',
    name: 'EOC Dashboard',
    icon: LayoutDashboard,
    description: 'Operational summary, statistics, and live activity feed.',
    component: React.lazy(() => import('../modules/Dashboard')),
    category: 'core'
  },
  {
    id: 'contact-manager',
    name: 'Contact Manager',
    icon: BookUser,
    description: 'Emergency directory with CSV and JSON import/export.',
    component: React.lazy(() => import('../modules/ContactManager')),
    category: 'core'
  },
  {
    id: 'logistics-facilities',
    name: 'Facilities Manager',
    icon: Building2,
    description: 'Manage shelters and support hubs with keyholder activation states.',
    component: React.lazy(() => import('../modules/LogisticsFacilities')),
    category: 'logistics'
  },
  {
    id: 'messaging-center',
    name: 'Messaging Center',
    icon: MessageSquare,
    description: 'Ad-hoc SMS and group alerts with a live visual phone preview.',
    component: React.lazy(() => import('../modules/MessagingCenter')),
    category: 'comms'
  },
  {
    id: 'weather-hazards',
    name: 'Weather Forecast',
    icon: CloudLightning,
    description: 'Manage severe weather forecasts, NWS alerts, Level 1-3 evacuation zones, PBS WARN broadcasts, and animated radar overlays.',
    component: React.lazy(() => import('../modules/WeatherHazards')),
    category: 'core'
  },
  {
    id: 'emergency-alert-pwa',
    name: 'Alert PWA Receiver',
    icon: Smartphone,
    description: 'Standalone PWA Emergency Alert receiver with ISO 22322 structure, audio alarms, and Web Push notifications.',
    component: React.lazy(() => import('../modules/AlertModule/AlertPwaReceiver').then(m => ({ default: m.AlertPwaReceiver }))),
    category: 'comms'
  },
  {
    id: 'alert-commander-console',
    name: 'Alert Command Console',
    icon: Siren,
    description: 'Watch Commander Emergency Alert drafting, approval, ISO 22322 validation, and HSEEP exercise broadcaster.',
    component: React.lazy(() => import('../modules/AlertModule/AlertCommanderConsole').then(m => ({ default: m.AlertCommanderConsole }))),
    category: 'comms'
  },
  {
    id: 'team-alerts',
    name: 'Team Alerts',
    icon: BellRing,
    description: 'Single-page field team messaging console with 4 group sections (Participants, Volunteers, Responders, First Responders) & Linked vs Decoupled app broadcasting.',
    component: React.lazy(() => import('../modules/TeamAlertsManager')),
    category: 'comms'
  },
  {
    id: 'participant-portal',
    name: 'Field Mobile Gateways',
    icon: FlaskConical,
    description: 'URL-driven mobile access testing portals (?mobile=participant, ?mobile=volunteer, ?mobile=responder, ?mobile=first-responder).',
    component: React.lazy(() => import('../modules/ParticipantPortal/ParticipantPortalContainer')),
    category: 'comms'
  }
];
