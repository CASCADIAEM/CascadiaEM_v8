import { describe, expect, it, vi } from 'vitest';
import {
  buildSeniorLeadershipBriefing,
  buildSocialLeadSignal,
  parseCalendarMeetSignalDraft,
  parseGmailSignalDraft,
  parseGoogleChatSignalDraft,
} from '../modules/escalation/workspacePayloads';
import {
  applySignalsToJurisdictionEocState,
  createDefaultJurisdictionEocState,
} from '../modules/watchOfficer/jurisdictionEocStatusStore';
import {
  DEFAULT_TRIAGE_SETTINGS,
  evaluateSignalTriage,
  mergeSignalsInPlace,
} from '../modules/watchOfficer/signalTriageEngine';
import { DEFAULT_PACE_COMMS, type ErtBriefingPacket } from '../modules/escalation/types';
import {
  buildEffectiveGmailQuery,
  buildLockedGoogleDocCopyWorkflow,
  dispatchGoogleWorkspaceAction,
  fetchGmailSignalsOnDemand,
  normalizeRawGmailBridgeMessage,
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

  it('normalizes PDC DisasterAWARE, WA EMD / Everbridge, King County / AlertSense, and USGS ENS Gmail alerts with in-place deduplication', () => {
    const usgsInitial = parseGmailSignalDraft(
      'USGS ENS: M3.4 Earthquake — 4 km W of Edmonds, WA',
      'ens@usgs.gov',
      'Depth: 7.2 km at 47.810°N, 122.410°W. PAGER: GREEN. Event page: https://earthquake.usgs.gov/earthquakes/eventpage/uw62041234',
      { corroborated: true, location: 'Edmonds, WA' }
    );
    expect(usgsInitial.detectedAgency).toBe('USGS');
    expect(usgsInitial.sourceLabel).toBe('Gmail · USGS ENS');
    expect(usgsInitial.magnitude).toBe(3.4);
    expect(usgsInitial.depthKm).toBe(7.2);
    expect(usgsInitial.pagerAlert).toBe('green');
    expect(usgsInitial.usgsUrl).toBe(
      'https://earthquake.usgs.gov/earthquakes/eventpage/uw62041234'
    );
    expect(usgsInitial.pagerUrl).toBe(
      'https://earthquake.usgs.gov/earthquakes/eventpage/uw62041234/pager'
    );

    const usgsRevised = parseGmailSignalDraft(
      'UPDATE: USGS ENS M4.1 Earthquake — 4 km W of Edmonds, WA',
      'ens@usgs.gov',
      'Revised magnitude M4.1, Depth: 6.8 km, PAGER: YELLOW. Tsunami Information Statement issued. https://earthquake.usgs.gov/earthquakes/eventpage/uw62041234',
      { corroborated: true, location: 'Edmonds, WA' }
    );
    expect(usgsRevised.id).toBe(usgsInitial.id);
    const merged = mergeSignalsInPlace([usgsInitial], [usgsRevised]);
    expect(merged).toHaveLength(1);
    expect(merged[0].magnitude).toBe(4.1);
    expect(merged[0].pagerAlert).toBe('yellow');
    expect(merged[0].tsunamiFlag).toBe(true);
    expect(merged[0].tsunamiUrl).toBe('https://www.tsunami.gov/');

    const waEmd = parseGmailSignalDraft(
      'WA EMD Everbridge: Regional Coastal Flood Advisory',
      'noreply@everbridge.net',
      'WA SEOC Watch Desk notification for Puget Sound shoreline. https://mil.wa.gov/alerts/123',
      { corroborated: true, location: 'Puget Sound, WA' }
    );
    expect(waEmd.detectedAgency).toBe('WA_EMD_EVERBRIDGE');
    expect(waEmd.sourceLabel).toBe('Gmail · WA EMD / Everbridge');
    expect(waEmd.sourceUrl).toBe('https://mil.wa.gov/alerts/123');

    const kingCounty = parseGmailSignalDraft(
      'ALERT King County — Roadway Washout Advisory',
      'alerts@alertsense.com',
      'King County OEM advises alternate routes near SR-202.',
      { corroborated: true, location: 'King County, WA' }
    );
    expect(kingCounty.detectedAgency).toBe('KING_COUNTY_ALERTSENSE');
    expect(kingCounty.sourceLabel).toBe('Gmail · King County / AlertSense');
  });

  it('captures small felt earthquakes from Facebook as UNVERIFIED · SOCIAL / FACEBOOK without mislabeling as confirmed official alerts', () => {
    const fbLead = buildSocialLeadSignal({
      platform: 'FACEBOOK',
      headline: 'Small Felt Earthquake — Edmonds Bowl',
      location: 'Edmonds, WA (98026)',
      details: 'Multiple residents on Edmonds Facebook group report a brief jolt; checking PNSN/USGS.',
      estimatedMagnitude: 1.9,
      postUrl: 'https://www.facebook.com/groups/edmonds/posts/12345',
    });

    expect(fbLead.source).toBe('SOCIAL_LEAD');
    expect(fbLead.verified).toBe(false);
    expect(fbLead.verificationBadge).toBe('UNVERIFIED · SOCIAL / FACEBOOK');
    expect(fbLead.sourceLabel).toBe('Social / Facebook');
    expect(fbLead.sourceUrl).toBe('https://www.facebook.com/groups/edmonds/posts/12345');

    const evaluated = evaluateSignalTriage(fbLead, DEFAULT_TRIAGE_SETTINGS);
    expect(evaluated.isFilteredLowPriority).toBe(false);
    expect(evaluated.isImmediateLifeSafety).toBe(false);
    expect(evaluated.tier).not.toBe('RED');
    expect(evaluated.flags.some((f) => f.code === 'UNVERIFIED_SOCIAL_LEAD')).toBe(true);
  });

  it('monitors Cascadia mailboxes across All Mail / non-Primary categories and never hides polygon-free email alerts', () => {
    expect(DEFAULT_GOOGLE_WORKSPACE_CONFIG.gmailMailboxes).toEqual([
      'watchcenter@cascadia-em.com',
      'administrator@cascadia-em.com',
      'michael.fearnehough@cascadia-em.com',
    ]);
    expect(DEFAULT_GOOGLE_WORKSPACE_CONFIG.gmailIncludeAllMail).toBe(true);

    const query = buildEffectiveGmailQuery({
      ...DEFAULT_GOOGLE_WORKSPACE_CONFIG,
      gmailFilterQuery: 'from:pdc.org OR from:everbridge.net',
      gmailIncludeAllMail: true,
    });
    expect(query).toContain('in:anywhere');

    const nonPrimaryPdc = parseGmailSignalDraft(
      'PDC DisasterAWARE Alert — Regional Coastal Wind & Utility Risk (M3.2 tremor noted)',
      'notify@pdc.org',
      'Alert delivered outside Primary inbox without polygon attachment.',
      {
        corroborated: true,
        mailbox: 'administrator@cascadia-em.com',
        inboxCategory: 'Updates',
        messageId: 'gmail-non-primary-99',
      }
    );
    expect(nonPrimaryPdc.source).toBe('GMAIL_INTAKE');
    expect(nonPrimaryPdc.mailbox).toBe('administrator@cascadia-em.com');
    expect(nonPrimaryPdc.inboxCategory).toBe('Updates');

    const triaged = evaluateSignalTriage(nonPrimaryPdc, DEFAULT_TRIAGE_SETTINGS);
    expect(triaged.isFilteredLowPriority).toBe(false);
  });

  it('recognizes nws.seattle@noaa.gov and noreply@everbridge.net as authoritative official sources, strips raw URLs, triggers SEOC AWC phone outage updates, and deduplicates across 3 Cascadia mailboxes', () => {
    // 1. NWS Seattle weather/hazard briefing with inline URL stripped from body
    const nwsBriefing = parseGmailSignalDraft(
      'NWS Seattle Weather Briefing — Atmospheric River & Flood / Landslide Risk',
      'nws.seattle@noaa.gov',
      'Heavy rain and high winds expected across King County and Snohomish County. Full briefing: https://www.weather.gov/sew/briefing',
      {
        timestampIso: '2026-12-10T18:30:00Z',
        mailbox: 'watchcenter@cascadia-em.com',
        messageId: 'msg-watch-001',
      }
    );
    expect(nwsBriefing.isAuthoritativeOfficial).toBe(true);
    expect(nwsBriefing.verified).toBe(true);
    expect(nwsBriefing.officialSourceBadge).toBe('OFFICIAL · NWS SEATTLE');
    expect(nwsBriefing.summary).not.toContain('https://www.weather.gov');
    expect(nwsBriefing.sourceUrl).toBe('https://www.weather.gov/sew/briefing');

    const nwsEvaluated = evaluateSignalTriage(nwsBriefing, DEFAULT_TRIAGE_SETTINGS);
    expect(nwsEvaluated.tier).toBe('ORANGE');
    expect(nwsEvaluated.flags.some((f) => f.code === 'OFFICIAL_AUTHORITATIVE_SOURCE')).toBe(true);

    // 2. Everbridge KCOEM Duty Officer + 3-mailbox cross-address deduplication
    const kcoemCopy1 = parseGmailSignalDraft(
      'KCOEM Duty Officer — Wind Advisory & Coastal Flood Watch',
      'KCOEM Duty Officer <noreply@everbridge.net>',
      'King County OEM monitoring wind gusts to 50 mph. Details: https://kingcounty.gov/emergency',
      {
        timestampIso: '2026-12-10T19:00:00Z',
        mailbox: 'watchcenter@cascadia-em.com',
        messageId: 'gmail-copy-watch',
      }
    );
    const kcoemCopy2 = parseGmailSignalDraft(
      'KCOEM Duty Officer — Wind Advisory & Coastal Flood Watch',
      'KCOEM Duty Officer <noreply@everbridge.net>',
      'King County OEM monitoring wind gusts to 50 mph. Details: https://kingcounty.gov/emergency',
      {
        timestampIso: '2026-12-10T19:00:05Z',
        mailbox: 'administrator@cascadia-em.com',
        messageId: 'gmail-copy-admin',
      }
    );
    const kcoemCopy3 = parseGmailSignalDraft(
      'KCOEM Duty Officer — Wind Advisory & Coastal Flood Watch',
      'KCOEM Duty Officer <noreply@everbridge.net>',
      'King County OEM monitoring wind gusts to 50 mph. Details: https://kingcounty.gov/emergency',
      {
        timestampIso: '2026-12-10T19:00:10Z',
        mailbox: 'michael.fearnehough@cascadia-em.com',
        messageId: 'gmail-copy-chief',
      }
    );

    expect(kcoemCopy1.isAuthoritativeOfficial).toBe(true);
    expect(kcoemCopy1.officialSourceBadge).toBe('OFFICIAL · KCOEM / EVERBRIDGE');
    expect(kcoemCopy1.summary).not.toContain('https://kingcounty.gov');

    const dedupedAcrossInboxes = mergeSignalsInPlace([], [kcoemCopy1, kcoemCopy2, kcoemCopy3]);
    expect(dedupedAcrossInboxes).toHaveLength(1);
    expect(dedupedAcrossInboxes[0].deliveredMailboxes).toEqual([
      'watchcenter@cascadia-em.com',
      'administrator@cascadia-em.com',
      'michael.fearnehough@cascadia-em.com',
    ]);

    // 3. Everbridge WA EMD Alert & Warning Center phone outage triggers SEOC AWC + SEOC status update
    const awcPhoneOutage = parseGmailSignalDraft(
      'WA EMD Alert & Warning Center — Phone Outage / Alternate Numbers',
      'Washington Emergency Management Division <noreply@everbridge.net>',
      'SEOC Alert & Warning Center primary phone lines are experiencing a phone outage. Use alternate phone numbers until service restoration.',
      {
        timestampIso: '2026-12-10T19:15:00Z',
        mailbox: 'watchcenter@cascadia-em.com',
      }
    );
    expect(awcPhoneOutage.isAuthoritativeOfficial).toBe(true);
    expect(awcPhoneOutage.officialSourceBadge).toBe('OFFICIAL · WA EMD / EVERBRIDGE');

    const awcEval = evaluateSignalTriage(awcPhoneOutage, DEFAULT_TRIAGE_SETTINGS);
    expect(awcEval.tier).toBe('RED');
    expect(awcEval.flags.some((f) => f.code === 'SEOC_AWC_ALERT')).toBe(true);

    const { state: eocAfterAwc } = applySignalsToJurisdictionEocState(
      [awcPhoneOutage],
      createDefaultJurisdictionEocState()
    );
    expect(eocAfterAwc.seocAwc.condition).toBe('OUTAGE');
    expect(eocAfterAwc.jurisdictions.SEOC.status).toBe('MONITORING');
    expect(eocAfterAwc.jurisdictions.SEOC.note).toContain('SEOC Alert & Warning Center');
  });

  it('connects to live local Gmail bridge with fallback discovery, normalizes Gmail API payloads, and recognizes info@pdc.org and ens@ens.usgs.gov', async () => {
    const gmailApiStyle = normalizeRawGmailBridgeMessage({
      id: '193a12bc',
      threadId: 'thr-pdc-001',
      internalDate: String(Date.parse('2026-12-10T19:20:00Z')),
      snippet: 'PDC DisasterAWARE Tsunami / Storm advisory for WA coast.',
      payload: {
        headers: [
          { name: 'From', value: 'PDC DisasterAWARE <info@pdc.org>' },
          {
            name: 'To',
            value: 'administrator@cascadia-em.com, watchcenter@cascadia-em.com',
          },
          { name: 'Subject', value: 'PDC Advisory — Pacific Northwest Coastal Storm' },
        ],
      },
    });
    expect(gmailApiStyle).not.toBeNull();
    expect(gmailApiStyle?.deliveredMailboxes).toEqual([
      'administrator@cascadia-em.com',
      'watchcenter@cascadia-em.com',
    ]);

    const pdcSignal = parseGmailSignalDraft(
      gmailApiStyle!.subject,
      gmailApiStyle!.sender,
      gmailApiStyle!.body,
      {
        timestampIso: gmailApiStyle!.receivedAt,
        threadId: gmailApiStyle!.threadId,
        deliveredMailboxes: gmailApiStyle!.deliveredMailboxes,
      }
    );
    expect(pdcSignal.detectedAgency).toBe('PDC');
    expect(pdcSignal.isAuthoritativeOfficial).toBe(true);
    expect(pdcSignal.officialSourceBadge).toBe('OFFICIAL · PDC DISASTERAWARE');
    expect(pdcSignal.deliveredMailboxes).toEqual([
      'administrator@cascadia-em.com',
      'watchcenter@cascadia-em.com',
    ]);

    const ensSignal = parseGmailSignalDraft(
      'USGS ENS: M3.1 Earthquake — 5 km NE of Edmonds, WA',
      'USGS ENS <ens@ens.usgs.gov>',
      'Depth: 9.1 km. https://earthquake.usgs.gov/earthquakes/eventpage/uw62099999',
      { timestampIso: '2026-12-10T19:25:00Z' }
    );
    expect(ensSignal.detectedAgency).toBe('USGS');
    expect(ensSignal.isAuthoritativeOfficial).toBe(true);
    expect(ensSignal.officialSourceBadge).toBe('OFFICIAL · USGS ENS');

    // Verify fetchGmailSignalsOnDemand falls back from unreachable 5001 to live same-origin bridge
    vi.stubGlobal('window', {
      location: { origin: 'http://localhost:8080' },
      localStorage: {
        getItem: () => null,
        setItem: () => undefined,
      },
      dispatchEvent: () => true,
    });
    vi.stubGlobal('CustomEvent', class {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    });
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith('http://127.0.0.1:5001')) {
        throw new Error('ECONNREFUSED');
      }
      return {
        ok: true,
        json: async () => ({
          connected: true,
          messages: [
            {
              id: 'm-live-1',
              threadId: 'thr-nws-1',
              from: 'nws.seattle@noaa.gov',
              to: 'watchcenter@cascadia-em.com, administrator@cascadia-em.com',
              subject: 'NWS Seattle Wind Advisory — Puget Sound',
              text: 'Gusts to 48 mph expected through midnight.',
              date: '2026-12-10T19:30:00Z',
            },
          ],
        }),
      } as unknown as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const liveRes = await fetchGmailSignalsOnDemand(DEFAULT_GOOGLE_WORKSPACE_CONFIG);
      expect(liveRes.connected).toBe(true);
      expect(liveRes.bridgeUrlUsed).toBe('http://localhost:8080/api/v1/workspace');
      expect(liveRes.messages).toHaveLength(1);
      expect(liveRes.messages[0].sender).toBe('nws.seattle@noaa.gov');
      expect(liveRes.messages[0].deliveredMailboxes).toEqual([
        'watchcenter@cascadia-em.com',
        'administrator@cascadia-em.com',
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
