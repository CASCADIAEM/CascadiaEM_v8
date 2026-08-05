# Resource Center Module

## 1. Purpose
The Resource Center Module serves as the reference directory for the EOC. It compiles official emergency contact directories, regional medical centers, emergency response air assets, utility configurations, and local radio frequencies.

## 2. Functions
- **NIMS Contact Directory:** Roster of State EOC PODs, Policy Rooms, Planning desks, and GIS teams.
- **Trauma Center Database:** Directory of regional Level-1, Level-2, and Level-3 trauma hospitals with active ED phone lines.
- **Air Medevac Roster:** Contact lines and radio frequencies for emergency airlift fleets, search & rescue helicopters, and water scoopers.
- **Radio Interop Directory:** Complete database of public safety frequencies (VHF Mutual Aid, GMRS/MURS, Marine VHF, and HF SHARES nets) with tone and offset specs.
- **NIFOG 2.02 PDF Integration:** Direct links to the latest CISA National Interoperability Field Operations Guide for emergency frequency confirmations.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** None. Runs as a completely independent, read-only static reference utility.
- **Integrates with:**
  - **Tactical Map** (plots hospital locations).
  - **Communications Module** (supplies direct dialing links).

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **General Access View:** Grid layout displaying categorised tabs (EOC contacts, Air Assets, Radio frequencies).
- **Search Console:** Global search query bar optimized for desktop, tablet, and mobile.

## 6. Support Instructions
- **Find Radio Frequency:** Select the "Communications" tab, use the "Filter Radio Service" dropdown (e.g. VHF Mutual Aid), or search by name.
- **Copy Frequency:** Tap the copy icon next to the frequency to copy it directly to your clipboard for radio programming.

## 7. Requirements
- **Data Connection:** Fully functional offline (all database records are cached locally).

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI is active, users can ask questions in plain English (e.g., *"Which hospital in Spokane handles pediatric trauma?"*) and the local model will query the Resource Center to draft the answer.
