import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import {
  getWeatherAlertStyle,
  type WeatherAlertFeature,
} from '../GisModule/utils/hazardLayers';
import { ESRI_TOPO_TILE_URL, OSM_KEYLESS_TILE_URL } from '../GisModule/utils/mapTiles';
import { WASHINGTON_BORDER_POLYGON } from './pnwGeoZone';
import { splitEntryTextAndUrl } from './watchReportDraftStore';
import {
  getJurisdictionBounds,
  type JurisdictionScopeId,
  type LocalVectorFeature,
  type ResponseOverlayId,
} from './localMapLibraryStore';
import { drawResponseOverlaysCanvas, renderResponseOverlaysSvg } from './reportMapOverlays';
import { WATCH_REPORT_LABELS, type WatchReportEntry, type WatchReportType } from './types';

export type ReportMapAttachmentMode =
  | 'MAP_FEED_SNAPSHOT'
  | 'LOCAL_MAP_LIBRARY'
  | 'UPLOAD_IMAGE_FILE';

export interface ReportMapRenderOptions {
  jurisdictionId?: JurisdictionScopeId;
  activeOverlays?: ResponseOverlayId[];
  customVectorFeatures?: LocalVectorFeature[];
  localTileUrlTemplate?: string;
  customBounds?: [number, number, number, number] | null;
  minZoom?: number;
  maxZoom?: number;
  customTitle?: string;
  customSubtitle?: string;
}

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
  recordProvenance?: 'AI-Drafted' | 'Human-Verified';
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
 * Sanitizes a hazard or event phrase into a clean uppercase alphanumeric token
 * (no spaces, pipes, slashes, or punctuation) for NIMS incident identifiers.
 * Example: "Wind Storm" -> "WINDSTORM", "Coastal Flood | Surge" -> "COASTALFLOODSURGE".
 */
export function sanitizeHazardToken(rawHazard: string, fallback = 'INCIDENT'): string {
  let text = normalizeSingleLineText(rawHazard || '');
  // Strip any leading report-type prefixes or trailing date/urgency suffixes
  for (const type of Object.keys(WATCH_REPORT_LABELS) as WatchReportType[]) {
    const label = WATCH_REPORT_LABELS[type].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const abbr = WATCH_REPORT_LABELS[type].abbr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text
      .replace(new RegExp(`^${label}\\s*[:—–-]\\s*`, 'i'), '')
      .replace(new RegExp(`^${abbr}\\s*[:—–-]\\s*`, 'i'), '');
  }
  text = stripDateStampsFromSubject(text);
  const compact = text.toUpperCase().replace(/[^A-Z0-9]+/g, '');
  if (!compact) return fallback;
  return compact.slice(0, 18);
}

export const DEFAULT_REPORT_TIME_ZONE = 'America/Los_Angeles';

export interface ReportTimeZoneOption {
  iana: string;
  label: string;
  fallbackAbbr: string;
}

export const REPORT_TIME_ZONE_OPTIONS: ReadonlyArray<ReportTimeZoneOption> = [
  { iana: 'America/Los_Angeles', label: 'Pacific Time (PT / PST / PDT)', fallbackAbbr: 'PT' },
  { iana: 'America/Denver', label: 'Mountain Time (MT / MST / MDT)', fallbackAbbr: 'MT' },
  { iana: 'America/Phoenix', label: 'Mountain Standard — Arizona (MST)', fallbackAbbr: 'MST' },
  { iana: 'America/Chicago', label: 'Central Time (CT / CST / CDT)', fallbackAbbr: 'CT' },
  { iana: 'America/New_York', label: 'Eastern Time (ET / EST / EDT)', fallbackAbbr: 'ET' },
  { iana: 'America/Anchorage', label: 'Alaska Time (AKT / AKST / AKDT)', fallbackAbbr: 'AKT' },
  { iana: 'Pacific/Honolulu', label: 'Hawaii Time (HST)', fallbackAbbr: 'HST' },
  { iana: 'UTC', label: 'Coordinated Universal Time (UTC)', fallbackAbbr: 'UTC' },
];

function resolveDateInstance(dateInput?: string | Date): Date {
  if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
    return dateInput;
  }
  if (typeof dateInput === 'string' && dateInput.trim()) {
    const parsed = new Date(dateInput.trim());
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

/**
 * Resolves a clean short time-zone code (e.g., PST, PDT, EST, EDT, CST, MST, UTC)
 * sanitized to uppercase alphanumeric characters without spaces or pipes.
 */
export function resolveTimeZoneShortCode(
  dateInput?: string | Date,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  const safeTz = (timeZone || DEFAULT_REPORT_TIME_ZONE).trim() || DEFAULT_REPORT_TIME_ZONE;
  const known = REPORT_TIME_ZONE_OPTIONS.find((opt) => opt.iana === safeTz);
  if (safeTz.toUpperCase() === 'UTC') return 'UTC';

  const d = resolveDateInstance(dateInput);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      timeZoneName: 'short',
    }).formatToParts(d);
    const raw = parts.find((p) => p.type === 'timeZoneName')?.value?.trim() || '';
    if (/^[A-Z]{2,5}$/.test(raw)) {
      return raw;
    }
  } catch {
    // Fall back to known abbreviation below
  }
  return known?.fallbackAbbr || 'PT';
}

function getZonedDateTimeParts(
  dateInput?: string | Date,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): { yyyy: string; mm: string; dd: string; hh: string; min: string; tz: string } {
  const safeTz = (timeZone || DEFAULT_REPORT_TIME_ZONE).trim() || DEFAULT_REPORT_TIME_ZONE;
  const d = resolveDateInstance(dateInput);
  const tz = resolveTimeZoneShortCode(d, safeTz);

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(d);
    const lookup = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const yyyy = lookup('year');
    const mm = lookup('month');
    const dd = lookup('day');
    const rawHour = lookup('hour');
    const hh = rawHour === '24' ? '00' : rawHour.padStart(2, '0');
    const min = lookup('minute').padStart(2, '0');
    if (yyyy && mm && dd && hh && min) {
      return { yyyy, mm, dd, hh, min, tz };
    }
  } catch {
    // Fall back to UTC parts cleanly
  }

  return {
    yyyy: String(d.getUTCFullYear()),
    mm: String(d.getUTCMonth() + 1).padStart(2, '0'),
    dd: String(d.getUTCDate()).padStart(2, '0'),
    hh: String(d.getUTCHours()).padStart(2, '0'),
    min: String(d.getUTCMinutes()).padStart(2, '0'),
    tz: 'UTC',
  };
}

/**
 * Formats any report timestamp in unambiguous 24-hour time with ISO date and explicit time zone:
 * `YYYY-MM-DD HH:MM TZ` (e.g., `2026-12-12 19:29 PST` or `2026-12-12 22:29 EST`).
 */
export function formatReportDateTime24h(
  dateInput?: string | Date,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  const { yyyy, mm, dd, hh, min, tz } = getZonedDateTimeParts(dateInput, timeZone);
  return `${yyyy}-${mm}-${dd} ${hh}:${min} ${tz}`;
}

/**
 * Formats 24-hour date/time with explicit `HRS` and time zone for email subject lines:
 * `YYYY-MM-DD HHMM HRS TZ` (e.g., `2026-12-12 1930 HRS PST` or `2026-12-12 2230 HRS EST`).
 */
export function formatReportSubjectDateTime24h(
  dateInput?: string | Date,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  const { yyyy, mm, dd, hh, min, tz } = getZonedDateTimeParts(dateInput, timeZone);
  return `${yyyy}-${mm}-${dd} ${hh}${min} HRS ${tz}`;
}

/**
 * Formats compact 24-hour time + explicit time zone for pipe-delimited subject segments:
 * `HHMM HRS TZ` (e.g., `1943 HRS PST`, `2243 HRS EST`, `0343 HRS UTC`).
 */
export function formatReportTime24hHrsTz(
  dateInput?: string | Date,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  const { hh, min, tz } = getZonedDateTimeParts(dateInput, timeZone);
  return `${hh}${min} HRS ${tz}`;
}

/**
 * Formats the ISO calendar date (`YYYY-MM-DD`) in the selected report time zone.
 */
export function formatReportDateIsoZoned(
  dateInput?: string | Date,
  timeZone: string = DEFAULT_REPORT_TIME_ZONE
): string {
  const { yyyy, mm, dd } = getZonedDateTimeParts(dateInput, timeZone);
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Normalizes a report Location / Affected Area string down to the primary jurisdiction
 * for concise email subject lines by stripping `/` sub-area suffixes and ZIP codes.
 * Examples:
 * - `Edmonds / South Snohomish County (98026)` -> `Edmonds`
 * - `King County (98104)` -> `King County`
 * - `Seattle, WA 98101` -> `Seattle, WA`
 */
export function extractSubjectJurisdiction(rawLocation: string): string {
  const withoutUrls = splitEntryTextAndUrl(rawLocation || '').cleanText;
  const singleLine = normalizeSingleLineText(withoutUrls);
  if (!singleLine) return '';

  // Keep only the leading jurisdiction before any `/` sub-area suffix
  const beforeSlash = singleLine.split('/')[0] || '';

  return beforeSlash
    .replace(/\([^)]*\b\d{5}(?:-\d{4})?\b[^)]*\)/g, ' ')
    .replace(/\bZIP(?:\s*CODE)?\s*:?\s*\d{5}(?:-\d{4})?\b/gi, ' ')
    .replace(/\b\d{5}(?:-\d{4})?\b/g, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/^[\s\-–—|,:;]+/, '')
    .replace(/[\s\-–—|,:;]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Maps a plain-language hazard name (or explicit 2–4 char code) to a compact
 * radio- and EOC-friendly hazard code (`WX`, `EQ`, `TSU`, `WF`, `FLD`, `PWR`, `HZM`, `COM`, `OPS`, etc.).
 */
export function resolveCompactHazardCode(rawHazard: string): string {
  const cleaned = normalizeSingleLineText(rawHazard || '');
  if (!cleaned) return 'OPS';

  // Preserve an explicit short uppercase hazard code if the operator typed one (e.g., WX, EQ, TSU, PWR)
  if (/^[A-Z]{2,4}$/.test(cleaned) && !/^(SR|IR|IOR|DSAR|SPOT)$/.test(cleaned)) {
    return cleaned;
  }

  if (/\btsunami\b/i.test(cleaned)) return 'TSU';
  if (/\b(?:earthquake|quake|seismic|tremor|aftershock|m\d+\.\d+)\b/i.test(cleaned)) return 'EQ';
  if (/\b(?:volcan\w*|lahar|ashfall|eruption)\b/i.test(cleaned)) return 'VOL';
  if (/\b(?:wildfire|brush\s*fire|forest\s*fire|red\s*flag|fire\s*weather|smoke)\b/i.test(cleaned)) {
    return 'WF';
  }
  if (/\b(?:flood\w*|inundation|dam\s*fail\w*|levee|storm\s*surge)\b/i.test(cleaned)) return 'FLD';
  if (/\b(?:landslide|mudslide|debris\s*flow|avalanche|rockslide)\b/i.test(cleaned)) return 'LSL';
  if (/\b(?:power|outage|blackout|feeder|substation|utility|grid|water\s*main)\b/i.test(cleaned)) {
    return 'PWR';
  }
  if (/\b(?:hazmat|hazardous\s*material\w*|chemical|oil\s*spill|spill|gas\s*leak|radiological|plume)\b/i.test(cleaned)) {
    return 'HZM';
  }
  if (/\b(?:911|phone|comms|communications|radio|cellular|network|cyber|ransomware)\b/i.test(cleaned)) {
    return 'COM';
  }
  if (
    /\b(?:weather|wind|winter|snow|ice|storm|blizzard|freeze|frost|heat|gale|hurricane|tornado|thunderstorm|hail|fog|rain|atmospheric\s*river)\b/i.test(
      cleaned
    )
  ) {
    return 'WX';
  }
  if (/\b(?:road|highway|bridge|traffic|ferry|rail|train|aviation|airport|corridor|sr-\d+|i-\d+)\b/i.test(cleaned)) {
    return 'TRN';
  }
  if (/\b(?:medical|mci|mass\s*casualty|epidemic|public\s*health|hospital)\b/i.test(cleaned)) {
    return 'MED';
  }
  if (/\b(?:search\s*and\s*rescue|sar|missing\s*person)\b/i.test(cleaned)) return 'SAR';
  if (/\b(?:security|active\s*shooter|threat|lockdown|evacuation|shelter)\b/i.test(cleaned)) {
    return 'SEC';
  }

  return 'OPS';
}

/**
 * Formats a compact, radio- and EOC-friendly incident/report identifier as `YYMMDD-HAZ-##`
 * (zero spaces, zero pipes), where `01` is the initial report (`updateNumber = 0`),
 * `02` is Update 1 (`updateNumber = 1`), `03` is Update 2 (`updateNumber = 2`), etc.
 * Examples:
 * - `261213-WX-01` (Winter Weather Advisory / Wind Storm, Initial)
 * - `261213-WX-02` (Update 1 / Version 2)
 * - `261213-EQ-01` (Earthquake, Initial)
 * - `261213-TSU-01` (Tsunami, Initial)
 */
export function formatIncidentIdentifier(params: {
  hazard: string;
  dateTimeIso?: string | Date;
  timeZone?: string;
  updateNumber?: number;
}): string {
  const hazardCode = resolveCompactHazardCode(params.hazard);
  const { yyyy, mm, dd } = getZonedDateTimeParts(
    params.dateTimeIso,
    params.timeZone || DEFAULT_REPORT_TIME_ZONE
  );
  const yy = yyyy.slice(-2);

  const updateNum =
    typeof params.updateNumber === 'number' && Number.isFinite(params.updateNumber)
      ? Math.max(0, Math.floor(params.updateNumber))
      : 0;
  const versionStr = String(updateNum + 1).padStart(2, '0');
  return `${yy}${mm}${dd}-${hazardCode}-${versionStr}`;
}

/**
 * Strips redundant report-type prefixes (e.g., "Spot Report:", "SR:"), duplicate date stamps,
 * and trailing urgency brackets so Watch Officers never have to type the report type into
 * the report title field.
 */
export function extractAssembledTitleSubject(
  rawTitle: string,
  fallbackMissionName = 'Operational Update'
): string {
  let text = normalizeSingleLineText(rawTitle || '').replace(/^\[EXERCISE\]\s*/i, '');
  for (const type of Object.keys(WATCH_REPORT_LABELS) as WatchReportType[]) {
    const label = WATCH_REPORT_LABELS[type].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const abbr = WATCH_REPORT_LABELS[type].abbr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text
      .replace(new RegExp(`^${label}\\s*(?:\\(${abbr}\\))?\\s*[:—–-]\\s*`, 'i'), '')
      .replace(new RegExp(`^${abbr}\\s*[:—–-]\\s*`, 'i'), '');
  }
  const stripped = stripDateStampsFromSubject(text);
  if (stripped) return stripped;
  const fallbackClean = stripDateStampsFromSubject(fallbackMissionName);
  return fallbackClean || 'Operational Update';
}

const GENERIC_WATCH_CENTER_PATTERN =
  /^(?:cascadia\s+watch\s+center(?:\s*[-—–:]\s*steady\s+state(?:\s+monitoring)?)?|watch\s+center(?:\s+monitoring)?|steady\s+state(?:\s+monitoring)?)$/i;

export function isGenericWatchCenterTitle(value: string): boolean {
  const cleaned = normalizeSingleLineText(value || '');
  return !cleaned || GENERIC_WATCH_CENTER_PATTERN.test(cleaned);
}

/**
 * Extracts a clean hazard headline from a staged report entry
 * (e.g., "WINTER WEATHER ADVISORY (King County) — ..." -> "WINTER WEATHER ADVISORY").
 */
export function extractHazardFromEntryText(entryText: string): string {
  const cleaned = normalizeSingleLineText(entryText || '')
    .replace(/^\[UNCONFIRMED\]\s*/i, '')
    .replace(/^\[[^\]]+\]\s*/, '')
    .trim();
  if (!cleaned) return '';
  const beforeDash = cleaned.split(/\s+[—–-]\s+/)[0] || cleaned;
  const beforeParen = beforeDash.split(/\s+\(/)[0] || beforeDash;
  const candidate = normalizeSingleLineText(beforeParen);
  if (!candidate || candidate.length > 90 || isGenericWatchCenterTitle(candidate)) {
    return '';
  }
  return candidate;
}

/**
 * Resolves the report header hazard/subject title so generic steady-state mission labels
 * like "Cascadia Watch Center" never appear as the report hazard or Report ID.
 * Priority:
 *   1. Active named incident hazard (e.g., "WIND STORM")
 *   2. Latest staged hazard entry headline (e.g., "WINTER WEATHER ADVISORY")
 *   3. Active report type title (e.g., "Spot Report", "Daily Situational Awareness Report")
 */
export function resolveDefaultReportHazardTitle(
  missionName: string,
  reportType: WatchReportType,
  entries: Array<{ text: string }> = []
): string {
  const missionSubject = extractAssembledTitleSubject(missionName, '');
  if (missionSubject && !isGenericWatchCenterTitle(missionSubject)) {
    return missionSubject;
  }

  for (const entry of entries) {
    const fromEntry = extractHazardFromEntryText(entry.text);
    if (fromEntry) return fromEntry;
  }

  return WATCH_REPORT_LABELS[reportType].title;
}

export const REPORT_URGENCY_TAGS = [
  'INFORMATION ONLY',
  'INCIDENT MONITORING',
  'ACTION REQUIRED',
  'IMMEDIATE LIFE SAFETY',
  'EOC ACTIVATION',
] as const;

export const REPORT_URGENCY_GROUPS: ReadonlyArray<
  ReadonlyArray<(typeof REPORT_URGENCY_TAGS)[number]>
> = [
  ['INFORMATION ONLY'],
  ['INCIDENT MONITORING'],
  ['ACTION REQUIRED', 'IMMEDIATE LIFE SAFETY'],
  ['EOC ACTIVATION'],
];

export function formatIsoDateYyyyMmDd(dateInput?: string | Date): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput.trim())) {
    return dateInput.trim().slice(0, 10);
  }
  const d = dateInput instanceof Date ? dateInput : dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function normalizeSingleLineText(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Strips any embedded, leading, trailing, or duplicated date stamps (e.g., `2026-12-10`,
 * `2026-12-10-2026-12-10`, `2026/12/10`, `12/10/2026`) and trailing urgency brackets from a
 * report subject so formatting never emits a duplicate date stamp.
 */
export function stripDateStampsFromSubject(rawSubject: string): string {
  const singleLine = normalizeSingleLineText(rawSubject || '');
  if (!singleLine) return '';

  return singleLine
    .replace(/\s*\[[^\]]*\]\s*$/g, '')
    .replace(
      /\(\s*(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})(?:[\s\-–—/]*(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}))*\s*\)/g,
      ' '
    )
    .replace(
      /(?:\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b)(?:[\s\-–—/]*(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\b)*/g,
      ' '
    )
    .replace(/\(\s*\)/g, ' ')
    .replace(/(?:\s*[-–—|:]\s*){2,}/g, ' - ')
    .replace(/^[\s\-–—|:]+/, '')
    .replace(/[\s\-–—|:]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Normalizes a report title or email subject line to a single line and removes duplicate date
 * stamps (such as `2026-12-10-2026-12-10` or dates embedded inside both the subject and suffix).
 */
export function deduplicateTitleDateStamp(rawTitle: string): string {
  const singleLine = normalizeSingleLineText(rawTitle || '');
  if (!singleLine) return '';

  const collapsed = singleLine.replace(
    /\b(\d{4}[-/]\d{2}[-/]\d{2})(?:[\s\-–—/]+\1)+\b/g,
    '$1'
  );

  const structuredMatch = collapsed.match(
    /^([A-Za-z][A-Za-z\s/]+?):\s*(.+?)\s*[-–—]\s*(\d{4}-\d{2}-\d{2})(?:\s*(\[[^\]]+\]))?$/
  );
  if (structuredMatch) {
    const [, prefix, body, datePart, urgencyBracket] = structuredMatch;
    const cleanBody = stripDateStampsFromSubject(body);
    return `${prefix.trim()}: ${cleanBody || body.trim()} - ${datePart}${
      urgencyBracket ? ` ${urgencyBracket.trim()}` : ''
    }`;
  }

  return collapsed;
}

/**
 * Formats a standardized plain-NIMS single-line report title / email subject:
 * `[REPORT TYPE]: [SUBJECT] - [YYYY-MM-DD] [[URGENCY]]`
 * Example: `SPOT REPORT: WIND STORM - 2026-12-10 [INCIDENT MONITORING]`
 */
export function formatWatchReportTitle(params: {
  reportType: WatchReportType;
  subject: string;
  dateIso?: string | Date;
  urgencyTag?: string;
}): string {
  const typeUpper = WATCH_REPORT_LABELS[params.reportType].title.toUpperCase();
  let rawSubject = normalizeSingleLineText(params.subject || '');
  for (const type of Object.keys(WATCH_REPORT_LABELS) as WatchReportType[]) {
    const label = WATCH_REPORT_LABELS[type].title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rawSubject = rawSubject.replace(new RegExp(`^${label}\\s*[:—–-]\\s*`, 'i'), '');
  }
  const cleanSubject = (
    stripDateStampsFromSubject(rawSubject) || 'WATCH CENTER MONITORING'
  ).toUpperCase();
  const datePart = formatIsoDateYyyyMmDd(params.dateIso);
  const cleanUrgency = normalizeSingleLineText(params.urgencyTag || 'INCIDENT MONITORING')
    .replace(/^\[+|\]+$/g, '')
    .toUpperCase();
  return `${typeUpper}: ${cleanSubject} - ${datePart} [${cleanUrgency || 'INCIDENT MONITORING'}]`;
}

/**
 * Updates the trailing `[URGENCY]` tag and/or `YYYY-MM-DD` date inside a formatted report title,
 * stripping any duplicate date stamps so the date appears exactly once.
 */
export function syncReportTitleUrgencyAndDate(
  currentTitle: string,
  reportType: WatchReportType,
  fallbackSubject: string,
  dateIso: string,
  urgencyTag: string
): string {
  const trimmed = deduplicateTitleDateStamp(currentTitle);
  const datePart = formatIsoDateYyyyMmDd(dateIso);
  const cleanUrgency = normalizeSingleLineText(urgencyTag || 'INCIDENT MONITORING')
    .replace(/^\[+|\]+$/g, '')
    .toUpperCase();

  const structuredMatch = trimmed.match(
    /^([A-Z\s]+):\s*(.+?)(?:\s*[-–—]\s*\d{4}[-/]\d{2}[-/]\d{2}(?:[\s\-–—/]*\d{4}[-/]\d{2}[-/]\d{2})*)?\s*(?:\[[^\]]*\])?$/i
  );
  if (structuredMatch) {
    const [, prefix, rawSubject] = structuredMatch;
    const cleanSub =
      stripDateStampsFromSubject(rawSubject) ||
      stripDateStampsFromSubject(fallbackSubject) ||
      'WATCH CENTER MONITORING';
    return `${prefix.trim().toUpperCase()}: ${cleanSub.toUpperCase()} - ${datePart} [${
      cleanUrgency || 'INCIDENT MONITORING'
    }]`;
  }

  return formatWatchReportTitle({
    reportType,
    subject: fallbackSubject,
    dateIso: datePart,
    urgencyTag: cleanUrgency,
  });
}

/**
 * Syncs a Watch Report's leading type prefix when switching or promoting report types,
 * supporting both `[REPORT TYPE]: [SUBJECT] - [YYYY-MM-DD] [[URGENCY]]` and legacy
 * `Spot Report — ...` formats while preserving custom operator titles.
 */
export function syncReportTitleForTypeSwitch(
  currentTitle: string,
  prevType: WatchReportType,
  nextType: WatchReportType,
  missionName: string
): string {
  const trimmed = normalizeSingleLineText(currentTitle);
  const nextLabel = WATCH_REPORT_LABELS[nextType].title;
  const nextUpper = nextLabel.toUpperCase();

  if (!trimmed || trimmed === WATCH_REPORT_LABELS[prevType].title) {
    return `${nextLabel} — ${missionName}`;
  }

  // Handle standardized `[REPORT TYPE]: ...` format
  const allUpperPrefixes = (Object.keys(WATCH_REPORT_LABELS) as WatchReportType[]).map(
    (type) => `${WATCH_REPORT_LABELS[type].title.toUpperCase()}:`
  );
  const upperTrimmed = trimmed.toUpperCase();
  for (const prefix of allUpperPrefixes) {
    if (upperTrimmed.startsWith(prefix)) {
      const rest = trimmed.slice(prefix.length).trim();
      if (!rest) {
        return formatWatchReportTitle({
          reportType: nextType,
          subject: missionName,
          urgencyTag: 'INCIDENT MONITORING',
        });
      }
      return deduplicateTitleDateStamp(`${nextUpper}: ${rest}`);
    }
  }

  // Handle legacy `Spot Report — ...` format
  const nextPrefix = `${nextLabel} — `;
  const allPrefixes = (Object.keys(WATCH_REPORT_LABELS) as WatchReportType[]).map(
    (type) => `${WATCH_REPORT_LABELS[type].title} — `
  );
  for (const prefix of allPrefixes) {
    if (trimmed.startsWith(prefix)) {
      const suffix = trimmed.slice(prefix.length).trim() || missionName;
      return `${nextPrefix}${suffix}`;
    }
  }

  // Operator replaced the entire title with custom wording — preserve it as-is (single-line).
  return trimmed;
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

const PNW_VECTOR_CONTEXT = {
  oregonBorder: [
    [46.26, -124.06], [46.24, -123.43], [46.12, -122.95], [45.62, -122.68],
    [45.58, -122.25], [45.72, -121.52], [45.65, -121.18], [45.84, -119.86],
    [46.0, -118.99], [46.0, -116.92], [45.6, -116.48], [44.2, -117.03],
    [42.0, -117.03], [42.0, -124.21], [43.3, -124.4], [44.6, -124.06], [45.6, -123.96],
  ] as ReadonlyArray<readonly [number, number]>,
  idahoBorder: [
    [49.0, -117.03], [49.0, -116.05], [47.95, -116.05], [47.3, -115.65],
    [46.5, -114.4], [45.5, -114.3], [44.5, -111.05], [42.0, -111.05],
    [42.0, -117.03], [45.6, -116.48], [46.0, -116.92], [46.42, -117.04], [47.65, -117.04],
  ] as ReadonlyArray<readonly [number, number]>,
  bcSouthCoast: [
    [49.0, -116.0], [49.0, -122.76], [49.28, -123.22], [49.85, -124.6],
    [50.9, -127.6], [51.5, -128.0], [51.5, -116.0],
  ] as ReadonlyArray<readonly [number, number]>,
  vancouverIsland: [
    [48.35, -123.5], [48.55, -124.5], [49.2, -126.0], [50.7, -128.3],
    [50.8, -127.4], [50.0, -125.2], [49.15, -123.95], [48.43, -123.3],
  ] as ReadonlyArray<readonly [number, number]>,
  pugetSoundWater: [
    [48.14, -122.76], [47.95, -122.35], [47.62, -122.39], [47.3, -122.46],
    [47.06, -122.9], [47.18, -122.65], [47.56, -122.58], [47.88, -122.62],
  ] as ReadonlyArray<readonly [number, number]>,
  highways: [
    // I-5 Corridor (Vancouver BC -> Eugene OR)
    [[49.28, -123.12], [49.0, -122.75], [48.75, -122.48], [47.98, -122.2], [47.61, -122.33], [47.25, -122.44], [47.04, -122.9], [46.14, -122.91], [45.63, -122.66], [45.52, -122.68], [44.94, -123.03], [44.05, -123.09]],
    // I-90 Corridor (Seattle -> Spokane -> Coeur d'Alene)
    [[47.61, -122.33], [47.43, -121.41], [47.0, -120.54], [47.13, -119.28], [47.66, -117.43], [47.68, -116.78]],
    // I-84 Corridor (Portland -> Pendleton -> Boise)
    [[45.52, -122.68], [45.71, -121.52], [45.6, -121.18], [45.84, -119.29], [45.67, -118.79], [44.2, -117.0], [43.62, -116.21]],
    // US-101 Coastal Loop
    [[47.04, -122.9], [46.97, -123.82], [47.95, -124.38], [48.12, -123.43], [47.82, -122.88], [47.04, -122.9]],
  ] as ReadonlyArray<ReadonlyArray<readonly [number, number]>>,
  cities: [
    { name: 'Seattle', lat: 47.6062, lon: -122.3321 },
    { name: 'Tacoma', lat: 47.2529, lon: -122.4443 },
    { name: 'Olympia', lat: 47.0379, lon: -122.9007 },
    { name: 'Everett', lat: 47.979, lon: -122.2021 },
    { name: 'Bellingham', lat: 48.7519, lon: -122.4787 },
    { name: 'Spokane', lat: 47.6588, lon: -117.426 },
    { name: 'Yakima', lat: 46.6021, lon: -120.5059 },
    { name: 'Tri-Cities', lat: 46.2396, lon: -119.1372 },
    { name: 'Portland', lat: 45.5152, lon: -122.6784 },
    { name: 'Salem', lat: 44.9429, lon: -123.0351 },
    { name: 'Eugene', lat: 44.0521, lon: -123.0868 },
    { name: 'Astoria', lat: 46.1879, lon: -123.8313 },
    { name: 'Vancouver BC', lat: 49.2827, lon: -123.1207 },
    { name: 'Victoria BC', lat: 48.4284, lon: -123.3656 },
    { name: "Coeur d'Alene", lat: 47.6777, lon: -116.7805 },
    { name: 'Boise', lat: 43.615, lon: -116.2023 },
  ],
};

function lonToMercatorX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 256 * Math.pow(2, zoom);
}

function latToMercatorY(lat: number, zoom: number): number {
  const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    256 *
    Math.pow(2, zoom)
  );
}

function extractAlertPolygonRings(alert: WeatherAlertFeature): {
  rings: Array<Array<[number, number]>>;
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
  hasCoords: boolean;
} {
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

  return {
    rings,
    minLon,
    maxLon,
    minLat,
    maxLat,
    hasCoords: Number.isFinite(minLon) && Number.isFinite(minLat),
  };
}

/**
 * Generates a crisp, print-safe SVG geographic snapshot directly from a real NWS weather alert's
 * GeoJSON geometry over a built-in Web Mercator PNW coastline, state/province border, highway,
 * and city base map (offline-guaranteed fallback when live map tiles are unavailable).
 */
export function renderNwsAlertSvgDataUrl(
  alert: WeatherAlertFeature,
  options: ReportMapRenderOptions = {}
): string {
  const { rings, minLon, maxLon, minLat, maxLat, hasCoords } = extractAlertPolygonRings(alert);
  const jurisdiction = getJurisdictionBounds(options.jurisdictionId || 'COUNTY_SNOHOMISH_KING');
  const overlays = options.activeOverlays || [];
  const customVectorFeatures = options.customVectorFeatures || [];

  const width = 1280;
  const height = 640;
  const mapTop = 52;
  const mapBottom = 592;
  const mapLeft = 0;
  const mapRight = width;
  const mapW = mapRight - mapLeft;
  const mapH = mapBottom - mapTop;

  const customBounds = options.customBounds;
  const boxMinLon = hasCoords ? minLon : customBounds ? customBounds[0] : jurisdiction.minLon;
  const boxMaxLon = hasCoords ? maxLon : customBounds ? customBounds[2] : jurisdiction.maxLon;
  const boxMinLat = hasCoords ? minLat : customBounds ? customBounds[1] : jurisdiction.minLat;
  const boxMaxLat = hasCoords ? maxLat : customBounds ? customBounds[3] : jurisdiction.maxLat;

  const centerLon = (boxMinLon + boxMaxLon) / 2;
  const centerLat = (boxMinLat + boxMaxLat) / 2;
  const spanLon = Math.max((boxMaxLon - boxMinLon) * 1.4, 0.25);
  const spanLat = Math.max((boxMaxLat - boxMinLat) * 1.4, 0.16);

  const refZoom = 8;
  const rawW = Math.abs(
    lonToMercatorX(centerLon + spanLon / 2, refZoom) -
      lonToMercatorX(centerLon - spanLon / 2, refZoom)
  );
  const rawH = Math.abs(
    latToMercatorY(centerLat - spanLat / 2, refZoom) -
      latToMercatorY(centerLat + spanLat / 2, refZoom)
  );
  const scale = Math.min(mapW / Math.max(1, rawW), mapH / Math.max(1, rawH));
  const cxMerc = lonToMercatorX(centerLon, refZoom);
  const cyMerc = latToMercatorY(centerLat, refZoom);

  const projectX = (lon: number) => mapLeft + mapW / 2 + (lonToMercatorX(lon, refZoom) - cxMerc) * scale;
  const projectY = (lat: number) => mapTop + mapH / 2 + (latToMercatorY(lat, refZoom) - cyMerc) * scale;

  const latLonPolyPoints = (pts: ReadonlyArray<readonly [number, number]>) =>
    pts.map(([lat, lon]) => `${projectX(lon).toFixed(1)},${projectY(lat).toFixed(1)}`).join(' ');

  const highwaysSvg = PNW_VECTOR_CONTEXT.highways
    .map(
      (line) =>
        `<polyline points="${latLonPolyPoints(line)}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />`
    )
    .join('');

  const citiesSvg = PNW_VECTOR_CONTEXT.cities
    .map((city) => {
      const x = projectX(city.lon);
      const y = projectY(city.lat);
      if (x < 36 || x > width - 36 || y < mapTop + 18 || y > mapBottom - 16) return '';
      return `<g>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#0f172a" stroke="#ffffff" stroke-width="1.5" />
        <text x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" fill="#1e293b" stroke="#ffffff" stroke-width="3" paint-order="stroke">${escapeTemplateText(city.name)}</text>
      </g>`;
    })
    .join('');

  const style = getWeatherAlertStyle(alert.severity, alert.event);
  const polygonSvg = rings
    .slice(0, 16)
    .map((ring) => {
      const pts = ring
        .map((pt) => `${projectX(Number(pt[0])).toFixed(1)},${projectY(Number(pt[1])).toFixed(1)}`)
        .join(' ');
      return `
        <polygon points="${pts}" fill="${style.fillColor}" fill-opacity="0.32" stroke="#ffffff" stroke-width="6" stroke-linejoin="round" />
        <polygon points="${pts}" fill="none" stroke="${style.color}" stroke-width="3.5" stroke-linejoin="round" />`;
    })
    .join('');

  const overlaysSvg = renderResponseOverlaysSvg({
    overlays,
    customVectorFeatures,
    minLat: boxMinLat,
    maxLat: boxMaxLat,
    minLon: boxMinLon,
    maxLon: boxMaxLon,
    mgrsZoneLabel: jurisdiction.mgrsZoneLabel,
    mapTop,
    mapBottom,
    width,
    projectX,
    projectY,
  });

  const safeTitle = escapeTemplateText(
    (options.customTitle || `NWS ADVISORY MAP · ${alert.event} (${alert.severity})`).slice(0, 92)
  );
  const safeArea = escapeTemplateText((options.customSubtitle || alert.areaDesc).slice(0, 96));
  const overlaySummary = overlays.length > 0 ? ` · Overlays: ${overlays.length}` : '';
  const boundsLabel = `${boxMinLat.toFixed(2)}°N–${boxMaxLat.toFixed(2)}°N · ${Math.abs(boxMaxLon).toFixed(2)}°W–${Math.abs(boxMinLon).toFixed(2)}°W${overlaySummary} · Offline Vector Base`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <defs>
      <clipPath id="map-viewport-clip">
        <rect x="${mapLeft}" y="${mapTop}" width="${mapW}" height="${mapH}" />
      </clipPath>
    </defs>
    <rect x="0" y="0" width="${width}" height="${height}" fill="#dbeafe" />
    <g clip-path="url(#map-viewport-clip)">
      <polygon points="${latLonPolyPoints(PNW_VECTOR_CONTEXT.bcSouthCoast)}" fill="#e2e8f0" stroke="#64748b" stroke-width="2" />
      <polygon points="${latLonPolyPoints(PNW_VECTOR_CONTEXT.vancouverIsland)}" fill="#e2e8f0" stroke="#64748b" stroke-width="2" />
      <polygon points="${latLonPolyPoints(PNW_VECTOR_CONTEXT.oregonBorder)}" fill="#f1f5f9" stroke="#64748b" stroke-width="2" />
      <polygon points="${latLonPolyPoints(PNW_VECTOR_CONTEXT.idahoBorder)}" fill="#f1f5f9" stroke="#64748b" stroke-width="2" />
      <polygon points="${latLonPolyPoints(WASHINGTON_BORDER_POLYGON)}" fill="#ffffff" stroke="#334155" stroke-width="2.5" />
      <polygon points="${latLonPolyPoints(PNW_VECTOR_CONTEXT.pugetSoundWater)}" fill="#bfdbfe" stroke="#60a5fa" stroke-width="1.2" />
      ${highwaysSvg}
      ${polygonSvg}
      ${overlaysSvg}
      ${citiesSvg}
    </g>
    <rect x="0" y="0" width="${width}" height="${mapTop}" fill="#cccccc" />
    <line x1="0" y1="${mapTop}" x2="${width}" y2="${mapTop}" stroke="#475569" stroke-width="2" />
    <text x="18" y="33" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#0f172a">${safeTitle}</text>
    <text x="${width - 18}" y="33" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="800" fill="#0f172a">N ↑</text>
    <rect x="0" y="${mapBottom}" width="${width}" height="${height - mapBottom}" fill="#e2e8f0" />
    <line x1="0" y1="${mapBottom}" x2="${width}" y2="${mapBottom}" stroke="#475569" stroke-width="2" />
    <text x="18" y="622" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" fill="#0f172a">${safeArea}</text>
    <text x="${width - 18}" y="622" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="13.5" font-weight="700" fill="#334155">${escapeTemplateText(boundsLabel)}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates an offline-safe vector geographic base map for a selected Local Map Library
 * jurisdiction (Municipal / County / Regional) with selected response overlays & KML/GeoJSON layers.
 */
export function renderLocalLibrarySvgDataUrl(options: ReportMapRenderOptions = {}): string {
  const jurisdiction = getJurisdictionBounds(options.jurisdictionId || 'MUNICIPAL_EDMONDS_SHORELINE');
  const syntheticAlert: WeatherAlertFeature = {
    id: `local-${jurisdiction.id}`,
    event: options.customTitle || jurisdiction.label,
    severity: 'Minor',
    urgency: 'Expected',
    certainty: 'Observed',
    headline: jurisdiction.description,
    description: jurisdiction.description,
    instruction: '',
    areaDesc: options.customSubtitle || jurisdiction.label,
    senderName: 'Local EOC Map Library',
    effective: new Date().toISOString(),
    expires: new Date().toISOString(),
    alertUrl: '',
    geometry: null,
  };
  return renderNwsAlertSvgDataUrl(syntheticAlert, {
    ...options,
    jurisdictionId: jurisdiction.id,
    customTitle:
      options.customTitle ||
      `LOCAL OPERATIONAL MAP · ${jurisdiction.scopeType.toUpperCase()} (${jurisdiction.mgrsZoneLabel})`,
    customSubtitle: options.customSubtitle || jurisdiction.label,
  });
}

function loadTileImage(url: string, timeoutMs = 4500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      resolve(null);
    }, timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

/**
 * Composites real keyless geographic base map tiles (Esri World Topo with OSM fallback — roads,
 * coastlines, terrain, and jurisdiction borders) underneath the NWS hazard polygon into a crisp
 * 1280×640 high-DPI PNG for UI preview and print/PDF export.
 * Automatically falls back to the built-in vector PNW base map SVG when offline or tiles fail.
 */
export async function renderNwsAlertMapSnapshotDataUrl(
  alert: WeatherAlertFeature,
  options: ReportMapRenderOptions = {}
): Promise<{
  dataUrl: string;
  mimeType: 'image/png' | 'image/svg+xml';
  usedLiveTiles: boolean;
  baseSourceLabel: string;
}> {
  const vectorFallback = renderNwsAlertSvgDataUrl(alert, options);

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      dataUrl: vectorFallback,
      mimeType: 'image/svg+xml',
      usedLiveTiles: false,
      baseSourceLabel: 'Offline Vector PNW Base',
    };
  }

  const { rings, minLon, maxLon, minLat, maxLat, hasCoords } = extractAlertPolygonRings(alert);
  const jurisdiction = getJurisdictionBounds(options.jurisdictionId || 'COUNTY_SNOHOMISH_KING');
  const overlays = options.activeOverlays || [];
  const customVectorFeatures = options.customVectorFeatures || [];

  const customBounds = options.customBounds;
  const boxMinLon = hasCoords ? minLon : customBounds ? customBounds[0] : jurisdiction.minLon;
  const boxMaxLon = hasCoords ? maxLon : customBounds ? customBounds[2] : jurisdiction.maxLon;
  const boxMinLat = hasCoords ? minLat : customBounds ? customBounds[1] : jurisdiction.minLat;
  const boxMaxLat = hasCoords ? maxLat : customBounds ? customBounds[3] : jurisdiction.maxLat;

  const width = 1280;
  const height = 640;
  const mapTop = 52;
  const mapBottom = 592;
  const mapW = width;
  const mapH = mapBottom - mapTop;

  const centerLon = (boxMinLon + boxMaxLon) / 2;
  const centerLat = (boxMinLat + boxMaxLat) / 2;
  const spanLon = Math.max((boxMaxLon - boxMinLon) * 1.4, 0.08);
  const spanLat = Math.max((boxMaxLat - boxMinLat) * 1.4, 0.06);

  const maxAllowedZoom = Math.min(15, Math.max(5, options.maxZoom ?? 12));
  const minAllowedZoom = Math.min(maxAllowedZoom, Math.max(4, options.minZoom ?? 5));
  let zoom = Math.min(11, maxAllowedZoom);
  for (let z = maxAllowedZoom; z >= minAllowedZoom; z--) {
    const pxW = Math.abs(
      lonToMercatorX(centerLon + spanLon / 2, z) - lonToMercatorX(centerLon - spanLon / 2, z)
    );
    const pxH = Math.abs(
      latToMercatorY(centerLat - spanLat / 2, z) - latToMercatorY(centerLat + spanLat / 2, z)
    );
    if (pxW <= mapW * 0.92 && pxH <= mapH * 0.92) {
      zoom = z;
      break;
    }
    zoom = z;
  }

  const centerPxX = lonToMercatorX(centerLon, zoom);
  const centerPxY = latToMercatorY(centerLat, zoom);
  const topLeftPxX = centerPxX - mapW / 2;
  const topLeftPxY = centerPxY - mapH / 2;

  const minTileX = Math.floor(topLeftPxX / 256);
  const maxTileX = Math.floor((topLeftPxX + mapW) / 256);
  const minTileY = Math.floor(topLeftPxY / 256);
  const maxTileY = Math.floor((topLeftPxY + mapH) / 256);
  const maxIndex = Math.pow(2, zoom);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: vectorFallback,
      mimeType: 'image/svg+xml',
      usedLiveTiles: false,
      baseSourceLabel: 'Offline Vector PNW Base',
    };
  }

  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(0, 0, width, height);

  const localTemplate = options.localTileUrlTemplate?.trim();
  const tileTasks: Array<
    Promise<{ img: HTMLImageElement | null; drawX: number; drawY: number; fromLocal: boolean }>
  > = [];

  for (let tx = minTileX; tx <= maxTileX; tx++) {
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      if (ty < 0 || ty >= maxIndex) continue;
      const wrappedX = ((tx % maxIndex) + maxIndex) % maxIndex;
      const drawX = tx * 256 - topLeftPxX;
      const drawY = mapTop + (ty * 256 - topLeftPxY);

      const localUrl = localTemplate
        ? localTemplate
            .replace('{z}', String(zoom))
            .replace('{x}', String(wrappedX))
            .replace('{y}', String(ty))
        : null;
      const esriUrl = ESRI_TOPO_TILE_URL.replace('{z}', String(zoom))
        .replace('{y}', String(ty))
        .replace('{x}', String(wrappedX));
      const osmUrl = OSM_KEYLESS_TILE_URL.replace('{z}', String(zoom))
        .replace('{x}', String(wrappedX))
        .replace('{y}', String(ty));

      tileTasks.push(
        (async () => {
          if (localUrl) {
            const localImg = await loadTileImage(localUrl, 2500);
            if (localImg) return { img: localImg, drawX, drawY, fromLocal: true };
          }
          const esriImg = await loadTileImage(esriUrl, 4000);
          if (esriImg) return { img: esriImg, drawX, drawY, fromLocal: false };
          const osmImg = await loadTileImage(osmUrl, 3000);
          return { img: osmImg, drawX, drawY, fromLocal: false };
        })()
      );
    }
  }

  const loadedTiles = await Promise.all(tileTasks);
  let tileCount = 0;
  let localTileCount = 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, mapTop, mapW, mapH);
  ctx.clip();

  for (const tile of loadedTiles) {
    if (tile.img) {
      ctx.drawImage(tile.img, tile.drawX, tile.drawY, 256, 256);
      tileCount += 1;
      if (tile.fromLocal) localTileCount += 1;
    }
  }

  if (tileCount === 0) {
    return {
      dataUrl: vectorFallback,
      mimeType: 'image/svg+xml',
      usedLiveTiles: false,
      baseSourceLabel: 'Offline Vector PNW Base',
    };
  }

  const projectX = (lon: number) => lonToMercatorX(lon, zoom) - topLeftPxX;
  const projectY = (lat: number) => mapTop + (latToMercatorY(lat, zoom) - topLeftPxY);

  const style = getWeatherAlertStyle(alert.severity, alert.event);
  for (const ring of rings.slice(0, 16)) {
    if (ring.length < 3) continue;
    ctx.beginPath();
    ring.forEach((pt, idx) => {
      const px = projectX(Number(pt[0]));
      const py = projectY(Number(pt[1]));
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();

    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = style.fillColor;
    ctx.fill();
    ctx.restore();

    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.stroke();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = style.color;
    ctx.stroke();
  }

  drawResponseOverlaysCanvas(ctx, {
    overlays,
    customVectorFeatures,
    minLat: boxMinLat,
    maxLat: boxMaxLat,
    minLon: boxMinLon,
    maxLon: boxMaxLon,
    mgrsZoneLabel: jurisdiction.mgrsZoneLabel,
    mapTop,
    mapBottom,
    width,
    projectX,
    projectY,
  });
  ctx.restore();

  ctx.fillStyle = '#cccccc';
  ctx.fillRect(0, 0, width, mapTop);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, mapTop);
  ctx.lineTo(width, mapTop);
  ctx.stroke();

  const headerTitle = options.customTitle || `NWS ADVISORY MAP · ${alert.event} (${alert.severity})`;
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 20px Arial, Helvetica, sans-serif';
  ctx.fillText(headerTitle.slice(0, 92), 18, 33);
  ctx.textAlign = 'right';
  ctx.font = '800 16px Arial, Helvetica, sans-serif';
  ctx.fillText('N ↑', width - 18, 33);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, mapBottom, width, height - mapBottom);
  ctx.beginPath();
  ctx.moveTo(0, mapBottom);
  ctx.lineTo(width, mapBottom);
  ctx.stroke();

  const baseSourceLabel =
    localTileCount > 0 ? 'Local Tile Vault (.mbtiles)' : 'Esri World Topo / OSM';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 15px Arial, Helvetica, sans-serif';
  ctx.fillText((options.customSubtitle || alert.areaDesc).slice(0, 88), 18, 622);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = '700 13.5px Arial, Helvetica, sans-serif';
  const boundsLabel = `${boxMinLat.toFixed(2)}°N–${boxMaxLat.toFixed(2)}°N · ${Math.abs(boxMaxLon).toFixed(2)}°W–${Math.abs(boxMinLon).toFixed(2)}°W · Base: ${baseSourceLabel}`;
  ctx.fillText(boundsLabel, width - 18, 622);

  try {
    const pngDataUrl = canvas.toDataURL('image/png');
    return { dataUrl: pngDataUrl, mimeType: 'image/png', usedLiveTiles: true, baseSourceLabel };
  } catch {
    return {
      dataUrl: vectorFallback,
      mimeType: 'image/svg+xml',
      usedLiveTiles: false,
      baseSourceLabel: 'Offline Vector PNW Base',
    };
  }
}

export async function renderLocalLibraryMapSnapshotDataUrl(
  options: ReportMapRenderOptions = {}
): Promise<{
  dataUrl: string;
  mimeType: 'image/png' | 'image/svg+xml';
  usedLiveTiles: boolean;
  baseSourceLabel: string;
}> {
  const jurisdiction = getJurisdictionBounds(options.jurisdictionId || 'MUNICIPAL_EDMONDS_SHORELINE');
  const syntheticAlert: WeatherAlertFeature = {
    id: `local-${jurisdiction.id}`,
    event: options.customTitle || jurisdiction.label,
    severity: 'Minor',
    urgency: 'Expected',
    certainty: 'Observed',
    headline: jurisdiction.description,
    description: jurisdiction.description,
    instruction: '',
    areaDesc: options.customSubtitle || jurisdiction.label,
    senderName: 'Local EOC Map Library',
    effective: new Date().toISOString(),
    expires: new Date().toISOString(),
    alertUrl: '',
    geometry: null,
  };
  return renderNwsAlertMapSnapshotDataUrl(syntheticAlert, {
    ...options,
    jurisdictionId: jurisdiction.id,
    customTitle:
      options.customTitle ||
      `LOCAL OPERATIONAL MAP · ${jurisdiction.scopeType.toUpperCase()} (${jurisdiction.mgrsZoneLabel})`,
    customSubtitle: options.customSubtitle || jurisdiction.label,
  });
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
      : map.attachmentMode === 'LOCAL_MAP_LIBRARY'
        ? 'LOCAL MAP LIBRARY SNAPSHOT'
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
    .map((item, idx) => {
      const { cleanText } = splitEntryTextAndUrl(item.text, item.url);
      return `${idx + 1}. ${item.verified ? '' : '[UNCONFIRMED] '}${cleanText} (Source: ${item.source} · ${item.timestamp})`;
    })
    .join('\n');

  const situationValue = header.factsVerified
    ? header.currentSituationAndImpacts
    : `[UNCONFIRMED] ${header.currentSituationAndImpacts}`;

  const cleanReportTitle = deduplicateTitleDateStamp(reportTitle) || reportTitle;

  return {
    REPORT_TITLE: cleanReportTitle,
    REPORT_TYPE_LABEL: meta.title,
    REPORT_ID: header.reportId,
    INCIDENT_NAME: header.incidentEventName,
    MISSION_NAME: header.incidentEventName,
    MISSION_NUMBER: missionNumber,
    OPERATIONAL_PERIOD: opPeriod,
    REPORT_DATETIME: header.dateTimeIso,
    LOCATION_AREA: header.locationArea,
    VERIFICATION_STATUS: header.factsVerified ? 'VERIFIED' : '[UNCONFIRMED]',
    RECORD_PROVENANCE: header.recordProvenance || (header.factsVerified ? 'Human-Verified' : 'AI-Drafted'),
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
