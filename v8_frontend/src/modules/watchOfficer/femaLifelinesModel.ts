import { escapeTemplateText } from '../sitrep/lockedTemplateEngine';
import {
  FEMA_LIFELINE_NAMES,
  type FemaLifelineEntry,
  type FemaLifelineName,
  type LifelineStatus,
} from '../sitrep/types/ExecutiveSitRepPayload';

export type LifelineIconAssetMap = Partial<Record<FemaLifelineName, string>>;

export const LIFELINE_CYCLE_ORDER: ReadonlyArray<LifelineStatus> = [
  'GREEN',
  'YELLOW',
  'ORANGE',
  'RED',
  'GREY',
];

export const LIFELINE_DEFAULT_NORMAL_NOTE =
  'Normal steady-state operations; no reported disruptions.';

export interface LifelineVisualMeta {
  name: FemaLifelineName;
  shortLabel: string;
  /** Compact monochrome SVG inner elements on a 24x24 viewBox (official-style FEMA domain symbol) */
  svgPaths: string;
}

export const FEMA_LIFELINE_CATALOG: Record<FemaLifelineName, LifelineVisualMeta> = {
  'Safety & Security': {
    name: 'Safety & Security',
    shortLabel: 'Safety',
    svgPaths:
      '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 12l1.8 1.8 3.7-3.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  'Food, Hydration & Shelter': {
    name: 'Food, Hydration & Shelter',
    shortLabel: 'Food / Shelter',
    svgPaths:
      '<path d="M3 11l9-7 9 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 10v9h14v-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 19v-5h4v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  },
  'Health & Medical': {
    name: 'Health & Medical',
    shortLabel: 'Health',
    svgPaths:
      '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  },
  Energy: {
    name: 'Energy',
    shortLabel: 'Energy',
    svgPaths:
      '<path d="M13 2L5 14h6l-1 8 9-12h-6l0-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  },
  Communications: {
    name: 'Communications',
    shortLabel: 'Comms',
    svgPaths:
      '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9.5 9.5 0 0 0 0 13M18.5 5.5a9.5 9.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  },
  Transportation: {
    name: 'Transportation',
    shortLabel: 'Transport',
    svgPaths:
      '<path d="M3 14V7h11v7H3zM14 9h4l3 3v2h-7V9z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="7" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.9"/>',
  },
  'Hazardous Materials': {
    name: 'Hazardous Materials',
    shortLabel: 'HazMat',
    svgPaths:
      '<path d="M12 3L2.5 19.5h19L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.1" fill="currentColor"/>',
  },
  'Water Systems': {
    name: 'Water Systems',
    shortLabel: 'Water',
    svgPaths:
      '<path d="M12 3.2C12 3.2 6 10 6 14.2a6 6 0 0 0 12 0C18 10 12 3.2 12 3.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 15a2.8 2.8 0 0 0 2.5 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  },
};

export interface LifelineConditionMeta {
  status: LifelineStatus;
  label: string;
  compactLabel: string;
  shortBadge: string;
  glyph: string;
  description: string;
  ringColor: string;
  coreBg: string;
  coreFg: string;
  glyphBg: string;
  glyphFg: string;
  printBadgeBg: string;
  printBadgeFg: string;
}

export const LIFELINE_CONDITION_META: Record<LifelineStatus, LifelineConditionMeta> = {
  GREEN: {
    status: 'GREEN',
    label: 'Stabilized',
    compactLabel: 'Stabilized',
    shortBadge: 'GREEN · STABILIZED',
    glyph: '✓',
    description: 'Normal / stabilized operations; no active disruption.',
    ringColor: '#16a34a',
    coreBg: '#15803d',
    coreFg: '#ffffff',
    glyphBg: '#166534',
    glyphFg: '#ffffff',
    printBadgeBg: '#15803d',
    printBadgeFg: '#ffffff',
  },
  YELLOW: {
    status: 'YELLOW',
    label: 'Monitoring',
    compactLabel: 'Monitoring',
    shortBadge: 'YELLOW · MONITORING',
    glyph: '!',
    description: 'Minor localized impacts or active advisories under watch.',
    ringColor: '#eab308',
    coreBg: '#ca8a04',
    coreFg: '#0B1120',
    glyphBg: '#854d0e',
    glyphFg: '#ffffff',
    printBadgeBg: '#a16207',
    printBadgeFg: '#ffffff',
  },
  ORANGE: {
    status: 'ORANGE',
    label: 'Degraded',
    compactLabel: 'Degraded',
    shortBadge: 'ORANGE · DEGRADED',
    glyph: '▲',
    description: 'Significant partial disruption or degraded lifeline capacity.',
    ringColor: '#f97316',
    coreBg: '#c2410c',
    coreFg: '#ffffff',
    glyphBg: '#9a3412',
    glyphFg: '#ffffff',
    printBadgeBg: '#c2410c',
    printBadgeFg: '#ffffff',
  },
  RED: {
    status: 'RED',
    label: 'Critical',
    compactLabel: 'Critical',
    shortBadge: 'RED · CRITICAL',
    glyph: '✕',
    description: 'Severe disruption affecting life safety or essential services.',
    ringColor: '#ef4444',
    coreBg: '#b91c1c',
    coreFg: '#ffffff',
    glyphBg: '#7f1d1d',
    glyphFg: '#ffffff',
    printBadgeBg: '#b91c1c',
    printBadgeFg: '#ffffff',
  },
  GREY: {
    status: 'GREY',
    label: 'Assessing',
    compactLabel: 'Assessing',
    shortBadge: 'GREY · ASSESSING',
    glyph: '?',
    description: 'Status unknown or awaiting partner/field verification.',
    ringColor: '#94a3b8',
    coreBg: '#475569',
    coreFg: '#ffffff',
    glyphBg: '#334155',
    glyphFg: '#ffffff',
    printBadgeBg: '#475569',
    printBadgeFg: '#ffffff',
  },
};

export function isLifelineNormal(status: LifelineStatus): boolean {
  return status === 'GREEN';
}

export function getNextLifelineStatus(current: LifelineStatus): LifelineStatus {
  const idx = LIFELINE_CYCLE_ORDER.indexOf(current);
  if (idx === -1) return 'GREEN';
  return LIFELINE_CYCLE_ORDER[(idx + 1) % LIFELINE_CYCLE_ORDER.length];
}

export function getPreviousLifelineStatus(current: LifelineStatus): LifelineStatus {
  const idx = LIFELINE_CYCLE_ORDER.indexOf(current);
  if (idx === -1) return 'GREEN';
  return LIFELINE_CYCLE_ORDER[
    (idx - 1 + LIFELINE_CYCLE_ORDER.length) % LIFELINE_CYCLE_ORDER.length
  ];
}

export function createIconDrivenDefaultLifelines(): FemaLifelineEntry[] {
  return FEMA_LIFELINE_NAMES.map((name) => ({
    name,
    status: 'GREEN',
    deltaNote: '',
  }));
}

export function cleanLifelineComment(note: string | undefined | null): string {
  const trimmed = (note || '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === LIFELINE_DEFAULT_NORMAL_NOTE.toLowerCase()) {
    return '';
  }
  return trimmed;
}

/**
 * Cycles a single lifeline's status across GREEN -> YELLOW -> ORANGE -> RED -> GREY -> GREEN,
 * clearing legacy normal boilerplate when entering a non-normal state and clearing notes on return to GREEN.
 */
export function cycleLifelineEntry(
  entry: FemaLifelineEntry,
  direction: 'next' | 'prev' = 'next'
): FemaLifelineEntry {
  const nextStatus =
    direction === 'next'
      ? getNextLifelineStatus(entry.status)
      : getPreviousLifelineStatus(entry.status);
  const cleanedNote = cleanLifelineComment(entry.deltaNote);
  return {
    ...entry,
    status: nextStatus,
    deltaNote: nextStatus === 'GREEN' ? '' : cleanedNote,
  };
}

/**
 * Renders a borderless layered FEMA Community Lifelines icon strip for live/print/email previews:
 * - No outer card borders, boxes, or redundant status text lines around each icon
 * - Layered concentric status ring + core domain icon + integrated rim glyph
 * - Conditional Non-Normal Lifeline Notes rendered ONLY when a lifeline is non-normal
 */
export function buildIconDrivenLifelinesReportHtml(
  lifelines: ReadonlyArray<FemaLifelineEntry>,
  iconAssetMap?: LifelineIconAssetMap,
  headingLabel = '1. FEMA Community Lifelines'
): string {
  if (!lifelines || lifelines.length === 0) return '';

  const nonNormal = lifelines.filter((l) => !isLifelineNormal(l.status));

  const iconsHtml = lifelines
    .map((item) => {
      const cat = FEMA_LIFELINE_CATALOG[item.name];
      const cond = LIFELINE_CONDITION_META[item.status] || LIFELINE_CONDITION_META.GREY;
      const customAssetUrl = iconAssetMap?.[item.name];

      const iconCoreHtml = customAssetUrl
        ? `<img src="${escapeTemplateText(customAssetUrl)}" alt="" style="width:20px;height:20px;object-fit:contain;display:block;" />`
        : `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="display:block;color:${cond.coreFg};">${cat.svgPaths}</svg>`;

      return `<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;padding:2px;text-align:center;min-width:0;background:transparent;border:0;" title="${escapeTemplateText(item.name)} — ${escapeTemplateText(cond.shortBadge)}">
        <div style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:999px;background:transparent;box-shadow:inset 0 0 0 3px ${cond.ringColor};padding:4px;box-sizing:border-box;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;background:${cond.coreBg};color:${cond.coreFg};">
            ${iconCoreHtml}
          </span>
          <span style="position:absolute;right:-2px;bottom:-2px;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:${cond.glyphBg};color:${cond.glyphFg};border:1.5px solid #ffffff;font-size:7.5pt;font-weight:900;line-height:1;" aria-hidden="true">
            ${escapeTemplateText(cond.glyph)}
          </span>
        </div>
        <div style="font-size:7.5pt;font-weight:800;color:#0f172a;line-height:1.15;overflow-wrap:break-word;">
          ${escapeTemplateText(cat.shortLabel)}
        </div>
      </div>`;
    })
    .join('\n');

  const nonNormalNotesHtml =
    nonNormal.length === 0
      ? ''
      : `<div style="margin-top:8px;padding-top:6px;border-top:1px solid #cbd5e1;box-sizing:border-box;">
          <div style="font-size:8pt;font-weight:800;text-transform:uppercase;color:#0f172a;margin-bottom:4px;">
            Non-Normal Lifeline Notes (${nonNormal.length})
          </div>
          <ul style="margin:0;padding-left:16px;font-size:8.75pt;line-height:1.4;color:#111827;">
            ${nonNormal
              .map((item) => {
                const cond = LIFELINE_CONDITION_META[item.status] || LIFELINE_CONDITION_META.GREY;
                const note =
                  cleanLifelineComment(item.deltaNote) ||
                  'Condition flagged; awaiting concise operational note.';
                return `<li style="margin-bottom:4px;overflow-wrap:break-word;">
                  <span style="display:inline-block;padding:1px 5px;border-radius:4px;background:${cond.printBadgeBg};color:${cond.printBadgeFg};font-size:7.5pt;font-weight:800;margin-right:4px;">
                    ${escapeTemplateText(cond.glyph)} ${escapeTemplateText(cond.shortBadge)}
                  </span>
                  <strong>${escapeTemplateText(item.name)}:</strong> ${escapeTemplateText(note)}
                </li>`;
              })
              .join('\n')}
          </ul>
        </div>`;

  return `<section aria-labelledby="lifelines-report-heading" style="margin: 14px 0; page-break-inside: avoid; break-inside: avoid; max-width: 100%; box-sizing: border-box;">
    <h2 id="lifelines-report-heading">${escapeTemplateText(headingLabel)}</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(68px,1fr));gap:8px 6px;padding:6px 2px;max-width:100%;">
      ${iconsHtml}
    </div>
    ${nonNormalNotesHtml}
  </section>`;
}

export function formatIconDrivenLifelinesPlainText(
  lifelines: ReadonlyArray<FemaLifelineEntry>
): string[] {
  if (!lifelines || lifelines.length === 0) return [];
  const nonNormal = lifelines.filter((l) => !isLifelineNormal(l.status));
  const summaryStrip = lifelines
    .map((l) => {
      const cat = FEMA_LIFELINE_CATALOG[l.name];
      const cond = LIFELINE_CONDITION_META[l.status] || LIFELINE_CONDITION_META.GREY;
      return `[${cond.glyph}] ${cat.shortLabel} (${l.status})`;
    })
    .join(' | ');

  const lines = [
    '1. FEMA COMMUNITY LIFELINES',
    '---------------------------',
    summaryStrip,
  ];

  if (nonNormal.length > 0) {
    lines.push('Non-Normal Lifeline Notes:');
    for (const l of nonNormal) {
      const cond = LIFELINE_CONDITION_META[l.status] || LIFELINE_CONDITION_META.GREY;
      const note =
        cleanLifelineComment(l.deltaNote) || 'Condition flagged; awaiting concise operational note.';
      lines.push(`- [${cond.glyph} ${cond.shortBadge}] ${l.name}: ${note}`);
    }
  }
  lines.push('');
  return lines;
}
