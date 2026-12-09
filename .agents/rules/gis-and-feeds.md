---
trigger: glob
description: "GIS coordinate projection, NIFC wildfire query caps, active DHS HIFLD endpoints, and BroadcastChannel lifecycle rules."
globs: "**/*gis*, **/*map*, **/*feed*, **/*tsunami*, **/*wildfire*"
---

# GIS & Hazard Feed Guardrails

1. **Dual Coordinate Modes (Pacific 180° vs. Local Topographic):**
   - Wide-area Cascadia Subduction Zone / Pacific tsunami views centered on Longitude 180° must normalize GeoJSON longitudes via:
     `const toPacificLon = (lon: number) => (lon < 0 ? lon + 360 : lon);`
   - Local county/district offline topographic layers (T.REX Labs MBTiles/PMTiles) use standard Web Mercator (`-180..180`). Isolate coordinate normalization cleanly when toggling layers.
2. **NIFC Wildfire 90-Day Rolling Filter:**
   - Never query NIFC/WFIGS REST endpoints without a time bound. Always inject a 90-day UNIX epoch filter (`FireDiscoveryDateTime >= ${Date.now() - 90 * 24 * 60 * 60 * 1000}`) to prevent multi-gigabyte historical payload crashes.
3. **Active DHS HIFLD Endpoints:**
   - Never use decommissioned `hifld-geoplatform.opendata.arcgis.com` URLs. Use verified `services1.arcgis.com` FeatureServer endpoints for critical infrastructure.
4. **Interagency Field Fallback Parsing:**
   - Chain fallback keys when parsing external GeoJSON properties (e.g., `props.GISAcres || props.poly_GISAcres || props.IncidentSize || props.DailyAcres || 0`).
5. **BroadcastChannel Cleanup:**
   - Declare `new BroadcastChannel('cascadia_eoc')` strictly outside component render cycles and tear down listeners on unmount to prevent duplicate telemetry events.
6. **Dynamic FEMA Thresholds:**
   - Never hardcode FEMA Public Assistance per-capita dollar thresholds; read them from the admin-configurable fiscal-year table in SQLite/Postgres.
