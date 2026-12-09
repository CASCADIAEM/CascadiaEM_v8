# Cascadia Emergency Management (CEM) v8.0 — Workspace Rules

## Architecture & Stack
- **Modular Boundaries:** Preserve decoupled, feature-sliced TypeScript modules. Never collapse features into monolithic HTML/JS files. Every operational module and off-grid add-on (`meshcore-bridge`, `nomad-vault`) must remain independently toggleable per jurisdiction.
- **Core Stack:** TypeScript + Vite + Tailwind CSS PWA (Service Worker behind local Caddy HTTPS), local SQLite (`eoc_persistent.db`) synced via PowerSync (WAL + Sync Streams) to central PostgreSQL.
- **3-Phase Spine:** Steady State / Watch (24/7) -> Readiness & Response (ICS/IAPs + standby cost calculator) -> Recovery & AAR (in-flight `[AAR-OBSERVATION]` flags + live FEMA PA threshold gauge). Share one local SQLite ledger across all phases.
- **Sovereign Data & Federated COP:** Isolate all agency records to the Sovereign Plane by default. Cross-jurisdiction sharing occurs only inside opt-in, time-bound Incident Exchange Rooms via explicit tenant consent tokens.

## Civilian-First NIMS Plain Language
- Follow FEMA/NIMS Common Terminology and Plain Language across all UI labels, docs, and agent prompts.
- Do NOT use militarized framing ("tactical", "military-grade", "combat", etc.) unless a specific module explicitly handles civilian-to-military liaison workflows (e.g., DSCA / National Guard).

## Hardware-Agnostic Adaptive UI & WCAG 2.1 AA
- Never lock the app to a single device or hardcoded global zoom.
- Use CSS Container Queries (`@container`), relative `rem` tokens, and `@media (pointer: fine)` vs. `@media (pointer: coarse)`, plus an operator-selectable **Density Mode** (`Compact / Wallboard`, `Standard / Desktop`, `Touch / Field Mode` with `48px`+ tap targets).
- Enforce **WCAG 2.1 Level AA** (ADA Title II): semantic HTML, full keyboard navigation, `4.5:1` minimum contrast, non-color status labels/icons, and accessible heading/table structure in exported SitRep PDFs.

## Security, Auth & Offline Sync Rules
- **RBAC & Offline Failover:** Enforce ICS-aligned roles (`ADMIN`, `EOC_MANAGER`, `WATCH_OFFICER`, `FINANCE`, `PIO`, `FIELD_RESPONDER`, `LIAISON_READ_ONLY`) with OIDC/SAML online SSO and audited local break-glass login when WAN is unavailable.
- **Media Storage:** Never store raw multi-MB photo BLOBs inside SQLite/PowerSync rows. Store photos/thumbnails on encrypted NVMe (`/vault/media/`) with SHA-256 hashes and sync metadata only.
- **Sync Conflict Policy:** `incident_logs`, `cost_entries`, `media_attachments`, and `audit_trail` are append-only (UUIDv7 chronological merge). Mutable status tables (`incidents`, `mission_assignments`, `resource_catalog`) use Last-Write-Wins with conflict logging to `audit_trail`.

## Cost, Alerting & Safety Guardrails
- **Zero Cloud Polling:** Ban `setInterval` or timer-based polling against cloud databases/APIs. Frequent UI reads/writes hit local SQLite. Enforce `.limit()` caps on all remote queries.
- **Alerting (Web Push Only):** Twilio/SMS is shelved. Use self-hosted VAPID Web Push (over Caddy HTTPS on LAN) for affiliated teams. Every iOS Safari push event must immediately display a visible notification (no silent pushes).
- **Test & Exercise Isolation:** Default alert test templates must read `[SYSTEM TEST] ROUTINE DIAGNOSTIC DRILL` (never real disaster strings). Enforce a global `EXERCISE MODE` flag that isolates simulated incidents, costs, and notifications from live tables.
- **Immutable Audit & Sovereignty:** Append `actor_id`, `timestamp`, and `source_type` (`AI-Drafted` vs. `Human-Verified`) to operational records. Redact protected Tribal cultural, health, and sacred-site fields by default before Shared COP export.

## Agent Workflow
- Use surgical file edits and verify changes with `tsc --noEmit` and local browser/terminal checks. Do not dump entire unchanged files into chat.
- Reference the Cascadia EM v8.0 blueprint specs for module contracts, schemas, and SitRep payloads.
