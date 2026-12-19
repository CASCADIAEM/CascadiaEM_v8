import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import type { ResolvedReportBranding } from '../../config/clientBrandingStore';
import {
  buildIconDrivenLifelinesReportHtml,
  type LifelineIconAssetMap,
} from './femaLifelinesModel';
import {
  buildOptionalMapSectionHtml,
  DEFAULT_REPORT_TIME_ZONE,
  formatReportDateTime24h,
} from './ics201ReportModel';
import {
  buildPhotoAttachmentsReportHtml,
  type ReportPhotoAttachment,
} from './reportAttachmentsModel';
import {
  CHECKLIST_INPUT_CUE_META,
  getChecklistProgress,
  PROCEDURE_CHECKLIST_PRESETS,
  type ChecklistInputCue,
  type ReportProcedureChecklistState,
} from './reportProcedureChecklistModel';
import {
  buildSevenDayForecastReportHtml,
  type SevenDayForecastState,
} from './sevenDayForecastModel';
import {
  buildRegionalEocStatusReportHtml,
  buildSpecialNotesAndGeneralMessagesReportHtml,
  buildWeatherAlertsBelowForecastHtml,
} from './reportSupplementalSections';
import { WATCH_REPORT_LABELS, type WatchReportEntry } from './types';
import { splitEntryTextAndUrl } from './watchReportDraftStore';
import {
  buildExecutiveSummaryBoxHtml,
  buildSingleParagraphExecutiveSummary,
  type WatchReportPackageInput,
} from './reportOutputTemplates';

export interface PaginatedReportPageMeta {
  pageNumber: number;
  totalPages: number;
  sectionTitles: string[];
}

export interface PaginatedReportResult {
  html: string;
  pageCount: number;
  pages: PaginatedReportPageMeta[];
}

export interface StructuredSectionPayload {
  sectionTitle: string;
  metadataBadges: Array<{ label: string; value: string }>;
  blocks: Array<{
    heading: string;
    items: Array<{ label: string; value: string }>;
  }>;
}

/**
 * Usable vertical height budget (px @ 96dpi) per US Letter portrait page after
 * @page margins and the running Page X of Y footer.
 */
export const LETTER_PAGE_CONTENT_BUDGET_PX = 840;

interface PageAccumulator {
  htmlFragments: string[];
  sectionTitles: string[];
  usedPx: number;
}

function createEmptyPage(): PageAccumulator {
  return {
    htmlFragments: [],
    sectionTitles: [],
    usedPx: 0,
  };
}

function estimateParagraphHeightPx(text: string, charsPerLine = 82, lineHeightPx = 17): number {
  const safe = (text || '').trim();
  if (!safe) return lineHeightPx;
  const paragraphs = safe.split(/\r?\n/);
  let lines = 0;
  for (const para of paragraphs) {
    lines += Math.max(1, Math.ceil(para.length / charsPerLine));
  }
  return lines * lineHeightPx + 6;
}

function estimateEntryRowHeightPx(cleanText: string, source: string): number {
  const summaryLines = cleanText
    .split(/\r?\n/)
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 42)), 0);
  const sourceLines = Math.max(1, Math.ceil((source || '').length / 26));
  return Math.max(36, Math.max(summaryLines, sourceLines) * 16 + 18);
}

function estimateChecklistRowHeightPx(label: string, detail: string): number {
  const labelLines = Math.max(1, Math.ceil(label.length / 54));
  const detailLines = Math.max(1, Math.ceil(detail.length / 60));
  return Math.max(44, (labelLines + detailLines) * 15 + 16);
}

function renderEntryTableHtml(
  headingText: string,
  captionText: string,
  rowsHtml: string,
  isContinuation: boolean
): string {
  const headingId = isContinuation ? '' : ' id="entries-heading"';
  return `<section aria-label="${escapeTemplateText(headingText)}" class="report-entries-section">
    <h2${headingId}>${escapeTemplateText(headingText)}</h2>
    <div class="table-wrap">
      <table>
        <caption>${escapeTemplateText(captionText)}</caption>
        <colgroup>
          <col style="width: 16%;" />
          <col style="width: 13%;" />
          <col style="width: 43%;" />
          <col style="width: 28%;" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Status</th>
            <th scope="col">Summary</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  </section>`;
}

function renderChecklistTableHtml(
  headingText: string,
  captionText: string,
  rowsHtml: string,
  isContinuation: boolean
): string {
  const headingId = isContinuation ? '' : ' id="procedure-checklist-heading"';
  return `<section aria-label="${escapeTemplateText(headingText)}" class="report-checklist-section" style="margin: 12px 0; max-width: 100%; box-sizing: border-box;">
    <h2${headingId}>${escapeTemplateText(headingText)}</h2>
    <div class="table-wrap">
      <table>
        <caption>${escapeTemplateText(captionText)}</caption>
        <colgroup>
          <col style="width: 15%;" />
          <col style="width: 13%;" />
          <col style="width: 15%;" />
          <col style="width: 57%;" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Phase</th>
            <th scope="col">Status</th>
            <th scope="col">Input Cue</th>
            <th scope="col">Action / Verification Item</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  </section>`;
}

function checklistCueStyle(cue: ChecklistInputCue): string {
  if (cue === 'AUTO') return 'background:#e0f2fe;color:#0c4a6e;border:1px solid #0284c7;';
  if (cue === 'HYBRID') return 'background:#fef3c7;color:#78350f;border:1px solid #b45309;';
  return 'background:#f1f5f9;color:#0f172a;border:1px solid #475569;';
}

function extractHeadAndFooterParts(populatedSingleDocHtml: string): {
  headHtml: string;
  headerHtml: string;
  footerHtml: string;
} {
  const headMatch = populatedSingleDocHtml.match(/<head>[\s\S]*?<\/head>/i);
  const headerMatch = populatedSingleDocHtml.match(/<header\s+class="doc-header"[\s\S]*?<\/header>/i);
  const footerMatch = populatedSingleDocHtml.match(/<footer\s+class="doc-footer"[\s\S]*?<\/footer>/i);

  return {
    headHtml: headMatch ? headMatch[0] : '<head><meta charset="UTF-8" /></head>',
    headerHtml: headerMatch ? headerMatch[0] : '',
    footerHtml: footerMatch ? footerMatch[0] : '',
  };
}

/**
 * Builds a true paginated US Letter document HTML (matching @media print / PDF output)
 * with distinct page sheets, clean page dividers/margins, Page X of Y running footers,
 * atomic compact blocks (header, lifelines, 7-day forecast, alert callouts), and
 * row-aware table pagination with repeated <thead> headers across pages.
 */
export function buildPaginatedReportDocument(params: {
  input: WatchReportPackageInput;
  populatedLockedHtml: string;
  structured: StructuredSectionPayload;
  brand: ResolvedReportBranding;
  cleanTitle: string;
  combinationAlertHtml: string;
  combinationDistributionHtml: string;
}): PaginatedReportResult {
  const {
    input,
    populatedLockedHtml,
    structured,
    cleanTitle,
    combinationAlertHtml,
    combinationDistributionHtml,
  } = params;
  const meta = WATCH_REPORT_LABELS[input.reportType];
  const effectiveTz = input.timeZone || DEFAULT_REPORT_TIME_ZONE;
  const { headHtml, headerHtml, footerHtml } = extractHeadAndFooterParts(populatedLockedHtml);

  const pages: PageAccumulator[] = [createEmptyPage()];
  const currentPage = () => pages[pages.length - 1];
  const startNextPage = () => {
    const next = createEmptyPage();
    pages.push(next);
    return next;
  };
  const pushAtomicBlock = (html: string, estimatedPx: number, sectionTitle?: string) => {
    if (!html.trim()) return;
    let target = currentPage();
    if (target.htmlFragments.length > 0 && target.usedPx + estimatedPx > LETTER_PAGE_CONTENT_BUDGET_PX) {
      target = startNextPage();
    }
    target.htmlFragments.push(html);
    target.usedPx += estimatedPx;
    if (sectionTitle && !target.sectionTitles.includes(sectionTitle)) {
      target.sectionTitles.push(sectionTitle);
    }
  };

  // 1. Page 1 Top Anchor: Exercise Banner + Locked Doc Header + optional Combination Alert
  if (input.isExerciseMode) {
    pushAtomicBlock(
      '<div class="exercise-banner" role="alert">EXERCISE REPORT — DRILL DATA ONLY</div>',
      46,
      'Exercise Banner'
    );
  }
  pushAtomicBlock(headerHtml, 175, 'Report Header');
  if (combinationAlertHtml) {
    pushAtomicBlock(combinationAlertHtml, 76, 'Notification Summary');
  }

  // 2. Item 1: FEMA Community Lifelines (ordered first — atomic compact block)
  const hasLifelines = Boolean(input.femaLifelines && input.femaLifelines.length > 0);
  if (hasLifelines && input.femaLifelines) {
    const lifelinesHtml = buildIconDrivenLifelinesReportHtml(
      input.femaLifelines,
      input.lifelineIconAssets as LifelineIconAssetMap | undefined,
      '1. FEMA Community Lifelines'
    );
    if (lifelinesHtml) {
      const nonNormalCount = input.femaLifelines.filter((l) => l.status !== 'GREEN').length;
      const lifelinesPx = 148 + (nonNormalCount > 0 ? 34 + nonNormalCount * 36 : 0);
      pushAtomicBlock(
        `<div class="report-atomic-block">${lifelinesHtml}</div>`,
        lifelinesPx,
        '1. FEMA Community Lifelines'
      );
    }
  }

  // 3. Item 2: SUMMARY (single-paragraph Watch Officer / AI Summary + structured details; no Op Period / Sequence clutter)
  const summaryHeading = hasLifelines ? '2. SUMMARY' : 'SUMMARY';
  const execSummary = buildSingleParagraphExecutiveSummary(input);
  const summaryBoxHtml = buildExecutiveSummaryBoxHtml(input);
  const summaryBoxPx = 44 + estimateParagraphHeightPx(execSummary.paragraph, 82, 17);

  const renderSchemaBox = (block: StructuredSectionPayload['blocks'][number]) => {
    const itemsHtml = block.items
      .map(
        (item) =>
          `<p style="margin: 0 0 6px 0;"><strong>${escapeTemplateText(item.label)}:</strong> ${escapeTemplateText(item.value)}</p>`
      )
      .join('\n');
    const estimatedPx =
      38 +
      block.items.reduce(
        (sum, item) => sum + estimateParagraphHeightPx(`${item.label}: ${item.value}`, 80, 17),
        0
      );
    return {
      html: `<div class="ics201-box report-atomic-block">
        <h3>${escapeTemplateText(block.heading)}</h3>
        ${itemsHtml}
      </div>`,
      estimatedPx,
    };
  };

  if (structured.blocks.length > 0) {
    const firstBox = renderSchemaBox(structured.blocks[0]);
    const leadHtml = `<section aria-labelledby="report-schema-heading" class="ics201-section">
      <h2 id="report-schema-heading">${escapeTemplateText(summaryHeading)}</h2>
      ${summaryBoxHtml}
      <div class="ics201-blocks" style="grid-template-columns: 1fr;">
        ${firstBox.html}
      </div>
    </section>`;
    pushAtomicBlock(leadHtml, 52 + summaryBoxPx + firstBox.estimatedPx, summaryHeading);

    for (let i = 1; i < structured.blocks.length; i++) {
      const box = renderSchemaBox(structured.blocks[i]);
      const continuationHtml = `<section aria-label="${escapeTemplateText(structured.blocks[i].heading)}" class="ics201-section" style="margin-top: 8px;">
        <div class="ics201-blocks" style="grid-template-columns: 1fr;">
          ${box.html}
        </div>
      </section>`;
      pushAtomicBlock(continuationHtml, box.estimatedPx + 12, structured.blocks[i].heading);
    }
  } else {
    const summaryOnlyHtml = `<section aria-labelledby="report-schema-heading" class="ics201-section">
      <h2 id="report-schema-heading">${escapeTemplateText(summaryHeading)}</h2>
      ${summaryBoxHtml}
    </section>`;
    pushAtomicBlock(summaryOnlyHtml, 52 + summaryBoxPx, summaryHeading);
  }

  // 4. Optional Map Attachment (atomic — never split mid-map)
  const mapHtml = buildOptionalMapSectionHtml(input.map);
  if (mapHtml) {
    const mapPx = input.map.imageDataUrl ? 310 : 125;
    pushAtomicBlock(
      `<div class="report-atomic-block">${mapHtml}</div>`,
      mapPx,
      'Operational Map'
    );
  }

  // 5. 7-Day Weather Forecast Strip + Active Weather Alerts directly below it
  const hasExplicitWeatherAlerts =
    input.weatherAlerts !== undefined && input.weatherAlerts !== null;
  const weatherAlertsList = hasExplicitWeatherAlerts ? input.weatherAlerts || [] : [];
  const weatherAlertsHtml = hasExplicitWeatherAlerts
    ? buildWeatherAlertsBelowForecastHtml(weatherAlertsList, effectiveTz)
    : '';
  const weatherAlertsPx = hasExplicitWeatherAlerts
    ? weatherAlertsList.length === 0
      ? 48
      : 54 + weatherAlertsList.length * 42
    : 0;

  if (input.sevenDayForecast && input.sevenDayForecast.days.length > 0) {
    const forecastHtml = buildSevenDayForecastReportHtml(
      input.sevenDayForecast as SevenDayForecastState,
      effectiveTz,
      { suppressInlineAlertCallout: hasExplicitWeatherAlerts }
    );
    if (forecastHtml) {
      if (hasExplicitWeatherAlerts && weatherAlertsHtml) {
        const combinedPx = 185 + weatherAlertsPx;
        if (combinedPx <= 540) {
          pushAtomicBlock(
            `<div class="report-atomic-block">${forecastHtml}${weatherAlertsHtml}</div>`,
            combinedPx,
            '7-Day Weather Forecast & Alerts'
          );
        } else {
          pushAtomicBlock(
            `<div class="report-atomic-block">${forecastHtml}</div>`,
            185,
            '7-Day Weather Forecast'
          );
          pushAtomicBlock(
            `<div class="report-atomic-block">${weatherAlertsHtml}</div>`,
            Math.min(weatherAlertsPx, LETTER_PAGE_CONTENT_BUDGET_PX - 40),
            'Active Weather Alerts'
          );
        }
      } else {
        const alertCount = input.sevenDayForecast.days.reduce(
          (sum, d) => sum + (d.alerts?.length || 0),
          0
        );
        const forecastPx = 185 + (alertCount > 0 ? 44 + alertCount * 34 : 0);
        pushAtomicBlock(
          `<div class="report-atomic-block">${forecastHtml}</div>`,
          forecastPx,
          '7-Day Weather Forecast'
        );
      }
    }
  } else if (hasExplicitWeatherAlerts && weatherAlertsHtml && weatherAlertsList.length > 0) {
    pushAtomicBlock(
      `<section aria-label="Active Weather Alerts" class="report-atomic-block" style="margin: 14px 0;">
        <h2>Active Weather Alerts</h2>
        ${weatherAlertsHtml}
      </section>`,
      Math.min(48 + weatherAlertsPx, LETTER_PAGE_CONTENT_BUDGET_PX - 40),
      'Active Weather Alerts'
    );
  }

  // 5b. Regional EOC Status (pulled from Report Composer)
  if (input.eocStatus) {
    const eocStatusHtml = buildRegionalEocStatusReportHtml(input.eocStatus, effectiveTz);
    if (eocStatusHtml) {
      pushAtomicBlock(eocStatusHtml, 310, 'Regional EOC Status');
    }
  }

  // 6. Procedure & Activation Checklist Table (row-aware pagination with repeated <thead>)
  if (input.procedureChecklist?.includeInReport && input.procedureChecklist.steps.length > 0) {
    const checklist = input.procedureChecklist as ReportProcedureChecklistState;
    const preset =
      PROCEDURE_CHECKLIST_PRESETS[checklist.presetId] ||
      PROCEDURE_CHECKLIST_PRESETS.ROUTINE_WATCH;
    const progress = getChecklistProgress(checklist);
    const prefix = input.isExerciseMode ? '[EXERCISE] ' : '';
    const baseHeading = `${prefix}Procedure & Activation Checklist — ${preset.name} (${progress.completed}/${progress.total} Complete)`;
    const contHeading = `${prefix}Procedure & Activation Checklist (Continued)`;

    const renderedSteps = checklist.steps.map((step) => {
      const cueMeta = CHECKLIST_INPUT_CUE_META[step.inputCue];
      const statusBadge = step.completed
        ? '<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.5pt;font-weight:800;background:#dcfce7;color:#14532d;border:1px solid #15803d;">[DONE]</span>'
        : '<span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.5pt;font-weight:800;background:#fef3c7;color:#78350f;border:1px solid #b45309;">[OPEN]</span>';
      return {
        html: `<tr>
          <td style="font-weight:700;">${escapeTemplateText(step.phase)}</td>
          <td>${statusBadge}</td>
          <td><span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.25pt;font-weight:800;${checklistCueStyle(step.inputCue)}">${escapeTemplateText(cueMeta.shortTag)}</span></td>
          <td style="white-space:pre-wrap;"><strong>${escapeTemplateText(step.label)}</strong><div style="font-size:8pt;color:#334155;margin-top:2px;">${escapeTemplateText(step.detail)}</div></td>
        </tr>`,
        heightPx: estimateChecklistRowHeightPx(step.label, step.detail),
      };
    });

    const tableHeaderOverheadPx = 92;
    let idx = 0;
    let isContinuation = false;
    while (idx < renderedSteps.length) {
      let target = currentPage();
      const remaining = LETTER_PAGE_CONTENT_BUDGET_PX - target.usedPx;
      if (
        target.htmlFragments.length > 0 &&
        remaining < tableHeaderOverheadPx + renderedSteps[idx].heightPx
      ) {
        target = startNextPage();
      }

      const chunk: string[] = [];
      let chunkPx = tableHeaderOverheadPx;
      while (idx < renderedSteps.length) {
        const nextRow = renderedSteps[idx];
        if (
          chunk.length > 0 &&
          target.usedPx + chunkPx + nextRow.heightPx > LETTER_PAGE_CONTENT_BUDGET_PX
        ) {
          break;
        }
        chunk.push(nextRow.html);
        chunkPx += nextRow.heightPx;
        idx++;
      }

      target.htmlFragments.push(
        renderChecklistTableHtml(
          isContinuation ? contHeading : baseHeading,
          preset.name,
          chunk.join('\n'),
          isContinuation
        )
      );
      target.usedPx += chunkPx;
      if (!target.sectionTitles.includes('Procedure Checklist')) {
        target.sectionTitles.push('Procedure Checklist');
      }
      isContinuation = true;
    }
  }

  // 7. Field Photos & Visual References (split cleanly between 2-up photo rows)
  if (input.photoAttachments && input.photoAttachments.length > 0) {
    const photos = input.photoAttachments as ReportPhotoAttachment[];
    // Pack photos in chunks of 2 per row so individual photo figures are never sliced across pages
    const photoRowPx = 290;
    let photoIdx = 0;
    let photoChunkNum = 0;
    while (photoIdx < photos.length) {
      let target = currentPage();
      const headingPx = photoChunkNum === 0 ? 52 : 28;
      const remaining = LETTER_PAGE_CONTENT_BUDGET_PX - target.usedPx;
      if (target.htmlFragments.length > 0 && remaining < headingPx + photoRowPx) {
        target = startNextPage();
      }

      const maxRowsHere = Math.max(
        1,
        Math.floor((LETTER_PAGE_CONTENT_BUDGET_PX - target.usedPx - headingPx) / photoRowPx)
      );
      const takeCount = Math.min(photos.length - photoIdx, maxRowsHere * 2);
      const slice = photos.slice(photoIdx, photoIdx + takeCount);
      const rawPhotoSection = buildPhotoAttachmentsReportHtml(slice, effectiveTz);
      const adjustedHtml =
        photoChunkNum === 0
          ? rawPhotoSection.replace(
              `Field Photos &amp; Visual References (${slice.length})`,
              `Field Photos &amp; Visual References (${photos.length})`
            )
          : rawPhotoSection.replace(
              `Field Photos &amp; Visual References (${slice.length})`,
              'Field Photos &amp; Visual References (Continued)'
            );
      const rowsUsed = Math.ceil(slice.length / 2);
      target.htmlFragments.push(adjustedHtml);
      target.usedPx += headingPx + rowsUsed * photoRowPx;
      if (!target.sectionTitles.includes('Field Photos')) {
        target.sectionTitles.push('Field Photos');
      }
      photoIdx += takeCount;
      photoChunkNum++;
    }
  }

  // 8. Operational Report Entries Table (row-aware pagination with repeated <thead>!)
  const entryRows = (input.entries as WatchReportEntry[]).map((item) => {
    const { cleanText } = splitEntryTextAndUrl(item.text, item.url);
    const isLong = cleanText.length > 260 || cleanText.includes('\n');
    return {
      html: `<tr${isLong ? ' class="long-entry-row"' : ''}>
          <td>${escapeTemplateText(formatReportDateTime24h(item.timestamp, effectiveTz))}</td>
          <td>${item.verified ? 'Confirmed' : '[UNCONFIRMED]'}</td>
          <td class="entry-summary-cell">${escapeTemplateText(cleanText)}</td>
          <td>${escapeTemplateText(item.source)}</td>
        </tr>`,
      heightPx: estimateEntryRowHeightPx(cleanText, item.source),
    };
  });

  const entryTableHeaderPx = 94;
  if (entryRows.length === 0) {
    const emptyTableHtml = renderEntryTableHtml(
      'Operational Report Entries (0)',
      `${meta.title} (${meta.abbr}) Operational Entries`,
      '<tr><td colspan="4">No entries attached.</td></tr>',
      false
    );
    pushAtomicBlock(emptyTableHtml, entryTableHeaderPx + 36, 'Operational Entries');
  } else {
    let rowIdx = 0;
    let isContinuation = false;
    while (rowIdx < entryRows.length) {
      let target = currentPage();
      const remaining = LETTER_PAGE_CONTENT_BUDGET_PX - target.usedPx;
      // Avoid orphaned table headings by ensuring at least the heading + thead + 1st row fits
      if (
        target.htmlFragments.length > 0 &&
        remaining < entryTableHeaderPx + entryRows[rowIdx].heightPx
      ) {
        target = startNextPage();
      }

      const chunk: string[] = [];
      let chunkPx = entryTableHeaderPx;
      while (rowIdx < entryRows.length) {
        const nextRow = entryRows[rowIdx];
        if (
          chunk.length > 0 &&
          target.usedPx + chunkPx + nextRow.heightPx > LETTER_PAGE_CONTENT_BUDGET_PX
        ) {
          break;
        }
        chunk.push(nextRow.html);
        chunkPx += nextRow.heightPx;
        rowIdx++;
      }

      const heading = isContinuation
        ? `Operational Report Entries (Continued — ${input.entries.length} Total)`
        : `Operational Report Entries (${input.entries.length})`;
      const caption = isContinuation
        ? `${meta.title} (${meta.abbr}) Operational Entries (Continued)`
        : `${meta.title} (${meta.abbr}) Operational Entries`;

      target.htmlFragments.push(
        renderEntryTableHtml(heading, caption, chunk.join('\n'), isContinuation)
      );
      target.usedPx += chunkPx;
      if (!target.sectionTitles.includes('Operational Entries')) {
        target.sectionTitles.push('Operational Entries');
      }
      isContinuation = true;
    }
  }

  // 9. Special Notes & General Messages (at the end of the report, above footer)
  const specialNotesHtml = buildSpecialNotesAndGeneralMessagesReportHtml({
    specialNotes: input.specialNotes,
    generalMessages: input.generalMessages,
    timeZone: effectiveTz,
  });
  if (specialNotesHtml) {
    const notesTextPx = input.specialNotes?.trim()
      ? 48 + estimateParagraphHeightPx(input.specialNotes, 82, 17)
      : 0;
    const noticesCount = input.generalMessages?.length || 0;
    const noticesPx = noticesCount > 0 ? 48 + noticesCount * 46 : 0;
    pushAtomicBlock(
      specialNotesHtml,
      Math.min(54 + notesTextPx + noticesPx, LETTER_PAGE_CONTENT_BUDGET_PX - 40),
      'Special Notes & General Messages'
    );
  }

  // 10. Combination Distribution Metadata + Locked Document Footer
  if (combinationDistributionHtml) {
    pushAtomicBlock(combinationDistributionHtml, 86, 'Distribution Metadata');
  }
  if (footerHtml) {
    pushAtomicBlock(footerHtml, 86);
  }

  // Assemble discrete paginated sheets with clean dividers and Page X of Y running footers
  const totalPages = pages.length;
  const pageMetas: PaginatedReportPageMeta[] = [];
  const sheetsHtml = pages
    .map((page, index) => {
      const pageNumber = index + 1;
      pageMetas.push({
        pageNumber,
        totalPages,
        sectionTitles: page.sectionTitles,
      });

      const dividerHtml =
        pageNumber < totalPages
          ? `<div class="report-page-divider" role="separator" aria-label="Page break between Page ${pageNumber} and Page ${pageNumber + 1}">
              <span>Page ${pageNumber} of ${totalPages} · Page Break · Page ${pageNumber + 1}</span>
            </div>`
          : '';

      return `<article class="report-page" id="report-page-${pageNumber}" data-page-number="${pageNumber}" data-total-pages="${totalPages}" aria-label="Report Page ${pageNumber} of ${totalPages}">
        <div class="report-page-body">
          ${page.htmlFragments.join('\n')}
        </div>
        <div class="report-page-footer" aria-label="Page ${pageNumber} of ${totalPages}">
          <span class="report-page-footer-meta">${escapeTemplateText(input.header.reportId)} · ${escapeTemplateText(cleanTitle)}</span>
          <span class="report-page-footer-count">Page ${pageNumber} of ${totalPages}</span>
        </div>
      </article>
      ${dividerHtml}`;
    })
    .join('\n');

  const finalHtml = `<!DOCTYPE html>
<html lang="en" data-locked-template="true" data-paginated-document="true" data-page-count="${totalPages}">
${headHtml}
<body class="paginated-doc">
  <main class="report-document-stack" aria-label="Paginated Report Document (${totalPages} ${totalPages === 1 ? 'Page' : 'Pages'})">
    ${sheetsHtml}
  </main>
</body>
</html>`;

  return {
    html: finalHtml,
    pageCount: totalPages,
    pages: pageMetas,
  };
}
