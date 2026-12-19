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
  coachingWhy?: string;
  whenToAct?: string;
  successLooksLike?: string;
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
  {
    id: 'winter-edmonds',
    code: 'RC-EDM-WS01',
    name: 'Severe Winter Storm / Snow & Ice',
    subtitle: 'Snohomish County / City of Edmonds — Hills, Wind, Power & Transit Impacts',
    region: 'Snohomish County / City of Edmonds (Puget Sound)',
    hazardType: 'Notice Winter Storm (Snow, Ice, High Wind)',
    activationLevel: 'Level II (Enhanced Watch / Partial EOC)',
    hazusHeadline:
      '72-Hr Onset Window • Steep-Hill Road Closures • Tree/Power Outages • Ferry/Rail & Warming Center Surge',
    statePriorities: [
      { id: 'W-1', text: 'Keep emergency & steep-hill arterial corridors passable (SR-104, SR-524, ferry approach)', lifeline: 'transport' },
      { id: 'W-2', text: 'Open warming centers & check medically fragile / power-dependent residents', lifeline: 'food' },
      { id: 'W-3', text: 'Track power outages and downed-line hazards with Snohomish PUD', lifeline: 'energy' },
      { id: 'W-4', text: 'Clear, plain-language road, transit, and utility messaging to residents', lifeline: 'comms' },
      { id: 'W-5', text: 'Maintain EMS, Fire, and Public Works response on icy hills', lifeline: 'safety' },
    ],
    federalObjectives: [
      { id: 'F-1', text: 'Pre-stage plow/sand crews & chains on priority hill routes before onset', owner: 'OSC', dispatched: false },
      { id: 'F-2', text: 'Confirm backup generator fuel & staff for warming shelters', owner: 'LSC', dispatched: false },
      { id: 'F-3', text: 'Coordinate Snohomish PUD & WSDOT liaison updates every 2 hours', owner: 'PSC', dispatched: false },
      { id: 'F-4', text: 'Publish unified "Stay Off Icy Hills / Outage Safety" public guidance', owner: 'PAO', dispatched: false },
    ],
    capabilities: [
      {
        id: 'cap-w1',
        name: '1. Life-Safety Mobility & Steep-Hill Access',
        code: 'MOB',
        lifeline: 'transport',
        objectiveType: 'LIFESAFETY',
        modeledImpact: 'Snow/ice accumulation on hills isolates neighborhoods and slows EMS/Fire access.',
        cirs: [
          {
            id: 'W-1A',
            question: 'Which steep-hill arterials, ferry ramps, and hospital approaches are prioritized for treatment?',
            resource: 'Public Works / WSDOT / Snohomish County',
            action: 'Confirm priority snow-route list and pre-treat hills 12–24 hrs before snow starts.',
            owner: 'OSC',
            status: 'ASSUMED',
            finding: 'Verify SR-104, Main St/5th Ave hill grades, and Edmonds Ferry Terminal corridor.',
            coachingWhy: 'In Puget Sound, even 2 inches of snow plus overnight freeze turns steep hills into impassable hazards for ambulances and stranded commuters.',
            whenToAct: 'H-24 to H-6 (before temperatures drop below freezing).',
            successLooksLike: 'All priority fire/EMS corridors are pre-treated, mapped on the COP, and posted publicly so residents know which routes stay open.',
          },
        ],
      },
      {
        id: 'cap-w2',
        name: '2. Power Outages, Warming Shelters & Vulnerable Residents',
        code: 'PWR',
        lifeline: 'energy',
        objectiveType: 'LIFESAFETY',
        modeledImpact: 'Heavy wet snow and wind gusts knock down trees onto overhead power lines.',
        cirs: [
          {
            id: 'W-2A',
            question: 'Are warming centers staffed, heated, and backed up by generators?',
            resource: 'Red Cross / Parks & Facilities / Snohomish PUD',
            action: 'Confirm shelter opening trigger (e.g., >4 hrs outage below 32°F) and generator fuel.',
            owner: 'LSC',
            status: 'ASSUMED',
            finding: 'Awaiting Snohomish PUD outage forecast and shelter staffing confirmation.',
            coachingWhy: 'Cold-weather power loss becomes a life-safety emergency fastest for seniors, infants, and people relying on powered medical devices.',
            whenToAct: 'H-12 to H+0 (stand up before overnight freeze).',
            successLooksLike: 'At least one warming center is verified open with backup power, ADA access, snacks/water, and hours broadcast to residents.',
          },
        ],
      },
    ],
  },
  {
    id: 'cyber-cascade',
    code: 'RC-EDM-CY01',
    name: 'Cyber Disruption & Infrastructure Cascade',
    subtitle: 'Snohomish County / City of Edmonds — Banking, Point-of-Sale & City Systems',
    region: 'Snohomish County / City of Edmonds (Regional Partners)',
    hazardType: 'High-Threat Cyber / AI-Enabled Disruption',
    activationLevel: 'Level II (Enhanced Watch / Continuity Posture)',
    hazusHeadline:
      'Elevated Threat • Banking / Point-of-Sale Outages • Water/Utility Telemetry Risk • Comms Spoofing',
    statePriorities: [
      { id: 'C-1', text: 'Protect public safety, 911 dispatch, and water/wastewater operations', lifeline: 'safety' },
      { id: 'C-2', text: 'Maintain trusted, verified communications (assume email/SMS may be spoofed)', lifeline: 'comms' },
      { id: 'C-3', text: 'Support community access to food, fuel, and essentials if card/banking fails', lifeline: 'food' },
      { id: 'C-4', text: 'Preserve forensic evidence and notify WA State EMD / CISA immediately', lifeline: 'comms' },
    ],
    federalObjectives: [
      { id: 'F-1', text: 'Switch Incident Logs & key contacts to offline/paper + verified voice backup', owner: 'PSC', dispatched: false },
      { id: 'F-2', text: 'Verify water/power manual override readiness with Public Works & PUD', owner: 'OSC', dispatched: false },
      { id: 'F-3', text: 'Issue plain-language scam/rumor-control advisory via verified channels', owner: 'PAO', dispatched: false },
      { id: 'F-4', text: 'File early notification with WA EMD, CISA Region 10, and IT Security Lead', owner: 'RSTL', dispatched: false },
    ],
    capabilities: [
      {
        id: 'cap-c1',
        name: '1. Offline Continuity & Verified Communications',
        code: 'COM',
        lifeline: 'comms',
        objectiveType: 'LIFESAFETY',
        modeledImpact: 'AI-enabled phishing, deepfakes, or network outages degrade trust in digital messages.',
        cirs: [
          {
            id: 'C-1A',
            question: 'Can the EOC operate if cloud email, internet, and payment networks go offline?',
            resource: 'IT Lead / Local SQLite Offline PWA / Radio',
            action: 'Confirm offline Watch Log, printed contact roster, and VHF/radio backup check.',
            owner: 'PSC',
            status: 'ASSUMED',
            finding: 'Verify out-of-band phone/radio verification passphrases before issuing orders.',
            coachingWhy: 'During a cyber event, email or chat may be compromised or down. Using pre-verified phone/radio channels stops scammers and keeps decisions trusted.',
            whenToAct: 'Immediately upon elevated threat or first unexplained system outage (0–30 min).',
            successLooksLike: 'Core staff can check in, log actions offline (ICS-214), and confirm instructions via a secondary verified voice/radio channel.',
          },
        ],
      },
      {
        id: 'cap-c2',
        name: '2. Banking, Point-of-Sale & Essential Goods Continuity',
        code: 'ECON',
        lifeline: 'food',
        objectiveType: 'SUPPORT',
        modeledImpact: 'Card-reader, ATM, or banking disruptions slow groceries, fuel, and pharmacy purchases.',
        cirs: [
          {
            id: 'C-2A',
            question: 'Are residents and essential vendors prepared for temporary cash/offline operations?',
            resource: 'PAO / Emergency Management / Business Liaisons',
            action: 'Draft calm, factual guidance: verify bank notices directly, keep essentials on hand, avoid panic.',
            owner: 'PAO',
            status: 'ASSUMED',
            finding: 'Pre-scripted rumor-control statement ready for approval.',
            coachingWhy: 'Fast, calm, factual updates prevent panic runs on ATMs/groceries and protect residents from follow-on phishing scams.',
            whenToAct: 'Within 60 minutes of confirmed banking or point-of-sale disruption.',
            successLooksLike: 'Residents receive one clear update from an official city/county channel explaining what is affected, what still works, and how to stay safe from scams.',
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
