# EOC System Support Instructions

This document provides system-wide operational support, troubleshooting protocols, and deployment guides for Cascadia Emergency Management, LLC software applications.

---

## 1. Zero-Friction Field Deployment (QR Access System)
To set up field users without requiring dashboard training or credential management, Incident Command must generate and distribute the appropriate direct URLs or QR Codes.

### Role Endpoint Mapping
1.  **Participant Portal (5-Day Pass):**
    *   *URL:* `http://<server-ip>:8083/?module=canoe-landing&role=participant`
    *   *Instructions:* Print this QR code on staging clipboards. When scanned, it opens the simplified safety interface for logging branch arrivals and triggering SOS alerts.
2.  **Support Volunteer Portal:**
    *   *URL:* `http://<server-ip>:8083/?module=canoe-landing&role=volunteer`
    *   *Instructions:* For beach coordinators and parking logs.
3.  **Event Responder Portal:**
    *   *URL:* `http://<server-ip>:8083/?module=canoe-landing&role=responder`
    *   *Instructions:* For EMTs, private security, and water safety captains.

---

## 2. Mobile Browser Settings & Troubleshooting

### Critical Web Audio Activation (Alert Sweeps)
To ensure high-priority SOS alert tones play audibly through phone speakers even when the device screen dims:
1.  **Initial Interaction:** Users **must** tap the checkbox to accept the legal disclaimer when first entering the portal. This initial tap grants the browser permission to initiate the Web Audio context.
2.  **Safari (iOS) Settings:**
    *   Go to *Settings -> Safari*.
    *   Ensure *Auto-Play Videos* is allowed, and *Mute on Ring Switch* is bypassed if using the safety app.
3.  **Chrome (Android) Settings:**
    *   Tap the lock icon in the URL bar.
    *   Go to *Site Settings -> Sound* and change it to *Allow*.

### GPS Telemetry Sharing
To ensure distress pins display correctly on the EOC Tactical Map:
1.  When prompted by the browser on entry, tap **"Allow Location Sharing"** (choose *"While Using App"*).
2.  If blocked accidentally:
    *   **iOS:** Go to *Settings -> Privacy -> Location Services -> Safari* and select *"While Using App"*.
    *   **Android:** Go to *Settings -> Apps -> Chrome -> Permissions -> Location* and select *"Allow"*.

---

## 3. Offline Operations Protocol
If cellular networks go down during field operations, the application supports offline continuity:
*   **Static Reference Databases:** All hospital numbers, air asset frequencies, and radio channels in the **Resource Center** are cached locally.
*   **Local Leaflet Tiles:** If offline map tiles are pre-loaded on the server, the **Tactical Map** will render local coordinates without internet access.
*   **Manual Log Entries:** Incident Action Plans can be edited and saved to local storage, then exported/synced once network connectivity is restored.

---

## 4. AI Interoperability Activation
When connecting local LLMs (e.g., LM Studio, Ollama) to the application:
1.  Ensure the local server is running on the default local port (`http://localhost:1234` or `11434`).
2.  Toggle **"AI Integration"** to active under App Settings.
3.  The system will automatically query the local endpoint to assist with log summaries, IAP compliance checks, and emergency messaging templates.
