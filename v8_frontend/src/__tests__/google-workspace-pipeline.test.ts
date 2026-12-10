import { describe, expect, it } from 'vitest';
import {
  buildSeniorLeadershipBriefing,
  parseCalendarMeetSignalDraft,
  parseGmailSignalDraft,
  parseGoogleChatSignalDraft,
} from '../modules/escalation/workspacePayloads';
import { DEFAULT_PACE_COMMS, type ErtBriefingPacket } from '../modules/escalation/types';
import {
  buildLockedGoogleDocCopyWorkflow,
  dispatchGoogleWorkspaceAction,
} from '../services/googleWorkspace/workspaceConnectorClient';
import { DEFAULT_GOOGLE_WORKSPACE_CONFIG } from '../services/googleWorkspace/workspaceConfigStore';

describe('Google Workspace Signal Triage, Senior Briefing & Locked Google Docs Workflow', () => {
  it('triages Gmail, Google Chat, and Calendar/Meet signals with severity classification', () => {
    const gmail = parseGmailSignalDraft(
      'Power Outage Escalation — 98026',
      'duty@snopud.org',
      'Feeder 12 offline impacting 1,400 customers following Wind Advisory.'
    );
    expect(gmail.source).toBe('GMAIL_INTAKE');
    expect(gmail.severity).toBe('WARNING');

    const chat = parseGoogleChatSignalDraft(
      'EOC Watch Desk',
      'Field Unit 4',
      'Urgent: road washout and evacuation advisory near Creek Rd.'
    );
    expect(chat.source).toBe('GOOGLE_CHAT');
    expect(chat.severity).toBe('CRITICAL');

    const cal = parseCalendarMeetSignalDraft(
      '30-Min Utility Coordination Call',
      'Snohomish DEM',
      '2026-12-10T18:00:00Z',
      'https://meet.google.com/abc-defg-hij',
      'Review shelter generator staging.'
    );
    expect(cal.source).toBe('CALENDAR_MEET');
    expect(cal.url).toBe('https://meet.google.com/abc-defg-hij');
  });

  it('builds Senior Leadership Briefing with [UNCONFIRMED] tags when unverified and P>A>C>E comms', () => {
    const packet: ErtBriefingPacket = {
      whatSummary: 'M4.9 earthquake 14 km NW of Edmonds (98026); PAGER Green; 420 felt reports.',
      whoNotificationList: ['Duty Supervisor', 'Operations Chief'],
      actionsChecklist: [{ id: 'a1', text: 'Verify bridge & utility status', done: false }],
      paceComms: { ...DEFAULT_PACE_COMMS },
      meetingSlotMinutes: 30,
      meetingStartIso: '2026-12-10T18:30:00Z',
      googleMeetUrl: 'https://meet.google.com/cem-ert-30m',
      humanSignOffBy: 'watch@cascadia-em.local',
      humanSignOffConfirmed: true,
    };

    const unverified = buildSeniorLeadershipBriefing({
      packet,
      incidentName: 'Puget Sound Seismic Watch',
      activationLevelLabel: 'Level 3 — Monitoring',
      activationPhaseLabel: 'Phase 1',
      isExercise: false,
      isVerified: false,
    });

    expect(unverified.verifiedFlagLabel).toBe('[UNCONFIRMED]');
    expect(unverified.bodyText).toContain('[UNCONFIRMED] M4.9 earthquake');
    expect(unverified.bodyText).toContain('P>A>C>E');
    expect(unverified.bodyText).toContain('© 2026 Cascadia Emergency Management, LLC');
  });

  it('generates two-step Drive copy + Docs replaceAllText workflow preserving locked formatting', () => {
    const workflow = buildLockedGoogleDocCopyWorkflow({
      templateKind: 'SPOT_REPORT',
      documentTitle: 'Spot Report — Wind Advisory 98026',
      approvedBy: 'watch@cascadia-em.local',
      isExercise: true,
      rawTokens: {
        REPORT_TITLE: 'Spot Report — Wind Advisory 98026',
        SPOT_SUMMARY: 'Sustained 45 mph gusts; standby generators staged.',
      },
      config: DEFAULT_GOOGLE_WORKSPACE_CONFIG,
    });

    expect(workflow.lockedLayoutPolicy).toBe('COPY_TEMPLATE_AND_POPULATE_TOKENS_ONLY');
    expect(workflow.preservesFormatting.logosAndSealsUntouched).toBe(true);
    expect(workflow.preservesFormatting.typography).toBe('Arial, Helvetica, sans-serif');
    expect(workflow.step1DriveCopy.sourceTemplateDocId).toBe('LOCKED_MASTER_SPOT_REPORT_DOC_ID');
    expect(workflow.step1DriveCopy.newDocumentTitle).toContain('[EXERCISE]');
    expect(workflow.tokens['{{SPOT_SUMMARY}}']).toBe('Sustained 45 mph gusts; standby generators staged.');
    expect(workflow.tokens['{{BRAND_COPYRIGHT}}']).toContain('Cascadia Emergency Management, LLC');
    expect(
      workflow.step2DocsBatchUpdate.requests.some(
        (r) => r.replaceAllText.containsText.text === '{{SPOT_SUMMARY}}'
      )
    ).toBe(true);
  });

  it('detects USGS, NWS/NOAA, PDC, CISA agency sources, extracts location/ZIP, and tags uncorroborated Gmail [UNCONFIRMED]', () => {
    const cisa = parseGmailSignalDraft(
      'CISA Advisory — Regional Water SCADA Alert',
      'alerts@cisa.gov',
      'Potential connectivity disruption reported in ZIP 98026.',
      { corroborated: false }
    );
    expect(cisa.detectedAgency).toBe('CISA');
    expect(cisa.extractedLocation).toBe('Area ZIP 98026');
    expect(cisa.verified).toBe(false);
    expect(cisa.title).toContain('[UNCONFIRMED]');

    const pdc = parseGmailSignalDraft(
      'PDC DisasterAWARE Flood Watch',
      'notify@pdc.org',
      'River levels approaching action stage.',
      { location: 'Snohomish Valley', corroborated: true }
    );
    expect(pdc.detectedAgency).toBe('PDC');
    expect(pdc.extractedLocation).toBe('Snohomish Valley');
    expect(pdc.verified).toBe(true);
    expect(pdc.title).not.toContain('[UNCONFIRMED]');
  });

  it('automatically strips agency-internal cost tokens when generating a SHARED_COP Locked Google Doc', () => {
    const sharedWorkflow = buildLockedGoogleDocCopyWorkflow({
      templateKind: 'EXECUTIVE_SITREP',
      documentTitle: 'Executive SitRep — OP-1',
      approvedBy: 'watch@cascadia-em.local',
      isExercise: false,
      distributionScope: 'SHARED_COP',
      rawTokens: {
        INCIDENT_NAME: 'Cascadia Wind Storm',
        INTERNAL_COST_METER: '$42,500 (18.4% of FY threshold)',
        STANDBY_COST_USD: '$12,000',
        RESPONSE_COST_USD: '$30,500',
        FEMA_THRESHOLD_PCT: '18.4%',
      },
      config: DEFAULT_GOOGLE_WORKSPACE_CONFIG,
    });

    expect(sharedWorkflow.distributionScope).toBe('SHARED_COP');
    expect(sharedWorkflow.strippedCostTokens).toEqual([
      '{{INTERNAL_COST_METER}}',
      '{{STANDBY_COST_USD}}',
      '{{RESPONSE_COST_USD}}',
      '{{FEMA_THRESHOLD_PCT}}',
    ]);
    expect(sharedWorkflow.tokens['{{INTERNAL_COST_METER}}']).toBeUndefined();
    expect(sharedWorkflow.tokens['{{RESPONSE_COST_USD}}']).toBeUndefined();
    const costCleanupReq = sharedWorkflow.step2DocsBatchUpdate.requests.find(
      (r) => r.replaceAllText.containsText.text === '{{INTERNAL_COST_METER}}'
    );
    expect(costCleanupReq?.replaceAllText.replaceText).toBe('');
  });

  it('blocks external Google Workspace dispatch until Human-in-the-Loop sign-off is confirmed', async () => {
    const res = await dispatchGoogleWorkspaceAction({
      action: 'SEND_SENIOR_BRIEFING',
      payload: { subject: 'Test' },
      actorId: 'watch@cascadia-em.local',
      exerciseFlag: 1,
      humanSignOffConfirmed: false,
    });
    expect(res.deliveredLive).toBe(false);
    expect(res.message).toContain('Human-in-the-loop review and sign-off is required');
  });
});
