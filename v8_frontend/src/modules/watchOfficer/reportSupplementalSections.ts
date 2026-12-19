import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import type { GeneralNoticeRecord } from '../eocOperations/eocOpsStore';
import {
  DEFAULT_REPORT_TIME_ZONE,
  formatReportDateTime24h,
  normalizeSingleLineText,
} from './ics201ReportModel';
import {
  EOC_STATUS_LABELS,
  TRACKED_JURISDICTION_ORDER,
  type JurisdictionEocBoardState,
  type JurisdictionEocStatus,
  type SeocAwcCondition,
} from './jurisdictionEocStatusStore';
import type { ForecastAlertSeverity, SevenDayForecastState } from './sevenDayForecastModel';
import type { HazardSignal } from './types';

export interface ReportWeatherAlertItem {
  id: string;
  event: string;
  severity: ForecastAlertSeverity;
  area: string;
  headline: string;
  source: string;
  dayContext?: string;
  timestampIso?: string;
}

const SEVERITY_ORDER: Record<ForecastAlertSeverity, number> = {
  WARNING: 0,
  WATCH: 1,
  ADVISORY: 2,
  STATEMENT: 3,
};

function inferWeatherAlertSeverity(title: string, signalSeverity: HazardSignal['severity']): ForecastAlertSeverity {
  const lower = title.toLowerCase();
  if (lower.includes('warning') || lower.includes('emergency') || signalSeverity === 'CRITICAL') {
    return 'WARNING';
  }
  if (lower.includes('watch')) return 'WATCH';
  if (lower.includes('advisory') || signalSeverity === 'WARNING') return 'ADVISORY';
  return 'STATEMENT';
}

/**
 * Merges point-specific 7-Day Forecast alerts with live NWS Watch Signals
 * into a deduplicated, severity-sorted list printed directly below the 7-Day Forecast.
 */
export function extractReportWeatherAlerts(
  forecast: SevenDayForecastState | null | undefined,
  liveWeatherSignals: ReadonlyArray<HazardSignal> = [],
  maxItems = 12
): ReportWeatherAlertItem[] {
  const deduped = new Map<string, ReportWeatherAlertItem>();

  if (forecast?.days?.length) {
    for (const day of forecast.days) {
      for (const alert of day.alerts || []) {
        const event = normalizeSingleLineText(alert.event || 'Weather Alert');
        const headline = normalizeSingleLineText(alert.headline || event);
        const key = `${event.toLowerCase()}|${headline.toLowerCase().slice(0, 72)}`;
        const existing = deduped.get(key);
        const dayTag = `${day.dayLabel} (${day.dateIso})`;
        if (existing) {
          if (existing.dayContext && !existing.dayContext.includes(dayTag)) {
            existing.dayContext = `${existing.dayContext}, ${dayTag}`;
          }
        } else {
          deduped.set(key, {
            id: `fc-${day.id}-${deduped.size}`,
            event,
            severity: alert.severity,
            area: forecast.locationLabel || 'Forecast Area',
            headline,
            source: forecast.sourceLabel || 'NWS',
            dayContext: dayTag,
            timestampIso: alert.onset || forecast.fetchedAtIso,
          });
        }
      }
    }
  }

  for (const sig of liveWeatherSignals) {
    if (sig.source !== 'NWS_NOAA') continue;
    const event = normalizeSingleLineText(sig.title || 'Weather Alert');
    const area = normalizeSingleLineText(sig.region || 'Washington / PNW');
    const headline = normalizeSingleLineText(sig.summary || event);
    const key = `${event.toLowerCase()}|${area.toLowerCase().slice(0, 48)}`;
    if (deduped.has(key)) continue;

    // Avoid duplicating a forecast-point alert with the same event name & similar headline
    const alreadyCoveredByEvent = Array.from(deduped.values()).some(
      (item) =>
        item.event.toLowerCase() === event.toLowerCase() &&
        (item.headline.toLowerCase().includes(headline.toLowerCase().slice(0, 32)) ||
          headline.toLowerCase().includes(item.headline.toLowerCase().slice(0, 32)))
    );
    if (alreadyCoveredByEvent) continue;

    deduped.set(key, {
      id: sig.id || `nws-${deduped.size}`,
      event,
      severity: inferWeatherAlertSeverity(event, sig.severity),
      area,
      headline,
      source: sig.sourceLabel || 'NWS / NOAA',
      timestampIso: sig.timestamp,
    });
  }

  return Array.from(deduped.values())
    .sort((a, b) => {
      const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.event.localeCompare(b.event);
    })
    .slice(0, maxItems);
}

function weatherSeverityBadgeStyle(severity: ForecastAlertSeverity): string {
  if (severity === 'WARNING') return 'background:#b91c1c;color:#ffffff;border:1px solid #7f1d1d;';
  if (severity === 'WATCH') return 'background:#c2410c;color:#ffffff;border:1px solid #7c2d12;';
  if (severity === 'ADVISORY') return 'background:#b45309;color:#ffffff;border:1px solid #78350f;';
  return 'background:#475569;color:#ffffff;border:1px solid #1e293b;';
}

/**
 * Print-friendly Active Weather Alerts block rendered directly below the 7-Day Weather Forecast.
 */
export function buildWeatherAlertsBelowForecastHtml(
  alerts: ReadonlyArray<ReportWeatherAlertItem>,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  if (alerts.length === 0) {
    return `<div role="region" aria-label="Active Weather Alerts" style="margin-top:8px;padding:7px 10px;border:1px solid #94a3b8;border-left:4px solid #475569;background:#f8fafc;color:#0f172a;border-radius:5px;font-size:8.5pt;box-sizing:border-box;">
      <strong>Active Weather Alerts:</strong> None currently reported for this forecast area.
    </div>`;
  }

  const hasWarning = alerts.some((a) => a.severity === 'WARNING');
  const borderAccent = hasWarning ? '#b91c1c' : '#b45309';

  const itemsHtml = alerts
    .map((alert) => {
      const metaParts = [
        alert.area ? `Area: ${alert.area}` : '',
        alert.dayContext ? `Forecast Window: ${alert.dayContext}` : '',
        alert.timestampIso ? `Updated: ${formatReportDateTime24h(alert.timestampIso, timeZone)}` : '',
        alert.source ? `Source: ${alert.source}` : '',
      ].filter(Boolean);

      return `<li style="margin-bottom:5px;overflow-wrap:anywhere;word-break:break-word;">
        <span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:7.25pt;font-weight:800;margin-right:5px;${weatherSeverityBadgeStyle(alert.severity)}">[${escapeTemplateText(alert.severity)}]</span>
        <strong>${escapeTemplateText(alert.event)}</strong>${
          alert.headline && alert.headline.toLowerCase() !== alert.event.toLowerCase()
            ? ` — ${escapeTemplateText(alert.headline)}`
            : ''
        }
        ${
          metaParts.length > 0
            ? `<div style="font-size:7.75pt;color:#334155;margin-top:1px;">${escapeTemplateText(metaParts.join(' · '))}</div>`
            : ''
        }
      </li>`;
    })
    .join('\n');

  return `<div role="region" aria-label="Active Weather Alerts" style="margin-top:8px;padding:8px 10px;border:1.5px solid #64748b;border-left:5px solid ${borderAccent};background:#f8fafc;color:#0f172a;border-radius:6px;box-sizing:border-box;page-break-inside:avoid;break-inside:avoid;">
    <div style="font-size:8.75pt;font-weight:900;color:#0f172a;text-transform:uppercase;letter-spacing:0.03em;margin-bottom:5px;">
      Active Weather Alerts (${alerts.length})
    </div>
    <ul style="margin:0;padding-left:16px;font-size:8.5pt;line-height:1.42;color:#111827;">
      ${itemsHtml}
    </ul>
  </div>`;
}

export function formatWeatherAlertsBelowForecastPlainText(
  alerts: ReadonlyArray<ReportWeatherAlertItem>,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string[] {
  const lines = [`ACTIVE WEATHER ALERTS (${alerts.length})`, '-------------------------'];
  if (alerts.length === 0) {
    lines.push('None currently reported for this forecast area.', '');
    return lines;
  }
  for (const alert of alerts) {
    const timeStr = alert.timestampIso
      ? ` (${formatReportDateTime24h(alert.timestampIso, timeZone)})`
      : '';
    lines.push(
      `- [${alert.severity}] ${alert.event} (${alert.area})${timeStr}: ${alert.headline} [Source: ${alert.source}]`
    );
  }
  lines.push('');
  return lines;
}

function eocStatusBadgeMeta(status: JurisdictionEocStatus): { symbol: string; style: string } {
  switch (status) {
    case 'ACTIVATED':
      return {
        symbol: '▲',
        style: 'background:#fee2e2;color:#7f1d1d;border:1px solid #b91c1c;',
      };
    case 'STANDBY':
      return {
        symbol: '◆',
        style: 'background:#fef3c7;color:#78350f;border:1px solid #b45309;',
      };
    case 'MONITORING':
      return {
        symbol: '●',
        style: 'background:#dcfce7;color:#14532d;border:1px solid #15803d;',
      };
    default:
      return {
        symbol: '○',
        style: 'background:#f1f5f9;color:#334155;border:1px solid #64748b;',
      };
  }
}

function awcConditionMeta(condition: SeocAwcCondition): { label: string; boxStyle: string } {
  if (condition === 'OUTAGE') {
    return {
      label: 'SEOC AWC OUTAGE',
      boxStyle: 'border:1.5px solid #b91c1c;border-left:5px solid #b91c1c;background:#fef2f2;',
    };
  }
  if (condition === 'DEGRADED_IMPACT') {
    return {
      label: 'SEOC AWC DEGRADED / IMPACT',
      boxStyle: 'border:1.5px solid #b45309;border-left:5px solid #b45309;background:#fffbeb;',
    };
  }
  if (condition === 'RESTORED') {
    return {
      label: 'SEOC AWC RESTORED',
      boxStyle: 'border:1.5px solid #15803d;border-left:5px solid #15803d;background:#f0fdf4;',
    };
  }
  return {
    label: 'SEOC AWC NORMAL',
    boxStyle: 'border:1px solid #64748b;border-left:4px solid #475569;background:#f8fafc;',
  };
}

/**
 * Print-friendly Regional EOC Status section pulled live from the Report Composer's
 * Regional EOC Status board (WA SEOC, Snohomish, King, Pierce, Skagit + SEOC AWC).
 */
export function buildRegionalEocStatusReportHtml(
  eocStatus: JurisdictionEocBoardState | null | undefined,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  if (!eocStatus) return '';

  const rowsHtml = TRACKED_JURISDICTION_ORDER.map((id) => {
    const rec = eocStatus.jurisdictions[id];
    const badge = eocStatusBadgeMeta(rec.status);
    const updatedText = rec.updatedAt
      ? `${formatReportDateTime24h(rec.updatedAt, timeZone)} · ${rec.sourceLabel || 'Report'}`
      : rec.sourceLabel || 'Awaiting report';
    return `<tr>
      <td style="font-weight:800;color:#0f172a;">${escapeTemplateText(rec.name)}</td>
      <td>
        <span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:7.75pt;font-weight:800;text-transform:uppercase;${badge.style}">
          ${escapeTemplateText(badge.symbol)} ${escapeTemplateText(EOC_STATUS_LABELS[rec.status])}
        </span>
      </td>
      <td>${escapeTemplateText(rec.note || 'No operational remarks.')}</td>
      <td style="font-size:8pt;color:#334155;">${escapeTemplateText(updatedText)}</td>
    </tr>`;
  }).join('\n');

  const awc = eocStatus.seocAwc;
  const awcMeta = awcConditionMeta(awc.condition);
  const awcUpdated = awc.updatedAt
    ? ` · Updated: ${formatReportDateTime24h(awc.updatedAt, timeZone)}`
    : '';
  const awcBlockHtml = `<div style="margin-top:8px;padding:7px 10px;border-radius:5px;font-size:8.5pt;color:#0f172a;${awcMeta.boxStyle}">
    <strong>[${escapeTemplateText(awcMeta.label)}]</strong> ${escapeTemplateText(awc.headline)}${
      awc.detail ? ` — ${escapeTemplateText(awc.detail)}` : ''
    }<span style="color:#334155;font-size:7.75pt;"> (${escapeTemplateText(awc.sourceLabel || 'WA SEOC')}${escapeTemplateText(awcUpdated)})</span>
  </div>`;

  return `<section aria-labelledby="regional-eoc-status-heading" class="report-atomic-block" style="margin: 14px 0; max-width: 100%; box-sizing: border-box;">
    <h2 id="regional-eoc-status-heading">Regional EOC Status</h2>
    <div class="table-wrap">
      <table>
        <caption>Regional Emergency Operations Center Activation Posture</caption>
        <colgroup>
          <col style="width: 22%;" />
          <col style="width: 20%;" />
          <col style="width: 36%;" />
          <col style="width: 22%;" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Jurisdiction</th>
            <th scope="col">EOC Posture</th>
            <th scope="col">Operational Remarks</th>
            <th scope="col">Updated / Source</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
    ${awcBlockHtml}
  </section>`;
}

export function formatRegionalEocStatusPlainText(
  eocStatus: JurisdictionEocBoardState | null | undefined,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string[] {
  if (!eocStatus) return [];
  const lines = ['REGIONAL EOC STATUS', '-------------------'];
  for (const id of TRACKED_JURISDICTION_ORDER) {
    const rec = eocStatus.jurisdictions[id];
    const updated = rec.updatedAt
      ? `${formatReportDateTime24h(rec.updatedAt, timeZone)} via ${rec.sourceLabel}`
      : 'Awaiting report';
    lines.push(
      `- ${rec.name}: ${EOC_STATUS_LABELS[rec.status].toUpperCase()} — ${rec.note} (${updated})`
    );
  }
  const awc = eocStatus.seocAwc;
  lines.push(
    `SEOC Alert & Warning Center [${awc.condition}]: ${awc.headline} — ${awc.detail} (${awc.sourceLabel})`
  );
  lines.push('');
  return lines;
}

/**
 * Print-friendly Special Notes & General Messages section rendered at the end of the report.
 */
export function buildSpecialNotesAndGeneralMessagesReportHtml(params: {
  specialNotes?: string;
  generalMessages?: ReadonlyArray<GeneralNoticeRecord>;
  timeZone?: string;
}): string {
  const cleanNotes = (params.specialNotes || '').trim();
  const notices = (params.generalMessages || []).filter(
    (n) => Boolean(n.title?.trim() || n.body?.trim())
  );
  if (!cleanNotes && notices.length === 0) return '';

  const tz = params.timeZone || DEFAULT_REPORT_TIME_ZONE;

  const notesBoxHtml = cleanNotes
    ? `<div class="ics201-box" style="margin-bottom:${notices.length > 0 ? '8px' : '0'};border-left:4px solid #b45309;background:#f8fafc;">
        <h3>Watch Officer Special Notes / General Message</h3>
        <p style="margin:0;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-size:9.25pt;color:#0f172a;">${escapeTemplateText(cleanNotes)}</p>
      </div>`
    : '';

  const noticesHtml =
    notices.length > 0
      ? `<div class="ics201-box" style="background:#ffffff;">
          <h3>Active EOC General Messages (${notices.length})</h3>
          <ul style="margin:4px 0 0 0;padding-left:16px;font-size:9pt;line-height:1.45;color:#111827;">
            ${notices
              .map((notice) => {
                const catLabel = notice.category.replace(/_/g, ' ');
                const timeStr = notice.createdAt
                  ? formatReportDateTime24h(notice.createdAt, tz)
                  : '';
                return `<li style="margin-bottom:5px;overflow-wrap:anywhere;word-break:break-word;">
                  <span style="display:inline-block;padding:1px 5px;border-radius:3px;font-size:7.25pt;font-weight:800;background:#e2e8f0;color:#0f172a;border:1px solid #64748b;margin-right:4px;">[${escapeTemplateText(catLabel)}]</span>
                  <strong>${escapeTemplateText(notice.title)}:</strong> ${escapeTemplateText(notice.body)}
                  <div style="font-size:7.75pt;color:#334155;margin-top:1px;">Issued by ${escapeTemplateText(notice.createdBy || 'Watch Desk')}${timeStr ? ` · ${escapeTemplateText(timeStr)}` : ''}</div>
                </li>`;
              })
              .join('\n')}
          </ul>
        </div>`
      : '';

  return `<section aria-labelledby="special-notes-heading" class="report-atomic-block" style="margin: 14px 0 10px 0; max-width: 100%; box-sizing: border-box;">
    <h2 id="special-notes-heading">Special Notes &amp; General Messages</h2>
    ${notesBoxHtml}
    ${noticesHtml}
  </section>`;
}

export function formatSpecialNotesAndGeneralMessagesPlainText(params: {
  specialNotes?: string;
  generalMessages?: ReadonlyArray<GeneralNoticeRecord>;
  timeZone?: string;
}): string[] {
  const cleanNotes = (params.specialNotes || '').trim();
  const notices = (params.generalMessages || []).filter(
    (n) => Boolean(n.title?.trim() || n.body?.trim())
  );
  if (!cleanNotes && notices.length === 0) return [];

  const tz = params.timeZone || DEFAULT_REPORT_TIME_ZONE;
  const lines = ['SPECIAL NOTES & GENERAL MESSAGES', '--------------------------------'];
  if (cleanNotes) {
    lines.push(cleanNotes);
    if (notices.length > 0) lines.push('');
  }
  for (const notice of notices) {
    const timeStr = notice.createdAt ? ` (${formatReportDateTime24h(notice.createdAt, tz)})` : '';
    lines.push(
      `- [${notice.category.replace(/_/g, ' ')}] ${notice.title}: ${notice.body} — ${notice.createdBy || 'Watch Desk'}${timeStr}`
    );
  }
  lines.push('');
  return lines;
}
