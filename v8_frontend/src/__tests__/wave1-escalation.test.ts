import { describe, expect, it } from 'vitest';
import iapBaseTemplateHtml from '../modules/escalation/templates/iap-base.html?raw';
import { DEFAULT_PACE_COMMS, qualifiesForSpotAlert } from '../modules/escalation/types';
import {
  buildErtCalendarMeetPayload,
  buildGoogleDocsTokenBundle,
  parseGmailSignalDraft,
} from '../modules/escalation/workspacePayloads';
import { assertLockedTemplateIntegrity, populateLockedTemplate } from '../modules/sitrep/lockedTemplateEngine';

describe('Wave 1 Guided Escalation, ERT P>A>C>E Briefing & Google Workspace Payloads', () => {
  it('detects qualifying USGS earthquake & PAGER spot-alert criteria', () => {
    const strongQuake = qualifiesForSpotAlert({
      source: 'USGS',
      severity: 'WARNING',
      magnitude: 4.8,
      pagerAlert: 'yellow',
    });
    expect(strongQuake.qualifies).toBe(true);
    expect(strongQuake.reason).toContain('M4.8');
    expect(strongQuake.reason).toContain('PAGER YELLOW');

    const minorQuake = qualifiesForSpotAlert({
      source: 'USGS',
      severity: 'INFO',
      magnitude: 2.6,
      pagerAlert: null,
    });
    expect(minorQuake.qualifies).toBe(false);
  });

  it('builds a 30-minute ERT Briefing & Google Meet packet with What, Who, Actions, and P>A>C>E comms', () => {
    const payload = buildErtCalendarMeetPayload(
      {
        whatSummary: 'Prolonged power outage affecting 98026 after Wind Advisory escalation.',
        whoNotificationList: ['Jordan Rivera (WATCH_OFFICER)', 'Morgan Chen (FINANCE)'],
        actionsChecklist: [{ id: 'a1', text: 'Deploy 25kW generator to community shelter', done: false }],
        paceComms: DEFAULT_PACE_COMMS,
        meetingSlotMinutes: 30,
        meetingStartIso: '2026-12-09T20:30:00.000Z',
        googleMeetUrl: 'https://meet.google.com/abc-defg-hij',
        humanSignOffBy: 'watch@cascadia-em.com',
        humanSignOffConfirmed: true,
      },
      '98026 Windstorm Outage',
      true
    );

    expect(payload.durationMinutes).toBe(30);
    expect(payload.summary).toContain('[EXERCISE]');
    expect(payload.description).toContain('WHAT (Spot Report Summary)');
    expect(payload.description).toContain('WHO (Team Notification List)');
    expect(payload.description).toContain('ACTIONS (Response Checklist)');
    expect(payload.description).toContain('P (Primary): Google Meet');
    expect(payload.description).toContain('A (Alternate): Phone Conference Bridge');
    expect(payload.description).toContain('C (Contingency): MeshCore');
    expect(payload.description).toContain('E (Emergency): Two-Way Radio Net');
    expect(payload.description).toContain('Cascadia Emergency Management, LLC');
  });

  it('produces locked Google Docs MCP token bundles, Gmail triage signals, and valid locked IAP Base HTML', () => {
    const bundle = buildGoogleDocsTokenBundle('IAP_BASE', 'planner@cascadia-em.com', false, {
      INCIDENT_NAME: '98026 Windstorm Outage',
      OPERATIONAL_PERIOD: 'OP-1',
    });
    expect(bundle.lockedLayoutPolicy).toBe('POPULATE_TOKENS_ONLY');
    expect(bundle.tokens['{{INCIDENT_NAME}}']).toBe('98026 Windstorm Outage');
    expect(bundle.tokens['{{BRAND_AUTHORITY}}']).toBe('Michael B. Fearnehough, Chief');

    const triaged = parseGmailSignalDraft(
      'Utility Outage Warning — 98026 Feeder 4',
      'ops@pud.org',
      '4,200 customers without power; restoration ETA 6 hours.'
    );
    expect(triaged.source).toBe('GMAIL_INTAKE');
    expect(triaged.severity).toBe('WARNING');

    expect(() => assertLockedTemplateIntegrity(iapBaseTemplateHtml)).not.toThrow();
    const renderedIap = populateLockedTemplate(
      iapBaseTemplateHtml,
      {
        INCIDENT_NAME: '98026 Windstorm Outage',
        INCIDENT_NUMBER: 'CEM-2026-0002',
        OPERATIONAL_PERIOD: 'OP-1',
        EOC_ACTIVATION_LEVEL: 'Partial Activation',
        PREPARED_BY: 'planner@cascadia-em.com',
        PREPARED_AT: '2026-12-09T21:00:00.000Z',
        SAFETY_MESSAGE: 'Watch for downed utility lines.',
        PLANNING_CYCLE_NOTES: 'Next briefing at 08:00.',
        PACE_PRIMARY: DEFAULT_PACE_COMMS.primary,
        PACE_ALTERNATE: DEFAULT_PACE_COMMS.alternate,
        PACE_CONTINGENCY: DEFAULT_PACE_COMMS.contingency,
        PACE_EMERGENCY: DEFAULT_PACE_COMMS.emergency,
      },
      {
        EXERCISE_BANNER: '',
        OBJECTIVES_ITEMS: '<li>Maintain backup power at critical shelters.</li>',
        ASSIGNMENT_ROWS: '<tr><td>Resource</td><td>CEM-GEN-01</td><td>Deployed</td></tr>',
      }
    );
    expect(renderedIap).toContain('/assets/logo/cem_logo.png');
    expect(renderedIap).toContain('Arial, Helvetica, sans-serif');
    expect(renderedIap).toContain('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');
  });
});
