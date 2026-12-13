// -------------------------------------------------------------
// Real-Time All-Hazards GIS Layer Fetchers (100% Keyless Official Feeds)
// - NWS Active Weather Alerts (with polygon & affectedZone boundary resolution)
// - U.S. Census TIGERweb County Boundaries (WA, OR, ID)
// - USGS Volcano Hazards Program (Cascades & Pacific NW)
// - NOAA National Water Prediction Service (NWPS) Flood Gauges
// -------------------------------------------------------------

export interface WeatherAlertFeature {
  id: string;
  event: string;
  severity: string;
  urgency: string;
  certainty: string;
  headline: string;
  description: string;
  instruction: string;
  areaDesc: string;
  senderName: string;
  effective: string;
  expires: string;
  alertUrl: string;
  geometry: any; // GeoJSON Polygon / MultiPolygon
}

export interface VolcanoHazardPoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  alertLevel: string;
  colorCode: string;
  observatory: string;
  region: string;
  url: string;
}

export interface FloodGaugeFeature {
  id: string;
  location: string;
  state: string;
  status: string;
  observed: string;
  units: string;
  floodStage: string;
  lat: number;
  lon: number;
  url: string;
}

export interface HazardLayerToggles {
  weatherAlerts: boolean;
  boundaries: boolean;
  usgs: boolean;
  tsunami: boolean;
  volcanoes: boolean;
  floodGauges: boolean;
  wildfire: boolean;
  radar: boolean;
  aqi: boolean;
  smoke: boolean;
  infra: boolean;
}

export const DEFAULT_HAZARD_LAYERS: HazardLayerToggles = {
  weatherAlerts: true,
  boundaries: true,
  usgs: true,
  tsunami: true,
  volcanoes: false,
  floodGauges: false,
  wildfire: true,
  radar: true,
  aqi: false,
  smoke: false,
  infra: false,
};

export const NIFC_WILDFIRE_LOOKBACK_DAYS = 90;

/**
 * Builds the NIFC/WFIGS active wildfire GeoJSON query with a mandatory
 * 90-day rolling FireDiscoveryDateTime UNIX epoch filter to prevent oversized payloads.
 */
export function buildNifcWildfireQueryUrl(nowMs: number = Date.now()): string {
  const ninetyDaysAgo = nowMs - NIFC_WILDFIRE_LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
  const whereClause = encodeURIComponent(`FireDiscoveryDateTime >= ${ninetyDaysAgo}`);
  return `https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Interagency_Perimeters_Current/FeatureServer/0/query?where=${whereClause}&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=*&f=geojson`;
}

/**
 * Active DHS HIFLD Trauma Hospitals FeatureServer endpoint (services1.arcgis.com).
 * Never use decommissioned hifld-geoplatform.opendata.arcgis.com URLs.
 */
export const DHS_HIFLD_HOSPITALS_URL =
  "https://services1.arcgis.com/Hp6G80Pky0om7QvQ/arcgis/rest/services/Hospitals_1/FeatureServer/0/query?where=TRAUMA NOT LIKE 'NOT AVAILABLE'&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=NAME,TYPE,TRAUMA,BEDS&f=geojson";

/**
 * Filters USGS GeoJSON earthquake features by minimum magnitude threshold.
 */
export function filterQuakesByMinMagnitude(quakes: any[], minMagnitude: number): any[] {
  if (!Array.isArray(quakes) || !Number.isFinite(minMagnitude) || minMagnitude <= 0) {
    return Array.isArray(quakes) ? quakes : [];
  }
  return quakes.filter((q) => {
    const mag = Number(q?.properties?.mag ?? Number.NaN);
    return Number.isFinite(mag) && mag >= minMagnitude;
  });
}

const STATE_FIPS_TO_POSTAL: Record<string, string> = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT',
  '10': 'DE', '11': 'DC', '12': 'FL', '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL',
  '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME', '24': 'MD',
  '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT', '31': 'NE',
  '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND',
  '39': 'OH', '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD',
  '47': 'TN', '48': 'TX', '49': 'UT', '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV',
  '55': 'WI', '56': 'WY', '72': 'PR',
};

/**
 * Builds the official human-readable NWS web page URL (forecast.weather.gov/showsigwx.php)
 * instead of the raw api.weather.gov GeoJSON-LD / CAP API record.
 */
export function buildNwsWebAlertUrl(props: Record<string, any> | null | undefined): string {
  if (!props) return 'https://www.weather.gov/alerts';

  const ugcList: string[] = Array.isArray(props.geocode?.UGC)
    ? props.geocode.UGC.filter((u: unknown): u is string => typeof u === 'string' && u.length >= 6)
    : [];
  const sameList: string[] = Array.isArray(props.geocode?.SAME)
    ? props.geocode.SAME.filter((s: unknown): s is string => typeof s === 'string' && s.length >= 6)
    : [];
  const zoneFromUrls = Array.isArray(props.affectedZones)
    ? props.affectedZones
        .map((url: unknown) => (typeof url === 'string' ? url.split('/').pop() || '' : ''))
        .filter((z: string) => /^[A-Z]{2}[ZC]\d{3}$/i.test(z))
    : [];

  const allZones = [...ugcList, ...zoneFromUrls];
  const warnZone =
    allZones.find((z) => /^[A-Z]{2}Z\d{3}$/i.test(z)) || allZones[0] || '';

  let warnCounty = allZones.find((z) => /^[A-Z]{2}C\d{3}$/i.test(z)) || '';
  if (!warnCounty && sameList.length > 0) {
    const same = sameList[0]; // e.g., "053061" -> state "53" (WA), county "061" -> "WAC061"
    const postal = STATE_FIPS_TO_POSTAL[same.slice(1, 3)];
    const countyNum = same.slice(3, 6);
    if (postal && /^\d{3}$/.test(countyNum)) {
      warnCounty = `${postal}C${countyNum}`;
    }
  }

  if (warnZone || warnCounty) {
    const params = new URLSearchParams();
    if (warnZone) params.set('warnzone', warnZone.toUpperCase());
    if (warnCounty) params.set('warncounty', warnCounty.toUpperCase());
    if (typeof props.event === 'string' && props.event.trim()) {
      params.set('product1', props.event.trim());
    }
    return `https://forecast.weather.gov/showsigwx.php?${params.toString()}`;
  }

  // Fallback to issuing NWS Weather Forecast Office web page if AWIPS identifier is present (e.g., NPWSEW -> /sew/)
  const awips = Array.isArray(props.parameters?.AWIPSidentifier)
    ? String(props.parameters.AWIPSidentifier[0] || '')
    : '';
  if (awips.length >= 6) {
    const wfo = awips.slice(-3).toLowerCase();
    if (/^[a-z]{3}$/.test(wfo)) {
      return `https://www.weather.gov/${wfo}/`;
    }
  }

  return 'https://www.weather.gov/alerts';
}

export function getWeatherAlertStyle(severity: string, event: string): {
  color: string;
  fillColor: string;
  fillOpacity: number;
} {
  const sev = (severity || '').toLowerCase();
  const evt = (event || '').toLowerCase();
  if (sev === 'extreme' || evt.includes('tornado') || evt.includes('tsunami warning')) {
    return { color: '#ef4444', fillColor: '#dc2626', fillOpacity: 0.28 };
  }
  if (sev === 'severe' || evt.includes('warning')) {
    return { color: '#f97316', fillColor: '#ea580c', fillOpacity: 0.24 };
  }
  if (sev === 'moderate' || evt.includes('watch') || evt.includes('advisory')) {
    return { color: '#FBBF24', fillColor: '#F59E0B', fillOpacity: 0.2 };
  }
  return { color: '#38bdf8', fillColor: '#0284c7', fillOpacity: 0.16 };
}

/**
 * Fetches live NWS active weather alerts across the Pacific Northwest & West Coast (WA, OR, ID, CA, AK).
 * Resolves official NWS zone boundary polygons when an alert is issued by forecast/county zone.
 */
export async function fetchRealtimeNwsWeatherAlerts(
  areas = 'WA,OR,ID'
): Promise<WeatherAlertFeature[]> {
  const res = await fetch(`https://api.weather.gov/alerts/active?area=${encodeURIComponent(areas)}`, {
    headers: { Accept: 'application/geo+json' },
  });
  if (!res.ok) {
    throw new Error(`NWS Alerts HTTP ${res.status}`);
  }
  const data = (await res.json()) as { features?: any[] };
  const rawFeatures = (data.features || []).slice(0, 45);

  // Collect unique NWS zone URLs for alerts that lack direct geometry (capped at 18 for speed)
  const zoneUrls = new Set<string>();
  for (const f of rawFeatures) {
    if (!f.geometry && Array.isArray(f.properties?.affectedZones)) {
      for (const url of f.properties.affectedZones.slice(0, 2)) {
        if (typeof url === 'string' && zoneUrls.size < 18) {
          zoneUrls.add(url);
        }
      }
    }
  }

  const zoneGeometryCache = new Map<string, any>();
  await Promise.allSettled(
    Array.from(zoneUrls).map(async (zoneUrl) => {
      const zRes = await fetch(zoneUrl, { headers: { Accept: 'application/geo+json' } });
      if (zRes.ok) {
        const zData = await zRes.json();
        if (zData?.geometry) {
          zoneGeometryCache.set(zoneUrl, zData.geometry);
        }
      }
    })
  );

  const results: WeatherAlertFeature[] = [];
  for (const f of rawFeatures) {
    const props = f.properties || {};
    let geom = f.geometry;
    if (!geom && Array.isArray(props.affectedZones)) {
      const matchedPolygons: any[] = [];
      for (const zUrl of props.affectedZones) {
        const zg = zoneGeometryCache.get(zUrl);
        if (zg) {
          if (zg.type === 'Polygon') matchedPolygons.push(zg.coordinates);
          else if (zg.type === 'MultiPolygon') matchedPolygons.push(...zg.coordinates);
        }
      }
      if (matchedPolygons.length > 0) {
        geom = { type: 'MultiPolygon', coordinates: matchedPolygons };
      }
    }

    if (!geom) continue;
    results.push({
      id: String(props.id || f.id || Math.random()),
      event: String(props.event || 'Weather Alert'),
      severity: String(props.severity || 'Moderate'),
      urgency: String(props.urgency || 'Expected'),
      certainty: String(props.certainty || 'Likely'),
      headline: String(props.headline || props.event || 'Active NWS Alert'),
      description: String(props.description || '').slice(0, 420),
      instruction: String(props.instruction || '').slice(0, 280),
      areaDesc: String(props.areaDesc || areas),
      senderName: String(props.senderName || 'National Weather Service'),
      effective: String(props.effective || props.sent || ''),
      expires: String(props.expires || props.ends || ''),
      alertUrl: buildNwsWebAlertUrl(props),
      geometry: geom,
    });
  }

  return results;
}

/**
 * Fetches official U.S. Census TIGERweb County Boundaries for WA (53), OR (41), and ID (16).
 */
export async function fetchPnwCountyBoundaries(): Promise<any | null> {
  const url =
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1/query?where=STATE%20IN%20('53','41','16')&outFields=NAME,STATE,GEOID&outSR=4326&f=geojson";
  const res = await fetch(url);
  if (!res.ok) return null;
  return res.json();
}

/**
 * Fetches live USGS Volcano Hazards Program monitored volcanoes in the Cascades / Pacific Northwest & Alaska.
 */
export async function fetchRealtimeUsgsVolcanoes(): Promise<VolcanoHazardPoint[]> {
  const [monitoredRes, elevatedRes] = await Promise.allSettled([
    fetch('https://volcanoes.usgs.gov/hans-public/api/volcano/getMonitoredVolcanoes'),
    fetch('https://volcanoes.usgs.gov/hans-public/api/volcano/getElevatedVolcanoes'),
  ]);

  const elevatedById = new Map<string, { alertLevel: string; colorCode: string }>();
  if (elevatedRes.status === 'fulfilled' && elevatedRes.value.ok) {
    const elevated = (await elevatedRes.value.json()) as any[];
    for (const v of elevated || []) {
      if (v?.vnum) {
        elevatedById.set(String(v.vnum), {
          alertLevel: String(v.alert_level || 'ADVISORY'),
          colorCode: String(v.color_code || 'YELLOW'),
        });
      }
    }
  }

  if (monitoredRes.status !== 'fulfilled' || !monitoredRes.value.ok) {
    return [];
  }

  const all = (await monitoredRes.value.json()) as any[];
  return (all || [])
    .filter((v) => {
      const lat = Number(v?.latitude);
      const lon = Number(v?.longitude);
      return Number.isFinite(lat) && Number.isFinite(lon) && lat >= 38 && lat <= 66 && lon <= -114;
    })
    .slice(0, 60)
    .map((v) => {
      const vnum = String(v.vnum || v.volcano_name);
      const elev = elevatedById.get(vnum);
      return {
        id: vnum,
        name: String(v.volcano_name || 'USGS Monitored Volcano'),
        lat: Number(v.latitude),
        lon: Number(v.longitude),
        alertLevel: elev?.alertLevel || 'NORMAL',
        colorCode: elev?.colorCode || 'GREEN',
        observatory: String(v.obs_fullname || v.obs_abbr || 'USGS Volcano Observatory'),
        region: String(v.region || 'Cascades / Pacific'),
        url: `https://www.usgs.gov/volcanoes/${encodeURIComponent(
          String(v.volcano_name || '').toLowerCase().replaceAll(' ', '-')
        )}`,
      };
    });
}

/**
 * Fetches live NOAA National Water Prediction Service (NWPS) river flood gauges in Action/Flood stage.
 */
export async function fetchRealtimeFloodGauges(): Promise<FloodGaugeFeature[]> {
  const url =
    "https://mapservices.weather.noaa.gov/eventdriven/rest/services/water/ahps_riv_gauges/MapServer/0/query?where=status%20IN%20('action','minor','moderate','major')&geometry=-128,40,-110,50&geometryType=esriGeometryEnvelope&inSR=4326&outFields=gaugelid,location,state,status,observed,units,flood,url&f=geojson";
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: any[] };
  return (data.features || [])
    .filter((f) => f?.geometry?.coordinates?.length >= 2)
    .slice(0, 50)
    .map((f) => {
      const p = f.properties || {};
      return {
        id: String(p.gaugelid || Math.random()),
        location: String(p.location || p.gaugelid || 'River Gauge'),
        state: String(p.state || ''),
        status: String(p.status || 'action').toUpperCase(),
        observed: String(p.observed ?? 'N/A'),
        units: String(p.units || 'ft'),
        floodStage: String(p.flood ?? 'N/A'),
        lat: Number(f.geometry.coordinates[1]),
        lon: Number(f.geometry.coordinates[0]),
        url: String(p.url || 'https://water.noaa.gov/'),
      };
    });
}
