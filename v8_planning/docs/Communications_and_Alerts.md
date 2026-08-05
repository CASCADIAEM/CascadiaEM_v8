# Communications & Alerts Module (Unified)

## 1. Purpose
The Communications & Alerts Module (formerly the combination of Messaging Center and Contacts Manager) acts as the unified operational liaison point in the Emergency Operations Center (EOC). It serves to bridge the gap between static personnel data databases and dynamic ad-hoc SMS, pager, and field notifications during active incidents.

## 2. Functions
- **Unified Contact Roster:** Standard directory lookup supporting filters for roles (Admin, Responder, Volunteer, Vendor, Participant), location, and specialties.
- **CSV Data Import/Export:** Allows staging coordinators and managers to drag and drop personnel CSV rosters to seed directories in under 5 seconds.
- **Pre-Scripted Emergency Templates:** Select from standard incident templates (e.g., Evacuation Order, Active Search Alert, Weather Stand-down) for immediate broadcast.
- **Multi-Channel Dispatch:** Direct dispatch of SMS messages, simulated emergency pager warnings, and internal broadcasts.
- **Active Thread Tracker:** Monitors active SMS exchanges, response confirmations, and acknowledgement status.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** None. Can run as a standalone application for staging managers.
- **Optional Integrations:**
  - Integrates with the **EOC Dashboard** to display outgoing traffic logs.
  - Integrates with the **First Responder Portal** to sync updated responder roster info.
- **Event Bus:** Broadcasts standard messaging logs to the `ICS Core` messaging system to populate global telemetry.

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **Admin View:** Complete dashboard for importing CSVs, editing templates, and viewing full transmission logs.
- **Field Terminal View:** Simplified directory lookup and quick-template broadcast controls optimized for tablets.

## 6. Support Instructions
- **To Import Roster:** Open the CSV Import Tab, drag and drop the personnel spreadsheet, and match headers (Name, Phone, Role). Click Save.
- **To Send Emergency Alert:** Select a target group (e.g., "All Responders"), select a pre-scripted template from the dropdown, verify text, and click "Transmit Priority Alert".

## 7. Requirements
- **Data Connection:** Direct network connection (HTTP/JSON API or local WebSocket relay) to trigger real-time Twilio/SMS gateways when online.
- **Independent Run Capability:** Can run independently in local mock mode without external API access for offline staging simulations.

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI access is activated, this module passes active incident scopes to the local model to **generate context-aware message drafts** or summarize long responder chat threads into concise SITREPs for the Incident Commander.
