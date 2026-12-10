import type React from 'react';
import {
  FileText,
  BookOpen,
  Shield,
  Activity,
  ClipboardCheck,
  Building2,
  MessageSquare,
  Users,
  Kanban,
  CloudLightning,
  Map,
  Siren,
  Radio,
  Package,
  ClipboardList,
  DollarSign,
  Server,
  UserCheck,
} from 'lucide-react';

export interface MenuNode {
  id: string;
  name: string;
  type: 'module' | 'folder' | 'step';
  icon?: React.ComponentType<any>;
  moduleId?: string;
  description?: string;
  children?: MenuNode[];
}

export const DEFAULT_ACTIVE_MODULE_IDS: string[] = [
  'watch-officer-desk',
  'guided-escalation',
  'watch-center',
  'eoc-comms-board',
  'worker-register',
  'operations-personnel',
  'operations-resources',
  'operations-missions',
  'finance-fema',
  'executive-sitrep',
  'appliance-control',
  'resource-center',
  'mission-builder',
  'active-incident',
  'dashboard',
  'contact-manager',
  'logistics-facilities',
  'messaging-center',
  'team-alerts',
  'tactical-teams',
  'tactical-matrix',
  'ics-resources',
  'participant-portal',
  'weather-hazards',
  'tactical-dispatch',
  'tactical-map',
  'gis-cop-suite',
];

export const SIDEBAR_TREE_NODES: MenuNode[] = [
  {
    id: 'wave-1-spine',
    name: 'Duty & Mission Tools',
    type: 'step',
    children: [
      {
        id: 'wave1-core-folder',
        name: 'Duty & Mission Tools',
        type: 'folder',
        children: [
          {
            id: 'watch-officer-desk-node',
            name: 'Watch Officer Desk',
            type: 'module',
            moduleId: 'watch-officer-desk',
            icon: Radio,
            description: 'Spot, Incident & Daily SA reports + live USGS, NWS/NOAA, NIFC & Gmail feeds',
          },
          {
            id: 'guided-escalation-node',
            name: 'Escalation & IAP Base',
            type: 'module',
            moduleId: 'guided-escalation',
            icon: Activity,
            description: 'Pre-Incident -> Spot & ERT Briefing (P>A>C>E) -> Incident Activation -> IAP Base',
          },
          {
            id: 'watch-center-log-node',
            name: 'Incident & Unit Logs',
            type: 'module',
            moduleId: 'watch-center',
            icon: ClipboardCheck,
            description: 'Master Incident Log, Unit Activity Log, fact review & After-Action notes',
          },
          {
            id: 'eoc-comms-board-node',
            name: 'Position Board & Notices',
            type: 'module',
            moduleId: 'eoc-comms-board',
            icon: MessageSquare,
            description: 'Cross-position message board & General Message Notices',
          },
          {
            id: 'worker-register-node',
            name: 'Emergency Worker Register',
            type: 'module',
            moduleId: 'worker-register',
            icon: UserCheck,
            description: 'Worker registration, Check-In / Check-Out & live Time on Duty',
          },
          {
            id: 'operations-personnel-node',
            name: 'Personnel Roster',
            type: 'module',
            moduleId: 'operations-personnel',
            icon: Users,
            description: 'Staff qualifications, availability, rates & credentials',
          },
          {
            id: 'operations-resources-node',
            name: 'Resource Catalog',
            type: 'module',
            moduleId: 'operations-resources',
            icon: Package,
            description: 'Equipment inventory, staging yards & inspection photos',
          },
          {
            id: 'operations-missions-node',
            name: 'Mission Assignments',
            type: 'module',
            moduleId: 'operations-missions',
            icon: ClipboardList,
            description: 'Field assignments, team allocations & site documentation',
          },
          {
            id: 'finance-fema-node',
            name: 'Finance & FEMA Threshold',
            type: 'module',
            moduleId: 'finance-fema',
            icon: DollarSign,
            description: 'Standby-to-response cost tracking & FEMA PA threshold progress',
          },
          {
            id: 'executive-sitrep-node',
            name: 'Executive Situation Report',
            type: 'module',
            moduleId: 'executive-sitrep',
            icon: FileText,
            description: 'Executive briefing with 8 FEMA Lifelines & printable PDF export',
          },
          {
            id: 'appliance-control-node',
            name: 'Local System & Backups',
            type: 'module',
            moduleId: 'appliance-control',
            icon: Server,
            description: 'System service status, local backups & optional field add-ons',
          },
        ],
      },
    ],
  },
  {
    id: 'step-1',
    name: 'Setup & Directories',
    type: 'step',
    children: [
      {
        id: 'mission-setup-folder',
        name: 'Mission & Directories',
        type: 'folder',
        children: [
          { id: 'mission-builder-node', name: 'Mission Setup', type: 'module', moduleId: 'mission-builder', icon: ClipboardCheck },
          { id: 'ics-resources-node', name: 'Resource Manager', type: 'module', moduleId: 'ics-resources', icon: Shield },
          { id: 'contact-manager-node', name: 'Contact Manager', type: 'module', moduleId: 'contact-manager', icon: BookOpen },
          { id: 'tactical-teams-node', name: 'Teams Manager', type: 'module', moduleId: 'tactical-teams', icon: Users },
          { id: 'logistics-facilities-node', name: 'Facilities Manager', type: 'module', moduleId: 'logistics-facilities', icon: Building2 },
        ],
      },
    ],
  },
  {
    id: 'step-2',
    name: 'Maps, Alerts & Operations',
    type: 'step',
    children: [
      {
        id: 'weather-hazards-folder',
        name: 'Weather, Hazards & COP Maps',
        type: 'folder',
        children: [
          { id: 'gis-cop-suite-node', name: 'Regional Hazard & COP Map', type: 'module', moduleId: 'gis-cop-suite', icon: Map },
          { id: 'tactical-map-node', name: 'Incident Operations Map', type: 'module', moduleId: 'tactical-map', icon: Map },
          { id: 'weather-hazards-node', name: 'Weather Forecast', type: 'module', moduleId: 'weather-hazards', icon: CloudLightning },
        ],
      },
      {
        id: 'watch-center-folder',
        name: 'Dispatch & Resource Center',
        type: 'folder',
        children: [
          { id: 'tactical-dispatch-node', name: 'Dispatch Console', type: 'module', moduleId: 'tactical-dispatch', icon: Siren },
          { id: 'active-incident-node', name: 'Active Tracker', type: 'module', moduleId: 'active-incident', icon: Shield },
          { id: 'resource-center-node', name: 'Resource Center', type: 'module', moduleId: 'resource-center', icon: Building2 },
          { id: 'dashboard-node', name: 'EOC Dashboard', type: 'module', moduleId: 'dashboard', icon: Activity },
          { id: 'tactical-matrix-node', name: 'Command Matrix', type: 'module', moduleId: 'tactical-matrix', icon: Kanban },
        ],
      },
      {
        id: 'alert-notification-folder',
        name: 'Alert & Notification',
        type: 'folder',
        children: [
          { id: 'alert-commander-console-node', name: 'Alert Command Console', type: 'module', moduleId: 'alert-commander-console', icon: Siren },
          { id: 'emergency-alert-pwa-node', name: 'Public Alert PWA', type: 'module', moduleId: 'emergency-alert-pwa', icon: Siren },
          { id: 'team-alerts-node', name: 'Team Alerts', type: 'module', moduleId: 'team-alerts', icon: Siren },
          { id: 'messaging-center-node', name: 'Message Center', type: 'module', moduleId: 'messaging-center', icon: MessageSquare },
          { id: 'participant-portal-node', name: 'Field Access Testing', type: 'module', moduleId: 'participant-portal', icon: Shield },
        ],
      },
    ],
  },
  {
    id: 'step-3',
    name: 'Watch Notes',
    type: 'step',
    children: [
      {
        id: 'about-preview',
        name: 'Shift Handover Notes',
        type: 'module',
        icon: FileText,
        description: 'Editable EOC shift handover notes and reminders',
      },
    ],
  },
];
