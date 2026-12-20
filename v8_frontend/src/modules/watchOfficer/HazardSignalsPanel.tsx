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
  Trash2,
  LayoutDashboard,
  Settings,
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
  detectRawUsgsSwarmClusters,
  evaluateSignalTriage,
  mergeSignalsInPlace,
  normalizePagerTier,
  resolveDefaultFeedAreaFilter,
  resolveWatchReferenceLocation,
  selectPrioritizedNwsAlerts,
  selectPrioritizedUsgsQuakes,
  sortEvaluatedSignals,
  useTriageSettings,
  type ColumnSortMode,
  type EarthquakeSwarmCluster,
  type EvaluatedSignal,
  type FeedAreaFilter,
  type PagerTier,
  type SignalSeverityTier,
} from './signalTriageEngine';
import {
  classifySignalLane,
  collectIncomingSenderOptions,
  formatDistanceMiles,
  groupIncomingSignalsByAge,
  matchesFeedAreaFilter,
  resolveFeedTopBanner,
  resolveIncomingSenderGroup,
  SENDER_GROUP_CATEGORY_META,
  sortColumnSignals,
  sortIncomingAlertSignals,
  type IncomingEmailSortMode,
} from './signalColumnHelpers';
import { useJurisdictionEocStatus } from './jurisdictionEocStatusStore';
import {
  isPlaceholderSeedSignal,
  loadPersistedWatchSignals,
  saveLiveWeatherAlertSignals,
  savePersistedWatchSignals,
} from './gmailSignalsStore';
import { buildSignalGuidance } from './signalGuidance';
import { WatchOfficerDashboardModal } from './WatchOfficerDashboardModal';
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
    const prioritizedAlerts = selectPrioritizedNwsAlerts(data.features || [], 18);
    for (const f of prioritizedAlerts) {
      const props = f.properties || {};
      const sev = String(props.severity || '').toLowerCase();
      const eventTitle = String(props.event || 'NWS Weather Alert');
      const alertSummary = String(props.headline || props.description || 'Active NWS / NOAA advisory.').slice(0, 220);
      const tsunamiFlag = /\btsunami\b/i.test(`${eventTitle} ${alertSummary}`);
      const alertUrl = buildNwsWebAlertUrl(props);
      const areaDesc = String(props.areaDesc || 'WA / OR').slice(0, 110);
      const ugcCodes: string[] = Array.isArray(props.geocode?.UGC) ? props.geocode.UGC : [];
      const hasWaUgc = ugcCodes.some((code) => /^WA[ZC]/i.test(String(code)));
      signals.push({
        id: `nws-${f.id || props.id || Math.random()}`,
        source: 'NWS_NOAA',
        severity: tsunamiFlag || sev === 'extreme' ? 'CRITICAL' : sev === 'severe' ? 'WARNING' : 'ADVISORY',
        title: eventTitle,
        summary: alertSummary,
        timestamp: String(props.sent || props.effective || new Date().toISOString()),
        region: areaDesc,
        extractedLocation: hasWaUgc ? `${areaDesc} (WA)` : areaDesc,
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
  const { ingestSignals: ingestSignalsForEocStatus } = useJurisdictionEocStatus();
  const [signals, setSignals] = useState<HazardSignal[]>(
    () => initialSignals ?? loadPersistedWatchSignals()
  );
  const [warnings, setWarnings] = useState<string[]>([]);
  const [filter, setFilter] = useState<'ALL' | HazardSource>('ALL');
  const defaultAreaFilter = resolveDefaultFeedAreaFilter(triageSettings);
  const watchRefLocation = resolveWatchReferenceLocation(triageSettings);
  const maxDistanceMiles = triageSettings.distanceFilterMaxMiles ?? 0;
  const [quakeAreaFilter, setQuakeAreaFilter] = useState<FeedAreaFilter>(defaultAreaFilter);
  const [quakeSort, setQuakeSort] = useState<ColumnSortMode>('SEVERITY');
  const [weatherAreaFilter, setWeatherAreaFilter] = useState<FeedAreaFilter>(defaultAreaFilter);
  const [weatherSort, setWeatherSort] = useState<ColumnSortMode>('SEVERITY');
  const [incomingSenderFilter, setIncomingSenderFilter] = useState<string>('ALL');
  const [incomingSort, setIncomingSort] = useState<IncomingEmailSortMode>('NEWEST');
  const [showIncomingSection, setShowIncomingSection] = useState(true);
  const [collapsedAgeBuckets, setCollapsedAgeBuckets] = useState<Record<string, boolean>>({
    LAST_48H: true,
    OLDER: true,
  });
  const [showSnapshotDashboard, setShowSnapshotDashboard] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQuakeAreaFilter(defaultAreaFilter);
    setWeatherAreaFilter(defaultAreaFilter);
  }, [defaultAreaFilter]);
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

  const handleDismissSignal = (sig: HazardSignal) => {
    setSignals((prev) => {
      const next = prev.filter((item) => item.id !== sig.id);
      savePersistedWatchSignals(next);
      return next;
    });
    setOpenActionMenuId((prev) => (prev === sig.id ? null : prev));
    setActionMsg(`Dismissed "${sig.title}" from the active signals queue.`);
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
    const parsedGmail = rawMessages
      .map((m) =>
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
      )
      .filter((s) => !isPlaceholderSeedSignal(s));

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
          const nonBridgeSignals = prev.filter(
            (s) =>
              !isPlaceholderSeedSignal(s) &&
              (s.source !== 'GMAIL_INTAKE' || !s.externalMessageId)
          );
          const next = dedupeSignals(mergeSignalsInPlace(nonBridgeSignals, parsedGmail));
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
            !isPlaceholderSeedSignal(s) &&
            (s.source === 'MANUAL_WATCH' ||
              s.source === 'SOCIAL_LEAD' ||
              s.source === 'GOOGLE_CHAT' ||
              s.source === 'CALENDAR_MEET' ||
              (s.source === 'GMAIL_INTAKE' && !s.externalMessageId))
        );
        const existingFeeds = prev.filter(
          (s) =>
            !isPlaceholderSeedSignal(s) &&
            (s.source === 'USGS' ||
              s.source === 'NWS_NOAA' ||
              s.source === 'NIFC_WILDFIRE' ||
              (parsedGmail.length === 0 && s.source === 'GMAIL_INTAKE'))
        );
        const mergedIncoming = mergeSignalsInPlace(existingFeeds, [
          ...parsedGmail,
          ...result.signals,
        ]);
        const nextAll = dedupeSignals([...localOnes, ...mergedIncoming]);
        savePersistedWatchSignals(nextAll);
        return nextAll;
      });
      if (parsedGmail.length > 0 || result.signals.length > 0) {
        ingestSignalsForEocStatus([...parsedGmail, ...result.signals]);
      }
      saveLiveWeatherAlertSignals(result.signals);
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
    return sortEvaluatedSignals(evaluated, 'PRIORITY');
  }, [signals, filter, triageSettings]);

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

  const filteredArchiveSignals = useMemo(
    () => evaluatedSignals.filter((item) => item.isFilteredLowPriority),
    [evaluatedSignals]
  );

  // Full-width lane: Incoming Alerts & Emails (Gmail, Chat, Calendar, Social, Manual)
  const incomingAlertSignals = useMemo(
    () =>
      evaluatedSignals.filter(
        (item) =>
          classifySignalLane(item) === 'INCOMING_ALERT' &&
          !isPlaceholderSeedSignal(item.signal)
      ),
    [evaluatedSignals]
  );

  const incomingSenderOptions = useMemo(
    () => collectIncomingSenderOptions(incomingAlertSignals),
    [incomingAlertSignals]
  );

  const filteredIncomingAlertSignals = useMemo(() => {
    const bySender =
      incomingSenderFilter === 'ALL'
        ? incomingAlertSignals
        : incomingAlertSignals.filter(
            (item) => resolveIncomingSenderGroup(item.signal) === incomingSenderFilter
          );
    return sortIncomingAlertSignals(bySender, incomingSort);
  }, [incomingAlertSignals, incomingSenderFilter, incomingSort]);

  const incomingAgeBuckets = useMemo(
    () => groupIncomingSignalsByAge(filteredIncomingAlertSignals),
    [filteredIncomingAlertSignals]
  );

  // Left column lane: Earthquakes & Tsunami (USGS + public tsunami alerts)
  const allEarthquakeSignals = useMemo(
    () =>
      evaluatedSignals.filter((item) => classifySignalLane(item) === 'EARTHQUAKE'),
    [evaluatedSignals]
  );

  const visibleEarthquakeSignals = useMemo(() => {
    const matching = allEarthquakeSignals.filter((item) => {
      if (quakeAreaFilter !== 'ALL' && item.isFilteredLowPriority && !item.hasTsunamiMessage) {
        return false;
      }
      return matchesFeedAreaFilter(item, quakeAreaFilter, watchRefLocation, maxDistanceMiles);
    });
    return sortColumnSignals(matching, quakeSort, watchRefLocation);
  }, [allEarthquakeSignals, quakeAreaFilter, quakeSort, watchRefLocation, maxDistanceMiles]);

  const hiddenEarthquakeCount = Math.max(
    0,
    allEarthquakeSignals.length - visibleEarthquakeSignals.length
  );

  // Right column lane: Weather Alerts & Wildfire (NWS/NOAA + NIFC)
  const allWeatherSignals = useMemo(
    () =>
      evaluatedSignals.filter((item) => classifySignalLane(item) === 'WEATHER'),
    [evaluatedSignals]
  );

  const visibleWeatherSignals = useMemo(() => {
    const matching = allWeatherSignals.filter((item) =>
      matchesFeedAreaFilter(item, weatherAreaFilter, watchRefLocation, maxDistanceMiles)
    );
    return sortColumnSignals(matching, weatherSort, watchRefLocation);
  }, [allWeatherSignals, weatherAreaFilter, weatherSort, watchRefLocation, maxDistanceMiles]);

  const hiddenWeatherCount = Math.max(
    0,
    allWeatherSignals.length - visibleWeatherSignals.length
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
    const feedBanner = resolveFeedTopBanner(item);
    const isElevatedPriority =
      tier === 'RED' || tier === 'ORANGE' || category.isSeocAwc || hasTsunamiMessage;
    const isSecondaryAdvisory = !isElevatedPriority;
    const isGmailSource = sig.source === 'GMAIL_INTAKE';
    const isMutedGraySurface =
      Boolean(feedBanner?.useMutedGrayContainer) ||
      (!feedBanner &&
        !category.isSeocAwc &&
        !hasTsunamiMessage &&
        category.key === 'WATCH_NOTICE' &&
        (tier === 'NEUTRAL' || tier === 'YELLOW'));
    const cardSurfaceClass = isMutedGraySurface
      ? 'cem-signal-card--muted-gray'
      : tier === 'RED' || category.isSeocAwc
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
    const hasAdditionalInfo = isGmailSource || Boolean(sig.summary) || flags.length > 0;
    const guidance = isExpanded ? buildSignalGuidance(item) : null;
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
        className={`cem-signal-card ${cardSurfaceClass} ${
          feedBanner ? 'cem-signal-card--has-top-banner' : ''
        } ${gmailEdgeClass} ${isGmailSource ? '!border-l-0 !border-r overflow-hidden' : ''} ${
          keyHazardTag?.kind === 'UNVERIFIED' ? '!border-r-0 overflow-hidden' : ''
        } ${pulseClass}`}
      >
        <div
          className={
            isGmailSource || keyHazardTag?.kind === 'UNVERIFIED'
              ? 'flex items-stretch min-w-0'
              : 'min-w-0'
          }
        >
          {isGmailSource && (() => {
            const emailBannerTone =
              tier === 'RED' || category.isSeocAwc || hasTsunamiMessage
                ? 'bg-red-700 border-r border-red-400/70 text-white'
                : tier === 'ORANGE'
                  ? 'bg-amber-600 border-r border-amber-300/70 text-white'
                  : tier === 'YELLOW'
                    ? 'bg-yellow-400 border-r border-yellow-200/80 text-slate-950'
                    : 'bg-sky-600 border-r border-sky-400/60 text-white';
            return (
              <div
                data-signal-source-banner="EMAIL"
                data-signal-priority={tier}
                title={`${gmailSourceTooltip} · Priority: ${severityBadge.label}`}
                aria-label={`Email signal — ${severityBadge.label} priority`}
                className={`w-[22px] shrink-0 ${emailBannerTone} flex flex-col items-center justify-center gap-1 py-1.5 select-none`}
              >
                <Mail size={12} className="shrink-0 -rotate-90" aria-hidden="true" />
                <span
                  className="text-[10.5px] font-black uppercase tracking-[0.14em] leading-none"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                >
                  EMAIL
                </span>
              </div>
            );
          })()}
          <div className="flex-1 min-w-0">
        {feedBanner && (
          <div
            data-signal-top-banner={feedBanner.kind}
            className={`cem-signal-top-banner ${feedBanner.bannerClass}`}
          >
            <span>{feedBanner.label}</span>
            <span className="inline-flex items-center gap-2 text-[10px] font-bold opacity-95 whitespace-nowrap">
              <span>{category.label}</span>
              <span aria-hidden="true" className="opacity-60">·</span>
              <time
                dateTime={sig.timestamp}
                title={`Issued at ${new Date(sig.timestamp).toLocaleString()}`}
              >
                {new Date(sig.timestamp).toLocaleString(undefined, {
                  month: 'numeric',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </time>
            </span>
          </div>
        )}

        <div className="px-3 py-2 space-y-1.5">
        {/* Top Category & Priority Row: Hidden for top-banner public feed cards unless key hazard tag exists */}
        {(!feedBanner || keyHazardTag) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {!feedBanner && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider ${category.labelClass}`}
              >
                {renderCategoryIcon(category, hasTsunamiMessage)}
                <span>{category.label}</span>
              </span>
            )}

          </div>

          <div
            data-signal-top-tags
            className="flex flex-wrap items-center gap-1.5 shrink-0"
          >
            {!feedBanner && (
              <time
                dateTime={sig.timestamp}
                className="text-[11px] font-semibold text-slate-300 whitespace-nowrap shrink-0"
                title={`Reported at ${new Date(sig.timestamp).toLocaleString()}`}
              >
                {new Date(sig.timestamp).toLocaleString(undefined, {
                  month: 'numeric',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </time>
            )}

            {!feedBanner && !isGmailSource && (
              <span
                data-signal-tag="severity"
                title={severityBadge.title}
                className={severityBadge.className}
              >
                {severityBadge.label}
              </span>
            )}

            {keyHazardTag && keyHazardTag.kind !== 'UNVERIFIED' && (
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
        )}

        {/* Primary Hazard Headline + Clear Location Subtitle for Weather Alerts */}
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-start gap-1.5 min-w-0">
            {isElevatedPriority && (
              <span className="mt-0.5 shrink-0">{renderTierIcon(tier)}</span>
            )}
            <h3
              className={`text-sm font-black uppercase tracking-wide text-[#f8fafc] leading-snug break-words min-w-0 ${
                hasAdditionalInfo ? 'cursor-pointer hover:text-[#FBBF24] transition-colors' : ''
              }`}
              onClick={hasAdditionalInfo ? () => toggleExpanded(sig.id) : undefined}
              title={hasAdditionalInfo ? (isExpanded ? 'Hide summary & guidance' : 'Click to expand summary & recommended action') : undefined}
            >
              {displayHazardHeading}
            </h3>
          </div>
          {sig.source === 'NWS_NOAA' && sig.region && (
            <div className="text-xs font-semibold text-sky-200/90 leading-snug truncate" title={sig.region}>
              {sig.region}
            </div>
          )}
        </div>

        {/* Single-Line Condensed Metadata & Action Icons Row (Never Wraps) */}
        <div className="flex flex-nowrap items-center justify-between gap-2 min-h-[1.75rem]">
          <div className="flex flex-nowrap items-center gap-x-1.5 text-[11px] text-slate-400 font-normal min-w-0 flex-1 overflow-hidden whitespace-nowrap">
            {sourceLink ? (
              <a
                href={sourceLink}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-200 hover:text-[#FBBF24] underline decoration-slate-500 underline-offset-2 transition-colors shrink-0"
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
                className="font-semibold text-slate-200 shrink-0"
                title={isGmailSource ? gmailSourceTooltip : undefined}
              >
                {displaySourceName}
              </span>
            )}

            {(category.key === 'SEISMIC' || category.key === 'WILDFIRE' || hasTsunamiMessage) && (
              <>
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span
                  className="text-slate-200 font-semibold shrink-0"
                  title={`Distance from Watch Reference (${watchRefLocation.label})`}
                >
                  {formatDistanceMiles(sig, watchRefLocation)}
                </span>
              </>
            )}

            {sig.isAuthoritativeOfficial && (
              <>
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span
                  className="inline-flex items-center gap-0.5 text-slate-300 shrink-0"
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
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span
                  className="inline-flex items-center gap-0.5 text-slate-300 shrink-0"
                  title={sig.confirmedBySource || verificationBadgeText}
                >
                  <BadgeCheck size={11} className="text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Confirmed</span>
                </span>
              </>
            )}

            {showPagerAsMetadata && pagerTier && pagerMetadataLabel && (
              <>
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span
                  className="text-slate-300 shrink-0"
                  title={pagerTierDescriptions[pagerTier]}
                >
                  {pagerMetadataLabel}
                </span>
              </>
            )}

            {pnwZoneText && (
              <>
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span className="text-slate-300 truncate" title={pnwZoneTooltip}>
                  {pnwZoneText}
                </span>
              </>
            )}

            {sig.region && isGmailSource && (
              <>
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span className="text-slate-300 truncate" title={`Reported location: ${sig.region}`}>
                  {sig.region}
                </span>
              </>
            )}

            {isGmailSource && deliveredMailboxList.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-500 shrink-0">·</span>
                <span
                  className="text-slate-400 truncate"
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

              <button
                type="button"
                data-action="dismiss-signal"
                onClick={() => handleDismissSignal(sig)}
                aria-label={`Dismiss ${sig.title} from signals queue`}
                title="Dismiss and remove this signal from your queue"
                className="cem-signal-action-btn text-slate-400 hover:text-red-300"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>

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
          <div id={detailsId} className="pt-2 border-t border-white/10 space-y-2">
            {guidance && (
              <div className="space-y-2.5">
                <div className="rounded-lg bg-[#0d182e]/95 border border-sky-500/45 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 py-1 bg-sky-700/90 text-white">
                    <span className="text-[11px] font-black uppercase tracking-wider">
                      SUMMARY
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider text-sky-100">
                      {guidance.sourceType}
                    </span>
                  </div>
                  <div className="p-3 space-y-1.5">
                    <p className="text-xs text-slate-100 leading-relaxed m-0">
                      {guidance.whatThisIs}
                    </p>
                    <p className="text-[11px] text-slate-300 leading-relaxed m-0 pt-0.5">
                      {guidance.whyThisPriority}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg bg-[#161c2e]/95 border border-[#E0A905]/60 overflow-hidden">
                  <div className="px-3 py-1 bg-[#E0A905] text-slate-950 text-[11px] font-black uppercase tracking-wider">
                    RECOMMENDED ACTION
                  </div>
                  <div className="p-3">
                    <p className="text-xs text-[#FDE68A] leading-relaxed m-0">
                      {guidance.recommendedAction}
                    </p>
                  </div>
                </div>

                {(guidance.contact.pointOfContact ||
                  guidance.contact.phone ||
                  guidance.contact.email ||
                  guidance.contact.links.length > 0 ||
                  (isGmailSource && sig.messageUrl)) && (
                  <div className="rounded-lg bg-[#0b1324]/95 border border-slate-600/60 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 px-3 py-1 bg-slate-700/90 text-slate-100">
                      <span className="text-[11px] font-black uppercase tracking-wider">
                        SOURCE CONTACT &amp; LINKS
                      </span>
                      {isGmailSource && sig.messageUrl && (
                        <a
                          href={sig.messageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-sky-200 hover:text-[#FBBF24] transition-colors"
                          title="Open the original full email in Gmail"
                        >
                          <Mail size={11} className="shrink-0" aria-hidden="true" />
                          <span>Open in Gmail</span>
                        </a>
                      )}
                    </div>
                    <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200 min-w-0">
                        {guidance.contact.pointOfContact && (
                          <span>
                            <strong className="text-slate-400 font-bold">POC:</strong>{' '}
                            {guidance.contact.pointOfContact}
                          </span>
                        )}
                        {guidance.contact.phone && (
                          <a
                            href={`tel:${guidance.contact.phone.replace(/[^\d+]/g, '')}`}
                            className="text-sky-300 hover:text-[#FBBF24] underline underline-offset-2 font-semibold"
                          >
                            {guidance.contact.phone}
                          </a>
                        )}
                        {guidance.contact.email && (
                          <a
                            href={`mailto:${guidance.contact.email}`}
                            className="text-sky-300 hover:text-[#FBBF24] underline underline-offset-2 font-semibold"
                          >
                            {guidance.contact.email}
                          </a>
                        )}
                      </div>
                      {guidance.contact.links.length > 0 && (
                        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                          {guidance.contact.links.map((url) => {
                            let label = url;
                            try {
                              label = new URL(url).hostname.replace(/^www\./, '');
                            } catch {
                              // Keep raw URL as label
                            }
                            return (
                              <a
                                key={url}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${label}`}
                                title={`Open source link: ${label} (${url})`}
                                className="inline-flex items-center justify-center w-6 h-6 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200 hover:text-[#FBBF24] hover:border-[#FBBF24]/50 transition-colors"
                              >
                                <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {sig.summary && !guidance && (
              <p className="text-xs text-slate-100 leading-relaxed">{sig.summary}</p>
            )}

            {flags.filter((f) => f.code !== 'OFFICIAL_AUTHORITATIVE_SOURCE').length > 0 && (
              <div className="space-y-1.5">
                {flags
                  .filter((f) => f.code !== 'OFFICIAL_AUTHORITATIVE_SOURCE')
                  .map((flag) => (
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
        </div>
          </div>
          {keyHazardTag?.kind === 'UNVERIFIED' && (
            <div
              data-signal-source-banner="UNVERIFIED"
              title={keyHazardTag.title}
              aria-label="Unverified signal"
              className="w-[18px] shrink-0 bg-amber-600/90 border-l border-amber-300/70 text-slate-950 flex flex-col items-center justify-center gap-1 py-1.5 select-none"
            >
              <AlertTriangle size={10} className="shrink-0 rotate-90" aria-hidden="true" />
              <span
                className="text-[8.5px] font-black uppercase tracking-[0.1em] leading-none"
                style={{ writingMode: 'vertical-rl' }}
              >
                UNVERIFIED
              </span>
            </div>
          )}
        </div>
      </li>
    );
  };

  const gmailSignalsCount = useMemo(
    () =>
      dedupeSignals(signals).filter(
        (s) => s.source === 'GMAIL_INTAKE' && !isPlaceholderSeedSignal(s)
      ).length,
    [signals]
  );

  const urgentItemsCount = useMemo(() => {
    const activePool = [
      ...incomingAlertSignals,
      ...visibleEarthquakeSignals,
      ...visibleWeatherSignals,
    ];
    return activePool.filter((item) => {
      const topBanner = resolveFeedTopBanner(item);
      return (
        item.tier === 'RED' ||
        item.hasTsunamiMessage ||
        topBanner?.kind === 'WARNING' ||
        item.signal.severity === 'CRITICAL'
      );
    }).length;
  }, [incomingAlertSignals, visibleEarthquakeSignals, visibleWeatherSignals]);

  const jumpToSection = (elementId: string) => {
    if (typeof document === 'undefined') return;
    document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section aria-labelledby="hazard-signals-heading" className="flex flex-col gap-4 min-h-0">
      {/* Header Space: Title + Add Signal (Left) · 4 Gold Dashboard KPIs (Center) · Help & Refresh (Right) */}
      <div className="border-b border-zinc-800 pb-4 flex flex-col xl:flex-row xl:items-stretch justify-between gap-3">
        <div className="flex flex-col justify-between gap-2.5 min-w-0 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="hazard-signals-heading"
              className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5 whitespace-nowrap m-0"
            >
              <Radio size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
              <span>Hazard Feeds &amp; Watch Signals</span>
            </h2>
            <div className="xl:hidden">
              <HelpTip
                label="Triage & Severity Rules"
                text="PNW Priority Zone covers Washington State plus a 75-mile buffer along WA's OR, ID, and BC borders. PNW brackets: M2.0–3.5 Advisory (Yellow), M3.6–3.9 Elevated (Amber), >= M4.0 Warning (Red). Tsunami messages and PAGER Orange/Red elevate to Warning."
              />
            </div>
          </div>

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
              className="eoc-input py-1 px-2 text-xs font-bold w-auto"
            >
              <option value="NONE">Choose intake channel...</option>
              <optgroup label="── Official Alerts &amp; Briefings ──">
                <option value="GMAIL">Gmail Alert (FEMA / NWS / PDC / WA EMD / USGS)</option>
                <option value="CALENDAR">Google Calendar / Meet Briefing</option>
              </optgroup>
              <optgroup label="── Field &amp; Team Comms ──">
                <option value="CHAT">Google Chat Watch Space</option>
                <option value="MANUAL">Manual Watch Signal</option>
              </optgroup>
              <optgroup label="── Unverified Public Leads ──">
                <option value="SOCIAL">Social / Facebook Quake or Hazard Lead (Unverified)</option>
              </optgroup>
            </select>
          </div>
        </div>

        {/* 4 Dashboard KPI Tiles */}
        <div
          aria-label="Watch Signals Dashboard Summary"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-w-0 xl:max-w-[34rem] xl:ml-auto"
        >
          <button
            type="button"
            onClick={() => {
              setFilter('ALL');
              setShowIncomingSection(true);
              jumpToSection('incoming-alerts-heading');
            }}
            title="Jump to urgent Warning / Critical / Tsunami items"
            className={`rounded-xl px-3 py-2.5 bg-[#0b0f19] border-2 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer transition-colors hover:bg-[#131B2F] focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
              urgentItemsCount > 0 ? 'border-red-500/90' : 'border-[#FBBF24]/75'
            }`}
          >
            <span
              className={`text-2xl font-black leading-none tabular-nums ${
                urgentItemsCount > 0 ? 'text-red-400' : 'text-[#FBBF24]'
              }`}
            >
              {urgentItemsCount}
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-200 leading-tight mt-1">
              Urgent Items
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowIncomingSection(true);
              jumpToSection('incoming-alerts-heading');
            }}
            title="Jump to live Gmail alerts & agency bulletins"
            className="rounded-xl px-3 py-2.5 bg-[#0b0f19] border-2 border-[#FBBF24]/75 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer transition-colors hover:bg-[#131B2F] focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <span className="text-2xl font-black leading-none tabular-nums text-[#FBBF24]">
              {gmailSignalsCount}
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-200 leading-tight mt-1">
              Gmails
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilter('ALL');
              jumpToSection('weather-column-heading');
            }}
            title="Jump to active Weather Alerts column"
            className="rounded-xl px-3 py-2.5 bg-[#0b0f19] border-2 border-[#FBBF24]/75 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer transition-colors hover:bg-[#131B2F] focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <span className="text-2xl font-black leading-none tabular-nums text-[#FBBF24]">
              {visibleWeatherSignals.length}
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-200 leading-tight mt-1">
              Weather Alerts
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFilter('ALL');
              jumpToSection('earthquakes-column-heading');
            }}
            title="Jump to Earthquakes & Tsunami column"
            className="rounded-xl px-3 py-2.5 bg-[#0b0f19] border-2 border-[#FBBF24]/75 flex flex-col items-center justify-center text-center gap-0.5 cursor-pointer transition-colors hover:bg-[#131B2F] focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
          >
            <span className="text-2xl font-black leading-none tabular-nums text-[#FBBF24]">
              {visibleEarthquakeSignals.length}
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-200 leading-tight mt-1">
              Earthquakes
            </span>
          </button>
        </div>

        {/* Right Utility Stack: Help + Refresh */}
        <div className="flex flex-row xl:flex-col items-center xl:items-end justify-end xl:justify-between gap-2 shrink-0">
          <div className="hidden xl:block">
            <HelpTip
              label="Triage & Severity Rules"
              text="PNW Priority Zone covers Washington State plus a 75-mile buffer along WA's OR, ID, and BC borders. PNW brackets: M2.0–3.5 Advisory (Yellow), M3.6–3.9 Elevated (Amber), >= M4.0 Warning (Red). Tsunami messages and PAGER Orange/Red elevate to Warning."
            />
          </div>
          <div className="flex items-center gap-1.5">
            {filter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFilter('ALL')}
                className="eoc-button adaptive-control text-xs shrink-0"
              >
                Show All Sources
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSnapshotDashboard(true)}
              aria-label="Open Watch Officer Snapshot Dashboard"
              title="Open Watch Officer Snapshot Dashboard"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-transparent hover:bg-slate-800/80 border-0 text-[#FBBF24] hover:text-[#FDE68A] cursor-pointer transition-colors shrink-0"
            >
              <LayoutDashboard size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={refreshFeeds}
              disabled={loading}
              aria-label={loading ? 'Checking hazard feeds' : 'Refresh hazard feeds'}
              title={loading ? 'Checking...' : 'Refresh Hazard Feeds'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-transparent hover:bg-slate-800/80 border-0 text-slate-200 hover:text-[#FBBF24] cursor-pointer transition-colors shrink-0 disabled:opacity-60"
            >
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettingsDrawer((prev) => !prev)}
              aria-expanded={showSettingsDrawer}
              aria-label="Toggle Feed & Gmail Settings"
              title="Gmail Sync & Review Flag Settings"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border-0 cursor-pointer transition-colors shrink-0 ${
                showSettingsDrawer
                  ? 'bg-slate-800 text-[#FBBF24]'
                  : 'bg-transparent hover:bg-slate-800/80 text-slate-200 hover:text-[#FBBF24]'
              }`}
            >
              <Settings size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Feed & Gmail Settings Drawer (toggled via upper-right gear icon) */}
      <div
        hidden={!showSettingsDrawer && intakeDrawer === 'NONE'}
        className="space-y-2.5"
      >
      {/* 1. Single Slim Gmail / Email Input Bar (Expandable Paste Area Attached Inline) */}
      <div
        hidden={!showSettingsDrawer && intakeDrawer !== 'GMAIL'}
        className="rounded-lg bg-[#0b0f19] border border-sky-500/35 overflow-hidden"
      >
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

      {/* 2. Separated Vulnerability Review & Alert Visual Controls */}
      <div
        hidden={!showSettingsDrawer}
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
        <div
          className={
            incomingAlertSignals.length > 0 && filter !== 'GMAIL_INTAKE'
              ? 'grid grid-cols-1 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-4 items-start'
              : 'space-y-4'
          }
        >
          {/* 1. LEFT SPLIT PANE: INCOMING ALERTS & EMAILS (Distinct from Automated Public Feeds) */}
          {incomingAlertSignals.length > 0 && (
            <section
              aria-labelledby="incoming-alerts-heading"
              className="rounded-xl bg-[#0b0f19]/90 border border-sky-500/40 p-3 space-y-3 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#243454]">
                <button
                  type="button"
                  id="incoming-alerts-heading"
                  aria-expanded={showIncomingSection}
                  aria-controls="incoming-alerts-list"
                  onClick={() => setShowIncomingSection((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-200 bg-transparent border-0 p-0 cursor-pointer"
                >
                  <Mail size={14} className="text-sky-300 shrink-0" aria-hidden="true" />
                  <span>
                    Incoming Alerts &amp; Emails ({filteredIncomingAlertSignals.length}
                    {incomingSenderFilter !== 'ALL' ? ` of ${incomingAlertSignals.length}` : ''})
                  </span>
                  {showIncomingSection ? (
                    <ChevronUp size={15} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={15} aria-hidden="true" />
                  )}
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Filter incoming emails by sender"
                    value={incomingSenderFilter}
                    onChange={(e) => setIncomingSenderFilter(e.target.value)}
                    className="eoc-input py-1 px-2 text-xs font-bold w-auto"
                  >
                    <option value="ALL">All Senders ({incomingAlertSignals.length})</option>
                    {SENDER_GROUP_CATEGORY_META.map((cat) => {
                      const opts = incomingSenderOptions.filter((o) => o.category === cat.key);
                      if (opts.length === 0) return null;
                      return (
                        <optgroup key={cat.key} label={`── ${cat.label} ──`}>
                          {opts.map((opt) => (
                            <option key={opt.label} value={opt.label}>
                              {opt.label} ({opt.count})
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                  <select
                    aria-label="Sort incoming alerts and emails"
                    value={incomingSort}
                    onChange={(e) => setIncomingSort(e.target.value as IncomingEmailSortMode)}
                    className="eoc-input py-1 px-2 text-xs font-bold w-auto"
                  >
                    <option value="NEWEST">Newest First</option>
                    <option value="SENDER">Sender (A–Z)</option>
                    <option value="SEVERITY">Severity</option>
                  </select>
                </div>
              </div>

              {showIncomingSection && (
                <div id="incoming-alerts-list" className="space-y-4">
                  {incomingAgeBuckets.length === 0 ? (
                    <p className="text-xs text-slate-300 p-3 rounded-lg bg-[#0d182e] border border-[#273b61] m-0">
                      No incoming emails match the selected sender filter.
                    </p>
                  ) : (
                    incomingAgeBuckets.map((bucket) => {
                      const isCollapsed = Boolean(collapsedAgeBuckets[bucket.id]);
                      return (
                        <div key={bucket.id} className="space-y-2">
                          <button
                            type="button"
                            aria-expanded={!isCollapsed}
                            aria-controls={`incoming-bucket-${bucket.id}`}
                            onClick={() =>
                              setCollapsedAgeBuckets((prev) => ({
                                ...prev,
                                [bucket.id]: !prev[bucket.id],
                              }))
                            }
                            className="w-full flex items-center gap-2 pt-0.5 bg-transparent border-0 p-0 cursor-pointer group text-left"
                          >
                            <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-[#FBBF24] group-hover:text-[#FDE68A] whitespace-nowrap">
                              {isCollapsed ? (
                                <ChevronDown size={13} aria-hidden="true" />
                              ) : (
                                <ChevronUp size={13} aria-hidden="true" />
                              )}
                              <span>
                                {bucket.label} ({bucket.items.length})
                              </span>
                            </span>
                            <span
                              className="h-px flex-1 bg-[#2c3e66] group-hover:bg-[#FBBF24]/50 transition-colors"
                              aria-hidden="true"
                            />
                            <span className="text-[10px] font-semibold text-slate-400 group-hover:text-slate-200 whitespace-nowrap">
                              {isCollapsed ? 'Show' : 'Hide'}
                            </span>
                          </button>
                          {!isCollapsed && (
                            <ul
                              id={`incoming-bucket-${bucket.id}`}
                              className="space-y-2"
                              role="list"
                            >
                              {bucket.items.map(renderSignalCard)}
                            </ul>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          )}

          {/* 2. RIGHT SPLIT PANE: AUTOMATED PUBLIC FEEDS (EARTHQUAKES & WEATHER ALERTS) */}
          {filter !== 'GMAIL_INTAKE' && (
            <div
              className={
                incomingAlertSignals.length > 0
                  ? 'grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-1 gap-4 items-start min-w-0'
                  : 'grid grid-cols-1 xl:grid-cols-2 gap-4 items-start min-w-0'
              }
            >
              {/* LEFT COLUMN: EARTHQUAKES & TSUNAMI */}
              <section
                aria-labelledby="earthquakes-column-heading"
                className="rounded-xl bg-[#0b0f19]/80 border border-[#243454] p-3 space-y-3 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#243454]">
                  <h3
                    id="earthquakes-column-heading"
                    className="text-xs font-extrabold uppercase tracking-wider text-[#FBBF24] inline-flex items-center gap-1.5"
                  >
                    <Activity size={14} aria-hidden="true" />
                    <span>Earthquakes &amp; Tsunami ({visibleEarthquakeSignals.length})</span>
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label="Filter earthquakes by region"
                      value={quakeAreaFilter}
                      onChange={(e) => setQuakeAreaFilter(e.target.value as FeedAreaFilter)}
                      className="eoc-input py-1 px-2 text-xs font-bold w-auto"
                    >
                      <option value="WA_ONLY">WA Only</option>
                      <option value="PNW_PRIORITY">PNW (WA/OR/ID)</option>
                      <option value="ALL">All / Pacific</option>
                    </select>
                    <select
                      aria-label="Sort earthquakes"
                      value={quakeSort}
                      onChange={(e) => setQuakeSort(e.target.value as ColumnSortMode)}
                      className="eoc-input py-1 px-2 text-xs font-bold w-auto"
                    >
                      <option value="SEVERITY">Severity</option>
                      <option value="DISTANCE">Distance</option>
                      <option value="NEWEST">Newest</option>
                    </select>
                  </div>
                </div>

                {visibleEarthquakeSignals.length === 0 ? (
                  <p className="text-xs text-slate-300 p-3 rounded-lg bg-[#0d182e] border border-[#273b61]">
                    No earthquakes match{' '}
                    <strong>
                      {quakeAreaFilter === 'WA_ONLY'
                        ? 'WA Only'
                        : quakeAreaFilter === 'PNW_PRIORITY'
                          ? 'PNW'
                          : 'All'}
                    </strong>
                    {maxDistanceMiles > 0 ? ` within ${maxDistanceMiles} mi` : ''}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {groupIncomingSignalsByAge(visibleEarthquakeSignals).map((bucket) => {
                      const stateKey = `quake:${bucket.id}`;
                      const isCollapsed = Boolean(collapsedAgeBuckets[stateKey]);
                      return (
                        <div key={bucket.id} className="space-y-2">
                          <button
                            type="button"
                            aria-expanded={!isCollapsed}
                            aria-controls={`quake-bucket-${bucket.id}`}
                            onClick={() =>
                              setCollapsedAgeBuckets((prev) => ({
                                ...prev,
                                [stateKey]: !prev[stateKey],
                              }))
                            }
                            className="w-full flex items-center gap-2 pt-0.5 bg-transparent border-0 p-0 cursor-pointer group text-left"
                          >
                            <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-[#FBBF24] group-hover:text-[#FDE68A] whitespace-nowrap">
                              {isCollapsed ? (
                                <ChevronDown size={13} aria-hidden="true" />
                              ) : (
                                <ChevronUp size={13} aria-hidden="true" />
                              )}
                              <span>
                                {bucket.label} ({bucket.items.length})
                              </span>
                            </span>
                            <span
                              className="h-px flex-1 bg-[#2c3e66] group-hover:bg-[#FBBF24]/50 transition-colors"
                              aria-hidden="true"
                            />
                            <span className="text-[10px] font-semibold text-slate-400 group-hover:text-slate-200 whitespace-nowrap">
                              {isCollapsed ? 'Show' : 'Hide'}
                            </span>
                          </button>
                          {!isCollapsed && (
                            <ul
                              id={`quake-bucket-${bucket.id}`}
                              className="space-y-2"
                              role="list"
                            >
                              {bucket.items.map(renderSignalCard)}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {hiddenEarthquakeCount > 0 && quakeAreaFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() =>
                      setQuakeAreaFilter(quakeAreaFilter === 'WA_ONLY' ? 'PNW_PRIORITY' : 'ALL')
                    }
                    className="w-full py-1.5 px-3 rounded-lg bg-[#0d182e] hover:bg-[#162544] border border-[#273b61] text-xs font-bold text-slate-300 hover:text-[#FBBF24] cursor-pointer transition-colors"
                  >
                    Show {hiddenEarthquakeCount} outside{' '}
                    {quakeAreaFilter === 'WA_ONLY' ? 'WA (switch to PNW)' : 'PNW (switch to All)'}
                  </button>
                )}
              </section>

              {/* RIGHT COLUMN: WEATHER ALERTS & WILDFIRE */}
              <section
                aria-labelledby="weather-column-heading"
                className="rounded-xl bg-[#0b0f19]/80 border border-[#243454] p-3 space-y-3 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#243454]">
                  <h3
                    id="weather-column-heading"
                    className="text-xs font-extrabold uppercase tracking-wider text-sky-300 inline-flex items-center gap-1.5"
                  >
                    <CloudRain size={14} aria-hidden="true" />
                    <span>Weather Alerts ({visibleWeatherSignals.length})</span>
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label="Filter weather alerts by region"
                      value={weatherAreaFilter}
                      onChange={(e) => setWeatherAreaFilter(e.target.value as FeedAreaFilter)}
                      className="eoc-input py-1 px-2 text-xs font-bold w-auto"
                    >
                      <option value="WA_ONLY">WA Only</option>
                      <option value="PNW_PRIORITY">PNW (WA/OR/ID)</option>
                      <option value="ALL">All Alerts</option>
                    </select>
                    <select
                      aria-label="Sort weather alerts"
                      value={weatherSort}
                      onChange={(e) => setWeatherSort(e.target.value as ColumnSortMode)}
                      className="eoc-input py-1 px-2 text-xs font-bold w-auto"
                    >
                      <option value="SEVERITY">Severity</option>
                      <option value="DISTANCE">Distance</option>
                      <option value="NEWEST">Newest</option>
                    </select>
                  </div>
                </div>

                {visibleWeatherSignals.length === 0 ? (
                  <p className="text-xs text-slate-300 p-3 rounded-lg bg-[#0d182e] border border-[#273b61]">
                    No weather alerts match{' '}
                    <strong>
                      {weatherAreaFilter === 'WA_ONLY'
                        ? 'WA Only'
                        : weatherAreaFilter === 'PNW_PRIORITY'
                          ? 'PNW'
                          : 'All'}
                    </strong>
                    {maxDistanceMiles > 0 ? ` within ${maxDistanceMiles} mi` : ''}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {groupIncomingSignalsByAge(visibleWeatherSignals).map((bucket) => {
                      const stateKey = `weather:${bucket.id}`;
                      const isCollapsed = Boolean(collapsedAgeBuckets[stateKey]);
                      return (
                        <div key={bucket.id} className="space-y-2">
                          <button
                            type="button"
                            aria-expanded={!isCollapsed}
                            aria-controls={`weather-bucket-${bucket.id}`}
                            onClick={() =>
                              setCollapsedAgeBuckets((prev) => ({
                                ...prev,
                                [stateKey]: !prev[stateKey],
                              }))
                            }
                            className="w-full flex items-center gap-2 pt-0.5 bg-transparent border-0 p-0 cursor-pointer group text-left"
                          >
                            <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-sky-300 group-hover:text-sky-200 whitespace-nowrap">
                              {isCollapsed ? (
                                <ChevronDown size={13} aria-hidden="true" />
                              ) : (
                                <ChevronUp size={13} aria-hidden="true" />
                              )}
                              <span>
                                {bucket.label} ({bucket.items.length})
                              </span>
                            </span>
                            <span
                              className="h-px flex-1 bg-[#2c3e66] group-hover:bg-sky-400/50 transition-colors"
                              aria-hidden="true"
                            />
                            <span className="text-[10px] font-semibold text-slate-400 group-hover:text-slate-200 whitespace-nowrap">
                              {isCollapsed ? 'Show' : 'Hide'}
                            </span>
                          </button>
                          {!isCollapsed && (
                            <ul
                              id={`weather-bucket-${bucket.id}`}
                              className="space-y-2"
                              role="list"
                            >
                              {bucket.items.map(renderSignalCard)}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {hiddenWeatherCount > 0 && weatherAreaFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() =>
                      setWeatherAreaFilter(weatherAreaFilter === 'WA_ONLY' ? 'PNW_PRIORITY' : 'ALL')
                    }
                    className="w-full py-1.5 px-3 rounded-lg bg-[#0d182e] hover:bg-[#162544] border border-[#273b61] text-xs font-bold text-slate-300 hover:text-[#FBBF24] cursor-pointer transition-colors"
                  >
                    Show {hiddenWeatherCount} outside{' '}
                    {weatherAreaFilter === 'WA_ONLY' ? 'WA (switch to PNW)' : 'PNW (switch to All)'}
                  </button>
                )}
              </section>

              {filteredArchiveSignals.length > 0 && (
                <div className="lg:col-span-2 xl:col-span-1 space-y-2">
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

          {filter === 'GMAIL_INTAKE' && filteredArchiveSignals.length > 0 && (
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

      <WatchOfficerDashboardModal
        isOpen={showSnapshotDashboard}
        onClose={() => setShowSnapshotDashboard(false)}
        incomingSignals={incomingAlertSignals}
        earthquakeSignals={allEarthquakeSignals}
        weatherSignals={allWeatherSignals}
        acknowledgedIds={acknowledgedSignalIds}
        onJumpToEmails={(senderFilter = 'ALL') => {
          setIncomingSenderFilter(senderFilter);
          setShowIncomingSection(true);
          jumpToSection('incoming-alerts-heading');
        }}
        onJumpToEarthquakes={(area) => {
          setFilter('ALL');
          if (area) setQuakeAreaFilter(area);
          jumpToSection('earthquakes-column-heading');
        }}
        onJumpToWeather={() => {
          setFilter('ALL');
          jumpToSection('weather-column-heading');
        }}
      />
    </section>
  );
};
