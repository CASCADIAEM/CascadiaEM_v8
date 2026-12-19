export type PositionTier = 'COMMAND' | 'STAFF' | 'GENERAL';

export interface PositionAction {
  id: string;
  time: string;
  text: string;
  critical2Hr: boolean;
  defaultDone: boolean;
}

export interface PositionProduct {
  id: string;
  name: string;
  dueMinutes: number;
  recipient: string;
  type: string;
}

export interface PositionGuide {
  id: string;
  title: string;
  shortTitle: string;
  tier: PositionTier;
  whereYouFit: string;
  reportsTo: string;
  directReports: string[];
  coordinationLinks: string[];
  initialActions: PositionAction[];
  first2HrProducts: PositionProduct[];
}

export const POSITION_GUIDES: PositionGuide[] = [
  {
    id: 'RSTL',
    title: 'RST Leader / RRCC Director',
    shortTitle: 'RST Leader',
    tier: 'COMMAND',
    whereYouFit:
      'Coordination lead for the Regional Support Team (RST) and initial RRCC activation. Guides the transition from Watch monitoring to full emergency response.',
    reportsTo: 'Regional Administrator (RA) / Deputy Regional Administrator',
    directReports: [
      'Deputy RST Leader (D/RSTL)',
      'Operations Section Chief (OSC)',
      'Planning Section Chief (PSC)',
      'Logistics Section Chief (LSC)',
      'Finance / Admin Section Chief (FSC)',
      'External Affairs Officer (PAO)',
      'Defense Coordinating Officer (DCO)',
    ],
    coordinationLinks: [
      'Watch Desk / MOC',
      'National Watch Center / NRCC',
      'State Emergency Management Directors',
    ],
    initialActions: [
      { id: 'rstl-1', time: '00:00', text: 'Receive situational awareness handoff from Watch Desk / MOC', critical2Hr: true, defaultDone: false },
      { id: 'rstl-2', time: '00:15', text: 'Activate Scenario Run Card and confirm initial assumptions', critical2Hr: true, defaultDone: false },
      { id: 'rstl-3', time: '00:30', text: 'Direct Finance/Admin Chief to open emergency surge funding account', critical2Hr: true, defaultDone: false },
      { id: 'rstl-4', time: '00:45', text: 'Validate baseline assumptions against incoming CIRs with OSC & PSC', critical2Hr: true, defaultDone: false },
      { id: 'rstl-5', time: '01:00', text: 'Chair initial Command & General Staff meeting to align priorities', critical2Hr: true, defaultDone: false },
      { id: 'rstl-6', time: '01:15', text: 'Coordinate with State EM Directors & NRCC on response posture', critical2Hr: true, defaultDone: false },
      { id: 'rstl-7', time: '01:30', text: 'Approve Initial Operating Report (IOR) & Ready F-1 Brief', critical2Hr: true, defaultDone: false },
      { id: 'rstl-8', time: '01:50', text: 'Approve Senior Management Executive Summary (EXSUM)', critical2Hr: true, defaultDone: false },
      { id: 'rstl-9', time: '04:00', text: 'Review Draft Regional Support Plan and SitRep', critical2Hr: false, defaultDone: false },
      { id: 'rstl-10', time: '12:00', text: 'Conduct shift transition briefing with incoming lead', critical2Hr: false, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-ior', name: 'Initial Operating Report (IOR)', dueMinutes: 60, recipient: 'NRCC, Regional Administrator, Command Staff', type: 'IOR' },
      { id: 'prod-f1', name: 'Ready F-1 Activation & Posture Brief', dueMinutes: 90, recipient: 'National Watch Center / NRCC', type: 'F1' },
      { id: 'prod-exsum', name: 'Executive Summary (EXSUM)', dueMinutes: 120, recipient: 'HQ Leadership, RA, State Directors', type: 'EXSUM' },
    ],
  },
  {
    id: 'DRSTL',
    title: 'Deputy RST Leader',
    shortTitle: 'Deputy RSTL',
    tier: 'COMMAND',
    whereYouFit:
      'Chief of Staff to the RST Leader. Runs the internal schedule, tracks the First-2-Hour deliverable clock, manages facility readiness, and coordinates shift transitions.',
    reportsTo: 'RST Leader (RSTL)',
    directReports: ['Administrative Support', 'Readiness Officer'],
    coordinationLinks: ['All Section Chiefs', 'Watch Desk / MOC', 'NRCC Chief of Staff'],
    initialActions: [
      { id: 'drstl-1', time: '00:00', text: 'Verify staff recall and check-in accountability', critical2Hr: true, defaultDone: false },
      { id: 'drstl-2', time: '00:30', text: 'Set up the 2-Hour Deliverable clock and assign note-takers', critical2Hr: true, defaultDone: false },
      { id: 'drstl-3', time: '01:00', text: 'Facilitate Command & General Staff sync meeting', critical2Hr: true, defaultDone: false },
      { id: 'drstl-4', time: '01:45', text: 'Quality-check draft EXSUM and briefing talking points', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-roster', name: 'Activation & Recall Accountability Log', dueMinutes: 45, recipient: 'RSTL & Safety', type: 'IOR' },
      { id: 'prod-vtc', name: 'Leadership VTC Read-Ahead Summary', dueMinutes: 120, recipient: 'HQ / NRCC', type: 'EXSUM' },
    ],
  },
  {
    id: 'MOC',
    title: 'Watch Officer / MOC',
    shortTitle: 'Watch Officer',
    tier: 'STAFF',
    whereYouFit:
      '24/7 Watch monitoring and alerting hub. Detects the incident, sends initial notifications, publishes the first Spot Report, and hands off coordination to the RSTL.',
    reportsTo: 'RST Leader (during activation)',
    directReports: ['Watch Analysts', 'Communications Watch'],
    coordinationLinks: ['National Watch Center', 'USGS / NOAA / NWS', 'State Warning Points'],
    initialActions: [
      { id: 'moc-1', time: '00:00', text: 'Issue initial notification and activate staff recall', critical2Hr: true, defaultDone: false },
      { id: 'moc-2', time: '00:15', text: 'Publish initial Watch Incident Report with verified hazard data', critical2Hr: true, defaultDone: false },
      { id: 'moc-3', time: '00:30', text: 'Brief RST Leader for formal situational awareness handoff', critical2Hr: true, defaultDone: false },
      { id: 'moc-4', time: '01:15', text: 'Transmit Spot Report #1 with initial lifeline baseline', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-spot', name: 'Spot Report #1 (Lifeline Baseline)', dueMinutes: 30, recipient: 'Leadership & Watch Partners', type: 'SPOT' },
    ],
  },
  {
    id: 'PAO',
    title: 'External Affairs / Public Information Officer',
    shortTitle: 'PIO / External',
    tier: 'STAFF',
    whereYouFit:
      'Lead for public warnings, elected-official notifications, media coordination, and Virtual Joint Information Center (JIC) operations.',
    reportsTo: 'RST Leader (RSTL)',
    directReports: ['JIC Coordinator', 'Intergovernmental Liaison'],
    coordinationLinks: ['State EOC PIO', 'External Affairs', 'ESF-2 Alerting'],
    initialActions: [
      { id: 'pao-1', time: '00:30', text: 'Open Virtual JIC with state and local PIOs', critical2Hr: true, defaultDone: false },
      { id: 'pao-2', time: '01:00', text: 'Verify EAS / WEA coverage gaps and backup public messaging', critical2Hr: true, defaultDone: false },
      { id: 'pao-3', time: '01:45', text: 'Publish unified holding statement & elected-official advisory', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-jic', name: 'Unified Public Messaging Advisory', dueMinutes: 105, recipient: 'Media, Elected Officials, State JIC', type: 'EXSUM' },
    ],
  },
  {
    id: 'OSC',
    title: 'Operations Section Chief',
    shortTitle: 'Operations Chief',
    tier: 'GENERAL',
    whereYouFit:
      'Coordinates field response across Emergency Support Functions (ESFs 1–15), deploys response teams, and flags critical life-safety resource shortfalls.',
    reportsTo: 'RST Leader (RSTL)',
    directReports: [
      'Emergency Services Branch (ESF 2, 4, 8, 9, 10, 13)',
      'Human Services Branch (ESF 6, 11)',
      'Infrastructure Branch (ESF 1, 3, 12)',
      'State Liaison Officers (SLOs)',
    ],
    coordinationLinks: ['Planning Chief', 'Logistics Chief', 'State EOC Operations'],
    initialActions: [
      { id: 'osc-1', time: '00:15', text: 'Activate pre-scripted Run Card response teams', critical2Hr: true, defaultDone: false },
      { id: 'osc-2', time: '00:45', text: 'Poll liaisons and ESFs on life-safety CIRs to spot shortfalls', critical2Hr: true, defaultDone: false },
      { id: 'osc-3', time: '01:15', text: 'Confirm responder safety and communications support for teams', critical2Hr: true, defaultDone: false },
      { id: 'osc-4', time: '01:40', text: 'Issue initial Mission Assignments and escalate shortfalls', critical2Hr: true, defaultDone: false },
      { id: 'osc-5', time: '03:00', text: 'Co-chair planning meeting to confirm next-period objectives', critical2Hr: false, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-ma', name: 'Initial Mission Assignment Package', dueMinutes: 90, recipient: 'ESF Leads, RSTL, FSC', type: 'MA' },
      { id: 'prod-shortfall', name: 'Resource Shortfall Escalation Brief', dueMinutes: 110, recipient: 'NRCC Operations & RSTL', type: 'F1' },
    ],
  },
  {
    id: 'PSC',
    title: 'Planning Section Chief',
    shortTitle: 'Planning Chief',
    tier: 'GENERAL',
    whereYouFit:
      'Leads situational analysis, impact modeling checks, Community Lifeline status updates, SitReps, and the Incident Action Plan / Support Plan cycle.',
    reportsTo: 'RST Leader (RSTL)',
    directReports: ['Situation Unit', 'GIS & Modeling Unit', 'Documentation Unit'],
    coordinationLinks: ['Operations Chief', 'State EOC Planning Chief'],
    initialActions: [
      { id: 'psc-1', time: '00:20', text: 'Compare incoming hazard feeds against Run Card baseline', critical2Hr: true, defaultDone: false },
      { id: 'psc-2', time: '00:50', text: 'Assign initial 7 Community Lifeline status colors & summaries', critical2Hr: true, defaultDone: false },
      { id: 'psc-3', time: '01:20', text: 'Draft Senior Management EXSUM & Lifeline Matrix', critical2Hr: true, defaultDone: false },
      { id: 'psc-4', time: '01:55', text: 'Kick off Planning P cycle for Operational Period 1', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-slb', name: 'Leadership Brief & Lifeline Matrix', dueMinutes: 105, recipient: 'RSTL, RA, HQ', type: 'SLB' },
      { id: 'prod-gis', name: 'Model vs. Field Impact Summary', dueMinutes: 75, recipient: 'Command & General Staff', type: 'EXSUM' },
    ],
  },
  {
    id: 'LSC',
    title: 'Logistics Section Chief',
    shortTitle: 'Logistics Chief',
    tier: 'GENERAL',
    whereYouFit:
      'Manages staging bases (ISBs), transportation, generators/fuel, and distribution of water, food, medical, and shelter supplies.',
    reportsTo: 'RST Leader (RSTL)',
    directReports: ['Staging / ISB Unit', 'Transportation Unit', 'Facilities & IT Unit'],
    coordinationLinks: ['Operations Chief', 'Defense Coordinating Officer'],
    initialActions: [
      { id: 'lsc-1', time: '00:30', text: 'Confirm access and readiness of primary staging bases (ISBs)', critical2Hr: true, defaultDone: false },
      { id: 'lsc-2', time: '01:00', text: 'Release pre-scripted life-sustainment supply packages', critical2Hr: true, defaultDone: false },
      { id: 'lsc-3', time: '01:45', text: 'Share initial staging and movement plan', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-isb', name: 'ISB Staging & Supply Push Order', dueMinutes: 110, recipient: 'OSC, DCO, Distribution Hubs', type: 'MA' },
    ],
  },
  {
    id: 'FSC',
    title: 'Finance / Admin Section Chief',
    shortTitle: 'Finance Chief',
    tier: 'GENERAL',
    whereYouFit:
      'Tracks disaster funding codes, mission assignment obligation ceilings, emergency purchasing, and staff time/cost records.',
    reportsTo: 'RST Leader (RSTL)',
    directReports: ['Funds Control Unit', 'Procurement Unit', 'Time & Cost Unit'],
    coordinationLinks: ['RST Leader', 'Operations Chief'],
    initialActions: [
      { id: 'fsc-1', time: '00:30', text: 'Open emergency surge account and cost-tracking codes', critical2Hr: true, defaultDone: false },
      { id: 'fsc-2', time: '01:15', text: 'Verify funds availability for immediate life-safety missions', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-surge', name: 'Surge Account Activation & Cost Code Memo', dueMinutes: 60, recipient: 'RSTL, OSC, Finance HQ', type: 'IOR' },
    ],
  },
  {
    id: 'DCO',
    title: 'Defense Coordinating Officer (DSCA Liaison)',
    shortTitle: 'DSCA Liaison',
    tier: 'STAFF',
    whereYouFit:
      'Civilian-to-military liaison coordinating Defense Support of Civil Authorities (DSCA) airlift, staging bases, and National Guard deconfliction.',
    reportsTo: 'Dual-coordinated with RST Leader',
    directReports: ['Defense Coordinating Element', 'Liaison Officers'],
    coordinationLinks: ['Operations Chief', 'Logistics Chief', 'State National Guard HQ'],
    initialActions: [
      { id: 'dco-1', time: '00:30', text: 'Verify partner airfield and staging-site availability', critical2Hr: true, defaultDone: false },
      { id: 'dco-2', time: '01:15', text: 'Deconflict airlift and staging space with State National Guard', critical2Hr: true, defaultDone: false },
      { id: 'dco-3', time: '01:50', text: 'Process pre-scripted DSCA Mission Assignment requests', critical2Hr: true, defaultDone: false },
    ],
    first2HrProducts: [
      { id: 'prod-dsca', name: 'Airfield & ISB Clearance Matrix', dueMinutes: 90, recipient: 'OSC, LSC', type: 'MA' },
    ],
  },
];
