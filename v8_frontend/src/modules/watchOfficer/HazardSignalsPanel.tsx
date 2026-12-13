import React, { useEffect, useMemo, useState } from 'react';
import {
  Radio,
  RefreshCw,
  AlertTriangle,
  AlertOctagon,
  ShieldAlert,
  Info,
  WifiOff,
  ExternalLink,
  FilePlus2,
  ChevronDown,
  ChevronUp,
  Waves,
  Globe,
  MapPin,
  Gauge,
  Activity,
  Check,
  CheckCircle2,
  Archive,
  Mail,
  Copy,
  BadgeCheck,
  MoreVertical,
  CloudRain,
  Building2,
  Flame,
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import type { HazardSignal, HazardSource } from './types';
import {
  buildSocialLeadSignal,
  parseCalendarMeetSignalDraft,
  parseGmailSignalDraft,
  parseGoogleChatSignalDraft,
  type SocialLeadPlatform,
} from '../escalation/workspacePayloads';
import { buildNwsWebAlertUrl } from '../GisModule/utils/hazardLayers';
import { useGoogleWorkspaceConfig } from '../../services/googleWorkspace/workspaceConfigStore';
import {
  fetchGmailSignalsOnDemand,
  subscribeToGmailBridgeStream,
  type RawGmailBridgeMessage,
} from '../../services/googleWorkspace/workspaceConnectorClient';
import {
  dedupeSignals,
  detectEarthquakeSwarms,
  detectRawUsgsSwarmClusters,
  evaluateSignalTriage,
  mergeSignalsInPlace,
  normalizePagerTier,
  selectPrioritizedNwsAlerts,
  selectPrioritizedUsgsQuakes,
  sortEvaluatedSignals,
  useTriageSettings,
  type EarthquakeSwarmCluster,
  type EvaluatedSignal,
  type PagerTier,
  type SignalSeverityTier,
  type SignalSortMode,
} from './signalTriageEngine';
import {
  clearDismissedSwarmIds,
  dismissSwarmIds,
  filterDismissedSwarms,
  loadDismissedSwarmIds,
  useJurisdictionEocStatus,
} from './jurisdictionEocStatusStore';
import { JurisdictionEocStatusBoard } from './JurisdictionEocStatusBoard';
import {
  loadPersistedWatchSignals,
  savePersistedWatchSignals,
} from './gmailSignalsStore';
import {
  describeSignalMapFlyTo,
  requestSignalMapFlyTo,
  resolveSignalMapTarget,
  type SignalMapFlyToTarget,
} from './signalMapTarget';

export type SignalVisualCategoryKey =
  | 'SEOC_AWC'
  | 'SEISMIC'
  | 'EMERGENCY_MGMT'
  | 'WEATHER_FLOOD'
  | 'HAZARD_ADVISORY'
  | 'WILDFIRE'
  | 'WATCH_NOTICE';

export interface SignalVisualCategoryMeta {
  key: SignalVisualCategoryKey;
  label: string;
  cardAccentClass: string;
  labelClass: string;
  isSeocAwc: boolean;
}

/**
 * Classifies a triaged signal into a visually distinct operational category
 * (SEOC Alert & Warning, Seismic, Emergency Mgmt, Weather & Flood, Hazard Advisory, Wildfire)
 * so Watch Officers can differentiate Gmail alerts and public feeds at a glance.
 */
export function classifySignalCardCategory(item: EvaluatedSignal): SignalVisualCategoryMeta {
  const sig = item.signal;
  const isSeocAwc = item.flags.some((f) => f.code === 'SEOC_AWC_ALERT');
  if (isSeocAwc) {
    return {
      key: 'SEOC_AWC',
      label: 'SEOC ALERT & WARNING',
      cardAccentClass: 'cem-signal-card--cat-seoc',
      labelClass: 'cem-signal-cat-label--seoc',
      isSeocAwc: true,
    };
  }

  if (sig.source === 'USGS' || sig.detectedAgency === 'USGS') {
    return {
      key: 'SEISMIC',
      label: sig.source === 'GMAIL_INTAKE' ? 'SEISMIC · USGS ENS' : 'SEISMIC · USGS',
      cardAccentClass: 'cem-signal-card--cat-seismic',
      labelClass: 'cem-signal-cat-label--seismic',
      isSeocAwc: false,
    };
  }

  if (
    sig.detectedAgency === 'WA_EMD_EVERBRIDGE' ||
    sig.detectedAgency === 'KING_COUNTY_ALERTSENSE'
  ) {
    const agencyShort =
      sig.detectedAgency === 'KING_COUNTY_ALERTSENSE' ? 'KCOEM' : 'WA EMD';
    return {
      key: 'EMERGENCY_MGMT',
      label: `EMERGENCY MGMT · ${agencyShort}`,
      cardAccentClass: 'cem-signal-card--cat-em',
      labelClass: 'cem-signal-cat-label--em',
      isSeocAwc: false,
    };
  }

  if (sig.detectedAgency === 'PDC') {
    return {
      key: 'HAZARD_ADVISORY',
      label: 'HAZARD ADVISORY · PDC',
      cardAccentClass: 'cem-signal-card--cat-advisory',
      labelClass: 'cem-signal-cat-label--advisory',
      isSeocAwc: false,
    };
  }

  if (sig.source === 'NIFC_WILDFIRE') {
    return {
      key: 'WILDFIRE',
      label: 'WILDFIRE · NIFC',
      cardAccentClass: 'cem-signal-card--cat-wildfire',
      labelClass: 'cem-signal-cat-label--wildfire',
      isSeocAwc: false,
    };
  }

  if (
    sig.source === 'NWS_NOAA' ||
    sig.detectedAgency === 'NWS/NOAA' ||
    /\b(flood|wind|storm|weather|rain|snow|winter|atmospheric\s+river|coastal)\b/i.test(sig.title)
  ) {
    return {
      key: 'WEATHER_FLOOD',
      label: sig.detectedAgency === 'NWS/NOAA' || sig.source === 'NWS_NOAA'
        ? 'WEATHER & FLOOD · NWS'
        : 'WEATHER & FLOOD',
      cardAccentClass: 'cem-signal-card--cat-weather',
      labelClass: 'cem-signal-cat-label--weather',
      isSeocAwc: false,
    };
  }

  return {
    key: 'WATCH_NOTICE',
    label: sig.source === 'SOCIAL_LEAD' ? 'SOCIAL LEAD' : 'WATCH NOTICE',
    cardAccentClass: 'cem-signal-card--neutral',
    labelClass: 'cem-signal-cat-label--watch',
    isSeocAwc: false,
  };
}

interface HazardSignalsPanelProps {
  addedReportSignalIds?: string[];
  initialSignals?: HazardSignal[];
  onLogSignal: (signal: HazardSignal) => void;
  onPullIntoReport: (signal: HazardSignal, targetType?: 'SPOT_REPORT' | 'INCIDENT_REPORT') => void;
  onPromoteToAdvisory: (signal: HazardSignal) => void;
  onDraftInSitRep?: (signal: HazardSignal) => void;
  onFlyToSignal?: (signal: HazardSignal, target: SignalMapFlyToTarget) => void;
}

const SOURCE_LABELS: Record<HazardSource, string> = {
  USGS: 'USGS Seismic',
  NWS_NOAA: 'NWS / NOAA',
  NIFC_WILDFIRE: 'NIFC Wildfire',
  GMAIL_INTAKE: 'Gmail / Email',
  GOOGLE_CHAT: 'Google Chat',
  CALENDAR_MEET: 'Calendar / Meet',
  SOCIAL_LEAD: 'Social / Facebook Lead',
  MANUAL_WATCH: 'Manual Watch',
};

async function fetchPublicHazardSignals(): Promise<{
  signals: HazardSignal[];
  warnings: string[];
  rawUsgsSwarms: EarthquakeSwarmCluster[];
}> {
  const signals: HazardSignal[] = [];
  const warnings: string[] = [];
  let rawUsgsSwarms: EarthquakeSwarmCluster[] = [];
  const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;

  const [usgsRes, nwsRes, nifcRes] = await Promise.allSettled([
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/1.0_day.geojson'),
    fetch('https://api.weather.gov/alerts/active?area=WA,OR', {
      headers: { Accept: 'application/geo+json' },
    }),
    fetch(
      `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query?where=${encodeURIComponent(
        `FireDiscoveryDateTime >= ${ninetyDaysAgo}`
      )}&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=poly_IncidentName,IncidentName,poly_GISAcres,GISAcres,DailyAcres,poly_PercentContained,PercentContained,FireDiscoveryDateTime&resultRecordCount=10&f=geojson`
    ),
  ]);

  if (usgsRes.status === 'fulfilled' && usgsRes.value.ok) {
    const data = (await usgsRes.value.json()) as {
      features?: Array<{
        id: string;
        geometry?: { coordinates?: [number, number, number] };
        properties: Record<string, any>;
      }>;
    };
    const allUsgsFeatures = data.features || [];
    rawUsgsSwarms = detectRawUsgsSwarmClusters(allUsgsFeatures);
    const prioritizedQuakes = selectPrioritizedUsgsQuakes(allUsgsFeatures, 24);
    for (const f of prioritizedQuakes) {
      const props = f.properties || {};
      const mag = Number(props.mag ?? 0);
      const place = String(props.place || 'Pacific Region');
      const pager = normalizePagerTier(props.alert);
      const felt = typeof props.felt === 'number' ? props.felt : null;
      const tsunamiFlag = Number(props.tsunami ?? 0) === 1;
      const eventUrl = typeof props.url === 'string' && props.url ? props.url : undefined;
      const pagerUrl = pager && eventUrl ? `${eventUrl.replace(/\/$/, '')}/pager` : null;
      const tsunamiUrl = tsunamiFlag ? 'https://www.tsunami.gov/' : null;
      const coords = f.geometry?.coordinates;
      const lon = typeof coords?.[0] === 'number' ? coords[0] : null;
      const lat = typeof coords?.[1] === 'number' ? coords[1] : null;
      const depthKm = typeof coords?.[2] === 'number' ? coords[2] : null;
      signals.push({
        id: `usgs-${f.id}`,
        source: 'USGS',
        severity:
          tsunamiFlag || pager === 'red' || pager === 'orange' || mag >= 4.0
            ? 'CRITICAL'
            : pager === 'yellow' || mag >= 3.6
              ? 'WARNING'
              : 'ADVISORY',
        title: `M${mag.toFixed(1)} Earthquake — ${place}`,
        summary: `USGS M${mag.toFixed(1)} near ${place}${depthKm !== null ? ` · Depth: ${depthKm.toFixed(1)} km` : ''}${pager ? ` · PAGER: ${pager.toUpperCase()}` : ''}${felt ? ` · Felt reports: ${felt}` : ''}${tsunamiFlag ? ' · TSUNAMI MESSAGE ISSUED' : ''}.`,
        timestamp: new Date(Number(props.time || Date.now())).toISOString(),
        region: place,
        url: eventUrl,
        sourceUrl: 'https://earthquake.usgs.gov/earthquakes/map/',
        pagerUrl,
        tsunamiUrl,
        magnitude: mag,
        depthKm,
        lat,
        lon,
        pagerAlert: pager,
        feltReports: felt,
        tsunamiFlag,
      });
    }
  } else {
    warnings.push('USGS feed unavailable (offline or blocked)');
  }

  if (nwsRes.status === 'fulfilled' && nwsRes.value.ok) {
    const data = (await nwsRes.value.json()) as { features?: Array<{ id: string; properties: Record<string, any> }> };
    const prioritizedAlerts = selectPrioritizedNwsAlerts(data.features || [], 12);
    for (const f of prioritizedAlerts) {
      const props = f.properties || {};
      const sev = String(props.severity || '').toLowerCase();
      const eventTitle = String(props.event || 'NWS Weather Alert');
      const alertSummary = String(props.headline || props.description || 'Active NWS / NOAA advisory.').slice(0, 220);
      const tsunamiFlag = /\btsunami\b/i.test(`${eventTitle} ${alertSummary}`);
      const alertUrl = buildNwsWebAlertUrl(props);
      signals.push({
        id: `nws-${f.id || props.id || Math.random()}`,
        source: 'NWS_NOAA',
        severity: tsunamiFlag || sev === 'extreme' ? 'CRITICAL' : sev === 'severe' ? 'WARNING' : 'ADVISORY',
        title: eventTitle,
        summary: alertSummary,
        timestamp: String(props.sent || props.effective || new Date().toISOString()),
        region: String(props.areaDesc || 'WA / OR').slice(0, 90),
        url: alertUrl,
        sourceUrl: alertUrl,
        tsunamiUrl: tsunamiFlag ? alertUrl || 'https://www.tsunami.gov/' : null,
        tsunamiFlag,
      });
    }
  } else {
    warnings.push('NWS / NOAA feed unavailable');
  }

  if (nifcRes.status === 'fulfilled' && nifcRes.value.ok) {
    const data = (await nifcRes.value.json()) as { features?: Array<{ properties: Record<string, any> }> };
    for (const f of (data.features || []).slice(0, 6)) {
      const props = f.properties || {};
      const name = String(props.poly_IncidentName || props.IncidentName || 'Unnamed Wildfire');
      const acres = Number(props.GISAcres || props.poly_GISAcres || props.IncidentSize || props.DailyAcres || 0);
      const pct = Number(props.poly_PercentContained || props.PercentContained || 0);
      signals.push({
        id: `nifc-${name}-${acres}`,
        source: 'NIFC_WILDFIRE',
        severity: acres >= 1000 ? 'WARNING' : 'ADVISORY',
        title: `${name} Wildfire (${Math.round(acres).toLocaleString()} acres)`,
        summary: `NIFC perimeter report: ${Math.round(acres).toLocaleString()} acres, ${pct}% contained (90-day active window).`,
        timestamp: new Date(Number(props.FireDiscoveryDateTime || Date.now())).toISOString(),
        region: 'Pacific Northwest',
      });
    }
  } else {
    warnings.push('NIFC wildfire feed unavailable');
  }

  return { signals, warnings, rawUsgsSwarms };
}

export const HazardSignalsPanel: React.FC<HazardSignalsPanelProps> = ({
  addedReportSignalIds = [],
  initialSignals,
  onLogSignal,
  onPullIntoReport,
  onPromoteToAdvisory,
  onDraftInSitRep,
  onFlyToSignal,
}) => {
  const { config: gwsConfig } = useGoogleWorkspaceConfig();
  const { settings: triageSettings, updateSettings: updateTriageSettings } = useTriageSettings();
  const {
    state: eocStatusState,
    updateJurisdiction: updateJurisdictionStatus,
    updateAwc: updateSeocAwc,
    ingestSignals: ingestSignalsForEocStatus,
  } = useJurisdictionEocStatus();
  const [signals, setSignals] = useState<HazardSignal[]>(
    () => initialSignals ?? loadPersistedWatchSignals()
  );
  const [rawUsgsSwarms, setRawUsgsSwarms] = useState<EarthquakeSwarmCluster[]>([]);
  const [dismissedSwarmIds, setDismissedSwarmIds] = useState<string[]>(() =>
    loadDismissedSwarmIds()
  );
  const [warnings, setWarnings] = useState<string[]>([]);
  const [filter, setFilter] = useState<'ALL' | HazardSource>('ALL');
  const [sortMode, setSortMode] = useState<SignalSortMode>('PRIORITY');
  const [loading, setLoading] = useState(false);
  const [intakeDrawer, setIntakeDrawer] = useState<'NONE' | 'GMAIL' | 'SOCIAL' | 'CHAT' | 'CALENDAR' | 'MANUAL'>('NONE');
  const [manualTitle, setManualTitle] = useState('');
  const [manualSummary, setManualSummary] = useState('');
  const [gmailSubject, setGmailSubject] = useState('');
  const [gmailSender, setGmailSender] = useState('');
  const [gmailMailbox, setGmailMailbox] = useState(
    () => gwsConfig.gmailMailboxes?.[0] || 'watchcenter@cascadia-em.com'
  );
  const [gmailLocation, setGmailLocation] = useState('');
  const [gmailMessageUrl, setGmailMessageUrl] = useState('');
  const [gmailBody, setGmailBody] = useState('');
  const [gmailCorroborated, setGmailCorroborated] = useState(!gwsConfig.gmailDefaultUnconfirmed);
  const [gmailFetching, setGmailFetching] = useState(false);
  const [gmailBridgeState, setGmailBridgeState] = useState<
    'IDLE' | 'CONNECTED' | 'STANDBY' | 'UNREACHABLE'
  >('IDLE');
  const [gmailStatusHint, setGmailStatusHint] = useState('');
  const [socialPlatform, setSocialPlatform] = useState<SocialLeadPlatform>('FACEBOOK');
  const [socialHeadline, setSocialHeadline] = useState('');
  const [socialLocation, setSocialLocation] = useState('Edmonds / South Snohomish, WA');
  const [socialMag, setSocialMag] = useState('');
  const [socialPostUrl, setSocialPostUrl] = useState('');
  const [socialDetails, setSocialDetails] = useState('');
  const [chatSender, setChatSender] = useState('');
  const [chatBody, setChatBody] = useState('');
  const [calTitle, setCalTitle] = useState('');
  const [calOrganizer, setCalOrganizer] = useState('');
  const [calStart, setCalStart] = useState(() => new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16));
  const [calMeetUrl, setCalMeetUrl] = useState(gwsConfig.defaultMeetUrl);
  const [calNotes, setCalNotes] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [expandedSignalIds, setExpandedSignalIds] = useState<Record<string, boolean>>({});
  const [acknowledgedSignalIds, setAcknowledgedSignalIds] = useState<Record<string, boolean>>({});
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [copiedSignalLinkId, setCopiedSignalLinkId] = useState<string | null>(null);
  const [showFilteredArchive, setShowFilteredArchive] = useState(false);

  const handleCopySignalText = async (id: string, textToCopy: string, isUrl: boolean) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = textToCopy;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedSignalLinkId(id);
    setActionMsg(
      isUrl
        ? 'Copied signal reference URL to clipboard.'
        : 'Copied threat headline and summary to clipboard.'
    );
    window.setTimeout(() => {
      setCopiedSignalLinkId((cur) => (cur === id ? null : cur));
    }, 2000);
  };

  const handleFlyToSignalOnMap = (sig: HazardSignal) => {
    const target = requestSignalMapFlyTo(sig);
    onFlyToSignal?.(sig, target);
    setActionMsg(
      `Opening Regional Hazard Map focused on ${target.locationLabel}.`
    );
  };

  const handleToggleAcknowledgeSignal = (sig: HazardSignal) => {
    setAcknowledgedSignalIds((prev) => {
      const nextAck = !prev[sig.id];
      setActionMsg(
        nextAck
          ? `Acknowledged "${sig.title}" as reviewed.`
          : `Cleared acknowledgement on "${sig.title}".`
      );
      return { ...prev, [sig.id]: nextAck };
    });
  };

  const addedIdSet = useMemo(() => new Set(addedReportSignalIds), [addedReportSignalIds]);

  useEffect(() => {
    if (!openActionMenuId) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-signal-action-menu]')) {
        setOpenActionMenuId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenActionMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openActionMenuId]);

  const toggleSignalExpanded = (id: string) => {
    setExpandedSignalIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyIncomingGmailMessages = (
    rawMessages: RawGmailBridgeMessage[],
    options: { connected: boolean; bridgeReachable: boolean; announce?: boolean }
  ) => {
    const parsedGmail = rawMessages.map((m) =>
      parseGmailSignalDraft(m.subject, m.sender, m.body, {
        timestampIso: m.receivedAt,
        corroborated: gwsConfig.gmailDefaultUnconfirmed ? undefined : true,
        messageId: m.messageId || m.id,
        threadId: m.threadId,
        eventId: m.eventId,
        messageUrl: m.messageUrl,
        sourceUrl: m.sourceUrl,
        mailbox: m.mailbox,
        deliveredMailboxes: m.deliveredMailboxes,
        inboxCategory: m.inboxCategory || m.labels?.join(', '),
      })
    );

    if (!gwsConfig.gmailEnabled) {
      setGmailBridgeState('IDLE');
      setGmailStatusHint('Gmail intake disabled in Settings');
      return parsedGmail;
    }

    if (options.connected) {
      setGmailBridgeState('CONNECTED');
      setIntakeDrawer((cur) => (cur === 'GMAIL' ? 'NONE' : cur));
      setGmailStatusHint(
        `Auto-sync live · ${parsedGmail.length} message(s) across ${
          (gwsConfig.gmailMailboxes || []).length || 3
        } Cascadia inboxes`
      );
      if (parsedGmail.length > 0) {
        setSignals((prev) => {
          const next = dedupeSignals(mergeSignalsInPlace(prev, parsedGmail));
          savePersistedWatchSignals(next);
          return next;
        });
        ingestSignalsForEocStatus(parsedGmail);
        if (options.announce) {
          setActionMsg(`Synced ${parsedGmail.length} Gmail alert(s) into the Signals queue.`);
        }
      } else if (options.announce) {
        setActionMsg('Gmail sync complete — no new matching alerts.');
      }
    } else if (options.bridgeReachable) {
      setGmailBridgeState('STANDBY');
      setIntakeDrawer((cur) => (cur === 'GMAIL' ? 'NONE' : cur));
      setGmailStatusHint(
        `Auto-sync listening · ${(gwsConfig.gmailMailboxes || []).length || 3} Cascadia inboxes`
      );
      if (options.announce) setActionMsg('');
    } else {
      setGmailBridgeState('UNREACHABLE');
      setGmailStatusHint('Local Gmail bridge unreachable — manual fallback available');
      if (options.announce) setActionMsg('');
    }

    return parsedGmail;
  };

  const syncLocalGmailBridge = async (announce = false) => {
    if (!gwsConfig.gmailEnabled) {
      setGmailBridgeState('IDLE');
      setGmailStatusHint('Gmail intake disabled in Settings');
      return;
    }
    setGmailFetching(true);
    try {
      const res = await fetchGmailSignalsOnDemand(gwsConfig);
      applyIncomingGmailMessages(res.messages, {
        connected: res.connected,
        bridgeReachable: res.bridgeReachable,
        announce,
      });
    } finally {
      setGmailFetching(false);
    }
  };

  const refreshFeeds = async () => {
    setLoading(true);
    setActionMsg('');
    try {
      const [result, gmailRes] = await Promise.all([
        fetchPublicHazardSignals(),
        gwsConfig.gmailEnabled
          ? fetchGmailSignalsOnDemand(gwsConfig)
          : Promise.resolve({
              messages: [],
              statusMessage: 'Gmail Signal Intake is disabled in Master Settings.',
              connected: false,
              bridgeReachable: false,
              mailboxesChecked: gwsConfig.gmailMailboxes || [],
            }),
      ]);

      const parsedGmail = applyIncomingGmailMessages(gmailRes.messages, {
        connected: gmailRes.connected,
        bridgeReachable: gmailRes.bridgeReachable,
        announce: false,
      });

      setSignals((prev) => {
        const localOnes = prev.filter(
          (s) =>
            s.source === 'MANUAL_WATCH' ||
            s.source === 'SOCIAL_LEAD' ||
            s.source === 'GOOGLE_CHAT' ||
            s.source === 'CALENDAR_MEET'
        );
        const existingFeedAndGmail = prev.filter(
          (s) =>
            s.source === 'USGS' ||
            s.source === 'NWS_NOAA' ||
            s.source === 'NIFC_WILDFIRE' ||
            s.source === 'GMAIL_INTAKE'
        );
        const mergedIncoming = mergeSignalsInPlace(existingFeedAndGmail, [
          ...parsedGmail,
          ...result.signals,
        ]);
        const nextAll = dedupeSignals([...localOnes, ...mergedIncoming]);
        savePersistedWatchSignals(nextAll);
        return nextAll;
      });
      setRawUsgsSwarms(result.rawUsgsSwarms);
      if (parsedGmail.length > 0 || result.signals.length > 0) {
        ingestSignalsForEocStatus([...parsedGmail, ...result.signals]);
      }
      setWarnings(Array.from(new Set(result.warnings)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshFeeds();
  }, []);

  // Automatic local Gmail bridge push (SSE) + periodic local-bridge background pull
  useEffect(() => {
    if (!gwsConfig.gmailEnabled) {
      setGmailBridgeState('IDLE');
      setGmailStatusHint('Gmail intake disabled in Settings');
      return;
    }

    const unsubscribeStream = subscribeToGmailBridgeStream(gwsConfig, {
      onSync: (payload) => {
        applyIncomingGmailMessages(payload.messages, {
          connected: payload.connected,
          bridgeReachable: payload.bridgeReachable,
          announce: false,
        });
      },
    });

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void syncLocalGmailBridge(false);
      }
    };

    const backgroundTimer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void syncLocalGmailBridge(false);
      }
    }, 60_000);

    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleVisibilityOrFocus);

    return () => {
      unsubscribeStream();
      window.clearInterval(backgroundTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleVisibilityOrFocus);
    };
  }, [gwsConfig.gmailEnabled, gwsConfig.mcpBridgeUrl, gwsConfig.gmailMaxResults]);

  const handleFetchGmailQueue = async () => {
    await syncLocalGmailBridge(true);
  };

  const handleTriageGmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailSubject.trim() && !gmailBody.trim()) return;
    const triaged = parseGmailSignalDraft(gmailSubject, gmailSender, gmailBody, {
      location: gmailLocation,
      corroborated: gmailCorroborated ? true : undefined,
      messageUrl: gmailMessageUrl || undefined,
      mailbox: gmailMailbox,
      inboxCategory: 'All Mail / Alert Intake',
    });
    setSignals((prev) => {
      const next = mergeSignalsInPlace(prev, [triaged]);
      savePersistedWatchSignals(next);
      return next;
    });
    ingestSignalsForEocStatus([triaged]);
    setGmailSubject('');
    setGmailSender('');
    setGmailLocation('');
    setGmailMessageUrl('');
    setGmailBody('');
    setGmailCorroborated(!gwsConfig.gmailDefaultUnconfirmed);
    setIntakeDrawer('NONE');
    setActionMsg(
      `Ingested ${triaged.sourceLabel || 'Gmail / Email'} alert (${gmailMailbox}) — ready to log or add to report.`
    );
  };

  const handleAddSocialLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socialHeadline.trim() && !socialDetails.trim()) return;
    const parsedMag = socialMag.trim() ? Number.parseFloat(socialMag.trim()) : null;
    const lead = buildSocialLeadSignal({
      platform: socialPlatform,
      headline: socialHeadline,
      location: socialLocation,
      details: socialDetails,
      estimatedMagnitude: Number.isFinite(parsedMag) ? parsedMag : null,
      postUrl: socialPostUrl,
    });
    setSignals((prev) => {
      const next = mergeSignalsInPlace(prev, [lead]);
      savePersistedWatchSignals(next);
      return next;
    });
    setSocialHeadline('');
    setSocialMag('');
    setSocialPostUrl('');
    setSocialDetails('');
    setIntakeDrawer('NONE');
    setActionMsg(
      `Logged ${lead.verificationBadge || 'UNVERIFIED · SOCIAL / FACEBOOK'} lead "${lead.title}" — cross-check USGS/PNSN/WA EMD before confirming.`
    );
  };

  const handleConfirmSignalLead = (sigId: string) => {
    setSignals((prev) => {
      const next = prev.map((sig) =>
        sig.id === sigId
          ? {
              ...sig,
              verified: true,
              title: sig.title.replace(/^\[UNCONFIRMED\]\s*/i, ''),
              verificationBadge: 'CONFIRMED · AUTHORITATIVE',
              confirmedBySource: 'Watch Officer Verification (USGS / WA EMD)',
              updatedAt: new Date().toISOString(),
            }
          : sig
      );
      savePersistedWatchSignals(next);
      return next;
    });
    setActionMsg('Signal marked CONFIRMED after authoritative agency cross-check.');
  };

  const handleTriageChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatBody.trim()) return;
    const triaged = parseGoogleChatSignalDraft(gwsConfig.chatSpaceLabel, chatSender, chatBody);
    setSignals((prev) => [triaged, ...prev]);
    setChatSender('');
    setChatBody('');
    setIntakeDrawer('NONE');
    setActionMsg(`Triaged Google Chat message from ${gwsConfig.chatSpaceLabel} — ready to log or pull into report.`);
  };

  const handleTriageCalendar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calTitle.trim()) return;
    const triaged = parseCalendarMeetSignalDraft(calTitle, calOrganizer, calStart, calMeetUrl, calNotes);
    setSignals((prev) => [triaged, ...prev]);
    setCalTitle('');
    setCalOrganizer('');
    setCalNotes('');
    setIntakeDrawer('NONE');
    setActionMsg(`Logged Calendar/Meet briefing signal "${triaged.title}" into Watch triage queue.`);
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualSummary.trim()) return;
    const item: HazardSignal = {
      id: `manual-${Date.now()}`,
      source: 'MANUAL_WATCH',
      severity: 'ADVISORY',
      title: manualTitle.trim(),
      summary: manualSummary.trim(),
      timestamp: new Date().toISOString(),
      region: 'Local Watch Area',
    };
    setSignals((prev) => [item, ...prev]);
    ingestSignalsForEocStatus([item]);
    setManualTitle('');
    setManualSummary('');
    setIntakeDrawer('NONE');
  };

  const evaluatedSignals = useMemo(() => {
    const deduped = dedupeSignals(signals);
    const filtered = filter === 'ALL' ? deduped : deduped.filter((s) => s.source === filter);
    const evaluated = filtered.map((sig) => evaluateSignalTriage(sig, triageSettings));
    return sortEvaluatedSignals(evaluated, sortMode);
  }, [signals, filter, triageSettings, sortMode]);

  const activeSwarms = useMemo(() => {
    const fromSignals = detectEarthquakeSwarms(signals);
    const mergedById = new Map<string, EarthquakeSwarmCluster>();
    for (const s of [...rawUsgsSwarms, ...fromSignals]) {
      mergedById.set(s.id, s);
    }
    return Array.from(mergedById.values());
  }, [rawUsgsSwarms, signals]);

  const visibleSwarms = useMemo(
    () => filterDismissedSwarms(activeSwarms, dismissedSwarmIds),
    [activeSwarms, dismissedSwarmIds]
  );

  const dismissedSwarmCount = Math.max(0, activeSwarms.length - visibleSwarms.length);

  const renderTierIcon = (tier: SignalSeverityTier) => {
    if (tier === 'RED') return <AlertOctagon size={15} className="text-red-400 shrink-0" aria-hidden="true" />;
    if (tier === 'ORANGE') return <ShieldAlert size={15} className="text-orange-400 shrink-0" aria-hidden="true" />;
    if (tier === 'YELLOW') return <AlertTriangle size={15} className="text-[#FBBF24] shrink-0" aria-hidden="true" />;
    return <Info size={15} className="text-sky-300 shrink-0" aria-hidden="true" />;
  };

  const handleSignalRowAction = (sig: HazardSignal, action: string) => {
    if (!action) return;
    if (action === 'SPOT_REPORT') {
      onPullIntoReport(sig, 'SPOT_REPORT');
      setActionMsg(`Auto-populated Spot Report draft from "${sig.title}" (AI-Drafted — review before dispatch).`);
    } else if (action === 'INCIDENT_REPORT') {
      onPullIntoReport(sig, 'INCIDENT_REPORT');
      setActionMsg(`Auto-populated Incident Report draft from "${sig.title}" (AI-Drafted — review before dispatch).`);
    } else if (action === 'SITREP_DRAFT') {
      onDraftInSitRep?.(sig);
      setActionMsg(`Auto-populated Executive Situation Report draft from "${sig.title}".`);
    } else if (action === 'PRE_INCIDENT') {
      onPromoteToAdvisory(sig);
      setActionMsg(`Promoted "${sig.title}" to Stage 1 Pre-Incident Advisory & Watch Center Log.`);
    } else if (action === 'WATCH_LOG') {
      onLogSignal(sig);
      setActionMsg(`Logged "${sig.title}" to the Watch Center Log.`);
    }
  };

  const activeEvaluatedSignals = useMemo(
    () => evaluatedSignals.filter((item) => !item.isFilteredLowPriority),
    [evaluatedSignals]
  );

  const filteredArchiveSignals = useMemo(
    () => evaluatedSignals.filter((item) => item.isFilteredLowPriority),
    [evaluatedSignals]
  );

  const urgentTsunamiSignals = useMemo(
    () => activeEvaluatedSignals.filter((item) => item.hasTsunamiMessage),
    [activeEvaluatedSignals]
  );

  const usCanadaAndRegionalSignals = useMemo(
    () =>
      activeEvaluatedSignals.filter(
        (item) => !item.hasTsunamiMessage && item.seismicRegionGroup !== 'INTERNATIONAL'
      ),
    [activeEvaluatedSignals]
  );

  const internationalQuakeSignals = useMemo(
    () =>
      activeEvaluatedSignals.filter(
        (item) => !item.hasTsunamiMessage && item.seismicRegionGroup === 'INTERNATIONAL'
      ),
    [activeEvaluatedSignals]
  );

  const pagerTierDescriptions: Record<PagerTier, string> = {
    green: 'USGS PAGER Green — Low likelihood of casualties or economic damage',
    yellow: 'USGS PAGER Yellow — Localized damage possible; regional monitoring advised',
    orange: 'USGS PAGER Orange — Significant damage likely; regional response expected',
    red: 'USGS PAGER Red — Extensive damage likely; widespread disaster response',
  };

  const severityBadgeClasses = (
    tier: SignalSeverityTier,
    isSecondaryAdvisory: boolean
  ): { label: string; className: string; title: string } => {
    if (tier === 'RED') {
      return {
        label: 'CRITICAL',
        className: 'cem-severity-tag cem-severity-tag--critical',
        title: 'Severity: CRITICAL — Immediate priority operational alert',
      };
    }
    if (tier === 'ORANGE') {
      return {
        label: 'HIGH',
        className: 'cem-severity-tag cem-severity-tag--high',
        title: 'Severity: HIGH — Elevated regional hazard requiring active monitoring',
      };
    }
    if (tier === 'YELLOW') {
      return {
        label: 'MODERATE',
        className: isSecondaryAdvisory
          ? 'cem-severity-tag cem-severity-tag--moderate-muted'
          : 'cem-severity-tag cem-severity-tag--moderate',
        title: 'Severity: MODERATE — Active watch advisory or regional notice',
      };
    }
    return {
      label: 'LOW',
      className: 'cem-severity-tag cem-severity-tag--low',
      title: 'Severity: LOW — Informational or routine monitoring notice',
    };
  };

  const renderCategoryIcon = (category: SignalVisualCategoryMeta, hasTsunami: boolean) => {
    if (hasTsunami) return <Waves size={14} className="text-cyan-300 shrink-0" aria-hidden="true" />;
    if (category.key === 'SEOC_AWC') {
      return <AlertOctagon size={14} className="text-red-400 shrink-0" aria-hidden="true" />;
    }
    if (category.key === 'SEISMIC') {
      return <Activity size={14} className="text-amber-300 shrink-0" aria-hidden="true" />;
    }
    if (category.key === 'EMERGENCY_MGMT') {
      return <Building2 size={14} className="text-indigo-300 shrink-0" aria-hidden="true" />;
    }
    if (category.key === 'WEATHER_FLOOD') {
      return <CloudRain size={14} className="text-sky-300 shrink-0" aria-hidden="true" />;
    }
    if (category.key === 'HAZARD_ADVISORY') {
      return <ShieldAlert size={14} className="text-teal-300 shrink-0" aria-hidden="true" />;
    }
    if (category.key === 'WILDFIRE') {
      return <Flame size={14} className="text-orange-300 shrink-0" aria-hidden="true" />;
    }
    return <Info size={14} className="text-slate-300 shrink-0" aria-hidden="true" />;
  };

  const renderSignalCard = (item: EvaluatedSignal) => {
    const {
      signal: sig,
      tier,
      inWashingtonState,
      isPnwPriorityZone,
      distanceToWaBorderMiles,
      isLocalPugetSound,
      isImmediateLifeSafety,
      hasTsunamiMessage,
      pagerTier,
      flags,
    } = item;
    const category = classifySignalCardCategory(item);
    const isElevatedPriority =
      tier === 'RED' || tier === 'ORANGE' || category.isSeocAwc || hasTsunamiMessage;
    const isSecondaryAdvisory = !isElevatedPriority;
    const isGmailSource = sig.source === 'GMAIL_INTAKE';
    const cardSurfaceClass =
      tier === 'RED' || category.isSeocAwc
        ? category.isSeocAwc
          ? 'cem-signal-card--cat-seoc'
          : 'cem-signal-card--red'
        : category.cardAccentClass;
    const gmailEdgeClass = isGmailSource ? 'cem-signal-card--gmail-source' : '';
    const pulseClass =
      (hasTsunamiMessage || isImmediateLifeSafety) && triageSettings.lifeSafetyPulseEnabled
        ? 'cem-life-safety-pulse'
        : '';
    const isExpanded = Boolean(expandedSignalIds[sig.id]);
    const isAcknowledged = Boolean(acknowledgedSignalIds[sig.id]);
    const isMenuOpen = openActionMenuId === sig.id;
    const isAddedToReport = addedIdSet.has(sig.id);
    const mapTarget = resolveSignalMapTarget(sig);
    const flyToCopy = describeSignalMapFlyTo(mapTarget);
    const detailsId = `signal-details-${sig.id}`;
    const hasAdditionalInfo = Boolean(sig.summary) || flags.length > 0;
    const hasCriticalFlag = flags.some((f) => f.tone === 'red' || f.tone === 'orange');
    const severityBadge = severityBadgeClasses(tier, isSecondaryAdvisory);
    const tsunamiLink = sig.tsunamiUrl || (hasTsunamiMessage ? 'https://www.tsunami.gov/' : null);
    const pagerLink =
      sig.pagerUrl || (pagerTier && sig.url ? `${sig.url.replace(/\/$/, '')}/pager` : null);
    const usgsEventLink =
      sig.usgsUrl ||
      (sig.url && (sig.source === 'USGS' || /earthquake\.usgs\.gov\/earthquakes\/eventpage/i.test(sig.url))
        ? sig.url
        : null);
    const sourceLink = sig.sourceUrl || sig.url || null;
    const displaySourceName = sig.sourceLabel || SOURCE_LABELS[sig.source];
    const hasRenderedSource = Boolean(sourceLink || displaySourceName);
    const displayHazardHeading = sig.title.replace(/^\[UNCONFIRMED\]\s*/i, '');
    const verificationBadgeText =
      sig.verificationBadge ||
      (sig.verified === false
        ? sig.source === 'SOCIAL_LEAD'
          ? 'UNVERIFIED · SOCIAL / FACEBOOK'
          : 'UNCONFIRMED'
        : null);
    const deliveredMailboxList =
      sig.deliveredMailboxes && sig.deliveredMailboxes.length > 0
        ? sig.deliveredMailboxes
        : sig.mailbox
          ? [sig.mailbox]
          : [];
    const gmailSourceTooltip =
      deliveredMailboxList.length > 0
        ? `Source: Gmail inbox feed (${deliveredMailboxList.join(', ')})`
        : 'Source: Gmail inbox feed';

    // Top-right allows severity + at most one key hazard tag when applicable
    const keyHazardTag: {
      kind: 'TSUNAMI' | 'PAGER' | 'UNVERIFIED';
      label: string;
      className: string;
      title: string;
    } | null = hasTsunamiMessage
      ? {
          kind: 'TSUNAMI',
          label: 'TSUNAMI',
          className: 'cem-severity-tag cem-hazard-tag--tsunami',
          title: 'Tsunami bulletin or message issued — verify official NOAA/NTWC guidance',
        }
      : pagerTier === 'red' || pagerTier === 'orange'
        ? {
            kind: 'PAGER',
            label: `PAGER ${pagerTier.toUpperCase()}`,
            className: `cem-severity-tag ${
              pagerTier === 'red' ? 'cem-hazard-tag--pager-red' : 'cem-hazard-tag--pager-orange'
            }`,
            title: pagerTierDescriptions[pagerTier],
          }
        : sig.verified === false
          ? {
              kind: 'UNVERIFIED',
              label: 'UNVERIFIED',
              className: 'cem-severity-tag cem-hazard-tag--unverified',
              title: `${verificationBadgeText || 'Unconfirmed lead'} — cross-check with USGS, PNSN, NWS, or WA EMD before confirming`,
            }
          : null;

    const showPagerAsMetadata = Boolean(pagerTier) && keyHazardTag?.kind !== 'PAGER';
    const pagerMetadataLabel = pagerTier
      ? `PAGER ${pagerTier.charAt(0).toUpperCase()}${pagerTier.slice(1)}`
      : null;

    const pnwZoneText = isLocalPugetSound
      ? 'PNW · Puget Sound'
      : isPnwPriorityZone
        ? inWashingtonState
          ? 'PNW · WA State'
          : distanceToWaBorderMiles !== null
            ? `PNW Priority · ${distanceToWaBorderMiles} mi from WA`
            : 'PNW Priority'
        : null;
    const pnwZoneTooltip = isLocalPugetSound
      ? 'Within Puget Sound local monitoring corridor (Washington State)'
      : isPnwPriorityZone
        ? inWashingtonState
          ? 'Within Washington State (PNW Priority Zone)'
          : distanceToWaBorderMiles !== null
            ? `Within Cascadia PNW Priority Zone (${distanceToWaBorderMiles} mi from WA border; 75-mile buffer)`
            : 'Within Cascadia PNW Priority Zone (WA State + 75-mile border buffer)'
        : undefined;

    return (
      <li
        key={sig.id}
        data-signal-category={category.key}
        data-signal-source={sig.source}
        title={isGmailSource ? gmailSourceTooltip : undefined}
        className={`cem-signal-card ${cardSurfaceClass} ${gmailEdgeClass} ${pulseClass} px-3 py-2.5 space-y-1.5`}
      >
        {/* Top Category & Priority Row: Clear Category Eyebrow + Severity (+ at most 1 Key Hazard Tag) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider ${category.labelClass}`}
            >
              {renderCategoryIcon(category, hasTsunamiMessage)}
              <span>{category.label}</span>
            </span>

            {isGmailSource && !hasRenderedSource && (
              <span
                className="text-[10px] font-semibold text-slate-400"
                title={gmailSourceTooltip}
              >
                Gmail inbox feed
              </span>
            )}
          </div>

          <div
            data-signal-top-tags
            className="flex flex-wrap items-center gap-1.5 shrink-0"
          >
            <span
              data-signal-tag="severity"
              title={severityBadge.title}
              className={severityBadge.className}
            >
              {severityBadge.label}
            </span>

            {keyHazardTag && (
              <span
                data-signal-tag="hazard"
                title={keyHazardTag.title}
                className={keyHazardTag.className}
              >
                {keyHazardTag.kind === 'TSUNAMI' && (
                  <Waves size={11} className="shrink-0" aria-hidden="true" />
                )}
                {keyHazardTag.kind === 'PAGER' && (
                  <Gauge size={11} className="shrink-0" aria-hidden="true" />
                )}
                <span>{keyHazardTag.label}</span>
              </span>
            )}
          </div>
        </div>

        {/* Primary Hazard Headline */}
        <div className="flex items-start gap-1.5 min-w-0">
          {isElevatedPriority && (
            <span className="mt-0.5 shrink-0">{renderTierIcon(tier)}</span>
          )}
          <h3 className="text-sm font-black uppercase tracking-wide text-[#f8fafc] leading-snug break-words min-w-0">
            {displayHazardHeading}
          </h3>
        </div>

        {/* Secondary Metadata Row (Plain Muted Metadata + Tooltips) + Essential Interactive Controls */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400 font-normal min-w-0">
            {sourceLink ? (
              <a
                href={sourceLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-200 hover:text-[#FBBF24] underline decoration-slate-500 underline-offset-2 transition-colors"
                title={
                  isGmailSource
                    ? `Open ${displaySourceName} source (${gmailSourceTooltip})`
                    : `Open ${displaySourceName} source in new tab`
                }
              >
                {displaySourceName}
              </a>
            ) : (
              <span
                className="font-semibold text-slate-200"
                title={isGmailSource ? gmailSourceTooltip : undefined}
              >
                {displaySourceName}
              </span>
            )}

            <span aria-hidden="true" className="text-slate-500">·</span>
            <time
              dateTime={sig.timestamp}
              className="text-slate-300"
              title={`Reported at ${new Date(sig.timestamp).toLocaleString()}`}
            >
              {new Date(sig.timestamp).toLocaleString()}
            </time>

            {sig.isAuthoritativeOfficial && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span
                  className="inline-flex items-center gap-0.5 text-slate-300"
                  title={
                    sig.officialSourceBadge
                      ? `Authoritative official source: ${sig.officialSourceBadge}`
                      : 'Authoritative official emergency management source'
                  }
                >
                  <BadgeCheck size={11} className="text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Official</span>
                </span>
              </>
            )}

            {!sig.isAuthoritativeOfficial && sig.verified === true && verificationBadgeText && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span
                  className="inline-flex items-center gap-0.5 text-slate-300"
                  title={sig.confirmedBySource || verificationBadgeText}
                >
                  <BadgeCheck size={11} className="text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Confirmed</span>
                </span>
              </>
            )}

            {showPagerAsMetadata && pagerTier && pagerMetadataLabel && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span
                  className="text-slate-300"
                  title={pagerTierDescriptions[pagerTier]}
                >
                  {pagerMetadataLabel}
                </span>
              </>
            )}

            {pnwZoneText && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-slate-300" title={pnwZoneTooltip}>
                  {pnwZoneText}
                </span>
              </>
            )}

            {sig.region && isGmailSource && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-slate-300" title={`Reported location: ${sig.region}`}>
                  {sig.region}
                </span>
              </>
            )}

            {isGmailSource && deliveredMailboxList.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span
                  className="text-slate-400"
                  title={`Source: Gmail inbox feed — delivered to: ${deliveredMailboxList.join(', ')}`}
                >
                  {deliveredMailboxList.length > 1
                    ? `${deliveredMailboxList.length} Cascadia inboxes (deduped)`
                    : deliveredMailboxList[0]}
                </span>
              </>
            )}
          </div>

          <div
            data-signal-action-strip
            className="cem-signal-action-strip shrink-0"
          >
            {/* Group 1: Threat & Map (Globe fly-to + tsunami/PAGER/USGS/detail icons) */}
            <div
              data-action-group="threat-map"
              role="group"
              aria-label="Threat and map actions"
              className="cem-signal-action-group"
            >
              <button
                type="button"
                data-action="fly-to-map"
                onClick={() => handleFlyToSignalOnMap(sig)}
                aria-label={flyToCopy.ariaLabel}
                title={flyToCopy.title}
                className="cem-signal-action-btn text-sky-300 hover:text-[#FBBF24]"
              >
                <Globe size={17} aria-hidden="true" />
              </button>

              {tsunamiLink && (
                <a
                  href={tsunamiLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open tsunami message for ${sig.title}`}
                  title="Open Tsunami Message / Bulletin (NOAA / NTWC)"
                  className="cem-signal-action-btn text-cyan-300 hover:text-cyan-100"
                >
                  <Waves size={17} aria-hidden="true" />
                </a>
              )}

              {pagerLink && (
                <a
                  href={pagerLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open USGS PAGER report (${pagerTier || 'impact'}) for ${sig.title}`}
                  title={`Open USGS PAGER Impact Report${pagerTier ? ` (${pagerTier.toUpperCase()})` : ''}`}
                  className="cem-signal-action-btn text-amber-300 hover:text-[#FBBF24]"
                >
                  <Gauge size={17} aria-hidden="true" />
                </a>
              )}

              {usgsEventLink && (
                <a
                  href={usgsEventLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open USGS event page for ${sig.title}`}
                  title="Open USGS Earthquake Event & Telemetry Page"
                  className="cem-signal-action-btn text-sky-300 hover:text-sky-100"
                >
                  <Activity size={17} aria-hidden="true" />
                </a>
              )}

              {hasAdditionalInfo && (
                <button
                  type="button"
                  onClick={() => toggleSignalExpanded(sig.id)}
                  aria-expanded={isExpanded}
                  aria-controls={detailsId}
                  aria-label={
                    isExpanded
                      ? `Hide additional information for ${sig.title}`
                      : `Show additional information for ${sig.title}`
                  }
                  title={
                    isExpanded
                      ? 'Hide threat summary and triage details'
                      : 'Show threat summary and triage details'
                  }
                  className={`cem-signal-action-btn relative ${
                    isExpanded
                      ? 'bg-white/15 text-[#FBBF24]'
                      : 'text-slate-200 hover:text-[#FBBF24]'
                  }`}
                >
                  {isExpanded ? (
                    <ChevronUp size={17} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={17} aria-hidden="true" />
                  )}
                  {!isExpanded && flags.length > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-1 right-1 h-2 w-2 rounded-full ${
                        hasCriticalFlag ? 'bg-red-400' : 'bg-[#FBBF24]'
                      }`}
                    />
                  )}
                </button>
              )}
            </div>

            {/* Group 2: Source Link (External source / reference link) */}
            {sourceLink && (
              <>
                <span className="cem-action-divider" aria-hidden="true" />
                <div
                  data-action-group="source-link"
                  role="group"
                  aria-label="External source link"
                  className="cem-signal-action-group"
                >
                  <a
                    href={sourceLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open originating source for ${sig.title}`}
                    title={`Open ${displaySourceName} source in new tab: ${sourceLink}`}
                    className="cem-signal-action-btn text-slate-200 hover:text-[#FBBF24]"
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                </div>
              </>
            )}

            {/* Group 3: Copy (Copy reference URL or threat summary) */}
            <span className="cem-action-divider" aria-hidden="true" />
            <div
              data-action-group="copy"
              role="group"
              aria-label="Copy threat reference"
              className="cem-signal-action-group"
            >
              <button
                type="button"
                data-action="copy-signal"
                onClick={() =>
                  handleCopySignalText(
                    sig.id,
                    sourceLink || `${displayHazardHeading} — ${sig.summary || displaySourceName}`,
                    Boolean(sourceLink)
                  )
                }
                aria-label={
                  copiedSignalLinkId === sig.id
                    ? 'Copied to clipboard'
                    : sourceLink
                      ? `Copy reference URL for ${sig.title}`
                      : `Copy threat summary for ${sig.title}`
                }
                title={
                  copiedSignalLinkId === sig.id
                    ? sourceLink
                      ? 'Copied reference URL!'
                      : 'Copied threat summary!'
                    : sourceLink
                      ? `Copy reference URL: ${sourceLink}`
                      : 'Copy threat headline and summary to clipboard'
                }
                className="cem-signal-action-btn text-slate-300 hover:text-[#FBBF24]"
              >
                {copiedSignalLinkId === sig.id ? (
                  <Check size={15} className="text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Group 4: Report (Add-to-report / status, verify/acknowledge, overflow menu) */}
            <span className="cem-action-divider" aria-hidden="true" />
            <div
              data-action-group="report"
              role="group"
              aria-label="Report and verification actions"
              className="cem-signal-action-group"
            >
              <button
                type="button"
                data-action="add-to-report"
                onClick={() => handleSignalRowAction(sig, 'SPOT_REPORT')}
                aria-label={
                  isAddedToReport
                    ? `${sig.title} added to report — click to update`
                    : `Add ${sig.title} to active report`
                }
                title={
                  isAddedToReport
                    ? 'Added to active report — click to refresh entry'
                    : 'Add threat signal to active Watch Center report'
                }
                className={`cem-signal-action-btn ${
                  isAddedToReport
                    ? 'cem-signal-action-btn--added'
                    : 'text-[#FBBF24] hover:text-[#FCD34D]'
                }`}
              >
                {isAddedToReport ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    <span>Added</span>
                  </>
                ) : (
                  <FilePlus2 size={17} aria-hidden="true" />
                )}
              </button>

              {sig.verified === false ? (
                <button
                  type="button"
                  data-action="verify-acknowledge"
                  onClick={() => handleConfirmSignalLead(sig.id)}
                  aria-label={`Verify and confirm ${sig.title}`}
                  title="Verify and mark signal confirmed after authoritative agency cross-check"
                  className="cem-signal-action-btn text-emerald-300 hover:text-emerald-200"
                >
                  <BadgeCheck size={17} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  data-action="verify-acknowledge"
                  onClick={() => handleToggleAcknowledgeSignal(sig)}
                  aria-pressed={isAcknowledged}
                  aria-label={
                    isAcknowledged
                      ? `Undo acknowledgement for ${sig.title}`
                      : `Acknowledge ${sig.title} as reviewed`
                  }
                  title={
                    isAcknowledged
                      ? 'Acknowledged by Watch Officer — click to undo'
                      : 'Acknowledge and mark threat signal reviewed'
                  }
                  className={`cem-signal-action-btn ${
                    isAcknowledged
                      ? 'cem-signal-action-btn--ack'
                      : 'text-slate-300 hover:text-emerald-300'
                  }`}
                >
                  <CheckCircle2 size={17} aria-hidden="true" />
                </button>
              )}

              <div className="relative" data-signal-action-menu>
                <button
                  type="button"
                  data-action="overflow-menu"
                  onClick={() => setOpenActionMenuId((prev) => (prev === sig.id ? null : sig.id))}
                  aria-haspopup="menu"
                  aria-expanded={isMenuOpen}
                  aria-label={`More report or log actions for ${sig.title}`}
                  title="More Actions (Spot Report, Incident Report, Advisory, Watch Log)"
                  className={`cem-signal-action-btn ${
                    isMenuOpen
                      ? 'bg-[#FBBF24]/20 text-[#FCD34D]'
                      : 'text-slate-300 hover:text-[#FBBF24]'
                  }`}
                >
                  <MoreVertical size={16} aria-hidden="true" />
                </button>

                {isMenuOpen && (
                  <div
                    role="menu"
                    aria-label={`Actions for ${sig.title}`}
                    className="absolute right-0 mt-1 w-56 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/60 shadow-2xl py-1 z-30"
                  >
                    {[
                      { value: 'SPOT_REPORT', label: 'Draft in Spot Report (Auto-Fill)' },
                      { value: 'INCIDENT_REPORT', label: 'Draft in Incident Report (Auto-Fill)' },
                      ...(onDraftInSitRep
                        ? [{ value: 'SITREP_DRAFT', label: 'Draft in Executive SitRep' }]
                        : []),
                      { value: 'PRE_INCIDENT', label: 'Promote → Pre-Incident Advisory' },
                      { value: 'WATCH_LOG', label: 'Log to Watch Center Log' },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleSignalRowAction(sig, opt.value);
                          setOpenActionMenuId(null);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-slate-100 hover:bg-[#162544] hover:text-[#FBBF24] cursor-pointer transition-colors"
                      >
                        {opt.label}
                      </button>
                    ))}
                    {sig.verified === false && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleConfirmSignalLead(sig.id);
                          setOpenActionMenuId(null);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-emerald-200 border-t border-[#243454] hover:bg-emerald-950/80 cursor-pointer transition-colors"
                      >
                        Mark Confirmed (USGS / WA EMD)
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {isExpanded && hasAdditionalInfo && (
          <div id={detailsId} className="pt-1.5 border-t border-white/10 space-y-1.5">
            {sig.summary && (
              <p className="text-xs text-slate-100 leading-relaxed">{sig.summary}</p>
            )}

            {flags.length > 0 && (
              <div className="space-y-1.5">
                {flags.map((flag) => (
                  <div
                    key={flag.code}
                    className={`px-2.5 py-1.5 rounded-md border text-xs leading-snug ${
                      flag.tone === 'red'
                        ? 'bg-red-950/90 border-red-500 text-red-100'
                        : flag.tone === 'orange'
                          ? 'bg-amber-950/90 border-orange-400 text-amber-100'
                          : flag.tone === 'yellow'
                            ? 'bg-amber-950/75 border-[#FBBF24] text-amber-100'
                            : 'bg-[#131B2F] border-[#355080] text-slate-200'
                    }`}
                  >
                    <strong className="font-extrabold">{flag.label}:</strong> {flag.detail}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <section aria-labelledby="hazard-signals-heading" className="glass-card adaptive-card flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 id="hazard-signals-heading" className="text-lg font-extrabold text-[#f1f5f9] flex items-center gap-2">
            <Radio size={18} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Hazard Feeds &amp; Watch Signals</span>
          </h2>
          <p className="text-xs text-slate-300">
            On-demand USGS, NWS/NOAA, NIFC, and Workspace triage signals.
          </p>
        </div>

        <HelpTip
          label="Triage & Severity Rules"
          text="PNW Priority Zone covers Washington State plus a 75-mile buffer along WA's OR, ID, and BC borders. PNW brackets: M2.0–3.5 Moderate (Yellow), M3.6–3.9 High (Orange), >= M4.0 Critical (Red). Tsunami messages and PAGER Orange/Red elevate to Critical; PAGER Yellow elevates to High; offshore/international quakes <= M6.0 without Tsunami or elevated PAGER route to Filtered Archive. Cards with a blue right-edge vertical accent originate from the Gmail inbox feed."
        />
      </div>

      {/* Consolidated Pull-Down Toolbar + Sort Order */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] gap-2.5 items-end">
        <div className="space-y-1">
          <label htmlFor="sig-intake-select" className="block text-xs font-bold text-slate-200">
            Add / Triage Signal
          </label>
          <select
            id="sig-intake-select"
            value={intakeDrawer}
            onChange={(e) =>
              setIntakeDrawer(
                e.target.value as 'NONE' | 'GMAIL' | 'SOCIAL' | 'CHAT' | 'CALENDAR' | 'MANUAL'
              )
            }
            className="eoc-input adaptive-control text-sm font-bold"
          >
            <option value="NONE">Choose intake channel...</option>
            <option value="GMAIL">Gmail Alert (PDC / WA EMD / AlertSense / USGS ENS)</option>
            <option value="SOCIAL">Social / Facebook Quake or Hazard Lead (Unverified)</option>
            <option value="CHAT">Google Chat Watch Space</option>
            <option value="CALENDAR">Google Calendar / Meet Briefing</option>
            <option value="MANUAL">Manual Watch Signal</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="sig-source-filter" className="block text-xs font-bold text-slate-200">
            Filter Feed Source
          </label>
          <select
            id="sig-source-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'ALL' | HazardSource)}
            className="eoc-input adaptive-control text-sm font-bold"
          >
            <option value="ALL">All Sources ({dedupeSignals(signals).length})</option>
            {(
              ['USGS', 'NWS_NOAA', 'NIFC_WILDFIRE', 'GMAIL_INTAKE', 'SOCIAL_LEAD', 'GOOGLE_CHAT', 'CALENDAR_MEET', 'MANUAL_WATCH'] as const
            ).map((src) => (
              <option key={src} value={src}>
                {SOURCE_LABELS[src]} ({dedupeSignals(signals).filter((s) => s.source === src).length})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="sig-sort-mode" className="block text-xs font-bold text-slate-200">
            Sort Order
          </label>
          <select
            id="sig-sort-mode"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SignalSortMode)}
            className="eoc-input adaptive-control text-sm font-bold"
          >
            <option value="PRIORITY">Operational Priority (Default)</option>
            <option value="LOCAL_FIRST">Local / Puget Sound First</option>
            <option value="SEVERITY">Severity (Highest First)</option>
            <option value="NEWEST">Most Recent First</option>
          </select>
        </div>

        <button
          type="button"
          onClick={refreshFeeds}
          disabled={loading}
          className="eoc-button adaptive-control text-sm shrink-0"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'Checking...' : 'Refresh'}</span>
        </button>
      </div>

      {/* 1. Single Slim Gmail / Email Input Bar (Expandable Paste Area Attached Inline) */}
      <div className="rounded-lg bg-[#0b0f19] border border-sky-500/35 overflow-hidden">
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span
              className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-sky-200 shrink-0"
              title="Monitored Gmail inbox alert feed (cards from Gmail display a right-edge blue accent)"
            >
              <Mail size={12} aria-hidden="true" />
              <span>GMAIL / EMAIL</span>
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span
              className="text-[11px] font-normal text-slate-300 truncate"
              title={`Monitored mailboxes (All Mail / Updates / Labels): ${(
                gwsConfig.gmailMailboxes || [
                  'watchcenter@cascadia-em.com',
                  'administrator@cascadia-em.com',
                  'michael.fearnehough@cascadia-em.com',
                ]
              ).join(', ')}`}
            >
              {gmailStatusHint ||
                `${(gwsConfig.gmailMailboxes || []).length || 3} Cascadia inboxes · All Mail`}
            </span>
            {gmailBridgeState === 'CONNECTED' ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300 shrink-0"
                title="Local Gmail bridge is connected and streaming incoming agency alerts"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>Live Bridge</span>
              </span>
            ) : gmailBridgeState === 'STANDBY' ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-200 shrink-0"
                title="Local Gmail bridge is reachable and listening for new inbox alerts"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
                <span>Standby · Auto-Sync</span>
              </span>
            ) : gmailBridgeState === 'UNREACHABLE' ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 shrink-0"
                title="Local Gmail bridge is not responding — use manual email alert entry or check server status"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                <span>Bridge Unreachable</span>
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setFilter((f) => (f === 'GMAIL_INTAKE' ? 'ALL' : 'GMAIL_INTAKE'))}
              aria-pressed={filter === 'GMAIL_INTAKE'}
              title={
                filter === 'GMAIL_INTAKE'
                  ? 'Showing Gmail alerts only — click to show all sources'
                  : 'Filter hazard queue to Gmail inbox alerts only'
              }
              className={`px-2 py-1 rounded text-[11px] font-extrabold border-0 cursor-pointer transition-colors ${
                filter === 'GMAIL_INTAKE'
                  ? 'bg-[#FBBF24] text-[#05070a]'
                  : 'bg-[#162544] text-sky-100 hover:text-[#FBBF24]'
              }`}
            >
              Gmail ({dedupeSignals(signals).filter((s) => s.source === 'GMAIL_INTAKE').length})
            </button>
            <button
              type="button"
              disabled={gmailFetching || !gwsConfig.gmailEnabled}
              onClick={handleFetchGmailQueue}
              title="On-demand check of connected Cascadia Gmail mailboxes for new agency alerts"
              className="px-2.5 py-1 rounded bg-[#162544] hover:bg-[#1f335c] text-[11px] font-bold text-slate-100 hover:text-[#FBBF24] border-0 cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw size={12} className={gmailFetching ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{gmailFetching ? 'Syncing...' : 'Sync Gmail'}</span>
            </button>
            {gmailBridgeState === 'UNREACHABLE' && (
              <button
                type="button"
                onClick={() => setIntakeDrawer((d) => (d === 'GMAIL' ? 'NONE' : 'GMAIL'))}
                aria-expanded={intakeDrawer === 'GMAIL'}
                title="Open manual email alert intake form while local Gmail bridge is unavailable"
                className={`px-2.5 py-1 rounded text-[11px] font-extrabold border-0 cursor-pointer transition-colors ${
                  intakeDrawer === 'GMAIL'
                    ? 'bg-[#FBBF24] text-[#05070a]'
                    : 'bg-[#162544] text-[#FBBF24] hover:bg-[#1f335c]'
                }`}
              >
                {intakeDrawer === 'GMAIL' ? 'Close Email Input' : '+ Email Alert'}
              </button>
            )}
          </div>
        </div>

        {intakeDrawer === 'GMAIL' && (
          <form
            onSubmit={handleTriageGmail}
            className="p-3 border-t border-[#243454] bg-[#0d182e]/80 space-y-2.5"
          >
            <div className="text-[11px] font-bold text-slate-200">
              Paste or enter an agency alert (NWS Seattle, Everbridge WA EMD / KCOEM, PDC DisasterAWARE, AlertSense, or USGS ENS):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                aria-label="Email subject"
                required
                value={gmailSubject}
                onChange={(e) => setGmailSubject(e.target.value)}
                placeholder="Subject (e.g., NWS Seattle Wind Advisory / WA EMD Everbridge)"
                className="eoc-input adaptive-control text-xs"
              />
              <input
                aria-label="Email sender"
                value={gmailSender}
                onChange={(e) => setGmailSender(e.target.value)}
                placeholder="Sender (e.g., nws.seattle@noaa.gov / noreply@everbridge.net)"
                className="eoc-input adaptive-control text-xs"
              />
              <select
                aria-label="Receiving mailbox"
                value={gmailMailbox}
                onChange={(e) => setGmailMailbox(e.target.value)}
                className="eoc-input adaptive-control text-xs font-bold"
              >
                {(
                  gwsConfig.gmailMailboxes || [
                    'watchcenter@cascadia-em.com',
                    'administrator@cascadia-em.com',
                    'michael.fearnehough@cascadia-em.com',
                  ]
                ).map((mb) => (
                  <option key={mb} value={mb}>
                    Mailbox: {mb}
                  </option>
                ))}
              </select>
              <input
                aria-label="Location or ZIP"
                value={gmailLocation}
                onChange={(e) => setGmailLocation(e.target.value)}
                placeholder="Where / ZIP (e.g., 98026 Edmonds, WA)"
                className="eoc-input adaptive-control text-xs"
              />
              <input
                aria-label="Source or Gmail message URL"
                type="url"
                value={gmailMessageUrl}
                onChange={(e) => setGmailMessageUrl(e.target.value)}
                placeholder="Optional Alert / Gmail Link (https://...)"
                className="eoc-input adaptive-control text-xs sm:col-span-2"
              />
            </div>
            <textarea
              aria-label="Email summary body"
              required
              rows={2}
              value={gmailBody}
              onChange={(e) => setGmailBody(e.target.value)}
              placeholder="Paste alert details (hazard, impacts, PAGER/tsunami, links)..."
              className="eoc-input text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gmailCorroborated}
                  onChange={(e) => setGmailCorroborated(e.target.checked)}
                  className="h-4 w-4 accent-[#FBBF24]"
                />
                <span>Corroborated alert (NWS Seattle &amp; Everbridge auto-verified)</span>
              </label>
              <button type="submit" className="eoc-button-primary adaptive-control text-xs">
                Add Email Signal
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Non-Gmail Intake Drawers (Social / Chat / Calendar / Manual) */}
      {intakeDrawer === 'SOCIAL' && (
        <form onSubmit={handleAddSocialLead} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/55 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#FBBF24]">
              Small Earthquake / Social Lead Intake (Tagged UNVERIFIED · SOCIAL / FACEBOOK)
            </div>
            <span className="px-2 py-0.5 rounded bg-amber-950/90 border border-[#FBBF24]/70 text-[10px] font-black uppercase text-amber-200">
              UNVERIFIED UNTIL AGENCY CONFIRMED
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="Social source platform"
              value={socialPlatform}
              onChange={(e) => setSocialPlatform(e.target.value as SocialLeadPlatform)}
              className="eoc-input adaptive-control text-xs font-bold"
            >
              <option value="FACEBOOK">Facebook (UNVERIFIED · SOCIAL / FACEBOOK)</option>
              <option value="NEXTDOOR">Nextdoor (UNVERIFIED · SOCIAL / NEXTDOOR)</option>
              <option value="X_TWITTER">X / Twitter (UNVERIFIED · SOCIAL / X)</option>
              <option value="COMMUNITY_OTHER">Community / Citizen Lead</option>
            </select>
            <input
              aria-label="Lead headline"
              required
              value={socialHeadline}
              onChange={(e) => setSocialHeadline(e.target.value)}
              placeholder="e.g., Small Felt Earthquake — Edmonds Bowl"
              className="eoc-input adaptive-control text-xs"
            />
            <input
              aria-label="Reported location"
              value={socialLocation}
              onChange={(e) => setSocialLocation(e.target.value)}
              placeholder="Location / ZIP (e.g., Edmonds / Shoreline, WA 98026)"
              className="eoc-input adaptive-control text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                aria-label="Optional estimated magnitude"
                type="number"
                step="0.1"
                min="0.5"
                max="9.5"
                value={socialMag}
                onChange={(e) => setSocialMag(e.target.value)}
                placeholder="Est. Mag (opt.)"
                className="eoc-input adaptive-control text-xs"
              />
              <input
                aria-label="Social post link"
                type="url"
                value={socialPostUrl}
                onChange={(e) => setSocialPostUrl(e.target.value)}
                placeholder="Post URL (opt.)"
                className="eoc-input adaptive-control text-xs"
              />
            </div>
          </div>
          <textarea
            aria-label="Social lead details"
            required
            rows={2}
            value={socialDetails}
            onChange={(e) => setSocialDetails(e.target.value)}
            placeholder="Describe what residents reported (e.g., brief jolt felt near 98026; cross-checking PNSN/USGS)..."
            className="eoc-input text-xs"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-300">
              Logged as unverified until confirmed via USGS, PNSN, NWS, or WA EMD.
            </span>
            <button type="submit" className="eoc-button-primary adaptive-control text-xs">
              Log Unverified Social Lead
            </button>
          </div>
        </form>
      )}

      {intakeDrawer === 'CHAT' && (
        <form onSubmit={handleTriageChat} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/40 space-y-2.5">
          <div className="text-xs font-extrabold text-[#FBBF24]">
            Google Chat Intake ({gwsConfig.chatSpaceLabel})
          </div>
          <input aria-label="Chat sender" value={chatSender} onChange={(e) => setChatSender(e.target.value)} placeholder="Sender / Unit (e.g., Field Liaison — District 2)" className="eoc-input adaptive-control text-xs" />
          <textarea aria-label="Google Chat message" required rows={2} value={chatBody} onChange={(e) => setChatBody(e.target.value)} placeholder="Paste operational update from Google Chat..." className="eoc-input text-xs" />
          <button type="submit" className="eoc-button-primary adaptive-control text-xs">Add Chat Signal to Triage Queue</button>
        </form>
      )}

      {intakeDrawer === 'CALENDAR' && (
        <form onSubmit={handleTriageCalendar} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/40 space-y-2.5">
          <div className="text-xs font-extrabold text-[#FBBF24]">
            Google Calendar / Meet Briefing Signal
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input aria-label="Briefing title" required value={calTitle} onChange={(e) => setCalTitle(e.target.value)} placeholder="e.g., Regional Utility Coordination Call" className="eoc-input adaptive-control text-xs" />
            <input aria-label="Organizer" value={calOrganizer} onChange={(e) => setCalOrganizer(e.target.value)} placeholder="Organizer (e.g., Snohomish DEM)" className="eoc-input adaptive-control text-xs" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input aria-label="Briefing start time" type="datetime-local" value={calStart} onChange={(e) => setCalStart(e.target.value)} className="eoc-input adaptive-control text-xs" />
            <input aria-label="Google Meet link" type="url" value={calMeetUrl} onChange={(e) => setCalMeetUrl(e.target.value)} placeholder="https://meet.google.com/..." className="eoc-input adaptive-control text-xs" />
          </div>
          <textarea aria-label="Briefing notes" rows={2} value={calNotes} onChange={(e) => setCalNotes(e.target.value)} placeholder="Briefing agenda or key takeaways..." className="eoc-input text-xs" />
          <button type="submit" className="eoc-button-primary adaptive-control text-xs">Add Calendar / Meet Signal</button>
        </form>
      )}

      {intakeDrawer === 'MANUAL' && (
        <form onSubmit={handleAddManual} className="p-3.5 rounded-lg bg-[#0d182e] border border-[#2e4570] space-y-2.5">
          <div className="space-y-1">
            <label htmlFor="manual-sig-title" className="block text-xs font-bold text-slate-100">Signal Headline</label>
            <input id="manual-sig-title" required value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} placeholder="e.g., WA SEOC Watch Desk Weather Briefing" className="eoc-input adaptive-control text-xs" />
          </div>
          <div className="space-y-1">
            <label htmlFor="manual-sig-summary" className="block text-xs font-bold text-slate-100">Details &amp; Source</label>
            <textarea id="manual-sig-summary" required rows={2} value={manualSummary} onChange={(e) => setManualSummary(e.target.value)} className="eoc-input text-xs" />
          </div>
          <button type="submit" className="eoc-button-primary adaptive-control text-xs">Save Watch Signal</button>
        </form>
      )}

      {/* 2. Separated Regional EOC Status Section (Report-Driven + SEOC AWC + Swarm Alerts) */}
      <JurisdictionEocStatusBoard
        state={eocStatusState}
        swarms={visibleSwarms}
        dismissedSwarmCount={dismissedSwarmCount}
        onUpdateJurisdiction={(id, patch) => {
          updateJurisdictionStatus(id, patch);
          setActionMsg(`Updated ${eocStatusState.jurisdictions[id].name} status to ${patch.status}.`);
        }}
        onUpdateAwc={(patch) => {
          updateSeocAwc(patch);
          setActionMsg('Updated SEOC Alert & Warning Center operational status.');
        }}
        onDismissSwarm={(swarm) => {
          setDismissedSwarmIds((prev) => dismissSwarmIds(prev, [swarm.id]));
          setActionMsg(`Dismissed earthquake swarm alert for ${swarm.regionLabel}.`);
        }}
        onClearAllSwarms={() => {
          const ids = visibleSwarms.map((s) => s.id);
          setDismissedSwarmIds((prev) => dismissSwarmIds(prev, ids));
          setActionMsg(`Cleared ${ids.length} earthquake swarm alert(s).`);
        }}
        onRestoreDismissedSwarms={() => {
          setDismissedSwarmIds(clearDismissedSwarmIds());
          setActionMsg('Restored dismissed earthquake swarm alerts.');
        }}
        onAddSwarmToReport={(swarm) => {
          onPullIntoReport(
            {
              id: swarm.id,
              source: 'USGS',
              severity: swarm.maxMag >= 3.6 ? 'WARNING' : 'ADVISORY',
              title: `EARTHQUAKE SWARM — ${swarm.regionLabel} (${swarm.eventCount} EVENTS)`,
              summary: swarm.summary,
              timestamp: swarm.latestTimestamp,
              region: swarm.regionLabel,
              magnitude: swarm.maxMag,
              lat: swarm.centerLat,
              lon: swarm.centerLon,
              verified: true,
              sourceLabel: 'USGS Swarm Monitor',
            },
            'SPOT_REPORT'
          );
          setActionMsg(`Added earthquake swarm near ${swarm.regionLabel} to your Spot Report draft.`);
        }}
        onFlyToSwarm={(swarm) => {
          handleFlyToSignalOnMap({
            id: swarm.id,
            source: 'USGS',
            severity: swarm.maxMag >= 3.6 ? 'WARNING' : 'ADVISORY',
            title: `Earthquake Swarm — ${swarm.regionLabel} (${swarm.eventCount} events)`,
            summary: swarm.summary,
            timestamp: swarm.latestTimestamp,
            region: swarm.regionLabel,
            magnitude: swarm.maxMag,
            lat: swarm.centerLat,
            lon: swarm.centerLon,
            verified: true,
            sourceLabel: 'USGS Swarm Monitor',
          });
        }}
        onAddAwcToReport={() => {
          onPullIntoReport(
            {
              id: `seoc-awc-${eocStatusState.seocAwc.updatedAt || Date.now()}`,
              source: 'GMAIL_INTAKE',
              severity: eocStatusState.seocAwc.condition === 'OUTAGE' ? 'CRITICAL' : 'WARNING',
              title: `SEOC ALERT & WARNING CENTER — ${eocStatusState.seocAwc.condition.replace('_', ' ')}`,
              summary: `${eocStatusState.seocAwc.headline}: ${eocStatusState.seocAwc.detail}`,
              timestamp: eocStatusState.seocAwc.updatedAt || new Date().toISOString(),
              region: 'Washington State (WA SEOC)',
              verified: true,
              sourceLabel: eocStatusState.seocAwc.sourceLabel,
            },
            'SPOT_REPORT'
          );
          setActionMsg('Added SEOC Alert & Warning Center status notice to your Spot Report draft.');
        }}
        onFlyToAwc={() => {
          handleFlyToSignalOnMap({
            id: `seoc-awc-${eocStatusState.seocAwc.updatedAt || Date.now()}`,
            source: 'GMAIL_INTAKE',
            severity: eocStatusState.seocAwc.condition === 'OUTAGE' ? 'CRITICAL' : 'WARNING',
            title: `SEOC Alert & Warning Center — ${eocStatusState.seocAwc.condition.replace('_', ' ')}`,
            summary: `${eocStatusState.seocAwc.headline}: ${eocStatusState.seocAwc.detail}`,
            timestamp: eocStatusState.seocAwc.updatedAt || new Date().toISOString(),
            region: 'Camp Murray / WA SEOC, WA',
            verified: true,
            sourceLabel: eocStatusState.seocAwc.sourceLabel,
          });
        }}
      />

      {/* 3. Separated Vulnerability Review & Alert Visual Controls */}
      <div
        aria-label="Triage Review Controls"
        className="px-3 py-2 rounded-lg bg-[#0b0f19] border border-[#243454] space-y-1.5"
      >
        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          Review Flags &amp; Visual Alerting
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-bold text-slate-100">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={triageSettings.tribalClientReview}
              onChange={(e) => updateTriageSettings({ tribalClientReview: e.target.checked })}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Tribal Client Older-Dwelling Review</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={triageSettings.urmDistrictReview}
              onChange={(e) => updateTriageSettings({ urmDistrictReview: e.target.checked })}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Older Urban URM Collapse-Risk Review</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={triageSettings.lifeSafetyPulseEnabled}
              onChange={(e) => updateTriageSettings({ lifeSafetyPulseEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Life-Safety Visual Pulse</span>
          </label>
        </div>
      </div>

      {warnings.length > 0 && (
        <div role="status" className="flex items-start gap-2 p-2.5 rounded-md bg-amber-950/50 border border-[#e0a905]/50 text-xs text-amber-200">
          <WifiOff size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{warnings.join(' · ')}. You can still log manual watch signals offline.</span>
        </div>
      )}

      {actionMsg && (
        <div role="status" aria-live="polite" className="text-xs font-semibold px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-700 text-emerald-200">
          {actionMsg}
        </div>
      )}

      {evaluatedSignals.length === 0 ? (
        <div className="p-4 rounded-lg bg-[#0d182e] border border-[#273b61] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-200 m-0">
            {loading
              ? 'Loading hazard feeds...'
              : filter !== 'ALL'
                ? `No ${SOURCE_LABELS[filter]} signals in the queue yet.`
                : 'No active signals in the queue. Click Refresh or add a signal above.'}
          </p>
          {!loading && filter !== 'ALL' && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {filter === 'GMAIL_INTAKE' && gmailBridgeState !== 'UNREACHABLE' && (
                <button
                  type="button"
                  onClick={handleFetchGmailQueue}
                  disabled={gmailFetching}
                  className="eoc-button adaptive-control px-3 py-1.5 text-xs"
                >
                  Sync Gmail Now
                </button>
              )}
              {filter === 'GMAIL_INTAKE' && gmailBridgeState === 'UNREACHABLE' && (
                <button
                  type="button"
                  onClick={() => setIntakeDrawer('GMAIL')}
                  className="eoc-button adaptive-control px-3 py-1.5 text-xs"
                >
                  + Email Alert
                </button>
              )}
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className="eoc-button-primary adaptive-control px-3 py-1.5 text-xs"
              >
                Show All Signals
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {urgentTsunamiSignals.length > 0 && (
            <div className="space-y-2">
              <div
                role="separator"
                aria-label="Urgent Tsunami Message Alerts"
                className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-cyan-200"
              >
                <Waves size={14} className="text-cyan-300 shrink-0" aria-hidden="true" />
                <span>URGENT · TSUNAMI MESSAGE ALERTS ({urgentTsunamiSignals.length})</span>
                <span className="h-px flex-1 bg-red-500/60" aria-hidden="true" />
              </div>
              <ul className="space-y-2" role="list">
                {urgentTsunamiSignals.map(renderSignalCard)}
              </ul>
            </div>
          )}

          {usCanadaAndRegionalSignals.length > 0 && (
            <div className="space-y-2">
              {internationalQuakeSignals.length > 0 && (
                <div
                  role="separator"
                  aria-label="US and Canada Earthquakes and Regional Signals"
                  className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#FBBF24]"
                >
                  <MapPin size={13} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span>
                    {filter === 'USGS'
                      ? `US & CANADA EARTHQUAKES (${usCanadaAndRegionalSignals.length})`
                      : `US & CANADA SEISMIC & REGIONAL SIGNALS (${usCanadaAndRegionalSignals.length})`}
                  </span>
                  <span className="h-px flex-1 bg-[#F59E0B]/40" aria-hidden="true" />
                </div>
              )}
              <ul className="space-y-2" role="list">
                {usCanadaAndRegionalSignals.map(renderSignalCard)}
              </ul>
            </div>
          )}

          {internationalQuakeSignals.length > 0 && (
            <div className="space-y-2 pt-1">
              <div
                role="separator"
                aria-label="International Earthquakes"
                className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-300"
              >
                <Globe size={13} className="text-sky-300 shrink-0" aria-hidden="true" />
                <span>INTERNATIONAL EARTHQUAKES ({internationalQuakeSignals.length})</span>
                <span className="h-px flex-1 bg-[#355080]" aria-hidden="true" />
              </div>
              <ul className="space-y-2" role="list">
                {internationalQuakeSignals.map(renderSignalCard)}
              </ul>
            </div>
          )}

          {activeEvaluatedSignals.length === 0 && filteredArchiveSignals.length > 0 && (
            <p className="text-xs text-slate-300 p-3 rounded-lg bg-[#0d182e] border border-[#273b61]">
              No active PNW Priority or elevated alerts right now. Distant / offshore ≤ M6.0 events without Tsunami or elevated PAGER alerts are in the Filtered Archive below.
            </p>
          )}

          {filteredArchiveSignals.length > 0 && (
            <div className="pt-2 border-t border-[#273b61] space-y-2">
              <button
                type="button"
                onClick={() => setShowFilteredArchive((prev) => !prev)}
                aria-expanded={showFilteredArchive}
                aria-controls="filtered-low-priority-archive"
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0b0f19] hover:bg-[#131B2F] border border-[#2c3e66] text-xs font-extrabold text-slate-300 hover:text-[#FBBF24] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2 uppercase tracking-wider">
                  <Archive size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                  <span>Filtered / Low-Priority Archive ({filteredArchiveSignals.length})</span>
                </span>
                {showFilteredArchive ? (
                  <ChevronUp size={16} aria-hidden="true" />
                ) : (
                  <ChevronDown size={16} aria-hidden="true" />
                )}
              </button>

              {showFilteredArchive && (
                <ul id="filtered-low-priority-archive" className="space-y-2" role="list">
                  {filteredArchiveSignals.map(renderSignalCard)}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
