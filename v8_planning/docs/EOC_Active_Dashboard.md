# EOC Active Dashboard Module

## 1. Purpose
The EOC Active Dashboard Module provides a real-time operational summary of active operations, showing active incidents, field responder readiness counts, environmental alerts, and logistical status feeds at a glance.

## 2. Functions
- **SITREP Summary Cards:** Real-time statistics counters (e.g., Active Incidents, Total Dispatched Responders, Critical Alerts).
- **Incident Summary Table:** Live list of unresolved emergencies, showing priority tags and assigned safety branches.
- **Dynamic Weather Hazards Feed:** Pulls meteorological telemetry (wind speeds, AQI, wildfire activity) to display active site hazards.
- **NIMS Resource Counter:** Live breakdown of active versus staging personnel counts.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** Local data streams or APIs to populate widgets.
- **Integrates with:**
  - **Dispatch Console** (pulls active incidents list).
  - **Field Safety Portal** (pulls live responder counts).
  - **Weather Hazards Module** (pulls active weather alerts).

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **Command Wall View:** Designed as a large dashboard display for continuous monitoring in EOC environments.
- **Operations Tablet View:** Responsive card layout tailored for supervisors visiting field staging points.

## 6. Support Instructions
- **Monitor Alert Levels:** Check the visual "Critical Alert" ribbon at the top of the dashboard. Alert ribbons shift from green (normal) to orange (warning) to red (emergency) based on the severity of active dispatches.

## 7. Requirements
- **Data Connection:** Requires connection to the central EOC server instance or WebSocket broadcast interface to show live statistics updates.

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI is active, the dashboard compiles all active incidents, resources, and meteorological hazards, feeding them to the local model to **auto-generate an hourly executive briefing SITREP** for the Incident Commander.
