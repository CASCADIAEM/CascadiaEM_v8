export type WatchReportType =
  | 'SPOT_REPORT'
  | 'INCIDENT_REPORT'
  | 'DAILY_SA_REPORT'
  | 'INITIAL_OPERATING_REPORT';

export type HazardSource =
  | 'USGS'
  | 'NWS_NOAA'
  | 'NIFC_WILDFIRE'
  | 'GMAIL_INTAKE'
  | 'GOOGLE_CHAT'
  | 'CALENDAR_MEET'
  | 'SOCIAL_LEAD'
  | 'MANUAL_WATCH';

export interface HazardSignal {
  id: string;
  source: HazardSource;
  severity: 'INFO' | 'ADVISORY' | 'WARNING' | 'CRITICAL';
  title: string;
  summary: string;
  timestamp: string;
  region: string;
  url?: string;
  sourceUrl?: string;
  usgsUrl?: string | null;
  pagerUrl?: string | null;
  tsunamiUrl?: string | null;
  magnitude?: number;
  depthKm?: number | null;
  lat?: number | null;
  lon?: number | null;
  pagerAlert?: string | null;
  feltReports?: number | null;
  tsunamiFlag?: boolean;
  updatedAt?: string;
  verified?: boolean;
  isAuthoritativeOfficial?: boolean;
  officialSourceBadge?: string;
  verificationBadge?: string;
  confirmedBySource?: string;
  sourceLabel?: string;
  mailbox?: string;
  deliveredMailboxes?: string[];
  inboxCategory?: string;
  externalMessageId?: string;
  detectedAgency?:
    | 'USGS'
    | 'NWS/NOAA'
    | 'PDC'
    | 'WA_EMD_EVERBRIDGE'
    | 'KING_COUNTY_ALERTSENSE'
    | 'CISA'
    | 'FIELD_EMAIL'
    | 'SOCIAL_FACEBOOK'
    | 'SOCIAL_OTHER'
    | 'OTHER';
  extractedLocation?: string;
}

export interface WatchReportEntry {
  id: string;
  text: string;
  source: string;
  timestamp: string;
  verified: boolean;
  sourceType?: 'AI-Drafted' | 'Human-Verified';
  url?: string;
}

export const WATCH_REPORT_LABELS: Record<
  WatchReportType,
  { title: string; abbr: string; subtitle: string; code: string }
> = {
  SPOT_REPORT: {
    title: 'Spot Report',
    abbr: 'SR',
    subtitle: 'Rapid single-event operational update for immediate awareness.',
    code: 'SPOT',
  },
  INCIDENT_REPORT: {
    title: 'Incident Report',
    abbr: 'IR',
    subtitle: 'Structured summary of a developing incident, impacts, and immediate actions.',
    code: 'INCIDENT',
  },
  DAILY_SA_REPORT: {
    title: 'Daily Situational Awareness Report',
    abbr: 'DSAR',
    subtitle: '24-hour watch rollup combining verified watch logs, weather, and regional hazard signals.',
    code: 'DAILY-SA',
  },
  INITIAL_OPERATING_REPORT: {
    title: 'Initial Operating Report',
    abbr: 'IOR',
    subtitle: 'Initial operational posture, life-safety priorities, and resource activation baseline.',
    code: 'IOR',
  },
};
