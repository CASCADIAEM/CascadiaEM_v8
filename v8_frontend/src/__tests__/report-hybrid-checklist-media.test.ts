import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildProcedureChecklistReportHtml,
  createProcedureChecklistState,
  formatProcedureChecklistPlainText,
  getChecklistProgress,
  PROCEDURE_CHECKLIST_PRESETS,
  toggleProcedureChecklistStep,
} from '../modules/watchOfficer/reportProcedureChecklistModel';
import {
  buildPhotoAttachmentsReportHtml,
  createReferencedPhotoAttachment,
  formatPhotoAttachmentsPlainText,
  isSafePhotoUrl,
  type ReportPhotoAttachment,
} from '../modules/watchOfficer/reportAttachmentsModel';
import {
  buildFormattedEmailReport,
  buildPdfPrintReportHtml,
  createDefaultReportSchemaData,
} from '../modules/watchOfficer/reportOutputTemplates';
import { createDefaultMapAttachment } from '../modules/watchOfficer/ics201ReportModel';
import watchReportTemplateHtml from '../modules/watchOfficer/templates/watch-report.html?raw';

describe('Hybrid Procedure & Activation Checklists (Routine Watch + Rapid No-Notice Earthquake)', () => {
  it('supports routine watch and rapid no-notice earthquake presets with Auto/Human/Hybrid cues and Exercise Mode tagging', () => {
    const routine = createProcedureChecklistState('ROUTINE_WATCH', false);
    expect(routine.includeInReport).toBe(false);
    expect(buildProcedureChecklistReportHtml(routine, false)).toBe('');

    const eqInitial = createProcedureChecklistState('RAPID_EARTHQUAKE', true);
    expect(eqInitial.steps.length).toBeGreaterThanOrEqual(5);
    expect(PROCEDURE_CHECKLIST_PRESETS.RAPID_EARTHQUAKE.modeTag).toBe('RAPID_SURGE');

    const progressBefore = getChecklistProgress(eqInitial);
    expect(progressBefore.completed).toBe(0);
    expect(progressBefore.autoCount).toBeGreaterThan(0);
    expect(progressBefore.humanCount).toBeGreaterThan(0);
    expect(progressBefore.hybridCount).toBeGreaterThan(0);

    const eqChecked = toggleProcedureChecklistStep(
      eqInitial,
      eqInitial.steps[0].id,
      '2026-12-12T18:55:00.000Z'
    );
    expect(getChecklistProgress(eqChecked).completed).toBe(1);
    expect(eqChecked.steps[0].completedAtIso).toBe('2026-12-12T18:55:00.000Z');

    const html = buildProcedureChecklistReportHtml(eqChecked, true);
    expect(html).toContain('[EXERCISE] Procedure &amp; Activation Checklist');
    expect(html).toContain('[DONE]');
    expect(html).toContain('[OPEN]');
    expect(html).toContain('[AUTO]');
    expect(html).toContain('[HUMAN]');
    expect(html).toContain('[HYBRID]');

    const plain = formatProcedureChecklistPlainText(eqChecked, true).join('\n');
    expect(plain).toContain('[EXERCISE] PROCEDURE & ACTIVATION CHECKLIST');
    expect(plain).toContain('[DONE] [AUTO]');
  });
});

describe('Graceful Long Notes & Sovereign Photo Attachments in Reports', () => {
  it('renders long multi-line notes and photo attachments cleanly without clipping or unsafe image URLs', () => {
    expect(isSafePhotoUrl('https://wsdot.wa.gov/traffic/cam.jpg')).toBe(true);
    expect(isSafePhotoUrl('/vault/media/2026-12-12/bridge.jpg')).toBe(true);
    expect(isSafePhotoUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafePhotoUrl('javascript:alert(1)')).toBe(false);

    const vaultPhoto: ReportPhotoAttachment = {
      id: 'photo-1',
      caption: 'Edmonds Ferry Terminal approach roadway inspection',
      sourceAttribution: 'WSDOT Field Crew',
      takenAtIso: '2026-12-12T18:45:00.000Z',
      vaultRefPath: '/vault/media/2026-12-12/a1b2c3d4-ferry-approach.jpg',
      sha256Prefix: 'a1b2c3d4e5f60718',
      previewDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      verified: true,
    };
    const referencedUnconfirmed = createReferencedPhotoAttachment({
      caption: 'Reported shoreline bulkhead crack near Marina Beach',
      sourceAttribution: 'Resident Call-In',
      referenceUrlOrPath: '/vault/media/2026-12-12/marina-bulkhead.jpg',
      verified: false,
    });

    const photosHtml = buildPhotoAttachmentsReportHtml([vaultPhoto, referencedUnconfirmed]);
    expect(photosHtml).toContain('Field Photos &amp; Visual References (2)');
    expect(photosHtml).toContain('photo-attachments-grid');
    expect(photosHtml).toContain('VERIFIED');
    expect(photosHtml).toContain('[UNCONFIRMED]');
    expect(photosHtml).toContain('SHA-256: a1b2c3d4e5f60718');

    const photosPlain = formatPhotoAttachmentsPlainText([vaultPhoto, referencedUnconfirmed]).join(
      '\n'
    );
    expect(photosPlain).toContain('FIELD PHOTOS & VISUAL REFERENCES (2)');
    expect(photosPlain).toContain('[UNCONFIRMED]');

    const longMultiParagraphNote = [
      'Paragraph 1: Initial seismic shake assessment completed across South Snohomish County corridors.',
      'Paragraph 2: Public Works inspectors checked SR-104 viaduct approaches, water reservoir valves, and Edmonds Way overpasses with no structural failure observed so far.',
      'Paragraph 3: Continued monitoring for aftershocks and utility feeder trips across 98020/98026; reference log token https://eoc.cascadia-em.local/incidents/2026-12-12/very-long-unbroken-reference-identifier-for-overflow-wrapping-test.',
    ].join('\n\n');

    const eqChecklist = createProcedureChecklistState('RAPID_EARTHQUAKE', true);

    const pkgInput = {
      reportType: 'INITIAL_OPERATING_REPORT' as const,
      reportTitle: 'IOR: Seismic Activation - 2026-12-12 [IMMEDIATE ACTION]',
      urgencyTag: 'IMMEDIATE ACTION',
      missionName: 'Seismic Activation',
      missionNumber: 'CEM-2026-EQ1',
      opPeriod: 'OP-1',
      preparedBy: 'Duty Watch Officer',
      isExerciseMode: true,
      header: {
        incidentEventName: 'Seismic Activation',
        reportType: 'INITIAL_OPERATING_REPORT' as const,
        reportId: 'IOR-20261212-01',
        dateTimeIso: '2026-12-12T18:55:00.000Z',
        locationArea: 'Edmonds / South Snohomish County (98026)',
        currentSituationAndImpacts: longMultiParagraphNote,
        initialActionsAndStatus: 'EOC activated; field safety sweep underway.',
        factsVerified: false,
        recordProvenance: 'AI-Drafted' as const,
      },
      schema: createDefaultReportSchemaData('Level 2 — Partial Activation'),
      map: createDefaultMapAttachment(),
      entries: [
        {
          id: 'entry-long-1',
          timestamp: '2026-12-12T18:50:00.000Z',
          text: longMultiParagraphNote,
          source: 'Field Operations Unit',
          verified: true,
          sourceType: 'Human-Verified' as const,
        },
      ],
      procedureChecklist: eqChecklist,
      photoAttachments: [vaultPhoto, referencedUnconfirmed],
    };

    const pdfHtml = buildPdfPrintReportHtml(pkgInput, watchReportTemplateHtml);
    expect(pdfHtml).toContain('class="long-entry-row"');
    expect(pdfHtml).toContain('class="entry-summary-cell"');
    expect(pdfHtml).toContain('Procedure &amp; Activation Checklist');
    expect(pdfHtml).toContain('Field Photos &amp; Visual References (2)');
    expect(pdfHtml).toContain('EXERCISE REPORT — DRILL DATA ONLY');
    expect(pdfHtml).toContain('photo-attachments-grid');
    expect(pdfHtml).toContain('white-space: pre-wrap;');

    const email = buildFormattedEmailReport(pkgInput);
    expect(email.plainTextBody).toContain('PROCEDURE & ACTIVATION CHECKLIST');
    expect(email.plainTextBody).toContain('FIELD PHOTOS & VISUAL REFERENCES (2)');
    expect(email.htmlBody).toContain('white-space:pre-wrap;overflow-wrap:anywhere;');
    expect(email.htmlBody).toContain('Field Photos &amp; Visual References (2)');
  });

  it('enforces WCAG attributes, plain NIMS wording, Exercise Mode isolation, and safety guardrails', () => {
    const checklistDrawerSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/ReportProcedureChecklistDrawer.tsx'),
      'utf8'
    );
    const checklistModelSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/reportProcedureChecklistModel.ts'),
      'utf8'
    );
    const photosSectionSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/ReportPhotoAttachmentsSection.tsx'),
      'utf8'
    );
    const photosModelSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/reportAttachmentsModel.ts'),
      'utf8'
    );
    const panelSrc = readFileSync(
      resolve(__dirname, '../modules/watchOfficer/WatchReportsPanel.tsx'),
      'utf8'
    );

    for (const src of [checklistDrawerSrc, checklistModelSrc, photosSectionSrc, photosModelSrc]) {
      expect(src).not.toMatch(/\b(alert|confirm)\s*\(/);
      expect(src).not.toMatch(/\bsetInterval\s*\(/);
      expect(src).not.toMatch(/corsproxy|allorigins|codetabs/i);
      expect(src).not.toMatch(/\btactical\b/i);
    }

    expect(checklistDrawerSrc).toContain('aria-expanded={drawerOpen}');
    expect(checklistDrawerSrc).toContain('aria-controls="cem-procedure-checklist-body"');
    expect(checklistDrawerSrc).toContain('Rapid Earthquake');
    expect(photosSectionSrc).toContain('aria-expanded={expanded}');
    expect(photosSectionSrc).toContain('aria-controls="cem-report-photos-body"');
    expect(panelSrc).toContain('checklistsByMode');
    expect(panelSrc).toContain('photosByMode');
    expect(panelSrc).toContain('subscribeEocBroadcast');
    expect(panelSrc).toContain('unsubscribe()');
  });
});
