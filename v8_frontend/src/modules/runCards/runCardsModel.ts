import type { LifelineId } from './lifelineColors';

export type CirStatus = 'ASSUMED' | 'VERIFYING' | 'VERIFIED' | 'ESCALATED';

export interface RunCardPriority {
  id: string;
  text: string;
  lifeline: LifelineId;
}

export interface RunCardObjective {
  id: string;
  text: string;
  owner: string;
  dispatched: boolean;
}

export interface RunCardCir {
  id: string;
  question: string;
  resource: string;
  action: string;
  owner: string;
  status: CirStatus;
  finding: string;
}

export interface RunCardCapability {
  id: string;
  name: string;
  code: string;
  lifeline: LifelineId;
  objectiveType: 'LIFESAFETY' | 'SUPPORT';
  modeledImpact: string;
  cirs: RunCardCir[];
}

export interface ScenarioRunCard {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  region: string;
  hazardType: string;
  activationLevel: string;
  hazusHeadline: string;
  statePriorities: RunCardPriority[];
  federalObjectives: RunCardObjective[];
  capabilities: RunCardCapability[];
}

export interface TimelineMilestone {
  time: string;
  phase: 'FIRST 2 HOURS' | 'OP PERIOD 1';
  title: string;
  owner: string;
  detail: string;
}

/**
 * Scenario Run Cards derived from FEMA Region X Evergreen Quake (HAZUS EQ-12)
 * and notice-event hurricane baselines, formatted in plain civilian NIMS language.
 */
export const SCENARIO_RUN_CARDS: ScenarioRunCard[] = [
  {
    id: 'eq-cascadia',
    code: 'RC-RX-EQ12',
    name: 'Cascadia M9.0 Earthquake',
    subtitle: 'Region X Run Card — HAZUS EQ-12 Baseline (Evergreen Quake)',
    region: 'FEMA Region X (WA, OR, ID, AK) — Bothell RRCC',
    hazardType: 'No-Notice Seismic / Tsunami',
    activationLevel: 'Level I (Full Activation)',
    hazusHeadline:
      '33,232+ Buildings Damaged • 12.5M Tons Debris • 511,639 Homes w/o Water • 367,707 Homes w/o Power',
    statePriorities: [
      { id: 'S-1', text: 'Situational awareness across impacted jurisdictions', lifeline: 'comms' },
      { id: 'S-2', text: 'Rescue of trapped survivors (collapse & tsunami zones)', lifeline: 'safety' },
      { id: 'S-3', text: 'Medical stabilization and patient evacuation', lifeline: 'health' },
      { id: 'S-4', text: 'Shelter and life sustainment for displaced residents', lifeline: 'food' },
      { id: 'S-5', text: 'Evacuation from secondary hazard & inundation zones', lifeline: 'transport' },
      { id: 'S-6', text: 'Logistics support and staging for response teams', lifeline: 'transport' },
      { id: 'S-7', text: 'Interoperable communications with field responders', lifeline: 'comms' },
      { id: 'S-8', text: 'Safety and access control for affected areas', lifeline: 'safety' },
      { id: 'S-9', text: 'Restoration of critical community lifelines', lifeline: 'energy' },
      { id: 'S-10', text: 'Dignified fatality management and family support', lifeline: 'health' },
    ],
    federalObjectives: [
      { id: 'F-1', text: 'Activate RRCC / RST / ESFs and deploy Regional IMAT', owner: 'RSTL', dispatched: true },
      { id: 'F-2', text: 'Deploy (6) Federal US&R Task Forces & (1) IST', owner: 'OSC', dispatched: true },
      { id: 'F-3', text: 'Open Incident Support Bases (ISBs) & staging teams', owner: 'LSC', dispatched: false },
      { id: 'F-4', text: 'Deploy HHS DMAT medical teams & Federal Medical Stations', owner: 'OSC', dispatched: true },
      { id: 'F-5', text: 'Deploy USACE infrastructure assessment teams (ESF-3)', owner: 'OSC', dispatched: false },
      { id: 'F-6', text: 'Activate NDMS for critical-care patient evacuation', owner: 'OSC', dispatched: false },
      { id: 'F-7', text: 'Deploy temporary emergency power & generators', owner: 'LSC', dispatched: false },
      { id: 'F-8', text: 'Push pre-scripted water, meal & shelter supply packages', owner: 'LSC', dispatched: true },
    ],
    capabilities: [
      {
        id: 'cap-1',
        name: '1. Situational Awareness',
        code: 'SA',
        lifeline: 'comms',
        objectiveType: 'LIFESAFETY',
        modeledImpact: '33,232 buildings with moderate or greater damage; 12.5M tons of debris.',
        cirs: [
          {
            id: '1-A',
            question: 'Which geographic areas are affected or isolated?',
            resource: '1 Regional IMAT',
            action: 'Confirm state operational requirements with Regional IMAT.',
            owner: 'OSC',
            status: 'VERIFIED',
            finding: 'Puget Sound I-5 corridor & WA/OR coastal counties heavily impacted.',
          },
          {
            id: '1-B',
            question: 'What are the known immediate resource shortfalls?',
            resource: '3 State Liaison Officers (SLOs)',
            action: 'Address shortfalls within the first operational period.',
            owner: 'OSC',
            status: 'VERIFYING',
            finding: 'Rotary-wing heavy lift, air medevac, and potable water distribution.',
          },
          {
            id: '1-C',
            question: 'Will the Governor(s) request an expedited Major Declaration?',
            resource: 'SLO / Regional Administrator',
            action: 'Pre-draft expedited declaration & Direct Federal Assistance package.',
            owner: 'RSTL',
            status: 'VERIFIED',
            finding: 'WA & OR Governors verbally requested expedited assistance.',
          },
        ],
      },
      {
        id: 'cap-6',
        name: '6. Mass Search & Rescue',
        code: 'MSR',
        lifeline: 'safety',
        objectiveType: 'LIFESAFETY',
        modeledImpact: 'Multiple urban collapse zones and coastal inundation areas.',
        cirs: [
          {
            id: '6-A',
            question: 'Are more US&R Task Forces needed beyond the 6 pre-assigned?',
            resource: '(6) US&R TF, (1) IST',
            action: 'Track deployments and request additional Type-1 teams.',
            owner: 'OSC',
            status: 'ESCALATED',
            finding: 'SHORTFALL: Requesting 4 additional national US&R teams (total 10).',
          },
          {
            id: '6-B',
            question: 'Which Incident Support Base (ISB) will stage incoming teams?',
            resource: '(1) IST / (2) MERS',
            action: 'Confirm airfield and staging readiness for incoming airlift.',
            owner: 'LSC',
            status: 'VERIFIED',
            finding: 'JBLM / McChord confirmed open for C-17 airlift and ISB staging.',
          },
        ],
      },
      {
        id: 'cap-7',
        name: '7. Health & Medical Treatment',
        code: 'HMT',
        lifeline: 'health',
        objectiveType: 'LIFESAFETY',
        modeledImpact: '4 hospitals damaged; 6,510 hospitalized; 17,954 modeled injuries.',
        cirs: [
          {
            id: '7-A',
            question: 'Are hospital bed and casualty estimates current?',
            resource: 'HHS DMAT / IRCT',
            action: 'Deploy DMAT teams to relieve impacted trauma centers.',
            owner: 'OSC',
            status: 'VERIFYING',
            finding: '3 metro hospitals on backup power and diverting trauma.',
          },
          {
            id: '7-B',
            question: 'Are Federal Medical Stations & NDMS air evac needed?',
            resource: 'FMS / HHS / NDMS',
            action: 'Activate patient movement and order (2) 250-bed FMS caches.',
            owner: 'OSC',
            status: 'ESCALATED',
            finding: 'SHORTFALL: Immediate fixed-wing patient evacuation required at H+6.',
          },
        ],
      },
    ],
  },
  {
    id: 'hurr-cat4',
    code: 'RC-RIV-HM04',
    name: 'Category 4 Hurricane Landfall',
    subtitle: 'Notice-Event Run Card — Pre-Landfall Staging & H+0 Response',
    region: 'Multi-State Coastal Corridor — RRCC Level I',
    hazardType: 'Notice Tropical Cyclone / Storm Surge',
    activationLevel: 'Level I (Pre-Landfall Surge)',
    hazusHeadline:
      'Coastal Evacuation Active • Pre-Staged Generators & Fuel • Inland Freshwater Flooding Watch',
    statePriorities: [
      { id: 'S-1', text: 'Complete coastal evacuations & medical facility moves', lifeline: 'transport' },
      { id: 'S-2', text: 'Search & rescue and swiftwater boat response post-landfall', lifeline: 'safety' },
      { id: 'S-3', text: 'Backup power for hospitals and dialysis centers', lifeline: 'energy' },
      { id: 'S-4', text: 'Sustain congregate shelters and mass feeding', lifeline: 'food' },
    ],
    federalObjectives: [
      { id: 'F-1', text: 'Pre-position Regional & National IMATs at State EOCs', owner: 'RSTL', dispatched: true },
      { id: 'F-2', text: 'Stage swiftwater US&R teams outside the wind field', owner: 'OSC', dispatched: true },
      { id: 'F-3', text: 'Stage generators & fuel tankers at inland ISBs', owner: 'LSC', dispatched: true },
      { id: 'F-4', text: 'Activate RX Open & mobile pharmacy / DMAT support', owner: 'OSC', dispatched: false },
    ],
    capabilities: [
      {
        id: 'cap-h1',
        name: '1. Pre-Landfall Readiness',
        code: 'PLR',
        lifeline: 'transport',
        objectiveType: 'LIFESAFETY',
        modeledImpact: 'High wind field and storm surge window approaching landfall.',
        cirs: [
          {
            id: '1-A',
            question: 'Have all coastal & barrier-island evacuations concluded?',
            resource: 'NHC / State Liaison',
            action: 'Confirm bridge closure timing prior to tropical-storm winds.',
            owner: 'OSC',
            status: 'VERIFIED',
            finding: 'Evacuation lanes complete; coastal drawbridges locked.',
          },
          {
            id: '1-B',
            question: 'Are pre-staged ISB supplies clear of inland floodplains?',
            resource: 'LSC / GIS Unit',
            action: 'Verify ISB locations against NOAA rainfall inundation forecast.',
            owner: 'PSC',
            status: 'VERIFIED',
            finding: 'Inland ISBs confirmed clear of projected flood zones.',
          },
        ],
      },
    ],
  },
];

export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    time: 'H+00:00',
    phase: 'FIRST 2 HOURS',
    title: 'Initial Detection & Notification',
    owner: 'Watch / MOC',
    detail: 'Verify hazard parameters, issue initial notification, and trigger staff recall.',
  },
  {
    time: 'H+00:15',
    phase: 'FIRST 2 HOURS',
    title: 'Activate Scenario Run Card',
    owner: 'RSTL',
    detail: 'Stand up the matching Run Card baseline and assume coordination lead from Watch.',
  },
  {
    time: 'H+00:30',
    phase: 'FIRST 2 HOURS',
    title: 'Open Surge Account & Spot Report #1',
    owner: 'FSC / Watch',
    detail: 'Open emergency funding codes and distribute the initial lifeline baseline report.',
  },
  {
    time: 'H+01:00',
    phase: 'FIRST 2 HOURS',
    title: 'Command & General Staff Sync',
    owner: 'RSTL / D-RSTL',
    detail: 'Validate baseline assumptions against incoming Critical Information Requirements.',
  },
  {
    time: 'H+01:30',
    phase: 'FIRST 2 HOURS',
    title: 'Initial Operating Report (IOR) & Ready Brief',
    owner: 'RSTL / OSC',
    detail: 'Issue IOR and initial activation posture brief to leadership and state partners.',
  },
  {
    time: 'H+02:00',
    phase: 'FIRST 2 HOURS',
    title: 'Executive Summary (EXSUM)',
    owner: 'PSC / RSTL',
    detail: 'Deliver first 2-hour Executive Summary with lifeline colors and resource shortfalls.',
  },
  {
    time: 'H+04:00',
    phase: 'OP PERIOD 1',
    title: 'Draft Support Plan & SitRep',
    owner: 'PSC / OSC',
    detail: 'Transition Run Card assumptions into verified operational period objectives.',
  },
  {
    time: 'H+12:00',
    phase: 'OP PERIOD 1',
    title: 'Shift Transition Briefing',
    owner: 'RSTL / D-RSTL',
    detail: 'Conduct structured handoff to relieving shift with updated checklist progress.',
  },
];
