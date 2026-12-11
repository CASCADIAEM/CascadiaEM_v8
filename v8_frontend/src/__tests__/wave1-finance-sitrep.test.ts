import { describe, expect, it } from 'vitest';
import templateHtml from '../modules/sitrep/templates/executive-sitrep.html?raw';
import watchReportTemplateHtml from '../modules/watchOfficer/templates/watch-report.html?raw';
import {
  calculateCostEntryTotal,
  calculateThresholdUsd,
  summarizeIncidentFinance,
} from '../modules/finance/financeCalculator';
import {
  createDefaultLifelines,
  FEMA_LIFELINE_NAMES,
  validateExecutiveSitRepPayload,
  type ExecutiveSitRepPayload,
} from '../modules/sitrep/types/ExecutiveSitRepPayload';
import { renderExecutiveSitRepHtml, sanitizeSitRepForScope } from '../modules/sitrep/sitrepSanitizer';
import { assertLockedTemplateIntegrity, populateLockedTemplate } from '../modules/sitrep/lockedTemplateEngine';

describe('Wave 1 Finance Calculator & Gold Standard Executive SitRep', () => {
  it('computes dynamic FEMA PA threshold and fringe-inclusive costs with zero hardcoded thresholds', () => {
    const thresholdUsd = calculateThresholdUsd(4.6, 50000);
    expect(thresholdUsd).toBe(230000);

    const personnelEntry = calculateCostEntryTotal(10, 60, 25);
    expect(personnelEntry).toBe(750);

    const summary = summarizeIncidentFinance(
      [
        {
          id: 'c1',
          tenant_id: 't1',
          incident_id: 'i1',
          mission_id: null,
          is_exercise: 0,
          phase: 'RESPONSE',
          fema_category: 'B',
          cost_type: 'PERSONNEL',
          description: 'Watch Shift',
          quantity: 10,
          unit_rate_usd: 18400,
          fringe_rate_pct: 0,
          total_usd: 184000,
          source_type: 'Human-Verified',
          actor_id: 'fin@cascadia-em.local',
          recorded_at: new Date().toISOString(),
        },
      ],
      [],
      [],
      [],
      {
        id: 'ft1',
        tenant_id: 't1',
        fiscal_year: 2026,
        per_capita_indicator: 4.6,
        population_baseline: 50000,
        calculated_threshold_usd: thresholdUsd,
        effective_date: '2026-10-01',
        updated_at: new Date().toISOString(),
        actor_id: 'admin',
      },
      'RESPONSE'
    );

    expect(summary.thresholdPercent).toBe(80);
    expect(summary.thresholdState).toBe('APPROACHING');
  });

  it('enforces 8 FEMA Lifelines, <= 4 BLUF bullets (<= 180 chars), [UNCONFIRMED] badge, and SHARED_COP stripping/redaction', () => {
    expect(FEMA_LIFELINE_NAMES).toHaveLength(8);

    const basePayload: ExecutiveSitRepPayload = {
      reportId: 'rep-001',
      incidentNumber: 'CEM-2026-0001',
      incidentName: 'Coastal Windstorm Response',
      operationalPeriod: 'OP-2',
      preparedBy: 'watch.officer@cascadia-em.local',
      preparedAt: '2026-12-09T20:00:00.000Z',
      isExercise: false,
      distributionScope: 'INTERNAL_SOVEREIGN',
      blufBullets: [
        {
          text: 'Power restoration crews deployed to Sector 3 substation.',
          sourceAttribution: 'County PUD Ops Desk',
          timestamp: '2026-12-09T19:40:00.000Z',
          verified: true,
        },
        {
          text: 'Unverified report of culvert blockage on River Road.',
          sourceAttribution: 'Field Caller #4',
          timestamp: '2026-12-09T19:45:00.000Z',
          verified: false,
        },
        {
          text: 'Tribal sacred site perimeter protection notes (confidential).',
          sourceAttribution: 'Tribal Historic Preservation Office',
          timestamp: '2026-12-09T19:50:00.000Z',
          verified: true,
          isProtectedTribalData: true,
        },
      ],
      femaLifelines: createDefaultLifelines(),
      linesOfEffort: [
        {
          objective: 'Restore primary feeder power to emergency shelters',
          leadSection: 'Operations',
          status: 'IN_PROGRESS',
          nextMilestone: '22:00 PST energization test',
        },
      ],
      internalCostMeter: {
        fiscalYear: 2026,
        standbyTotalUsd: 12000,
        responseTotalUsd: 68000,
        recoveryTotalUsd: 0,
        grandTotalUsd: 80000,
        thresholdUsd: 230000,
        thresholdPercent: 34.8,
      },
      redactedFieldCount: 0,
    };

    // 1. INTERNAL_SOVEREIGN keeps cost meter & tags unverified item [UNCONFIRMED]
    const internalSanitized = sanitizeSitRepForScope(basePayload);
    expect(validateExecutiveSitRepPayload(internalSanitized).valid).toBe(true);
    expect(internalSanitized.internalCostMeter).toBeDefined();
    expect(internalSanitized.blufBullets[1].text.startsWith('[UNCONFIRMED]')).toBe(true);

    const internalHtml = renderExecutiveSitRepHtml(internalSanitized, templateHtml);
    expect(internalHtml).toContain('Internal Financial Posture');
    expect(internalHtml).toContain('[UNCONFIRMED]');
    expect(internalHtml).toContain('scope="col"');
    expect(internalHtml).toContain('<caption>');

    // 2. SHARED_COP automatically strips internalCostMeter AND redacts Tribal-protected data
    const sharedSanitized = sanitizeSitRepForScope({
      ...basePayload,
      distributionScope: 'SHARED_COP',
    });
    expect(validateExecutiveSitRepPayload(sharedSanitized).valid).toBe(true);
    expect(sharedSanitized.internalCostMeter).toBeUndefined();
    expect(sharedSanitized.redactedFieldCount).toBe(1);
    expect(sharedSanitized.blufBullets.some((b) => b.text.includes('sacred site'))).toBe(false);

    const sharedHtml = renderExecutiveSitRepHtml(sharedSanitized, templateHtml);
    expect(sharedHtml).not.toContain('Internal Financial Posture');
    expect(sharedHtml).not.toContain('sacred site');
    expect(sharedHtml).toContain('Internal Cost Meter stripped');
  });

  it('enforces locked Deep Navy & Gold report templates, local seal slot, Arial typography, and LLC attribution', () => {
    expect(() => assertLockedTemplateIntegrity(templateHtml)).not.toThrow();
    expect(() => assertLockedTemplateIntegrity(watchReportTemplateHtml)).not.toThrow();
    expect(() => assertLockedTemplateIntegrity('<html><body>tampered</body></html>')).toThrow(/LOCKED_TEMPLATE_VIOLATION/);

    const renderedWatchReport = populateLockedTemplate(
      watchReportTemplateHtml,
      {
        REPORT_TITLE: '<script>alert(1)</script> Daily Watch Summary',
        REPORT_TYPE_LABEL: 'Daily Situational Awareness Report',
        MISSION_NAME: 'Cascadia Watch',
        MISSION_NUMBER: 'CEM-2026-0001',
        OPERATIONAL_PERIOD: 'OP-1',
        PREPARED_BY: 'watch@cascadia-em.com',
        PREPARED_AT: '2026-12-09T20:00:00.000Z',
        ENTRY_COUNT: '1',
      },
      {
        EXERCISE_BANNER: '',
        SUMMARY_SECTION: '',
        REPORT_ROWS: '<tr><td>12:00</td><td>Confirmed</td><td>All systems normal</td><td>Watch Desk</td></tr>',
      }
    );

    expect(renderedWatchReport).toContain('/assets/logo/cem_logo.png');
    expect(renderedWatchReport).toContain('Arial, Helvetica, sans-serif');
    expect(renderedWatchReport).not.toContain('Courier');
    expect(renderedWatchReport).toContain('Cascadia Emergency Management, LLC');
    expect(renderedWatchReport).toContain('POC: <strong>Michael B. Fearnehough, Chief</strong>');
    expect(renderedWatchReport).toContain('© 2026 Cascadia Emergency Management, LLC. All rights reserved.');
    expect(renderedWatchReport).not.toContain('Principal Authority:');
    expect(renderedWatchReport).not.toContain('FEMA NIMS Interoperability Compliant');
    expect(renderedWatchReport).not.toContain('<script>alert(1)</script>');
    expect(renderedWatchReport).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
