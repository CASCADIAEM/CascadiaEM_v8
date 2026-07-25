export interface TacticalUnit {
  id: string;
  name: string;
  type: string;
  members: string[];
  status: 'ACTIVE' | 'STANDBY' | 'DEMOBILIZED';
  targetId: string;
  timeArrivedScene?: string | null;
  timeAvailable?: string | null;
}

export interface Incident {
  id: string;
  label: string;
  lat: number;
  lng: number;
  icon?: string;
  nature?: 'medical' | 'security' | 'safety' | 'fire' | 'general' | '';
  is911Required?: boolean;
  unitsAssigned?: string[];
  timestamp?: string;
  priority?: 'routine' | 'priority' | 'life-safety' | '911';
  description?: string;
  division?: string;
  incidentType?: string;
  serialId?: string;
  incidentTitle?: string;
  presentAgencies?: string[];
  masterEventId?: string;
  masterEventName?: string;
}

export interface MasterEvent {
  id: string;
  name: string;
}

export interface LandmarkPreset {
  id: string;
  label: string;
  lat: number;
  lng: number;
}
