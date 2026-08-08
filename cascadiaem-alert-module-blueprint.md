# CascadiaEM Alert Module: Enterprise Implementation Blueprint & System Reference Manual
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved.

This document serves as the master engineering directive, baseline system specification, and implementation blueprint for building, maintaining, auditing, and running training drills on the **Cascadia Emergency Management (CascadiaEM)** platform. 

---

## 1. Executive Summary & High-Concurrency System Architecture

In public safety and emergency management, latency is a life-safety failure. The CascadiaEM Alert Module utilizes a high-concurrency, zero-friction architecture to guarantee rapid, resilient delivery of critical incident logs, action plans, and multi-channel alerts under extreme loads [5].

### 1.1 Architectural Mandates
1.  **Zero-Friction Public Access:** Patron-facing modules operate strictly as web-based Progressive Web Applications (PWAs) [65]. This completely bypasses "App Store friction," registration delays, and the collection of user PII [6, 29]. Patrons gain instant access to localized safety maps, announcements, and push registrations by scanning dynamic, zone-based QR codes physically posted throughout the venue [6, 45, 50].
2.  **Unified Command Interface:** Responders, loggers, dispatchers, and watch commanders access a unified, responsive dashboard running on isolated, claim-based roles [40, 65, 68].
3.  **Local Development Port Sandbox:** To prevent port collisions and ensure predictable local development against the Firebase Emulator suite, the following port allocations are strictly enforced [6, 53]:
    *   **Vite Frontend Server (React/PWA):** Strictly locked to **Port 8080** [6, 53].
    *   **API Boundary Core Controller (Python):** Mapped strictly to **Port 5001** [6, 53].
    *   **Firestore Database Emulator:** Remapped to **Port 8089** (to permanently resolve port binding conflicts with Vite on Port 8080) [6, 17].
    *   **Firebase Authentication Emulator:** Bound to **Port 9099** [17].
    *   **Firebase Emulator Suite Dashboard:** Accessed locally on **Port 4000** [57, 82].
    *   **Port 5000 Prohibition:** Port 5000 is deprecated and strictly prohibited across all development and staging layers [6, 53, 78].
4.  **Production Deployment Strategy:** In production, raw port bindings are prohibited. Containers must run behind an enterprise API Gateway or reverse proxy (e.g., Nginx, Traefik) equipped with aggressive DDoS mitigation, SSL offloading (TLS 1.3), automated load balancing, and rate-limiting [6, 39].
5.  **250-Line Code File Limit:** To prevent AI token drain, logical regression, and context drift during automated development, no single React component or Python API backend file may exceed **250 lines of code** [6, 52, 71, 78]. Developers must break down complex controllers into atomic, testable, and modularized sub-components [52, 71].

---

## 2. Role-Based Access Control (RBAC) & Operational Authorization Gates

CascadiaEM implements a five-tier Role-Based Access Control (RBAC) matrix enforced via Firebase Authentication custom claims [7, 68]. This ensures clear command accountability, data integrity, and strict workflow gates for life-safety emergency broadcasts [7].

### 2.1 Enterprise Authentication & Single Sign-On (SSO)
 responders must authenticate using the agency's Identity Provider (IdP) integrated via SAML 2.0 or OIDC (e.g., Microsoft Entra ID, Okta) [7, 73]. Centralized credential life-cycle management allows immediate offboarding of responders to secure the system [7].

### 2.2 Five-Tier RBAC Matrix

| Role Tier | Identity Claim | Functional Purpose | Authorization Gates & Operational Limits |
| :--- | :--- | :--- | :--- |
| **Tier 1** | `read_only` | Public, press, and patron situational awareness. | Read-only access to published public broadcasts, evacuation maps, and general event status. Forbidden from viewing internal command logs, unit rosters, or Incident Action Plans (IAPs) [8, 40]. |
| **Tier 2** | `field_operator` | On-scene responders and tactical response units. | Updates tactical unit availability (AVAILABLE, ON-SCENE, ASSIGNED), submits field activity logs, and views active Incident Action Plans (IAPs) [17, 40]. |
| **Tier 3** | `dispatcher` | Watch Center loggers, operators, and incident creators. | Logs CAD entries, tracks unit locations, and populates initial ICS forms (e.g., ICS 201). Authorizes the drafting of alerts, which remain locked in `DRAFT_PENDING` until approved [8, 40, 41]. |
| **Tier 4** | `watch_commander` | Incident Commanders and Duty Officers. | Direct authority to approve and broadcast emergency alerts, finalize and cryptographically sign Incident Action Plans, transition operational periods, and toggle Simulation Mode [40, 68]. |
| **Tier 5** | `admin` | IT Administrators and System Configurers. | Centralized user claim management, system taxonomy modifications via dynamic dropdown config controllers, WORM log audits, and secure CCPA/GDPR compliance purges [8, 10, 40]. |

### 2.3 Operational Alert Authorization Workflow
1.  **Drafting Gate:** A Tier 3 Dispatcher authors the alert (Headline, Hazard Category, Target Zones, Protective Instructions, Urgency/Severity/Certainty) [41]. The alert is saved in the database in a `DRAFT_PENDING` state [9, 41].
2.  **Execution Gate:** A Tier 4 Watch Commander reviews the draft alert against ISO 22322 criteria [41]. Upon confirmation, the Watch Commander must provide multi-factor or biometric authentication within the UI to execute the broadcast across Web Push, In-App Banners, and Twilio SMS/Voice channels [9, 41].

### 2.4 Incident Action Plan (IAP) Cryptographic Freeze
When an Incident Action Plan (composed of FEMA ICS forms 201–206, 214) is finalized, the system freezes all associated document states [9, 44]. The server generates a SHA-256 cryptographic check block representing the finalized plan and logs this metadata directly to the immutable `/audit_logs/` collection, guaranteeing legal non-repudiation [9, 40, 69].

### 2.5 Privacy Exemption Protocol
While tactical logs are preserved permanently under Write-Once-Read-Many (WORM) standards, individual citizen subscription data is subject to modern privacy mandates (e.g., CCPA/GDPR) [10, 29]. Tier 5 Administrators hold a secure, highly audited administrative pathway to execute cryptographic phone number anonymization (soft-deleting phone indexes while preserving operational dispatch counts) [10].

---

## 3. Telecommunications & TCPA Compliance Safeguards

Outbound mobile alerting operates under strict regulatory scrutiny. All telephony integration must be architected to mitigate civil litigation risk through automated opt-in, carrier disclaimer, and instant unsubscribe execution [11, 12].

### 3.1 Web PWA (Primary) vs. Telephony SMS (Secondary)
To ensure compliance with the Telephone Consumer Protection Act (TCPA), Federal Communications Commission (FCC) guidelines, and CTIA best practices, the platform operates two segregated subscription tracks [11, 30]:
*   **Web Push Tier (Primary):** Collects zero PII [11, 29]. Generates public browser push tokens locally using VAPID key pairs [11, 29, 50]. This is the primary warning path due to its instant, carrier-free delivery [12, 37].
*   **SMS Telephony Tier (Secondary):** Requires explicit E.164 phone numbers and prior express written consent [11, 30]. This path is strictly classified as a secondary, "best-effort" supplementary alert channel due to cellular network tower congestion vulnerabilities [12, 36, 37]. Mobile carriers are legally declared non-liable for delayed or undelivered messages [12, 36].

### 3.2 Dual-Channel Opt-In Consent Workflow
To register for optional SMS alerts, subscribers must complete a multi-tier consent flow:
1.  **Web Opt-In Disclosure (Mandatory UI Checkbox):**
    > *"By checking this box and providing your phone number, you consent to receive emergency and operational text alerts from Cascadia Emergency Management via an automated SMS system. Consent is not a condition of entry or purchase. Message frequency varies based on active event conditions. Message and data rates may apply. Reply STOP to cancel or HELP for assistance. View Privacy Policy & Terms."* [32]
2.  **Double Opt-In Confirmation Dispatch:** Once submitted, the backend immediately routes a transactional validation SMS through Twilio Messaging Services [11, 33]:
    `[CascadiaEM Alert] Reply YES to confirm subscribing to Zone B alerts. Msg&data rates may apply. Reply STOP to cancel.` [33]
3.  **Inbound Keyword Opt-In:** Alternatively, a patron can text a public keyword (e.g., `JOIN EVENT2026`) to the shortcode or 10DLC number, initiating the same confirmation SMS [33].

### 3.3 Zero-Latency Opt-Out Suppression (Keyword Engine)
The Python backend (Port 5001) listens for Twilio webhooks containing inbound SMS keywords [12, 35]. The system utilizes a zero-latency keyword processing engine to manage subscriber states:

| Inbound Keyword | recognized Variations | Backend Action | Automated Outbound Response |
| :--- | :--- | :--- | :--- |
| **STOP** | STOP, END, CANCEL, UNSUBSCRIBE, QUIT [34] | Instantly sets `is_active: false` in `/telephony_subscriptions/` [34]. Drops cell number from active routing blocks [34]. Logs event to immutable audit log [35]. | `CascadiaEM: You have been unsubscribed from alerts. No further messages will be sent. Reply START to resubscribe.` [34] |
| **START** | START, UNSTOP, YES [34] | Sets `is_active: true` in `/telephony_subscriptions/`, restoring subscriber eligibility [34]. | `CascadiaEM: You have re-subscribed to emergency & event alerts. Reply STOP to cancel, HELP for info. Msg&data rates may apply.` [34] |
| **HELP** | HELP, INFO [34] | Fetches agency support metadata [34]. | `CascadiaEM Alerts: For support, contact watchcenter@cascadia-em.com or call 800-555-0199. Reply STOP to cancel. Msg&data rates apply.` [34] |

### 3.4 5-Year TCPA Compliance Audit Trail
To protect the agency from statutory class-action litigation, consent metadata (opt-in timestamps, explicit consent texts, IP hashes, and opt-out transaction logs) must be preserved in Firestore for **five (5) years** [12, 38]. Outdated subscriptions are automatically pruned upon expiry using Firestore Time-To-Live (TTL) policies [38].

---

## 4. ISO 22322 Public Alerting Standard Compliance

To minimize public cognitive load and ensure immediate public comprehension during life-safety emergencies, CascadiaEM strictly enforces the ISO 22322 public alerting message structure [13, 22].

### 4.1 The Five Public Alerting Elements
Every outbound message dispatched to the public must contain all five core elements [13, 22]:
1.  **Who (Authority):** The official issuing authority [13, 48].
2.  **What (Hazard):** Clear, non-technical definition of the hazard or threat [13, 48].
3.  **Where (Affected Zone):** Specific, localized zones or physical boundaries [13, 48].
4.  **Action (Instruction):** Explicit protective instructions (e.g., evacuate, shelter-in-place) [13, 48].
5.  **Time (Next Update):** Explicit timestamp or duration detailing when the next official update will be released [13, 48].

### 4.2 Standard ISO 22322 Compliant Template
Outbound alerts must be structured using the following synthesized template, optimized to fit within 160 characters for standard carrier SMS networks [14, 49]:
`[CascadiaEM Alert] EVACUATION ORDER - [ZONE]. A [HAZARD] has occurred near [LOCATION]. [ZONE] is ordered to evacuate immediately. Proceed calmly to [ASSEMBLY_AREA] via [ROUTE]. Next update in [TIME].` [14, 49]

*Real-World Example Output:*
`[CascadiaEM Alert] EVACUATION ORDER - ZONE B. A hazardous material spill has occurred near Gate 2. Zone B is ordered to evacuate immediately. Proceed calmly to Assembly Area Alpha via Main Exit 1. Next update in 15 mins.` [48, 49]

---

## 5. Homeland Security Exercise & Evaluation Program (HSEEP) Compliance

To train responders, validate SOP workflows, and run exercises without risking public panic or polluting permanent production incident databases, the platform includes a strict, fully isolated HSEEP Simulation Mode [15, 61, 70].

### 5.1 Simulation Mode Isolation Rules
*   **Toggle Restrictions:** Only authorized Tier 4 Watch Commanders or Tier 5 Admins can activate `SIMULATION_MODE` [40, 62].
*   **Visual Warning Headers:** Turning on Exercise Mode triggers high-visibility yellow-and-black diagonal banners across all active responder and patron screens [15, 62]:
    `*** EXERCISE / TRAINING MODE ACTIVE ***` [15, 62]
*   **Data Namespace Isolation:** During active exercises, all write operations bypass the production collections and are routed directly to the isolated `/exercise_data/` collections [15, 62, 70].
*   **WORM Audit Separation:** Audit logs generated during drills are marked with `is_exercise: true` to allow immediate filtering and prevent exercise transactions from polluting official incident records during legal discovery [15, 62, 70].
*   **Broadcast Guardrails:** To prevent false public alarms, any outbound push, UI alert, or Twilio SMS generated in simulation mode is wrapped inside the mandatory HSEEP warning block, utilizing standard newline escape characters (`\n`) for visual separation [15, 16, 63, 70]:
    ```text
    *** EXERCISE EXERCISE EXERCISE ***
    [Alert Text]
    *** EXERCISE EXERCISE EXERCISE ***
    ``` [63]

---

## 6. Complete Technical Reference Appendix

This appendix serves as the absolute technical source of truth for developers, system engineers, and automated AI agents maintaining the CascadiaEM local sandbox or deploying production environments [16].

### 6.1 Environment Variable Configuration

#### Frontend Vite PWA Environment File (`v8_frontend/.env`)
```ini
# Core routing
VITE_API_URL=http://localhost:5001/api/v1
VITE_USE_MOCKS=false

# Firebase local emulator endpoints
VITE_FIREBASE_API_KEY=AIzaSyD_fakeKeyForLocalEmulatorSuiteOnly123
VITE_FIREBASE_AUTH_DOMAIN=localhost:9099
VITE_FIREBASE_PROJECT_ID=cascadia-em-local
VITE_FIREBASE_STORAGE_BUCKET=cascadia-em-local.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=112233445566
VITE_FIREBASE_APP_ID=1:112233445566:web:abcdef1234567890

# Firestore Emulator mapped to Port 8089 to resolve Port 8080 conflicts
VITE_FIRESTORE_EMULATOR_HOST=localhost:8089

# Web Push notification parameters
VITE_VAPID_PUBLIC_KEY=BHgN9H8E_K_l9Zl7-oRzW6C6E4u1-f3b_9y8A7_V3U7C5O7_L8K_9j_P3O8=
VITE_SIMULATION_MODE_DEFAULT=false
```

#### Backend API Controller Environment File (`v8_backend/.env`)
```ini
# Process details
PORT=5001
DEPRECATED_PORT_5000_PROHIBITED=true

# Firebase Local Emulator suite bindings
FIREBASE_PROJECT_ID=cascadia-em-local
FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
FIRESTORE_EMULATOR_HOST=localhost:8089

# Twilio integration keys
TWILIO_ACCOUNT_SID=AC112233445566778899aabbccddeeff
TWILIO_AUTH_TOKEN=auth_token_secret_123456
TWILIO_MESSAGING_SERVICE_SID=MG112233445566778899aabbccddeeff

# Web Push (VAPID) security keys
VAPID_PRIVATE_KEY=3_private_vapid_key_string_for_server_signature
VAPID_SUBJECT=mailto:watchcenter@cascadia-em.com
```

### 6.2 Local Sandbox Bootstrapping Command Sequence

To start the local CascadiaEM development environment, open three separate terminal tabs and execute the following commands in order [2]:

#### Tab 1: Firebase Emulators (Database & Authentication Layer)
```bash
# Navigate to workspace root directory
cd ~/developer/CascadiaEM_v8_Active

# Boot Auth on 9099 and Firestore on non-conflicting Port 8089
firebase emulators:start --import=./firebase_export --export-on-exit --only auth,firestore
```

#### Tab 2: Python Backend API Core (Port 5001 Boundary Service)
```bash
# Navigate to backend code folder
cd ~/developer/CascadiaEM_v8_Active/v8_backend

# Activate local python virtual environment
source venv/bin/activate

# Execute the boundary Python service on Port 5001
python main.py
```

#### Tab 3: Frontend React Vite PWA (Port 8080 Dev Server)
```bash
# Navigate to frontend code folder
cd ~/developer/CascadiaEM_v8_Active/v8_frontend

# Install dependencies if required
npm install

# Run the Vite server, explicitly forcing binding to Port 8080
npm run dev -- --port 8080
```

### 6.3 Diagnostic & Port Management Unix Commands

#### 1. Scan and Inspect Active Port Bindings (8080, 5001, 8089)
```bash
# Identify any active processes deadlocking our required ports
lsof -i:8080 -i:5001 -i:8089
```

#### 2. Hard-Kill Process Bindings on Active Ports (Clear Deadlocks)
```bash
# Terminate deadlocked/zombie compilation servers or emulator processes to free up bindings
lsof -t -i:8080 -i:5001 -i:8089 | xargs kill -9
```

#### 3. Stream Live Local Firestore Emulator Debug Logs
```bash
# Continuously output database read/write actions, triggers, and security rule validations
tail -f firestore-debug.log
```

#### 4. Hard Reset & Purge Local Emulator Storage State
```bash
# Delete local export directories to resolve corrupted document configurations
rm -rf ./firebase_export

# Restart emulator suite with clean state
firebase emulators:start --clear-all
```

---

### 6.4 Data Dictionary Firestore Schema Specifications

#### `/iap_plans/{plan_id}` (Incident Action Plans)
*   **Statutory Retention:** Tier 2 (7-Year NIMS Statutory Retention) [17, 83].
*   **Data Structure:**
    *   `plan_id` (string, Required): Unique identifier, e.g., `IAP-2026-0042` [3].
    *   `incident_id` (string, Required): Links back to `/incidents/` collection [3, 17].
    *   `operational_period` (string, Required): Text description, e.g., `OP-1: 08/08 0800 to 2000`.
    *   `status` (string, Required): Current validation state (`DRAFT` | `FINAL`) [3, 17].
    *   `signed_by` (string, Optional): Full name of the certifying Watch Commander [40].
    *   `signed_at` (timestamp, Optional): Exact time of sign-off.
    *   `sha256_hash` (string, Optional): Cryptographic SHA-256 check block representing frozen fields [17, 40].
    *   `retention_tier` (string, Required): Hardcoded value of `'Tier 2'` [17, 83].
    *   `ics201` (map, Required): Incident briefing diagram URLs, initial actions, and overview [44].
    *   `ics202` (map, Required): Tactical objectives, safety guidelines, and local weather briefings [44].
    *   `ics203` (map, Required): Responder organization hierarchy map [44].
    *   `ics204` (array of maps, Required): Sector objectives, unit callsigns, and radio frequencies [44].
    *   `ics205` (map, Required): Radio frequencies, modes (analog/digital), and zone assignments [44].
    *   `ics206` (map, Required): Ambulance configurations, aid stations, and hospital trauma centers [44].
    *   `ics214` (array of maps, Required): Unit chronological activity records [44].

#### `/zones/{zone_id}` (Venue Physical Boundaries)
*   **Statutory Retention:** Tier 1 (1-Year Retention) [84].
*   **Data Structure:**
    *   `zone_id` (string, Required): Unique identifier, e.g., `ZONE-B` [3].
    *   `event_id` (string, Required): Associated event ID, e.g., `EVT-2026-01` [3].
    *   `name` (string, Required): Visual zone name, e.g., `West Tent Complex` [45].
    *   `polygon_coordinates` (array of maps, Required): Nodes defining the physical boundary. Contains:
        *   `lat` (number, Required): Latitude.
        *   `lng` (number, Required): Longitude.
    *   `qr_code_url` (string, Required): Dynamic QR destination URL, e.g., `https://app.cascadia-em.com/scan?event=EVT-2026-01&zone=ZONE-B` [45].
    *   `retention_tier` (string, Required): Hardcoded value of `'Tier 1'` [84].

#### `/subscriptions/{subscription_id}` (Web Push PWA Subscriptions)
*   **Statutory Retention:** Tier 1 (1-Year Retention). Contains strictly **zero PII** [29, 84].
*   **Data Structure:**
    *   `subscription_id` (string, Required): Auto-generated unique push identifier [3].
    *   `endpoint` (string, Required): Standard browser Push Gateway service URL [3].
    *   `keys` (map, Required): Cryptographic key bundle [3]:
        *   `p256dh` (string, Required): Elliptic Curve Diffie-Hellman public key [3].
        *   `auth` (string, Required): Authentication secret [3].
    *   `subscribed_zones` (array of strings, Required): Explicitly registered zones [3].
    *   `created_at` (timestamp, Required): Date of subscription creation.
    *   `last_active` (timestamp, Required): Used to filter dead browser push tokens.
    *   `retention_tier` (string, Required): Hardcoded value of `'Tier 1'` [84].

#### `/telephony_subscriptions/{subscription_id}` (Twilio Opt-In Registry)
*   **Statutory Retention:** Tier 2 (5-Year TCPA Compliance Audit Trail) [30, 38, 84].
*   **Data Structure:**
    *   `subscription_id` (string, Required): SHA-256 cryptographic hash of the phone number. Prevents PII leaking in index lookups [30, 34].
    *   `phone_number_encrypted` (string, Required): AES-256 encrypted phone number (stored in E.164 format) [30, 39].
    *   `phone_number_hash` (string, Required): Indexed hash of the cleartext phone number. Used for lightning-fast lookup and de-duplication [30].
    *   `subscribed_zones` (array of strings, Required): Active zone registrations [30].
    *   `is_active` (boolean, Required): Subscriber active status. Set to `false` instantly upon receiving `STOP` webhook [12, 30, 34].
    *   `consent_text` (string, Required): Exact TCPA legal disclosure text accepted by user [30].
    *   `opt_in_timestamp` (timestamp, Required): Timestamp of initial user subscription [30].
    *   `opt_out_timestamp` (timestamp, Optional): Recorded timestamp of unsubscribe action [30].
    *   `is_anonymized` (boolean, Required): Flag indicating if Tier 5 Admin has executed CCPA/GDPR cryptographic delete protocols [10, 17].
    *   `retention_tier` (string, Required): Hardcoded value of `'Tier 2'` [84].

---

### 6.5 API Endpoint Specifications & Payloads

#### 1. POST `/api/v1/alerts/cap-serialize` (OASIS CAP v1.2 XML Converter)
Converts internal broadcast payloads into standard, FEMA IPAWS-compliant CAP v1.2 XML [4, 60].

##### OpenAPI JSON Request Schema
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "CAPSerializeRequest",
  "type": "object",
  "properties": {
    "identifier": { "type": "string", "pattern": "^[a-zA-Z0-9\\-_\\.]+$" },
    "sender": { "type": "string", "format": "email" },
    "status": { "type": "string", "enum": ["Actual", "Exercise", "System", "Test", "Draft"] },
    "msgType": { "type": "string", "enum": ["Alert", "Update", "Cancel", "Ack", "Error"] },
    "scope": { "type": "string", "enum": ["Public", "Restricted", "Private"] },
    "info": {
      "type": "object",
      "properties": {
        "category": { "type": "string", "enum": ["Geo", "Met", "Safety", "Security", "Rescue", "Fire", "Health", "Env", "Transport", "Infra", "CBRNE", "Other"] },
        "event": { "type": "string" },
        "urgency": { "type": "string", "enum": ["Immediate", "Expected", "Future", "Past", "Unknown"] },
        "severity": { "type": "string", "enum": ["Extreme", "Severe", "Moderate", "Minor", "Unknown"] },
        "certainty": { "type": "string", "enum": ["Observed", "Likely", "Possible", "Unlikely", "Unknown"] },
        "headline": { "type": "string", "maxLength": 160 },
        "description": { "type": "string" },
        "instruction": { "type": "string" },
        "area": {
          "type": "object",
          "properties": {
            "areaDesc": { "type": "string" },
            "polygon": { "type": "string" }
          },
          "required": ["areaDesc", "polygon"]
        }
      },
      "required": ["category", "event", "urgency", "severity", "certainty", "headline", "description", "instruction", "area"]
    }
  },
  "required": ["identifier", "sender", "status", "msgType", "scope", "info"]
}
```

##### Conforming Response Body (200 OK XML)
*   **Content-Type:** `application/xml` [4, 61, 84]
```xml
<?xml version="1.0" encoding="UTF-8"?>
<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
  <identifier>CAS-2026-08-07-0042</identifier>
  <sender>watchcenter@cascadia-em.com</sender>
  <sent>2026-08-07T19:34:59-07:00</sent>
  <status>Actual</status>
  <msgType>Alert</msgType>
  <scope>Public</scope>
  <info>
    <category>Safety</category>
    <event>Evacuation Order</event>
    <urgency>Immediate</urgency>
    <severity>Severe</severity>
    <certainty>Observed</certainty>
    <headline>EVACUATION ORDER - ZONE B</headline>
    <description>A hazardous material spill has occurred near Gate 2. Affected regions need to evacuate immediately.</description>
    <instruction>Evacuate Zone B immediately. Proceed to Assembly Area Alpha via Main Exit 1. Do not return to tents.</instruction>
    <area>
      <areaDesc>Zone B / West Tent Complex</areaDesc>
      <polygon>47.6062,-122.3321 47.6065,-122.3315 47.6059,-122.3311 47.6062,-122.3321</polygon>
    </area>
  </info>
</alert>
```

---

#### 2. POST `/api/v1/alerts/twilio-dispatch` (Multi-Channel SMS Gateway)
Executes rapid, batch-queued telephony dispatches via Twilio Messaging Services [4, 61, 85].

##### OpenAPI JSON Request Schema
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "TwilioDispatchRequest",
  "type": "object",
  "properties": {
    "alert_id": { "type": "string" },
    "message_text": { "type": "string", "maxLength": 1600 },
    "target_zones": {
      "type": "array",
      "items": { "type": "string" }
    },
    "simulation_mode": { "type": "boolean" }
  },
  "required": ["alert_id", "message_text", "target_zones", "simulation_mode"]
}
```
*Note: If `simulation_mode` evaluates to `true`, the boundary API service automatically wraps the `message_text` with the required HSEEP header/footer using standard escape newline characters (`\n`) before pushing to the Twilio outbound queue [15, 16, 63, 70, 85].*

##### Success Response Body (200 OK JSON)
```json
{
  "success": true,
  "batch_id": "bat_66a87c1f-c98d-4952-b892-747f5cfbd0ee",
  "total_messages_queued": 1422,
  "messaging_service_sid": "MG112233445566778899aabbccddeeff",
  "timestamp": "2026-08-07T19:34:59Z"
}
```

---

### 6.6 Firestore Security Rules File (`firestore.rules`)

This production-ready ruleset enforces rigid role authorizations, blocks hard document deletions, secures the Write-Once-Read-Many (WORM) audit ledger, and prevents Dispatchers from signing off on finalized Incident Action Plans [18, 59, 69].

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Global utility validation functions
    function isAuthenticated() {
      return request.auth != null;
    }

    function getUserRole() {
      return request.auth.token.role;
    }

    function isAtLeastRole(requiredRole) {
      let roles = ['read_only', 'field_operator', 'dispatcher', 'watch_commander', 'admin'];
      let userRole = getUserRole();
      return isAuthenticated() && (userRole == requiredRole || roles.indexOf(userRole) >= roles.indexOf(requiredRole));
    }

    // Incidents Collection: Write and updates reserved for Dispatchers and higher
    match /incidents/{incidentId} {
      allow read: if isAuthenticated();
      allow create, update: if isAtLeastRole('dispatcher');
      allow delete: if false; // Hard-deletes strictly prohibited across system
    }

    // Watch Logs: Active logs edited only by active watch dispatchers
    match /watch_logs/{logId} {
      allow read: if isAtLeastRole('field_operator');
      allow create, update: if isAtLeastRole('dispatcher');
      allow delete: if false;
    }

    // Incident Action Plans: Strict commander signature authorization check
    match /iap_plans/{planId} {
      allow read: if isAtLeastRole('field_operator');
      allow create: if isAtLeastRole('dispatcher');
      allow update: if isAuthenticated() && 
                    (
                      // Tier 3 Dispatchers can modify the plan ONLY if it remains a DRAFT [40]
                      (isAtLeastRole('dispatcher') && resource.data.status == 'DRAFT' && request.resource.data.status == 'DRAFT') ||
                      // Finalizing and signing an IAP strictly requires Tier 4 Watch Commander [40]
                      (isAtLeastRole('watch_commander') && resource.data.status == 'DRAFT' && request.resource.data.status == 'FINAL')
                    );
      allow delete: if false;
    }

    // Physical Venues & Zones
    match /zones/{zoneId} {
      allow read: if isAuthenticated();
      allow create, update: if isAtLeastRole('admin');
      allow delete: if false;
    }

    // Web Push subscriptions (Anonymous Patron PWA)
    match /subscriptions/{subId} {
      allow read: if isAtLeastRole('dispatcher');
      allow create, update, delete: if true; // Fully open to allow anonymous registration/removal
    }

    // Telephony Subscriber Registry (Encrypted Phone Numbers)
    match /telephony_subscriptions/{subId} {
      allow read: if isAtLeastRole('admin'); // Restrict PII access to Tier 5 Admin [39]
      allow create: if true; // Open to accept web form double opt-ins
      allow update: if true; // Open to receive Twilio keyword webhook state-toggles
      allow delete: if false; // Suppress opt-outs via active flag toggles instead
    }

    // Write-Once-Read-Many (WORM) Legal Audit Log
    match /audit_logs/{auditId} {
      allow read: if isAtLeastRole('watch_commander');
      allow create: if isAuthenticated(); // Automatically triggered on status changes
      allow update, delete: if false; // Strict WORM enforcement: Tamper-proof logs [69]
    }

    // Low-Code Options store
    match /dropdowns/{docId} {
      allow read: if isAuthenticated();
      allow write: if isAtLeastRole('admin');
    }
  }
}
```

---

### 6.7 Low-Code Dynamic Options Service (`DropdownService.ts`)

This TypeScript service streams options in real-time to active user sessions, matching your modular design standards and strictly remaining under the 250-line component guideline [6, 46, 52].

```typescript
import { 
  getFirestore, 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  CollectionReference, 
  DocumentData 
} from 'firebase/firestore';

export interface DropdownOptions {
  id: string;
  category: string;
  options: string[];
}

export class DropdownService {
  private db = getFirestore();
  private colRef: CollectionReference<DocumentData>;

  constructor() {
    this.colRef = collection(this.db, 'dropdowns');
  }

  /**
   * Subscribes to real-time dropdown updates for a designated category.
   * @param category The dropdown identifier (e.g., "incident_severities")
   * @param callback Handles the updated string options list
   * @returns Unsubscribe function
   */
  public subscribeToOptions(
    category: string, 
    callback: (options: string[]) => void
  ): () => void {
    const docRef = doc(this.colRef, category);
    return onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as DropdownOptions;
        callback(data.options || []);
      } else {
        callback([]);
      }
    }, (error) => {
      console.error(`Error streaming option changes for ${category}:`, error);
    });
  }

  /**
   * Updates dropdown configurations in real-time. Reserved for Tier 5 (Admin) personnel.
   * @param category The dropdown identifier
   * @param options Full array of strings in target display sequence
   */
  public async updateDropdownOptions(
    category: string, 
    options: string[]
  ): Promise<void> {
    const docRef = doc(this.colRef, category);
    try {
      await setDoc(docRef, {
        id: category,
        category,
        options,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (error) {
      console.error(`Failed to execute admin update on ${category}:`, error);
      throw error;
    }
  }
}
```
