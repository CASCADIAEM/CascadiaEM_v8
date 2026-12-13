import type { Wave1DatabaseSnapshot } from '../../db/types';
import type { ICSResource } from '../ResourcesManager';
import { deduplicateActiveUnits } from '../teams/teamsDirectoryModel';
import type { WorkflowCoachTip } from './reportAutoPopulate';
import type { DailySaReportSchemaFields } from './reportOutputTemplates';
import type { HazardSignal, WatchReportEntry } from './types';

export type DsarSectionStatus = 'complete' | 'unconfirmed' | 'missing';

export interface DsarSectionCheck {
  id:
    | 'op-context'
    | 'monitoring-summary'
    | 'weather-outlook'
    | 'readiness-summary'
    | 'turnover-priorities'
    | 'entries-verification';
  label: string;
  status: DsarSectionStatus;
  statusLabel: string;
  detail: string;
  tooltip: string;
}

export interface DsarCompletenessAssessment {
  sections: DsarSectionCheck[];
  completedCount: number;
  unconfirmedCount: number;
  missingCount: number;
  totalCount: number;
  percentComplete: number;
  isWeatherDefaultOrStale: boolean;
  weatherFreshnessLabel: string;
  readinessFreshnessLabel: string;
  coachingTips: WorkflowCoachTip[];
}

export const DEFAULT_DSAR_WEATHER_PLACEHOLDER =
  'Monitoring NWS weather advisories, USGS PNW seismic feeds, and local utilities.';

const WEATHER_STALE_HOURS = 4;

function formatAgeLabel(isoTimestamp?: string, nowMs = Date.now()): { label: string; isStale: boolean } {
  if (!isoTimestamp) {
    return { label: 'Not refreshed this shift', isStale: true };
  }
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) {
    return { label: 'Timestamp unavailable', isStale: true };
  }
  const diffMin = Math.max(0, Math.round((nowMs - parsed) / 60000));
  if (diffMin < 1) return { label: 'Refreshed just now', isStale: false };
  if (diffMin < 60) return { label: `Refreshed ${diffMin}m ago`, isStale: false };
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  const label = mins > 0 ? `Refreshed ${hours}h ${mins}m ago` : `Refreshed ${hours}h ago`;
  return { label, isStale: hours >= WEATHER_STALE_HOURS };
}

/**
 * Evaluates section-by-section DSAR completeness, weather/readiness freshness,
 * and plain-language NIMS workflow coaching prompts.
 */
export function evaluateDsarCompleteness(params: {
  dsar: DailySaReportSchemaFields;
  entries: WatchReportEntry[];
  factsVerified: boolean;
  isExerciseMode: boolean;
  nowMs?: number;
}): DsarCompletenessAssessment {
  const { dsar, entries, factsVerified, isExerciseMode } = params;
  const nowMs = params.nowMs ?? Date.now();

  const opContext = (dsar.operationalPeriodContext || '').trim();
  const monitoringSummary = (dsar.activeMonitoringSummary || '').trim();
  const weatherOutlook = (dsar.weatherAndHazardOutlook || '').trim();
  const readinessSummary = (dsar.readinessSummary || '').trim();
  const turnoverPriorities = (dsar.watchTurnoverPriorities || '').trim();

  const weatherAge = formatAgeLabel(dsar.weatherOutlookRefreshedAt, nowMs);
  const readinessAge = formatAgeLabel(dsar.readinessRefreshedAt, nowMs);

  const isWeatherDefault =
    weatherOutlook.length === 0 ||
    weatherOutlook.toLowerCase() === DEFAULT_DSAR_WEATHER_PLACEHOLDER.toLowerCase();
  const isWeatherDefaultOrStale = isWeatherDefault || weatherAge.isStale;

  const unconfirmedEntries = entries.filter(
    (e) => !e.verified || /\[UNCONFIRMED\]/i.test(e.text)
  );
  const summaryHasUnconfirmed =
    !factsVerified || /\[UNCONFIRMED\]/i.test(monitoringSummary);

  const sections: DsarSectionCheck[] = [
    {
      id: 'op-context',
      label: 'Operational Period',
      status: opContext.length >= 6 ? 'complete' : 'missing',
      statusLabel: opContext.length >= 6 ? 'Complete' : 'Missing',
      detail: opContext.length >= 6 ? opContext : 'Specify the 24-hour watch cycle or shift window.',
      tooltip: 'Identifies the 24-hour DSAR operational period window (e.g., 07:00–07:00 Local).',
    },
    {
      id: 'monitoring-summary',
      label: 'Monitoring Summary',
      status: !monitoringSummary
        ? 'missing'
        : summaryHasUnconfirmed
          ? 'unconfirmed'
          : 'complete',
      statusLabel: !monitoringSummary
        ? 'Missing'
        : summaryHasUnconfirmed
          ? 'Unconfirmed'
          : 'Complete',
      detail: !monitoringSummary
        ? 'Add a concise daily watch summary across active hazards and partner feeds.'
        : summaryHasUnconfirmed
          ? 'Contains unconfirmed items — keep [UNCONFIRMED] tags until verified.'
          : 'Daily monitoring summary entered and verified.',
      tooltip: 'Executive daily summary of regional monitoring, partner feeds, and active events.',
    },
    {
      id: 'weather-outlook',
      label: 'Weather & Hazard Outlook',
      status: !weatherOutlook
        ? 'missing'
        : isWeatherDefaultOrStale
          ? 'unconfirmed'
          : 'complete',
      statusLabel: !weatherOutlook
        ? 'Missing'
        : isWeatherDefault
          ? 'Default / Refresh'
          : weatherAge.isStale
            ? 'Needs Refresh'
            : 'Current',
      detail: !weatherOutlook
        ? 'Refresh or enter current NWS weather, USGS seismic, and infrastructure advisories.'
        : isWeatherDefault
          ? 'Still using default placeholder — click Refresh Weather & Hazard Outlook.'
          : weatherAge.label,
      tooltip: 'Current NWS weather advisories, regional seismic activity, and infrastructure watch items.',
    },
    {
      id: 'readiness-summary',
      label: 'Readiness Summary',
      status: !readinessSummary
        ? 'missing'
        : /\[UNCONFIRMED\]/i.test(readinessSummary)
          ? 'unconfirmed'
          : 'complete',
      statusLabel: !readinessSummary
        ? 'Missing'
        : /\[UNCONFIRMED\]/i.test(readinessSummary)
          ? 'Unconfirmed'
          : 'Included',
      detail: !readinessSummary
        ? 'Insert current Teams, Facilities, and Resources readiness snapshot.'
        : readinessAge.label,
      tooltip: 'Rollup of operational teams/units, facilities posture, personnel, and staged resources.',
    },
    {
      id: 'turnover-priorities',
      label: 'Watch Turnover',
      status: turnoverPriorities.length >= 8 ? 'complete' : 'missing',
      statusLabel: turnoverPriorities.length >= 8 ? 'Complete' : 'Missing',
      detail:
        turnoverPriorities.length >= 8
          ? 'Next-shift priorities documented.'
          : 'Enter key handoff priorities for the incoming Watch Officer.',
      tooltip: 'Actionable priorities and open follow-ups for the incoming shift.',
    },
    {
      id: 'entries-verification',
      label: 'Log Entries & Verification',
      status:
        entries.length === 0
          ? 'missing'
          : !factsVerified || unconfirmedEntries.length > 0
            ? 'unconfirmed'
            : 'complete',
      statusLabel:
        entries.length === 0
          ? 'No Entries'
          : !factsVerified || unconfirmedEntries.length > 0
            ? `${unconfirmedEntries.length || entries.length} Unconfirmed`
            : `${entries.length} Verified`,
      detail:
        entries.length === 0
          ? 'Pull verified Watch Center logs or add manual shift entries.'
          : !factsVerified || unconfirmedEntries.length > 0
            ? `${unconfirmedEntries.length} unconfirmed entry(s) — verify or keep [UNCONFIRMED] tags.`
            : `${entries.length} verified operational entry(s) attached.`,
      tooltip: 'Supporting watch log items and verification status included in this DSAR.',
    },
  ];

  const completedCount = sections.filter((s) => s.status === 'complete').length;
  const unconfirmedCount = sections.filter((s) => s.status === 'unconfirmed').length;
  const missingCount = sections.filter((s) => s.status === 'missing').length;
  const totalCount = sections.length;
  const percentComplete = Math.round((completedCount / totalCount) * 100);

  const coachingTips: WorkflowCoachTip[] = [];

  if (missingCount > 0) {
    const missingNames = sections
      .filter((s) => s.status === 'missing')
      .map((s) => s.label)
      .join(', ');
    coachingTips.push({
      id: 'dsar-missing-sections',
      tone: 'warning',
      badge: 'DSAR CHECKLIST',
      label: `${missingCount} DSAR section(s) still missing: ${missingNames}`,
      detail:
        'Complete missing sections or use the Refresh Weather and Insert Readiness controls before shift release.',
      tooltip: 'All six DSAR sections help incoming watch staff and leadership maintain continuity.',
    });
  }

  if (isWeatherDefaultOrStale) {
    coachingTips.push({
      id: 'dsar-weather-refresh',
      tone: 'info',
      badge: 'OUTLOOK FRESHNESS',
      label: isWeatherDefault
        ? 'Weather & Hazard Outlook still uses default boilerplate'
        : `Weather & Hazard Outlook may be stale (${weatherAge.label})`,
      detail:
        'Click "Refresh Weather & Hazard Outlook" to pull current NWS/USGS/watch signal context without clearing your draft.',
      tooltip: 'On-demand operator refresh avoids background cloud polling while keeping DSARs current.',
    });
  }

  if (!readinessSummary) {
    coachingTips.push({
      id: 'dsar-readiness-missing',
      tone: 'info',
      badge: 'READINESS SNAPSHOT',
      label: 'Insert current Teams, Facilities & Resources readiness into DSAR',
      detail:
        'Click "Insert Readiness Summary" to snapshot active units, facilities posture, and available equipment.',
      tooltip: 'Readiness rollups read directly from local SQLite & cached operational directories.',
    });
  }

  if (isExerciseMode) {
    coachingTips.push({
      id: 'dsar-exercise-isolation',
      tone: 'info',
      badge: 'EXERCISE ISOLATION',
      label: 'DSAR is scoped to EXERCISE MODE — simulated records stay isolated from live logs',
      detail:
        'Readiness counts and exported DSAR packages are tagged [EXERCISE] so drill traffic never mixes with live operations.',
      tooltip: 'Global EXERCISE MODE isolation enforces separation of simulated incidents and reports.',
    });
  }

  return {
    sections,
    completedCount,
    unconfirmedCount,
    missingCount,
    totalCount,
    percentComplete,
    isWeatherDefaultOrStale,
    weatherFreshnessLabel: weatherAge.label,
    readinessFreshnessLabel: readinessAge.label,
    coachingTips,
  };
}

export interface DsarWeatherRefreshResult {
  outlookText: string;
  refreshedAtIso: string;
  sourceLabel: string;
  usedLiveEndpoints: boolean;
  signalCount: number;
}

/**
 * Formats a concise, plain-language Weather & Hazard Outlook summary from live or local signals.
 */
export function buildDsarWeatherHazardOutlook(params: {
  nwsHeadlines: string[];
  usgsSummaries: string[];
  localSignals: HazardSignal[];
  isExerciseMode: boolean;
  refreshedAtIso?: string;
}): DsarWeatherRefreshResult {
  const refreshedAtIso = params.refreshedAtIso || new Date().toISOString();
  const stamp = refreshedAtIso.replace('T', ' ').slice(0, 16) + ' UTC';
  const modePrefix = params.isExerciseMode ? '[EXERCISE MODE] ' : '';

  const parts: string[] = [];
  const sources: string[] = [];

  if (params.nwsHeadlines.length > 0) {
    sources.push('NWS WA');
    parts.push(`Weather Advisories (NWS): ${params.nwsHeadlines.slice(0, 3).join('; ')}.`);
  }

  if (params.usgsSummaries.length > 0) {
    sources.push('USGS PNW');
    parts.push(`Regional Seismic (USGS M2.5+): ${params.usgsSummaries.slice(0, 3).join('; ')}.`);
  }

  const recentSignals = params.localSignals.slice(0, 3);
  if (recentSignals.length > 0) {
    sources.push('Watch Desk Feeds');
    const formatted = recentSignals.map((s) => {
      const prefix = s.verified === false ? '[UNCONFIRMED] ' : '';
      const src = s.detectedAgency || s.sourceLabel || s.source;
      return `${prefix}${s.title} (${src})`;
    });
    parts.push(`Active Watch Signals: ${formatted.join('; ')}.`);
  }

  if (parts.length === 0) {
    parts.push(
      'No active NWS WA severe weather alerts, USGS M2.5+ PNW earthquakes, or escalated local watch signals detected at refresh time.'
    );
  }

  const sourceLabel = sources.length > 0 ? sources.join(' · ') : 'Local Watch Cache';
  const outlookText = `${modePrefix}Updated ${stamp} (${sourceLabel}): ${parts.join(' ')}`;

  return {
    outlookText,
    refreshedAtIso,
    sourceLabel,
    usedLiveEndpoints: params.nwsHeadlines.length > 0 || params.usgsSummaries.length > 0,
    signalCount:
      params.nwsHeadlines.length + params.usgsSummaries.length + recentSignals.length,
  };
}

/**
 * Operator-triggered on-demand weather & seismic outlook refresh (zero setInterval loops,
 * zero CORS proxies, 5s timeout, automatic offline fallback to local Watch Desk signals).
 */
export async function fetchLiveDsarWeatherOutlook(params: {
  localSignals: HazardSignal[];
  isExerciseMode: boolean;
}): Promise<DsarWeatherRefreshResult> {
  const nwsHeadlines: string[] = [];
  const usgsSummaries: string[] = [];

  if (typeof fetch === 'function' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId =
      controller && typeof window !== 'undefined'
        ? window.setTimeout(() => controller.abort(), 5000)
        : null;

    try {
      const [nwsRes, usgsRes] = await Promise.allSettled([
        fetch('https://api.weather.gov/alerts/active?area=WA&limit=5', {
          signal: controller?.signal,
          headers: { Accept: 'application/geo+json' },
        }),
        fetch(
          'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=2.5&limit=5&minlatitude=45&maxlatitude=49.5&minlongitude=-125&maxlongitude=-116.5',
          { signal: controller?.signal }
        ),
      ]);

      if (nwsRes.status === 'fulfilled' && nwsRes.value.ok) {
        const nwsJson = (await nwsRes.value.json()) as {
          features?: Array<{ properties?: { event?: string; areaDesc?: string; headline?: string } }>;
        };
        for (const feat of (nwsJson.features || []).slice(0, 3)) {
          const event = feat.properties?.event;
          const area = feat.properties?.areaDesc?.split(';')[0]?.trim();
          if (event) {
            nwsHeadlines.push(area ? `${event} (${area})` : event);
          }
        }
      }

      if (usgsRes.status === 'fulfilled' && usgsRes.value.ok) {
        const usgsJson = (await usgsRes.value.json()) as {
          features?: Array<{ properties?: { mag?: number; place?: string } }>;
        };
        for (const feat of (usgsJson.features || []).slice(0, 3)) {
          const mag = feat.properties?.mag;
          const place = feat.properties?.place;
          if (typeof mag === 'number' && place) {
            usgsSummaries.push(`M${mag.toFixed(1)} ${place}`);
          }
        }
      }
    } catch {
      // Fall back cleanly to persisted local Watch Desk signals
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
    }
  }

  return buildDsarWeatherHazardOutlook({
    nwsHeadlines,
    usgsSummaries,
    localSignals: params.localSignals,
    isExerciseMode: params.isExerciseMode,
  });
}

export interface FacilityReadinessInput {
  id?: string;
  name?: string;
  status?: string;
}

export interface DsarReadinessSnapshot {
  summaryText: string;
  refreshedAtIso: string;
  teamsTotal: number;
  teamsDeployed: number;
  teamsStaging: number;
  teamsVerified: number;
  teamsMissingLeader: number;
  facilitiesTotal: number;
  facilitiesActive: number;
  facilitiesStandby: number;
  resourcesAvailable: number;
  resourcesTotal: number;
  personnelReady: number;
  activeMissions: number;
}

/**
 * Builds a concise, plain-language NIMS Readiness Summary across Teams/Units,
 * Facilities, Personnel, and Equipment Resources without mixing Exercise and Live scopes.
 */
export function buildDsarReadinessSummary(params: {
  rawUnits: ReadonlyArray<any>;
  rawFacilities: ReadonlyArray<FacilityReadinessInput>;
  rawIcsResources: ReadonlyArray<ICSResource>;
  ledgerSnapshot: Wave1DatabaseSnapshot;
  exerciseFlag: 0 | 1;
  refreshedAtIso?: string;
}): DsarReadinessSnapshot {
  const refreshedAtIso = params.refreshedAtIso || new Date().toISOString();
  const stamp = refreshedAtIso.replace('T', ' ').slice(0, 16) + ' UTC';

  const { units } = deduplicateActiveUnits(params.rawUnits || []);
  const teamsTotal = units.length;
  const teamsDeployed = units.filter(
    (u) => u.status === 'DEPLOYED' || u.status === 'ON SCENE'
  ).length;
  const teamsStaging = units.filter((u) => u.status === 'STAGING AREA POOL').length;
  const teamsVerified = units.filter((u) => u.verified).length;
  const teamsMissingLeader = units.filter((u) => !u.leaderId).length;

  const facilities = Array.isArray(params.rawFacilities) ? params.rawFacilities : [];
  const facilitiesTotal = facilities.length;
  const facilitiesActive = facilities.filter(
    (f) => String(f.status || '').toUpperCase() === 'ACTIVE'
  ).length;
  const facilitiesStandby = facilities.filter(
    (f) => String(f.status || '').toUpperCase() === 'STANDBY'
  ).length;

  const catalog = params.ledgerSnapshot.resource_catalog || [];
  const catalogTotal = catalog.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
  const catalogAvailable = catalog.reduce(
    (sum, r) => sum + (Number(r.quantity_available) || 0),
    0
  );

  const icsResources = Array.isArray(params.rawIcsResources) ? params.rawIcsResources : [];
  const icsTotal = icsResources.length;
  const icsAvailable = icsResources.filter((r) => r.status === 'AVAILABLE').length;

  const resourcesTotal = catalogTotal + icsTotal;
  const resourcesAvailable = catalogAvailable + icsAvailable;

  const personnel = params.ledgerSnapshot.personnel_roster || [];
  const personnelReady = personnel.filter(
    (p) => p.availability_status === 'AVAILABLE' || p.availability_status === 'STANDBY'
  ).length;

  const scopedMissions = (params.ledgerSnapshot.mission_assignments || []).filter(
    (m) => m.is_exercise === params.exerciseFlag
  );
  const activeMissions = scopedMissions.filter(
    (m) => m.status !== 'COMPLETED' && m.status !== 'CANCELLED'
  ).length;

  const modePrefix = params.exerciseFlag === 1 ? '[EXERCISE MODE] ' : '';

  const teamsLine =
    teamsTotal > 0
      ? `Teams/Units: ${teamsTotal} active (${teamsDeployed} deployed/on scene, ${teamsStaging} staging, ${teamsVerified} ICS-verified${teamsMissingLeader > 0 ? `, ${teamsMissingLeader} awaiting Unit Leader` : ''})`
      : 'Teams/Units: 0 assembled operational units in active directory';

  const facilitiesLine =
    facilitiesTotal > 0
      ? `Facilities: ${facilitiesTotal} tracked (${facilitiesActive} Active, ${facilitiesStandby} Standby)`
      : 'Facilities: Primary EOC monitoring (0 external shelters/hubs cached)';

  const resourcesLine = `Resources & Staff: ${resourcesAvailable}/${resourcesTotal} resource units available, ${personnelReady} personnel ready/standby, ${activeMissions} open mission assignment(s)`;

  const summaryText = `${modePrefix}Readiness Snapshot (${stamp}) — ${teamsLine}. ${facilitiesLine}. ${resourcesLine}.`;

  return {
    summaryText,
    refreshedAtIso,
    teamsTotal,
    teamsDeployed,
    teamsStaging,
    teamsVerified,
    teamsMissingLeader,
    facilitiesTotal,
    facilitiesActive,
    facilitiesStandby,
    resourcesAvailable,
    resourcesTotal,
    personnelReady,
    activeMissions,
  };
}
