# Field Safety & Portal Modules (Unified)

## 1. Purpose
The Field Safety Portal (formerly the Canoe Landing Safety Portal) is a highly optimized, mobile-first suite providing zero-friction coordination interfaces for field participants, event safety volunteers, and responders. It acts as the primary safety lifeline between personnel in the field and the central EOC.

## 2. Functions
- **Role Isolation Access:** Separate entry routes for Participants, Support Volunteers, Responders, and Vendors via role-specific QR codes.
- **Unified Liability Onboarding (ULA):** Legal gatekeeper screen requiring disclaimer acceptance prior to system usage.
- **Participant Safety Tools:** Instant distress triggers (Mayday/Overboard, Medical, Mechanical) and receive-only broadcast banners.
- **Support Volunteer check-in:** Interface for logging staging arrival/departures.
- **Event Responder Console:** Dashboard for EMTs, water rescue, and security to accept dispatches and submit call disposition notes.
- **Dynamic Expiring Tokens:** Participant QR codes expire automatically after 5 days.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** `EOC_MODULE_REGISTRY` mapping to initialize standalone routes.
- **Integrates with:** 
  - **Dispatch Console** (sends distress alerts directly to the dispatch dispatching queue).
  - **Tactical Map** (relays GPS telemetry for distress pin drops).
- **Communication Bus:** Syncs real-time events over a centralized `DataBus` using WebSockets/SSE.

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **Mobile View (Default):** Extremely lightweight layout designed for mobile web browsers, bypassing all complex EOC layouts.
- **Desktop/Tablet View:** IC Dashboard displaying live personnel counts and branch mappings.

## 6. Support Instructions
- **QR Access:** Distribute role-specific QR codes (Participant, Volunteer, Responder).
- **Audio Check:** Ensure users tap "Allow Audio" when prompted to guarantee emergency alerts bypass system silence.
- **GPS Sharing:** Prompt users to accept location access to feed active position logs to the EOC Tactical Map.

## 7. Requirements
- **Data Connection:** Requires standard cellular data, local Starlink Wi-Fi network, or FirstNet deployable connection.
- **Dependency:** Must be integrated with the Dispatch Console to handle and dismiss active SOS distress events.

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI is active, incident descriptions submitted via responder notes are parsed to automatically extract NIMS-compliant casualty details, resource constraints, and severity flags.
