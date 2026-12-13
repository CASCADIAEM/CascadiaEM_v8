import React, { useMemo, useState } from 'react';
import { useLocalLedger } from '../../db/useLocalLedger';
import { localLedger } from '../../db/localLedger';
import { DEFAULT_EXERCISE_INCIDENT_ID, DEFAULT_LIVE_INCIDENT_ID } from '../../db/seedData';
import { useExercise } from '../../context/ExerciseContext';
import { usePosition } from '../../context/PositionContext';
import { getActiveOperatorSession } from '../../services/auth/rbac';
import { HazardSignalsPanel } from './HazardSignalsPanel';
import { WatchReportsPanel } from './WatchReportsPanel';
import { useWatchDeskLayoutMode } from './watchDeskLayoutStore';
import {
  addWatchReportDraftEntries,
  addWatchReportDraftEntry,
  removeWatchReportDraftEntry,
  requestNavigateToModule,
  stagePreIncidentAdvisoryDraft,
  stageSitRepAutoDraft,
  updateWatchReportDraftEntry,
  useWatchReportDraft,
} from './watchReportDraftStore';
import {
  buildAutoPopulatedDraftFromSignal,
  buildAutoPopulatedDraftFromWatchLogs,
  buildSitRepAutoDraftFromSignal,
  type AutoPopulatedReportDraft,
} from './reportAutoPopulate';
import {
  WATCH_REPORT_LABELS,
  type HazardSignal,
  type WatchReportEntry,
  type WatchReportType,
} from './types';

export const WatchOfficerDeskView: React.FC = () => {
  const snapshot = useLocalLedger();
  const { exerciseFlag, isExerciseMode } = useExercise();
  const { activeIncidentId } = usePosition();
  const session = getActiveOperatorSession();

  const scopedIncidents = snapshot.incidents.filter((i) => i.is_exercise === exerciseFlag);
  const activeIncident =
    scopedIncidents.find((i) => i.id === activeIncidentId) ||
    scopedIncidents[0] ||
    snapshot.incidents.find((i) => i.id === (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID));

  const incidentId = activeIncident?.id || (isExerciseMode ? DEFAULT_EXERCISE_INCIDENT_ID : DEFAULT_LIVE_INCIDENT_ID);

  const [reportType, setReportType] = useState<WatchReportType>('SPOT_REPORT');
  const [pendingAutoDraft, setPendingAutoDraft] = useState<AutoPopulatedReportDraft | null>(null);
  const [layoutMode] = useWatchDeskLayoutMode();
  const reportEntries = useWatchReportDraft(exerciseFlag);
  const addedReportSignalIds = useMemo(() => reportEntries.map((e) => e.id), [reportEntries]);

  const handleLogSignal = (signal: HazardSignal) => {
    const isVerified =
      signal.verified !== undefined
        ? signal.verified
        : signal.source !== 'MANUAL_WATCH' &&
          signal.source !== 'GMAIL_INTAKE' &&
          signal.source !== 'SOCIAL_LEAD';
    const summaryText = `${isVerified ? '' : '[UNCONFIRMED] '}[${signal.detectedAgency || signal.source}] ${signal.title} — ${signal.summary}`;
    localLedger.appendIncidentLog({
      tenant_id: localLedger.getTenantId(),
      incident_id: incidentId,
      is_exercise: exerciseFlag,
      entry_timestamp: signal.timestamp,
      summary: summaryText,
      source_attribution: `${signal.sourceLabel || signal.detectedAgency || signal.source} (${signal.region})`,
      source_type: isVerified ? 'Human-Verified' : 'AI-Drafted',
      verification_status: isVerified ? 'VERIFIED' : 'UNCONFIRMED',
      verified_by: isVerified ? session.actorId : null,
      verified_at: isVerified ? new Date().toISOString() : null,
      is_aar_observation: 0,
      aar_category: null,
      is_protected_tribal_data: 0,
      actor_id: session.actorId,
    });
  };

  const handlePullSignalIntoReport = (
    signal: HazardSignal,
    targetType?: 'SPOT_REPORT' | 'INCIDENT_REPORT'
  ) => {
    const resolvedType: WatchReportType = targetType || reportType;
    if (targetType) {
      setReportType(targetType);
    }
    const autoDraft = buildAutoPopulatedDraftFromSignal(signal, resolvedType);
    setPendingAutoDraft(autoDraft);

    addWatchReportDraftEntry(exerciseFlag, {
      id: signal.id,
      text: `${autoDraft.verified ? '' : '[UNCONFIRMED] '}${autoDraft.subject} (${autoDraft.locationArea}) — ${signal.summary}`,
      source: autoDraft.sourceAttribution,
      timestamp: autoDraft.reportDateTimeIso,
      verified: autoDraft.verified,
      sourceType: 'AI-Drafted',
      url: signal.url || signal.sourceUrl,
    });
  };

  const handleDraftInSitRep = (signal: HazardSignal) => {
    handleLogSignal(signal);
    const sitrepDraft = buildSitRepAutoDraftFromSignal(signal);
    stageSitRepAutoDraft(exerciseFlag, sitrepDraft);
    requestNavigateToModule('executive-sitrep');
  };

  const handlePromoteToAdvisory = (signal: HazardSignal) => {
    handleLogSignal(signal);
    const zipMatch = `${signal.extractedLocation || ''} ${signal.region} ${signal.summary}`.match(/\b\d{5}\b/);
    stagePreIncidentAdvisoryDraft(exerciseFlag, {
      areaZip: zipMatch ? zipMatch[0] : signal.extractedLocation || signal.region || '98026',
      advisoryType: signal.title.replace(/^\[UNCONFIRMED\]\s*/, ''),
      impactNotes: signal.summary,
      sourceLabel: `${signal.detectedAgency || signal.source} (${signal.region})`,
      stagedAt: new Date().toISOString(),
    });
  };

  const handleAddManualEntry = (text: string, source: string, verified: boolean) => {
    addWatchReportDraftEntry(exerciseFlag, {
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      source,
      timestamp: new Date().toISOString(),
      verified,
      sourceType: verified ? 'Human-Verified' : 'AI-Drafted',
    });
  };

  const handlePullWatchLogs = (): number => {
    const scopedLogs = snapshot.incident_logs.filter((l) => l.is_exercise === exerciseFlag);
    const confirmed = scopedLogs.filter((l) => l.verification_status === 'VERIFIED');
    const sourceLogs = confirmed.length > 0 ? confirmed : scopedLogs;
    const additions: WatchReportEntry[] = sourceLogs
      .slice(-8)
      .reverse()
      .map((log) => ({
        id: log.id,
        text: log.summary,
        source: log.source_attribution,
        timestamp: log.entry_timestamp,
        verified: log.verification_status === 'VERIFIED',
        sourceType: log.source_type,
      }));
    const logAutoDraft = buildAutoPopulatedDraftFromWatchLogs(
      sourceLogs,
      reportType,
      activeIncident?.name || 'Watch Center Monitoring'
    );
    if (logAutoDraft) {
      setPendingAutoDraft(logAutoDraft);
    }
    return addWatchReportDraftEntries(exerciseFlag, additions);
  };

  const handleProduceReport = (title: string, opPeriod: string, summaryNotes: string) => {
    const label = WATCH_REPORT_LABELS[reportType];
    const summaryText = `[${label.code}] ${title} (${opPeriod}): ${
      summaryNotes || `${reportEntries.length} operational item(s) compiled.`
    }`;

    const createdLog = localLedger.appendIncidentLog({
      tenant_id: localLedger.getTenantId(),
      incident_id: incidentId,
      is_exercise: exerciseFlag,
      summary: summaryText,
      source_attribution: `Watch Officer Desk (${session.actorId})`,
      source_type: 'Human-Verified',
      verification_status: 'VERIFIED',
      verified_by: session.actorId,
      verified_at: new Date().toISOString(),
      is_aar_observation: 0,
      aar_category: null,
      is_protected_tribal_data: 0,
      actor_id: session.actorId,
    });

    localLedger.appendAudit({
      tenant_id: localLedger.getTenantId(),
      is_exercise: exerciseFlag,
      event_type: 'WATCH_REPORT_PRODUCED',
      entity_table: 'incident_logs',
      entity_id: createdLog.id,
      actor_id: session.actorId,
      source_type: 'Human-Verified',
      before_json: null,
      after_json: JSON.stringify({
        reportType,
        title,
        opPeriod,
        entryCount: reportEntries.length,
      }),
    });
  };

  return (
    <div className="cem-workspace-container">
      <div className={layoutMode === 'SPLIT' ? 'cem-split-grid' : 'space-y-4'}>
        {layoutMode !== 'SIGNALS' && (
          <WatchReportsPanel
            reportType={reportType}
            onChangeReportType={setReportType}
            missionName={activeIncident?.name || 'Watch Center Monitoring'}
            missionNumber={activeIncident?.incident_number || 'CEM-0001'}
            isExerciseMode={isExerciseMode}
            preparedBy={session.actorId}
            entries={reportEntries}
            pendingAutoDraft={pendingAutoDraft}
            onConsumeAutoDraft={() => setPendingAutoDraft(null)}
            onAddManualEntry={handleAddManualEntry}
            onUpdateEntry={(id, text) =>
              updateWatchReportDraftEntry(exerciseFlag, id, { text, sourceType: 'Human-Verified' })
            }
            onVerifyEntry={(id) =>
              updateWatchReportDraftEntry(exerciseFlag, id, {
                verified: true,
                sourceType: 'Human-Verified',
              })
            }
            onRemoveEntry={(id) => removeWatchReportDraftEntry(exerciseFlag, id)}
            onPullWatchLogs={handlePullWatchLogs}
            onProduceReport={handleProduceReport}
          />
        )}

        {layoutMode !== 'REPORT' && (
          <HazardSignalsPanel
            addedReportSignalIds={addedReportSignalIds}
            onLogSignal={handleLogSignal}
            onPullIntoReport={handlePullSignalIntoReport}
            onPromoteToAdvisory={handlePromoteToAdvisory}
            onDraftInSitRep={handleDraftInSitRep}
          />
        )}
      </div>
    </div>
  );
};
