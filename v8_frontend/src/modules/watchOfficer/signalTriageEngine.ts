import { useEffect, useState } from 'react';
import { calculateHaversineDistanceKm } from '../GisModule/utils/gisGeoUtils';
import type { HazardSignal } from './types';

export type SignalSeverityTier = 'RED' | 'ORANGE' | 'YELLOW' | 'NEUTRAL';
export type SignalSortMode = 'PRIORITY' | 'NEWEST' | 'SEVERITY' | 'LOCAL_FIRST';

export interface TriageProfileSettings {
  tribalClientReview: boolean;
  urmDistrictReview: boolean;
  lifeSafetyPulseEnabled: boolean;
}

export interface TriageFlag {
  code:
    | 'SPOT_ELIGIBLE'
    | 'SHALLOW_METRO_INQUIRY'
    | 'RAINIER_NON_VOLCANIC'
    | 'TRIBAL_DWELLING_CHECK'
    | 'URM_STRUCTURAL_REVIEW'
    | 'IMMEDIATE_LIFE_SAFETY';
  label: string;
  detail: string;
  tone: 'red' | 'orange' | 'yellow' | 'info';
}

export interface EvaluatedSignal {
  signal: HazardSignal;
  tier: SignalSeverityTier;
  tierLabel: string;
  priorityScore: number;
  isLocalPugetSound: boolean;
  isRainierNonVolcanic: boolean;
  isImmediateLifeSafety: boolean;
  nearestMetro: string | null;
  flags: TriageFlag[];
}

const TRIAGE_STORAGE_KEY = 'cem_v8_triage_profile_settings';
const TRIAGE_CHANGE_EVENT = 'cem:triage-profile-changed';

export const DEFAULT_TRIAGE_SETTINGS: TriageProfileSettings = {
  tribalClientReview: true,
  urmDistrictReview: true,
  lifeSafetyPulseEnabled: true,
};

export function loadTriageSettings(): TriageProfileSettings {
  if (typeof window === 'undefined') return DEFAULT_TRIAGE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(TRIAGE_STORAGE_KEY);
    if (!raw) return DEFAULT_TRIAGE_SETTINGS;
    return { ...DEFAULT_TRIAGE_SETTINGS, ...(JSON.parse(raw) as Partial<TriageProfileSettings>) };
  } catch {
    return DEFAULT_TRIAGE_SETTINGS;
  }
}

export function saveTriageSettings(next: TriageProfileSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(TRIAGE_CHANGE_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useTriageSettings(): {
  settings: TriageProfileSettings;
  updateSettings: (patch: Partial<TriageProfileSettings>) => void;
} {
  const [settings, setSettings] = useState<TriageProfileSettings>(loadTriageSettings);

  useEffect(() => {
    const sync = () => setSettings(loadTriageSettings());
    window.addEventListener(TRIAGE_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(TRIAGE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const updateSettings = (patch: Partial<TriageProfileSettings>) => {
    const next = { ...loadTriageSettings(), ...patch };
    saveTriageSettings(next);
    setSettings(next);
  };

  return { settings, updateSettings };
}

const PUGET_SOUND_METROS: { name: string; lat: number; lon: number; hasHistoricUrm: boolean }[] = [
  { name: 'Seattle', lat: 47.6062, lon: -122.3321, hasHistoricUrm: true },
  { name: 'Tacoma', lat: 47.2529, lon: -122.4443, hasHistoricUrm: true },
  { name: 'Bellevue', lat: 47.6101, lon: -122.2015, hasHistoricUrm: false },
  { name: 'Everett', lat: 47.979, lon: -122.2021, hasHistoricUrm: true },
  { name: 'Olympia', lat: 47.0379, lon: -122.9007, hasHistoricUrm: true },
  { name: 'Edmonds / Shoreline', lat: 47.8107, lon: -122.3774, hasHistoricUrm: true },
  { name: 'Bremerton', lat: 47.5673, lon: -122.6326, hasHistoricUrm: true },
  { name: 'Kent / Auburn', lat: 47.3809, lon: -122.2348, hasHistoricUrm: true },
];

const MT_RAINIER_SUMMIT = { lat: 46.8523, lon: -121.7603 };

const VOLCANIC_LAHAR_PATTERN =
  /volcan|lahar|harmonic tremor|eruption|debris flow|ashfall|ash advisory|puyallup|nisqually|orting|mudflow/i;

const LIFE_SAFETY_PATTERN =
  /tsunami warning|tornado warning|flash flood emergency|evacuation|immediate life|lahar warning|extreme wind warning|civil danger/i;

const PUGET_TEXT_PATTERN =
  /seattle|tacoma|bellevue|everett|olympia|edmonds|shoreline|lynnwood|snohomish|king county|pierce county|thurston|kitsap|puget sound|bremerton|kent|auburn|98026|98020|981\d\d|984\d\d/i;

const URM_DISTRICT_PATTERN =
  /pioneer square|ballard|georgetown|downtown seattle|tacoma|olympia|everett|bellingham|port townsend|unreinforced masonry|\burm\b/i;

const TRIBAL_TEXT_PATTERN =
  /tribal|tribe|reservation|tulalip|muckleshoot|puyallup|nisqually|suquamish|swinomish|lummi|quinault|makah|snoqualmie|stillaguamish|sauk-suiattle|skokomish|chehalis|cowlitz/i;

export interface UsgsRawFeatureLike {
  id?: string;
  geometry?: { coordinates?: [number, number, number] };
  properties?: Record<string, any>;
}

export interface NwsRawFeatureLike {
  id?: string;
  properties?: Record<string, any>;
}

const PNW_BOUNDS = {
  minLat: 42,
  maxLat: 50,
  minLon: -126,
  maxLon: -116,
};

function isInsidePnwBounds(lat: number | null, lon: number | null): boolean {
  return (
    lat !== null &&
    lon !== null &&
    lat >= PNW_BOUNDS.minLat &&
    lat <= PNW_BOUNDS.maxLat &&
    lon >= PNW_BOUNDS.minLon &&
    lon <= PNW_BOUNDS.maxLon
  );
}

/**
 * Prioritizes USGS M >= 2.0 earthquakes BEFORE slicing to a display cap so busy global
 * seismic days never drop Pacific Northwest, Puget Sound, shallow urban, or high-severity quakes.
 */
export function selectPrioritizedUsgsQuakes<T extends UsgsRawFeatureLike>(
  features: T[],
  maxCount = 18
): T[] {
  const qualifying = features.filter((f) => Number(f.properties?.mag ?? 0) >= 2.0);

  const scored = qualifying.map((f) => {
    const mag = Number(f.properties?.mag ?? 0);
    const place = String(f.properties?.place || '');
    const pager = String(f.properties?.alert || '').toLowerCase();
    const coords = f.geometry?.coordinates;
    const lon = typeof coords?.[0] === 'number' ? coords[0] : null;
    const lat = typeof coords?.[1] === 'number' ? coords[1] : null;
    const depthKm = typeof coords?.[2] === 'number' ? coords[2] : null;
    const eventTime = Number(f.properties?.time ?? 0);

    const hasCoords = lat !== null && lon !== null;
    const inPnw = isInsidePnwBounds(lat, lon);
    const inPugetText = PUGET_TEXT_PATTERN.test(place);

    const distToRainier = hasCoords
      ? calculateHaversineDistanceKm(lat!, lon!, MT_RAINIER_SUMMIT.lat, MT_RAINIER_SUMMIT.lon)
      : Infinity;
    const mentionsRainier = /mount rainier|mt\.?\s*rainier|paradise,\s*wa|ashford,\s*wa/i.test(place);
    const isRainierNonVolcanic =
      (distToRainier <= 15 || mentionsRainier) &&
      !VOLCANIC_LAHAR_PATTERN.test(place) &&
      mag < 4.0;

    let nearestMetroDistKm = Infinity;
    if (hasCoords) {
      for (const hub of PUGET_SOUND_METROS) {
        const d = calculateHaversineDistanceKm(lat!, lon!, hub.lat, hub.lon);
        if (d < nearestMetroDistKm) nearestMetroDistKm = d;
      }
    }

    const nearPugetMetro = !isRainierNonVolcanic && (nearestMetroDistKm <= 35 || inPugetText);
    const inPugetJurisdiction = !isRainierNonVolcanic && (nearestMetroDistKm <= 75 || inPugetText);
    const isShallowMetro = nearPugetMetro && depthKm !== null && depthKm < 10;

    let score = 0;
    if (mag >= 5.0 || pager === 'red' || pager === 'orange') score += 500;
    else if (mag > 4.0) score += 380;
    else if (mag >= 3.6) score += 160;

    if (isShallowMetro) score += 360;
    if (inPugetJurisdiction) score += 260;
    else if (inPnw) score += isRainierNonVolcanic ? 110 : 200;

    score += mag * 10;
    return { feature: f, score, eventTime };
  });

  scored.sort((a, b) => b.score - a.score || b.eventTime - a.eventTime);
  return scored.slice(0, maxCount).map((entry) => entry.feature);
}

/**
 * Prioritizes active NWS alerts BEFORE slicing to a display cap so Extreme/Severe warnings
 * and Puget Sound / local alerts are always retained ahead of minor or distant advisories.
 */
export function selectPrioritizedNwsAlerts<T extends NwsRawFeatureLike>(
  features: T[],
  maxCount = 12
): T[] {
  const scored = features.map((f) => {
    const props = f.properties || {};
    const sev = String(props.severity || '').toLowerCase();
    const urgency = String(props.urgency || '').toLowerCase();
    const text = `${props.event || ''} ${props.headline || ''} ${props.areaDesc || ''}`;
    const eventTime = Date.parse(String(props.sent || props.effective || '')) || 0;

    let score = 0;
    if (sev === 'extreme') score += 420;
    else if (sev === 'severe') score += 310;
    else if (sev === 'moderate') score += 160;
    else score += 60;

    if (LIFE_SAFETY_PATTERN.test(text)) score += 260;
    if (PUGET_TEXT_PATTERN.test(text)) score += 220;
    if (urgency === 'immediate') score += 60;
    else if (urgency === 'expected') score += 30;

    return { feature: f, score, eventTime };
  });

  scored.sort((a, b) => b.score - a.score || b.eventTime - a.eventTime);
  return scored.slice(0, maxCount).map((entry) => entry.feature);
}

/**
 * Deduplicates incoming signals by ID and normalized source+title+minute signature
 * so cards never stack or render twice across feed refreshes.
 */
export function dedupeSignals(signals: HazardSignal[]): HazardSignal[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const unique: HazardSignal[] = [];

  for (const sig of signals) {
    if (seenIds.has(sig.id)) continue;
    const normTitle = sig.title.trim().toLowerCase().replace(/\s+/g, ' ');
    const minuteBucket = (sig.timestamp || '').slice(0, 16);
    const key = `${sig.source}::${normTitle}::${minuteBucket}`;
    if (seenKeys.has(key)) continue;
    seenIds.add(sig.id);
    seenKeys.add(key);
    unique.push(sig);
  }
  return unique;
}

/**
 * Evaluates a single signal against Cascadia EM earthquake brackets, Puget Sound shallow metro rules,
 * Mount Rainier non-volcanic guardrails, and toggleable Tribal / URM vulnerability review profiles.
 */
export function evaluateSignalTriage(
  signal: HazardSignal,
  settings: TriageProfileSettings
): EvaluatedSignal {
  const combinedText = `${signal.title} ${signal.summary} ${signal.region} ${signal.extractedLocation || ''}`;
  const hasCoords = typeof signal.lat === 'number' && typeof signal.lon === 'number';
  const mag = typeof signal.magnitude === 'number' ? signal.magnitude : null;
  const depth = typeof signal.depthKm === 'number' ? signal.depthKm : null;

  // 1. Check Mount Rainier summit / high-elevation non-volcanic guardrail
  const distToRainier = hasCoords
    ? calculateHaversineDistanceKm(signal.lat!, signal.lon!, MT_RAINIER_SUMMIT.lat, MT_RAINIER_SUMMIT.lon)
    : Infinity;
  const mentionsRainier = /mount rainier|mt\.?\s*rainier|paradise,\s*wa|ashford,\s*wa/i.test(combinedText);
  const hasVolcanicOrBasinHazard = VOLCANIC_LAHAR_PATTERN.test(combinedText);
  const isRainierNonVolcanic =
    mag !== null &&
    (distToRainier <= 15 || mentionsRainier) &&
    !hasVolcanicOrBasinHazard &&
    mag < 4.0;

  // 2. Check proximity to major Puget Sound population centers
  let nearestMetro: string | null = null;
  let nearestMetroDistKm = Infinity;
  if (hasCoords) {
    for (const hub of PUGET_SOUND_METROS) {
      const d = calculateHaversineDistanceKm(signal.lat!, signal.lon!, hub.lat, hub.lon);
      if (d < nearestMetroDistKm) {
        nearestMetroDistKm = d;
        nearestMetro = hub.name;
      }
    }
  }
  const nearMetroByCoords = nearestMetroDistKm <= 35;
  const inPugetJurisdictionByCoords = nearestMetroDistKm <= 75;
  const inPugetByText = PUGET_TEXT_PATTERN.test(combinedText);
  const isLocalPugetSound = !isRainierNonVolcanic && (inPugetJurisdictionByCoords || inPugetByText);

  // 3. Determine Full-Card Severity Tier
  let tier: SignalSeverityTier = 'NEUTRAL';
  let tierLabel = 'INFORMATIONAL';
  const flags: TriageFlag[] = [];

  if (mag !== null) {
    if (mag > 4.0) {
      tier = 'RED';
      tierLabel = `HIGH PRIORITY · RED (M${mag.toFixed(1)})`;
    } else if (mag >= 3.6) {
      tier = 'ORANGE';
      tierLabel = `ELEVATED · ORANGE (M${mag.toFixed(1)})`;
    } else if (mag >= 2.0) {
      tier = 'YELLOW';
      tierLabel = `SPOT REVIEW · YELLOW (M${mag.toFixed(1)})`;
      if (!isRainierNonVolcanic) {
        flags.push({
          code: 'SPOT_ELIGIBLE',
          label: 'Spot Report Eligible (M2.0–3.5)',
          detail: 'Within 2.0–3.5 magnitude bracket; eligible for Watch Officer Spot Report review.',
          tone: 'yellow',
        });
      }
    } else {
      tier = 'NEUTRAL';
      tierLabel = `MINOR SEISMIC (M${mag.toFixed(1)})`;
    }
  } else {
    if (signal.severity === 'CRITICAL') {
      tier = 'RED';
      tierLabel = 'HIGH PRIORITY · RED';
    } else if (signal.severity === 'WARNING') {
      tier = 'ORANGE';
      tierLabel = 'ELEVATED · ORANGE';
    } else if (signal.severity === 'ADVISORY') {
      tier = 'YELLOW';
      tierLabel = 'ADVISORY · YELLOW';
    } else {
      tier = 'NEUTRAL';
      tierLabel = 'INFORMATIONAL';
    }
  }

  // 4. Mount Rainier non-volcanic summit guardrail (prevent urban over-elevation)
  if (isRainierNonVolcanic) {
    if (tier === 'ORANGE') {
      tier = 'YELLOW';
      tierLabel = `MT. RAINIER SUMMIT · YELLOW (M${mag!.toFixed(1)})`;
    }
    flags.push({
      code: 'RAINIER_NON_VOLCANIC',
      label: 'Mt. Rainier Non-Volcanic Summit',
      detail:
        'Non-volcanic high-elevation Mount Rainier event; held at normal urban priority unless volcanic/lahar or basin impacts develop.',
      tone: 'info',
    });
  }

  // 5. Shallow (< 10 km) earthquake near major Puget Sound population centers
  const isShallowMetroQuake =
    mag !== null &&
    mag >= 2.0 &&
    depth !== null &&
    depth < 10 &&
    !isRainierNonVolcanic &&
    (nearMetroByCoords || inPugetByText);

  if (isShallowMetroQuake) {
    const hubLabel = nearestMetro && nearMetroByCoords ? nearestMetro : 'Puget Sound Metro';
    flags.push({
      code: 'SHALLOW_METRO_INQUIRY',
      label: `Shallow <10 km near ${hubLabel} — Media / Public Inquiry Review`,
      detail: `Depth ${depth.toFixed(1)} km near ${hubLabel}. Flagged for Watch Officer & Spot Report review due to immediate media and public inquiry potential even without reported damage.`,
      tone: tier === 'RED' ? 'red' : 'orange',
    });
  }

  // 6. Toggleable Tribal Client vulnerability review flag
  if (settings.tribalClientReview && !isRainierNonVolcanic) {
    const tribalRelevant =
      TRIBAL_TEXT_PATTERN.test(combinedText) ||
      (isLocalPugetSound &&
        ((mag !== null && mag >= 2.5) ||
          signal.severity === 'ADVISORY' ||
          signal.severity === 'WARNING' ||
          signal.severity === 'CRITICAL'));
    if (tribalRelevant) {
      flags.push({
        code: 'TRIBAL_DWELLING_CHECK',
        label: 'Tribal Client — Older Dwelling & Construction Check',
        detail:
          'Verify no structural, foundation, chimney, or utility impacts on older dwellings or older construction standards.',
        tone: 'yellow',
      });
    }
  }

  // 7. Toggleable Older Urban District / Unreinforced Masonry (URM) review flag
  if (settings.urmDistrictReview && !isRainierNonVolcanic) {
    const urmRelevant =
      URM_DISTRICT_PATTERN.test(combinedText) ||
      (mag !== null && mag >= 3.0 && (nearestMetroDistKm <= 45 || inPugetByText));
    if (urmRelevant) {
      flags.push({
        code: 'URM_STRUCTURAL_REVIEW',
        label: 'Older Urban District — URM Structural / Collapse-Risk Review',
        detail:
          'Flagged for unreinforced masonry (URM) district inspection and structural safety assessment.',
        tone: mag !== null && mag > 4.0 ? 'red' : 'orange',
      });
    }
  }

  // 8. Immediate life-safety pulse eligibility (strictly limited to real life-safety triggers)
  const pager = (signal.pagerAlert || '').toLowerCase();
  const isImmediateLifeSafety =
    (mag !== null && mag >= 5.0) ||
    pager === 'red' ||
    pager === 'orange' ||
    LIFE_SAFETY_PATTERN.test(combinedText);

  if (isImmediateLifeSafety) {
    flags.unshift({
      code: 'IMMEDIATE_LIFE_SAFETY',
      label: 'IMMEDIATE LIFE-SAFETY CONDITION',
      detail: 'Immediate life-safety indicator present; prioritize Watch Commander & ERT verification.',
      tone: 'red',
    });
  }

  // 9. Operational Priority Score (Local/in-jurisdiction + severity + review flags)
  const baseTierWeight = tier === 'RED' ? 400 : tier === 'ORANGE' ? 280 : tier === 'YELLOW' ? 160 : 60;
  let priorityScore = baseTierWeight;
  if (isImmediateLifeSafety) priorityScore += 300;
  if (isLocalPugetSound) priorityScore += 140;
  if (isShallowMetroQuake) priorityScore += 110;
  if (flags.some((f) => f.code === 'URM_STRUCTURAL_REVIEW')) priorityScore += 45;
  if (flags.some((f) => f.code === 'TRIBAL_DWELLING_CHECK')) priorityScore += 30;
  if (isRainierNonVolcanic) priorityScore -= 120;

  return {
    signal,
    tier,
    tierLabel,
    priorityScore,
    isLocalPugetSound,
    isRainierNonVolcanic,
    isImmediateLifeSafety,
    nearestMetro: nearMetroByCoords ? nearestMetro : null,
    flags,
  };
}

export function sortEvaluatedSignals(
  items: EvaluatedSignal[],
  mode: SignalSortMode
): EvaluatedSignal[] {
  const tierRank: Record<SignalSeverityTier, number> = { RED: 4, ORANGE: 3, YELLOW: 2, NEUTRAL: 1 };
  return [...items].sort((a, b) => {
    const timeA = new Date(a.signal.timestamp).getTime() || 0;
    const timeB = new Date(b.signal.timestamp).getTime() || 0;

    if (mode === 'NEWEST') {
      return timeB - timeA;
    }
    if (mode === 'SEVERITY') {
      const diff = tierRank[b.tier] - tierRank[a.tier];
      return diff !== 0 ? diff : timeB - timeA;
    }
    if (mode === 'LOCAL_FIRST') {
      if (a.isLocalPugetSound !== b.isLocalPugetSound) {
        return a.isLocalPugetSound ? -1 : 1;
      }
      return b.priorityScore - a.priorityScore || timeB - timeA;
    }
    // Default: Operational Priority
    return b.priorityScore - a.priorityScore || timeB - timeA;
  });
}
