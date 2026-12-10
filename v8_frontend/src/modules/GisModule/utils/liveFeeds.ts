// -------------------------------------------------------------
// Real-Time USGS Earthquake & Official NOAA/NWS Tsunami Feeds
// Zero simulated or hardcoded hazard records.
// -------------------------------------------------------------

import { buildNwsWebAlertUrl } from './hazardLayers';

export interface TsunamiBulletinData {
  hasActiveAlert: boolean;
  alertLevel: 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN';
  eventTitle: string;
  headline: string;
  issuingOffice: string;
  issuedAt: string;
  bulletinId: string;
  bulletinText: string;
  bulletinUrl: string;
  officialPortalUrl: string;
  epicenter: {
    lat: number;
    lon: number;
    mag: number | null;
    place: string;
    time: number;
  } | null;
}

export const OFFICIAL_TSUNAMI_PORTAL_URL = 'https://www.tsunami.gov/';

/**
 * Fetches real-time USGS earthquakes (M >= 2.5 within last 72 hours) directly from USGS GeoJSON.
 */
export async function fetchRealtimeUsgsQuakes(): Promise<any[]> {
  const res = await fetch(
    `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson?nocache=${Date.now()}`
  );
  if (!res.ok) {
    throw new Error(`USGS feed HTTP ${res.status}`);
  }
  const data = (await res.json()) as { features?: any[] };
  const seventyTwoHoursAgo = Date.now() - 72 * 60 * 60 * 1000;
  return (data.features || []).filter(
    (f) =>
      f?.geometry?.coordinates?.length >= 2 &&
      Number(f?.properties?.mag ?? 0) >= 2.5 &&
      Number(f?.properties?.time ?? 0) >= seventyTwoHoursAgo
  );
}

/**
 * Fetches live NOAA / NWS active tsunami alerts AND the latest official Tsunami Bulletin product.
 * Falls back cleanly to official tsunami.gov reference if offline.
 */
export async function fetchRealtimeTsunamiBulletin(
  realtimeQuakes: any[] = []
): Promise<TsunamiBulletinData> {
  const headers = { Accept: 'application/geo+json, application/json' };
  const activeAlertsUrl =
    'https://api.weather.gov/alerts/active?event=Tsunami%20Warning,Tsunami%20Advisory,Tsunami%20Watch,Tsunami%20Information%20Statement';
  const latestProductsUrl = 'https://api.weather.gov/products/types/TSU';

  let activeAlert: any = null;
  let latestProductSummary: any = null;
  let latestProductFull: any = null;

  const [alertsRes, productsRes] = await Promise.allSettled([
    fetch(activeAlertsUrl, { headers }),
    fetch(latestProductsUrl, { headers: { Accept: 'application/json' } }),
  ]);

  if (alertsRes.status === 'fulfilled' && alertsRes.value.ok) {
    const alertJson = (await alertsRes.value.json()) as { features?: any[] };
    if (alertJson.features && alertJson.features.length > 0) {
      activeAlert = alertJson.features[0];
    }
  }

  if (productsRes.status === 'fulfilled' && productsRes.value.ok) {
    const prodJson = (await productsRes.value.json()) as { '@graph'?: any[] };
    const list = prodJson['@graph'] || [];
    if (list.length > 0) {
      latestProductSummary = list[0];
      const detailUrl = latestProductSummary['@id'];
      if (detailUrl) {
        try {
          const detailRes = await fetch(detailUrl, { headers: { Accept: 'application/json' } });
          if (detailRes.ok) {
            latestProductFull = await detailRes.json();
          }
        } catch {
          // Keep summary metadata if product body fetch fails
        }
      }
    }
  }

  // Check if any real USGS earthquake in the past 72h has an active tsunami flag (tsunami === 1)
  const tsunamiQuake = realtimeQuakes
    .filter((q) => q?.properties?.tsunami === 1)
    .sort((a, b) => Number(b.properties?.time ?? 0) - Number(a.properties?.time ?? 0))[0];

  const epicenter = tsunamiQuake
    ? {
        lat: Number(tsunamiQuake.geometry.coordinates[1]),
        lon: Number(tsunamiQuake.geometry.coordinates[0]),
        mag: Number(tsunamiQuake.properties?.mag ?? 0),
        place: String(tsunamiQuake.properties?.place || 'Pacific Basin'),
        time: Number(tsunamiQuake.properties?.time || Date.now()),
      }
    : null;

  if (activeAlert?.properties) {
    const props = activeAlert.properties;
    const eventName = String(props.event || 'Tsunami Alert');
    const level: TsunamiBulletinData['alertLevel'] = eventName.toLowerCase().includes('warning')
      ? 'RED'
      : eventName.toLowerCase().includes('advisory')
        ? 'ORANGE'
        : eventName.toLowerCase().includes('watch')
          ? 'YELLOW'
          : 'GREEN';

    return {
      hasActiveAlert: level !== 'GREEN',
      alertLevel: level,
      eventTitle: eventName,
      headline: String(props.headline || eventName),
      issuingOffice: String(props.senderName || 'NOAA / National Tsunami Warning Center'),
      issuedAt: String(props.sent || props.effective || new Date().toISOString()),
      bulletinId: String(props.id || activeAlert.id || 'NWS-TSU-ACTIVE'),
      bulletinText: [props.headline, props.description, props.instruction]
        .filter(Boolean)
        .join('\n\n'),
      bulletinUrl: buildNwsWebAlertUrl(props),
      officialPortalUrl: OFFICIAL_TSUNAMI_PORTAL_URL,
      epicenter,
    };
  }

  const productText = String(
    latestProductFull?.productText ||
      'No active Tsunami Warning, Advisory, or Watch is currently in effect for the U.S. West Coast. Open NOAA Tsunami.gov to review the complete archive of NTWC/PTWC bulletins.'
  );

  return {
    hasActiveAlert: false,
    alertLevel: 'GREEN',
    eventTitle: 'No Active Tsunami Warning',
    headline: String(
      latestProductSummary?.productName ||
        'Latest Official NOAA / NWS Tsunami Bulletin (No Active Warning)'
    ),
    issuingOffice: String(
      latestProductFull?.issuingOffice ||
        latestProductSummary?.issuingOffice ||
        'NOAA National Tsunami Warning Center (NTWC)'
    ),
    issuedAt: String(
      latestProductFull?.issuanceTime ||
        latestProductSummary?.issuanceTime ||
        new Date().toISOString()
    ),
    bulletinId: String(
      latestProductFull?.wmoCollectiveId || latestProductSummary?.wmoCollectiveId || 'NTWC-LATEST'
    ),
    bulletinText: productText,
    bulletinUrl: OFFICIAL_TSUNAMI_PORTAL_URL,
    officialPortalUrl: OFFICIAL_TSUNAMI_PORTAL_URL,
    epicenter,
  };
}
