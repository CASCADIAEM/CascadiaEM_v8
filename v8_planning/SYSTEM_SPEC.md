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
| **1.0.1** | 2026-08-01 16:43 | Antigravity AI & User | Added `EVENT` status unit classification rule for Event Management client differentiation |
| **1.0.2** | 2026-08-01 16:55 | Antigravity AI & User | Enforced 8-character max limit for Tactical Unit callsigns (e.g., `SECURITY`) |
| **1.0.3** | 2026-08-01 17:05 | Antigravity AI & User | Locked in `TacticalUnitButton` as a standard reusable component library element |
| **1.0.4** | 2026-08-01 20:32 | Antigravity AI & User | Documented Production Readiness & Seamless Firebase Environment Switch Policy |
| **1.0.5** | 2026-08-01 20:37 | Antigravity AI & User | Mandated strict FEMA NIMS/ICS terminology & operational standards; prohibited fictitious AI titles |
| **1.0.6** | 2026-08-01 20:49 | Antigravity AI & User | Documented Inter-Tribal Mutual Aid & Deployable Tribal Resource Protocol (Muckleshoot / Tribal Emergency Assets) |
| **1.0.7** | 2026-08-01 20:52 | Antigravity AI & User | Documented NIFOG Radio Comms Plan (VHF/UHF/700-800MHz/SHARES HF) & Off-Grid Meshtastic/Meshcore Protocol |
| **1.0.8** | 2026-08-01 20:54 | Antigravity AI & User | Documented Natural Resources, Environmental Protection (WDFW/WSDOT/EPA/Ecology/USACE/WSDA) Protocol |
| **1.0.9** | 2026-08-01 20:58 | Antigravity AI & User | Documented FEMA Community Lifelines (7 Lifelines) & ESF Activation Protocol (modeled on WA SEOC Dashboard) |
| **1.0.10** | 2026-08-01 21:26 | Antigravity AI & User | Documented Situation Unit Reporting & Agency SitRep Link Integration Protocol (`sitrep_links_directory.csv`) |
| **1.0.11** | 2026-08-01 21:45 | Antigravity AI & User | Documented Annex W-3 Inter-Tribal 3-Tier Operational Plan Directive (Muckleshoot / Puget Sound West-to-East Push) |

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
* **Firebase Local Emulator Suite Mandatory (Dev Mode):** All dev testing runs strictly on local emulators (`localhost`) or local seed files.
* **Zero Live Cloud Billing (Dev Mode):** Absolute prohibition on initiating live calls to Vertex AI or billable cloud APIs during dev work.
* **Production Environment Switching Guarantee:**
  - The Firebase service wrapper (`Firebase.ts`) is designed using environment flags (`VITE_USE_EMULATOR`).
  - When switching from **Development Mode** to **Live Production** (`cascadia-em.com`), toggling the environment flag immediately connects the app to live Firebase Cloud Services without requiring any code refactoring or structural changes.

---

## 3. Multi-Client Tenant Architecture & Authentication

* **Multi-Client Isolation (`activeClientId`):**
  - App supports multiple client organizations (agencies, event hosts, emergency districts).
  - All data queries and UI states are explicitly scoped to `activeClientId`.
* **Unit Status Classification & Callsign Bounds:**
  - **`EVENT` Status Banner**: Specifically designated for **Event Management Clients** to distinguish private/public Event Medical Units from Standby Fire or Municipal EMS Medical Units.
  - **Unit Callsign Length Boundary**: Tactical Unit Buttons strictly enforce a **maximum default length of 8 characters** (e.g., `SECURITY`, `MED-ALPH`, `CMD-CTR`) to guarantee zero layout overflow or wrapping in high-density views.
* **Standard Component Library - `TacticalUnitButton` (`v8_frontend/src/components/TacticalUnitButton.tsx`):**
  - Standardized multi-functional responder unit button.
  - Features flush top status slide (`DISPATCHED`/`ONSCENE`/`AVAILABLE`), inner `EVENT` overlay with balanced callsign centering, and 0px-gap flush bottom `911` emergency override slide.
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

---

## 7. FEMA NIMS & ICS Strict Compliance Mandate

### A. Real-World Institutional Integrity
* **Prohibition of Fictitious AI Terms:** AI assistants shall **NEVER** introduce dramatic, sci-fi, or "Hollywood" titles (e.g., "Sentinel Command", "Cyber Tactical", "Battle Center", etc.).
* **FEMA NIMS / ICS Standardization:** All roles, positions, terminology, incident forms (ICS-201, ICS-202, ICS-204, ICS-205, ICS-214), and organizational hierarchies must conform strictly to **FEMA NIMS (National Incident Management System)** and **Incident Command System (ICS)** standards.

### B. Standard NIMS / ICS Operational Roles
- **Command Staff:** Incident Commander, Safety Officer, Public Information Officer (PIO), Liaison Officer, Tribal Liaison.
- **General Staff:** Operations Section Chief, Planning Section Chief, Logistics Section Chief, Finance/Administration Section Chief.
- **Unit Leaders:** Situation Unit Leader, Resource Unit Leader, Documentation Unit Leader, Communications Unit Leader, Medical Unit Leader, Staging Area Manager.
- **Operational Units:** Strike Teams, Task Forces, Single Resources, Event Medical Units.

### C. Inter-Tribal Mutual Aid & Specialized Tribal Resource Deployability Protocol
- **Host Institution Focus:** Explicitly supports Muckleshoot Indian Tribe Public Safety & Emergency Management operations.
- **Inter-Tribal Mutual Aid Support:** The system must support inter-tribal mutual aid deployments (e.g. supporting sister Tribal Nations during regional disaster activations).
- **Specialized Tribal Deployment Assets (`tribal_deployment_resources.csv`):**
  - *Tribal Mobile Command Units* (Type 2 Mobile EOC Units with FirstNet / Satellite / Multi-Band Radio Interop).
  - *Tribal Wildland Fire Strike Teams & Handcrews* (Type 3 & 6 Engines, BIA-certified Type 1 Initial Attack Handcrews).
  - *Tribal Mobile Comms & Disaster Logistics Trailers* (High-capacity generators, potable water, mobile shelter packages).
---

## 8. Radio Communications & Off-Grid Mesh Architecture

### A. NIFOG Interoperability Radio Standards (`nifog_comms_plan.csv`)
* **VHF/UHF Interoperability:** Implements standard NIFOG 2.0 channels (VCALL10, VTAC11-14, VFIRE21-26, UCALL40, UTAC41-43).
* **Aviation Interop:** VAG1 (122.925 MHz Air-to-Ground Water Drop) & Air Guard (168.625 MHz).
* **Trunked Public Safety Nets:** 700 MHz (7CALL50) & 800 MHz (8CALL90 / PSERN / WA SERS).
* **SHARES & HF Networks:** DHS CISA SHARES HF Net (NCS-1, NCS-2 Winlink Pactor/VARA HF for zero-internet email relay) & WA State EOC HF Net.

### B. Off-Grid Meshcore & Meshtastic Protocol (`meshtastic_comms_profile.csv`)
* **Purpose:** Provides 100% off-grid tactical messaging, responder GPS tracking, and EOC gateway sync when cellular towers and internet infrastructure are down.
* **Frequency & Modulation:** 915 MHz US ISM Band (LoRa SX1262), LongFast & MediumSlow encrypted presets.
* **App Interface Sync:** Integrates with iOS/Android Meshtastic/Meshcore Bluetooth & Wi-Fi local app interfaces.
---

## 9. Natural Resources, Environmental Protection & Infrastructure Protocol

### A. Environmental & Tribal Resource Protection
* **WA Dept of Fish & Wildlife (WDFW):** WDFW Police Officers (off-road access), Aquatic/Wildlife Rescue, & Protection of Tribal Fish Hatcheries / Culturally Significant Wildlife Corridors during fire suppression.
* **WA Dept of Ecology (Ecology):** Spills Program (HAZMAT/Oil Spill Response), Air Quality Smoke Monitoring Network (PM2.5 Sensor Deployments), & Dam Safety Office.
* **US EPA Region 10 (Seattle):** On-Scene Coordinators (OSCs) & Tribal Environmental Protection Assistance during hazardous material releases.

### B. Transportation & Infrastructure Coordination
* **WSDOT Heavy Equipment:** Highway Maintenance Strike Teams (Loaders / Bulldozers), Emergency Road Closures, Variable Message Signs (VMS), & Bridge Inspection Teams.
* **US Army Corps of Engineers (USACE Seattle District):** Emergency Dam Operations, Levee Repairs, Flood Fighting Technical Assistance, & Disaster Debris Management.

### C. Agricultural & Livestock Evacuation
* **WA Dept of Agriculture (WSDA):** State Veterinarian & Livestock Disaster Evacuation Protocols.
---

## 10. FEMA Community Lifelines & ESF Status Tracking Protocol

### A. Real-Time SEOC Operational Overview Alignment (`fema_lifelines.csv`)
The system explicitly tracks and renders the **7 FEMA Community Lifelines** modeled on the Washington State Emergency Operations Center (SEOC) Public Situational Awareness Dashboard:
1. **Safety and Security** (`ShieldAlert` - Law Enforcement, Fire Service, Search & Rescue, Government Operations) [ESF-4, ESF-9, ESF-13].
2. **Food, Hydration, Shelter** (`Utensils` - Evacuation, Sheltering, Food/Water Distribution, Agriculture) [ESF-6, ESF-11].
3. **Health and Medical** (`Stethoscope` - Trauma Hospitals, EMS, Air Medevac, Public Health, Medical Surge) [ESF-8].
4. **Energy (Power & Fuel)** (`Zap` - Power Grid, Substation Status, Fuel Lines, Generator Logistics) [ESF-12].
5. **Communications** (`Radio` - 911 Dispatch, PSERN Radio, FirstNet, Off-Grid Meshcore, SHARES HF) [ESF-2].
6. **Transportation** (`Truck` - WSDOT Highways, Mountain Passes, Bridges, Air Tanker Bases) [ESF-1].
7. **Hazardous Material** (`AlertTriangle` - PM2.5 Smoke Monitoring, Ecology HAZMAT, Air Quality Advisories) [ESF-10].

### B. Standard Lifeline Status Badges
* 🛑 **`SIGNIFICANT_IMPACT` (Red `#ba1a1a`)**: Critical operational disruption requiring immediate state/federal resource staging.
* 🟡 **`MODERATE_IMPACT` (Amber `#fed65b`)**: Partial capability impairment under active ESF monitoring.
---

## 11. Situation Unit Reporting & Agency SitRep Link Integration Protocol

### A. Real-Time Agency Situation Report Feeds (`sitrep_links_directory.csv`)
The system integrates live Situation Report (SitRep) links and internal portal bridges across key responding agencies to feed the **Situation Unit Leader (SITL)** reporting console:
* **WA State Emergency Operations Center (SEOC / WebEOC):** Public Situational Awareness Dashboard & WebEOC Portal.
* **WA Department of Natural Resources (WA DNR Wildfire):** DNR Wildfire Incident Summaries & Smoke Sensors.
* **Northwest Interagency Coordination Center (NWCC / NIFC):** Daily Large Fire Morning Incident SitReps.
* **National Weather Service (NWS Seattle / Spokane):** Red Flag Warning & Fire Weather Spot Forecasts.
* **WSDOT Traffic & Mountain Pass Reports:** Highway Closures & Evacuation Corridors.
* **WA Dept of Ecology & WA Smoke Info:** PM2.5 Air Quality Index & Health Advisories.

---

## 12. Annex W-3 Inter-Tribal 3-Tier Operational Plan Directive

### A. 3-Tier Operational CONOPS Architecture (`annex_w3_intertribal_plan.csv`)
The system mandates and tracks the **Annex W-3 West-to-East Inter-Tribal Push** (Puget Sound Tribal EOCs $\rightarrow$ Central & Eastern WA Tribal Nations):
* **Tier-1 (Forward Field Ops):** Staffs forward distribution nodes, evacuee camps, shelter registration, and VRCs.
  - **STRICT HOUSING DOCTRINE (NO TENTS):** Tents and outdoor cots are strictly prohibited due to responder age and severe particulate smoke. Housing consists strictly of climate-controlled **Travel Trailers, RVs, or Mobile Command Posts (MCPs)** with HEPA air filtration. 100% self-sustained for 72 hours.
* **Tier-2 (Embedded Technical Advisors):** Type-1/2 IMT SMEs (Planning, Logistics, Finance/Cost Recovery Chiefs) embedded directly in host Tribal EOC rooms for BIA/FEMA alignment.
* **Tier-3 (Remote Virtual EOC Annex):** Operating from Westside facilities (Muckleshoot EOC), logging into WebEOC to draft SITREPs, manage GIS, and run remote family reunification hotlines.

### B. Two-Stage Logistics Push
* **Stage 1 (Middle-Mile Commercial Push):** Amazon DRbA & commercial freight deliver bulk pallets (water, air purifiers, shelter kits, rations) to off-scene **Incident Support Bases (ISBs)** outside the 20-mile fire perimeter (Spokane, Ellensburg, Yakima).
* **Stage 2 (Tactical Last-Mile Distribution):** National Guard 2.5t/5t tactical trucks, Team Rubicon, and Cajun Navy 4x4 fleets cross-dock at ISBs and deliver direct to forward tribal shelters and elders.
* **AUXCOMM Radio Mesh:** Licensed ACS/ARES radio operators establish VHF/UHF tactical radio bridges connecting community emergency hubs to local EOCs.

### C. 24/7 Staffing Cadence
* Two 12-hour shifts daily (Shift A: 0700–1900 | Shift B: 1900–0700). Total daily cadre: 36 personnel (18 per shift).







