# Dispatch Console Module

## 1. Purpose
The Dispatch Console Module is a NIMS-compliant tactical coordination system. It is used by EOC dispatchers to monitor incoming distress alerts (SOS), triage 911 calls, assign active field units, and log responder event telemetry.

## 2. Functions
- **SOS Triage Queue:** Real-time flashing dashboard displaying incoming emergencies with source logs (e.g., Participant Mayday, Medical).
- **Incident Logger:** Form-based inputs for dispatchers to log call notes, select incident types (ICS categories), and set priority tiers.
- **Unit Dispatch Controller:** Drag-and-drop or select drop-downs to deploy assembled responder teams (EMTs, Security, Rescue) to active incidents.
- **Audible Emergency Alerts:** Multi-tone alarm sweeps triggering on critical dispatch events to capture operator attention.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** Assembled teams from the **Teams Manager** to assign units.
- **Integrates with:**
  - **Field Safety Portal** (receives direct SOS payloads).
  - **Tactical Map** (plots active incidents and routes dispatches).
  - **Command Matrix** (populates live ICS activity logs).

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **Dispatcher View:** Split-pane console (Left Sidebar for Queues, Center for logs/dispatches, Right for telemetry).
- **Standalone Terminal:** Compact dispatch display suitable for mobile command posts or satellite terminals.

## 6. Support Instructions
- **Triage Incident:** Click an active SOS row in the queue. Review incoming details.
- **Deploy Team:** Under "Assign Responders", select an available team from the dropdown, add notes, and click "Dispatch Team".
- **Close Incident:** Once resolved, enter dispatch notes, select "CLOSED / RESOLVED", and save.

## 7. Requirements
- **Data Connection:** Direct local server connection or WebSocket link to receive instant alerts from field portals.
- **Module Dependency:** Requires the **Teams Manager** module to populate dispatchable units.

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI is active, the dispatch console can automatically analyze incident logs to suggest the appropriate ICS resource types (e.g., Type 1 vs Type 3 EMT unit) based on the reported emergency notes.
