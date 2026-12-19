export type TsunamiAlertLevel = 'INFORMATION' | 'WATCH' | 'ADVISORY' | 'WARNING';

export interface TsunamiCoastalZone {
  id: string;
  name: string;
  region: 'Outer Coast' | 'Strait of Juan de Fuca' | 'Puget Sound';
  cszArrivalMinutesMin: number;
  cszArrivalMinutesMax: number;
  evacuationGuidance: string;
}

export const CASCADIA_TSUNAMI_ZONES: TsunamiCoastalZone[] = [
  {
    id: 'neah-bay',
    name: 'Neah Bay / Makah Reservation',
    region: 'Outer Coast',
    cszArrivalMinutesMin: 15,
    cszArrivalMinutesMax: 25,
    evacuationGuidance: 'Immediate natural-warning evacuation to high ground (> 100 ft) upon strong shaking.',
  },
  {
    id: 'westport',
    name: 'Westport / Grays Harbor',
    region: 'Outer Coast',
    cszArrivalMinutesMin: 20,
    cszArrivalMinutesMax: 30,
    evacuationGuidance: 'Move immediately to vertical evacuation structures or inland high ground.',
  },
  {
    id: 'port-angeles',
    name: 'Port Angeles / Ediz Hook',
    region: 'Strait of Juan de Fuca',
    cszArrivalMinutesMin: 60,
    cszArrivalMinutesMax: 75,
    evacuationGuidance: 'Clear Ediz Hook and waterfront immediately; expect strong harbor currents.',
  },
  {
    id: 'edmonds',
    name: 'Edmonds Waterfront & Ferry Terminal',
    region: 'Puget Sound',
    cszArrivalMinutesMin: 120,
    cszArrivalMinutesMax: 140,
    evacuationGuidance: 'Evacuate ferry terminal, marina, and rail corridor east of SR 104 / uphill.',
  },
  {
    id: 'seattle',
    name: 'Seattle Elliott Bay & Harbor Island',
    region: 'Puget Sound',
    cszArrivalMinutesMin: 135,
    cszArrivalMinutesMax: 155,
    evacuationGuidance: 'Clear waterfront piers, Duwamish Waterway, and Harbor Island; monitor strong surges.',
  },
  {
    id: 'tacoma',
    name: 'Tacoma Commencement Bay & Port',
    region: 'Puget Sound',
    cszArrivalMinutesMin: 150,
    cszArrivalMinutesMax: 170,
    evacuationGuidance: 'Evacuate Port tideflats and Ruston Way; expect prolonged dangerous currents.',
  },
];

export const TSUNAMI_ALERT_GUIDANCE: Record<
  TsunamiAlertLevel,
  { label: string; summary: string; action: string }
> = {
  INFORMATION: {
    label: 'INFORMATION STATEMENT',
    summary: 'No tsunami threat to Washington coastal or Puget Sound waters.',
    action: 'Maintain routine Watch Desk monitoring; no protective action required.',
  },
  WATCH: {
    label: 'TSUNAMI WATCH',
    summary: 'Distant or regional seismic event under evaluation by NTWC.',
    action: 'Alert coastal liaisons, review inundation zones, and prepare public messaging.',
  },
  ADVISORY: {
    label: 'TSUNAMI ADVISORY',
    summary: 'Strong currents and waves dangerous to those in or very near water.',
    action: 'Close beaches, harbors, and marinas; keep vessels and personnel out of waterways.',
  },
  WARNING: {
    label: 'TSUNAMI WARNING',
    summary: 'Widespread dangerous coastal flooding and powerful currents expected.',
    action: 'Activate immediate evacuation of mapped inundation zones to high ground.',
  },
};

export function getTsunamiZoneById(id: string): TsunamiCoastalZone {
  return CASCADIA_TSUNAMI_ZONES.find((z) => z.id === id) ?? CASCADIA_TSUNAMI_ZONES[3];
}

export function formatArrivalWindow(zone: TsunamiCoastalZone): string {
  return `${zone.cszArrivalMinutesMin}–${zone.cszArrivalMinutesMax} min post-CSZ M9.0`;
}
