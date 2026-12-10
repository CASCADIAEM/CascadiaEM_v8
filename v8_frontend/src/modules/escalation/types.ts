export type EscalationStage =
  | 'PRE_INCIDENT_WATCH'
  | 'SPOT_ERT_BRIEFING'
  | 'INCIDENT_ACTIVATION'
  | 'IAP_BASE';

export interface PaceCommsPlan {
  primary: string;
  alternate: string;
  contingency: string;
  emergency: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ErtBriefingPacket {
  whatSummary: string;
  whoNotificationList: string[];
  actionsChecklist: ChecklistItem[];
  paceComms: PaceCommsPlan;
  meetingSlotMinutes: number;
  meetingStartIso: string;
  googleMeetUrl: string;
  humanSignOffBy: string;
  humanSignOffConfirmed: boolean;
}

export interface PreIncidentAdvisory {
  areaZip: string;
  advisoryType: string;
  impactNotes: string;
  standbyResourceIds: string[];
}

export interface IncidentActivationState {
  eocActivationLevel: 'Monitoring' | 'Partial Activation' | 'Full Activation';
  sustainedTriggerNote: string;
  activatedPersonnelIds: string[];
  deployedResourceIds: string[];
}

export interface IapBaseDraft {
  operationalPeriod: string;
  objectives: string[];
  safetyMessage: string;
  planningCycleNotes: string;
  paceComms: PaceCommsPlan;
}

export const DEFAULT_PACE_COMMS: PaceCommsPlan = {
  primary: 'Google Meet (30-min ERT Video Briefing)',
  alternate: 'Phone Conference Bridge',
  contingency: 'MeshCore Off-Grid Radio Bridge',
  emergency: 'Two-Way Radio Net (WQZX896 / VCALL10)',
};

export const ESCALATION_STAGE_META: Record<
  EscalationStage,
  { step: number; title: string; shortLabel: string; description: string }
> = {
  PRE_INCIDENT_WATCH: {
    step: 1,
    title: 'Pre-Incident Watch & Advisory',
    shortLabel: '1. Pre-Incident Watch',
    description: 'Track local advisories by ZIP/area, link rising outages or unit reports, and stage standby resources.',
  },
  SPOT_ERT_BRIEFING: {
    step: 2,
    title: 'Spot Report & ERT Briefing Packet',
    shortLabel: '2. Spot & ERT Briefing',
    description: 'Prepare an initial Spot Report and a 30-minute ERT briefing packet with What, Who, Actions, and P>A>C>E comms.',
  },
  INCIDENT_ACTIVATION: {
    step: 3,
    title: 'Incident Report & Activation',
    shortLabel: '3. Incident & Activation',
    description: 'Upgrade sustained impacts (such as prolonged power outages) into an Incident Report with activated staff and deployed resources.',
  },
  IAP_BASE: {
    step: 4,
    title: 'Incident Action Plan (IAP) Base',
    shortLabel: '4. IAP Base',
    description: 'Seed the base IAP objectives, assignments, P>A>C>E communications plan, and planning cycle for active response.',
  },
};

export function qualifiesForSpotAlert(signal: {
  source: string;
  severity: string;
  magnitude?: number;
  pagerAlert?: string | null;
}): { qualifies: boolean; reason: string } {
  if (signal.source === 'USGS') {
    if ((signal.magnitude ?? 0) >= 4.0) {
      return {
        qualifies: true,
        reason: `Qualifying seismic event (M${signal.magnitude?.toFixed(1)})${
          signal.pagerAlert ? ` · PAGER ${signal.pagerAlert.toUpperCase()}` : ''
        }`,
      };
    }
    if (signal.pagerAlert && ['yellow', 'orange', 'red'].includes(signal.pagerAlert.toLowerCase())) {
      return { qualifies: true, reason: `USGS PAGER ${signal.pagerAlert.toUpperCase()} impact alert` };
    }
  }
  if (signal.severity === 'CRITICAL' || signal.severity === 'WARNING') {
    return { qualifies: true, reason: `High-priority ${signal.severity.toLowerCase()} watch signal` };
  }
  return { qualifies: false, reason: 'Routine monitoring signal' };
}
