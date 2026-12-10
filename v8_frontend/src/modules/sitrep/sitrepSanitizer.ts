import type {
  ExecutiveSitRepPayload,
  SitRepBlufBullet,
} from './types/ExecutiveSitRepPayload';
import { escapeTemplateText, populateLockedTemplate } from './lockedTemplateEngine';

function formatBlufBullet(bullet: SitRepBlufBullet): SitRepBlufBullet {
  const prefix = !bullet.verified && !bullet.text.startsWith('[UNCONFIRMED]') ? '[UNCONFIRMED] ' : '';
  const combined = `${prefix}${bullet.text.trim()}`;
  const trimmed = combined.length > 180 ? `${combined.slice(0, 177)}...` : combined;
  return { ...bullet, text: trimmed };
}

/**
 * Enforces data-isolation and SitRep rules prior to validation, preview, or publication:
 * - Caps BLUF at 4 bullets (<= 180 chars each) and tags unverified facts [UNCONFIRMED].
 * - Automatically strips internalCostMeter and redacts isProtectedTribalData items on SHARED_COP.
 */
export function sanitizeSitRepForScope(payload: ExecutiveSitRepPayload): ExecutiveSitRepPayload {
  let redactedCount = 0;

  const filteredBullets = payload.blufBullets
    .filter((b) => {
      if (payload.distributionScope === 'SHARED_COP' && b.isProtectedTribalData) {
        redactedCount += 1;
        return false;
      }
      return true;
    })
    .slice(0, 4)
    .map(formatBlufBullet);

  const sanitized: ExecutiveSitRepPayload = {
    ...payload,
    blufBullets: filteredBullets,
    redactedFieldCount: redactedCount,
  };

  if (payload.distributionScope === 'SHARED_COP') {
    delete sanitized.internalCostMeter;
  }

  return sanitized;
}

export function renderExecutiveSitRepHtml(
  payload: ExecutiveSitRepPayload,
  templateHtml: string
): string {
  const safe = sanitizeSitRepForScope(payload);

  const exerciseBanner = safe.isExercise
    ? `<div class="exercise-banner" role="alert">EXERCISE — SIMULATED INCIDENT SITUATION REPORT (NOT FOR LIVE DISPATCH)</div>`
    : '';

  const blufHtml = safe.blufBullets
    .map(
      (b) =>
        `<li><strong>${escapeTemplateText(b.text)}</strong> <span class="meta">(${escapeTemplateText(
          b.sourceAttribution
        )} · ${escapeTemplateText(b.timestamp)})</span></li>`
    )
    .join('\n');

  const lifelinesHtml = safe.femaLifelines
    .map(
      (l) => `<tr>
        <th scope="row">${escapeTemplateText(l.name)}</th>
        <td><span class="status-pill status-${l.status.toLowerCase()}">${escapeTemplateText(l.status)}</span></td>
        <td>${escapeTemplateText(l.deltaNote)}</td>
      </tr>`
    )
    .join('\n');

  const loeHtml = safe.linesOfEffort
    .map(
      (loe) => `<tr>
        <th scope="row">${escapeTemplateText(loe.objective)}</th>
        <td>${escapeTemplateText(loe.leadSection)}</td>
        <td>${escapeTemplateText(loe.status)}</td>
        <td>${escapeTemplateText(loe.nextMilestone)}</td>
      </tr>`
    )
    .join('\n');

  const costHtml =
    safe.distributionScope === 'INTERNAL_SOVEREIGN' && safe.internalCostMeter
      ? `<section aria-labelledby="cost-section-heading" class="section-block">
          <h2 id="cost-section-heading">4. Internal Financial Posture &amp; FEMA PA Threshold</h2>
          <table>
            <caption>Agency Internal Cost Summary (FY ${safe.internalCostMeter.fiscalYear})</caption>
            <thead>
              <tr>
                <th scope="col">Standby (USD)</th>
                <th scope="col">Response (USD)</th>
                <th scope="col">Recovery (USD)</th>
                <th scope="col">Total Incident Cost</th>
                <th scope="col">FY Threshold</th>
                <th scope="col">Threshold %</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>$${safe.internalCostMeter.standbyTotalUsd.toLocaleString()}</td>
                <td>$${safe.internalCostMeter.responseTotalUsd.toLocaleString()}</td>
                <td>$${safe.internalCostMeter.recoveryTotalUsd.toLocaleString()}</td>
                <td><strong>$${safe.internalCostMeter.grandTotalUsd.toLocaleString()}</strong></td>
                <td>$${safe.internalCostMeter.thresholdUsd.toLocaleString()}</td>
                <td><strong>${safe.internalCostMeter.thresholdPercent}%</strong></td>
              </tr>
            </tbody>
          </table>
        </section>`
      : `<p class="sharing-note">Shared Partner View — Internal Cost Meter stripped and ${safe.redactedFieldCount} protected Tribal record(s) redacted automatically.</p>`;

  const audienceLabel =
    safe.distributionScope === 'SHARED_COP' ? 'Shared Partner View' : 'Agency Internal';

  return populateLockedTemplate(
    templateHtml,
    {
      INCIDENT_NAME: safe.incidentName,
      INCIDENT_NUMBER: safe.incidentNumber,
      OPERATIONAL_PERIOD: safe.operationalPeriod,
      DISTRIBUTION_SCOPE: audienceLabel,
      PREPARED_BY: safe.preparedBy,
      PREPARED_AT: safe.preparedAt,
    },
    {
      EXERCISE_BANNER: exerciseBanner,
      BLUF_ITEMS: blufHtml || '<li>No verified BLUF items available.</li>',
      LIFELINE_ROWS: lifelinesHtml,
      LOE_ROWS: loeHtml || '<tr><td colspan="4">No active lines of effort recorded.</td></tr>',
      INTERNAL_COST_SECTION: costHtml,
    }
  );
}
