import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WorkflowCoachStrip } from '../components/ui/WorkflowCoachStrip';
import {
  applyAutoPopulatedDraftToSchema,
  buildAutoPopulatedDraftFromSignal,
  buildAutoPopulatedDraftFromWatchLogs,
  buildSitRepAutoDraftFromSignal,
  evaluateLogEntryCoaching,
  evaluateReportWorkflowCoaching,
  evaluateSitRepWorkflowCoaching,
} from '../modules/watchOfficer/reportAutoPopulate';
import {
  buildFormattedEmailReport,
  createDefaultReportSchemaData,
} from '../modules/watchOfficer/reportOutputTemplates';
import {
  buildWatchReportGoogleDocTokens,
  createDefaultMapAttachment,
} from '../modules/watchOfficer/ics201ReportModel';
import type { HazardSignal } from '../modules/watchOfficer/types';
import type { IncidentLogRecord } from '../db/types';

describe('Auto-Populated Reporting, Provenance Distinction & Concise Workflow Coaching', () => {
  it('auto-populates Spot/Incident report fields from a verified seismic signal with coordinates, metrics, timestamp, and AI-Drafted provenance', () => {
    const quakeSignal: HazardSignal = {
      id: 'usgs-uw62100444',
      source: 'USGS',
      severity: 'CRITICAL',
      title: 'M4.7 Earthquake — 6 km W of Edmonds, WA',
      summary: 'Depth 11.4 km; PAGER Yellow; 620 felt reports across Puget Sound.',
      timestamp: '2026-12-12T18:15:00.000Z',
      region: '6 km W of Edmonds, WA',
      lat: 47.81,
      lon: -122.41,
      magnitude: 4.7,
      depthKm: 11.4,
      pagerAlert: 'yellow',
      feltReports: 620,
      verified: true,
      sourceLabel: 'USGS Seismic',
    };

    const draft = buildAutoPopulatedDraftFromSignal(quakeSignal, 'SPOT_REPORT');
    expect(draft.sourceType).toBe('AI-Drafted');
    expect(draft.verified).toBe(true);
    expect(draft.urgencyTag).toBe('IMMEDIATE LIFE SAFETY');
    expect(draft.locationArea).toContain('6 km W of Edmonds, WA');
    expect(draft.locationArea).toContain('47.8100° N, 122.4100° W');
    expect(draft.reportDateTimeIso).toBe('2026-12-12T18:15:00.000Z');
    expect(draft.sourceAttribution).toBe('USGS Seismic');
    expect(draft.keyMetricsLine).toContain('Magnitude M4.7');
    expect(draft.keyMetricsLine).toContain('Depth 11.4 km');
    expect(draft.keyMetricsLine).toContain('PAGER YELLOW');
    expect(draft.briefingSummary).not.toContain('[UNCONFIRMED]');

    const populatedSchema = applyAutoPopulatedDraftToSchema(createDefaultReportSchemaData(), draft);
    expect(populatedSchema.spot.briefingSummary).toContain('Magnitude M4.7');
    expect(populatedSchema.spot.knownAndProjectedImpacts).toContain('shaking impacts');
    expect(populatedSchema.spot.potentialActions).toContain('[AAR-OBSERVATION]');
  });

  it('preserves [UNCONFIRMED] indicators and AI-Drafted state when drafting from an unverified social lead', () => {
    const socialLead: HazardSignal = {
      id: 'social-fb-1',
      source: 'SOCIAL_LEAD',
      severity: 'ADVISORY',
      title: '[UNCONFIRMED] Power lines arcing on Main St',
      summary: 'Residents report transformer flash and power outage near 47.810°N, 122.377°W.',
      timestamp: '2026-12-12T18:20:00.000Z',
      region: 'Edmonds, WA',
      verified: false,
      sourceLabel: 'Social / Facebook Lead',
    };

    const draft = buildAutoPopulatedDraftFromSignal(socialLead, 'INCIDENT_REPORT');
    expect(draft.verified).toBe(false);
    expect(draft.sourceType).toBe('AI-Drafted');
    expect(draft.locationArea).toContain('47.8100° N, 122.3770° W');
    expect(draft.briefingSummary).toContain('[UNCONFIRMED]');
    expect(draft.recommendedActions).toContain('[UNCONFIRMED]');

    const sitrepDraft = buildSitRepAutoDraftFromSignal(socialLead);
    expect(sitrepDraft.verified).toBe(false);
    expect(sitrepDraft.sourceType).toBe('AI-Drafted');
    expect(sitrepDraft.suggestedLifelineUpdates[0].name).toBe('Energy');
    expect(sitrepDraft.suggestedLifelineUpdates[0].deltaNote).toContain('[UNCONFIRMED]');
  });

  it('auto-populates from watch center logs and surfaces provenance in email and Google Doc tokens', () => {
    const logs: IncidentLogRecord[] = [
      {
        id: 'log-1',
        tenant_id: 'tenant-1',
        incident_id: 'inc-1',
        is_exercise: 1,
        entry_timestamp: '2026-12-12T19:00:00.000Z',
        summary: 'WA SEOC reports NAWAS phone disruption at Camp Murray.',
        source_attribution: 'WA EMD / Everbridge',
        source_type: 'Human-Verified',
        verification_status: 'VERIFIED',
        verified_by: 'watch@cascadia-em.local',
        verified_at: '2026-12-12T19:02:00.000Z',
        is_aar_observation: 0,
        aar_category: null,
        is_protected_tribal_data: 0,
        actor_id: 'watch@cascadia-em.local',
      },
    ];

    const logDraft = buildAutoPopulatedDraftFromWatchLogs(logs, 'DAILY_SA_REPORT', 'Winter Storm Watch');
    expect(logDraft).not.toBeNull();
    expect(logDraft?.sourceType).toBe('AI-Drafted');
    expect(logDraft?.sourceAttribution).toContain('WA EMD / Everbridge');

    const schema = applyAutoPopulatedDraftToSchema(createDefaultReportSchemaData(), logDraft!);
    const header = {
      incidentEventName: 'Winter Storm Watch',
      reportType: 'DAILY_SA_REPORT' as const,
      reportId: 'DAILY-SA-20261212-1900',
      dateTimeIso: '2026-12-12T19:00:00.000Z',
      locationArea: logDraft!.locationArea,
      currentSituationAndImpacts: logDraft!.briefingSummary,
      initialActionsAndStatus: logDraft!.recommendedActions,
      factsVerified: false,
      recordProvenance: 'AI-Drafted' as const,
    };

    const tokens = buildWatchReportGoogleDocTokens({
      header,
      map: createDefaultMapAttachment(),
      entries: [],
      reportTitle: logDraft!.formattedTitle,
      missionNumber: 'EX-2026-0001',
      opPeriod: 'OP-1',
      preparedBy: 'watch@cascadia-em.local',
    });
    expect(tokens.RECORD_PROVENANCE).toBe('AI-Drafted');
    expect(tokens.VERIFICATION_STATUS).toBe('[UNCONFIRMED]');

    const email = buildFormattedEmailReport({
      reportType: 'DAILY_SA_REPORT',
      reportTitle: logDraft!.formattedTitle,
      urgencyTag: logDraft!.urgencyTag,
      missionName: 'Winter Storm Watch',
      missionNumber: 'EX-2026-0001',
      opPeriod: 'OP-1',
      preparedBy: 'watch@cascadia-em.local',
      isExerciseMode: true,
      header,
      schema,
      map: createDefaultMapAttachment(),
      entries: [],
    });
    expect(email.plainTextBody).toContain('Provenance: [UNCONFIRMED] · AI-Drafted (Pending Review)');
  });

  it('generates concise, accessible workflow coaching prompts for Watch Reports, SitRep, and Log Composer', () => {
    const reportTips = evaluateReportWorkflowCoaching({
      reportType: 'SPOT_REPORT',
      recordProvenance: 'AI-Drafted',
      factsVerified: false,
      locationArea: 'Edmonds, WA',
      activeSummary: '[UNCONFIRMED] Wind gust reports.',
      entries: [
        {
          id: 'e1',
          text: '[UNCONFIRMED] Tree down on Hwy 99',
          source: 'N/A',
          timestamp: '2026-12-12T19:00:00.000Z',
          verified: false,
          sourceType: 'AI-Drafted',
        },
      ],
      mapEnabled: false,
    });
    expect(reportTips.map((t) => t.id)).toEqual([
      'coach-ai-review',
      'coach-unconfirmed',
      'coach-missing-source',
      'coach-next-step',
    ]);

    const sitrepTips = evaluateSitRepWorkflowCoaching({
      provenance: 'AI-Drafted',
      hasUnconfirmedBullets: true,
      missingSourceCount: 1,
      allLifelinesGreen: true,
      hasWarningOrCriticalLogs: true,
      humanReviewed: false,
      distributionScope: 'INTERNAL_SOVEREIGN',
    });
    expect(sitrepTips.some((t) => t.id === 'sitrep-ai-review')).toBe(true);
    expect(sitrepTips.some((t) => t.id === 'sitrep-unconfirmed')).toBe(true);
    expect(sitrepTips.some((t) => t.id === 'sitrep-missing-source')).toBe(true);
    expect(sitrepTips.some((t) => t.id === 'sitrep-lifeline-check')).toBe(true);

    const logTips = evaluateLogEntryCoaching({
      summary: 'Backup radio workaround used during phone outage — capture lesson for AAR.',
      sourceAttribution: '',
      sourceType: 'AI-Drafted',
      isAarObservation: false,
    });
    expect(logTips.map((t) => t.id)).toEqual([
      'log-source-missing',
      'log-ai-unconfirmed',
      'log-aar-hint',
    ]);

    const coachHtml = renderToStaticMarkup(
      React.createElement(WorkflowCoachStrip, {
        title: 'Report Workflow Coach',
        tips: reportTips,
      })
    );
    expect(coachHtml).toContain('aria-expanded="true"');
    expect(coachHtml).toContain('Report Workflow Coach');
    expect(coachHtml).toContain('REVIEW REQUIRED');
    expect(coachHtml).toContain('[UNCONFIRMED]');
    expect(coachHtml).toContain('SOURCE CHECK');
  });
});
