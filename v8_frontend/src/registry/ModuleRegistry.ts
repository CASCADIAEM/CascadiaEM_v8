import { 
  LayoutDashboard, 
  Building2, 
  BookUser, 
  MessageSquare,
  ClipboardCheck,
  ShieldAlert,
  Shield,
  Users,
  Kanban,
  CloudLightning,
  Map,
  Siren,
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
    id: 'resource-center',
    name: 'Resource Center',
    icon: Building2,
    description: 'SEOC Activation PODs, 24/7 EOC Directory, Trauma/Air Assets, and Live SITREP Feeds.',
    component: React.lazy(() => import('../modules/ResourceCenter').then(m => ({ default: m.ResourceCenter }))),
    category: 'core'
  },
  {
    id: 'tactical-unit-demo',
    name: 'Unit Status Demo',
    icon: Siren,
    description: 'Tactical Unit Status Button demo with Event Medical mode & 911 override.',
    component: React.lazy(() => import('../modules/TacticalUnitDemo')),
    category: 'tactical'
  },
  {
    id: 'tactical-dispatch',
    name: 'Dispatch Console',
    icon: Siren,
    description: 'Dispatch tactical NIMS responders, coordinate 911 calls, and tracking active incident logs.',
    component: React.lazy(() => import('../modules/Dispatch')),
    category: 'tactical'
  },
  {
    id: 'tactical-map',
    name: 'Tactical Map',
    icon: Map,
    description: 'Interactive Leaflet GIS tracking with double-click pin drops and drag-and-drop team dispatches.',
    component: React.lazy(() => import('../modules/IncidentMap')),
    category: 'tactical'
  },
  {
    id: 'gis-cop-suite',
    name: 'GIS COP Suite',
    icon: Map,
    description: 'Standalone GIS & Master Canvas suite with Pacific wrapping, KML overlays, vector drawing, address search, and ICS-201 map snapshotting.',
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
    icon: ShieldAlert,
    description: 'NIMS-compliant resource tracking, capability metrics, and operational arrangements.',
    component: React.lazy(() => import('../modules/ResourcesManager')),
    category: 'logistics'
  },
  {
    id: 'mission-builder',
    name: 'Mission Setup',
    icon: ClipboardCheck,
    description: 'Pre-configure missions, NIMS roles, shelters, and objectives.',
    component: React.lazy(() => import('../modules/MissionBuilder')),
    category: 'core'
  },
  {
    id: 'active-incident',
    name: 'Active Tracker',
    icon: ShieldAlert,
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
    icon: Siren,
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
    icon: Siren,
    description: 'Single-page field team messaging console with 4 group sections (Participants, Volunteers, Responders, First Responders) & Linked vs Decoupled app broadcasting.',
    component: React.lazy(() => import('../modules/TeamAlertsManager')),
    category: 'comms'
  },
  {
    id: 'participant-portal',
    name: 'Field Mobile Gateways',
    icon: Shield,
    description: 'URL-driven mobile access testing portals (?mobile=participant, ?mobile=volunteer, ?mobile=responder, ?mobile=first-responder).',
    component: React.lazy(() => import('../modules/ParticipantPortal/ParticipantPortalContainer')),
    category: 'comms'
  }
];
