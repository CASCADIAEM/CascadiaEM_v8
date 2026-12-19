import React, { createContext, useContext, useState } from 'react';
import type { IcsRole } from '../db/types';

export type PositionId =
  | 'watch-officer'
  | 'duty-supervisor'
  | 'eoc-manager'
  | 'operations'
  | 'planning'
  | 'logistics'
  | 'finance'
  | 'admin'
  | 'agency-liaison'
  | 'police-esf13'
  | 'fire-esf4'
  | 'public-works-esf3'
  | 'cert-volunteer'
  | 'esf-coordination'
  | 'partner-liaison';

export type PositionGroup = 'ICS_EOC' | 'DISCIPLINE_ESF';

export interface OperatorPosition {
  id: PositionId;
  title: string;
  section: string;
  group: PositionGroup;
  esfCode?: string;
  icsRole: IcsRole;
  summary: string;
  focusAreas: string[];
  defaultModuleId: string;
  recommendedModuleIds: string[];
}

export const OPERATOR_POSITIONS: OperatorPosition[] = [
  {
    id: 'watch-officer',
    title: 'Watch Officer',
    section: 'Watch Center',
    group: 'ICS_EOC',
    icsRole: 'WATCH_OFFICER',
    summary:
      'Produce Spot, Incident, and Daily Situational Awareness reports, monitor USGS/NWS/NIFC hazard feeds, and maintain Incident & Unit Logs.',
    focusAreas: [
      'Spot Reports, Incident Reports & Daily Situational Awareness Reports',
      'Live USGS, NWS/NOAA & NIFC hazard signals with 1-click log/report intake',
      'Incident & Unit Logs, Position Board & Regional COP Map',
    ],
    defaultModuleId: 'watch-officer-desk',
    recommendedModuleIds: [
      'watch-officer-desk',
      'watch-center',
      'eoc-comms-board',
      'gis-cop-suite',
      'guided-escalation',
      'executive-sitrep',
    ],
  },
  {
    id: 'duty-supervisor',
    title: 'Duty Supervisor',
    section: 'Command & Watch',
    group: 'ICS_EOC',
    icsRole: 'EOC_MANAGER',
    summary:
      'Supervise 24/7 watch operations, verify and approve Spot/Incident reports, oversee shift turnover, and trigger escalations.',
    focusAreas: [
      'Watch Center supervision, Spot/Incident report approval & shift turnover',
      'Escalation triggers, Position Message Board & General Notices',
      'Real-time regional hazard monitoring & duty roster visibility',
    ],
    defaultModuleId: 'watch-officer-desk',
    recommendedModuleIds: [
      'watch-officer-desk',
      'eoc-comms-board',
      'guided-escalation',
      'watch-center',
      'gis-cop-suite',
      'executive-sitrep',
    ],
  },
  {
    id: 'eoc-manager',
    title: 'EOC Manager',
    section: 'Command & Management',
    group: 'ICS_EOC',
    icsRole: 'EOC_MANAGER',
    summary:
      'Manage EOC Activation Phase & Level, oversee the Common Operating Picture, approve Executive SitReps, and dispatch General Notices.',
    focusAreas: [
      'EOC Activation Phase (1–3) & Level (4–1) posture management',
      'Unified Common Operating Picture (COP) & Executive SitRep approval',
      'General Notices, mission oversight & cost threshold tracking',
    ],
    defaultModuleId: 'gis-cop-suite',
    recommendedModuleIds: [
      'gis-cop-suite',
      'executive-sitrep',
      'eoc-comms-board',
      'watch-officer-desk',
      'worker-register',
      'finance-fema',
    ],
  },
  {
    id: 'operations',
    title: 'Operations',
    section: 'Operations Section',
    group: 'ICS_EOC',
    icsRole: 'EOC_MANAGER',
    summary:
      'Coordinate field mission assignments, discipline COP layers, unit check-ins, and site photo attachments.',
    focusAreas: [
      'Field mission assignments & discipline COP coordination',
      'Incident Operations Map & Unified Common Operating Picture (COP)',
      'Emergency Worker Register, Position Board & Unit Log',
    ],
    defaultModuleId: 'operations-missions',
    recommendedModuleIds: [
      'operations-missions',
      'gis-cop-suite',
      'eoc-comms-board',
      'worker-register',
      'guided-escalation',
      'watch-center',
    ],
  },
  {
    id: 'planning',
    title: 'Planning',
    section: 'Planning Section',
    group: 'ICS_EOC',
    icsRole: 'EOC_MANAGER',
    summary:
      'Verify situational facts, assemble Executive Situation Reports & IAP Base, and track operational objectives.',
    focusAreas: [
      'Executive Situation Report (8 FEMA Lifelines & printable PDF)',
      'Guided Escalation & IAP Base + verified Incident/Unit Logs',
      'Regional COP Map & Position Message Board',
    ],
    defaultModuleId: 'executive-sitrep',
    recommendedModuleIds: [
      'executive-sitrep',
      'guided-escalation',
      'watch-center',
      'eoc-comms-board',
      'gis-cop-suite',
      'worker-register',
    ],
  },
  {
    id: 'logistics',
    title: 'Logistics',
    section: 'Logistics Section',
    group: 'ICS_EOC',
    icsRole: 'WATCH_OFFICER',
    summary:
      'Track equipment inventory, personnel availability, Emergency Worker check-in, and staging locations.',
    focusAreas: [
      'Equipment resource catalog & inspection photos',
      'Emergency Worker Register & Personnel Roster',
      'Position Message Board & agency directories',
    ],
    defaultModuleId: 'operations-resources',
    recommendedModuleIds: [
      'operations-resources',
      'worker-register',
      'operations-personnel',
      'eoc-comms-board',
      'resource-center',
    ],
  },
  {
    id: 'finance',
    title: 'Finance',
    section: 'Finance Section',
    group: 'ICS_EOC',
    icsRole: 'FINANCE',
    summary:
      'Manage standby/response costs, Emergency Worker duty hours, fringe rates, and fiscal-year FEMA PA thresholds.',
    focusAreas: [
      'Standby-to-response burn rate & FEMA Category A–G cost ledger',
      'Emergency Worker Register & live Time on Duty audit log',
      'Configurable fiscal-year FEMA PA threshold progress',
    ],
    defaultModuleId: 'finance-fema',
    recommendedModuleIds: [
      'finance-fema',
      'worker-register',
      'operations-personnel',
      'eoc-comms-board',
      'executive-sitrep',
    ],
  },
  {
    id: 'admin',
    title: 'Admin',
    section: 'Administration Section',
    group: 'ICS_EOC',
    icsRole: 'ADMIN',
    summary:
      'Manage local system health, NVMe backups, optional field add-ons, RBAC policies, worker documentation, and agency thresholds.',
    focusAreas: [
      'Local system status, NVMe backup snapshots & off-grid field add-ons',
      'Emergency Worker Register, Personnel Roster & RBAC settings',
      'Agency Finance thresholds, General Notices & Master Settings',
    ],
    defaultModuleId: 'appliance-control',
    recommendedModuleIds: [
      'appliance-control',
      'worker-register',
      'eoc-comms-board',
      'finance-fema',
      'watch-center',
    ],
  },
  {
    id: 'agency-liaison',
    title: 'Agency Liaison',
    section: 'Command Staff',
    group: 'ICS_EOC',
    icsRole: 'WATCH_OFFICER',
    summary:
      'Coordinate interagency, tribal, municipal, and utility partners, manage shared COP reporting, and route partner requests.',
    focusAreas: [
      'Shared Partner Situation Reports (auto-redacted) & interagency briefs',
      'Position Message Board, General Notices & partner coordination',
      'Common Operating Picture (COP) & Incident/Unit Log tracking',
    ],
    defaultModuleId: 'eoc-comms-board',
    recommendedModuleIds: [
      'eoc-comms-board',
      'executive-sitrep',
      'gis-cop-suite',
      'watch-center',
      'worker-register',
    ],
  },
  {
    id: 'police-esf13',
    title: 'Police / Law Enforcement',
    section: 'Public Safety & Security',
    group: 'DISCIPLINE_ESF',
    esfCode: 'ESF-13',
    icsRole: 'FIELD_RESPONDER',
    summary:
      'Coordinate road closures, perimeter control, traffic posts, and law enforcement COP map updates.',
    focusAreas: [
      'Police / ESF-13 discipline map layer & Common Operating Picture',
      'Unit activity log & cross-position messaging',
      'Emergency Worker check-in & shift duty tracking',
    ],
    defaultModuleId: 'gis-cop-suite',
    recommendedModuleIds: ['gis-cop-suite', 'eoc-comms-board', 'watch-center', 'worker-register'],
  },
  {
    id: 'fire-esf4',
    title: 'Fire & Rescue',
    section: 'Firefighting & Rescue',
    group: 'DISCIPLINE_ESF',
    esfCode: 'ESF-4',
    icsRole: 'FIELD_RESPONDER',
    summary:
      'Track engine/task force staging, wildland/structure sectors, water supply status, and rescue operations on the COP.',
    focusAreas: [
      'Fire & Rescue / ESF-4 discipline layer & NIFC wildfire map',
      'Position Message Board & Unit Log entries',
      'Emergency Worker check-in & mission visibility',
    ],
    defaultModuleId: 'gis-cop-suite',
    recommendedModuleIds: ['gis-cop-suite', 'eoc-comms-board', 'watch-center', 'worker-register'],
  },
  {
    id: 'public-works-esf3',
    title: 'Public Works & Utilities',
    section: 'Infrastructure & Energy',
    group: 'DISCIPLINE_ESF',
    esfCode: 'ESF-3 / ESF-12',
    icsRole: 'FIELD_RESPONDER',
    summary:
      'Report power outages, debris routes, water/sewer stations, and generator deployments into the unified COP.',
    focusAreas: [
      'Public Works & Utilities COP markers (outages, roads, generators)',
      'Unit Log, Position Board & weather/flood hazard map',
      'Emergency Worker check-in & duty hours',
    ],
    defaultModuleId: 'gis-cop-suite',
    recommendedModuleIds: ['gis-cop-suite', 'eoc-comms-board', 'watch-center', 'worker-register'],
  },
  {
    id: 'cert-volunteer',
    title: 'CERT / Community Volunteers',
    section: 'Community Response',
    group: 'DISCIPLINE_ESF',
    esfCode: 'CERT',
    icsRole: 'FIELD_RESPONDER',
    summary:
      'Log Emergency Worker check-in/out for volunteer liability & FEMA time tracking, report neighborhood assessments, and coordinate on the COP.',
    focusAreas: [
      'Emergency Worker Register check-in/out & Time on Duty',
      'CERT discipline COP markers & damage observations',
      'Unit Log & Position Message Board',
    ],
    defaultModuleId: 'worker-register',
    recommendedModuleIds: ['worker-register', 'gis-cop-suite', 'watch-center', 'eoc-comms-board'],
  },
  {
    id: 'esf-coordination',
    title: 'ESF Coordination Desk',
    section: 'Emergency Support Functions',
    group: 'DISCIPLINE_ESF',
    esfCode: 'ESF 1–15',
    icsRole: 'WATCH_OFFICER',
    summary:
      'Coordinate multi-agency ESF desks (Transportation, Comms, Mass Care/Shelters, Public Health/EMS) across the COP and Position Board.',
    focusAreas: [
      'ESF-1 through ESF-15 COP layers & Watch Center reports',
      'Cross-position messaging & General Message Notices',
      'Incident & Unit Logs + Executive Situation Report',
    ],
    defaultModuleId: 'eoc-comms-board',
    recommendedModuleIds: [
      'eoc-comms-board',
      'gis-cop-suite',
      'watch-center',
      'worker-register',
      'executive-sitrep',
    ],
  },
  {
    id: 'partner-liaison',
    title: 'Partner Agency Liaison',
    section: 'Mutual Aid & Interagency',
    group: 'DISCIPLINE_ESF',
    esfCode: 'LIAISON',
    icsRole: 'LIAISON_READ_ONLY',
    summary:
      'Read-only Common Operating Picture, shared Situation Reports, and partner agency situational awareness.',
    focusAreas: [
      'Read-only Common Operating Picture (COP) & hazard map',
      'Shared Partner Situation Reports (auto-redacted)',
      'General Notices & Emergency Worker self check-in',
    ],
    defaultModuleId: 'gis-cop-suite',
    recommendedModuleIds: ['gis-cop-suite', 'executive-sitrep', 'eoc-comms-board', 'worker-register'],
  },
];

const POSITION_KEY = 'cem_v8_active_position';
const INCIDENT_KEY = 'cem_v8_active_incident';

interface PositionContextValue {
  position: OperatorPosition | null;
  activeIncidentId: string | null;
  showHomeHub: boolean;
  selectPosition: (id: PositionId) => OperatorPosition;
  setActiveIncidentId: (incidentId: string) => void;
  openHomeHub: () => void;
  closeHomeHub: () => void;
  clearPosition: () => void;
}

const PositionContext = createContext<PositionContextValue | undefined>(undefined);

export const PositionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [positionId, setPositionId] = useState<PositionId | null>(() => {
    if (typeof window === 'undefined') return null;
    const rawSaved = window.localStorage.getItem(POSITION_KEY);
    const saved = (rawSaved === 'administration' ? 'admin' : rawSaved) as PositionId | null;
    return OPERATOR_POSITIONS.some((p) => p.id === saved) ? saved : null;
  });

  const [activeIncidentId, setActiveIncidentIdState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(INCIDENT_KEY);
  });

  const [showHomeHub, setShowHomeHub] = useState<boolean>(false);

  const position = OPERATOR_POSITIONS.find((p) => p.id === positionId) ?? null;

  const selectPosition = (id: PositionId): OperatorPosition => {
    const found = OPERATOR_POSITIONS.find((p) => p.id === id) || OPERATOR_POSITIONS[0];
    setPositionId(found.id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(POSITION_KEY, found.id);
    }
    return found;
  };

  const setActiveIncidentId = (incidentId: string) => {
    setActiveIncidentIdState(incidentId);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(INCIDENT_KEY, incidentId);
    }
  };

  const openHomeHub = () => setShowHomeHub(true);
  const closeHomeHub = () => setShowHomeHub(false);
  const clearPosition = () => {
    setPositionId(null);
    setShowHomeHub(false);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(POSITION_KEY);
    }
  };

  return (
    <PositionContext.Provider
      value={{
        position,
        activeIncidentId,
        showHomeHub,
        selectPosition,
        setActiveIncidentId,
        openHomeHub,
        closeHomeHub,
        clearPosition,
      }}
    >
      {children}
    </PositionContext.Provider>
  );
};

export function usePosition(): PositionContextValue {
  const ctx = useContext(PositionContext);
  if (!ctx) {
    throw new Error('usePosition must be used inside PositionProvider');
  }
  return ctx;
}
