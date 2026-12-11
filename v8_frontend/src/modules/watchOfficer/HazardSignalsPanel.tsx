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
  Archive,
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import type { HazardSignal, HazardSource } from './types';
import {
  parseCalendarMeetSignalDraft,
  parseGmailSignalDraft,
  parseGoogleChatSignalDraft,
} from '../escalation/workspacePayloads';
import { buildNwsWebAlertUrl } from '../GisModule/utils/hazardLayers';
import { useGoogleWorkspaceConfig } from '../../services/googleWorkspace/workspaceConfigStore';
import { fetchGmailSignalsOnDemand } from '../../services/googleWorkspace/workspaceConnectorClient';
import {
  dedupeSignals,
  evaluateSignalTriage,
  mergeSignalsInPlace,
  normalizePagerTier,
  selectPrioritizedNwsAlerts,
  selectPrioritizedUsgsQuakes,
  sortEvaluatedSignals,
  useTriageSettings,
  type EvaluatedSignal,
  type PagerTier,
  type SignalSeverityTier,
  type SignalSortMode,
} from './signalTriageEngine';

interface HazardSignalsPanelProps {
  addedReportSignalIds?: string[];
  onLogSignal: (signal: HazardSignal) => void;
  onPullIntoReport: (signal: HazardSignal, targetType?: 'SPOT_REPORT' | 'INCIDENT_REPORT') => void;
  onPromoteToAdvisory: (signal: HazardSignal) => void;
}

const SOURCE_LABELS: Record<HazardSource, string> = {
  USGS: 'USGS Seismic',
  NWS_NOAA: 'NWS / NOAA',
  NIFC_WILDFIRE: 'NIFC Wildfire',
  GMAIL_INTAKE: 'Gmail',
  GOOGLE_CHAT: 'Google Chat',
  CALENDAR_MEET: 'Calendar / Meet',
  MANUAL_WATCH: 'Manual Watch',
};

async function fetchPublicHazardSignals(): Promise<{ signals: HazardSignal[]; warnings: string[] }> {
  const signals: HazardSignal[] = [];
  const warnings: string[] = [];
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
    const prioritizedQuakes = selectPrioritizedUsgsQuakes(data.features || [], 24);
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

  return { signals, warnings };
}

export const HazardSignalsPanel: React.FC<HazardSignalsPanelProps> = ({
  addedReportSignalIds = [],
  onLogSignal,
  onPullIntoReport,
  onPromoteToAdvisory,
}) => {
  const { config: gwsConfig } = useGoogleWorkspaceConfig();
  const { settings: triageSettings, updateSettings: updateTriageSettings } = useTriageSettings();
  const [signals, setSignals] = useState<HazardSignal[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [filter, setFilter] = useState<'ALL' | HazardSource>('ALL');
  const [sortMode, setSortMode] = useState<SignalSortMode>('PRIORITY');
  const [loading, setLoading] = useState(false);
  const [intakeDrawer, setIntakeDrawer] = useState<'NONE' | 'GMAIL' | 'CHAT' | 'CALENDAR' | 'MANUAL'>('NONE');
  const [manualTitle, setManualTitle] = useState('');
  const [manualSummary, setManualSummary] = useState('');
  const [gmailSubject, setGmailSubject] = useState('');
  const [gmailSender, setGmailSender] = useState('');
  const [gmailLocation, setGmailLocation] = useState('');
  const [gmailBody, setGmailBody] = useState('');
  const [gmailCorroborated, setGmailCorroborated] = useState(!gwsConfig.gmailDefaultUnconfirmed);
  const [gmailFetching, setGmailFetching] = useState(false);
  const [chatSender, setChatSender] = useState('');
  const [chatBody, setChatBody] = useState('');
  const [calTitle, setCalTitle] = useState('');
  const [calOrganizer, setCalOrganizer] = useState('');
  const [calStart, setCalStart] = useState(() => new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16));
  const [calMeetUrl, setCalMeetUrl] = useState(gwsConfig.defaultMeetUrl);
  const [calNotes, setCalNotes] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [expandedSignalIds, setExpandedSignalIds] = useState<Record<string, boolean>>({});
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [showFilteredArchive, setShowFilteredArchive] = useState(false);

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

  const refreshFeeds = async () => {
    setLoading(true);
    setActionMsg('');
    try {
      const result = await fetchPublicHazardSignals();
      setSignals((prev) => {
        const localOnes = prev.filter((s) =>
          s.source === 'MANUAL_WATCH' ||
          s.source === 'GMAIL_INTAKE' ||
          s.source === 'GOOGLE_CHAT' ||
          s.source === 'CALENDAR_MEET'
        );
        const existingPublic = prev.filter((s) =>
          s.source === 'USGS' || s.source === 'NWS_NOAA' || s.source === 'NIFC_WILDFIRE'
        );
        const mergedPublic = mergeSignalsInPlace(existingPublic, result.signals);
        return dedupeSignals([...localOnes, ...mergedPublic]);
      });
      setWarnings(result.warnings);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshFeeds();
  }, []);

  const handleFetchGmailQueue = async () => {
    setGmailFetching(true);
    try {
      const res = await fetchGmailSignalsOnDemand(gwsConfig);
      if (res.messages.length > 0) {
        const parsed = res.messages.map((m) =>
          parseGmailSignalDraft(m.subject, m.sender, m.body, {
            timestampIso: m.receivedAt,
            corroborated: !gwsConfig.gmailDefaultUnconfirmed,
          })
        );
        setSignals((prev) => [...parsed, ...prev]);
      }
      setActionMsg(res.statusMessage);
    } finally {
      setGmailFetching(false);
    }
  };

  const handleTriageGmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailSubject.trim() && !gmailBody.trim()) return;
    const triaged = parseGmailSignalDraft(gmailSubject, gmailSender, gmailBody, {
      location: gmailLocation,
      corroborated: gmailCorroborated,
    });
    setSignals((prev) => [triaged, ...prev]);
    setGmailSubject('');
    setGmailSender('');
    setGmailLocation('');
    setGmailBody('');
    setGmailCorroborated(!gwsConfig.gmailDefaultUnconfirmed);
    setIntakeDrawer('NONE');
    setActionMsg(
      `Triaged Gmail signal "${triaged.title}" (${triaged.detectedAgency || 'EMAIL'}) — ready to log or promote.`
    );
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
      setActionMsg(`Promoted "${sig.title}" into your Spot Report draft.`);
    } else if (action === 'INCIDENT_REPORT') {
      onPullIntoReport(sig, 'INCIDENT_REPORT');
      setActionMsg(`Promoted "${sig.title}" into your Incident Report draft.`);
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

  const pagerBadgeClasses = (tier: PagerTier): string => {
    if (tier === 'red') return 'bg-red-700 text-white border-red-400';
    if (tier === 'orange') return 'bg-orange-700 text-white border-orange-300';
    if (tier === 'yellow') return 'bg-amber-400 text-[#05070a] border-amber-200';
    return 'bg-emerald-800 text-emerald-50 border-emerald-400';
  };

  const severityBadgeClasses = (tier: SignalSeverityTier): { label: string; className: string } => {
    if (tier === 'RED') {
      return { label: 'CRITICAL', className: 'bg-[#DC2626] text-white' };
    }
    if (tier === 'ORANGE') {
      return { label: 'HIGH', className: 'bg-[#EA580C] text-white' };
    }
    if (tier === 'YELLOW') {
      return { label: 'MODERATE', className: 'bg-[#CA8A04] text-[#05070a]' };
    }
    return { label: 'LOW', className: 'bg-[#475569] text-slate-100' };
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
    const tierCardClass =
      tier === 'RED'
        ? 'cem-signal-card--red'
        : tier === 'ORANGE'
          ? 'cem-signal-card--orange'
          : tier === 'YELLOW'
            ? 'cem-signal-card--yellow'
            : 'cem-signal-card--neutral';
    const pulseClass =
      (hasTsunamiMessage || isImmediateLifeSafety) && triageSettings.lifeSafetyPulseEnabled
        ? 'cem-life-safety-pulse'
        : '';
    const isExpanded = Boolean(expandedSignalIds[sig.id]);
    const isMenuOpen = openActionMenuId === sig.id;
    const isAddedToReport = addedIdSet.has(sig.id);
    const detailsId = `signal-details-${sig.id}`;
    const hasAdditionalInfo = Boolean(sig.summary) || flags.length > 0;
    const hasCriticalFlag = flags.some((f) => f.tone === 'red' || f.tone === 'orange');
    const severityBadge = severityBadgeClasses(tier);
    const tsunamiLink = sig.tsunamiUrl || (hasTsunamiMessage ? 'https://www.tsunami.gov/' : null);
    const pagerLink =
      sig.pagerUrl || (pagerTier && sig.url ? `${sig.url.replace(/\/$/, '')}/pager` : null);
    const usgsEventLink = sig.source === 'USGS' && sig.url ? sig.url : null;
    const sourceLink = sig.sourceUrl || sig.url || null;

    return (
      <li
        key={sig.id}
        className={`cem-signal-card ${tierCardClass} ${pulseClass} px-3 py-2.5 space-y-1.5`}
      >
        {/* Primary Line (Top): HAZARD IN ALL CAPS + Severity & Jurisdiction/Flag Badges */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <span className="mt-0.5 shrink-0">
              {hasTsunamiMessage ? (
                <Waves size={16} className="text-cyan-300" aria-hidden="true" />
              ) : (
                renderTierIcon(tier)
              )}
            </span>
            <h3 className="text-sm font-black uppercase tracking-wide text-[#f8fafc] leading-snug break-words min-w-0">
              {sig.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0">
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${severityBadge.className}`}
            >
              {severityBadge.label}
            </span>

            {hasTsunamiMessage && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600 text-white border border-cyan-300/80 text-[10px] font-black uppercase tracking-wider">
                <Waves size={11} className="text-cyan-200 shrink-0" aria-hidden="true" />
                <span>TSUNAMI</span>
              </span>
            )}

            {pagerTier && (
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-black uppercase tracking-wider ${pagerBadgeClasses(
                  pagerTier
                )}`}
              >
                <Gauge size={11} className="shrink-0" aria-hidden="true" />
                <span>PAGER {pagerTier.toUpperCase()}</span>
              </span>
            )}

            {isLocalPugetSound ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FBBF24] text-[#05070a] text-[10px] font-black uppercase tracking-wider">
                <MapPin size={10} className="shrink-0" aria-hidden="true" />
                <span>PNW · PUGET SOUND</span>
              </span>
            ) : isPnwPriorityZone ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FBBF24] text-[#05070a] text-[10px] font-black uppercase tracking-wider">
                <MapPin size={10} className="shrink-0" aria-hidden="true" />
                <span>PNW PRIORITY</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Secondary Stamp (Source, Date/Time & Direct Link) + Compact Action/Reference Icons */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-300 font-semibold min-w-0">
            {sourceLink ? (
              <a
                href={sourceLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-200 hover:text-[#FBBF24] underline decoration-slate-500 underline-offset-2 transition-colors"
                title={`Open ${SOURCE_LABELS[sig.source]} source`}
              >
                {SOURCE_LABELS[sig.source]}
              </a>
            ) : (
              <span className="text-slate-200">{SOURCE_LABELS[sig.source]}</span>
            )}
            <span aria-hidden="true" className="text-slate-500">·</span>
            <time dateTime={sig.timestamp} className="text-slate-300">
              {new Date(sig.timestamp).toLocaleString()}
            </time>
            {isPnwPriorityZone && item.seismicRegionGroup && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="text-[#FBBF24] font-bold">
                  {inWashingtonState
                    ? 'WA State'
                    : distanceToWaBorderMiles !== null
                      ? `${distanceToWaBorderMiles} mi from WA border`
                      : '≤ 75 mi WA border'}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 shrink-0">
            {/* Add to Report / Promote Menu (shows clear Added state when already in report) */}
            <div className="relative" data-signal-action-menu>
              <button
                type="button"
                onClick={() => setOpenActionMenuId((prev) => (prev === sig.id ? null : sig.id))}
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                aria-label={
                  isAddedToReport
                    ? `Added to report — open report or log actions for ${sig.title}`
                    : `Add to report or log action for ${sig.title}`
                }
                title={isAddedToReport ? 'Added to Report (click for more actions)' : 'Add to Report / Log Action'}
                className={`inline-flex items-center justify-center gap-1 rounded-lg border-0 cursor-pointer transition-colors ${
                  isAddedToReport
                    ? 'px-2 py-1 bg-emerald-900/90 text-emerald-100 hover:bg-emerald-800 text-[11px] font-extrabold'
                    : isMenuOpen
                      ? 'p-1.5 bg-[#FBBF24]/20 text-[#FCD34D]'
                      : 'p-1.5 bg-transparent text-[#FBBF24] hover:bg-[#FBBF24]/15 hover:text-[#FCD34D]'
                }`}
              >
                {isAddedToReport ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    <span>Added</span>
                  </>
                ) : (
                  <FilePlus2 size={18} aria-hidden="true" />
                )}
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  aria-label={`Actions for ${sig.title}`}
                  className="absolute right-0 mt-1 w-56 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/60 shadow-2xl py-1 z-30"
                >
                  {[
                    { value: 'SPOT_REPORT', label: 'Add to Spot Report' },
                    { value: 'INCIDENT_REPORT', label: 'Add to Incident Report' },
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
                </div>
              )}
            </div>

            {/* Tsunami Message Link */}
            {tsunamiLink && (
              <a
                href={tsunamiLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open tsunami message for ${sig.title}`}
                title="Open Tsunami Message / Bulletin"
                className="inline-flex items-center justify-center p-1.5 rounded-lg border-0 bg-transparent text-cyan-300 hover:text-cyan-100 hover:bg-cyan-500/20 transition-colors"
              >
                <Waves size={18} aria-hidden="true" />
              </a>
            )}

            {/* PAGER Report Link */}
            {pagerLink && (
              <a
                href={pagerLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open USGS PAGER report (${pagerTier || 'impact'}) for ${sig.title}`}
                title={`Open USGS PAGER Report${pagerTier ? ` (${pagerTier.toUpperCase()})` : ''}`}
                className="inline-flex items-center justify-center p-1.5 rounded-lg border-0 bg-transparent text-amber-300 hover:text-[#FBBF24] hover:bg-amber-500/20 transition-colors"
              >
                <Gauge size={18} aria-hidden="true" />
              </a>
            )}

            {/* USGS Event Page Link */}
            {usgsEventLink && (
              <a
                href={usgsEventLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open USGS event page for ${sig.title}`}
                title="Open USGS Event Page"
                className="inline-flex items-center justify-center p-1.5 rounded-lg border-0 bg-transparent text-sky-300 hover:text-sky-100 hover:bg-sky-500/20 transition-colors"
              >
                <Activity size={18} aria-hidden="true" />
              </a>
            )}

            {/* Originating Source Link */}
            {sourceLink && (
              <a
                href={sourceLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open originating source for ${sig.title}`}
                title={`Open ${SOURCE_LABELS[sig.source]} Source`}
                className="inline-flex items-center justify-center p-1.5 rounded-lg border-0 bg-transparent text-slate-200 hover:text-[#FBBF24] hover:bg-white/10 transition-colors"
              >
                <ExternalLink size={17} aria-hidden="true" />
              </a>
            )}

            {/* Show / Hide Additional Details */}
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
                title={isExpanded ? 'Hide additional information' : 'Show additional information'}
                className={`relative inline-flex items-center justify-center p-1.5 rounded-lg border-0 cursor-pointer transition-colors ${
                  isExpanded
                    ? 'bg-white/15 text-[#FBBF24]'
                    : 'bg-transparent text-slate-200 hover:text-[#FBBF24] hover:bg-white/10'
                }`}
              >
                {isExpanded ? (
                  <ChevronUp size={18} aria-hidden="true" />
                ) : (
                  <ChevronDown size={18} aria-hidden="true" />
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
          text="PNW Priority Zone covers Washington State plus a 75-mile buffer along WA's OR, ID, and BC borders. PNW brackets: M2.0–3.5 Moderate (Yellow), M3.6–3.9 High (Orange), >= M4.0 Critical (Red). Tsunami messages and PAGER Orange/Red elevate to Critical; PAGER Yellow elevates to High; offshore/international quakes <= M6.0 without Tsunami or elevated PAGER route to Filtered Archive."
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
              setIntakeDrawer(e.target.value as 'NONE' | 'GMAIL' | 'CHAT' | 'CALENDAR' | 'MANUAL')
            }
            className="eoc-input adaptive-control text-sm font-bold"
          >
            <option value="NONE">Choose intake channel...</option>
            <option value="GMAIL">Gmail Alert / Agency Email</option>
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
              ['USGS', 'NWS_NOAA', 'NIFC_WILDFIRE', 'GMAIL_INTAKE', 'GOOGLE_CHAT', 'CALENDAR_MEET', 'MANUAL_WATCH'] as const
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

      {/* Toggleable Client / Jurisdiction Vulnerability Review Flags & Life-Safety Pulse Control */}
      <div className="p-3 rounded-lg bg-[#0b0f19] border border-[#243454] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-slate-100">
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

      {intakeDrawer === 'GMAIL' && (
        <form onSubmit={handleTriageGmail} className="p-3.5 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/40 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#FBBF24]">
              Gmail Signal Intake — USGS, NWS/NOAA, PDC, CISA &amp; Field Emails
            </div>
            <button
              type="button"
              disabled={gmailFetching}
              onClick={handleFetchGmailQueue}
              className="eoc-button adaptive-control px-2.5 py-1 text-xs"
            >
              <RefreshCw size={13} className={gmailFetching ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{gmailFetching ? 'Syncing...' : 'Pull Gmail Queue (On-Demand)'}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input aria-label="Email subject" required value={gmailSubject} onChange={(e) => setGmailSubject(e.target.value)} placeholder="Subject (e.g., USGS M4.8 / CISA / Outage)" className="eoc-input adaptive-control text-xs" />
            <input aria-label="Email sender" value={gmailSender} onChange={(e) => setGmailSender(e.target.value)} placeholder="Sender (e.g., alerts@usgs.gov / pud.org)" className="eoc-input adaptive-control text-xs" />
            <input aria-label="Location or ZIP" value={gmailLocation} onChange={(e) => setGmailLocation(e.target.value)} placeholder="Where / ZIP (e.g., 98026 Edmonds)" className="eoc-input adaptive-control text-xs" />
          </div>
          <textarea aria-label="Email summary body" required rows={2} value={gmailBody} onChange={(e) => setGmailBody(e.target.value)} placeholder="Paste key alert details (what happened, impacts, agency source)..." className="eoc-input text-xs" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={gmailCorroborated}
                onChange={(e) => setGmailCorroborated(e.target.checked)}
                className="h-4 w-4 accent-[#FBBF24]"
              />
              <span>Corroborated fact (unchecked tags as [UNCONFIRMED])</span>
            </label>
            <button type="submit" className="eoc-button-primary adaptive-control text-xs">
              Add Gmail Signal to Triage Queue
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
        <p className="text-sm text-slate-200 p-4 rounded-lg bg-[#0d182e] border border-[#273b61]">
          {loading ? 'Loading hazard feeds...' : 'No active signals match this filter. Click Refresh or add a signal above.'}
        </p>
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
