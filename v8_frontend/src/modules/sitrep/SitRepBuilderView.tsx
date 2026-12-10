import React, { useMemo, useState } from 'react';
import { FileText, Printer, ShieldCheck, AlertTriangle, Copy } from 'lucide-react';
import templateHtml from './templates/executive-sitrep.html?raw';
import {
  buildLockedGoogleDocCopyWorkflow,
  dispatchGoogleWorkspaceAction,
} from '../../services/googleWorkspace/workspaceConnectorClient';
import {
  createDefaultLifelines,
  validateExecutiveSitRepPayload,
  type DistributionScope,
  type ExecutiveSitRepPayload,
  type FemaLifelineEntry,
  type LifelineStatus,
  type LineOfEffort,
} from './types/ExecutiveSitRepPayload';
import { renderExecutiveSitRepHtml, sanitizeSitRepForScope } from './sitrepSanitizer';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { generateUuidV7 } from '../../db/uuidv7';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import { useExercise } from '../../context/ExerciseContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { summarizeIncidentFinance } from '../finance/financeCalculator';
import { HelpTip } from '../../components/ui/HelpTip';

export const SitRepBuilderView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode } = useExercise();
  const session = getActiveOperatorSession();

  const incidentId = isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID;
  const incident = snapshot.incidents.find((i) => i.id === incidentId) || snapshot.incidents[0];

  const [scope, setScope] = useState<DistributionScope>('INTERNAL_SOVEREIGN');
  const [opPeriod, setOpPeriod] = useState('OP-1');
  const [includeUnconfirmed, setIncludeUnconfirmed] = useState(true);
  const [lifelines, setLifelines] = useState<FemaLifelineEntry[]>(createDefaultLifelines);
  const [linesOfEffort, setLinesOfEffort] = useState<LineOfEffort[]>([
    {
      objective: 'Maintain continuous Watch Center monitoring and verified fact dissemination.',
      leadSection: 'Planning / Watch Center',
      status: 'IN_PROGRESS',
      nextMilestone: 'Next Operational Period Briefing',
    },
  ]);
  const [publishNotice, setPublishNotice] = useState('');
  const [docsSignOff, setDocsSignOff] = useState(false);

  const scopedLogs = snapshot.incident_logs.filter((l) => l.is_exercise === exerciseFlag);
  const scopedCosts = snapshot.cost_entries.filter((c) => c.is_exercise === exerciseFlag);
  const scopedAllocs = snapshot.mission_allocations.filter((a) => a.is_exercise === exerciseFlag);
  const activeThreshold = snapshot.fema_thresholds.slice().sort((a, b) => b.fiscal_year - a.fiscal_year)[0];

  const financeSummary = useMemo(
    () =>
      summarizeIncidentFinance(
        scopedCosts,
        scopedAllocs,
        snapshot.personnel_roster,
        snapshot.resource_catalog,
        activeThreshold,
        'RESPONSE'
      ),
    [scopedCosts, scopedAllocs, snapshot.personnel_roster, snapshot.resource_catalog, activeThreshold]
  );

  const payload: ExecutiveSitRepPayload = useMemo(() => {
    const candidateLogs = scopedLogs
      .filter((l) => l.verification_status === 'VERIFIED' || (includeUnconfirmed && l.verification_status === 'UNCONFIRMED'))
      .slice(-4)
      .reverse();

    const blufBullets =
      candidateLogs.length > 0
        ? candidateLogs.map((l) => ({
            text: l.summary,
            sourceAttribution: l.source_attribution,
            timestamp: l.entry_timestamp,
            verified: l.verification_status === 'VERIFIED',
            isProtectedTribalData: l.is_protected_tribal_data === 1,
          }))
        : [
            {
              text: 'Watch Center active; awaiting verified operational log entries for this operational period.',
              sourceAttribution: 'Cascadia EM Watch Center',
              timestamp: new Date().toISOString(),
              verified: true,
              isProtectedTribalData: false,
            },
          ];

    const raw: ExecutiveSitRepPayload = {
      reportId: generateUuidV7(),
      incidentNumber: incident?.incident_number || 'CEM-0001',
      incidentName: incident?.name || 'Cascadia Watch Center Operations',
      operationalPeriod: opPeriod,
      preparedBy: session.actorId,
      preparedAt: new Date().toISOString(),
      isExercise: isExerciseMode,
      distributionScope: scope,
      blufBullets,
      femaLifelines: lifelines,
      linesOfEffort,
      internalCostMeter: {
        fiscalYear: activeThreshold?.fiscal_year ?? new Date().getFullYear(),
        standbyTotalUsd: financeSummary.standbyTotalUsd,
        responseTotalUsd: financeSummary.responseTotalUsd,
        recoveryTotalUsd: financeSummary.recoveryTotalUsd,
        grandTotalUsd: financeSummary.grandTotalUsd,
        thresholdUsd: financeSummary.thresholdUsd,
        thresholdPercent: financeSummary.thresholdPercent,
      },
      redactedFieldCount: 0,
    };

    return sanitizeSitRepForScope(raw);
  }, [scopedLogs, includeUnconfirmed, incident, opPeriod, session.actorId, isExerciseMode, scope, lifelines, linesOfEffort, activeThreshold, financeSummary]);

  const validation = useMemo(() => validateExecutiveSitRepPayload(payload), [payload]);
  const renderedHtml = useMemo(() => renderExecutiveSitRepHtml(payload, templateHtml), [payload]);

  const updateLifeline = (index: number, patch: Partial<FemaLifelineEntry>) => {
    setLifelines((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handlePrintPdf = () => {
    if (!validation.valid) return;
    localLedger.appendAudit({
      tenant_id: localLedger.getTenantId(),
      is_exercise: exerciseFlag,
      event_type: scope === 'SHARED_COP' ? 'COP_EXPORT' : 'SITREP_PUBLISH',
      entity_table: 'incidents',
      entity_id: incidentId,
      actor_id: session.actorId,
      source_type: 'Human-Verified',
      before_json: null,
      after_json: JSON.stringify({
        distributionScope: scope,
        hasInternalCostMeter: Boolean(payload.internalCostMeter),
        redactedFieldCount: payload.redactedFieldCount,
      }),
    });

    const printWin = window.open('', '_blank', 'width=900,height=1050');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(renderedHtml);
      printWin.document.close();
      printWin.focus();
      printWin.print();
    }
    setPublishNotice(
      `Situation Report saved (${scope === 'SHARED_COP' ? 'Shared Partner View' : 'Agency Internal'}) — cost details ${
        payload.internalCostMeter ? 'included' : 'stripped'
      }, ${payload.redactedFieldCount} protected Tribal record(s) redacted.`
    );
  };

  const handleCopyGoogleDocsTokens = async () => {
    if (!validation.valid || !docsSignOff) return;
    const workflow = buildLockedGoogleDocCopyWorkflow({
      templateKind: 'EXECUTIVE_SITREP',
      documentTitle: `Executive Situation Report — ${payload.incidentName} (${payload.operationalPeriod})`,
      approvedBy: session.actorId,
      isExercise: isExerciseMode,
      distributionScope: scope,
      rawTokens: {
        INCIDENT_NAME: payload.incidentName,
        INCIDENT_NUMBER: payload.incidentNumber,
        OPERATIONAL_PERIOD: payload.operationalPeriod,
        PREPARED_BY: payload.preparedBy,
        PREPARED_AT: payload.preparedAt,
        BLUF_SUMMARY: payload.blufBullets
          .map((b) => `${b.verified ? '' : '[UNCONFIRMED] '}${b.text}`)
          .join(' | '),
        LIFELINES_SUMMARY: payload.femaLifelines.map((l) => `${l.name}: ${l.status}`).join(' | '),
        INTERNAL_COST_METER: payload.internalCostMeter
          ? `Total: $${payload.internalCostMeter.grandTotalUsd.toLocaleString()} (${payload.internalCostMeter.thresholdPercent.toFixed(1)}% of FY${payload.internalCostMeter.fiscalYear} threshold)`
          : '',
        STANDBY_COST_USD: payload.internalCostMeter
          ? `$${payload.internalCostMeter.standbyTotalUsd.toLocaleString()}`
          : '',
        RESPONSE_COST_USD: payload.internalCostMeter
          ? `$${payload.internalCostMeter.responseTotalUsd.toLocaleString()}`
          : '',
        FEMA_THRESHOLD_PCT: payload.internalCostMeter
          ? `${payload.internalCostMeter.thresholdPercent.toFixed(1)}%`
          : '',
      },
    });
    const res = await dispatchGoogleWorkspaceAction({
      action: 'COPY_LOCKED_DOC',
      payload: workflow,
      actorId: session.actorId,
      exerciseFlag,
      humanSignOffConfirmed: docsSignOff,
    });
    setPublishNotice(
      `Locked Google Doc copy workflow (${scope === 'SHARED_COP' ? `${workflow.strippedCostTokens.length} cost token(s) auto-stripped` : 'agency internal cost tokens populated'}): ${res.message}`
    );
  };

  return (
    <div className="cem-workspace-container space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#f1f5f9] flex items-center gap-2">
            <FileText size={24} className="text-[#e0a905]" aria-hidden="true" />
            <span>Executive Situation Report</span>
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Verified-fact briefing (up to 4 key takeaways, 8 FEMA Community Lifelines, accessible print PDF).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyGoogleDocsTokens}
            disabled={!validation.valid || !docsSignOff}
            className="eoc-button adaptive-control disabled:opacity-50"
          >
            <Copy size={15} aria-hidden="true" />
            <span>Copy &amp; Populate Locked Google Doc</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={!validation.valid}
            className="eoc-button-primary adaptive-control"
          >
            <Printer size={16} aria-hidden="true" />
            <span>Publish &amp; Print PDF ({scope === 'SHARED_COP' ? 'Shared Partner View' : 'Agency Internal'})</span>
          </button>
        </div>
      </header>

      {publishNotice && (
        <div role="status" aria-live="polite" className="text-xs font-mono px-3 py-2 rounded-md border border-emerald-700 bg-emerald-950/60 text-emerald-200">
          {publishNotice}
        </div>
      )}

      <div className="glass-card adaptive-card flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <label htmlFor="sitrep-audience" className="inline-flex items-center gap-2 text-xs font-bold text-slate-100">
            <span>Distribution Audience:</span>
            <select
              id="sitrep-audience"
              value={scope}
              onChange={(e) => setScope(e.target.value as DistributionScope)}
              className="eoc-input adaptive-control w-auto text-xs font-extrabold"
            >
              <option value="INTERNAL_SOVEREIGN">Agency Internal (Includes Internal Costs)</option>
              <option value="SHARED_COP">Shared Partner View (Auto-Strips Costs &amp; Tribal Data)</option>
            </select>
          </label>
          <HelpTip
            label="Redaction & Cost Rules"
            text="Selecting Shared Partner View automatically removes internal agency cost totals and redacts protected Tribal records from both the printed PDF and the copied Google Doc."
          />

          <label htmlFor="sitrep-op-period" className="inline-flex items-center gap-2 text-xs font-bold text-zinc-200">
            <span>Op Period:</span>
            <input
              id="sitrep-op-period"
              value={opPeriod}
              onChange={(e) => setOpPeriod(e.target.value)}
              className="eoc-input adaptive-control w-28"
            />
          </label>

          <label htmlFor="sitrep-unconfirmed" className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
            <input
              id="sitrep-unconfirmed"
              type="checkbox"
              checked={includeUnconfirmed}
              onChange={(e) => setIncludeUnconfirmed(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Include Uncorroborated Items (Auto-Badged [UNCONFIRMED])</span>
          </label>

          <label htmlFor="sitrep-docs-signoff" className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <input
              id="sitrep-docs-signoff"
              type="checkbox"
              checked={docsSignOff}
              onChange={(e) => setDocsSignOff(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Human Sign-Off for Google Docs MCP Export</span>
          </label>
        </div>

        <div className="inline-flex items-center gap-2 text-xs">
          {validation.valid ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-300 font-bold">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Ready to Publish · {scope === 'SHARED_COP' ? 'Internal Costs Stripped' : 'Internal Costs Included'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-red-300 font-bold">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>{validation.errors[0]}</span>
            </span>
          )}
        </div>
      </div>

      <div className="cem-split-grid">
        <section aria-labelledby="lifelines-editor-heading" className="glass-card adaptive-card space-y-3">
          <h2 id="lifelines-editor-heading" className="text-base font-extrabold uppercase tracking-wide text-zinc-100">
            8 FEMA Community Lifelines
          </h2>
          <div className="space-y-2.5">
            {lifelines.map((lf, idx) => (
              <div key={lf.name} className="grid grid-cols-1 sm:grid-cols-[12rem_7rem_1fr] gap-2 items-center border-b border-zinc-900 pb-2">
                <span className="text-xs font-bold text-zinc-100">{lf.name}</span>
                <select
                  aria-label={`${lf.name} status`}
                  value={lf.status}
                  onChange={(e) => updateLifeline(idx, { status: e.target.value as LifelineStatus })}
                  className="eoc-input adaptive-control text-xs"
                >
                  <option value="GREEN">GREEN</option>
                  <option value="YELLOW">YELLOW</option>
                  <option value="RED">RED</option>
                  <option value="GREY">GREY</option>
                </select>
                <input
                  type="text"
                  aria-label={`${lf.name} delta note`}
                  value={lf.deltaNote}
                  onChange={(e) => updateLifeline(idx, { deltaNote: e.target.value })}
                  className="eoc-input adaptive-control text-xs"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 space-y-2">
            <h3 className="text-sm font-bold uppercase text-zinc-200">Primary Line of Effort</h3>
            <input
              type="text"
              aria-label="Primary Line of Effort objective"
              value={linesOfEffort[0]?.objective || ''}
              onChange={(e) =>
                setLinesOfEffort((prev) => [{ ...prev[0], objective: e.target.value }, ...prev.slice(1)])
              }
              className="eoc-input adaptive-control text-xs"
            />
          </div>
        </section>

        <section aria-labelledby="sitrep-preview-heading" className="glass-card adaptive-card space-y-3">
          <h2 id="sitrep-preview-heading" className="text-base font-extrabold uppercase tracking-wide text-zinc-100">
            Locked Print Preview (Offline-Ready)
          </h2>
          <iframe
            title="Executive Situation Report Print Preview"
            srcDoc={renderedHtml}
            className="w-full min-h-[34rem] rounded-lg border border-zinc-700 bg-white"
          />
        </section>
      </div>
    </div>
  );
};
