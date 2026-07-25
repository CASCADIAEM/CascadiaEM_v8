# ANTIGRAVITY WORKSPACE RULES: TOKEN LEAK & NETWORK GUARDRAILS

## 1. BACKEND & FIREBASE NETWORK ISOLATION (TOKEN LEAK PREVENTION)
* **LOCAL MOCKS FIRST:** Under no circumstances should the agent attempt to connect to external live APIs, live Firebase auth/Firestore, or non-existent local emulators during UI edits or debugging.
* **SILENT RETRY PREVENTION:** If browser console errors show `ERR_CONNECTION_REFUSED`, `401 Unauthorized`, or infinite retries (e.g., ports 9099, 8080 polling loops), HALT IMMEDIATELY. Do NOT attempt to rewrite components to fix missing backend ports unless explicitly asked.
* **MOCK DATA MODE:** Always ensure local frontend testing runs in a offline/mock state (`VITE_USE_MOCKS=true` or static component props).

## 2. STRICT CONTEXT & FILE SCOPE LIMITS
* **NO DEEP PROJECT SCANS:** Do NOT scan or read the entire repository tree, `node_modules/`, `dist/`, or build artifacts to make targeted edits.
* **TARGETED EDITS ONLY:** Only inspect and edit the specific files named in the user prompt (e.g., `@App.tsx`, `@src/components/`).
* **MAX RECURSION HALT:** If a single task requires inspecting more than 3 unrelated files, stop and request user confirmation before proceeding.

## 3. UI/UX PRESERVATION (DESIGN SYSTEM PROTECTION)
* **PRESERVE STYLING:** Do not strip, rename, or rewrite existing Tailwind CSS classes, inline styles, or component layouts unless explicitly directed to do so.
* **TEXT & COPY CLEANUP:** When removing "AI placeholder jargon," preserve the structural React tags (`<h1>`, `<button>`, `<div>`) and state connections. Only edit text values inside labels/spans.

## 4. LOCAL ENVIRONMENT STANDARDS
* **MACBOOK DEV SERVER:** Restrict all local server execution and `/browser` commands to `http://localhost:8080` (or designated active Vite port).
* **TERMINAL EXECUTION:** Do not run background background loops, watcher scripts, or background builds without user confirmation.