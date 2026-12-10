export type WatchReportType = 'SPOT_REPORT' | 'INCIDENT_REPORT' | 'DAILY_SA_REPORT';

export type HazardSource =
  | 'USGS'
  | 'NWS_NOAA'
  | 'NIFC_WILDFIRE'
  | 'GMAIL_INTAKE'
  | 'GOOGLE_CHAT'
  | 'CALENDAR_MEET'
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
  magnitude?: number;
  depthKm?: number | null;
  lat?: number | null;
  lon?: number | null;
  pagerAlert?: string | null;
  feltReports?: number | null;
  verified?: boolean;
  detectedAgency?: 'USGS' | 'NWS/NOAA' | 'PDC' | 'CISA' | 'FIELD_EMAIL' | 'OTHER';
  extractedLocation?: string;
}

export interface WatchReportEntry {
  id: string;
  text: string;
  source: string;
  timestamp: string;
  verified: boolean;
}

export const WATCH_REPORT_LABELS: Record<WatchReportType, { title: string; subtitle: string; code: string }> = {
  SPOT_REPORT: {
    title: 'Spot Report',
    subtitle: 'Rapid single-event operational update for immediate awareness.',
    code: 'SPOT',
  },
  INCIDENT_REPORT: {
    title: 'Incident Report',
    subtitle: 'Structured summary of a developing incident, impacts, and immediate actions.',
    code: 'INCIDENT',
  },
  DAILY_SA_REPORT: {
    title: 'Daily Situational Awareness Report',
    subtitle: '24-hour watch rollup combining verified watch logs, weather, and regional hazard signals.',
    code: 'DAILY-SA',
  },
};
