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
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import { useClientBranding } from '../../config/clientBrandingStore';
import { useActivation } from '../../context/ActivationContext';
import { splitEntryTextAndUrl } from './watchReportDraftStore';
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
  deduplicateTitleDateStamp,
  formatWatchReportTitle,
  generateWatchReportId,
  REPORT_URGENCY_TAGS,
  syncReportTitleForTypeSwitch,
  syncReportTitleUrgencyAndDate,
  type Ics201BriefingHeader,
} from './ics201ReportModel';
import { useWatchReportMapDraft } from './reportMapAttachmentStore';
import {
  buildCombinationReportPackage,
  buildFormattedEmailReport,
  buildPdfPrintReportHtml,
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

interface WatchReportsPanelProps {
  reportType: WatchReportType;
  onChangeReportType: (type: WatchReportType) => void;
  missionName: string;
  missionNumber: string;
  isExerciseMode: boolean;
  preparedBy: string;
  entries: WatchReportEntry[];
  onAddManualEntry: (text: string, source: string, verified: boolean) => void;
  onUpdateEntry: (id: string, text: string) => void;
  onRemoveEntry: (id: string) => void;
  onPullWatchLogs: () => number;
  onProduceReport: (title: string, opPeriod: string, summaryNotes: string) => void;
}

export const WatchReportsPanel: React.FC<WatchReportsPanelProps> = ({
  reportType,
  onChangeReportType,
  missionName,
  missionNumber,
  isExerciseMode,
  preparedBy,
  entries,
  onAddManualEntry,
  onUpdateEntry,
  onRemoveEntry,
  onPullWatchLogs,
  onProduceReport,
}) => {
  const meta = WATCH_REPORT_LABELS[reportType];
  const isIcs201Style = reportType !== 'DAILY_SA_REPORT';
  const { resolved: activeBranding } = useClientBranding();
  const { levelMeta } = useActivation();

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

  const [reportDateTime, setReportDateTime] = useState(() => new Date().toISOString());
  const [urgencyTag, setUrgencyTag] = useState<string>('INCIDENT MONITORING');
  const [title, setTitle] = useState(() =>
    formatWatchReportTitle({
      reportType,
      subject: missionName,
      dateIso: new Date(),
      urgencyTag: 'INCIDENT MONITORING',
    })
  );
  const [reportId, setReportId] = useState(() => generateWatchReportId(reportType));
  const prevReportTypeRef = useRef<WatchReportType>(reportType);

  useEffect(() => {
    if (prevReportTypeRef.current !== reportType) {
      const prevType = prevReportTypeRef.current;
      prevReportTypeRef.current = reportType;
      setTitle((current) => syncReportTitleForTypeSwitch(current, prevType, reportType, missionName));
      setReportId(generateWatchReportId(reportType));
    }
  }, [reportType, missionName]);
  const [opPeriod, setOpPeriod] = useState('OP-1');
  const [locationArea, setLocationArea] = useState('Edmonds / South Snohomish County (98026)');
  const [schemaData, setSchemaData] = useState<ReportTypeSchemaData>(() =>
    createDefaultReportSchemaData(levelMeta.title)
  );
  const [factsVerified, setFactsVerified] = useState(true);
  const [mapAttachment, setMapAttachment] = useWatchReportMapDraft(isExerciseMode ? 1 : 0);
  const [showPreview, setShowPreview] = useState(false);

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
      reportId: reportId.trim() || generateWatchReportId(reportType),
      dateTimeIso: reportDateTime,
      locationArea: locationArea.trim() || 'Jurisdiction-Wide',
      currentSituationAndImpacts:
        activeSituationSummary.trim() || 'See attached verified operational entries below.',
      initialActionsAndStatus:
        activeInitialActions.trim() || 'Watch Center monitoring feeds and coordinating field verification.',
      factsVerified,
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
    ]
  );

  const reportPackageInput: WatchReportPackageInput = useMemo(
    () => ({
      reportType,
      reportTitle: title,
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
    }),
    [
      reportType,
      title,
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
    ]
  );

  const renderedReportHtml = useMemo(
    () =>
      outputAction === 'COMBINATION_PACKAGE'
        ? buildCombinationReportPackage(reportPackageInput, watchReportTemplateHtml).pdfHtml
        : buildPdfPrintReportHtml(reportPackageInput, watchReportTemplateHtml),
    [outputAction, reportPackageInput]
  );

  const formattedEmailOutput = useMemo(
    () => buildFormattedEmailReport(reportPackageInput),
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
    setTitle((current) => syncReportTitleForTypeSwitch(current, prev, next, missionName));
    setReportId(generateWatchReportId(next));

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

  const handleProduceOutput = async () => {
    if (outputAction === 'GOOGLE_DOC') {
      await handleExportLockedGoogleDoc();
      return;
    }

    const cleanTitle = resolveCleanReportSubject(reportPackageInput);
    const cleanOp = opPeriod.trim() || 'OP-1';
    const seqSuffix =
      reportType === 'SPOT_REPORT'
        ? ` (${formatSpotSequenceBadge(schemaData.spot.sequenceNumber)})`
        : '';
    const summaryText = `${ics201Header.reportId}${seqSuffix} [${outputAction}] (${ics201Header.locationArea}): ${
      activeSituationSummary.trim() || `${entries.length} operational item(s) compiled.`
    }`;
    onProduceReport(cleanTitle, cleanOp, summaryText);

    if (outputAction === 'PDF_PRINT') {
      openPrintWindow(buildPdfPrintReportHtml(reportPackageInput, watchReportTemplateHtml));
      setNotice(
        `${meta.title} (${ics201Header.reportId}) saved to Watch Center Log and opened in the locked PDF print template.`
      );
      return;
    }

    if (outputAction === 'COMBINATION_PACKAGE') {
      const combo = buildCombinationReportPackage(reportPackageInput, watchReportTemplateHtml);
      openPrintWindow(combo.pdfHtml);
      setShowPreview(true);
      setNotice(
        `Combination Report Package (${ics201Header.reportId}) logged, opened for PDF print, and ready with Email + Push summaries below.`
      );
      return;
    }

    if (outputAction === 'FORMATTED_EMAIL') {
      await copyPlainString(
        `Subject: ${formattedEmailOutput.subject}\n\n${formattedEmailOutput.plainTextBody}`,
        'Formatted Email (Subject + Body)'
      );
      setShowPreview(true);
      return;
    }

    if (outputAction === 'WEB_APP_PUSH') {
      await copyPlainString(
        JSON.stringify(webAppPushOutput, null, 2),
        'Web App Push Notification JSON payload'
      );
      setShowPreview(true);
    }
  };

  return (
    <section aria-labelledby="watch-reports-heading" className="glass-card adaptive-card pt-2.5! space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
        <h2
          id="watch-reports-heading"
          className="justify-self-start text-xl sm:text-2xl font-extrabold tracking-wider uppercase text-[#f1f5f9] text-left whitespace-nowrap"
        >
          REPORT BUILDER
        </h2>

        {/* Four Larger Document/Page Icons Centered Inline */}
        <div
          role="radiogroup"
          aria-label="Report Type"
          className="justify-self-center flex flex-wrap items-center justify-center gap-3 sm:gap-5"
        >
          {reportTypeButtons.map(({ type, abbr, fullName }) => {
            const isSelected = reportType === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={fullName}
                title={fullName}
                onClick={() => handleTypeSwitch(type)}
                className={`cem-report-page-btn${isSelected ? ' cem-report-page-btn--active' : ''}`}
              >
                <svg
                  width={48}
                  height={56}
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
                    y="36"
                    textAnchor="middle"
                    fontSize={abbr.length >= 4 ? '11.2' : '14'}
                  >
                    {abbr}
                  </text>
                  <line className="page-rule" x1="13" y1="45.5" x2="35" y2="45.5" />
                </svg>
              </button>
            );
          })}
        </div>

        <div className="justify-self-end flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            aria-pressed={showPreview}
            aria-label={showPreview ? 'Hide Locked Report Preview' : 'Preview Locked Report'}
            title={showPreview ? 'Hide Locked Report Preview' : 'Preview Locked Report'}
            className={`adaptive-control inline-flex items-center justify-center p-1.5 rounded-lg border-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24] ${
              showPreview
                ? 'bg-[#FBBF24] text-[#05070a]'
                : 'bg-transparent text-slate-200 hover:bg-[#162544] hover:text-[#FBBF24]'
            }`}
          >
            <Eye size={19} aria-hidden="true" />
          </button>
          <HelpTip
            label="Report Help"
            text="Select Spot Report (SR), Incident Report (IR), Daily Situational Awareness Report (DSAR), or Initial Operating Report (IOR). Operational reports include an ICS-201 briefing header and optional map attachment."
          />
        </div>
      </div>

      {/* NIMS Report Header & Type-Specific Schema Fields */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#F59E0B]/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
              {meta.title} ({meta.abbr})
            </span>
            {activeBranding.operatingMode !== 'CASCADIA_DIRECT' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#162544] border border-[#355080] text-[11px] font-bold text-sky-200">
                <Building2 size={11} aria-hidden="true" />
                <span>
                  {activeBranding.operatingAuthorityLine || activeBranding.headerOrganization}
                </span>
              </span>
            )}
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-100 cursor-pointer">
            <input
              type="checkbox"
              checked={factsVerified}
              onChange={(e) => setFactsVerified(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>
              {factsVerified ? 'Verified Facts' : 'Uncorroborated (Auto-Tagged [UNCONFIRMED])'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="wr-title" className="block text-xs font-bold text-slate-200">
              Report Title ([TYPE]: [SUBJECT] - [YYYY-MM-DD] [[URGENCY]])
            </label>
            <input
              id="wr-title"
              value={title}
              onChange={(e) => setTitle(e.target.value.replace(/[\r\n]+/g, ' '))}
              onBlur={() => setTitle((current) => deduplicateTitleDateStamp(current))}
              className="eoc-input adaptive-control text-sm font-bold whitespace-nowrap"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="space-y-1">
              <label htmlFor="wr-urgency" className="block text-xs font-bold text-slate-200">
                Urgency / Action Tag
              </label>
              <select
                id="wr-urgency"
                value={
                  REPORT_URGENCY_TAGS.includes(urgencyTag as (typeof REPORT_URGENCY_TAGS)[number])
                    ? urgencyTag
                    : 'CUSTOM'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'CUSTOM') return;
                  setUrgencyTag(val);
                  setTitle((current) =>
                    syncReportTitleUrgencyAndDate(
                      current,
                      reportType,
                      missionName,
                      reportDateTime,
                      val
                    )
                  );
                }}
                className="eoc-input adaptive-control text-xs font-bold"
              >
                {REPORT_URGENCY_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="wr-id" className="block text-xs font-bold text-slate-200">
                Report ID
              </label>
              <input
                id="wr-id"
                value={reportId}
                onChange={(e) => setReportId(e.target.value)}
                className="eoc-input adaptive-control text-xs"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="wr-op" className="block text-xs font-bold text-slate-200">
                Op Period
              </label>
              <input
                id="wr-op"
                value={opPeriod}
                onChange={(e) => setOpPeriod(e.target.value)}
                className="eoc-input adaptive-control text-xs"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="wr-location" className="block text-xs font-bold text-slate-200">
              Location / Affected Area
            </label>
            <input
              id="wr-location"
              value={locationArea}
              onChange={(e) => setLocationArea(e.target.value)}
              placeholder="e.g., Shoreline / Edmonds / ZIP 98026"
              className="eoc-input adaptive-control text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="wr-datetime" className="block text-xs font-bold text-slate-200">
              Report Date &amp; Time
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
                setTitle((current) =>
                  syncReportTitleUrgencyAndDate(
                    current,
                    reportType,
                    missionName,
                    nextIso,
                    urgencyTag
                  )
                );
              }}
              className="eoc-input adaptive-control text-xs"
            />
          </div>
        </div>

        <ReportTypeSchemaFields
          reportType={reportType}
          schema={schemaData}
          onChange={setSchemaData}
        />
      </div>

      {/* Optional Map Attachment (SR, IR, IOR) */}
      {isIcs201Style && (
        <OptionalMapAttachmentEditor map={mapAttachment} onChange={setMapAttachment} />
      )}

      {/* Multi-Format Live Report Preview */}
      {showPreview && (
        <div className="rounded-xl overflow-hidden border border-[#F59E0B]/45 bg-[#0b0f19]">
          <div className="bg-[#0b0f19] text-[#FBBF24] px-3 py-2 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 border-b border-[#243454]">
            <span>
              {outputAction === 'FORMATTED_EMAIL'
                ? 'FORMATTED EMAIL PREVIEW (SINGLE-LINE SUBJECT + HTML / PLAIN TEXT)'
                : outputAction === 'WEB_APP_PUSH'
                  ? 'WEB APP PUSH NOTIFICATION PAYLOAD PREVIEW'
                  : outputAction === 'COMBINATION_PACKAGE'
                    ? 'COMBINATION REPORT PACKAGE PREVIEW (FULL REPORT + ALERT + EMAIL)'
                    : 'LOCKED REPORT PRINT PREVIEW (20% GRAY INK-SAVING PDF)'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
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
            <div className="bg-white">
              <div className="px-3 py-2 bg-[#f1f5f9] border-b border-slate-300 text-xs text-slate-900 truncate">
                <strong>Subject:</strong> {formattedEmailOutput.subject}
              </div>
              {emailPreviewTab === 'HTML' ? (
                <iframe
                  title="Formatted Email Report Preview"
                  srcDoc={formattedEmailOutput.htmlBody}
                  className="w-full h-[28rem] bg-white border-0"
                />
              ) : (
                <pre className="p-4 text-xs text-slate-900 bg-white overflow-auto max-h-[28rem] whitespace-pre-wrap">
                  {formattedEmailOutput.plainTextBody}
                </pre>
              )}
            </div>
          ) : outputAction === 'WEB_APP_PUSH' ? (
            <div className="p-4 space-y-3 bg-[#0d182e]">
              <div className="p-3.5 rounded-xl bg-[#0b0f19] border-l-4 border-[#FBBF24] border border-[#2c3e66] space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase text-[#FBBF24]">
                  <span>
                    {webAppPushOutput.organization} · {webAppPushOutput.reportAbbr} ·{' '}
                    {webAppPushOutput.urgencyTag}
                  </span>
                  <span className="text-slate-300">
                    {new Date(webAppPushOutput.timestampIso).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-sm font-extrabold text-slate-100 truncate">
                  {webAppPushOutput.title}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{webAppPushOutput.body}</p>
                <div className="text-[11px] font-bold text-sky-300">
                  Action: {webAppPushOutput.actionLabel} ({webAppPushOutput.actionHref})
                </div>
              </div>
              <pre className="p-3 rounded-lg bg-[#05070a] border border-[#243454] text-[11px] text-slate-200 overflow-x-auto">
                {JSON.stringify(webAppPushOutput, null, 2)}
              </pre>
            </div>
          ) : (
            <iframe
              title="Locked Watch Report Preview"
              srcDoc={renderedReportHtml}
              className="w-full h-[30rem] bg-white border-0"
            />
          )}
        </div>
      )}

      {/* Add Direct Entry to Report */}
      <form onSubmit={handleAddEntry} className="p-3.5 rounded-lg bg-[#0d182e] border border-[#273b61] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#FBBF24]">Add Entry to {meta.title}</span>
          <button
            type="button"
            onClick={() => {
              const added = onPullWatchLogs();
              setNotice(`Pulled ${added} confirmed Watch Center Log entries into this report.`);
            }}
            className="eoc-button adaptive-control px-2.5 py-1 text-xs"
          >
            <Download size={13} aria-hidden="true" />
            <span>Pull Confirmed Watch Logs</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_11rem] gap-2">
          <input
            aria-label="Report entry details"
            value={entryText}
            onChange={(e) => setEntryText(e.target.value)}
            placeholder="Add verified fact, update, or action item..."
            className="eoc-input adaptive-control text-xs"
          />
          <input
            aria-label="Report entry source"
            value={entrySource}
            onChange={(e) => setEntrySource(e.target.value)}
            placeholder="Source attribution"
            className="eoc-input adaptive-control text-xs"
          />
        </div>
        <button type="submit" className="eoc-button adaptive-control text-xs">
          <PlusCircle size={14} aria-hidden="true" />
          <span>Add Entry to Draft</span>
        </button>
      </form>

      {notice && (
        <div role="status" aria-live="polite" className="text-xs font-semibold px-3 py-2 rounded-md bg-emerald-950/60 border border-emerald-700 text-emerald-200 flex items-center gap-1.5">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Staged Entries List */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-200">
          Entries in This Report ({entries.length})
        </div>
        {entries.length === 0 ? (
          <p className="text-xs text-slate-300 p-3 rounded-lg bg-[#0d182e] border border-[#273b61]">
            Add entries above, pull confirmed Watch Center Logs, or promote any hazard/Gmail signal into this report.
          </p>
        ) : (
          <ul className="space-y-2 max-h-60 overflow-y-auto custom-scroll" role="list">
            {entries.map((item, idx) => {
              const isEditing = editingEntryId === item.id;
              const { cleanText, url: entryUrl } = splitEntryTextAndUrl(item.text, item.url);
              const isCopied = copiedEntryId === item.id;
              const popoverPositionClass = idx === 0 ? 'top-full mt-1.5' : 'bottom-full mb-1.5';

              return (
                <li
                  key={item.id}
                  className="p-3 rounded-lg bg-[#0d182e] border border-[#273b61] flex items-start justify-between gap-3 text-xs"
                >
                  {isEditing ? (
                    <div className="w-full space-y-2">
                      <textarea
                        aria-label="Edit report entry text"
                        rows={2}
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
                        className="eoc-input text-xs w-full"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-300">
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
                        <div className="text-slate-100 font-semibold break-words">
                          {!item.verified && <span className="text-[#FBBF24] mr-1">[UNCONFIRMED]</span>}
                          {cleanText}
                        </div>
                        <div className="text-slate-300">
                          Source: {item.source} · {new Date(item.timestamp).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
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
          <div className="space-y-1">
            <label htmlFor="wr-output-action" className="block text-xs font-bold text-slate-200">
              Output Format &amp; Publish Action
            </label>
            <select
              id="wr-output-action"
              value={outputAction}
              onChange={(e) =>
                setOutputAction(e.target.value as ReportOutputFormat | 'GOOGLE_DOC')
              }
              className="eoc-input adaptive-control text-sm font-bold"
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

          <button
            type="button"
            disabled={outputAction === 'GOOGLE_DOC' && !humanDocSignOff}
            onClick={handleProduceOutput}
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
                ? 'Export Locked Google Doc'
                : outputAction === 'FORMATTED_EMAIL'
                  ? `Generate ${meta.abbr} Email`
                  : outputAction === 'WEB_APP_PUSH'
                    ? `Generate ${meta.abbr} Push`
                    : outputAction === 'COMBINATION_PACKAGE'
                      ? `Produce ${meta.abbr} Combination`
                      : `Produce ${meta.title}`}
            </span>
          </button>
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
    </section>
  );
};
