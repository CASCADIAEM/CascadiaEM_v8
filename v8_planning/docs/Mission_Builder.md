# Mission Builder Module

## 1. Purpose
The Mission Builder Module is an incident planning and compliance application. It guides Incident Command through the creation of NIMS-compliant Incident Action Plans (IAPs), objectives, and staffing directories before deploying field operations.

## 2. Functions
- **Sequential Step Setup:** 6-step planning wizard (Scope, Environment, Staffing, Logistics, SOPs, Review).
- **Compliance Audit Modal:** Analyzes the plan in real-time to flag staffing deficits, missing safety officers, or compliance gaps against NIMS mandates.
- **7-Day Weather/Hazard Feed:** Pulls meteorological hazard observations to populate environmental warnings in the planning stage.
- **IAP Document Export:** Generates structured PDF/print-ready Incident Action Plans for dissemination to staging coordinators.

## 3. Interconnectivity (Modular Dependency)
- **Requires:** None. Works as a standalone planning module.
- **Integrates with:**
  - **Logistics Facilities** (sources available shelters and staging hubs).
  - **Teams Manager** (populates initial staffing allocations).

## 4. Copyright
Copyright © 2026 Cascadia Emergency Management, LLC. All rights reserved. Proprietary and Confidential.

## 5. Multi-Client Support
- **Planning Desk View:** Desktop-optimized forms with split compliance sidebars.
- **Reviewer Portal:** Read-only summary panel for stakeholder approval.

## 6. Support Instructions
- **Start New Plan:** Complete Steps 1 through 5, selecting incident objectives, key personnel, and staging locations.
- **Verify NIMS Compliance:** Tap "Run Compliance Check" on Step 6. Resolve any flagged errors (such as missing a Safety Officer).

## 7. Requirements
- **Data Connection:** Can run fully offline using local storage to save active plan drafts.

## 8. AI Interoperability
- **Local LLM Integration (LM Studio / Ollama):**
  - When local AI is active, the Compliance modal leverages the local model to analyze the text of incident objectives and **suggest safety mitigations** based on historical standard operating procedures.
