import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PlusCircle,
  Trash2,
  Pencil,
  Check,
  X,
  Link2,
  Copy,
  Download,
  CheckCircle2,
  Eye,
  Send,
  Mail,
  Bell,
  Layers,
  Building2,
  BadgeCheck,
  Sparkles,
  AlertTriangle,
  CircleDashed,
  CloudSun,
  RefreshCw,
  Columns2,
  Edit3,
  Printer,
  ChevronLeft,
  ChevronRight,
  FileText,
  Save,
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import { WorkflowCoachStrip } from '../../components/ui/WorkflowCoachStrip';
import { useClientBranding } from '../../config/clientBrandingStore';
import { useActivation } from '../../context/ActivationContext';
import { useLocalLedger } from '../../db/useLocalLedger';
import { dataBus } from '../../services/DataBus';
import type { ICSResource } from '../ResourcesManager';
import type { FemaLifelineEntry } from '../sitrep/types/ExecutiveSitRepPayload';
import {
  createIconDrivenDefaultLifelines,
  type LifelineIconAssetMap,
} from './femaLifelinesModel';
import { loadPersistedWatchSignals } from './gmailSignalsStore';
import {
  buildDsarReadinessSummary,
  evaluateDsarCompleteness,
  fetchLiveDsarWeatherOutlook,
  type FacilityReadinessInput,
} from './dsarReadinessModel';
import { subscribeEocBroadcast } from '../GisModule/utils/eocBroadcastChannel';
import {
  createFallbackSevenDayForecast,
  fetchSevenDayForecastFromNws,
  lookupLocalCityOrZip,
  type SevenDayForecastState,
} from './sevenDayForecastModel';
import { ReportLifelinesAndForecastSection } from './ReportLifelinesAndForecastSection';
import { ReportProcedureChecklistDrawer } from './ReportProcedureChecklistDrawer';
import { ReportPhotoAttachmentsSection } from './ReportPhotoAttachmentsSection';
import {
  createProcedureChecklistState,
  PROCEDURE_CHECKLIST_PRESETS,
  type ChecklistPresetId,
  type ReportProcedureChecklistState,
} from './reportProcedureChecklistModel';
import type { ReportPhotoAttachment } from './reportAttachmentsModel';
import {
  replaceWatchReportDraftEntries,
  splitEntryTextAndUrl,
} from './watchReportDraftStore';
import {
  clearWorkingReportDraft,
  createUpdateDraftFromPublished,
  deleteSavedReportDraft,
  loadWorkingReportDraft,
  publishReportSnapshot,
  saveWorkingReportDraft,
  upsertSavedReportDraft,
  useWatchReportArchive,
  type PersistedReportSnapshot,
} from './watchReportPersistenceStore';
import { ReportDraftsAndArchiveDrawer } from './ReportDraftsAndArchiveDrawer';
import { JurisdictionEocStatusBoard } from './JurisdictionEocStatusBoard';
import { useJurisdictionEocStatus } from './jurisdictionEocStatusStore';
import { requestSignalMapFlyTo } from './signalMapTarget';
import watchReportTemplateHtml from './templates/watch-report.html?raw';
import {
  buildLockedGoogleDocCopyWorkflow,
  dispatchGoogleWorkspaceAction,
} from '../../services/googleWorkspace/workspaceConnectorClient';
import {
  WATCH_REPORT_LABELS,
  type WatchReportEntry,
  type WatchReportType,
} from './types';
import {
  buildWatchReportGoogleDocTokens,
  createDefaultMapAttachment,
  deduplicateTitleDateStamp,
  DEFAULT_REPORT_TIME_ZONE,
  extractAssembledTitleSubject,
  formatIncidentIdentifier,
  formatReportDateTime24h,
  REPORT_TIME_ZONE_OPTIONS,
  REPORT_URGENCY_GROUPS,
  REPORT_URGENCY_TAGS,
  resolveDefaultReportHazardTitle,
  type Ics201BriefingHeader,
} from './ics201ReportModel';
import {
  findPugetSoundJurisdictionById,
  matchPugetSoundJurisdiction,
  PUGET_SOUND_JURISDICTION_GROUPS,
} from './pugetSoundJurisdictions';
import { useWatchReportMapDraft } from './reportMapAttachmentStore';
import {
  buildCombinationReportPackage,
  buildFormattedEmailReport,
  buildPaginatedPdfPrintReport,
  buildPdfPrintReportHtml,
  buildSingleParagraphExecutiveSummary,
  buildWebAppPushPayload,
  createDefaultReportSchemaData,
  formatSpotSequenceBadge,
  resolveCleanReportSubject,
  type ReportOutputFormat,
  type ReportTypeSchemaData,
  type WatchReportPackageInput,
} from './reportOutputTemplates';
import { ReportTypeSchemaFields } from './ReportTypeSchemaFields';
import { OptionalMapAttachmentEditor } from './OptionalMapAttachmentEditor';
import {
  applyAutoPopulatedDraftToSchema,
  evaluateReportWorkflowCoaching,
  type AutoPopulatedReportDraft,
  type ReportRecordProvenance,
} from './reportAutoPopulate';

interface WatchReportsPanelProps {
  reportType: WatchReportType;
  onChangeReportType: (type: WatchReportType) => void;
  missionName: string;
  missionNumber: string;
  isExerciseMode: boolean;
  preparedBy: string;
  entries: WatchReportEntry[];
  pendingAutoDraft?: AutoPopulatedReportDraft | null;
  onConsumeAutoDraft?: () => void;
  onAddManualEntry: (text: string, source: string, verified: boolean) => void;
  onUpdateEntry: (id: string, text: string) => void;
  onVerifyEntry?: (id: string) => void;
  onRemoveEntry: (id: string) => void;
  onPullWatchLogs: () => number;
  onProduceReport: (title: string, opPeriod: string, summaryNotes: string) => void;
  lifelineIconAssets?: LifelineIconAssetMap;
}

export const WatchReportsPanel: React.FC<WatchReportsPanelProps> = ({
  reportType,
  onChangeReportType,
  missionName,
  missionNumber,
  isExerciseMode,
  preparedBy,
  entries,
  pendingAutoDraft = null,
  onConsumeAutoDraft,
  onAddManualEntry,
  onUpdateEntry,
  onVerifyEntry,
  onRemoveEntry,
  onPullWatchLogs,
  onProduceReport,
  lifelineIconAssets,
}) => {
  const meta = WATCH_REPORT_LABELS[reportType];
  const isIcs201Style = reportType !== 'DAILY_SA_REPORT';
  const { resolved: activeBranding } = useClientBranding();
  const { levelMeta } = useActivation();
  const ledgerSnapshot = useLocalLedger();
  const {
    state: eocStatusState,
    updateJurisdiction: updateJurisdictionStatus,
    updateAwc: updateSeocAwc,
  } = useJurisdictionEocStatus();
  const [isRefreshingDsarWeather, setIsRefreshingDsarWeather] = useState(false);

  const reportTypeButtons: Array<{
    type: WatchReportType;
    abbr: string;
    fullName: string;
  }> = [
    { type: 'SPOT_REPORT', abbr: 'SR', fullName: 'SPOT REPORT (SR)' },
    { type: 'INCIDENT_REPORT', abbr: 'IR', fullName: 'INCIDENT REPORT (IR)' },
    {
      type: 'DAILY_SA_REPORT',
      abbr: 'DSAR',
      fullName: 'DAILY SITUATIONAL AWARENESS REPORT (DSAR)',
    },
    {
      type: 'INITIAL_OPERATING_REPORT',
      abbr: 'IOR',
      fullName: 'INITIAL OPERATING REPORT (IOR)',
    },
  ];

  const exerciseFlag: 0 | 1 = isExerciseMode ? 1 : 0;
  const initialDraftRef = useRef<PersistedReportSnapshot | null | undefined>(undefined);
  if (initialDraftRef.current === undefined) {
    initialDraftRef.current = loadWorkingReportDraft(exerciseFlag);
  }
  const initialDraft = initialDraftRef.current;

  const { savedDrafts, publishedReports } = useWatchReportArchive(exerciseFlag);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(() =>
    initialDraft?.snapshotId?.startsWith('draft-') ? initialDraft.snapshotId : null
  );
  const [lastAutoSavedIso, setLastAutoSavedIso] = useState<string | null>(
    () => initialDraft?.savedAtIso ?? null
  );

  const [reportDateTime, setReportDateTime] = useState(
    () => initialDraft?.reportDateTime || new Date().toISOString()
  );
  const [reportTimeZone, setReportTimeZone] = useState<string>(
    () => initialDraft?.reportTimeZone || DEFAULT_REPORT_TIME_ZONE
  );
  const [urgencyTag, setUrgencyTag] = useState<string>(
    () => initialDraft?.urgencyTag || 'INFORMATION ONLY'
  );
  const [title, setTitle] = useState(
    () => initialDraft?.title || resolveDefaultReportHazardTitle(missionName, reportType, entries)
  );
  const [hasCustomTitle, setHasCustomTitle] = useState<boolean>(
    () => Boolean(initialDraft?.hasCustomTitle)
  );
  const [hazardLabel, setHazardLabel] = useState<string>(
    () =>
      initialDraft?.hazardLabel ||
      resolveDefaultReportHazardTitle(missionName, reportType, entries)
  );
  const [hasCustomHazardLabel, setHasCustomHazardLabel] = useState<boolean>(
    () => Boolean(initialDraft?.hasCustomHazardLabel)
  );
  const [updateNumber, setUpdateNumber] = useState<number>(() => initialDraft?.updateNumber ?? 0);
  const [hasManualReportId, setHasManualReportId] = useState<boolean>(
    () => Boolean(initialDraft?.hasManualReportId)
  );
  const [reportId, setReportId] = useState(
    () =>
      initialDraft?.reportId ||
      formatIncidentIdentifier({
        hazard: resolveDefaultReportHazardTitle(missionName, reportType, entries),
        dateTimeIso: new Date(),
        timeZone: DEFAULT_REPORT_TIME_ZONE,
        updateNumber: 0,
      })
  );
  const prevReportTypeRef = useRef<WatchReportType>(reportType);

  // Sync saved working draft's reportType on initial mount (unless an incoming auto-draft overrides it)
  useEffect(() => {
    if (!pendingAutoDraft && initialDraft?.reportType && initialDraft.reportType !== reportType) {
      prevReportTypeRef.current = initialDraft.reportType;
      onChangeReportType(initialDraft.reportType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (prevReportTypeRef.current !== reportType) {
      prevReportTypeRef.current = reportType;
    }
  }, [reportType]);

  // Keep default title & hazard token synced with active hazard/entries/reportType (never showing "Cascadia Watch Center")
  useEffect(() => {
    if (hasCustomTitle) return;
    const resolved = resolveDefaultReportHazardTitle(missionName, reportType, entries);
    setTitle(resolved);
    if (!hasCustomHazardLabel) {
      setHazardLabel(resolved);
    }
  }, [missionName, reportType, entries, hasCustomTitle, hasCustomHazardLabel]);

  // Keep Report ID auto-formatted as {hazard}-{HHMM}{TZ}-{YYYYMMDD}[-UPD#] until manually overridden
  useEffect(() => {
    if (hasManualReportId) return;
    const effectiveHazard =
      (
        hasCustomHazardLabel
          ? hazardLabel
          : title || hazardLabel || resolveDefaultReportHazardTitle(missionName, reportType, entries)
      ).trim() || WATCH_REPORT_LABELS[reportType].abbr;
    setReportId(
      formatIncidentIdentifier({
        hazard: effectiveHazard,
        dateTimeIso: reportDateTime,
        timeZone: reportTimeZone,
        updateNumber,
      })
    );
  }, [
    hazardLabel,
    hasCustomHazardLabel,
    title,
    missionName,
    reportType,
    entries,
    reportDateTime,
    reportTimeZone,
    updateNumber,
    hasManualReportId,
  ]);
  const opPeriod = 'OP-1';
  const [executiveSummary, setExecutiveSummary] = useState<string>(
    () => initialDraft?.executiveSummary ?? ''
  );
  const [executiveSummarySource, setExecutiveSummarySource] = useState<string>(
    () => initialDraft?.executiveSummarySource ?? ''
  );
  const [locationArea, setLocationArea] = useState(
    () => initialDraft?.locationArea || 'Edmonds / South Snohomish County (98026)'
  );
  const [schemaData, setSchemaData] = useState<ReportTypeSchemaData>(
    () => initialDraft?.schemaData ?? createDefaultReportSchemaData(levelMeta.title)
  );
  const [factsVerified, setFactsVerified] = useState(true);
  const [recordProvenance, setRecordProvenance] = useState<ReportRecordProvenance>('Human-Verified');
  const [autoDraftSourceNote, setAutoDraftSourceNote] = useState<string | null>(null);
  const [mapAttachment, setMapAttachment] = useWatchReportMapDraft(exerciseFlag);
  const [previewLayoutMode, setPreviewLayoutMode] = useState<'SPLIT' | 'EDIT' | 'PREVIEW'>('SPLIT');
  const [femaLifelines, setFemaLifelines] = useState<FemaLifelineEntry[]>(
    () => initialDraft?.femaLifelines ?? createIconDrivenDefaultLifelines()
  );
  const [includeLifelines, setIncludeLifelines] = useState<boolean>(
    () => initialDraft?.includeLifelines ?? true
  );
  const modeBucket: 'LIVE' | 'EXERCISE' = isExerciseMode ? 'EXERCISE' : 'LIVE';
  const [checklistsByMode, setChecklistsByMode] = useState<
    Record<'LIVE' | 'EXERCISE', ReportProcedureChecklistState>
  >(() => ({
    LIVE:
      !isExerciseMode && initialDraft?.procedureChecklist
        ? initialDraft.procedureChecklist
        : createProcedureChecklistState('ROUTINE_WATCH', false),
    EXERCISE:
      isExerciseMode && initialDraft?.procedureChecklist
        ? initialDraft.procedureChecklist
        : createProcedureChecklistState('ROUTINE_WATCH', false),
  }));
  const [photosByMode, setPhotosByMode] = useState<
    Record<'LIVE' | 'EXERCISE', ReportPhotoAttachment[]>
  >(() => ({
    LIVE: !isExerciseMode && initialDraft?.photoAttachments ? initialDraft.photoAttachments : [],
    EXERCISE:
      isExerciseMode && initialDraft?.photoAttachments ? initialDraft.photoAttachments : [],
  }));
  const [expandedLongEntryIds, setExpandedLongEntryIds] = useState<Record<string, boolean>>({});
  const procedureChecklist = checklistsByMode[modeBucket];
  const photoAttachments = photosByMode[modeBucket];

  const handleChangeProcedureChecklist = (next: ReportProcedureChecklistState) => {
    setChecklistsByMode((prev) => ({ ...prev, [modeBucket]: next }));
  };

  const handleChangePhotoAttachments = (next: ReportPhotoAttachment[]) => {
    setPhotosByMode((prev) => ({ ...prev, [modeBucket]: next }));
  };

  const handleApplyChecklistPresetToReport = (presetId: ChecklistPresetId) => {
    const preset = PROCEDURE_CHECKLIST_PRESETS[presetId];
    if (!preset) return;

    setUrgencyTag(preset.recommendedUrgencyTag);
    if (presetId === 'RAPID_EARTHQUAKE') {
      setHazardLabel('Earthquake');
      setHasCustomHazardLabel(true);
      setHasManualReportId(false);
    } else if (presetId === 'SEVERE_WEATHER_SURGE') {
      setHazardLabel('Severe Weather');
      setHasCustomHazardLabel(true);
      setHasManualReportId(false);
    }
    setRecordProvenance('AI-Drafted');
    setFactsVerified(false);
    setHumanDocSignOff(false);
    setAutoDraftSourceNote(
      `Surge preset staged (${preset.name}) — review auto-populated context and confirm [UNCONFIRMED] items before release.`
    );

    if (presetId === 'RAPID_EARTHQUAKE') {
      setSchemaData((prev) => ({
        ...prev,
        spot: {
          ...prev.spot,
          briefingSummary:
            prev.spot.briefingSummary.trim() ||
            'No-notice seismic event reported. Verifying USGS magnitude, depth, PAGER alert, and NTWC tsunami status.',
          potentialActions:
            prev.spot.potentialActions.trim() ||
            'Account for personnel safety, inspect facility integrity, assess FEMA Community Lifelines, and initiate partner EOC check-ins.',
        },
        incident: {
          ...prev.incident,
          briefingSummary:
            prev.incident.briefingSummary.trim() ||
            'Rapid no-notice earthquake activation underway. Verifying local shaking impacts and critical infrastructure.',
          ics201InitialActions:
            prev.incident.ics201InitialActions.trim() ||
            'T+0–30 min surge protocol active: life-safety check, lifeline triage, and EOC Command & General Staff notification.',
        },
        ior: {
          ...prev.ior,
          activationLevelPosture: 'Level 2 — Partial / Rapid Seismic Activation (Verify with EOC Manager)',
          assignments:
            prev.ior.assignments.trim() ||
            'Verify USGS/NTWC seismic telemetry, complete facility safety sweep, triage all 8 FEMA Lifelines, and open ICS check-in.',
          safetyMessage:
            prev.ior.safetyMessage.trim() ||
            'Expect aftershocks. Avoid damaged structures, downed power lines, and coastal inundation zones until cleared.',
        },
      }));
    } else if (presetId === 'SEVERE_WEATHER_SURGE') {
      setSchemaData((prev) => ({
        ...prev,
        spot: {
          ...prev.spot,
          briefingSummary:
            prev.spot.briefingSummary.trim() ||
            'Active NWS severe weather / flood escalation. Confirming local warning windows and utility/corridor impacts.',
          potentialActions:
            prev.spot.potentialActions.trim() ||
            'Coordinate with public works, utilities, and human services on roadway closures, drainage, and shelter readiness.',
        },
      }));
    }

    setChecklistsByMode((prev) => ({
      ...prev,
      [modeBucket]: {
        ...prev[modeBucket],
        presetId,
        includeInReport: true,
      },
    }));
    setNotice(
      `Staged ${preset.shortName} activation posture (${preset.recommendedUrgencyTag}) without altering existing entries — marked AI-Drafted & [UNCONFIRMED] for your verification.`
    );
  };
  const [sevenDayForecast, setSevenDayForecast] = useState<SevenDayForecastState>(() =>
    createFallbackSevenDayForecast('Edmonds / South Snohomish County (98026)', isExerciseMode)
  );
  const [forecastLocationQuery, setForecastLocationQuery] = useState<string>(
    () => initialDraft?.forecastLocationQuery || 'Edmonds / South Snohomish County (98026)'
  );
  const [hasCustomForecastLocation, setHasCustomForecastLocation] = useState<boolean>(
    () => Boolean(initialDraft?.hasCustomForecastLocation)
  );
  const [includeForecast, setIncludeForecast] = useState<boolean>(
    () => initialDraft?.includeForecast ?? true
  );
  const [isRefreshingForecast, setIsRefreshingForecast] = useState(false);
  const lastCommittedForecastQueryRef = useRef<string>('Edmonds / South Snohomish County (98026)');
  const broadcastCoordsRef = useRef<{ label: string; lat: number; lon: number } | null>(null);
  const forecastRequestSeqRef = useRef<number>(0);

  const runForecastFetch = async (
    queryOverride?: string,
    explicitCoords?: { lat: number; lon: number }
  ) => {
    const seq = ++forecastRequestSeqRef.current;
    const effectiveQuery = (queryOverride ?? forecastLocationQuery).trim() || locationArea.trim();
    const matchedBroadcast =
      !explicitCoords &&
      broadcastCoordsRef.current &&
      broadcastCoordsRef.current.label.trim().toLowerCase() === effectiveQuery.toLowerCase()
        ? broadcastCoordsRef.current
        : null;

    setIsRefreshingForecast(true);
    try {
      const nextForecast = await fetchSevenDayForecastFromNws({
        locationQuery: effectiveQuery || undefined,
        lat: explicitCoords?.lat ?? matchedBroadcast?.lat,
        lon: explicitCoords?.lon ?? matchedBroadcast?.lon,
        isExerciseMode,
      });
      if (seq !== forecastRequestSeqRef.current) return;
      lastCommittedForecastQueryRef.current = effectiveQuery || nextForecast.locationLabel;
      setSevenDayForecast(nextForecast);
      setIncludeForecast(true);
      const alertDays = nextForecast.days.filter((d) => d.hasAlert).length;
      setNotice(
        nextForecast.isFallback
          ? `Loaded Local Fallback (not live NWS) 7-day outlook for ${nextForecast.locationLabel}.${
              nextForecast.fallbackReason ? ` ${nextForecast.fallbackReason}` : ''
            }`
          : `Loaded Live NWS 7-day forecast for ${nextForecast.locationLabel} — ${alertDays} day(s) with active weather alerts.`
      );
    } finally {
      if (seq === forecastRequestSeqRef.current) {
        setIsRefreshingForecast(false);
      }
    }
  };

  // Keep forecast input synced with report Location / Affected Area until operator enters a custom City/ZIP
  useEffect(() => {
    if (hasCustomForecastLocation) return;
    const trimmed = locationArea.trim();
    if (!trimmed) return;
    setForecastLocationQuery(trimmed);
    const localHit = lookupLocalCityOrZip(trimmed);
    setSevenDayForecast((current) =>
      current.isFallback
        ? createFallbackSevenDayForecast(
            localHit?.label || trimmed,
            isExerciseMode,
            new Date(current.fetchedAtIso),
            localHit ? { lat: localHit.lat, lon: localHit.lon } : { lat: current.lat, lon: current.lon },
            current.fallbackReason
          )
        : current
    );
  }, [locationArea, hasCustomForecastLocation, isExerciseMode]);

  // Listen for GIS / Watch Center fly-to locations via BroadcastChannel('cascadia_eoc') with clean unmount teardown
  useEffect(() => {
    const unsubscribe = subscribeEocBroadcast((msg) => {
      if (msg.type === 'SIGNAL_MAP_FLY_TO' && msg.target && !hasCustomForecastLocation) {
        const label = msg.target.locationLabel || msg.target.title;
        broadcastCoordsRef.current = {
          label,
          lat: msg.target.lat,
          lon: msg.target.lon,
        };
        setForecastLocationQuery(label);
        void runForecastFetch(label, { lat: msg.target.lat, lon: msg.target.lon });
      }
    });
    return () => unsubscribe();
  }, [hasCustomForecastLocation, isExerciseMode]);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const [previewFrameHeight, setPreviewFrameHeight] = useState<number>(640);
  const [activePreviewPage, setActivePreviewPage] = useState<number>(1);

  const syncPreviewIframeHeight = () => {
    const frame = previewIframeRef.current;
    if (!frame) return;
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      const bodyHeight = doc.body?.scrollHeight || 0;
      const docHeight = doc.documentElement?.scrollHeight || 0;
      const measured = Math.max(bodyHeight, docHeight);
      if (measured > 0) {
        setPreviewFrameHeight(Math.max(460, measured + 28));
      }
    } catch {
      // Preserve comfortable fallback height if iframe contentDocument is restricted
    }
  };

  useEffect(() => {
    const onResize = () => syncPreviewIframeHeight();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keep fallback forecast tagged appropriately when Exercise Mode toggles
  useEffect(() => {
    setSevenDayForecast((current) =>
      current.isFallback
        ? createFallbackSevenDayForecast(current.locationLabel, isExerciseMode, new Date(), {
            lat: current.lat,
            lon: current.lon,
          })
        : current
    );
  }, [isExerciseMode]);

  // Auto-populate report header & schema fields whenever a Watch Center hazard signal or watch log triggers a draft
  useEffect(() => {
    if (!pendingAutoDraft) return;
    const cleanHeadline = extractAssembledTitleSubject(
      pendingAutoDraft.formattedTitle,
      resolveDefaultReportHazardTitle(missionName, pendingAutoDraft.reportType, entries)
    );
    setTitle(cleanHeadline);
    setHasCustomTitle(true);
    setHazardLabel(cleanHeadline);
    setHasCustomHazardLabel(false);
    setHasManualReportId(false);
    setUrgencyTag(
      pendingAutoDraft.urgencyTag === 'ROUTINE / INFORMATIONAL'
        ? 'INFORMATION ONLY'
        : pendingAutoDraft.urgencyTag
    );
    setReportDateTime(pendingAutoDraft.reportDateTimeIso);
    setLocationArea(pendingAutoDraft.locationArea);
    setSchemaData((current) => applyAutoPopulatedDraftToSchema(current, pendingAutoDraft));
    setFactsVerified(pendingAutoDraft.verified);
    setRecordProvenance(pendingAutoDraft.sourceType);
    setHumanDocSignOff(false);
    setAutoDraftSourceNote(
      `Auto-populated from ${pendingAutoDraft.sourceAttribution} (${pendingAutoDraft.keyMetricsLine})`
    );
    setNotice(
      `Auto-populated ${WATCH_REPORT_LABELS[pendingAutoDraft.reportType].title} fields from ${pendingAutoDraft.sourceAttribution} — marked AI-Drafted for your review.`
    );
    onConsumeAutoDraft?.();
  }, [pendingAutoDraft, onConsumeAutoDraft, missionName]);

  const [entryText, setEntryText] = useState('');
  const [entrySource, setEntrySource] = useState('Watch Officer Desk');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryText, setEditingEntryText] = useState('');
  const [copiedEntryId, setCopiedEntryId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [outputAction, setOutputAction] = useState<ReportOutputFormat | 'GOOGLE_DOC'>('PDF_PRINT');
  const [emailPreviewTab, setEmailPreviewTab] = useState<'HTML' | 'TEXT'>('HTML');

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyEntryUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedEntryId(id);
    setNotice('Copied reference URL to clipboard.');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedEntryId((current) => (current === id ? null : current));
    }, 2200);
  };
  const [humanDocSignOff, setHumanDocSignOff] = useState(false);
  const [notice, setNotice] = useState('');

  const copyPlainString = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setNotice(`Copied ${label} to clipboard.`);
  };

  const activeSituationSummary = useMemo(() => {
    if (reportType === 'SPOT_REPORT') return schemaData.spot.briefingSummary;
    if (reportType === 'INCIDENT_REPORT') return schemaData.incident.briefingSummary;
    if (reportType === 'INITIAL_OPERATING_REPORT') return schemaData.ior.weatherEnvironmentalConditions;
    return schemaData.dsar.activeMonitoringSummary;
  }, [reportType, schemaData]);

  const activeInitialActions = useMemo(() => {
    if (reportType === 'SPOT_REPORT') return schemaData.spot.potentialActions;
    if (reportType === 'INCIDENT_REPORT') return schemaData.incident.ics201InitialActions;
    if (reportType === 'INITIAL_OPERATING_REPORT') return schemaData.ior.assignments;
    return schemaData.dsar.watchTurnoverPriorities;
  }, [reportType, schemaData]);

  const ics201Header: Ics201BriefingHeader = useMemo(
    () => ({
      incidentEventName: missionName,
      reportType,
      reportId:
        reportId.trim() ||
        formatIncidentIdentifier({
          hazard: hazardLabel || title || missionName,
          dateTimeIso: reportDateTime,
          timeZone: reportTimeZone,
          updateNumber,
        }),
      dateTimeIso: reportDateTime,
      locationArea: locationArea.trim() || 'Jurisdiction-Wide',
      currentSituationAndImpacts:
        activeSituationSummary.trim() || 'See attached verified operational entries below.',
      initialActionsAndStatus:
        activeInitialActions.trim() || 'Watch Center monitoring feeds and coordinating field verification.',
      factsVerified,
      recordProvenance,
    }),
    [
      missionName,
      reportType,
      reportId,
      reportDateTime,
      locationArea,
      activeSituationSummary,
      activeInitialActions,
      factsVerified,
      recordProvenance,
    ]
  );

  const dsarCompleteness = useMemo(
    () =>
      reportType === 'DAILY_SA_REPORT'
        ? evaluateDsarCompleteness({
            dsar: schemaData.dsar,
            entries,
            factsVerified,
            isExerciseMode,
          })
        : null,
    [reportType, schemaData.dsar, entries, factsVerified, isExerciseMode]
  );

  const workflowCoachTips = useMemo(() => {
    const baseTips = evaluateReportWorkflowCoaching({
      reportType,
      recordProvenance,
      factsVerified,
      locationArea,
      activeSummary: activeSituationSummary,
      entries,
      mapEnabled: isIcs201Style && mapAttachment.enabled,
    });
    if (!dsarCompleteness) return baseTips;
    const seenIds = new Set(baseTips.map((t) => t.id));
    return [
      ...dsarCompleteness.coachingTips.filter((t) => !seenIds.has(t.id)),
      ...baseTips,
    ];
  }, [
    reportType,
    recordProvenance,
    factsVerified,
    locationArea,
    activeSituationSummary,
    entries,
    isIcs201Style,
    mapAttachment.enabled,
    dsarCompleteness,
  ]);

  const handleRefreshDsarWeather = async () => {
    setIsRefreshingDsarWeather(true);
    try {
      const localSignals = loadPersistedWatchSignals();
      const result = await fetchLiveDsarWeatherOutlook({
        localSignals,
        isExerciseMode,
      });
      setSchemaData((prev) => ({
        ...prev,
        dsar: {
          ...prev.dsar,
          weatherAndHazardOutlook: result.outlookText,
          weatherOutlookRefreshedAt: result.refreshedAtIso,
        },
      }));
      setNotice(
        `Refreshed DSAR Weather & Hazard Outlook from ${result.sourceLabel} (${result.signalCount} active item(s)). Existing DSAR entries preserved.`
      );
    } finally {
      setIsRefreshingDsarWeather(false);
    }
  };

  const handleInsertDsarReadiness = () => {
    const rawUnits = dataBus.getCache<any[]>('tactical_units') || [];
    const rawFacilities =
      dataBus.getCache<FacilityReadinessInput[]>('logistics_facilities') || [];
    const rawIcsResources = dataBus.getCache<ICSResource[]>('ics_resources') || [];

    const snapshot = buildDsarReadinessSummary({
      rawUnits,
      rawFacilities,
      rawIcsResources,
      ledgerSnapshot,
      exerciseFlag: isExerciseMode ? 1 : 0,
    });

    setSchemaData((prev) => ({
      ...prev,
      dsar: {
        ...prev.dsar,
        readinessSummary: snapshot.summaryText,
        readinessRefreshedAt: snapshot.refreshedAtIso,
      },
    }));
    setNotice(
      `Inserted Readiness Summary (${snapshot.teamsTotal} active unit(s), ${snapshot.facilitiesTotal} facility(s), ${snapshot.resourcesAvailable}/${snapshot.resourcesTotal} available resources) into DSAR without modifying existing entries.`
    );
  };

  const handleChangeForecastLocationQuery = (next: string) => {
    setHasCustomForecastLocation(true);
    broadcastCoordsRef.current = null;
    setForecastLocationQuery(next);
  };

  const handleCommitForecastLocation = (queryOverride?: string) => {
    void runForecastFetch(queryOverride ?? forecastLocationQuery);
  };

  const handleSyncForecastFromReportArea = () => {
    const trimmed = locationArea.trim() || 'Edmonds, WA';
    setHasCustomForecastLocation(false);
    broadcastCoordsRef.current = null;
    setForecastLocationQuery(trimmed);
    void runForecastFetch(trimmed);
  };

  const handleRefreshSevenDayForecast = () => {
    void runForecastFetch();
  };

  const hasPendingForecastLocationChange =
    forecastLocationQuery.trim().length > 0 &&
    forecastLocationQuery.trim().toLowerCase() !==
      lastCommittedForecastQueryRef.current.trim().toLowerCase();

  const reportPackageInput: WatchReportPackageInput = useMemo(
    () => ({
      reportType,
      reportTitle:
        title.trim() ||
        hazardLabel.trim() ||
        resolveDefaultReportHazardTitle(missionName, reportType, entries),
      urgencyTag,
      missionName,
      missionNumber,
      opPeriod,
      preparedBy,
      isExerciseMode,
      header: ics201Header,
      schema: schemaData,
      map: isIcs201Style ? mapAttachment : { ...mapAttachment, enabled: false },
      entries,
      branding: activeBranding,
      femaLifelines: includeLifelines ? femaLifelines : undefined,
      lifelineIconAssets,
      sevenDayForecast: includeForecast ? sevenDayForecast : null,
      procedureChecklist: procedureChecklist.includeInReport ? procedureChecklist : null,
      photoAttachments: photoAttachments.length > 0 ? photoAttachments : undefined,
      executiveSummary: executiveSummary.trim() || undefined,
      executiveSummarySource: executiveSummarySource.trim() || undefined,
      timeZone: reportTimeZone,
      updateNumber: updateNumber > 0 ? updateNumber : undefined,
    }),
    [
      reportType,
      title,
      hazardLabel,
      urgencyTag,
      missionName,
      missionNumber,
      opPeriod,
      preparedBy,
      isExerciseMode,
      ics201Header,
      schemaData,
      isIcs201Style,
      mapAttachment,
      entries,
      activeBranding,
      includeLifelines,
      femaLifelines,
      lifelineIconAssets,
      includeForecast,
      sevenDayForecast,
      procedureChecklist,
      photoAttachments,
      executiveSummary,
      executiveSummarySource,
      reportTimeZone,
      updateNumber,
    ]
  );

  const handleAutoDraftExecutiveSummary = () => {
    const synthesized = buildSingleParagraphExecutiveSummary({
      ...reportPackageInput,
      executiveSummary: undefined,
      header: {
        ...ics201Header,
        recordProvenance: 'AI-Drafted',
      },
    });
    const strippedUnconfirmed = synthesized.paragraph.replace(/^\[UNCONFIRMED\]\s*/i, '');
    setExecutiveSummary(strippedUnconfirmed);
    setExecutiveSummarySource('Cascadia Watch Center Automated Draft');
    setRecordProvenance('AI-Drafted');
    setHumanDocSignOff(false);
    setNotice(
      'Auto-drafted single-paragraph SUMMARY from active report context — review and mark Human-Verified before release.'
    );
  };

  const paginatedReport = useMemo(
    () =>
      buildPaginatedPdfPrintReport(reportPackageInput, watchReportTemplateHtml, {
        includeCombinationBlocks: outputAction === 'COMBINATION_PACKAGE',
      }),
    [outputAction, reportPackageInput]
  );

  const renderedReportHtml = paginatedReport.html;

  useEffect(() => {
    setActivePreviewPage((current) => Math.min(Math.max(1, current), paginatedReport.pageCount));
  }, [paginatedReport.pageCount]);

  const handleJumpToPreviewPage = (targetPage: number) => {
    const clamped = Math.min(Math.max(1, targetPage), paginatedReport.pageCount);
    setActivePreviewPage(clamped);
    const frameDoc = previewIframeRef.current?.contentDocument;
    const scrollEl = previewScrollRef.current;
    if (!frameDoc || !scrollEl) return;
    const pageNode = frameDoc.getElementById(`report-page-${clamped}`);
    if (pageNode) {
      scrollEl.scrollTo({
        top: Math.max(0, pageNode.offsetTop - 8),
        behavior: 'smooth',
      });
    }
  };

  const handlePreviewScroll = () => {
    const frameDoc = previewIframeRef.current?.contentDocument;
    const scrollEl = previewScrollRef.current;
    if (!frameDoc || !scrollEl || paginatedReport.pageCount <= 1) return;
    const scrollMid = scrollEl.scrollTop + scrollEl.clientHeight * 0.35;
    let detected = 1;
    for (let p = 1; p <= paginatedReport.pageCount; p++) {
      const node = frameDoc.getElementById(`report-page-${p}`);
      if (node && node.offsetTop <= scrollMid) {
        detected = p;
      }
    }
    setActivePreviewPage((current) => (current === detected ? current : detected));
  };

  const formattedEmailOutput = useMemo(
    () => buildFormattedEmailReport(reportPackageInput),
    [reportPackageInput]
  );

  // Single source of truth: exact same subject formatter used when generating the email output
  const liveEmailSubject = useMemo(
    () => resolveCleanReportSubject(reportPackageInput),
    [reportPackageInput]
  );

  const webAppPushOutput = useMemo(
    () => buildWebAppPushPayload(reportPackageInput),
    [reportPackageInput]
  );

  const handleExportLockedGoogleDoc = async () => {
    if (!humanDocSignOff) return;
    const cleanTitle = deduplicateTitleDateStamp(title) || meta.title;
    const cleanOp = opPeriod.trim() || 'OP-1';
    const templateKind =
      reportType === 'INCIDENT_REPORT' || reportType === 'INITIAL_OPERATING_REPORT'
        ? 'INCIDENT_REPORT'
        : reportType === 'DAILY_SA_REPORT'
          ? 'EXECUTIVE_SITREP'
          : 'SPOT_REPORT';

    const rawTokens = buildWatchReportGoogleDocTokens({
      header: ics201Header,
      map: isIcs201Style ? mapAttachment : { ...mapAttachment, enabled: false },
      entries,
      reportTitle: cleanTitle,
      missionNumber,
      opPeriod: cleanOp,
      preparedBy,
    });

    const workflow = buildLockedGoogleDocCopyWorkflow({
      templateKind,
      documentTitle: `${cleanTitle} (${ics201Header.reportId})`,
      approvedBy: preparedBy,
      isExercise: isExerciseMode,
      rawTokens,
    });

    const res = await dispatchGoogleWorkspaceAction({
      action: 'COPY_LOCKED_DOC',
      payload: workflow,
      actorId: preparedBy,
      exerciseFlag: isExerciseMode ? 1 : 0,
      humanSignOffConfirmed: humanDocSignOff,
    });
    setNotice(
      `Locked Google Doc template ready (${workflow.step2DocsBatchUpdate.requests.length} report fields populated · Map ${
        isIcs201Style && mapAttachment.enabled ? 'Included' : 'Omitted'
      }): ${res.message}`
    );
  };

  const handleTypeSwitch = (next: WatchReportType) => {
    const prev = prevReportTypeRef.current;
    prevReportTypeRef.current = next;
    onChangeReportType(next);

    // Carry forward SR situational details when transitioning to standalone IR
    if (prev === 'SPOT_REPORT' && next === 'INCIDENT_REPORT') {
      setSchemaData((current) => ({
        ...current,
        incident: {
          ...current.incident,
          effectiveWindow: current.spot.effectiveWindow || current.incident.effectiveWindow,
          briefingSummary: current.incident.briefingSummary || current.spot.briefingSummary,
          knownAndProjectedImpacts:
            current.incident.knownAndProjectedImpacts || current.spot.knownAndProjectedImpacts,
          ics201InitialActions:
            current.incident.ics201InitialActions || current.spot.potentialActions,
        },
      }));
    } else if (next === 'INITIAL_OPERATING_REPORT') {
      setSchemaData((current) => ({
        ...current,
        ior: {
          ...current.ior,
          activationLevelPosture: levelMeta.title,
        },
      }));
    }
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryText.trim()) return;
    onAddManualEntry(entryText.trim(), entrySource.trim() || 'Watch Officer Desk', true);
    setEntryText('');
    setNotice('Entry added to current report draft.');
  };

  const openPrintWindow = (htmlContent: string) => {
    const win = window.open('', '_blank', 'width=920,height=960');
    if (win) {
      const baseTag = `<base href="${window.location.origin}/" />`;
      const printableHtml = htmlContent.includes('<head>')
        ? htmlContent.replace('<head>', `<head>\n  ${baseTag}`)
        : htmlContent;
      win.document.open();
      win.document.write(printableHtml);
      win.document.close();
      win.focus();

      const imgs = Array.from(win.document.images || []);
      const waitForImages = Promise.all(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve();
          }
          return new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          });
        })
      );
      const maxWait = new Promise<void>((resolve) => {
        window.setTimeout(resolve, 1500);
      });
      Promise.race([waitForImages, maxWait]).finally(() => {
        window.setTimeout(() => {
          win.print();
        }, 120);
      });
    }
  };

  const buildCurrentSnapshotPayload = () => ({
    snapshotId: activeDraftId || 'working',
    status: 'DRAFT' as const,
    reportType,
    title,
    hasCustomTitle,
    hazardLabel,
    hasCustomHazardLabel,
    urgencyTag,
    reportId,
    hasManualReportId,
    updateNumber,
    reportDateTime,
    reportTimeZone,
    executiveSummary,
    executiveSummarySource,
    locationArea,
    schemaData,
    femaLifelines,
    includeLifelines,
    includeForecast,
    forecastLocationQuery,
    hasCustomForecastLocation,
    procedureChecklist,
    photoAttachments,
    mapAttachment,
    entries,
  });

  const latestSnapshotRef = useRef(buildCurrentSnapshotPayload());
  latestSnapshotRef.current = buildCurrentSnapshotPayload();
  const exerciseFlagRef = useRef<0 | 1>(exerciseFlag);
  const prevExerciseFlagRef = useRef<0 | 1>(exerciseFlag);

  const applySnapshotToEditor = (snap: PersistedReportSnapshot, nextDraftId: string | null) => {
    setActiveDraftId(nextDraftId);
    if (snap.reportType !== reportType) {
      prevReportTypeRef.current = snap.reportType;
      onChangeReportType(snap.reportType);
    }
    setTitle(snap.title);
    setHasCustomTitle(snap.hasCustomTitle);
    setHazardLabel(snap.hazardLabel);
    setHasCustomHazardLabel(snap.hasCustomHazardLabel);
    setUrgencyTag(snap.urgencyTag);
    setReportId(snap.reportId);
    setHasManualReportId(snap.hasManualReportId);
    setUpdateNumber(snap.updateNumber);
    setReportDateTime(snap.reportDateTime);
    setReportTimeZone(snap.reportTimeZone);
    setExecutiveSummary(snap.executiveSummary);
    setExecutiveSummarySource(snap.executiveSummarySource);
    setLocationArea(snap.locationArea);
    setSchemaData(snap.schemaData);
    setFemaLifelines(snap.femaLifelines);
    setIncludeLifelines(snap.includeLifelines);
    setIncludeForecast(snap.includeForecast);
    setForecastLocationQuery(snap.forecastLocationQuery);
    setHasCustomForecastLocation(snap.hasCustomForecastLocation);
    const targetBucket: 'LIVE' | 'EXERCISE' = snap.isExercise === 1 ? 'EXERCISE' : 'LIVE';
    setChecklistsByMode((prev) => ({ ...prev, [targetBucket]: snap.procedureChecklist }));
    setPhotosByMode((prev) => ({ ...prev, [targetBucket]: snap.photoAttachments }));
    setMapAttachment(snap.mapAttachment);
    replaceWatchReportDraftEntries(snap.isExercise, snap.entries);
    setLastAutoSavedIso(snap.savedAtIso);
  };

  // Hydrate working draft when switching between Live and Exercise Mode (never bleed between modes)
  useEffect(() => {
    if (prevExerciseFlagRef.current === exerciseFlag) return;
    // Flush outgoing mode's draft first
    saveWorkingReportDraft(prevExerciseFlagRef.current, latestSnapshotRef.current);
    prevExerciseFlagRef.current = exerciseFlag;
    exerciseFlagRef.current = exerciseFlag;

    const incoming = loadWorkingReportDraft(exerciseFlag);
    if (incoming) {
      applySnapshotToEditor(
        incoming,
        incoming.snapshotId?.startsWith('draft-') ? incoming.snapshotId : null
      );
    } else {
      const freshDefault = resolveDefaultReportHazardTitle(missionName, reportType, []);
      setActiveDraftId(null);
      setTitle(freshDefault);
      setHasCustomTitle(false);
      setHazardLabel(freshDefault);
      setHasCustomHazardLabel(false);
      setUrgencyTag('INFORMATION ONLY');
      setUpdateNumber(0);
      setHasManualReportId(false);
      setExecutiveSummary('');
      setExecutiveSummarySource('');
      setSchemaData(createDefaultReportSchemaData(levelMeta.title));
      setFemaLifelines(createIconDrivenDefaultLifelines());
      setIncludeLifelines(true);
      setIncludeForecast(true);
      setLastAutoSavedIso(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseFlag]);

  // Debounced working-draft auto-save (300ms) + immediate flush on unmount so navigating away never loses typing
  useEffect(() => {
    exerciseFlagRef.current = exerciseFlag;
    const timer = window.setTimeout(() => {
      const saved = saveWorkingReportDraft(exerciseFlag, latestSnapshotRef.current);
      setLastAutoSavedIso(saved.savedAtIso);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    exerciseFlag,
    activeDraftId,
    reportType,
    title,
    hasCustomTitle,
    hazardLabel,
    hasCustomHazardLabel,
    urgencyTag,
    reportId,
    hasManualReportId,
    updateNumber,
    reportDateTime,
    reportTimeZone,
    executiveSummary,
    executiveSummarySource,
    locationArea,
    schemaData,
    femaLifelines,
    includeLifelines,
    includeForecast,
    forecastLocationQuery,
    hasCustomForecastLocation,
    procedureChecklist,
    photoAttachments,
    mapAttachment,
    entries,
  ]);

  useEffect(() => {
    return () => {
      saveWorkingReportDraft(exerciseFlagRef.current, latestSnapshotRef.current);
    };
  }, []);

  const handleSaveDraft = () => {
    const payload = buildCurrentSnapshotPayload();
    const saved = upsertSavedReportDraft(exerciseFlag, {
      ...payload,
      snapshotId: activeDraftId || undefined,
    });
    setActiveDraftId(saved.snapshotId);
    saveWorkingReportDraft(exerciseFlag, saved);
    setLastAutoSavedIso(saved.savedAtIso);
    setNotice(
      `Saved draft "${saved.title || meta.title}" (${saved.reportId}) to Saved Drafts.`
    );
  };

  const handleNewBlankReport = () => {
    clearWorkingReportDraft(exerciseFlag);
    replaceWatchReportDraftEntries(exerciseFlag, []);
    const nowIso = new Date().toISOString();
    const freshDefault = resolveDefaultReportHazardTitle(missionName, reportType, []);
    const freshId = formatIncidentIdentifier({
      hazard: freshDefault,
      dateTimeIso: nowIso,
      timeZone: reportTimeZone,
      updateNumber: 0,
    });
    setActiveDraftId(null);
    setTitle(freshDefault);
    setHasCustomTitle(false);
    setHazardLabel(freshDefault);
    setHasCustomHazardLabel(false);
    setUrgencyTag('INFORMATION ONLY');
    setUpdateNumber(0);
    setHasManualReportId(false);
    setReportId(freshId);
    setReportDateTime(nowIso);
    setExecutiveSummary('');
    setExecutiveSummarySource('');
    setLocationArea('Edmonds / South Snohomish County (98026)');
    setSchemaData(createDefaultReportSchemaData(levelMeta.title));
    setFemaLifelines(createIconDrivenDefaultLifelines());
    setIncludeLifelines(true);
    setIncludeForecast(true);
    setChecklistsByMode((prev) => ({
      ...prev,
      [modeBucket]: createProcedureChecklistState('ROUTINE_WATCH', false),
    }));
    setPhotosByMode((prev) => ({ ...prev, [modeBucket]: [] }));
    setMapAttachment(createDefaultMapAttachment());
    setLastAutoSavedIso(null);
    setNotice('Started a fresh blank report draft. Saved drafts and published reports remain intact.');
  };

  const handleResumeDraft = (draft: PersistedReportSnapshot) => {
    applySnapshotToEditor(draft, draft.snapshotId);
    saveWorkingReportDraft(exerciseFlag, draft);
    setNotice(`Resumed saved draft "${draft.title}" (${draft.reportId}).`);
  };

  const handleDeleteDraft = (snapshotId: string) => {
    deleteSavedReportDraft(exerciseFlag, snapshotId);
    if (activeDraftId === snapshotId) {
      setActiveDraftId(null);
    }
    setNotice('Removed saved draft from Saved Drafts.');
  };

  const handleCreateUpdateFromPublished = (published: PersistedReportSnapshot) => {
    const nextDraft = createUpdateDraftFromPublished(published);
    applySnapshotToEditor(nextDraft, null);
    saveWorkingReportDraft(exerciseFlag, nextDraft);
    setNotice(
      `Created Update draft ${nextDraft.reportId} from locked record ${published.reportId}. Original ${published.reportId} remains archived.`
    );
  };

  const handleReprintPublished = (published: PersistedReportSnapshot) => {
    const pubSchema = published.schemaData;
    const pubSummary =
      published.reportType === 'SPOT_REPORT'
        ? pubSchema.spot.briefingSummary
        : published.reportType === 'INCIDENT_REPORT'
          ? pubSchema.incident.briefingSummary
          : published.reportType === 'INITIAL_OPERATING_REPORT'
            ? pubSchema.ior.activationLevelPosture
            : pubSchema.dsar.activeMonitoringSummary;
    const pubActions =
      published.reportType === 'SPOT_REPORT'
        ? pubSchema.spot.potentialActions
        : published.reportType === 'INCIDENT_REPORT'
          ? pubSchema.incident.ics201InitialActions
          : published.reportType === 'INITIAL_OPERATING_REPORT'
            ? pubSchema.ior.assignments
            : pubSchema.dsar.watchTurnoverPriorities;
    const pubPkg: WatchReportPackageInput = {
      reportType: published.reportType,
      reportTitle: published.title,
      urgencyTag: published.urgencyTag,
      missionName,
      missionNumber,
      opPeriod,
      preparedBy: published.publishedBy || preparedBy,
      isExerciseMode: published.isExercise === 1,
      timeZone: published.reportTimeZone,
      updateNumber: published.updateNumber,
      branding: activeBranding,
      header: {
        incidentEventName: missionName,
        reportType: published.reportType,
        reportId: published.reportId,
        dateTimeIso: published.reportDateTime,
        locationArea: published.locationArea,
        currentSituationAndImpacts: pubSummary || 'See attached verified operational entries below.',
        initialActionsAndStatus:
          pubActions || 'Watch Center monitoring feeds and coordinating field verification.',
        factsVerified: true,
        recordProvenance: 'Human-Verified',
      },
      schema: pubSchema,
      map:
        published.reportType !== 'DAILY_SA_REPORT'
          ? published.mapAttachment
          : { ...published.mapAttachment, enabled: false },
      entries: published.entries,
      femaLifelines: published.includeLifelines ? published.femaLifelines : undefined,
      lifelineIconAssets,
      executiveSummary: published.executiveSummary,
      executiveSummarySource: published.executiveSummarySource || published.publishedBy || preparedBy,
      procedureChecklist: published.procedureChecklist,
      photoAttachments: published.photoAttachments,
    };
    openPrintWindow(buildPdfPrintReportHtml(pubPkg, watchReportTemplateHtml));
    setNotice(`Opened locked official record ${published.reportId} for print/PDF.`);
  };

  const handleProduceOutput = async () => {
    if (recordProvenance === 'AI-Drafted') {
      setRecordProvenance('Human-Verified');
    }
    const verifiedPackageInput: WatchReportPackageInput =
      recordProvenance === 'AI-Drafted'
        ? {
            ...reportPackageInput,
            header: {
              ...reportPackageInput.header,
              recordProvenance: 'Human-Verified',
            },
          }
        : reportPackageInput;

    // Lock an immutable snapshot into Published Archive on final deployment
    const lockedRecord = publishReportSnapshot(
      exerciseFlag,
      buildCurrentSnapshotPayload(),
      preparedBy,
      outputAction
    );
    if (activeDraftId) {
      deleteSavedReportDraft(exerciseFlag, activeDraftId);
      setActiveDraftId(null);
    }

    if (outputAction === 'GOOGLE_DOC') {
      await handleExportLockedGoogleDoc();
      return;
    }

    const cleanTitle = resolveCleanReportSubject(verifiedPackageInput);
    const cleanOp = opPeriod.trim() || 'OP-1';
    const seqSuffix =
      reportType === 'SPOT_REPORT'
        ? ` (${formatSpotSequenceBadge(schemaData.spot.sequenceNumber)})`
        : '';
    const summaryText = `${lockedRecord.reportId}${seqSuffix} [${outputAction}] (${ics201Header.locationArea}): ${
      activeSituationSummary.trim() || `${entries.length} operational item(s) compiled.`
    }`;
    onProduceReport(cleanTitle, cleanOp, summaryText);

    if (outputAction === 'PDF_PRINT') {
      openPrintWindow(buildPdfPrintReportHtml(verifiedPackageInput, watchReportTemplateHtml));
      setNotice(
        `Published & archived ${meta.title} (${lockedRecord.reportId}) — opened in the locked PDF print template.`
      );
      return;
    }

    if (outputAction === 'COMBINATION_PACKAGE') {
      const combo = buildCombinationReportPackage(verifiedPackageInput, watchReportTemplateHtml);
      openPrintWindow(combo.pdfHtml);
      if (previewLayoutMode === 'EDIT') setPreviewLayoutMode('SPLIT');
      setNotice(
        `Published & archived Combination Report (${lockedRecord.reportId}) — opened PDF print with Email + Push ready.`
      );
      return;
    }

    if (outputAction === 'FORMATTED_EMAIL') {
      await copyPlainString(
        `Subject: ${formattedEmailOutput.subject}\n\n${formattedEmailOutput.plainTextBody}`,
        'Formatted Email (Subject + Body)'
      );
      if (previewLayoutMode === 'EDIT') setPreviewLayoutMode('SPLIT');
      return;
    }

    if (outputAction === 'WEB_APP_PUSH') {
      await copyPlainString(
        JSON.stringify(webAppPushOutput, null, 2),
        'Web App Push Notification JSON payload'
      );
      if (previewLayoutMode === 'EDIT') setPreviewLayoutMode('SPLIT');
    }
  };

  const showEditorColumn = previewLayoutMode !== 'PREVIEW';
  const showPreviewColumn = previewLayoutMode !== 'EDIT';

  return (
    <section
      aria-labelledby="watch-reports-heading"
      className="glass-card adaptive-card cem-report-builder-shell min-w-0 max-w-full pt-2.5! space-y-3"
    >
      <div className="cem-report-header-bar">
        <h2
          id="watch-reports-heading"
          className="justify-self-start text-xl sm:text-2xl font-extrabold tracking-wider uppercase text-[#f1f5f9] text-left whitespace-nowrap m-0"
        >
          REPORT BUILDER
        </h2>

        {/* Four Enlarged Document/Page Icons on a Single Non-Wrapping Row */}
        <div
          role="radiogroup"
          aria-label="Report Type"
          className="cem-report-type-strip flex-nowrap justify-self-center"
        >
          {reportTypeButtons.map(({ type, abbr, fullName }) => {
            const isSelected = reportType === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${fullName}${isSelected ? ' (Selected)' : ''}`}
                title={`${fullName}${isSelected ? ' — Active report type' : ' — Click to switch report type'}`}
                onClick={() => handleTypeSwitch(type)}
                className={`cem-report-page-btn${isSelected ? ' cem-report-page-btn--active' : ''}`}
              >
                <svg
                  className="cem-report-page-svg"
                  viewBox="0 0 48 56"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    className="page-body"
                    d="M9 2.5H31L41.5 13V51.5A2.5 2.5 0 0 1 39 54H9A2.5 2.5 0 0 1 6.5 51.5V5A2.5 2.5 0 0 1 9 2.5Z"
                  />
                  <path
                    className="page-fold"
                    d="M31 2.5V11.5A1.5 1.5 0 0 0 32.5 13H41.5Z"
                  />
                  <line className="page-rule" x1="12" y1="11" x2="26" y2="11" />
                  <line className="page-rule" x1="12" y1="16.5" x2="35" y2="16.5" />
                  <text
                    className="page-abbr"
                    x="24"
                    y="36.5"
                    textAnchor="middle"
                    fontSize={abbr.length >= 4 ? '12.2' : '15.2'}
                  >
                    {abbr}
                  </text>
                  <line className="page-rule" x1="13" y1="45.5" x2="35" y2="45.5" />
                </svg>
              </button>
            );
          })}
        </div>

        <div className="justify-self-end flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Report editor and live preview layout"
            className="cem-teams-subcard p-0.5 rounded-lg inline-flex items-center gap-0.5"
          >
            <button
              type="button"
              onClick={() => setPreviewLayoutMode('EDIT')}
              aria-pressed={previewLayoutMode === 'EDIT'}
              aria-label="Show editor only"
              title="Edit Only — expand the report editor to full width"
              className={`px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                previewLayoutMode === 'EDIT'
                  ? 'cem-teams-btn-primary'
                  : 'text-slate-200 hover:text-white bg-transparent border-0'
              }`}
            >
              <Edit3 size={12} aria-hidden="true" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewLayoutMode('SPLIT')}
              aria-pressed={previewLayoutMode === 'SPLIT'}
              aria-label="Show split-screen editor and live preview"
              title="Split View — edit on the left while viewing the live formatted report side-by-side on wide screens"
              className={`px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                previewLayoutMode === 'SPLIT'
                  ? 'cem-teams-btn-primary'
                  : 'text-slate-200 hover:text-white bg-transparent border-0'
              }`}
            >
              <Columns2 size={12} aria-hidden="true" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewLayoutMode('PREVIEW')}
              aria-pressed={previewLayoutMode === 'PREVIEW'}
              aria-label="Show live report preview only"
              title="Preview Only — focus on the live formatted report (ideal on mobile/tablet viewports)"
              className={`px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition focus-visible:outline-2 focus-visible:outline-[#FBBF24] ${
                previewLayoutMode === 'PREVIEW'
                  ? 'cem-teams-btn-primary'
                  : 'text-slate-200 hover:text-white bg-transparent border-0'
              }`}
            >
              <Eye size={12} aria-hidden="true" />
              <span>Preview</span>
            </button>
          </div>
          <HelpTip
            label="Report Help"
            text="Select Spot Report (SR), Incident Report (IR), Daily Situational Awareness Report (DSAR), or Initial Operating Report (IOR). Use Split View to inspect live PDF/Email/Push output as you update fields, FEMA Community Lifelines, and the 7-day forecast."
          />
        </div>
      </div>

      {/* Auto-Save Status, Save Draft & Published Reports Archive */}
      <ReportDraftsAndArchiveDrawer
        isExerciseMode={isExerciseMode}
        activeDraftId={activeDraftId}
        lastAutoSavedIso={lastAutoSavedIso}
        savedDrafts={savedDrafts}
        publishedReports={publishedReports}
        onSaveDraft={handleSaveDraft}
        onNewBlankReport={handleNewBlankReport}
        onResumeDraft={handleResumeDraft}
        onDeleteDraft={handleDeleteDraft}
        onCreateUpdateFromPublished={handleCreateUpdateFromPublished}
        onReprintPublished={handleReprintPublished}
      />

      <div
        className={`cem-report-split-layout${
          previewLayoutMode === 'SPLIT' ? ' cem-report-split-layout--active' : ''
        }`}
      >
        {showEditorColumn && (
          <div className="space-y-3 min-w-0">
      {/* NIMS Report Header & Type-Specific Schema Fields */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#F59E0B]/35 space-y-3">
        {activeBranding.operatingMode !== 'CASCADIA_DIRECT' && (
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#162544] border border-[#355080] text-[11px] font-bold text-sky-200">
              <Building2 size={11} aria-hidden="true" />
              <span>
                {activeBranding.operatingAuthorityLine || activeBranding.headerOrganization}
              </span>
            </span>
          </div>
        )}

        {autoDraftSourceNote && (
          <div className="text-[11px] text-slate-300 font-semibold">
            {autoDraftSourceNote}
          </div>
        )}

        <WorkflowCoachStrip title="Report Workflow Coach" tips={workflowCoachTips} />

        {/* DSAR Completeness, Freshness & Quick-Insert Controls */}
        {dsarCompleteness && (
          <div
            aria-label="DSAR completeness and readiness checklist"
            className="cem-teams-surface rounded-lg p-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-extrabold uppercase tracking-wide text-[#FBBF24]">
                  DSAR Section Completeness:
                </span>
                <span className="font-extrabold text-slate-100">
                  {dsarCompleteness.completedCount}/{dsarCompleteness.totalCount} Ready ({dsarCompleteness.percentComplete}%)
                </span>
                {dsarCompleteness.unconfirmedCount > 0 && (
                  <span
                    className="cem-teams-compliance--pending inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold"
                    title="One or more DSAR sections have unconfirmed items or need refresh"
                  >
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>{dsarCompleteness.unconfirmedCount} Needs Check</span>
                  </span>
                )}
                {dsarCompleteness.missingCount > 0 && (
                  <span
                    className="cem-teams-leader-missing inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold"
                    title="Complete missing DSAR sections before shift distribution"
                  >
                    <CircleDashed size={12} aria-hidden="true" />
                    <span>{dsarCompleteness.missingCount} Missing</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshDsarWeather}
                  disabled={isRefreshingDsarWeather}
                  title="On-demand refresh of NWS weather alerts, USGS regional seismic activity, and local Watch Center signals into DSAR"
                  aria-label="Refresh DSAR Weather and Hazard Outlook"
                  className="eoc-button px-2.5 py-1 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  {isRefreshingDsarWeather ? (
                    <RefreshCw size={13} className="animate-spin text-[#FBBF24]" aria-hidden="true" />
                  ) : (
                    <CloudSun size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  )}
                  <span>
                    {isRefreshingDsarWeather ? 'Refreshing Outlook...' : 'Refresh Weather & Hazard Outlook'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleInsertDsarReadiness}
                  title="Insert current Teams/Units, Facilities, and Resources readiness summary into DSAR without overwriting existing entries"
                  aria-label="Insert current Readiness Summary into DSAR"
                  className="eoc-button px-2.5 py-1 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <Building2 size={13} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Insert Readiness Summary</span>
                </button>
              </div>
            </div>

            <div
              role="progressbar"
              aria-label="DSAR section completion progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={dsarCompleteness.percentComplete}
              className="w-full h-2 rounded-full bg-[#1a2845] overflow-hidden border border-[#2b3f66]"
            >
              <div
                className="h-full bg-[#FBBF24] transition-all duration-200"
                style={{ width: `${dsarCompleteness.percentComplete}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {dsarCompleteness.sections.map((sec) => {
                const statusClass =
                  sec.status === 'complete'
                    ? 'cem-teams-compliance--verified'
                    : sec.status === 'unconfirmed'
                      ? 'cem-teams-compliance--pending'
                      : 'cem-teams-leader-missing';
                return (
                  <div
                    key={sec.id}
                    title={`${sec.tooltip} — ${sec.detail}`}
                    className="cem-teams-subcard flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[11px]"
                  >
                    <span className="font-bold text-slate-100 truncate">{sec.label}</span>
                    <span
                      className={`${statusClass} inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-extrabold whitespace-nowrap shrink-0`}
                    >
                      {sec.status === 'complete' ? (
                        <CheckCircle2 size={11} aria-hidden="true" />
                      ) : sec.status === 'unconfirmed' ? (
                        <AlertTriangle size={11} aria-hidden="true" />
                      ) : (
                        <CircleDashed size={11} aria-hidden="true" />
                      )}
                      <span>{sec.statusLabel}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="wr-title" className="block text-sm font-bold text-slate-200">
              Report Title (Event / Subject — Report Type Added Automatically)
            </label>
            <input
              id="wr-title"
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value.replace(/[\r\n]+/g, ' ');
                setTitle(nextTitle);
                setHasCustomTitle(nextTitle.trim().length > 0);
                if (!hasCustomHazardLabel) {
                  setHazardLabel(nextTitle);
                }
              }}
              onBlur={() =>
                setTitle((current) =>
                  extractAssembledTitleSubject(
                    current,
                    resolveDefaultReportHazardTitle(missionName, reportType, entries)
                  )
                )
              }
              placeholder="e.g., Winter Weather Advisory, Wind Storm, Earthquake"
              title="Enter the plain-language hazard or report subject; the report type heading and concern level are assembled automatically"
              className="eoc-input adaptive-control text-base font-bold leading-snug"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            <div className="space-y-1.5 min-w-0">
              <label htmlFor="wr-urgency" className="block text-sm font-bold text-slate-200">
                Concern / Urgency Level
              </label>
              <select
                id="wr-urgency"
                value={
                  REPORT_URGENCY_TAGS.includes(urgencyTag as (typeof REPORT_URGENCY_TAGS)[number])
                    ? urgencyTag
                    : 'INFORMATION ONLY'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  setUrgencyTag(val);
                }}
                aria-label="Concern and urgency level"
                title="Displayed on the right side of the report header opposite Report ID and included in the combined email subject"
                className="eoc-input adaptive-control text-base font-bold"
              >
                {REPORT_URGENCY_GROUPS.map((group, groupIdx) => (
                  <React.Fragment key={group.join('|')}>
                    {groupIdx > 0 && <hr />}
                    {group.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </React.Fragment>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 min-w-0">
              <label htmlFor="wr-hazard" className="block text-sm font-bold text-slate-200">
                Hazard Token (For Incident ID)
              </label>
              <input
                id="wr-hazard"
                value={hazardLabel}
                onChange={(e) => {
                  const nextHazard = e.target.value;
                  setHazardLabel(nextHazard);
                  setHasCustomHazardLabel(nextHazard.trim().length > 0);
                  setHasManualReportId(false);
                  if (!hasCustomTitle && nextHazard.trim()) {
                    setTitle(nextHazard.trim());
                  }
                }}
                placeholder="e.g., WX, EQ, TSU, Winter Weather Advisory"
                aria-label="Hazard name or code used to build compact report identifier"
                title="Mapped to compact YYMMDD-HAZ-01 format (WX, EQ, TSU, WF, FLD, PWR, HZM, COM, OPS)"
                className="eoc-input adaptive-control text-base"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-end">
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="wr-id" className="block text-sm font-bold text-slate-200">
              Incident / Report ID
            </label>
            <input
              id="wr-id"
              value={reportId}
              onChange={(e) => {
                setHasManualReportId(true);
                setReportId(e.target.value.replace(/[\s|]+/g, '-').toUpperCase());
              }}
              aria-label="Incident and report identifier"
              title="Auto-formatted as YYMMDD-HAZ-01 (e.g., 261213-WX-01 → 261213-WX-02 on updates); editable if a partner incident number is assigned"
              className="eoc-input adaptive-control text-base font-mono font-bold"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="wr-update-num"
              className="text-sm font-bold text-slate-200 whitespace-nowrap"
            >
              Update #:
            </label>
            <input
              id="wr-update-num"
              type="number"
              min={0}
              max={99}
              value={updateNumber}
              onChange={(e) => {
                const nextNum = Math.max(0, Math.min(99, Number.parseInt(e.target.value, 10) || 0));
                setUpdateNumber(nextNum);
                setHasManualReportId(false);
              }}
              aria-label="Incident update number (0 for initial -01 report, 1 for -02, etc.)"
              title="0 = initial (-01); 1 = Update 1 (-02); 2 = Update 2 (-03), etc."
              className="eoc-input adaptive-control text-base font-bold w-20 text-center"
            />
            <button
              type="button"
              onClick={() => {
                setUpdateNumber((n) => Math.min(99, n + 1));
                setHasManualReportId(false);
              }}
              title="Increment version (-01 → -02 → -03) on the compact Report ID"
              aria-label="Increment incident update suffix"
              className="cem-teams-btn-secondary px-3 py-2 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              + Update
            </button>
          </div>
        </div>

        {/* Read-Only Live Combined Email Subject Preview (Single Source of Truth with Email Generator) */}
        <div
          role="region"
          aria-labelledby="wr-live-email-subject-label"
          className="cem-teams-subcard rounded-lg px-4 py-3 space-y-1.5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Mail size={15} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span
                id="wr-live-email-subject-label"
                className="text-sm font-extrabold uppercase tracking-wide text-[#FBBF24]"
              >
                Live Email Subject Preview (Read-Only)
              </span>
              {isExerciseMode && (
                <span
                  className="cem-teams-status cem-teams-status--staging px-2 py-0.5 rounded text-xs font-extrabold"
                  title="Exercise Mode is active — [EXERCISE] prefix is automatically included in the email subject"
                >
                  EXERCISE
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => copyPlainString(liveEmailSubject, 'Email Subject')}
              title="Copy this assembled email subject line to the clipboard"
              aria-label="Copy live email subject line"
              className="cem-teams-btn-secondary px-2.5 py-1 rounded text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              <Copy size={13} aria-hidden="true" />
              <span>Copy Subject</span>
            </button>
          </div>
          <output
            id="wr-live-email-subject"
            htmlFor="wr-title wr-jurisdiction wr-location wr-datetime wr-timezone wr-update-num wr-urgency"
            aria-live="polite"
            aria-label="Live assembled email subject line"
            title="Read-only live preview generated by the exact same formatter used for report email distribution"
            className="block text-base font-bold text-slate-100 break-words select-all leading-relaxed"
          >
            {liveEmailSubject}
          </output>
        </div>

        {/* Concise Single-Paragraph Watch Officer or AI Summary (Rendered in SUMMARY Section) */}
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="wr-exec-summary"
              className="block text-sm font-extrabold uppercase tracking-wide text-[#FBBF24]"
            >
              Summary (Single-Paragraph Watch Officer or AI Summary)
            </label>
            <button
              type="button"
              onClick={handleAutoDraftExecutiveSummary}
              title="Draft a concise single-paragraph AI summary from current report fields (marked AI-Drafted for Watch Officer review)"
              aria-label="Auto-draft single-paragraph summary"
              className="cem-teams-btn-secondary px-2.5 py-1 rounded-md text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              <Sparkles size={13} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Auto-Draft Summary</span>
            </button>
          </div>
          <textarea
            id="wr-exec-summary"
            rows={3}
            value={executiveSummary}
            onChange={(e) => {
              setExecutiveSummary(e.target.value.replace(/[\r\n]+/g, ' '));
              setExecutiveSummarySource(preparedBy || 'Duty Watch Officer');
            }}
            placeholder="Write a concise single-paragraph executive summary (or leave blank to synthesize automatically from the fields below)..."
            aria-label="Single-paragraph Watch Officer or AI summary"
            title="Rendered as a single paragraph in the SUMMARY section with source, timestamp, and automatic [UNCONFIRMED] tagging when unverified"
            className="eoc-input text-base leading-relaxed w-full resize-y min-h-[4.75rem]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="wr-jurisdiction" className="block text-sm font-bold text-slate-200">
              Jurisdiction (Puget Sound Catalog)
            </label>
            <select
              id="wr-jurisdiction"
              value={matchPugetSoundJurisdiction(locationArea)?.id ?? 'CUSTOM'}
              onChange={(e) => {
                const selectedId = e.target.value;
                if (selectedId === 'CUSTOM') return;
                const found = findPugetSoundJurisdictionById(selectedId);
                if (!found) return;
                setLocationArea(found.name);
                if (!hasCustomForecastLocation) {
                  setForecastLocationQuery(found.name);
                  void runForecastFetch(found.name, { lat: found.lat, lon: found.lon });
                }
              }}
              aria-label="Puget Sound jurisdiction selector grouped by Tribal Nations, cities, and counties"
              title="Select a Puget Sound Tribal Nation, city, or county — formats in ALL CAPS inside the live email subject line and syncs the 7-day forecast"
              className="eoc-input adaptive-control text-base font-bold"
            >
              {PUGET_SOUND_JURISDICTION_GROUPS.map((group) => (
                <optgroup key={group.id} label={group.label}>
                  {group.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value="CUSTOM">Custom / Other Jurisdiction</option>
            </select>
          </div>
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="wr-location" className="block text-sm font-bold text-slate-200">
              Location / Affected Area (Detail or Custom)
            </label>
            <input
              id="wr-location"
              value={locationArea}
              onChange={(e) => setLocationArea(e.target.value)}
              onBlur={() => {
                const trimmed = locationArea.trim();
                if (
                  !hasCustomForecastLocation &&
                  trimmed &&
                  trimmed.toLowerCase() !== lastCommittedForecastQueryRef.current.trim().toLowerCase()
                ) {
                  void runForecastFetch(trimmed);
                }
              }}
              placeholder="e.g., Edmonds, Muckleshoot Indian Tribe, or custom location"
              aria-label="Location or affected area detail"
              title="Full affected area detail for the report body; email subject automatically displays only the ALL CAPS jurisdiction"
              className="eoc-input adaptive-control text-base"
            />
          </div>
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="wr-datetime" className="block text-sm font-bold text-slate-200">
              Report Date &amp; Time (24-Hour)
            </label>
            <input
              id="wr-datetime"
              type="datetime-local"
              value={reportDateTime.slice(0, 16)}
              onChange={(e) => {
                const nextIso = e.target.value
                  ? new Date(e.target.value).toISOString()
                  : new Date().toISOString();
                setReportDateTime(nextIso);
              }}
              aria-label="Report date and 24-hour time"
              title={`Displayed in 24-hour format: ${formatReportDateTime24h(reportDateTime, reportTimeZone)}`}
              className="eoc-input adaptive-control text-base"
            />
          </div>
          <div className="space-y-1.5 min-w-0">
            <label htmlFor="wr-timezone" className="block text-sm font-bold text-slate-200">
              Time Zone (Cross-Country)
            </label>
            <select
              id="wr-timezone"
              value={reportTimeZone}
              onChange={(e) => setReportTimeZone(e.target.value)}
              aria-label="Report time zone for 24-hour timestamps and incident ID"
              title="Select explicit time zone (PT/PST/PDT, ET/EST/EDT, CT, MT, AKT, HST, UTC) applied to report header, incident ID, email subject, and timestamps"
              className="eoc-input adaptive-control text-base font-bold"
            >
              {REPORT_TIME_ZONE_OPTIONS.map((tz) => (
                <option key={tz.iana} value={tz.iana}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ReportTypeSchemaFields
          reportType={reportType}
          schema={schemaData}
          onChange={setSchemaData}
          onRefreshDsarWeather={
            reportType === 'DAILY_SA_REPORT' ? handleRefreshDsarWeather : undefined
          }
          isRefreshingDsarWeather={isRefreshingDsarWeather}
          onInsertDsarReadiness={
            reportType === 'DAILY_SA_REPORT' ? handleInsertDsarReadiness : undefined
          }
          dsarWeatherFreshness={dsarCompleteness?.weatherFreshnessLabel}
          dsarReadinessFreshness={dsarCompleteness?.readinessFreshnessLabel}
        />
      </div>

      {/* Procedure & Activation Checklist Drawer (Collapsed by default for clean steady-state; 1-click Rapid Earthquake surge) */}
      <ReportProcedureChecklistDrawer
        checklist={procedureChecklist}
        isExerciseMode={isExerciseMode}
        onChangeChecklist={handleChangeProcedureChecklist}
        onApplyPresetToReport={handleApplyChecklistPresetToReport}
      />

      {/* FEMA Community Lifelines (8) & 7-Day Forecast with Alert Highlights */}
      <ReportLifelinesAndForecastSection
        lifelines={femaLifelines}
        includeLifelines={includeLifelines}
        onToggleIncludeLifelines={setIncludeLifelines}
        onChangeLifelines={setFemaLifelines}
        lifelineIconAssets={lifelineIconAssets}
        forecast={sevenDayForecast}
        forecastLocationQuery={forecastLocationQuery}
        hasPendingForecastLocationChange={hasPendingForecastLocationChange}
        onChangeForecastLocationQuery={handleChangeForecastLocationQuery}
        onCommitForecastLocation={handleCommitForecastLocation}
        onSyncForecastFromReportArea={handleSyncForecastFromReportArea}
        includeForecast={includeForecast}
        onToggleIncludeForecast={setIncludeForecast}
        onRefreshForecast={handleRefreshSevenDayForecast}
        isRefreshingForecast={isRefreshingForecast}
      />

      {/* Field Photos & Visual References (Sovereign vault refs + bounded thumbnails) */}
      <ReportPhotoAttachmentsSection
        photos={photoAttachments}
        onChangePhotos={handleChangePhotoAttachments}
        onNotice={setNotice}
      />

      {/* Optional Map Attachment (SR, IR, IOR) */}
      {isIcs201Style && (
        <OptionalMapAttachmentEditor map={mapAttachment} onChange={setMapAttachment} />
      )}
          </div>
        )}

      {/* Multi-Format Live Split-Screen Report Preview */}
      {showPreviewColumn && (
        <div
          aria-label="Live report preview pane"
          className="cem-report-preview-pane rounded-xl overflow-hidden border border-[#F59E0B]/45 bg-[#0b0f19] min-w-0 max-w-full"
        >
          <div className="bg-[#0b0f19] text-[#FBBF24] px-3 py-2 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 border-b border-[#243454] shrink-0">
            <span className="min-w-0 break-words">
              {outputAction === 'FORMATTED_EMAIL'
                ? 'FORMATTED EMAIL PREVIEW (SINGLE-LINE SUBJECT + HTML / PLAIN TEXT)'
                : outputAction === 'WEB_APP_PUSH'
                  ? 'WEB APP PUSH NOTIFICATION PAYLOAD PREVIEW'
                  : outputAction === 'COMBINATION_PACKAGE'
                    ? 'COMBINATION REPORT PACKAGE PREVIEW (FULL REPORT + ALERT + EMAIL)'
                    : 'LOCKED REPORT PRINT PREVIEW (20% GRAY INK-SAVING PDF)'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {outputAction !== 'FORMATTED_EMAIL' && outputAction !== 'WEB_APP_PUSH' && (
                <>
                  <div
                    role="group"
                    aria-label="Paginated report preview navigation"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#162544] border border-[#2b3f66]"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpToPreviewPage(activePreviewPage - 1)}
                      disabled={activePreviewPage <= 1}
                      aria-label="Jump to previous report page"
                      title="Previous page in paginated preview"
                      className="p-0.5 rounded bg-transparent border-0 text-slate-200 hover:text-[#FBBF24] disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                    >
                      <ChevronLeft size={13} aria-hidden="true" />
                    </button>
                    <span
                      className="text-[11px] font-extrabold text-slate-100 inline-flex items-center gap-1 px-1 whitespace-nowrap"
                      title={`Viewing Page ${activePreviewPage} of ${paginatedReport.pageCount} (matches @media print PDF pagination)`}
                    >
                      <FileText size={11} className="text-[#FBBF24]" aria-hidden="true" />
                      <span>
                        Page {activePreviewPage} of {paginatedReport.pageCount}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleJumpToPreviewPage(activePreviewPage + 1)}
                      disabled={activePreviewPage >= paginatedReport.pageCount}
                      aria-label="Jump to next report page"
                      title="Next page in paginated preview"
                      className="p-0.5 rounded bg-transparent border-0 text-slate-200 hover:text-[#FBBF24] disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                    >
                      <ChevronRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPrintWindow(renderedReportHtml)}
                    title="Open this locked report in a full letter-size print window"
                    aria-label="Open full print preview window"
                    className="px-2 py-0.5 rounded bg-[#162544] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold cursor-pointer border-0 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                  >
                    <Printer size={12} aria-hidden="true" />
                    <span>Print View</span>
                  </button>
                </>
              )}
              {outputAction === 'FORMATTED_EMAIL' && (
                <>
                  <button
                    type="button"
                    onClick={() => setEmailPreviewTab('HTML')}
                    className={`px-2 py-0.5 rounded text-[11px] font-extrabold cursor-pointer border-0 ${
                      emailPreviewTab === 'HTML'
                        ? 'bg-[#FBBF24] text-[#05070a]'
                        : 'bg-[#162544] text-slate-200'
                    }`}
                  >
                    HTML Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailPreviewTab('TEXT')}
                    className={`px-2 py-0.5 rounded text-[11px] font-extrabold cursor-pointer border-0 ${
                      emailPreviewTab === 'TEXT'
                        ? 'bg-[#FBBF24] text-[#05070a]'
                        : 'bg-[#162544] text-slate-200'
                    }`}
                  >
                    Plain Text
                  </button>
                  <button
                    type="button"
                    onClick={() => copyPlainString(formattedEmailOutput.subject, 'Email Subject')}
                    className="px-2 py-0.5 rounded bg-[#162544] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold cursor-pointer border-0"
                  >
                    Copy Subject
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyPlainString(
                        emailPreviewTab === 'HTML'
                          ? formattedEmailOutput.htmlBody
                          : formattedEmailOutput.plainTextBody,
                        emailPreviewTab === 'HTML' ? 'Email HTML' : 'Plain Text Email'
                      )
                    }
                    className="px-2 py-0.5 rounded bg-[#162544] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold cursor-pointer border-0"
                  >
                    Copy {emailPreviewTab === 'HTML' ? 'HTML' : 'Text'}
                  </button>
                </>
              )}
              {outputAction === 'WEB_APP_PUSH' && (
                <button
                  type="button"
                  onClick={() =>
                    copyPlainString(
                      JSON.stringify(webAppPushOutput, null, 2),
                      'Push Notification JSON'
                    )
                  }
                  className="px-2 py-0.5 rounded bg-[#162544] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold cursor-pointer border-0"
                >
                  Copy JSON Payload
                </button>
              )}
              {outputAction === 'COMBINATION_PACKAGE' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      copyPlainString(
                        `Subject: ${formattedEmailOutput.subject}\n\n${formattedEmailOutput.plainTextBody}`,
                        'Email Body'
                      )
                    }
                    className="px-2 py-0.5 rounded bg-[#162544] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold cursor-pointer border-0"
                  >
                    Copy Email
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyPlainString(JSON.stringify(webAppPushOutput, null, 2), 'Push Payload')
                    }
                    className="px-2 py-0.5 rounded bg-[#162544] text-sky-200 hover:text-[#FBBF24] text-[11px] font-bold cursor-pointer border-0"
                  >
                    Copy Push JSON
                  </button>
                </>
              )}
            </div>
          </div>

          {outputAction === 'FORMATTED_EMAIL' ? (
            <div className="bg-white min-w-0 max-w-full">
              <div className="px-3 py-2 bg-[#f1f5f9] border-b border-slate-300 text-xs text-slate-900 break-words">
                <strong>Subject:</strong> {formattedEmailOutput.subject}
              </div>
              {emailPreviewTab === 'HTML' ? (
                <div className="cem-report-preview-scroll">
                  <iframe
                    ref={previewIframeRef}
                    title="Formatted Email Report Preview"
                    srcDoc={formattedEmailOutput.htmlBody}
                    onLoad={syncPreviewIframeHeight}
                    style={{ height: `${previewFrameHeight}px` }}
                    className="block w-full max-w-full min-h-[28rem] bg-white border-0"
                  />
                </div>
              ) : (
                <pre className="p-4 text-xs text-slate-900 bg-white overflow-auto max-h-[34rem] whitespace-pre-wrap break-words m-0">
                  {formattedEmailOutput.plainTextBody}
                </pre>
              )}
            </div>
          ) : outputAction === 'WEB_APP_PUSH' ? (
            <div className="p-4 space-y-3 bg-[#0d182e] min-w-0 max-w-full overflow-y-auto max-h-[38rem]">
              <div className="p-3.5 rounded-xl bg-[#0b0f19] border-l-4 border-[#FBBF24] border border-[#2c3e66] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold uppercase text-[#FBBF24]">
                  <span>
                    {webAppPushOutput.organization} · {webAppPushOutput.reportAbbr} ·{' '}
                    {webAppPushOutput.urgencyTag}
                  </span>
                  <span className="text-slate-300">
                    {formatReportDateTime24h(webAppPushOutput.timestampIso, reportTimeZone)}
                  </span>
                </div>
                <div className="text-sm font-extrabold text-slate-100 break-words">
                  {webAppPushOutput.title}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed break-words">
                  {webAppPushOutput.body}
                </p>
                <div className="text-[11px] font-bold text-sky-300 break-all">
                  Action: {webAppPushOutput.actionLabel} ({webAppPushOutput.actionHref})
                </div>
              </div>
              <pre className="p-3 rounded-lg bg-[#05070a] border border-[#243454] text-[11px] text-slate-200 overflow-x-auto whitespace-pre-wrap break-words m-0">
                {JSON.stringify(webAppPushOutput, null, 2)}
              </pre>
            </div>
          ) : (
            <div
              ref={previewScrollRef}
              onScroll={handlePreviewScroll}
              className="cem-report-preview-scroll !bg-[#cbd5e1]"
            >
              <iframe
                ref={previewIframeRef}
                title="Locked Watch Report Preview"
                srcDoc={renderedReportHtml}
                onLoad={syncPreviewIframeHeight}
                style={{ height: `${previewFrameHeight}px` }}
                className="block w-full max-w-full min-h-[30rem] bg-[#cbd5e1] border-0"
              />
            </div>
          )}
        </div>
      )}
      </div>

      {/* Add Direct Entry to Report */}
      <form onSubmit={handleAddEntry} className="p-4 rounded-lg bg-[#0d182e] border border-[#273b61] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-[#FBBF24]">Add Entry to {meta.title}</span>
          <button
            type="button"
            onClick={() => {
              const added = onPullWatchLogs();
              setNotice(`Pulled ${added} confirmed Watch Center Log entries into this report.`);
            }}
            className="eoc-button adaptive-control px-3 py-1.5 text-xs"
          >
            <Download size={14} aria-hidden="true" />
            <span>Pull Confirmed Watch Logs</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-2.5 items-start">
          <div className="space-y-1 min-w-0">
            <textarea
              rows={3}
              aria-label="Report entry details"
              value={entryText}
              onChange={(e) => setEntryText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && entryText.trim()) {
                  e.preventDefault();
                  onAddManualEntry(
                    entryText.trim(),
                    entrySource.trim() || 'Watch Officer Desk',
                    true
                  );
                  setEntryText('');
                  setNotice('Added entry to report draft.');
                }
              }}
              placeholder="Add verified fact, multi-line field update, or action item (Ctrl/Cmd + Enter to add)..."
              className="eoc-input adaptive-control text-base leading-relaxed w-full resize-y min-h-[4.5rem]"
            />
            {entryText.trim().length > 240 && (
              <div className="text-xs text-slate-300 font-semibold">
                Long entry ({entryText.trim().length} chars) — wraps cleanly across live preview and
                print pages without clipping.
              </div>
            )}
          </div>
          <input
            aria-label="Report entry source"
            value={entrySource}
            onChange={(e) => setEntrySource(e.target.value)}
            placeholder="Source attribution"
            className="eoc-input adaptive-control text-base"
          />
        </div>
        <button type="submit" className="eoc-button adaptive-control text-sm">
          <PlusCircle size={15} aria-hidden="true" />
          <span>Add Entry to Draft</span>
        </button>
      </form>

      {notice && (
        <div role="status" aria-live="polite" className="text-sm font-semibold px-3.5 py-2.5 rounded-md bg-emerald-950/60 border border-emerald-700 text-emerald-200 flex items-center gap-2">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Staged Entries List */}
      <div className="space-y-2.5">
        <div className="text-sm font-bold text-slate-200">
          Entries in This Report ({entries.length})
        </div>
        {entries.length === 0 ? (
          <p className="text-sm text-slate-300 p-3.5 rounded-lg bg-[#0d182e] border border-[#273b61]">
            Add entries above, pull confirmed Watch Center Logs, or promote any hazard/Gmail signal into this report.
          </p>
        ) : (
          <ul className="space-y-2.5 max-h-72 overflow-y-auto custom-scroll" role="list">
            {entries.map((item, idx) => {
              const isEditing = editingEntryId === item.id;
              const { cleanText, url: entryUrl } = splitEntryTextAndUrl(item.text, item.url);
              const isCopied = copiedEntryId === item.id;
              const popoverPositionClass = idx === 0 ? 'top-full mt-1.5' : 'bottom-full mb-1.5';

              return (
                <li
                  key={item.id}
                  className="p-3.5 rounded-lg bg-[#0d182e] border border-[#273b61] flex items-start justify-between gap-3 text-sm"
                >
                  {isEditing ? (
                    <div className="w-full space-y-2">
                      <textarea
                        aria-label="Edit report entry text"
                        rows={3}
                        autoFocus
                        value={editingEntryText}
                        onChange={(e) => setEditingEntryText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingEntryId(null);
                            setEditingEntryText('');
                          } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                            e.preventDefault();
                            const trimmed = editingEntryText.trim();
                            if (trimmed) {
                              onUpdateEntry(item.id, trimmed);
                              setEditingEntryId(null);
                              setEditingEntryText('');
                              setNotice('Updated report entry in draft.');
                            }
                          }
                        }}
                        className="eoc-input text-base leading-relaxed w-full"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-300">
                          Source: {item.source} · Press Esc to cancel
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntryId(null);
                              setEditingEntryText('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-0 bg-transparent hover:bg-[#162544] text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                          >
                            <X size={13} aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            disabled={!editingEntryText.trim()}
                            onClick={() => {
                              const trimmed = editingEntryText.trim();
                              if (!trimmed) return;
                              onUpdateEntry(item.id, trimmed);
                              setEditingEntryId(null);
                              setEditingEntryText('');
                              setNotice('Updated report entry in draft.');
                            }}
                            className="eoc-button-primary inline-flex items-center gap-1 px-2.5 py-1 text-xs disabled:opacity-50"
                          >
                            <Check size={13} aria-hidden="true" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1 min-w-0 flex-1">
                        {(() => {
                          const isLongText = cleanText.length > 260 || cleanText.split('\n').length > 4;
                          const isExpanded = Boolean(expandedLongEntryIds[item.id]);
                          const displayText =
                            isLongText && !isExpanded
                              ? `${cleanText.slice(0, 260).trimEnd()}...`
                              : cleanText;
                          return (
                            <>
                              <div className="text-base text-slate-100 font-semibold whitespace-pre-wrap break-words leading-relaxed">
                                {!item.verified && (
                                  <span className="text-[#FBBF24] mr-1">[UNCONFIRMED]</span>
                                )}
                                {displayText}
                              </div>
                              {isLongText && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLongEntryIds((prev) => ({
                                      ...prev,
                                      [item.id]: !prev[item.id],
                                    }))
                                  }
                                  aria-expanded={isExpanded}
                                  aria-label={
                                    isExpanded
                                      ? 'Collapse long report entry'
                                      : 'Expand full report entry text'
                                  }
                                  title={
                                    isExpanded
                                      ? 'Collapse long entry preview in staged list (full note remains in report output)'
                                      : 'Expand full multi-line note in staged list'
                                  }
                                  className="text-[11px] font-extrabold text-[#FBBF24] hover:underline bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                                >
                                  {isExpanded
                                    ? 'Collapse note'
                                    : `Show full note (${cleanText.length} chars)`}
                                </button>
                              )}
                            </>
                          );
                        })()}
                        <div className="text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>Source: {item.source}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatReportDateTime24h(item.timestamp, reportTimeZone)}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.sourceType === 'AI-Drafted'
                                ? 'text-amber-200 font-bold'
                                : 'text-emerald-300 font-bold'
                            }
                            title={
                              item.sourceType === 'AI-Drafted'
                                ? 'Auto-populated entry awaiting Watch Officer review'
                                : 'Verified by Watch Officer'
                            }
                          >
                            {item.sourceType === 'AI-Drafted' ? 'AI-Drafted' : 'Human-Verified'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {onVerifyEntry && (!item.verified || item.sourceType === 'AI-Drafted') && (
                          <button
                            type="button"
                            onClick={() => {
                              onVerifyEntry(item.id);
                              setNotice('Entry confirmed and marked Human-Verified.');
                            }}
                            aria-label="Verify entry and mark Human-Verified"
                            title="Confirm source and mark entry Human-Verified"
                            className="p-1.5 rounded-lg border-0 bg-transparent hover:bg-emerald-900/70 text-emerald-300 hover:text-emerald-100 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
                          >
                            <BadgeCheck size={14} aria-hidden="true" />
                          </button>
                        )}
                        {entryUrl && (
                          <div className="relative group inline-flex items-center gap-0.5">
                            <a
                              href={entryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open reference link: ${entryUrl}`}
                              title={`Open link: ${entryUrl}`}
                              className="p-1.5 rounded-lg border-0 bg-transparent hover:bg-[#162544] text-sky-300 hover:text-[#FBBF24] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
                            >
                              <Link2 size={14} aria-hidden="true" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyEntryUrl(item.id, entryUrl)}
                              aria-label={isCopied ? 'Reference URL copied' : `Copy reference URL: ${entryUrl}`}
                              title={isCopied ? 'Copied URL!' : `Copy URL: ${entryUrl}`}
                              className="p-1.5 rounded-lg border-0 bg-transparent hover:bg-[#162544] text-slate-300 hover:text-[#FBBF24] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
                            >
                              {isCopied ? (
                                <Check size={14} className="text-emerald-400" aria-hidden="true" />
                              ) : (
                                <Copy size={14} aria-hidden="true" />
                              )}
                            </button>
                            <div
                              role="tooltip"
                              className={`hidden group-hover:flex group-focus-within:flex absolute right-0 ${popoverPositionClass} z-30 max-w-[min(80vw,22rem)] items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#0b0f19] border border-[#F59E0B]/60 shadow-xl text-[11px] text-slate-100`}
                            >
                              <span className="truncate font-mono text-sky-200">{entryUrl}</span>
                              {isCopied && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-100 font-bold shrink-0">
                                  Copied
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntryId(item.id);
                            setEditingEntryText(cleanText);
                          }}
                          aria-label="Edit report entry"
                          title="Edit report entry"
                          className="p-1.5 rounded-lg border-0 bg-transparent hover:bg-[#162544] text-slate-200 hover:text-[#FBBF24] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingEntryId === item.id) {
                              setEditingEntryId(null);
                              setEditingEntryText('');
                            }
                            onRemoveEntry(item.id);
                          }}
                          aria-label="Remove entry from report"
                          title="Remove entry from report"
                          className="p-1.5 rounded-lg border-0 bg-transparent hover:bg-red-900/80 text-slate-200 hover:text-red-100 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3 pt-2 border-t border-[#243454]">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-end">
          <div className="space-y-1.5">
            <label htmlFor="wr-output-action" className="block text-sm font-bold text-slate-200">
              Output Format &amp; Publish Action
            </label>
            <select
              id="wr-output-action"
              value={outputAction}
              onChange={(e) =>
                setOutputAction(e.target.value as ReportOutputFormat | 'GOOGLE_DOC')
              }
              className="eoc-input adaptive-control text-base font-bold"
            >
              <option value="PDF_PRINT">
                PDF Print Report — {meta.title} (20% Gray Ink-Saving PDF)
              </option>
              <option value="FORMATTED_EMAIL">
                Formatted Email — Single-Line Subject + HTML &amp; Plain Text
              </option>
              <option value="WEB_APP_PUSH">
                Web App Push Notification — Concise Alert Payload
              </option>
              <option value="COMBINATION_PACKAGE">
                Combination Report — Full PDF + Alert Summary + Email Package
              </option>
              <option value="GOOGLE_DOC">Copy &amp; Populate Locked Google Doc Template</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSaveDraft}
              title="Save current work to Saved Drafts without publishing or dispatching"
              className="eoc-button adaptive-control py-2.5 text-sm shrink-0"
            >
              <Save size={15} className="text-[#FBBF24]" aria-hidden="true" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              disabled={outputAction === 'GOOGLE_DOC' && !humanDocSignOff}
              onClick={handleProduceOutput}
              title={`Publish, lock into Published Archive, and deploy ${meta.title}`}
              className="eoc-button-primary adaptive-control py-2.5 text-sm disabled:opacity-50 shrink-0"
            >
              {outputAction === 'FORMATTED_EMAIL' ? (
                <Mail size={15} aria-hidden="true" />
              ) : outputAction === 'WEB_APP_PUSH' ? (
                <Bell size={15} aria-hidden="true" />
              ) : outputAction === 'COMBINATION_PACKAGE' ? (
                <Layers size={15} aria-hidden="true" />
              ) : (
                <Send size={15} aria-hidden="true" />
              )}
              <span>
                {outputAction === 'GOOGLE_DOC'
                  ? 'Publish & Export Google Doc'
                  : outputAction === 'FORMATTED_EMAIL'
                    ? `Publish & Generate ${meta.abbr} Email`
                    : outputAction === 'WEB_APP_PUSH'
                      ? `Publish & Generate ${meta.abbr} Push`
                      : outputAction === 'COMBINATION_PACKAGE'
                        ? `Publish & Deploy ${meta.abbr} Package`
                        : `Publish & Deploy ${meta.title}`}
              </span>
            </button>
          </div>
        </div>

        {outputAction === 'GOOGLE_DOC' && (
          <label className="flex items-center gap-2.5 text-xs font-bold text-slate-100 cursor-pointer">
            <input
              type="checkbox"
              checked={humanDocSignOff}
              onChange={(e) => setHumanDocSignOff(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Human-in-the-Loop Review: I have verified this {meta.title} for Google Docs export.</span>
          </label>
        )}
      </div>

      {/* Regional EOC Status Board (Moved to Bottom of Report Composer) */}
      <div className="pt-3 border-t border-[#243454]">
        <JurisdictionEocStatusBoard
          state={eocStatusState}
          swarms={[]}
          dismissedSwarmCount={0}
          onUpdateJurisdiction={(id, patch) => {
            updateJurisdictionStatus(id, patch);
            setNotice(`Updated ${eocStatusState.jurisdictions[id].name} status to ${patch.status}.`);
          }}
          onUpdateAwc={(patch) => {
            updateSeocAwc(patch);
            setNotice('Updated SEOC Alert & Warning Center operational status.');
          }}
          onAddAwcToReport={() => {
            onAddManualEntry(
              `SEOC ALERT & WARNING CENTER (${eocStatusState.seocAwc.condition.replace('_', ' ')}): ${eocStatusState.seocAwc.headline} — ${eocStatusState.seocAwc.detail}`,
              eocStatusState.seocAwc.sourceLabel || 'WA SEOC Alert & Warning Center',
              true
            );
            setNotice('Added SEOC Alert & Warning Center status notice to this report draft.');
          }}
          onFlyToAwc={() => {
            requestSignalMapFlyTo({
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
            setNotice('Focused Regional Hazard Map on WA SEOC (Camp Murray).');
          }}
        />
      </div>
    </section>
  );
};
