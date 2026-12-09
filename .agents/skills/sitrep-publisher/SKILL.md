---
name: sitrep-publisher
description: "Generate, validate, and publish Gold Standard Executive Situation Reports from verified watch logs, emails, and meeting transcripts."
---
# SitRep Publisher Skill
1. Extract only verified facts with source attribution and ISO-8601 timestamps. Tag any uncorroborated report `[UNCONFIRMED]`. Never invent numbers or quotes.
2. Validate output strictly against the `ExecutiveSitRepPayload` TypeScript interface.
3. Strip `internalCostMeter` automatically if `distributionScope === 'SHARED_COP'`.
4. Render the locked HTML/CSS `@media print` template (`src/modules/sitrep/templates/executive-sitrep.html`) with WCAG 2.1 AA heading/table structure for local PDF output, or populate the Google Docs template via Workspace MCP when online collaboration is requested.
