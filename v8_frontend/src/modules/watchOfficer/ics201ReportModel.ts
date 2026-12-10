import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import {
  getWeatherAlertStyle,
  type WeatherAlertFeature,
} from '../GisModule/utils/hazardLayers';
import { WATCH_REPORT_LABELS, type WatchReportEntry, type WatchReportType } from './types';

export type ReportMapAttachmentMode = 'MAP_FEED_SNAPSHOT' | 'UPLOAD_IMAGE_FILE';

export type ReportMapPresetKind =
  | 'NWS_ADVISORY_AREA'
  | 'OUTAGE_IMPACT_MAP'
  | 'REGIONAL_COP_SNAPSHOT'
  | 'CUSTOM_UPLOAD';

export interface Ics201BriefingHeader {
  incidentEventName: string;
  reportType: WatchReportType;
  reportId: string;
  dateTimeIso: string;
  locationArea: string;
  currentSituationAndImpacts: string;
  initialActionsAndStatus: string;
  factsVerified: boolean;
}

export interface OptionalReportMapAttachment {
  enabled: boolean;
  attachmentMode: ReportMapAttachmentMode;
  presetKind: ReportMapPresetKind;
  title: string;
  caption: string;
  timestampIso: string;
  sourceAttribution: string;
  referenceUrl: string;
  imageDataUrl: string | null;
  uploadedFileName: string | null;
  uploadedFileMime: string | null;
}

export interface ReportMapPresetSpec {
  kind: ReportMapPresetKind;
  label: string;
  defaultTitle: string;
  defaultCaption: string;
  defaultSource: string;
  defaultReferenceUrl: string;
}

export const REPORT_MAP_PRESETS: ReportMapPresetSpec[] = [
  {
    kind: 'NWS_ADVISORY_AREA',
    label: 'NWS Current Advisory / Warning Area',
    defaultTitle: 'NWS Active Wind Storm Advisory / Warning Area',
    defaultCaption:
      'Active National Weather Service advisory boundary covering the Shoreline, Lynnwood, Edmonds, and South Snohomish forecast zone.',
    defaultSource: 'National Weather Service (NWS Seattle / NOAA)',
    defaultReferenceUrl: 'https://www.weather.gov/sew/',
  },
  {
    kind: 'OUTAGE_IMPACT_MAP',
    label: 'Utility Outage & Impact Map',
    defaultTitle: 'Local Power Outage & Critical Facility Impact Area',
    defaultCaption:
      'Reported utility feeder outages, affected residential areas, and staged backup generator locations.',
    defaultSource: 'Local Utility Outage Map & Watch Center COP',
    defaultReferenceUrl: 'https://outagemap.snopud.com/',
  },
  {
    kind: 'REGIONAL_COP_SNAPSHOT',
    label: 'Regional Hazard & Discipline COP Snapshot',
    defaultTitle: 'Cascadia Regional Common Operating Picture (COP)',
    defaultCaption:
      'Unified multi-hazard and discipline asset overview exported from the Regional Hazard & COP Map.',
    defaultSource: 'Cascadia EM Regional Hazard & COP Map',
    defaultReferenceUrl: '',
  },
  {
    kind: 'CUSTOM_UPLOAD',
    label: 'Custom Map Snapshot (Upload PNG / JPG)',
    defaultTitle: 'Incident Area Operational Map',
    defaultCaption: 'Operational area map snapshot attached by the Watch Officer.',
    defaultSource: 'Watch Officer Map Snapshot',
    defaultReferenceUrl: '',
  },
];

export function generateWatchReportId(reportType: WatchReportType, now = new Date()): string {
  const code = WATCH_REPORT_LABELS[reportType].code;
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${code}-${yyyy}${mm}${dd}-${hh}${min}`;
}

/**
 * Syncs a Watch Report's leading type prefix (e.g., "Spot Report — ...") when switching or
 * promoting report types, while preserving any custom suffix or fully custom operator title.
 */
export function syncReportTitleForTypeSwitch(
  currentTitle: string,
  prevType: WatchReportType,
  nextType: WatchReportType,
  missionName: string
): string {
  const trimmed = currentTitle.trim();
  const nextLabel = WATCH_REPORT_LABELS[nextType].title;
  const nextPrefix = `${nextLabel} — `;

  if (!trimmed || trimmed === WATCH_REPORT_LABELS[prevType].title) {
    return `${nextPrefix}${missionName}`;
  }

  const allPrefixes = (Object.keys(WATCH_REPORT_LABELS) as WatchReportType[]).map(
    (type) => `${WATCH_REPORT_LABELS[type].title} — `
  );
  for (const prefix of allPrefixes) {
    if (trimmed.startsWith(prefix)) {
      const suffix = trimmed.slice(prefix.length).trim() || missionName;
      return `${nextPrefix}${suffix}`;
    }
  }

  // Operator replaced the entire title with custom wording — preserve it as-is.
  return currentTitle;
}

export function createDefaultMapAttachment(): OptionalReportMapAttachment {
  const preset = REPORT_MAP_PRESETS[0];
  return {
    enabled: false,
    attachmentMode: 'MAP_FEED_SNAPSHOT',
    presetKind: preset.kind,
    title: preset.defaultTitle,
    caption: preset.defaultCaption,
    timestampIso: new Date().toISOString(),
    sourceAttribution: preset.defaultSource,
    referenceUrl: preset.defaultReferenceUrl,
    imageDataUrl: null,
    uploadedFileName: null,
    uploadedFileMime: null,
  };
}

/**
 * Generates a crisp, print-safe SVG polygon snapshot directly from a real NWS weather alert's
 * GeoJSON geometry (Polygon or MultiPolygon) with bounding coordinates and NWS attribution.
 */
export function renderNwsAlertSvgDataUrl(alert: WeatherAlertFeature): string {
  const rings: Array<Array<[number, number]>> = [];
  const geom = alert.geometry;
  if (geom?.type === 'Polygon' && Array.isArray(geom.coordinates?.[0])) {
    rings.push(geom.coordinates[0]);
  } else if (geom?.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
    for (const poly of geom.coordinates) {
      if (Array.isArray(poly?.[0])) rings.push(poly[0]);
    }
  }

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const ring of rings) {
    for (const pt of ring) {
      const lon = Number(pt?.[0]);
      const lat = Number(pt?.[1]);
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }

  const hasCoords = Number.isFinite(minLon) && Number.isFinite(minLat);
  const padLon = hasCoords ? Math.max((maxLon - minLon) * 0.16, 0.15) : 1;
  const padLat = hasCoords ? Math.max((maxLat - minLat) * 0.16, 0.12) : 1;
  const xMin = (hasCoords ? minLon : -123) - padLon;
  const xMax = (hasCoords ? maxLon : -121) + padLon;
  const yMin = (hasCoords ? minLat : 46.8) - padLat;
  const yMax = (hasCoords ? maxLat : 48.2) + padLat;

  const width = 640;
  const height = 280;
  const mapTop = 44;
  const mapBottom = 244;
  const mapLeft = 28;
  const mapRight = 612;

  const projectX = (lon: number) =>
    mapLeft + ((lon - xMin) / Math.max(0.0001, xMax - xMin)) * (mapRight - mapLeft);
  const projectY = (lat: number) =>
    mapBottom - ((lat - yMin) / Math.max(0.0001, yMax - yMin)) * (mapBottom - mapTop);

  const style = getWeatherAlertStyle(alert.severity, alert.event);
  const polygonSvg = rings
    .slice(0, 12)
    .map((ring) => {
      const pts = ring
        .map((pt) => `${projectX(Number(pt[0])).toFixed(1)},${projectY(Number(pt[1])).toFixed(1)}`)
        .join(' ');
      return `<polygon points="${pts}" fill="${style.fillColor}" fill-opacity="0.28" stroke="${style.color}" stroke-width="2.5" />`;
    })
    .join('');

  const safeTitle = escapeTemplateText(`${alert.event} (${alert.severity})`);
  const safeArea = escapeTemplateText(alert.areaDesc.slice(0, 76));
  const boundsLabel = hasCoords
    ? `${minLat.toFixed(2)}°N to ${maxLat.toFixed(2)}°N · ${Math.abs(maxLon).toFixed(2)}°W to ${Math.abs(minLon).toFixed(2)}°W`
    : 'NWS Forecast Zone Area';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#f8fafc" stroke="#475569" stroke-width="2" />
    <rect x="0" y="0" width="${width}" height="36" fill="#cccccc" />
    <text x="14" y="23" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="800" fill="#0f172a">NWS ADVISORY AREA SNAPSHOT · ${safeTitle}</text>
    <text x="${width - 14}" y="23" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="800" fill="#0f172a">N ↑</text>
    <line x1="${mapLeft}" y1="94" x2="${mapRight}" y2="94" stroke="#cbd5e1" stroke-dasharray="4 4" />
    <line x1="${mapLeft}" y1="144" x2="${mapRight}" y2="144" stroke="#cbd5e1" stroke-dasharray="4 4" />
    <line x1="${mapLeft}" y1="194" x2="${mapRight}" y2="194" stroke="#cbd5e1" stroke-dasharray="4 4" />
    <line x1="174" y1="${mapTop}" x2="174" y2="${mapBottom}" stroke="#cbd5e1" stroke-dasharray="4 4" />
    <line x1="320" y1="${mapTop}" x2="320" y2="${mapBottom}" stroke="#cbd5e1" stroke-dasharray="4 4" />
    <line x1="466" y1="${mapTop}" x2="466" y2="${mapBottom}" stroke="#cbd5e1" stroke-dasharray="4 4" />
    ${polygonSvg}
    <rect x="0" y="250" width="${width}" height="30" fill="#e2e8f0" />
    <text x="14" y="269" font-family="Arial, Helvetica, sans-serif" font-size="10.5" font-weight="700" fill="#0f172a">${safeArea}</text>
    <text x="${width - 14}" y="269" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="10" font-weight="700" fill="#334155">${escapeTemplateText(boundsLabel)}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildIcs201BriefingSectionHtml(header: Ics201BriefingHeader): string {
  const unconfirmedBadge = header.factsVerified
    ? '<span class="status-badge status-verified">VERIFIED</span>'
    : '<span class="status-badge status-unconfirmed">[UNCONFIRMED]</span>';
  const situationText = header.factsVerified
    ? header.currentSituationAndImpacts
    : `[UNCONFIRMED] ${header.currentSituationAndImpacts}`;

  return `<section aria-labelledby="ics201-briefing-heading" class="ics201-section">
    <h2 id="ics201-briefing-heading">1. ICS-201 Incident Briefing Summary</h2>
    <div class="ics201-grid">
      <div><strong>Incident / Event:</strong> ${escapeTemplateText(header.incidentEventName)}</div>
      <div><strong>Report Type &amp; ID:</strong> ${escapeTemplateText(WATCH_REPORT_LABELS[header.reportType].title)} (${escapeTemplateText(header.reportId)})</div>
      <div><strong>Date / Time:</strong> ${escapeTemplateText(new Date(header.dateTimeIso).toLocaleString())}</div>
      <div><strong>Location / Area:</strong> ${escapeTemplateText(header.locationArea || 'Jurisdiction-Wide')}</div>
      <div><strong>Verification Status:</strong> ${unconfirmedBadge}</div>
    </div>
    <div class="ics201-blocks">
      <div class="ics201-box">
        <h3>Current Situation &amp; Impacts</h3>
        <p>${escapeTemplateText(situationText || 'Initial assessment underway.')}</p>
      </div>
      <div class="ics201-box">
        <h3>Initial Actions &amp; Operational Status</h3>
        <p>${escapeTemplateText(header.initialActionsAndStatus || 'Watch Center monitoring and verifying field reports.')}</p>
      </div>
    </div>
  </section>`;
}

export function buildOptionalMapSectionHtml(map: OptionalReportMapAttachment): string {
  if (!map.enabled) {
    return '';
  }
  const safeTitle = escapeTemplateText(map.title || 'Attached Operational Map');
  const safeCaption = escapeTemplateText(map.caption || 'Operational area overview.');
  const safeSource = escapeTemplateText(map.sourceAttribution || 'Watch Center GIS');
  const safeTime = escapeTemplateText(
    map.timestampIso ? new Date(map.timestampIso).toLocaleString() : new Date().toLocaleString()
  );
  const safeRef = map.referenceUrl?.trim() ? escapeTemplateText(map.referenceUrl.trim()) : '';

  const isImageData = Boolean(
    map.imageDataUrl &&
      (map.imageDataUrl.startsWith('data:image/') || map.uploadedFileMime?.startsWith('image/'))
  );
  const modeLabel =
    map.attachmentMode === 'UPLOAD_IMAGE_FILE'
      ? `UPLOADED MAP FILE${map.uploadedFileName ? ` · ${escapeTemplateText(map.uploadedFileName)}` : ''}`
      : `MAP / FEED SNAPSHOT · ${escapeTemplateText(map.presetKind.replaceAll('_', ' '))}`;

  const mediaBlock = isImageData && map.imageDataUrl
    ? `<div class="map-image-frame"><img src="${escapeTemplateText(map.imageDataUrl)}" alt="${safeTitle}" /></div>`
    : `<div class="map-reference-box">
        <div class="map-ref-kicker">${modeLabel}</div>
        <div class="map-ref-title">${safeTitle}</div>
        ${map.uploadedFileName ? `<div class="map-ref-url">Attached File: ${escapeTemplateText(map.uploadedFileName)}</div>` : ''}
        ${safeRef ? `<div class="map-ref-url">Reference Map URL: ${safeRef}</div>` : ''}
      </div>`;

  return `<section aria-labelledby="attached-map-heading" class="map-attachment">
    <h2 id="attached-map-heading">2. Attached Operational Map — ${safeTitle}</h2>
    ${mediaBlock}
    <div class="map-meta">
      <div><strong>Caption:</strong> ${safeCaption}</div>
      <div><strong>Source Attribution:</strong> ${safeSource} · <strong>Map Timestamp:</strong> ${safeTime}</div>
      ${safeRef && isImageData ? `<div><strong>Reference URL:</strong> ${safeRef}</div>` : ''}
    </div>
  </section>`;
}

export function buildWatchReportGoogleDocTokens(params: {
  header: Ics201BriefingHeader;
  map: OptionalReportMapAttachment;
  entries: WatchReportEntry[];
  reportTitle: string;
  missionNumber: string;
  opPeriod: string;
  preparedBy: string;
}): Record<string, string> {
  const { header, map, entries, reportTitle, missionNumber, opPeriod, preparedBy } = params;
  const meta = WATCH_REPORT_LABELS[header.reportType];
  const entriesText = entries
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.verified ? '' : '[UNCONFIRMED] '}${item.text} (Source: ${item.source} · ${item.timestamp})`
    )
    .join('\n');

  const situationValue = header.factsVerified
    ? header.currentSituationAndImpacts
    : `[UNCONFIRMED] ${header.currentSituationAndImpacts}`;

  return {
    REPORT_TITLE: reportTitle,
    REPORT_TYPE_LABEL: meta.title,
    REPORT_ID: header.reportId,
    INCIDENT_NAME: header.incidentEventName,
    MISSION_NAME: header.incidentEventName,
    MISSION_NUMBER: missionNumber,
    OPERATIONAL_PERIOD: opPeriod,
    REPORT_DATETIME: header.dateTimeIso,
    LOCATION_AREA: header.locationArea,
    VERIFICATION_STATUS: header.factsVerified ? 'VERIFIED' : '[UNCONFIRMED]',
    CURRENT_SITUATION: situationValue || 'Initial assessment underway.',
    INITIAL_ACTIONS: header.initialActionsAndStatus || 'Monitoring and verifying incoming reports.',
    SUMMARY_NOTES: situationValue || 'See operational entries below.',
    PREPARED_BY: preparedBy,
    REPORT_ENTRIES: entriesText || 'No entries attached.',
    ENTRY_COUNT: String(entries.length),
    // Optional map tokens — cleanly emptied when map toggle is OFF
    MAP_SECTION_INCLUDED: map.enabled ? 'YES' : 'OMITTED',
    MAP_ATTACHMENT_MODE: map.enabled ? map.attachmentMode : '',
    MAP_PRESET_TYPE: map.enabled ? map.presetKind : '',
    MAP_TITLE: map.enabled ? map.title : '',
    MAP_CAPTION: map.enabled ? map.caption : '',
    MAP_TIMESTAMP: map.enabled ? map.timestampIso : '',
    MAP_SOURCE: map.enabled ? map.sourceAttribution : '',
    MAP_REFERENCE_URL: map.enabled ? map.referenceUrl : '',
    MAP_UPLOADED_FILE: map.enabled && map.uploadedFileName ? map.uploadedFileName : '',
    MAP_IMAGE_ATTACHED: map.enabled && map.imageDataUrl ? 'IMAGE_SNAPSHOT_ATTACHED' : '',
  };
}
