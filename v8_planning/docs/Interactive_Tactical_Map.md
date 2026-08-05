# Interactive Tactical Map Module

## 1. Purpose
The Interactive Tactical Map Module provides a unified Geographic Information System (GIS) interface. It displays live incident sites, active responder locations, logistical facilities, and hazard zones, giving Incident Command complete situational awareness.

## 2. Functions
- **Leaflet GIS Base:** Real-time map plotting with support for custom topography layers, satellite views, and offline map tiles.
- **Double-Click Pin Drops:** Allows dispatchers to double-click anywhere on the map to immediately log a new geographic incident.
- **Active Team Tracking:** Displays live position markers for EMTs, Security, and Rescue Teams with color-coded operational states.
- **Geofence Hazard Layers:** Visual overlays showing active wildfire boundaries, severe weather zones, and restricted landing branches.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** Leaflet JS library and a tile provider (or local cache).
- **Integrates with:**
  - **Dispatch Console** (receives geographic dispatch details).
  - **Logistics Facilities** (plots staging points, medical centers, and support hubs).
  - **Field Safety Portal** (plots GPS telemetry shared by field users).

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **EOC Command View:** Ultra-wide layout suited for EOC projector displays and wall screens.
- **Mobile GIS View:** Light touch-friendly overlay suited for tablets or mobile devices mounted on vehicles/vessels.

## 6. Support Instructions
- **Add Incident Pin:** Locate the coordinate, double-click the map, fill in the incident title in the pop-up modal, and click log.
- **View Unit Status:** Hover over or tap any active team pin to see their status, crew size, and current task assignment.

## 7. Requirements
- **Data Connection:** Requires an active internet connection to download map tiles, OR a configured local tile server (OpenStreetMap tiles cached locally for off-grid operations).

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI is active, it processes spatial coordinates and geofences to warn dispatchers if dispatched units are routing through active environmental hazards.
