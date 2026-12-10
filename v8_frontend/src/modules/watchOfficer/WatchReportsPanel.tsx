import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  PlusCircle,
  Trash2,
  Download,
  CheckCircle2,
  Eye,
  Send,
} from 'lucide-react';
import { HelpTip } from '../../components/ui/HelpTip';
import watchReportTemplateHtml from './templates/watch-report.html?raw';
import { escapeTemplateText, populateLockedTemplate } from '../sitrep/lockedTemplateEngine';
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
  buildIcs201BriefingSectionHtml,
  buildOptionalMapSectionHtml,
  buildWatchReportGoogleDocTokens,
  createDefaultMapAttachment,
  generateWatchReportId,
  syncReportTitleForTypeSwitch,
  type Ics201BriefingHeader,
  type OptionalReportMapAttachment,
} from './ics201ReportModel';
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
  onRemoveEntry,
  onPullWatchLogs,
  onProduceReport,
}) => {
  const meta = WATCH_REPORT_LABELS[reportType];
  const isIcs201Style = reportType === 'SPOT_REPORT' || reportType === 'INCIDENT_REPORT';

  const [title, setTitle] = useState(`${meta.title} — ${missionName}`);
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
  const [reportDateTime, setReportDateTime] = useState(() => new Date().toISOString());
  const [locationArea, setLocationArea] = useState('Edmonds / South Snohomish County (98026)');
  const [currentSituation, setCurrentSituation] = useState('');
  const [initialActions, setInitialActions] = useState('');
  const [factsVerified, setFactsVerified] = useState(true);
  const [mapAttachment, setMapAttachment] = useState<OptionalReportMapAttachment>(
    createDefaultMapAttachment
  );
  const [showPreview, setShowPreview] = useState(false);

  const [entryText, setEntryText] = useState('');
  const [entrySource, setEntrySource] = useState('Watch Officer Desk');
  const [outputAction, setOutputAction] = useState<'PRINT_PDF' | 'GOOGLE_DOC'>('PRINT_PDF');
  const [humanDocSignOff, setHumanDocSignOff] = useState(false);
  const [notice, setNotice] = useState('');

  const ics201Header: Ics201BriefingHeader = useMemo(
    () => ({
      incidentEventName: missionName,
      reportType,
      reportId: reportId.trim() || generateWatchReportId(reportType),
      dateTimeIso: reportDateTime,
      locationArea: locationArea.trim() || 'Jurisdiction-Wide',
      currentSituationAndImpacts:
        currentSituation.trim() || 'See attached verified operational entries below.',
      initialActionsAndStatus:
        initialActions.trim() || 'Watch Center monitoring feeds and coordinating field verification.',
      factsVerified,
    }),
    [
      missionName,
      reportType,
      reportId,
      reportDateTime,
      locationArea,
      currentSituation,
      initialActions,
      factsVerified,
    ]
  );

  const renderedReportHtml = useMemo(() => {
    const cleanTitle = title.trim() || meta.title;
    const cleanOp = opPeriod.trim() || 'OP-1';
    const rowsHtml = entries
      .map(
        (item) => `<tr>
          <td>${escapeTemplateText(new Date(item.timestamp).toLocaleString())}</td>
          <td>${item.verified ? 'Confirmed' : '[UNCONFIRMED]'}</td>
          <td>${escapeTemplateText(item.text)}</td>
          <td>${escapeTemplateText(item.source)}</td>
        </tr>`
      )
      .join('\n');

    const ics201Html = isIcs201Style ? buildIcs201BriefingSectionHtml(ics201Header) : '';
    const mapHtml = isIcs201Style ? buildOptionalMapSectionHtml(mapAttachment) : '';
    const summarySection =
      !isIcs201Style && currentSituation.trim()
        ? `<section aria-labelledby="summary-heading"><h2 id="summary-heading">Watch Assessment &amp; Summary</h2><p>${escapeTemplateText(currentSituation.trim())}</p></section>`
        : '';

    return populateLockedTemplate(
      watchReportTemplateHtml,
      {
        REPORT_TITLE: cleanTitle,
        REPORT_TYPE_LABEL: meta.title,
        REPORT_ID: ics201Header.reportId,
        MISSION_NAME: missionName,
        MISSION_NUMBER: missionNumber,
        OPERATIONAL_PERIOD: cleanOp,
        LOCATION_AREA: ics201Header.locationArea,
        PREPARED_BY: preparedBy,
        PREPARED_AT: new Date(reportDateTime).toLocaleString(),
        ENTRY_COUNT: String(entries.length),
      },
      {
        EXERCISE_BANNER: isExerciseMode
          ? '<div class="exercise-banner" role="alert">EXERCISE REPORT — DRILL DATA ONLY</div>'
          : '',
        ICS201_BRIEFING_SECTION: ics201Html,
        MAP_SECTION: mapHtml,
        SUMMARY_SECTION: summarySection,
        REPORT_ROWS: rowsHtml || '<tr><td colspan="4">No entries attached.</td></tr>',
      }
    );
  }, [
    title,
    meta.title,
    opPeriod,
    entries,
    isIcs201Style,
    ics201Header,
    mapAttachment,
    currentSituation,
    missionName,
    missionNumber,
    preparedBy,
    reportDateTime,
    isExerciseMode,
  ]);

  const handleExportLockedGoogleDoc = async () => {
    if (!humanDocSignOff) return;
    const cleanTitle = title.trim() || meta.title;
    const cleanOp = opPeriod.trim() || 'OP-1';
    const templateKind =
      reportType === 'INCIDENT_REPORT'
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
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryText.trim()) return;
    onAddManualEntry(entryText.trim(), entrySource.trim() || 'Watch Officer Desk', true);
    setEntryText('');
    setNotice('Entry added to current report draft.');
  };

  const handlePrintAndSave = () => {
    const cleanTitle = title.trim() || meta.title;
    const cleanOp = opPeriod.trim() || 'OP-1';
    const summaryText = `${ics201Header.reportId} (${ics201Header.locationArea}): ${
      currentSituation.trim() || `${entries.length} operational item(s) compiled.`
    }`;
    onProduceReport(cleanTitle, cleanOp, summaryText);

    const win = window.open('', '_blank', 'width=900,height=950');
    if (win) {
      win.document.open();
      win.document.write(renderedReportHtml);
      win.document.close();
      win.focus();
      win.print();
    }
    setNotice(
      `${meta.title} (${ics201Header.reportId}) saved to Watch Center Log and rendered in the locked ICS-201 report template.`
    );
  };

  return (
    <section aria-labelledby="watch-reports-heading" className="glass-card adaptive-card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="watch-reports-heading" className="text-lg font-extrabold text-[#f1f5f9] flex items-center gap-2">
            <FileText size={18} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Watch Officer Reports Builder</span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">{meta.subtitle}</p>
        </div>

        <HelpTip
          label="Report Help"
          text="Choose Spot Report, Incident Report, or Daily SA Report below. Spot and Incident Reports include an ICS-201 briefing header and an optional map attachment that is cleanly omitted when toggled off."
        />
      </div>

      {/* Consolidated Report Type Pull-Down + Preview Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-end">
        <div className="space-y-1">
          <label htmlFor="wr-report-type" className="block text-xs font-bold text-slate-200">
            Report Type
          </label>
          <select
            id="wr-report-type"
            value={reportType}
            onChange={(e) => handleTypeSwitch(e.target.value as WatchReportType)}
            className="eoc-input adaptive-control text-sm font-extrabold"
          >
            {(['SPOT_REPORT', 'INCIDENT_REPORT', 'DAILY_SA_REPORT'] as WatchReportType[]).map((type) => (
              <option key={type} value={type}>
                {WATCH_REPORT_LABELS[type].title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowPreview((p) => !p)}
          aria-pressed={showPreview}
          className="eoc-button adaptive-control text-xs shrink-0"
        >
          <Eye size={14} className="text-[#FBBF24]" aria-hidden="true" />
          <span>{showPreview ? 'Hide Preview' : 'Preview Locked Report'}</span>
        </button>
      </div>

      {/* ICS-201 Style Briefing Header Fields */}
      <div className="p-4 rounded-xl bg-[#0b0f19] border border-[#F59E0B]/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-[#FBBF24]">
            {isIcs201Style ? 'ICS-201 Style Briefing Header' : 'Report Header Metadata'}
          </span>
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
              Incident / Event Name &amp; Report Title
            </label>
            <input
              id="wr-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="eoc-input adaptive-control text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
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
              onChange={(e) =>
                setReportDateTime(
                  e.target.value ? new Date(e.target.value).toISOString() : new Date().toISOString()
                )
              }
              className="eoc-input adaptive-control text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="wr-notes" className="block text-xs font-bold text-slate-200">
              Current Situation &amp; Impacts
            </label>
            <textarea
              id="wr-notes"
              rows={2}
              value={currentSituation}
              onChange={(e) => setCurrentSituation(e.target.value)}
              placeholder="What happened, current weather/hazard conditions, utility or life-safety impacts..."
              className="eoc-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="wr-actions" className="block text-xs font-bold text-slate-200">
              Initial Actions &amp; Operational Status
            </label>
            <textarea
              id="wr-actions"
              rows={2}
              value={initialActions}
              onChange={(e) => setInitialActions(e.target.value)}
              placeholder="Notifications issued, standby crews/generators staged, EOC posture..."
              className="eoc-input text-xs"
            />
          </div>
        </div>
      </div>

      {/* Optional Map Attachment (Spot Report & Incident Report) */}
      {isIcs201Style && (
        <OptionalMapAttachmentEditor map={mapAttachment} onChange={setMapAttachment} />
      )}

      {/* Live Locked Template Preview */}
      {showPreview && (
        <div className="rounded-xl overflow-hidden border border-[#F59E0B]/45 bg-white">
          <div className="bg-[#0b0f19] text-[#FBBF24] px-3 py-2 text-xs font-extrabold flex items-center justify-between">
            <span>LOCKED REPORT PRINT PREVIEW (20% GRAY INK-SAVING TEMPLATE)</span>
            <span>{isIcs201Style && mapAttachment.enabled ? 'Map Block Included' : 'Map Block Omitted'}</span>
          </div>
          <iframe
            title="Locked Watch Report Preview"
            srcDoc={renderedReportHtml}
            className="w-full h-[30rem] bg-white border-0"
          />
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
            {entries.map((item) => (
              <li key={item.id} className="p-3 rounded-lg bg-[#0d182e] border border-[#273b61] flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="text-slate-100 font-semibold">
                    {!item.verified && <span className="text-[#FBBF24] mr-1">[UNCONFIRMED]</span>}
                    {item.text}
                  </div>
                  <div className="text-slate-300">
                    Source: {item.source} · {new Date(item.timestamp).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveEntry(item.id)}
                  aria-label="Remove entry from report"
                  className="p-1.5 rounded bg-[#162544] hover:bg-red-900 text-slate-200 cursor-pointer shrink-0"
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 pt-2 border-t border-[#243454]">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 items-end">
          <div className="space-y-1">
            <label htmlFor="wr-output-action" className="block text-xs font-bold text-slate-200">
              Publish / Export Action
            </label>
            <select
              id="wr-output-action"
              value={outputAction}
              onChange={(e) => setOutputAction(e.target.value as 'PRINT_PDF' | 'GOOGLE_DOC')}
              className="eoc-input adaptive-control text-sm font-bold"
            >
              <option value="PRINT_PDF">Produce &amp; Print {meta.title} (20% Gray Ink-Saving PDF)</option>
              <option value="GOOGLE_DOC">Copy &amp; Populate Locked Google Doc Template</option>
            </select>
          </div>

          <button
            type="button"
            disabled={outputAction === 'GOOGLE_DOC' && !humanDocSignOff}
            onClick={() => {
              if (outputAction === 'GOOGLE_DOC') {
                handleExportLockedGoogleDoc();
              } else {
                handlePrintAndSave();
              }
            }}
            className="eoc-button-primary adaptive-control py-2.5 text-sm disabled:opacity-50 shrink-0"
          >
            <Send size={15} aria-hidden="true" />
            <span>{outputAction === 'GOOGLE_DOC' ? 'Export Locked Google Doc' : `Produce ${meta.title}`}</span>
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
