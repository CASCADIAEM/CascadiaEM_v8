# CascadiaEM v8 - Support File Redundancy Audit & Workspace Tracker

**Created Date:** August 1, 2026  
**Status:** Active Tracking  
**Workspace:** `/Users/michaelfeatnehough/developer/CascadiaEM_v8_Active`

---

## 1. Initial Redundancy & Outdated File Assessment

### A. Debug Logs & Stale Artifacts (Completed)
- [x] `firebase-debug.log` (~325 KB) - Stale Firebase emulator log
- [x] `firestore-debug.log` (~114 KB) - Stale Firestore emulator log
- **Strategy:** Delete log files and verify `*.log` coverage in `.gitignore`.

### B. Duplicate Scripts (Completed)
- [x] `v8_frontend/dashboard.py` (15.6 KB) - Duplicate of root `dashboard.py` (18.7 KB)
- **Strategy:** Verify non-usage in `v8_frontend` and remove duplicate script.

### C. Orphaned Directories (Completed)
- [x] `src/` (Root directory) - Empty/stale root component folder prior to `v8_frontend` migration
- **Strategy:** Delete root `/src` directory to prevent import ambiguity.

### D. Standalone HTML & Reference Scripts (Completed)
- [x] `design_reference.html` (15.1 KB)
- [x] `standardized_dispatch.html` (2.8 KB)
- [x] `google_one_account.js` (476 B)
- **Strategy:** Relocate reference HTML files to `v8_planning/reference/`.

### E. Standalone Rules Snippets (Completed)
- [x] `rules/gemini-code-1783957369352.txt` (1.8 KB)
- **Strategy:** Verify contents against `ANTIGRAVITY.md` and remove.

---

## 2. Activity & Delta Log

*This section records files accessed, changed, or evaluated during upcoming development updates.*

| Timestamp | Action Type | File / Path | Purpose & Observations |
| :--- | :--- | :--- | :--- |
| 2026-08-01 14:50 | Read | `AI_DEVELOPMENT_CONTEXT.md` | Verified Google AI Pro quota & emulator policy |
| 2026-08-01 14:50 | Read | `ANTIGRAVITY.md` | Verified architecture, ports (8080/5001), and file size constraints |
| 2026-08-01 14:53 | Inspect | `v8_frontend/src/services/Firebase.ts` | Confirmed network hard-lock for offline emulator operation |
| 2026-08-01 15:02 | Create | `REDUNDANCY_AUDIT_TRACKER.md` | Initialized workspace audit & change tracking document |
| 2026-08-01 15:18 | Evaluate | Google Stitch MCP Proposal | Evaluated & rejected MCP integration to prevent token bloat & API costs |
| 2026-08-01 15:42 | Lock In | `DESIGN.md` | Locked in visual design system ground truth based on emblem colors |
| 2026-08-01 15:50 | Create | `v8_planning/SYSTEM_SPEC.md` | Created System Architecture & Functional Directive (Version 1.0.0) |
| 2026-08-01 16:43 | Update | `v8_planning/SYSTEM_SPEC.md` | Documented `EVENT` status differentiation for Event Medical vs Municipal EMS (Version 1.0.1) |
| 2026-08-01 16:45 | Create | `v8_frontend/src/components/TacticalUnitButton.tsx` | Built React component for Tactical Unit Button with Event Medical & 911 modes |
| 2026-08-01 16:45 | Create | `v8_frontend/src/modules/TacticalUnitDemo.tsx` | Built demo module and registered in `ModuleRegistry.ts` |
| 2026-08-01 16:50 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Removed extra icons/text; updated bottom banner to match exact Stitch `"911"` design |
| 2026-08-01 16:52 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Updated overlay to `"EVENT"` and added smooth downward slide translation to unit callsign text |
| 2026-08-01 16:53 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Removed unrequested subtitle text; card displays purely unit callsign (`SECURITY`) |
| 2026-08-01 16:54 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Removed unrequested status pulse dot from inner button container |
| 2026-08-01 16:55 | Update | `v8_planning/SYSTEM_SPEC.md` | Enforced 8-character max callsign limit (Version 1.0.2) & updated component code |
| 2026-08-01 16:56 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Adjusted translation offset (`translate-y-5`) for exact geometric centering of callsign text when EVENT banner is active |
| 2026-08-01 16:57 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Reversed `AVAILABLE` tab banner to black text on gray (`bg-[#a3a3a3] text-black`); added dynamic translation balancing when 911 is active |
| 2026-08-01 16:58 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Reverted `SECURITY` callsign text to default static centering; moved `911` banner lower (`-bottom-12`) and centered at bottom edge |
| 2026-08-01 17:00 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Restored balanced `SECURITY` + `EVENT` sliding alignment; centered `911` text inside bottom slide banner |
| 2026-08-01 17:02 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Reconnected red `911` slide banner flush to bottom border of central card (eliminated floating gap) |
| 2026-08-01 17:03 | Refactor | `v8_frontend/src/components/TacticalUnitButton.tsx` | Removed all vertical gap transforms; `911` tab attaches with 0px gap directly to central card bottom border |
| 2026-08-01 17:05 | Lock In | `v8_planning/SYSTEM_SPEC.md` | Locked in `TacticalUnitButton` into component library (Version 1.0.3) for cross-module reuse |
| 2026-08-01 20:32 | Update | `v8_planning/SYSTEM_SPEC.md` | Documented Production Readiness & Seamless Firebase Environment Switch Policy (Version 1.0.4) |
| 2026-08-01 20:35 | Create | `v8_planning/contacts_seed.csv` | Generated structured Contacts seed file for Google Sheets import or local dev loading |
| 2026-08-01 20:35 | Create | `v8_planning/resources_seed.csv` | Generated structured Resources seed file for Google Sheets import or local dev loading |
| 2026-08-01 20:37 | Update | `v8_planning/SYSTEM_SPEC.md` | Mandated strict FEMA NIMS/ICS compliance (Version 1.0.5); prohibited fictitious/dramatic AI titles |
| 2026-08-01 20:41 | Create | `v8_planning/wa_emergency_lookups.csv` | Created NIMS-compliant WA lookup dataset (39 Counties, 29 Fed Recognized Tribes, 5 Non-Fed Tribal entities, Sheriff/Police/Fire & Alert sources) |
| 2026-08-01 20:43 | Update | `v8_planning/wa_emergency_lookups.csv` | Appended Level 1-4 Hospitals, Private EMS, Medevac Air Ambulance, Power Utilities, FirstNet Comms, USFS/BIA Wildfire, & WA Dept of Ecology Smoke Monitoring |
| 2026-08-01 20:45 | Create | `v8_planning/pnw_eoc_directory.csv` | Created regional PNW EOC Directory (WA local, WA tribal, WA state, OR, ID, and Federal FEMA R10/NIFC/USCG EOC tables) |
| 2026-08-01 20:45 | Create | `v8_planning/pnw_air_assets.csv` | Created Aviation Assets dataset (SAR Rescue Hoist, Wildfire Water Drop Tankers & Helicopters, and Air Medevac) |
| 2026-08-01 20:47 | Update | `v8_planning/pnw_air_assets.csv` & `wa_emergency_lookups.csv` | Appended Civil Air Patrol (WA/OR/ID Wings), USCG Auxiliary D13, FEMA Region 10 MERS, National Guard JTF Steelhead & JOCs (WA/OR/ID), 10th CST, and Volunteer SAR (WASARVAC, KCSARA, SCVSAR, Spokane SAR) |
| 2026-08-01 20:49 | Create | `v8_planning/tribal_deployment_resources.csv` & `SYSTEM_SPEC.md` | Created Specialized Tribal Deployment Assets dataset & documented Inter-Tribal Mutual Aid Protocol for Muckleshoot & PNW Tribal Nations (Version 1.0.6) |
| 2026-08-01 20:52 | Create | `v8_planning/nifog_comms_plan.csv`, `meshtastic_comms_profile.csv` & `SYSTEM_SPEC.md` | Created NIFOG Interoperability Communications Plan (VHF/UHF/800MHz/SHARES HF) & Off-Grid Meshtastic/Meshcore LoRa Protocol (Version 1.0.7) |
| 2026-08-01 20:54 | Update | `v8_planning/wa_emergency_lookups.csv` & `SYSTEM_SPEC.md` | Appended WDFW (Fish & Wildlife / Tribal Hatchery Protection), WSDA (Livestock Evacuation), Ecology (Smoke/Spills), WSDOT Heavy Equipment, USACE, & EPA Region 10 (Version 1.0.8) |
| 2026-08-01 20:57 | Update | `v8_planning/pnw_eoc_directory.csv` | Expanded EOC Directory to full 24/7 contact list (All 39 WA County EOCs, 29 WA Tribal Nation EOCs, OR/ID EOCs, & Federal FEMA R10/NIFC/USCG EOCs with phone lines & duty officer emails) |
| 2026-08-01 20:58 | Create | `v8_planning/fema_lifelines.csv` & `SYSTEM_SPEC.md` | Created FEMA Community Lifelines dataset (7 Lifelines) & SEOC Level 1 Wildfire Dashboard Alignment Protocol (Version 1.0.9) |
| 2026-08-01 21:26 | Create | `v8_planning/sitrep_links_directory.csv` & `SYSTEM_SPEC.md` | Created Situation Report Links Directory & documented SITL Integration Protocol for WA EMD, WA DNR, NWCC, NWS, WSDOT, WA Guard JOC, & Tribal EOC Portals (Version 1.0.10) |
| 2026-08-01 21:30 | Update | `v8_planning/sitrep_links_directory.csv` | Added official live WA SEOC Situation Report ArcGIS Dashboard link (`experience.arcgis.com/experience/66636c38766c4fb4aca16976d79b0527/page/Home-Page-%2F-Situation-Report`) |
| 2026-08-01 21:30 | Update | `v8_planning/sitrep_links_directory.csv` | Added PulsePoint Web Real-Time 911 Fire & EMS CAD Incident Stream link (`web.pulsepoint.org`) |
| 2026-08-01 21:30 | Update | `v8_planning/sitrep_links_directory.csv` | Added official live WA DNR Wildfire ArcGIS Dashboard link (`experience.arcgis.com/experience/6cdda73cf6154949a1fae76ccb2900a0`) |
| 2026-08-01 21:31 | Update | `v8_planning/sitrep_links_directory.csv` | Added EPA AirNow Wildfire & Smoke PM2.5 Monitoring Map link (`fire.airnow.gov/#7.6/47.823/-119.727`) |
| 2026-08-01 21:31 | Update | `v8_planning/sitrep_links_directory.csv` | Added Watch Duty Real-Time Wildfire & Evacuation Tracking Map link (`app.watchduty.org`) |
| 2026-08-01 21:45 | Create | `v8_planning/annex_w3_intertribal_plan.csv` & `SYSTEM_SPEC.md` | Extracted & created Annex W-3 Inter-Tribal 3-Tier Operational Plan dataset & locked in Section 12 Directive (Muckleshoot / Puget Sound West-to-East Push, Strict No-Tent Housing Doctrine, 2-Stage Logistics Push, & 36-person 24/7 Staffing Cadence) (Version 1.0.11) |
| 2026-08-01 21:48 | Create | `implementation_plan.md` | Created Implementation Plan for standalone Emergency Resource Center & Annex W-3 Activation Module (`ResourceCenter.tsx`) |
| 2026-08-03 12:35 | Create | `v8_planning/seoc_activation_pods.csv`, `ResourceCenter.tsx` | Extracted official WA EMD SEOC Activation POD lines from `contacts_directory_seoc` PDFs, created standalone `ResourceCenter.tsx` module (WA SEOC PODs, 24/7 EOC Directory, Trauma/Air Assets, Comms & SITREP links; Annex W-3 plan deferred as requested), registered in `ModuleRegistry.ts`, and verified build compilation |
| 2026-08-05 11:00 | Cleanup | Workspace Root & v8_frontend | Completed initial redundancy cleanup: deleted stale logs, duplicate dashboard, empty root src directory, and temporary rules file. Relocated html/js reference assets to `v8_planning/reference/`. |

---

## 3. Post-Update Re-evaluation & Gap Analysis

*(To be evaluated following dev updates: comparing planned consolidations against actual accessed/changed files).*

- **Files Accessed & Confirmed Active:** `v8_frontend/dashboard.py` (duplicate checked, removed), `design_reference.html`, `standardized_dispatch.html`, `google_one_account.js` (relocated), `rules/gemini-code-1783957369352.txt` (checked contents, deleted), `firebase-debug.log`, `firestore-debug.log` (deleted)
- **Files Modified / Updated:** `.gitignore` (appended `*.log` ignore rule), `REDUNDANCY_AUDIT_TRACKER.md` (updated status and log)
- **Discovered Missing / Required Context:** None
- **Final Deletions Completed:** `v8_frontend/dashboard.py`, `rules/gemini-code-1783957369352.txt`, `firebase-debug.log`, `firestore-debug.log`, `src/` (root)
