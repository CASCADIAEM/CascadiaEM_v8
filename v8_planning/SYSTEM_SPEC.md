# CascadiaEM v8 - System Architecture & Functional Specifications Directive

**System Title:** Cascadia Emergency Management System (v8 Active)  
**File Version:** 1.0.0  
**Effective Date:** August 1, 2026  
**Last Updated:** 2026-08-01 15:50:37 PST  
**Primary Entity:** Cascadia Emergency Management Operational Support Service, LLC  

---

## 📜 Revision & Version History Log

| Version | Date & Time (PST) | Author / System | Summary of Architectural Changes |
| :--- | :--- | :--- | :--- |
| **1.0.0** | 2026-08-01 15:50 | Antigravity AI & User | Initial release of System Architecture & Functional Specifications Directive |

---

## 1. Ownership, Copyright & Legal Notice

* **Owner & Operator:** Cascadia Emergency Management Operational Support Service, LLC  
* **HQ Location:** Snohomish County, WA 98026  
* **Official Contact:** (206) 786-5300 | [www.cascadia-em.com](http://www.cascadia-em.com) | `cascadiaem@gmail.com`  
* **Copyright Notice:** © 2026 Cascadia Emergency Management Operational Support Service, LLC. All rights reserved. Proprietary software for mission-critical emergency management support.

---

## 2. Infrastructure, Server Boundaries & Connectivity

### A. Port Assignment Rules
* **Active Frontend Stack (`v8_frontend/`):** React + Vite + TypeScript, locked exclusively to **Port `8080`**.
* **Active Backend Stack (`v8_backend/`):** Python API Engine, locked exclusively to **Port `5001`**.
* **Prohibited Port:** Port `5000` is strictly deprecated and forbidden.

### B. Server Connections & Offline-First Policy
* **Firebase Local Emulator Suite Mandatory:** All Firestore operations, Auth flows, and Cloud Functions run strictly on local emulators (`localhost`).
* **Zero Live Cloud Billing:** Absolute prohibition on initiating live calls to Vertex AI, Cloud Storage, or external billable APIs.
* **Offline Resiliency:** App must remain fully functional during loss of internet connection using local IndexedDB persistent caching (`Firebase.ts`).

---

## 3. Multi-Client Tenant Architecture & Authentication

* **Multi-Client Isolation (`activeClientId`):**
  - App supports multiple client organizations (agencies, event hosts, emergency districts).
  - All data queries and UI states are explicitly scoped to `activeClientId`.
* **Auth & Sign-Out Security:**
  - Standard Sign-In and explicit **Sign-Out** functionality required.
  - Sign-Out triggers a 3-step security purge (Firebase Auth reset, local state purge, cache wipe) preventing cross-client data leaks.

---

## 4. Module Registry & Topology

### Registered Core Modules
1. **Mission Setup & Command** (`mission_setup_schema.csv`)
2. **Tactical Teams & Matrix** (`tactical_teams_schema.csv`, `tactical_matrix_schema.csv`)
3. **Contact Manager** (`contact_manager_schema.csv`)
4. **Logistics & Facilities** (`logistics_facilities_schema.csv`)
5. **Resources Manager** (`resources_manager_schema.csv`)
6. **Messaging Center** (`messaging_center_schema.csv`)
7. **Weather & Hazards** (`weather_hazards_schema.csv`)
8. **App Settings & Customizations** (`app_settings_schema.csv`)

### Interconnection Topology
* Modules communicate asynchronously via [`DataBus.ts`](file:///Users/michaelfeatnehough/developer/CascadiaEM_v8_Active/v8_frontend/src/services/DataBus.ts).
* Dynamic schema loading governed by [`SchemaService.ts`](file:///Users/michaelfeatnehough/developer/CascadiaEM_v8_Active/v8_frontend/src/services/SchemaService.ts).
* Zero monolithic cross-imports: modules remain decoupled and modular.

---

## 5. Device Portability & Responsiveness

* **Multi-Device Target:** High-density Desktop Command Displays, Tablet Emergency Field Units, Touch-optimized Mobile Devices.
* **Touch Target Standard:** Minimum `48px x 48px` touch targets for critical UI controls.
* **Maximum File Length Constraint:** No single component or route controller shall exceed **250 lines of code (LOC)**.

---

## 6. Pairing with DESIGN.md

This specification document functions as the **Functional Ground Truth** paired directly with [`DESIGN.md`](file:///Users/michaelfeatnehough/developer/CascadiaEM_v8_Active/DESIGN.md) (the Visual Ground Truth). All future code updates must conform to both documents simultaneously.
