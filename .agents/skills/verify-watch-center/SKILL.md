---
name: verify-watch-center
description: "Boot the local Cascadia EM stack and verify offline PWA behavior, WCAG 2.1 AA basics, GIS coordinate rules, Exercise Mode isolation, and console health."
---
# Verify Watch Center Skill
1. Run `npm run typecheck` and `npm test`.
2. Boot the local Vite PWA dev server and local management API on `127.0.0.1`.
3. Open the app in Antigravity's browser tool:
   - Confirm zero console errors and zero CORS failures.
   - Verify keyboard focus order and non-color status labels (WCAG 2.1 AA basics).
   - Toggle `EXERCISE MODE` on and verify the banner appears and test writes isolate to `is_exercise = 1`.
   - Toggle Density Modes (`Compact / Wallboard`, `Standard / Desktop`, `Touch / Field`) and verify responsive container queries adapt cleanly without horizontal overflow.
   - Simulate offline mode (network disconnect) and verify local SQLite reads/writes and SitRep print preview continue working.
