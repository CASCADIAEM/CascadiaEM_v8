export type WildlandDangerLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH' | 'EXTREME';

export interface WildlandDangerSpec {
  level: WildlandDangerLevel;
  label: string;
  nfdrsCode: string;
  summary: string;
  watchDeskAction: string;
  burnGuidance: string;
}

export const WILDLAND_DANGER_SPECS: Record<WildlandDangerLevel, WildlandDangerSpec> = {
  LOW: {
    level: 'LOW',
    label: 'LOW',
    nfdrsCode: 'NFDRS-1',
    summary: 'Fuels do not ignite readily from small firebrands; fires spread slowly.',
    watchDeskAction: 'Routine seasonal monitoring; standard NIFC 90-day GIS feed.',
    burnGuidance: 'Permitted burning allowed under local air quality and DNR rules.',
  },
  MODERATE: {
    level: 'MODERATE',
    label: 'MODERATE',
    nfdrsCode: 'NFDRS-2',
    summary: 'Fires can start from most accidental causes; spread is moderate in open fuels.',
    watchDeskAction: 'Monitor afternoon relative humidity and wind shifts in Watch Desk.',
    burnGuidance: 'Caution advised; follow local fire district burn permit restrictions.',
  },
  HIGH: {
    level: 'HIGH',
    label: 'HIGH',
    nfdrsCode: 'NFDRS-3',
    summary: 'All fine dead fuels ignite readily; fires spread rapidly with short-range spotting.',
    watchDeskAction: 'Verify local fire district staging readiness and Red Flag Watch status.',
    burnGuidance: 'Outdoor debris burning typically restricted; campfires in approved rings only.',
  },
  VERY_HIGH: {
    level: 'VERY_HIGH',
    label: 'VERY HIGH',
    nfdrsCode: 'NFDRS-4',
    summary: 'Fires start easily from all causes and spread very rapidly with high intensity.',
    watchDeskAction: 'Coordinate with WA DNR / county fire defense board; prep Spot Report template.',
    burnGuidance: 'Burn bans generally in effect; prohibit open flames and spark-producing equipment.',
  },
  EXTREME: {
    level: 'EXTREME',
    label: 'EXTREME',
    nfdrsCode: 'NFDRS-5',
    summary: 'Fires start quickly, burn furiously, and exhibit extreme spotting and erratic behavior.',
    watchDeskAction: 'Activate enhanced Watch posture; monitor evacuation zones and air quality.',
    burnGuidance: 'Total burn ban in effect; restrict public access to high-risk wildland corridors.',
  },
};

export const WA_FIRE_WEATHER_ZONES: string[] = [
  'Puget Sound Lowlands (WAZ654)',
  'West Slopes North Cascades (WAZ656)',
  'Olympic Peninsula / Coast (WAZ652)',
  'East Slopes Central Cascades (WAZ677)',
  'Southwest Washington Interior (WAZ660)',
];

export function getWildlandDangerSpec(level: WildlandDangerLevel): WildlandDangerSpec {
  return WILDLAND_DANGER_SPECS[level] ?? WILDLAND_DANGER_SPECS.MODERATE;
}
